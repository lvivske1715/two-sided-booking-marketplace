"use server";

import { redirect } from "next/navigation";
import type { FormState } from "@/app/action-form";
import { getDb } from "@/db";
import { requireUser } from "@/lib/auth";
import { bookingSchema } from "@/lib/booking-rules";
import { reserveSeats } from "@/lib/bookings";
import { startCheckout } from "@/lib/checkout";

export async function bookOffer(_state: FormState, formData: FormData): Promise<FormState> {
  const buyer = await requireUser("buyer");
  const parsed = bookingSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const reservation = await reserveSeats(getDb(), { ...parsed.data, buyerId: buyer.id });
  if (!reservation) return { error: "Not enough seats left, or this offer can no longer be booked." };

  const checkoutUrl = await startCheckout(reservation);
  if (!checkoutUrl) return { error: "Could not start the payment. Please try again." };
  redirect(checkoutUrl);
}
