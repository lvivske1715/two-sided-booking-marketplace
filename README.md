# Two-Sided Booking Marketplace (Stripe Connect)

[![CI](https://github.com/lvivske1715/two-sided-booking-marketplace/actions/workflows/ci.yml/badge.svg)](https://github.com/lvivske1715/two-sided-booking-marketplace/actions/workflows/ci.yml)

A marketplace where sellers publish offers with a date and limited capacity, and buyers book and pay online. The platform keeps a commission on each booking, and the rest goes to the seller through Stripe Connect.

## Features

- **Three roles:** seller, buyer, and admin
- **Stripe Connect payments:** automatic platform commission and seller payouts
- **Full refunds:** reverse both the seller's share and the platform commission
- **No overbooking:** capacity is enforced in the database, even for simultaneous bookings
- **Idempotent webhooks:** a repeated Stripe event is never processed twice
- **Dashboards:** seller earnings and payouts, and an admin panel for the whole platform

## Screenshots

| Catalog | Offer page |
| --- | --- |
| ![Catalog of upcoming offers](docs/screenshots/catalog.png) | ![Offer page with the booking form](docs/screenshots/offer.png) |
| **My bookings** | **Seller dashboard** |
| ![Buyer bookings after payment](docs/screenshots/my-bookings.png) | ![Seller earnings, offers and bookings](docs/screenshots/seller-dashboard.png) |

![Admin panel with platform totals, sellers and bookings](docs/screenshots/admin.png)

## Tech stack

Next.js, TypeScript, PostgreSQL, Drizzle ORM, Stripe Connect, Tailwind CSS, Vitest

## Getting started

Requires Node.js 22.12+ and Docker.

```bash
npm install
cp .env.example .env
npm run db:up
npm run db:migrate
npm run db:seed
npm run dev
```

Open http://localhost:3000. To check the database connection, open http://localhost:3000/api/health.

Log in at http://localhost:3000/login with any demo account. The password for all of them is `demo1234`.

| Role | Email |
| --- | --- |
| Admin | `admin@example.com` |
| Seller | `anna@example.com`, `mark@example.com` |
| Buyer | `olena@example.com`, `taras@example.com` |

New users can sign up as a buyer or a seller. Admins exist only in the demo data.

The demo sellers are not connected to Stripe, so their offers cannot be booked yet. Follow [Stripe setup](#stripe-setup) and connect a seller first.

### Environment variables

| Variable | Required | Description |
| --- | --- | --- |
| `DATABASE_URL` | yes | PostgreSQL connection string. `docker-compose.yml` runs it on port 5435 |
| `APP_URL` | yes | Public URL of the app, used for Stripe redirects |
| `STRIPE_SECRET_KEY` | for payments | Stripe test secret key (`sk_test_...`). Live keys are rejected |
| `STRIPE_WEBHOOK_SECRET` | for payments | Webhook signing secret (`whsec_...`) printed by `stripe listen` |

The home page lists upcoming offers. Sellers create offers with a date, price and number of seats at http://localhost:3000/seller. Dates are entered and shown in Kyiv time. Buyers book seats on an offer page, pay with Stripe Checkout and see their bookings at http://localhost:3000/bookings. Seats are held for 30 minutes while the buyer pays. Offers can be booked only after the seller has connected Stripe.

## Stripe setup

Sellers connect a Stripe Express account before they get paid. To try it:

1. Turn on Connect in the [Stripe dashboard](https://dashboard.stripe.com/test/connect/accounts/overview) in a sandbox and choose the marketplace model (you collect payments and pay recipients).
2. Enable **Accounts v1 support** in [API policies](https://dashboard.stripe.com/test/settings/developers/api-policies). New Stripe platforms have it off by default, and the app creates Express accounts with the v1 API.
3. Put your test secret key in `STRIPE_SECRET_KEY` in `.env`. The app rejects live keys.
4. Log in as a seller, open http://localhost:3000/seller and click **Connect with Stripe**. On the Stripe test form, use the test values Stripe suggests.

When you return, the seller page shows whether Stripe has enabled charges and payouts for the account. Without a key the rest of the app still works, and the seller page shows an error only when you try to connect.

### Payments and webhooks

The buyer pays the full price by card on Stripe Checkout, in US dollars. The platform keeps a 10% application fee, and the rest is transferred to the seller's connected account.

A booking becomes **paid** only when Stripe calls the webhook at `/api/stripe/webhook`. If the checkout expires, the booking is cancelled and its seats are released. Every event is stored in `stripe_events`, so a repeated delivery is acknowledged and ignored.

To receive webhooks locally, install the [Stripe CLI](https://docs.stripe.com/stripe-cli) and run:

```bash
stripe listen \
  --events checkout.session.completed,checkout.session.expired,checkout.session.async_payment_succeeded,checkout.session.async_payment_failed,charge.refunded,account.updated \
  --forward-to localhost:3000/api/stripe/webhook \
  --forward-connect-to localhost:3000/api/stripe/webhook
```

Put the printed `whsec_...` secret in `STRIPE_WEBHOOK_SECRET` in `.env`. Pay with the test card `4242 4242 4242 4242`.

### Dashboards

Sellers see their paid sales, the platform fee, their earnings and refunds at http://localhost:3000/seller, with every booking of their offers. Payouts to the bank are made by Stripe; the **Open Stripe dashboard** button opens the seller's Stripe Express dashboard with the payout schedule. The admin panel at http://localhost:3000/admin shows totals for the whole platform, all sellers with their Stripe status, and all bookings. Sellers and the admin can refund paid bookings from these pages.

### Refunds

A buyer can cancel a paid booking and get the full price back until the offer starts. The seller of the offer and an admin can refund at any time. A refund returns both parts of the payment: the seller's share is reversed from the connected account, and the platform fee is refunded too. The seats become free again. A full refund made in the Stripe dashboard is picked up through the `charge.refunded` webhook.

## How it works

1. A buyer books seats. In one transaction the app adds the seats to the offer only if they still fit (`seats_booked + seats <= capacity`) and creates a **pending** booking. A check constraint in PostgreSQL keeps `seats_booked` within the capacity as a second guard.
2. The buyer is sent to Stripe Checkout. The payment is a destination charge: the platform keeps a 10% application fee and Stripe transfers the rest to the seller.
3. Stripe calls the webhook. The event id is inserted into `stripe_events` in the same transaction that updates the booking, so each event is applied once, even when Stripe sends it again or twice at the same time. Payments that settle later are confirmed or released by the `async_payment_succeeded` and `async_payment_failed` events.
4. A refund reverses the transfer to the seller and refunds the application fee, then marks the booking **refunded** and frees the seats.

```
src/
  app/            pages, server actions and the Stripe webhook route
  db/             Drizzle schema, connection and demo data
  lib/            business logic: auth, offers, bookings, payments, dashboards
drizzle/          SQL migrations
```

## Testing

`npm test` runs the unit tests. When `DATABASE_URL` is set, it also runs the database tests, which apply the migrations and check:

- the last seat goes to exactly one of many simultaneous buyers, and capacity is never exceeded under load
- a webhook delivered many times at once marks a booking paid only once
- an expired checkout or a refund frees the seats once, and never for a paid booking
- the Checkout session carries the 10% fee and the seller account, and a refund reverses both
- the webhook route rejects requests with a wrong signature
- a delayed payment is confirmed or released when it settles
- a seller who clicks **Connect with Stripe** twice at once keeps one Stripe account
- dashboard totals count only paid bookings

Stripe is replaced by a mock in tests, so no Stripe key is needed. To run the database tests locally:

```bash
npm run db:up
npm run test:db
```

GitHub Actions runs lint, type checks, migrations, all tests against PostgreSQL, and the production build on every push to `main` and `dev` and on every pull request.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the development server |
| `npm run build` | Build for production |
| `npm run lint` | Run ESLint |
| `npm run typecheck` | Check types |
| `npm test` | Run tests |
| `npm run test:db` | Run the database tests against the database in `.env` |
| `npm run db:up` / `db:down` | Start / stop PostgreSQL |
| `npm run db:generate` | Generate a migration from `src/db/schema.ts` |
| `npm run db:migrate` | Apply migrations |
| `npm run db:seed` | Reset the database to demo data |
| `npm run db:studio` | Browse the database |

> Demo project. Runs in Stripe test mode only; no real payments are processed.
