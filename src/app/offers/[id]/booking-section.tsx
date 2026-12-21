import Link from "next/link";
import { ActionForm, Field } from "@/app/action-form";
import { bookOffer } from "@/app/actions/bookings";
import { getCurrentUser } from "@/lib/auth";
import { MAX_SEATS_PER_BOOKING } from "@/lib/booking-rules";

type Props = {
  offer: { id: string; startsAt: Date; capacity: number; seatsBooked: number; sellerOnboarded: boolean };
};

export async function BookingSection({ offer }: Props) {
  const seatsLeft = offer.capacity - offer.seatsBooked;
  if (seatsLeft === 0 || offer.startsAt <= new Date()) return null;

  const user = await getCurrentUser();
  if (!user) {
    return (
      <p className="mt-8 text-sm">
        <Link href="/login" className="underline">
          Log in
        </Link>{" "}
        as a buyer to book this offer.
      </p>
    );
  }
  if (user.role !== "buyer") return null;
  if (!offer.sellerOnboarded) {
    return <p className="mt-8 text-sm text-neutral-600">This seller is not accepting payments yet.</p>;
  }

  return (
    <section className="mt-8 max-w-xs">
      <ActionForm action={bookOffer} submitLabel="Book and pay">
        <input type="hidden" name="offerId" value={offer.id} />
        <Field
          label="Seats"
          name="seats"
          type="number"
          min={1}
          max={Math.min(seatsLeft, MAX_SEATS_PER_BOOKING)}
          defaultValue={1}
        />
      </ActionForm>
    </section>
  );
}
