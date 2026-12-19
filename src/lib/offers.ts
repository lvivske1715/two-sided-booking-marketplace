import "server-only";
import { asc, desc, eq, gt } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { offers, users } from "@/db/schema";

const offerFields = {
  id: offers.id,
  title: offers.title,
  description: offers.description,
  startsAt: offers.startsAt,
  priceCents: offers.priceCents,
  capacity: offers.capacity,
  seatsBooked: offers.seatsBooked,
  sellerName: users.name,
  sellerOnboarded: users.stripeOnboarded,
};

function selectOffers() {
  return getDb().select(offerFields).from(offers).innerJoin(users, eq(users.id, offers.sellerId));
}

export function listUpcomingOffers() {
  return selectOffers().where(gt(offers.startsAt, new Date())).orderBy(asc(offers.startsAt));
}

export function listSellerOffers(sellerId: string) {
  return selectOffers().where(eq(offers.sellerId, sellerId)).orderBy(desc(offers.startsAt));
}

export async function getOffer(id: string) {
  if (!z.uuid().safeParse(id).success) return null;
  const [offer] = await selectOffers().where(eq(offers.id, id));
  return offer ?? null;
}
