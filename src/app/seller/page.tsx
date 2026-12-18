import Link from "next/link";
import { SeatsLeft } from "@/app/seats-left";
import { requireUser } from "@/lib/auth";
import { formatDateTime, formatPrice } from "@/lib/offer-rules";
import { listSellerOffers } from "@/lib/offers";
import { StripeStatus } from "./stripe-status";

export default async function SellerPage() {
  const seller = await requireUser("seller");
  const offers = await listSellerOffers(seller.id);

  return (
    <main className="mx-auto w-full max-w-3xl px-6 py-12">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-semibold tracking-tight">My offers</h1>
        <Link href="/seller/offers/new" className="rounded-md bg-neutral-900 px-4 py-2 text-sm font-medium text-white">
          New offer
        </Link>
      </div>
      <StripeStatus seller={seller} />
      {offers.length === 0 ? (
        <p className="mt-6 text-neutral-600">You have no offers yet.</p>
      ) : (
        <table className="mt-6 w-full text-left text-sm">
          <thead className="text-neutral-500">
            <tr>
              <th className="py-2 font-normal">Offer</th>
              <th className="py-2 font-normal">When</th>
              <th className="py-2 font-normal">Price</th>
              <th className="py-2 font-normal">Seats</th>
            </tr>
          </thead>
          <tbody>
            {offers.map((offer) => (
              <tr key={offer.id} className="border-t border-neutral-200">
                <td className="py-2">
                  <Link href={`/offers/${offer.id}`} className="underline">
                    {offer.title}
                  </Link>
                </td>
                <td className="py-2">{formatDateTime(offer.startsAt)}</td>
                <td className="py-2">{formatPrice(offer.priceCents)}</td>
                <td className="py-2">
                  <SeatsLeft capacity={offer.capacity} seatsBooked={offer.seatsBooked} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </main>
  );
}
