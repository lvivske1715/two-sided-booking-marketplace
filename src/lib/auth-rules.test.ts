import { describe, expect, it } from "vitest";
import { loginSchema, signupSchema } from "./auth-rules";

const signup = { name: "Anna", email: "anna@example.com", password: "password1", role: "seller" };

describe("signupSchema", () => {
  it("normalizes the email", () => {
    const result = signupSchema.parse({ ...signup, email: "  Anna@Example.COM " });
    expect(result.email).toBe("anna@example.com");
  });

  it("does not allow signing up as admin", () => {
    expect(signupSchema.safeParse({ ...signup, role: "admin" }).success).toBe(false);
  });

  it("requires a password of at least 8 characters", () => {
    expect(signupSchema.safeParse({ ...signup, password: "short" }).success).toBe(false);
  });
});

describe("loginSchema", () => {
  it("rejects an invalid email", () => {
    expect(loginSchema.safeParse({ email: "nope", password: "x" }).success).toBe(false);
  });
});
