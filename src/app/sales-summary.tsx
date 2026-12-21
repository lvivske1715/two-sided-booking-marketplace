import type { SalesSummary } from "@/lib/dashboards";
import { formatPrice } from "@/lib/offer-rules";

type Props = { summary: SalesSummary; perspective: "seller" | "admin" };

export function SalesSummaryCards({ summary, perspective }: Props) {
  const cards =
    perspective === "seller"
      ? [
          ["Paid sales", formatPrice(summary.grossCents)],
          ["Platform fee", formatPrice(summary.feeCents)],
          ["Your earnings", formatPrice(summary.netCents)],
          ["Refunded", formatPrice(summary.refundedCents)],
        ]
      : [
          ["Paid bookings", String(summary.paidCount)],
          ["Sales", formatPrice(summary.grossCents)],
          ["Platform revenue", formatPrice(summary.feeCents)],
          ["Refunded", formatPrice(summary.refundedCents)],
        ];

  return (
    <dl className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-4">
      {cards.map(([label, value]) => (
        <div key={label} className="rounded-lg border border-neutral-200 p-4">
          <dt className="text-sm text-neutral-500">{label}</dt>
          <dd className="mt-1 text-xl font-semibold">{value}</dd>
        </div>
      ))}
    </dl>
  );
}
