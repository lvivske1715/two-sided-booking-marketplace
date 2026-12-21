import { and, eq } from "drizzle-orm";
import type Stripe from "stripe";
import { z } from "zod";
import type { Database } from "@/db";
import { bookings, stripeEvents, users } from "@/db/schema";
import { cancelPendingBooking, markRefunded, type Transaction } from "./bookings";

export function handleStripeEvent(db: Database, event: Stripe.Event): Promise<boolean> {
  return db.transaction(async (tx) => {
    const [isNew] = await tx
      .insert(stripeEvents)
      .values({ id: event.id, type: event.type })
      .onConflictDoNothing()
      .returning({ id: stripeEvents.id });
    if (!isNew) return false;

    switch (event.type) {
      case "checkout.session.completed":
      case "checkout.session.async_payment_succeeded":
        await markPaid(tx, event.data.object);
        break;
      case "checkout.session.expired":
      case "checkout.session.async_payment_failed": {
        const bookingId = bookingIdOf(event.data.object);
        if (bookingId) await cancelPendingBooking(tx, bookingId);
        break;
      }
      case "charge.refunded": {
        const { payment_intent: paymentIntent, refunded } = event.data.object;
        if (refunded && typeof paymentIntent === "string") await markRefunded(tx, paymentIntent);
        break;
      }
      case "account.updated":
        await tx
          .update(users)
          .set({ stripeOnboarded: event.data.object.charges_enabled && event.data.object.payouts_enabled })
          .where(eq(users.stripeAccountId, event.data.object.id));
        break;
    }
    return true;
  });
}

function bookingIdOf(session: Stripe.Checkout.Session): string | null {
  return z.uuid().safeParse(session.client_reference_id).data ?? null;
}

async function markPaid(tx: Transaction, session: Stripe.Checkout.Session) {
  const bookingId = bookingIdOf(session);
  if (!bookingId || session.payment_status !== "paid") return;

  await tx
    .update(bookings)
    .set({
      status: "paid",
      stripeCheckoutSessionId: session.id,
      stripePaymentIntentId: typeof session.payment_intent === "string" ? session.payment_intent : null,
    })
    .where(and(eq(bookings.id, bookingId), eq(bookings.status, "pending")));
}
