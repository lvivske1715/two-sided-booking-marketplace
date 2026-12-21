import { and, desc, eq, gt, isNotNull, type SQL, sql } from "drizzle-orm";
import type { Database } from "@/db";
import { bookings, offers, users } from "@/db/schema";
import { priceBooking } from "./booking-rules";

export type Transaction = Parameters<Parameters<Database["transaction"]>[0]>[0];

type SeatRequest = { offerId: string; buyerId: string; seats: number };

export type Reservation = {
  bookingId: string;
  offerId: string;
  title: string;
  seats: number;
  priceCents: number;
  feeCents: number;
  sellerAccountId: string;
};

export function reserveSeats(db: Database, { offerId, buyerId, seats }: SeatRequest): Promise<Reservation | null> {
  return db.transaction(async (tx) => {
    const [offer] = await tx
      .update(offers)
      .set({ seatsBooked: sql`${offers.seatsBooked} + ${seats}` })
      .from(users)
      .where(
        and(
          eq(offers.id, offerId),
          eq(users.id, offers.sellerId),
          eq(users.stripeOnboarded, true),
          isNotNull(users.stripeAccountId),
          gt(offers.startsAt, sql`now()`),
          sql`${offers.seatsBooked} + ${seats} <= ${offers.capacity}`,
        ),
      )
      .returning({
        title: offers.title,
        priceCents: offers.priceCents,
        sellerAccountId: sql<string>`${users.stripeAccountId}`,
      });
    if (!offer) return null;

    const price = priceBooking(offer.priceCents, seats);
    const [booking] = await tx
      .insert(bookings)
      .values({ offerId, buyerId, seats, ...price })
      .returning({ id: bookings.id });
    return {
      bookingId: booking.id,
      offerId,
      title: offer.title,
      seats,
      priceCents: offer.priceCents,
      feeCents: price.feeCents,
      sellerAccountId: offer.sellerAccountId,
    };
  });
}

async function closeBooking(tx: Transaction, condition: SQL | undefined, status: "cancelled" | "refunded") {
  const [booking] = await tx
    .update(bookings)
    .set({ status })
    .where(condition)
    .returning({ offerId: bookings.offerId, seats: bookings.seats });
  if (!booking) return false;

  await tx
    .update(offers)
    .set({ seatsBooked: sql`${offers.seatsBooked} - ${booking.seats}` })
    .where(eq(offers.id, booking.offerId));
  return true;
}

export function cancelPendingBooking(tx: Transaction, bookingId: string) {
  return closeBooking(tx, and(eq(bookings.id, bookingId), eq(bookings.status, "pending")), "cancelled");
}

export function markRefunded(tx: Transaction, paymentIntentId: string) {
  return closeBooking(
    tx,
    and(eq(bookings.stripePaymentIntentId, paymentIntentId), eq(bookings.status, "paid")),
    "refunded",
  );
}

export async function getBooking(db: Database, bookingId: string) {
  const [booking] = await db
    .select({
      buyerId: bookings.buyerId,
      sellerId: offers.sellerId,
      startsAt: offers.startsAt,
      status: bookings.status,
      paymentIntentId: bookings.stripePaymentIntentId,
    })
    .from(bookings)
    .innerJoin(offers, eq(offers.id, bookings.offerId))
    .where(eq(bookings.id, bookingId));
  return booking ?? null;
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
      paymentIntentId: bookings.stripePaymentIntentId,
    })
    .from(bookings)
    .innerJoin(offers, eq(offers.id, bookings.offerId))
    .where(eq(bookings.buyerId, buyerId))
    .orderBy(desc(bookings.createdAt));
}
