import Link from "next/link";
import { formatDateTime, formatPrice } from "@/lib/offer-rules";
import { listUpcomingOffers } from "@/lib/offers";
import { SeatsLeft } from "./seats-left";

export default async function CatalogPage() {
  const offers = await listUpcomingOffers();

  return (
    <main className="mx-auto w-full max-w-3xl px-6 py-12">
      <h1 className="text-3xl font-semibold tracking-tight">Upcoming offers</h1>
      {offers.length === 0 ? (
        <p className="mt-6 text-neutral-600">No upcoming offers yet.</p>
      ) : (
        <ul className="mt-6 flex flex-col gap-3">
          {offers.map((offer) => (
            <li key={offer.id}>
              <Link
                href={`/offers/${offer.id}`}
                className="flex items-start justify-between gap-4 rounded-lg border border-neutral-200 p-4 hover:border-neutral-400"
              >
                <div>
                  <h2 className="font-medium">{offer.title}</h2>
                  <p className="text-sm text-neutral-600">
                    {formatDateTime(offer.startsAt)} · {offer.sellerName}
                  </p>
                </div>
                <div className="shrink-0 text-right text-sm">
                  <p className="font-medium">{formatPrice(offer.priceCents)}</p>
                  <SeatsLeft capacity={offer.capacity} seatsBooked={offer.seatsBooked} />
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
