import Link from "next/link";
import { redirect } from "next/navigation";
import { login } from "@/app/actions/auth";
import { ActionForm, Field } from "@/app/action-form";
import { getCurrentUser } from "@/lib/auth";
import { homePaths } from "@/lib/auth-rules";

export default async function LoginPage() {
  const user = await getCurrentUser();
  if (user) redirect(homePaths[user.role]);

  return (
    <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center gap-6 px-6 py-16">
      <h1 className="text-2xl font-semibold">Log in</h1>
      <ActionForm action={login} submitLabel="Log in">
        <Field label="Email" name="email" type="email" autoComplete="email" />
        <Field label="Password" name="password" type="password" autoComplete="current-password" />
      </ActionForm>
      <p className="text-sm text-neutral-600">
        No account?{" "}
        <Link href="/signup" className="underline">
          Sign up
        </Link>
      </p>
    </main>
  );
}
