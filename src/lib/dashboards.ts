import { count, desc, eq, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import type { Database } from "@/db";
import { bookings, offers, users } from "@/db/schema";

const buyers = alias(users, "buyers");
const sellers = alias(users, "sellers");

function sumWhere(column: typeof bookings.amountCents | typeof bookings.feeCents, status: "paid" | "refunded") {
  return sql<number>`coalesce(sum(${column}) filter (where ${bookings.status} = ${status}), 0)`.mapWith(Number);
}

function sellerFilter(sellerId?: string) {
  return sellerId ? eq(offers.sellerId, sellerId) : undefined;
}

export async function salesSummary(db: Database, sellerId?: string) {
  const [summary] = await db
    .select({
      paidCount: sql<number>`count(*) filter (where ${bookings.status} = 'paid')`.mapWith(Number),
      grossCents: sumWhere(bookings.amountCents, "paid"),
      feeCents: sumWhere(bookings.feeCents, "paid"),
      refundedCents: sumWhere(bookings.amountCents, "refunded"),
    })
    .from(bookings)
    .innerJoin(offers, eq(offers.id, bookings.offerId))
    .where(sellerFilter(sellerId));
  return { ...summary, netCents: summary.grossCents - summary.feeCents };
}

export type SalesSummary = Awaited<ReturnType<typeof salesSummary>>;

export function listSales(db: Database, sellerId?: string) {
  return db
    .select({
      id: bookings.id,
      offerId: offers.id,
      title: offers.title,
      startsAt: offers.startsAt,
      buyerName: buyers.name,
      sellerName: sellers.name,
      seats: bookings.seats,
      amountCents: bookings.amountCents,
      feeCents: bookings.feeCents,
      status: bookings.status,
      paymentIntentId: bookings.stripePaymentIntentId,
    })
    .from(bookings)
    .innerJoin(offers, eq(offers.id, bookings.offerId))
    .innerJoin(buyers, eq(buyers.id, bookings.buyerId))
    .innerJoin(sellers, eq(sellers.id, offers.sellerId))
    .where(sellerFilter(sellerId))
    .orderBy(desc(bookings.createdAt))
    .limit(100);
}

export type Sale = Awaited<ReturnType<typeof listSales>>[number];

export function listSellers(db: Database) {
  return db
    .select({
      id: users.id,
      name: users.name,
      email: users.email,
      stripeOnboarded: users.stripeOnboarded,
      offerCount: count(offers.id),
    })
    .from(users)
    .leftJoin(offers, eq(offers.sellerId, users.id))
    .where(eq(users.role, "seller"))
    .groupBy(users.id)
    .orderBy(users.name);
}
