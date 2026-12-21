import { randomUUID } from "node:crypto";
import { eq, inArray } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Pool } from "pg";
import type Stripe from "stripe";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import * as schema from "@/db/schema";
import { markRefunded, reserveSeats } from "./bookings";
import { listSales, salesSummary } from "./dashboards";
import { handleStripeEvent } from "./stripe-events";

const { bookings, offers, stripeEvents, users } = schema;
const databaseUrl = process.env.DATABASE_URL;

describe.runIf(databaseUrl)("bookings against PostgreSQL", () => {
  const pool = new Pool({ connectionString: databaseUrl, max: 10 });
  const db = drizzle(pool, { schema, casing: "snake_case" });
  const sellerId = randomUUID();
  const newSellerId = randomUUID();
  const reportSellerId = randomUUID();
  const buyerIds = Array.from({ length: 5 }, () => randomUUID());
  const sellerIds = [sellerId, newSellerId, reportSellerId];
  const userIds = [...sellerIds, ...buyerIds];
  const eventIds: string[] = [];

  function testUser(id: string, role: "seller" | "buyer") {
    return { id, email: `${id}@test.example`, name: "Test user", passwordHash: "", role };
  }

  async function createOffer(capacity: number, startsAt = new Date(Date.now() + 86_400_000), owner = sellerId) {
    const [offer] = await db
      .insert(offers)
      .values({ sellerId: owner, title: "Test offer", startsAt, priceCents: 1000, capacity })
      .returning({ id: offers.id });
    return offer.id;
  }

  async function seatsBooked(offerId: string) {
    const [offer] = await db.select({ seatsBooked: offers.seatsBooked }).from(offers).where(eq(offers.id, offerId));
    return offer.seatsBooked;
  }

  async function findBooking(bookingId: string) {
    const [booking] = await db.select().from(bookings).where(eq(bookings.id, bookingId));
    return booking;
  }

  function checkoutEvent(type: string, bookingId: string, paymentStatus = "paid") {
    const id = `evt_${randomUUID()}`;
    eventIds.push(id);
    return {
      id,
      type,
      data: {
        object: {
          id: `cs_${randomUUID()}`,
          client_reference_id: bookingId,
          payment_status: paymentStatus,
          payment_intent: `pi_${randomUUID()}`,
        },
      },
    } as unknown as Stripe.Event;
  }

  async function paidBooking(offerId: string, seats: number) {
    const { bookingId } = (await reserveSeats(db, { offerId, buyerId: buyerIds[0], seats }))!;
    const event = checkoutEvent("checkout.session.completed", bookingId);
    await handleStripeEvent(db, event);
    return { bookingId, paymentIntentId: (event.data.object as Stripe.Checkout.Session).payment_intent as string };
  }

  function refundEvent(paymentIntentId: string, refunded = true) {
    const id = `evt_${randomUUID()}`;
    eventIds.push(id);
    return {
      id,
      type: "charge.refunded",
      data: { object: { id: `ch_${randomUUID()}`, payment_intent: paymentIntentId, refunded } },
    } as unknown as Stripe.Event;
  }

  beforeAll(async () => {
    await migrate(db, { migrationsFolder: "drizzle" });
    await db
      .insert(users)
      .values([
        { ...testUser(sellerId, "seller"), stripeAccountId: `acct_${sellerId}`, stripeOnboarded: true },
        { ...testUser(reportSellerId, "seller"), stripeAccountId: `acct_${reportSellerId}`, stripeOnboarded: true },
        testUser(newSellerId, "seller"),
        ...buyerIds.map((id) => testUser(id, "buyer")),
      ]);
  });

  afterAll(async () => {
    await db.delete(stripeEvents).where(inArray(stripeEvents.id, eventIds));
    await db.delete(bookings).where(inArray(bookings.buyerId, buyerIds));
    await db.delete(offers).where(inArray(offers.sellerId, sellerIds));
    await db.delete(users).where(inArray(users.id, userIds));
    await pool.end();
  });

  it("gives the last seat to exactly one of many simultaneous buyers", async () => {
    const offerId = await createOffer(1);

    const results = await Promise.all(buyerIds.map((buyerId) => reserveSeats(db, { offerId, buyerId, seats: 1 })));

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

    const reservation = await reserveSeats(db, { offerId, buyerId: buyerIds[0], seats: 2 });

    expect(reservation).toMatchObject({
      seats: 2,
      priceCents: 1000,
      feeCents: 200,
      sellerAccountId: `acct_${sellerId}`,
    });
    expect(await findBooking(reservation!.bookingId)).toMatchObject({
      seats: 2,
      amountCents: 2000,
      feeCents: 200,
      status: "pending",
    });
  });

  it("refuses offers of sellers without a connected Stripe account", async () => {
    const offerId = await createOffer(5, undefined, newSellerId);

    expect(await reserveSeats(db, { offerId, buyerId: buyerIds[0], seats: 1 })).toBeNull();
    expect(await seatsBooked(offerId)).toBe(0);
  });

  it("marks a booking paid once, even when the webhook is delivered many times", async () => {
    const offerId = await createOffer(5);
    const { bookingId } = (await reserveSeats(db, { offerId, buyerId: buyerIds[0], seats: 1 }))!;
    const event = checkoutEvent("checkout.session.completed", bookingId);

    const results = await Promise.all(Array.from({ length: 5 }, () => handleStripeEvent(db, event)));

    expect(results.filter(Boolean)).toHaveLength(1);
    expect(await findBooking(bookingId)).toMatchObject({
      status: "paid",
      stripePaymentIntentId: expect.stringMatching(/^pi_/),
    });
  });

  it("leaves the booking pending while the payment is not settled", async () => {
    const offerId = await createOffer(5);
    const { bookingId } = (await reserveSeats(db, { offerId, buyerId: buyerIds[0], seats: 1 }))!;

    await handleStripeEvent(db, checkoutEvent("checkout.session.completed", bookingId, "unpaid"));

    expect((await findBooking(bookingId)).status).toBe("pending");
  });

  it("releases the seats once when a checkout expires", async () => {
    const offerId = await createOffer(1);
    const { bookingId } = (await reserveSeats(db, { offerId, buyerId: buyerIds[0], seats: 1 }))!;
    const event = checkoutEvent("checkout.session.expired", bookingId);

    await Promise.all([handleStripeEvent(db, event), handleStripeEvent(db, event)]);

    expect((await findBooking(bookingId)).status).toBe("cancelled");
    expect(await seatsBooked(offerId)).toBe(0);
    expect(await reserveSeats(db, { offerId, buyerId: buyerIds[1], seats: 1 })).not.toBeNull();
  });

  it("does not release seats of a paid booking", async () => {
    const offerId = await createOffer(2);
    const { bookingId } = (await reserveSeats(db, { offerId, buyerId: buyerIds[0], seats: 2 }))!;

    await handleStripeEvent(db, checkoutEvent("checkout.session.completed", bookingId));
    await handleStripeEvent(db, checkoutEvent("checkout.session.expired", bookingId));

    expect((await findBooking(bookingId)).status).toBe("paid");
    expect(await seatsBooked(offerId)).toBe(2);
  });

  it("refuses offers that have already started", async () => {
    const offerId = await createOffer(5, new Date(Date.now() - 60_000));

    expect(await reserveSeats(db, { offerId, buyerId: buyerIds[0], seats: 1 })).toBeNull();
    expect(await seatsBooked(offerId)).toBe(0);
  });

  it("refunds a paid booking once and frees its seats", async () => {
    const offerId = await createOffer(2);
    const { bookingId, paymentIntentId } = await paidBooking(offerId, 2);

    const results = await Promise.all([1, 2, 3].map(() => db.transaction((tx) => markRefunded(tx, paymentIntentId))));

    expect(results.filter(Boolean)).toHaveLength(1);
    expect((await findBooking(bookingId)).status).toBe("refunded");
    expect(await seatsBooked(offerId)).toBe(0);
  });

  it("marks a booking refunded when Stripe reports a full refund, and ignores repeats", async () => {
    const offerId = await createOffer(3);
    const { bookingId, paymentIntentId } = await paidBooking(offerId, 2);
    const event = refundEvent(paymentIntentId);

    await handleStripeEvent(db, event);
    await handleStripeEvent(db, event);
    await db.transaction((tx) => markRefunded(tx, paymentIntentId));

    expect((await findBooking(bookingId)).status).toBe("refunded");
    expect(await seatsBooked(offerId)).toBe(0);
  });

  it("keeps the booking paid after a partial refund", async () => {
    const offerId = await createOffer(3);
    const { bookingId, paymentIntentId } = await paidBooking(offerId, 1);

    await handleStripeEvent(db, refundEvent(paymentIntentId, false));

    expect((await findBooking(bookingId)).status).toBe("paid");
    expect(await seatsBooked(offerId)).toBe(1);
  });

  it("sums a seller's paid sales, fees and refunds", async () => {
    const offerId = await createOffer(10, undefined, reportSellerId);
    await paidBooking(offerId, 3);
    const refunded = await paidBooking(offerId, 2);
    await db.transaction((tx) => markRefunded(tx, refunded.paymentIntentId));
    await reserveSeats(db, { offerId, buyerId: buyerIds[1], seats: 1 });

    expect(await salesSummary(db, reportSellerId)).toEqual({
      paidCount: 1,
      grossCents: 3000,
      feeCents: 300,
      netCents: 2700,
      refundedCents: 2000,
    });
    const sales = await listSales(db, reportSellerId);
    expect(sales.map((sale) => sale.status).sort()).toEqual(["paid", "pending", "refunded"]);
    expect((await listSales(db, sellerId)).some((sale) => sale.offerId === offerId)).toBe(false);
  });

  it("confirms or releases a booking when a delayed payment settles", async () => {
    const offerId = await createOffer(4);
    const paid = (await reserveSeats(db, { offerId, buyerId: buyerIds[0], seats: 1 }))!;
    const failed = (await reserveSeats(db, { offerId, buyerId: buyerIds[1], seats: 2 }))!;

    await handleStripeEvent(db, checkoutEvent("checkout.session.completed", paid.bookingId, "unpaid"));
    await handleStripeEvent(db, checkoutEvent("checkout.session.async_payment_succeeded", paid.bookingId));
    await handleStripeEvent(db, checkoutEvent("checkout.session.completed", failed.bookingId, "unpaid"));
    await handleStripeEvent(db, checkoutEvent("checkout.session.async_payment_failed", failed.bookingId, "unpaid"));

    expect((await findBooking(paid.bookingId)).status).toBe("paid");
    expect((await findBooking(failed.bookingId)).status).toBe("cancelled");
    expect(await seatsBooked(offerId)).toBe(1);
  });
});
