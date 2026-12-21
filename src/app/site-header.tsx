import Link from "next/link";
import { logout } from "@/app/actions/auth";
import { getCurrentUser } from "@/lib/auth";
import { homePaths } from "@/lib/auth-rules";

export async function SiteHeader() {
  const user = await getCurrentUser();

  return (
    <header className="flex items-center justify-between border-b border-neutral-200 px-6 py-3 text-sm">
      <Link href="/" className="font-semibold">
        Booking Marketplace
      </Link>
      {user ? (
        <div className="flex items-center gap-4">
          {user.role === "buyer" ? (
            <Link href="/bookings">My bookings</Link>
          ) : (
            <Link href={homePaths[user.role]}>Dashboard</Link>
          )}
          <span className="text-neutral-600">
            {user.name} · {user.role}
          </span>
          <form action={logout}>
            <button type="submit" className="underline">
              Log out
            </button>
          </form>
        </div>
      ) : (
        <div className="flex gap-4">
          <Link href="/login">Log in</Link>
          <Link href="/signup">Sign up</Link>
        </div>
      )}
    </header>
  );
}
