import { z } from "zod";
import type { Role } from "./auth-rules";

export const PLATFORM_FEE_PERCENT = 10;
export const MAX_SEATS_PER_BOOKING = 10;

export const bookingSchema = z.object({
  offerId: z.uuid("This offer does not exist."),
  seats: z.coerce
    .number<string>()
    .int("Seats must be a whole number.")
    .min(1, "Book at least 1 seat.")
    .max(MAX_SEATS_PER_BOOKING, `You can book at most ${MAX_SEATS_PER_BOOKING} seats at once.`),
});

export function priceBooking(priceCents: number, seats: number) {
  const amountCents = priceCents * seats;
  return { amountCents, feeCents: Math.round((amountCents * PLATFORM_FEE_PERCENT) / 100) };
}

type RefundRequester = { id: string; role: Role };
type RefundableBooking = { buyerId: string; sellerId: string; startsAt: Date; status: string };

export function canRefund(user: RefundRequester, booking: RefundableBooking, now = new Date()): boolean {
  if (booking.status !== "paid") return false;
  if (user.role === "admin") return true;
  if (user.role === "seller") return user.id === booking.sellerId;
  return user.id === booking.buyerId && booking.startsAt > now;
}
