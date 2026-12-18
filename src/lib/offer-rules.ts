import { z } from "zod";

export const TIME_ZONE = "Europe/Kyiv";

const zoneParts = new Intl.DateTimeFormat("en-US", {
  timeZone: TIME_ZONE,
  hourCycle: "h23",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
});

function zoneOffsetMs(instant: Date): number {
  const p = Object.fromEntries(zoneParts.formatToParts(instant).map(({ type, value }) => [type, Number(value)]));
  const wallClock = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  return wallClock - instant.getTime();
}

export function fromZonedTime(local: string): Date {
  const wallClock = new Date(`${local}:00Z`).getTime();
  const guess = wallClock - zoneOffsetMs(new Date(wallClock));
  return new Date(wallClock - zoneOffsetMs(new Date(guess)));
}

const dateTimeFormat = new Intl.DateTimeFormat("en-GB", {
  timeZone: TIME_ZONE,
  dateStyle: "medium",
  timeStyle: "short",
});

export function formatDateTime(date: Date): string {
  return dateTimeFormat.format(date);
}

const priceFormat = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });

export function formatPrice(cents: number): string {
  return priceFormat.format(cents / 100);
}

export const offerSchema = z.object({
  title: z.string().trim().min(1, "Enter a title.").max(120, "Keep the title under 120 characters."),
  description: z.string().trim().max(2000, "Keep the description under 2000 characters."),
  startsAt: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/, "Choose a date and time.")
    .transform(fromZonedTime)
    .refine((date) => date.getTime() > Date.now(), "The date must be in the future."),
  priceCents: z
    .string()
    .trim()
    .regex(/^\d+(\.\d{1,2})?$/, "Enter a price like 25 or 25.50.")
    .transform((price) => Math.round(Number(price) * 100))
    .pipe(z.number().min(50, "The minimum price is $0.50.").max(1_000_000, "The maximum price is $10,000.")),
  capacity: z.coerce
    .number<string>()
    .int("Seats must be a whole number.")
    .min(1, "Offer at least 1 seat.")
    .max(1000, "Offer at most 1000 seats."),
});
