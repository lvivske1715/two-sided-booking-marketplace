import Link from "next/link";
import { ActionForm } from "@/app/action-form";
import { refundBooking } from "@/app/actions/refunds";
import type { Sale } from "@/lib/dashboards";
import { formatDateTime, formatPrice } from "@/lib/offer-rules";

export function SalesTable({ sales, showSeller = false }: { sales: Sale[]; showSeller?: boolean }) {
  if (sales.length === 0) return <p className="mt-4 text-neutral-600">No bookings yet.</p>;

  return (
    <table className="mt-4 w-full text-left text-sm">
      <thead className="text-neutral-500">
        <tr>
          <th className="py-2 font-normal">Offer</th>
          {showSeller && <th className="py-2 font-normal">Seller</th>}
          <th className="py-2 font-normal">Buyer</th>
          <th className="py-2 font-normal">Seats</th>
          <th className="py-2 font-normal">Total</th>
          <th className="py-2 font-normal">Fee</th>
          <th className="py-2 font-normal">Status</th>
          <th className="py-2 font-normal" />
        </tr>
      </thead>
      <tbody>
        {sales.map((sale) => (
          <tr key={sale.id} className="border-t border-neutral-200 align-top">
            <td className="py-2">
              <Link href={`/offers/${sale.offerId}`} className="underline">
                {sale.title}
              </Link>
              <div className="text-neutral-500">{formatDateTime(sale.startsAt)}</div>
            </td>
            {showSeller && <td className="py-2">{sale.sellerName}</td>}
            <td className="py-2">{sale.buyerName}</td>
            <td className="py-2">{sale.seats}</td>
            <td className="py-2">{formatPrice(sale.amountCents)}</td>
            <td className="py-2">{formatPrice(sale.feeCents)}</td>
            <td className="py-2 capitalize">{sale.status}</td>
            <td className="py-2">
              {sale.status === "paid" && sale.paymentIntentId && (
                <ActionForm action={refundBooking} submitLabel="Refund">
                  <input type="hidden" name="bookingId" value={sale.id} />
                </ActionForm>
              )}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
