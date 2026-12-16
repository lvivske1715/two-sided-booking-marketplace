export default function HomePage() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col justify-center gap-4 px-6 py-16">
      <h1 className="text-4xl font-semibold tracking-tight">Booking Marketplace</h1>
      <p className="text-lg text-neutral-600">
        Sellers publish offers with a date and limited capacity. Buyers book and pay online.
      </p>
      <p className="text-sm text-neutral-500">
        Demo project in progress. Stripe test mode only, no real payments.
      </p>
    </main>
  );
}
