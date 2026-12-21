import "server-only";
import { getDb } from "@/db";
import { markRefunded } from "./bookings";
import { getStripe } from "./stripe";

export async function refundPayment(paymentIntentId: string): Promise<boolean> {
  try {
    await getStripe().refunds.create(
      { payment_intent: paymentIntentId, reverse_transfer: true, refund_application_fee: true },
      { idempotencyKey: `refund-${paymentIntentId}` },
    );
  } catch (error) {
    console.error("Refund failed:", error);
    return false;
  }
  await getDb().transaction((tx) => markRefunded(tx, paymentIntentId));
  return true;
}
