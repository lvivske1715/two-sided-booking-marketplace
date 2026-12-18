import { randomUUID } from "node:crypto";
import { eq, inArray } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Pool } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import * as schema from "@/db/schema";
import { reserveSeats } from "./bookings";

const { bookings, offers, users } = schema;
const databaseUrl = process.env.DATABASE_URL;

describe.runIf(databaseUrl)("reserveSeats against PostgreSQL", () => {
  const pool = new Pool({ connectionString: databaseUrl, max: 10 });
  const db = drizzle(pool, { schema, casing: "snake_case" });
  const sellerId = randomUUID();
  const buyerIds = Array.from({ length: 5 }, () => randomUUID());
  const userIds = [sellerId, ...buyerIds];

  function testUser(id: string, role: "seller" | "buyer") {
    return { id, email: `${id}@test.example`, name: "Test user", passwordHash: "", role };
  }

  async function createOffer(capacity: number, startsAt = new Date(Date.now() + 86_400_000)) {
    const [offer] = await db
      .insert(offers)
      .values({ sellerId, title: "Test offer", startsAt, priceCents: 1000, capacity })
      .returning({ id: offers.id });
    return offer.id;
  }

  async function seatsBooked(offerId: string) {
    const [offer] = await db.select({ seatsBooked: offers.seatsBooked }).from(offers).where(eq(offers.id, offerId));
    return offer.seatsBooked;
  }

  beforeAll(async () => {
    await migrate(db, { migrationsFolder: "drizzle" });
    await db.insert(users).values([testUser(sellerId, "seller"), ...buyerIds.map((id) => testUser(id, "buyer"))]);
  });

  afterAll(async () => {
    await db.delete(bookings).where(inArray(bookings.buyerId, buyerIds));
    await db.delete(offers).where(eq(offers.sellerId, sellerId));
    await db.delete(users).where(inArray(users.id, userIds));
    await pool.end();
  });

  it("gives the last seat to exactly one of many simultaneous buyers", async () => {
    const offerId = await createOffer(1);

    const results = await Promise.all(
      buyerIds.map((buyerId) => reserveSeats(db, { offerId, buyerId, seats: 1 })),
    );

    expect(results.filter(Boolean)).toHaveLength(1);
    expect(await seatsBooked(offerId)).toBe(1);
    expect(await db.select().from(bookings).where(eq(bookings.offerId, offerId))).toHaveLength(1);
  });

  it("never sells more seats than the capacity under load", async () => {
    const offerId = await createOffer(3);

    const results = await Promise.all(
      buyerIds.flatMap((buyerId) => [1, 2].map((seats) => reserveSeats(db, { offerId, buyerId, seats }))),
    );

    const booked = await db.select({ seats: bookings.seats }).from(bookings).where(eq(bookings.offerId, offerId));
    const total = booked.reduce((sum, booking) => sum + booking.seats, 0);
    expect(results.filter(Boolean).length).toBe(booked.length);
    expect(total).toBe(3);
    expect(await seatsBooked(offerId)).toBe(3);
  });

  it("stores the price and the 10% fee", async () => {
    const offerId = await createOffer(5);

    const bookingId = await reserveSeats(db, { offerId, buyerId: buyerIds[0], seats: 2 });

    const [booking] = await db.select().from(bookings).where(eq(bookings.id, bookingId!));
    expect(booking).toMatchObject({ seats: 2, amountCents: 2000, feeCents: 200, status: "pending" });
  });

  it("refuses offers that have already started", async () => {
    const offerId = await createOffer(5, new Date(Date.now() - 60_000));

    expect(await reserveSeats(db, { offerId, buyerId: buyerIds[0], seats: 1 })).toBeNull();
    expect(await seatsBooked(offerId)).toBe(0);
  });
});
