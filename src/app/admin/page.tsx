import { requireUser } from "@/lib/auth";

export default async function AdminPage() {
  const user = await requireUser("admin");

  return (
    <main className="mx-auto w-full max-w-3xl px-6 py-16">
      <h1 className="text-3xl font-semibold">Admin</h1>
      <p className="mt-2 text-neutral-600">Signed in as {user.name}.</p>
    </main>
  );
}
