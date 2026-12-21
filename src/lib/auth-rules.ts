import { z } from "zod";
import type { userRole } from "@/db/schema";

export type Role = (typeof userRole.enumValues)[number];

const email = z.string().trim().toLowerCase().pipe(z.email("Enter a valid email."));

export const loginSchema = z.object({
  email,
  password: z.string().min(1, "Enter your password."),
});

export const signupSchema = z.object({
  name: z.string().trim().min(1, "Enter your name.").max(100),
  email,
  password: z.string().min(8, "Password must be at least 8 characters.").max(200),
  role: z.enum(["buyer", "seller"], "Choose buyer or seller."),
});

export const homePaths: Record<Role, string> = {
  buyer: "/",
  seller: "/seller",
  admin: "/admin",
};
