"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import type { FormState } from "@/app/action-form";
import { getDb } from "@/db";
import { requireUser } from "@/lib/auth";
import { canRefund } from "@/lib/booking-rules";
import { getBooking } from "@/lib/bookings";
import { refundPayment } from "@/lib/refunds";

export async function refundBooking(_state: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser();
  const bookingId = z.uuid().safeParse(formData.get("bookingId")).data;
  const booking = bookingId ? await getBooking(getDb(), bookingId) : null;
  if (!booking?.paymentIntentId || !canRefund(user, booking)) {
    return { error: "This booking can't be refunded." };
  }

  if (!(await refundPayment(booking.paymentIntentId))) {
    return { error: "Could not refund the payment. Please try again." };
  }
  refresh();
}
