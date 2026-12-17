import { requireUser } from "@/lib/auth";

export default async function SellerPage() {
  const user = await requireUser("seller");

  return (
    <main className="mx-auto w-full max-w-3xl px-6 py-16">
      <h1 className="text-3xl font-semibold">Seller dashboard</h1>
      <p className="mt-2 text-neutral-600">Signed in as {user.name}.</p>
    </main>
  );
}
