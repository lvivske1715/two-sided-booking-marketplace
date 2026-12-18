import { describe, expect, it } from "vitest";
import { bookingSchema, priceBooking } from "./booking-rules";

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
