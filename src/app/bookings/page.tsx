import Link from "next/link";
import { ActionForm } from "@/app/action-form";
import { refundBooking } from "@/app/actions/refunds";
import { getDb } from "@/db";
import { requireUser } from "@/lib/auth";
import { listBuyerBookings } from "@/lib/bookings";
import { formatDateTime, formatPrice } from "@/lib/offer-rules";

export default async function BookingsPage({ searchParams }: PageProps<"/bookings">) {
  const buyer = await requireUser("buyer");
  const [bookings, { paid }] = await Promise.all([listBuyerBookings(getDb(), buyer.id), searchParams]);
  const now = new Date();

  return (
    <main className="mx-auto w-full max-w-3xl px-6 py-12">
      <h1 className="text-3xl font-semibold tracking-tight">My bookings</h1>
      {paid && (
        <p className="mt-4 rounded border border-green-200 bg-green-50 p-3 text-sm text-green-800">
          Payment received. Your booking is confirmed as soon as Stripe notifies us.
        </p>
      )}
      {bookings.length === 0 ? (
        <p className="mt-6 text-neutral-600">
          No bookings yet.{" "}
          <Link href="/" className="underline">
            Browse offers
          </Link>
        </p>
      ) : (
        <table className="mt-6 w-full text-left text-sm">
          <thead className="text-neutral-500">
            <tr>
              <th className="py-2 font-normal">Offer</th>
              <th className="py-2 font-normal">When</th>
              <th className="py-2 font-normal">Seats</th>
              <th className="py-2 font-normal">Total</th>
              <th className="py-2 font-normal">Status</th>
              <th className="py-2 font-normal" />
            </tr>
          </thead>
          <tbody>
            {bookings.map((booking) => (
              <tr key={booking.id} className="border-t border-neutral-200">
                <td className="py-2">
                  <Link href={`/offers/${booking.offerId}`} className="underline">
                    {booking.title}
                  </Link>
                </td>
                <td className="py-2">{formatDateTime(booking.startsAt)}</td>
                <td className="py-2">{booking.seats}</td>
                <td className="py-2">{formatPrice(booking.amountCents)}</td>
                <td className="py-2 capitalize">{booking.status}</td>
                <td className="py-2">
                  {booking.status === "paid" && booking.paymentIntentId && booking.startsAt > now && (
                    <ActionForm action={refundBooking} submitLabel="Cancel and refund">
                      <input type="hidden" name="bookingId" value={booking.id} />
                    </ActionForm>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </main>
  );
}
