"use server";

import { redirect } from "next/navigation";
import type { FormState } from "@/app/action-form";
import { requireUser } from "@/lib/auth";
import { createOnboardingLink } from "@/lib/stripe-connect";

export async function connectStripe(): Promise<FormState> {
  const seller = await requireUser("seller");

  let onboardingUrl: string;
  try {
    onboardingUrl = await createOnboardingLink(seller);
  } catch (error) {
    console.error("Stripe onboarding failed:", error);
    return { error: "Could not connect to Stripe. Please try again." };
  }
  redirect(onboardingUrl);
}
