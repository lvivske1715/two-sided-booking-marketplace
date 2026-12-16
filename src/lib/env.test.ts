import { describe, expect, it } from "vitest";
import { parseEnv } from "./env";

const valid = {
  DATABASE_URL: "postgresql://user:pass@localhost:5433/db",
  APP_URL: "http://localhost:3000",
};

describe("parseEnv", () => {
  it("accepts a config without Stripe keys", () => {
    const env = parseEnv({ ...valid, STRIPE_SECRET_KEY: "", STRIPE_WEBHOOK_SECRET: "" });
    expect(env.STRIPE_SECRET_KEY).toBeUndefined();
    expect(env.STRIPE_WEBHOOK_SECRET).toBeUndefined();
  });

  it("accepts a Stripe test key", () => {
    const env = parseEnv({ ...valid, STRIPE_SECRET_KEY: "sk_test_example" });
    expect(env.STRIPE_SECRET_KEY).toBe("sk_test_example");
  });

  it("rejects a live key without printing it", () => {
    const parse = () => parseEnv({ ...valid, STRIPE_SECRET_KEY: "sk_live_example" });
    expect(parse).toThrow(/STRIPE_SECRET_KEY/);
    expect(parse).not.toThrow(/sk_live_example/);
  });

  it("names the missing variable", () => {
    expect(() => parseEnv({ APP_URL: valid.APP_URL })).toThrow(/DATABASE_URL/);
  });
});
