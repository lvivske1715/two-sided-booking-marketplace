import { randomUUID } from "node:crypto";
import { eq, inArray } from "drizzle-orm";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import Stripe from "stripe";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { type Database, getDb } from "@/db";
import { bookings, offers, stripeEvents, users } from "@/db/schema";
import { POST } from "@/app/api/stripe/webhook/route";
import { reserveSeats } from "./bookings";
import { startCheckout } from "./checkout";
import { refundPayment } from "./refunds";
import { createOnboardingLink } from "./stripe-connect";

const WEBHOOK_SECRET = "whsec_test_secret";
process.env.APP_URL ??= "http://localhost:3000";
process.env.STRIPE_WEBHOOK_SECRET = WEBHOOK_SECRET;

const stripe = vi.hoisted(() => ({
  accounts: { create: vi.fn(), del: vi.fn() },
  accountLinks: { create: vi.fn() },
  checkout: { sessions: { create: vi.fn() } },
  refunds: { create: vi.fn() },
}));
vi.mock("./stripe", () => ({
  getStripe: () => ({ ...stripe, webhooks: new Stripe("sk_test_unused").webhooks }),
}));

describe.runIf(process.env.DATABASE_URL)("Stripe payments against PostgreSQL", () => {
  let db: Database;
  const sellerId = randomUUID();
  const buyerId = randomUUID();
  const newSellerId = randomUUID();
  const eventIds: string[] = [];

  async function reserve(seats: number) {
    const [offer] = await db
      .insert(offers)
      .values({
        sellerId,
        title: "Concert",
        startsAt: new Date(Date.now() + 86_400_000),
        priceCents: 2500,
        capacity: 5,
      })
      .returning({ id: offers.id });
    return (await reserveSeats(db, { offerId: offer.id, buyerId, seats }))!;
  }

  async function booking(id: string) {
    const [row] = await db
      .select({ status: bookings.status, sessionId: bookings.stripeCheckoutSessionId, seatsBooked: offers.seatsBooked })
      .from(bookings)
      .innerJoin(offers, eq(offers.id, bookings.offerId))
      .where(eq(bookings.id, id));
    return row;
  }

  function webhookRequest(payload: object, secret = WEBHOOK_SECRET) {
    const body = JSON.stringify(payload);
    const signature = Stripe.webhooks.generateTestHeaderString({ payload: body, secret });
    return new Request("http://localhost/api/stripe/webhook", {
      method: "POST",
      body,
      headers: { "stripe-signature": signature },
    });
  }

  beforeAll(async () => {
    db = getDb();
    await migrate(db, { migrationsFolder: "drizzle" });
    await db.insert(users).values([
      {
        id: sellerId,
        email: `${sellerId}@test.example`,
        name: "Seller",
        passwordHash: "",
        role: "seller",
        stripeAccountId: `acct_${sellerId}`,
        stripeOnboarded: true,
      },
      { id: buyerId, email: `${buyerId}@test.example`, name: "Buyer", passwordHash: "", role: "buyer" },
      { id: newSellerId, email: `${newSellerId}@test.example`, name: "New seller", passwordHash: "", role: "seller" },
    ]);
  });

  beforeEach(() => {
    vi.resetAllMocks();
  });

  afterAll(async () => {
    await db.delete(stripeEvents).where(inArray(stripeEvents.id, eventIds));
    await db.delete(bookings).where(eq(bookings.buyerId, buyerId));
    await db.delete(offers).where(eq(offers.sellerId, sellerId));
    await db.delete(users).where(inArray(users.id, [sellerId, buyerId, newSellerId]));
    await db.$client.end();
  });

  it("sends the price, the 10% fee and the seller account to Stripe Checkout", async () => {
    const reservation = await reserve(2);
    stripe.checkout.sessions.create.mockResolvedValue({ id: "cs_test_1", url: "https://checkout.stripe.com/c/1" });

    expect(await startCheckout(reservation)).toBe("https://checkout.stripe.com/c/1");

    const [params, options] = stripe.checkout.sessions.create.mock.calls[0];
    expect(params).toMatchObject({
      mode: "payment",
      allowed_payment_method_types: ["card"],
      adaptive_pricing: { enabled: false },
      client_reference_id: reservation.bookingId,
      line_items: [{ quantity: 2, price_data: { currency: "usd", unit_amount: 2500 } }],
      payment_intent_data: {
        application_fee_amount: 500,
        transfer_data: { destination: `acct_${sellerId}` },
      },
    });
    expect(options).toEqual({ idempotencyKey: `checkout-${reservation.bookingId}` });
    expect(await booking(reservation.bookingId)).toMatchObject({ status: "pending", sessionId: "cs_test_1" });
  });

  it("releases the seats when Stripe Checkout cannot be started", async () => {
    const reservation = await reserve(3);
    stripe.checkout.sessions.create.mockRejectedValue(new Error("Stripe is down"));
    vi.spyOn(console, "error").mockImplementation(() => {});

    expect(await startCheckout(reservation)).toBeNull();
    expect(await booking(reservation.bookingId)).toMatchObject({ status: "cancelled", seatsBooked: 0 });
  });

  it("refunds the seller share and the platform fee", async () => {
    const reservation = await reserve(1);
    await db
      .update(bookings)
      .set({ status: "paid", stripePaymentIntentId: "pi_refund_1" })
      .where(eq(bookings.id, reservation.bookingId));
    stripe.refunds.create.mockResolvedValue({ id: "re_1" });

    expect(await refundPayment("pi_refund_1")).toBe(true);

    expect(stripe.refunds.create).toHaveBeenCalledWith(
      { payment_intent: "pi_refund_1", reverse_transfer: true, refund_application_fee: true },
      { idempotencyKey: "refund-pi_refund_1" },
    );
    expect(await booking(reservation.bookingId)).toMatchObject({ status: "refunded", seatsBooked: 0 });
  });

  it("keeps the booking paid when the refund fails", async () => {
    const reservation = await reserve(1);
    await db
      .update(bookings)
      .set({ status: "paid", stripePaymentIntentId: "pi_refund_2" })
      .where(eq(bookings.id, reservation.bookingId));
    stripe.refunds.create.mockRejectedValue(new Error("Stripe is down"));
    vi.spyOn(console, "error").mockImplementation(() => {});

    expect(await refundPayment("pi_refund_2")).toBe(false);
    expect(await booking(reservation.bookingId)).toMatchObject({ status: "paid", seatsBooked: 1 });
  });

  it("rejects webhooks with a wrong signature", async () => {
    const response = await POST(
      webhookRequest({ id: "evt_forged", type: "checkout.session.completed" }, "whsec_wrong"),
    );

    expect(response.status).toBe(400);
  });

  it("processes a signed webhook once and acknowledges repeats", async () => {
    const reservation = await reserve(1);
    const event = {
      id: `evt_${randomUUID()}`,
      object: "event",
      type: "checkout.session.completed",
      data: {
        object: {
          id: "cs_test_2",
          client_reference_id: reservation.bookingId,
          payment_status: "paid",
          payment_intent: "pi_2",
        },
      },
    };
    eventIds.push(event.id);

    const first = await POST(webhookRequest(event));
    const second = await POST(webhookRequest(event));

    expect(await first.json()).toEqual({ received: true, duplicate: false });
    expect(await second.json()).toEqual({ received: true, duplicate: true });
    expect((await booking(reservation.bookingId)).status).toBe("paid");
  });

  it("keeps one Stripe account when a seller connects twice at the same time", async () => {
    let created = 0;
    stripe.accounts.create.mockImplementation(async () => ({ id: `acct_new_${++created}` }));
    stripe.accountLinks.create.mockImplementation(async ({ account }) => ({
      url: `https://connect.stripe.com/${account}`,
    }));
    const seller = { id: newSellerId, email: "new@test.example", stripeAccountId: null, stripeOnboarded: false };

    const links = await Promise.all([createOnboardingLink(seller), createOnboardingLink(seller)]);

    const [stored] = await db.select({ id: users.stripeAccountId }).from(users).where(eq(users.id, newSellerId));
    expect(links).toEqual([`https://connect.stripe.com/${stored.id}`, `https://connect.stripe.com/${stored.id}`]);
    expect(stripe.accounts.del).toHaveBeenCalledTimes(1);
    expect(stripe.accounts.del).not.toHaveBeenCalledWith(stored.id);
  });
});
