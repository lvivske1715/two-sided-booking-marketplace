import { describe, expect, it } from "vitest";
import { bookingSchema, canRefund, priceBooking } from "./booking-rules";

describe("priceBooking", () => {
  it("charges per seat and takes a 10% fee", () => {
    expect(priceBooking(4500, 2)).toEqual({ amountCents: 9000, feeCents: 900 });
  });

  it("rounds the fee to whole cents", () => {
    expect(priceBooking(55, 1)).toEqual({ amountCents: 55, feeCents: 6 });
  });
});

describe("bookingSchema", () => {
  const offerId = "00000000-0000-4000-9000-000000000001";

  it("parses seats from the form", () => {
    expect(bookingSchema.parse({ offerId, seats: "3" })).toEqual({ offerId, seats: 3 });
  });

  it.each([
    ["zero seats", { offerId, seats: "0" }, "Book at least 1 seat."],
    ["too many seats", { offerId, seats: "11" }, "You can book at most 10 seats at once."],
    ["a bad offer id", { offerId: "nope", seats: "1" }, "This offer does not exist."],
  ])("rejects %s", (_name, input, message) => {
    expect(bookingSchema.safeParse(input).error?.issues[0].message).toBe(message);
  });
});

describe("canRefund", () => {
  const now = new Date("2026-12-20T12:00:00Z");
  const booking = { buyerId: "buyer", sellerId: "seller", startsAt: new Date("2026-12-21T12:00:00Z"), status: "paid" };

  it("lets the buyer cancel before the offer starts", () => {
    expect(canRefund({ id: "buyer", role: "buyer" }, booking, now)).toBe(true);
    expect(canRefund({ id: "buyer", role: "buyer" }, { ...booking, startsAt: now }, now)).toBe(false);
  });

  it("lets the seller of the offer and an admin refund at any time", () => {
    const started = { ...booking, startsAt: new Date("2026-12-01T12:00:00Z") };
    expect(canRefund({ id: "seller", role: "seller" }, started, now)).toBe(true);
    expect(canRefund({ id: "admin", role: "admin" }, started, now)).toBe(true);
  });

  it("refuses other users", () => {
    expect(canRefund({ id: "someone", role: "buyer" }, booking, now)).toBe(false);
    expect(canRefund({ id: "other-seller", role: "seller" }, booking, now)).toBe(false);
  });

  it("refunds only paid bookings", () => {
    for (const status of ["pending", "cancelled", "refunded"]) {
      expect(canRefund({ id: "admin", role: "admin" }, { ...booking, status }, now)).toBe(false);
    }
  });
});
