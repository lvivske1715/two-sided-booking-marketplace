import "server-only";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { bookings } from "@/db/schema";
import { cancelPendingBooking, type Reservation } from "./bookings";
import { getEnv } from "./env";
import { getStripe } from "./stripe";

const CHECKOUT_TTL_SECONDS = 30 * 60;

export async function startCheckout(reservation: Reservation): Promise<string | null> {
  const { APP_URL } = getEnv();
  try {
    const session = await getStripe().checkout.sessions.create(
      {
        mode: "payment",
        allowed_payment_method_types: ["card"],
        adaptive_pricing: { enabled: false },
        client_reference_id: reservation.bookingId,
        line_items: [
          {
            quantity: reservation.seats,
            price_data: {
              currency: "usd",
              unit_amount: reservation.priceCents,
              product_data: { name: reservation.title },
            },
          },
        ],
        payment_intent_data: {
          application_fee_amount: reservation.feeCents,
          transfer_data: { destination: reservation.sellerAccountId },
          metadata: { bookingId: reservation.bookingId },
        },
        expires_at: Math.floor(Date.now() / 1000) + CHECKOUT_TTL_SECONDS,
        success_url: `${APP_URL}/bookings?paid=1`,
        cancel_url: `${APP_URL}/offers/${reservation.offerId}`,
      },
      { idempotencyKey: `checkout-${reservation.bookingId}` },
    );
    if (!session.url) throw new Error("Checkout session has no URL");

    await getDb()
      .update(bookings)
      .set({ stripeCheckoutSessionId: session.id })
      .where(eq(bookings.id, reservation.bookingId));
    return session.url;
  } catch (error) {
    console.error("Checkout failed:", error);
    await getDb().transaction((tx) => cancelPendingBooking(tx, reservation.bookingId));
    return null;
  }
}
