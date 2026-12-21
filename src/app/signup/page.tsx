import Link from "next/link";
import { redirect } from "next/navigation";
import { signup } from "@/app/actions/auth";
import { ActionForm, Field } from "@/app/action-form";
import { getCurrentUser } from "@/lib/auth";
import { homePaths } from "@/lib/auth-rules";

export default async function SignupPage() {
  const user = await getCurrentUser();
  if (user) redirect(homePaths[user.role]);

  return (
    <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center gap-6 px-6 py-16">
      <h1 className="text-2xl font-semibold">Create an account</h1>
      <ActionForm action={signup} submitLabel="Sign up">
        <Field label="Name" name="name" autoComplete="name" />
        <Field label="Email" name="email" type="email" autoComplete="email" />
        <Field label="Password" name="password" type="password" minLength={8} autoComplete="new-password" />
        <fieldset className="flex gap-6 text-sm">
          <legend className="mb-1 font-medium">I want to</legend>
          <label className="flex items-center gap-2">
            <input type="radio" name="role" value="buyer" defaultChecked /> Book offers
          </label>
          <label className="flex items-center gap-2">
            <input type="radio" name="role" value="seller" /> Sell offers
          </label>
        </fieldset>
      </ActionForm>
      <p className="text-sm text-neutral-600">
        Already registered?{" "}
        <Link href="/login" className="underline">
          Log in
        </Link>
      </p>
    </main>
  );
}
