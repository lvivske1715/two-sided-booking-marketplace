import "server-only";
import { and, eq, isNull } from "drizzle-orm";
import { getDb } from "@/db";
import { users } from "@/db/schema";
import { getEnv } from "./env";
import { getStripe } from "./stripe";

export type Seller = {
  id: string;
  email: string;
  stripeAccountId: string | null;
  stripeOnboarded: boolean;
};

async function getOrCreateAccountId(seller: Seller): Promise<string> {
  if (seller.stripeAccountId) return seller.stripeAccountId;

  const account = await getStripe().accounts.create({
    type: "express",
    email: seller.email,
    capabilities: { card_payments: { requested: true }, transfers: { requested: true } },
    metadata: { userId: seller.id },
  });
  const [saved] = await getDb()
    .update(users)
    .set({ stripeAccountId: account.id })
    .where(and(eq(users.id, seller.id), isNull(users.stripeAccountId)))
    .returning({ id: users.id });
  if (saved) return account.id;

  await getStripe().accounts.del(account.id);
  const [current] = await getDb()
    .select({ stripeAccountId: users.stripeAccountId })
    .from(users)
    .where(eq(users.id, seller.id));
  return current.stripeAccountId!;
}

export async function createOnboardingLink(seller: Seller): Promise<string> {
  const returnUrl = `${getEnv().APP_URL}/seller`;
  const link = await getStripe().accountLinks.create({
    account: await getOrCreateAccountId(seller),
    type: "account_onboarding",
    refresh_url: returnUrl,
    return_url: returnUrl,
  });
  return link.url;
}

export async function syncOnboardingStatus(seller: Seller): Promise<boolean> {
  if (seller.stripeOnboarded) return true;
  if (!seller.stripeAccountId) return false;

  const account = await getStripe().accounts.retrieve(seller.stripeAccountId);
  const onboarded = account.charges_enabled && account.payouts_enabled;
  if (onboarded) {
    await getDb().update(users).set({ stripeOnboarded: true }).where(eq(users.id, seller.id));
  }
  return onboarded;
}

export async function createDashboardLink(seller: Seller): Promise<string> {
  if (!seller.stripeAccountId) throw new Error("Seller has no Stripe account");
  const link = await getStripe().accounts.createLoginLink(seller.stripeAccountId);
  return link.url;
}
