import "server-only";
import Stripe from "stripe";
import { getEnv } from "./env";

let client: Stripe | undefined;

export function getStripe(): Stripe {
  if (!client) {
    const { STRIPE_SECRET_KEY } = getEnv();
    if (!STRIPE_SECRET_KEY) {
      throw new Error("STRIPE_SECRET_KEY is not set. Add a Stripe test key to .env.");
    }
    client = new Stripe(STRIPE_SECRET_KEY);
  }
  return client;
}
