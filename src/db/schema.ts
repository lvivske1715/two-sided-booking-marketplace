import { sql } from "drizzle-orm";
import { boolean, check, index, integer, pgEnum, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";

export const userRole = pgEnum("user_role", ["buyer", "seller", "admin"]);

export const bookingStatus = pgEnum("booking_status", ["pending", "paid", "cancelled", "refunded"]);

const id = () => uuid().primaryKey().defaultRandom();
const createdAt = () => timestamp({ withTimezone: true }).notNull().defaultNow();

export const users = pgTable("users", {
  id: id(),
  email: text().notNull().unique(),
  name: text().notNull(),
  passwordHash: text().notNull(),
  role: userRole().notNull().default("buyer"),
  stripeAccountId: text().unique(),
  stripeOnboarded: boolean().notNull().default(false),
  createdAt: createdAt(),
});

export const sessions = pgTable(
  "sessions",
  {
    id: text().primaryKey(),
    userId: uuid()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    expiresAt: timestamp({ withTimezone: true }).notNull(),
  },
  (t) => [index("sessions_user_idx").on(t.userId)],
);

export const offers = pgTable(
  "offers",
  {
    id: id(),
    sellerId: uuid()
      .notNull()
      .references(() => users.id),
    title: text().notNull(),
    description: text().notNull().default(""),
    startsAt: timestamp({ withTimezone: true }).notNull(),
    priceCents: integer().notNull(),
    capacity: integer().notNull(),
    seatsBooked: integer().notNull().default(0),
    createdAt: createdAt(),
  },
  (t) => [
    check("offers_price_positive", sql`${t.priceCents} > 0`),
    check("offers_capacity_positive", sql`${t.capacity} > 0`),
    check("offers_seats_within_capacity", sql`${t.seatsBooked} between 0 and ${t.capacity}`),
    index("offers_seller_idx").on(t.sellerId),
    index("offers_starts_at_idx").on(t.startsAt),
  ],
);

export const bookings = pgTable(
  "bookings",
  {
    id: id(),
    offerId: uuid()
      .notNull()
      .references(() => offers.id),
    buyerId: uuid()
      .notNull()
      .references(() => users.id),
    seats: integer().notNull(),
    status: bookingStatus().notNull().default("pending"),
    amountCents: integer().notNull(),
    feeCents: integer().notNull(),
    stripeCheckoutSessionId: text().unique(),
    stripePaymentIntentId: text().unique(),
    createdAt: createdAt(),
  },
  (t) => [
    check("bookings_seats_positive", sql`${t.seats} > 0`),
    check("bookings_amount_positive", sql`${t.amountCents} > 0`),
    check("bookings_fee_within_amount", sql`${t.feeCents} between 0 and ${t.amountCents}`),
    index("bookings_offer_idx").on(t.offerId),
    index("bookings_buyer_idx").on(t.buyerId),
  ],
);

export const stripeEvents = pgTable("stripe_events", {
  id: text().primaryKey(),
  type: text().notNull(),
  receivedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
});

