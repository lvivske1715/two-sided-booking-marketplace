import { ActionForm } from "@/app/action-form";
import { connectStripe, openStripeDashboard } from "@/app/actions/stripe";
import { syncOnboardingStatus, type Seller } from "@/lib/stripe-connect";

export async function StripeStatus({ seller }: { seller: Seller }) {
  const onboarded = await syncOnboardingStatus(seller).catch((error) => {
    console.error("Stripe status check failed:", error);
    return false;
  });

  if (onboarded) {
    return (
      <section className="mt-6 flex items-center justify-between gap-4 rounded-lg border border-green-200 bg-green-50 p-4 text-sm">
        <p className="text-green-800">Stripe is connected. Payouts are sent to your bank account by Stripe.</p>
        <div className="shrink-0">
          <ActionForm action={openStripeDashboard} submitLabel="Open Stripe dashboard" />
        </div>
      </section>
    );
  }

  const started = seller.stripeAccountId !== null;
  return (
    <section className="mt-6 flex items-center justify-between gap-4 rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm">
      <p>{started ? "Your Stripe setup is not finished yet." : "Connect a Stripe account to get paid for bookings."}</p>
      <div className="shrink-0">
        <ActionForm action={connectStripe} submitLabel={started ? "Continue setup" : "Connect with Stripe"} />
      </div>
    </section>
  );
}
