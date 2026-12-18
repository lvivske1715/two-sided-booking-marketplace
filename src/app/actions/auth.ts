"use server";

import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { getDb } from "@/db";
import { users } from "@/db/schema";
import { createSession, deleteSession } from "@/lib/auth";
import { homePaths, loginSchema, signupSchema } from "@/lib/auth-rules";
import { hashPassword, verifyPassword } from "@/lib/password";

export type FormState = { error: string } | undefined;

export async function login(_state: FormState, formData: FormData): Promise<FormState> {
  const parsed = loginSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const [user] = await getDb()
    .select({ id: users.id, role: users.role, passwordHash: users.passwordHash })
    .from(users)
    .where(eq(users.email, parsed.data.email));
  if (!user || !(await verifyPassword(parsed.data.password, user.passwordHash))) {
    return { error: "Wrong email or password." };
  }

  await createSession(user.id);
  redirect(homePaths[user.role]);
}

export async function signup(_state: FormState, formData: FormData): Promise<FormState> {
  const parsed = signupSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const { password, ...profile } = parsed.data;
  const [user] = await getDb()
    .insert(users)
    .values({ ...profile, passwordHash: await hashPassword(password) })
    .onConflictDoNothing({ target: users.email })
    .returning({ id: users.id });
  if (!user) return { error: "This email is already registered." };

  await createSession(user.id);
  redirect(homePaths[profile.role]);
}

export async function logout(): Promise<void> {
  await deleteSession();
  redirect("/login");
}
