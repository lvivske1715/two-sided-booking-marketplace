import { describe, expect, it } from "vitest";
import { formatDateTime, formatPrice, fromZonedTime, offerSchema } from "./offer-rules";

describe("fromZonedTime", () => {
  it("reads winter times as UTC+2", () => {
    expect(fromZonedTime("2027-01-15T18:30").toISOString()).toBe("2027-01-15T16:30:00.000Z");
  });

  it("reads summer times as UTC+3", () => {
    expect(fromZonedTime("2027-07-15T18:30").toISOString()).toBe("2027-07-15T15:30:00.000Z");
  });

  it("round-trips with formatDateTime", () => {
    expect(formatDateTime(fromZonedTime("2027-03-28T09:05"))).toBe("28 Mar 2027, 09:05");
  });
});

describe("formatPrice", () => {
  it("formats cents as dollars", () => {
    expect(formatPrice(4550)).toBe("$45.50");
  });
});

const valid = {
  title: "  Pottery workshop ",
  description: "",
  startsAt: "2099-05-01T10:00",
  priceCents: "45.5",
  capacity: "8",
};

describe("offerSchema", () => {
  it("parses a valid offer", () => {
    expect(offerSchema.parse(valid)).toEqual({
      title: "Pottery workshop",
      description: "",
      startsAt: new Date("2099-05-01T07:00:00.000Z"),
      priceCents: 4550,
      capacity: 8,
    });
  });

  it.each([
    ["a past date", { startsAt: "2020-01-01T10:00" }, "The date must be in the future."],
    ["a missing date", { startsAt: "" }, "Choose a date and time."],
    ["a price with three decimals", { priceCents: "1.234" }, "Enter a price like 25 or 25.50."],
    ["a price under Stripe's minimum", { priceCents: "0.49" }, "The minimum price is $0.50."],
    ["zero seats", { capacity: "0" }, "Offer at least 1 seat."],
    ["fractional seats", { capacity: "2.5" }, "Seats must be a whole number."],
    ["an empty title", { title: "   " }, "Enter a title."],
  ])("rejects %s", (_name, override, message) => {
    const result = offerSchema.safeParse({ ...valid, ...override });
    expect(result.error?.issues[0].message).toBe(message);
  });
});
