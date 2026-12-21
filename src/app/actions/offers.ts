"use server";

import { redirect } from "next/navigation";
import type { FormState } from "@/app/action-form";
import { getDb } from "@/db";
import { offers } from "@/db/schema";
import { requireUser } from "@/lib/auth";
import { offerSchema } from "@/lib/offer-rules";

export async function createOffer(_state: FormState, formData: FormData): Promise<FormState> {
  const seller = await requireUser("seller");
  const parsed = offerSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  await getDb().insert(offers).values({ ...parsed.data, sellerId: seller.id });
  redirect("/seller");
}
