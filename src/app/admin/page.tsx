import { SalesSummaryCards } from "@/app/sales-summary";
import { SalesTable } from "@/app/sales-table";
import { getDb } from "@/db";
import { requireUser } from "@/lib/auth";
import { listSales, listSellers, salesSummary } from "@/lib/dashboards";

export default async function AdminPage() {
  await requireUser("admin");
  const db = getDb();
  const [summary, sellers, sales] = await Promise.all([salesSummary(db), listSellers(db), listSales(db)]);

  return (
    <main className="mx-auto w-full max-w-4xl px-6 py-12">
      <h1 className="text-3xl font-semibold tracking-tight">Admin</h1>
      <SalesSummaryCards summary={summary} perspective="admin" />

      <h2 className="mt-12 text-xl font-semibold">Sellers</h2>
      <table className="mt-4 w-full text-left text-sm">
        <thead className="text-neutral-500">
          <tr>
            <th className="py-2 font-normal">Name</th>
            <th className="py-2 font-normal">Email</th>
            <th className="py-2 font-normal">Offers</th>
            <th className="py-2 font-normal">Stripe</th>
          </tr>
        </thead>
        <tbody>
          {sellers.map((seller) => (
            <tr key={seller.id} className="border-t border-neutral-200">
              <td className="py-2">{seller.name}</td>
              <td className="py-2">{seller.email}</td>
              <td className="py-2">{seller.offerCount}</td>
              <td className="py-2">{seller.stripeOnboarded ? "Connected" : "Not connected"}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <h2 className="mt-12 text-xl font-semibold">Bookings</h2>
      <SalesTable sales={sales} showSeller />
    </main>
  );
}
