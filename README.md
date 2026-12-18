# Two-Sided Booking Marketplace (Stripe Connect)

> **Status: in progress.** The project foundation is ready; the features below are being built.

A marketplace where sellers publish offers with a date and limited capacity, and buyers book and pay online. The platform keeps a commission on each booking, and the rest goes to the seller through Stripe Connect.

## Planned features

- **Three roles:** seller, buyer, and admin
- **Stripe Connect payments:** automatic platform commission and seller payouts
- **Full refunds:** reverse both the seller's share and the platform commission
- **No overbooking:** capacity is enforced in the database, even for simultaneous bookings
- **Idempotent webhooks:** a repeated Stripe event is never processed twice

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

The home page lists upcoming offers. Sellers create offers with a date, price and number of seats at http://localhost:3000/seller. Dates are entered and shown in Kyiv time. Buyers book seats on an offer page and see their bookings at http://localhost:3000/bookings.

## Stripe setup

Sellers connect a Stripe Express account before they get paid. To try it:

1. Turn on Connect in the [Stripe dashboard](https://dashboard.stripe.com/test/connect/accounts/overview) in test mode.
2. Put your test secret key in `STRIPE_SECRET_KEY` in `.env`. The app rejects live keys.
3. Log in as a seller, open http://localhost:3000/seller and click **Connect with Stripe**. On the Stripe test form, use the test values Stripe suggests.

When you return, the seller page shows whether Stripe has enabled charges and payouts for the account. Without a key the rest of the app still works, and the seller page shows an error only when you try to connect.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the development server |
| `npm run build` | Build for production |
| `npm run lint` | Run ESLint |
| `npm run typecheck` | Check types |
| `npm test` | Run tests |
| `npm run test:db` | Run the concurrent booking test against the database in `.env` |
| `npm run db:up` / `db:down` | Start / stop PostgreSQL |
| `npm run db:generate` | Generate a migration from `src/db/schema.ts` |
| `npm run db:migrate` | Apply migrations |
| `npm run db:seed` | Reset the database to demo data |
| `npm run db:studio` | Browse the database |

> Demo project. Runs in Stripe test mode only; no real payments are processed.
