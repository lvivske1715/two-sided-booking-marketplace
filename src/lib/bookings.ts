import { and, desc, eq, gt, sql } from "drizzle-orm";
import type { Database } from "@/db";
import { bookings, offers } from "@/db/schema";
import { priceBooking } from "./booking-rules";

type Reservation = { offerId: string; buyerId: string; seats: number };

export function reserveSeats(db: Database, { offerId, buyerId, seats }: Reservation): Promise<string | null> {
  return db.transaction(async (tx) => {
    const [offer] = await tx
      .update(offers)
      .set({ seatsBooked: sql`${offers.seatsBooked} + ${seats}` })
      .where(
        and(
          eq(offers.id, offerId),
          gt(offers.startsAt, sql`now()`),
          sql`${offers.seatsBooked} + ${seats} <= ${offers.capacity}`,
        ),
      )
      .returning({ priceCents: offers.priceCents });
    if (!offer) return null;

    const [booking] = await tx
      .insert(bookings)
      .values({ offerId, buyerId, seats, ...priceBooking(offer.priceCents, seats) })
      .returning({ id: bookings.id });
    return booking.id;
  });
}

export function listBuyerBookings(db: Database, buyerId: string) {
  return db
    .select({
      id: bookings.id,
      offerId: offers.id,
      title: offers.title,
      startsAt: offers.startsAt,
      seats: bookings.seats,
      amountCents: bookings.amountCents,
      status: bookings.status,
    })
    .from(bookings)
    .innerJoin(offers, eq(offers.id, bookings.offerId))
    .where(eq(bookings.buyerId, buyerId))
    .orderBy(desc(bookings.createdAt));
}
