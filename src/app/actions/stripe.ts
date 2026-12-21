"use server";

import { redirect } from "next/navigation";
import type { FormState } from "@/app/action-form";
import { requireUser } from "@/lib/auth";
import { createDashboardLink, createOnboardingLink, type Seller } from "@/lib/stripe-connect";

async function redirectToStripe(createLink: (seller: Seller) => Promise<string>): Promise<FormState> {
  const seller = await requireUser("seller");

  let url: string;
  try {
    url = await createLink(seller);
  } catch (error) {
    console.error("Stripe link failed:", error);
    return { error: "Could not connect to Stripe. Please try again." };
  }
  redirect(url);
}

export async function connectStripe(): Promise<FormState> {
  return redirectToStripe(createOnboardingLink);
}

export async function openStripeDashboard(): Promise<FormState> {
  return redirectToStripe(createDashboardLink);
}
