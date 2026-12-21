import { notFound } from "next/navigation";
import { SeatsLeft } from "@/app/seats-left";
import { formatDateTime, formatPrice } from "@/lib/offer-rules";
import { getOffer } from "@/lib/offers";
import { BookingSection } from "./booking-section";

export default async function OfferPage({ params }: PageProps<"/offers/[id]">) {
  const offer = await getOffer((await params).id);
  if (!offer) notFound();

  return (
    <main className="mx-auto w-full max-w-2xl px-6 py-12">
      <h1 className="text-3xl font-semibold tracking-tight">{offer.title}</h1>
      <p className="mt-2 text-neutral-600">by {offer.sellerName}</p>
      <dl className="mt-6 grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-sm">
        <dt className="text-neutral-500">When</dt>
        <dd>{formatDateTime(offer.startsAt)} (Kyiv time)</dd>
        <dt className="text-neutral-500">Price</dt>
        <dd>{formatPrice(offer.priceCents)} per seat</dd>
        <dt className="text-neutral-500">Seats</dt>
        <dd>
          <SeatsLeft capacity={offer.capacity} seatsBooked={offer.seatsBooked} />
        </dd>
      </dl>
      {offer.description && <p className="mt-6 whitespace-pre-line">{offer.description}</p>}
      <BookingSection offer={offer} />
    </main>
  );
}
