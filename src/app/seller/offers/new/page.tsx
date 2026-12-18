import { ActionForm, Field, TextArea } from "@/app/action-form";
import { createOffer } from "@/app/actions/offers";
import { requireUser } from "@/lib/auth";

export default async function NewOfferPage() {
  await requireUser("seller");

  return (
    <main className="mx-auto w-full max-w-md px-6 py-12">
      <h1 className="mb-6 text-2xl font-semibold">New offer</h1>
      <ActionForm action={createOffer} submitLabel="Publish offer">
        <Field label="Title" name="title" maxLength={120} />
        <TextArea label="Description (optional)" name="description" maxLength={2000} />
        <Field label="Date and time (Kyiv time)" name="startsAt" type="datetime-local" />
        <div className="grid grid-cols-2 gap-4">
          <Field label="Price per seat, USD" name="priceCents" inputMode="decimal" placeholder="25.00" />
          <Field label="Seats" name="capacity" type="number" min={1} max={1000} />
        </div>
      </ActionForm>
    </main>
  );
}
