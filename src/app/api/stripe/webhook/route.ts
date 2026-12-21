import type Stripe from "stripe";
import { getDb } from "@/db";
import { getEnv } from "@/lib/env";
import { getStripe } from "@/lib/stripe";
import { handleStripeEvent } from "@/lib/stripe-events";

export async function POST(request: Request) {
  const secret = getEnv().STRIPE_WEBHOOK_SECRET;
  if (!secret) return new Response("Webhook secret is not configured", { status: 500 });

  let event: Stripe.Event;
  try {
    event = getStripe().webhooks.constructEvent(
      await request.text(),
      request.headers.get("stripe-signature") ?? "",
      secret,
    );
  } catch {
    return new Response("Invalid signature", { status: 400 });
  }

  const processed = await handleStripeEvent(getDb(), event);
  return Response.json({ received: true, duplicate: !processed });
}
