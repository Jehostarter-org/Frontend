"use client";

import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Check, Crown, Loader2, X } from "lucide-react";

import DashboardShell from "@/components/dashboard/dashboard-layout";
import { useAuth } from "@/components/contexts/auth-context";
import { usePaymentInitialization } from "@/hooks/use-payment";
import { SUBSCRIPTION_PLANS } from "@/lib/constants/plans";
import {
  useGetGoldAvailabilityQuery,
  useGetMembershipPlansQuery,
  useGetMyMembershipQuery,
  type MembershipPlan,
} from "@/lib/api/plansApiSlice";
import { cn } from "@/lib/utils";
import { ChargeEstimate } from "@/components/reuseables/charge-estimate";

export const dynamic = "force-dynamic";

const UPGRADE_PATH = "/dashboard/upgrade";
const REGULAR = SUBSCRIPTION_PLANS.find((p) => p.id === "regular")!;
const GOLD = SUBSCRIPTION_PLANS.find((p) => p.id === "gold")!;

const formatDate = (iso?: string) =>
  iso
    ? new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })
    : "";

const formatPrice = (plan?: MembershipPlan) => {
  if (!plan) return GOLD.priceLabel.replace(/\s+/g, "");
  const amount = Number(plan.price);
  try {
    return new Intl.NumberFormat(undefined, {
      style: "currency",
      currency: plan.currency,
      maximumFractionDigits: amount % 1 === 0 ? 0 : 2,
    }).format(amount);
  } catch {
    return `${plan.currency} ${plan.price}`;
  }
};

type BannerTone = "good" | "warn" | "info" | "bad";

const BANNER_STYLES: Record<BannerTone, string> = {
  good: "bg-green-50 border-green-300 text-green-900",
  warn: "bg-amber-50 border-amber-300 text-amber-900",
  info: "bg-slate-50 border-slate-300 text-slate-900",
  bad: "bg-red-50 border-red-300 text-red-900",
};

function Banner({
  tone,
  title,
  children,
  action,
}: {
  tone: BannerTone;
  title: string;
  children: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <div
      role="status"
      className={cn(
        "flex flex-wrap items-center justify-between gap-4 rounded-2xl border px-5 py-4 max-w-[960px]",
        BANNER_STYLES[tone],
      )}
    >
      <div className="flex min-w-0 flex-1 basis-80 flex-col gap-1">
        <strong className="text-[15px]">{title}</strong>
        <span className="text-sm leading-5">{children}</span>
      </div>
      {action}
    </div>
  );
}

function FeatureList({ features, gold }: { features: string[]; gold?: boolean }) {
  return (
    <ul className="my-8 flex flex-grow flex-col gap-4">
      {features.map((feature) => (
        <li
          key={feature}
          className={cn("flex items-start gap-3 text-sm", gold ? "text-gray-300" : "text-gray-600")}
        >
          <span
            className={cn(
              "mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full",
              gold ? "bg-yellow-500/20 text-yellow-500" : "bg-teal-100 text-teal-700",
            )}
          >
            <Check className="h-3 w-3" strokeWidth={3} aria-hidden="true" />
          </span>
          <span>{feature}</span>
        </li>
      ))}
    </ul>
  );
}

function CurrentPill({ gold }: { gold?: boolean }) {
  return (
    <span
      className={cn(
        "absolute right-4 top-4 rounded-full px-3 py-1 text-xs font-bold",
        gold ? "bg-yellow-500 text-black" : "bg-teal-700 text-white",
      )}
    >
      Current plan
    </span>
  );
}

function UpgradeContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const paymentResult = searchParams.get("payment");
  const [cancelDismissed, setCancelDismissed] = useState(false);

  const { user } = useAuth();
  const country = (user?.current_country || user?.currentCountry || "").toUpperCase();

  const membershipQuery = useGetMyMembershipQuery();
  const availabilityQuery = useGetGoldAvailabilityQuery();
  const plansQuery = useGetMembershipPlansQuery(country || undefined);
  const { isLoading: isStarting, startPayment } = usePaymentInitialization();

  const membership = membershipQuery.data;
  const availability = availabilityQuery.data;
  const goldPlan =
    plansQuery.data?.find((p) => p.plan === "gold" && p.country_code === country) ??
    plansQuery.data?.find((p) => p.plan === "gold");

  const isLoading = membershipQuery.isLoading || availabilityQuery.isLoading;
  const isError = membershipQuery.isError || availabilityQuery.isError;
  const isGold = membership?.plan === "gold";
  const arrived = availability?.reason === "gold_not_available_after_arrival";
  const canBuy = !isLoading && !isError && availability?.available === true;

  const price = formatPrice(goldPlan);
  const days = goldPlan?.duration_days ?? 30;
  const expires = formatDate(membership?.expires_at);
  const renewalOpens = formatDate(availability?.renewal_opens_at);
  const daysLeft = membership?.days_remaining;

  const retry = () => {
    membershipQuery.refetch();
    availabilityQuery.refetch();
  };

  const buyGold = () => {
    if (!canBuy) return;
    startPayment({ returnPath: UPGRADE_PATH, cancelPath: `${UPGRADE_PATH}?payment=cancelled` });
  };

  const dismissCancelled = () => {
    setCancelDismissed(true);
    router.replace(UPGRADE_PATH);
  };

  // ── Copy for each state ─────────────────────────────────────────────────
  let heading = "Upgrade to Gold";
  let subheading = "Full, hands-on support for your move abroad, from airport pickup to a place to stay.";
  let goldButton = "Upgrade to Gold";
  let goldNote = "You'll pay on a secure Stripe page, then come straight back here.";
  let banner: React.ReactNode = null;

  if (isError) {
    goldButton = "Membership status unavailable";
    goldNote = "Upgrading is paused until we can confirm your current plan.";
    banner = (
      <Banner
        tone="bad"
        title="We couldn't load your plan"
        action={
          <button
            type="button"
            onClick={retry}
            className="min-h-11 rounded-xl border border-red-300 bg-white px-4 text-sm font-semibold text-red-900 hover:bg-red-50"
          >
            Try again
          </button>
        }
      >
        Check your connection and try again. You won&apos;t be charged twice.
      </Banner>
    );
  } else if (isGold && arrived) {
    heading = "Your plan";
    subheading = "You have full access to every Gold service until your membership ends.";
    goldButton = `Active until ${expires}`;
    goldNote = "Gold can't be renewed once you've arrived in your destination country.";
    banner = (
      <Banner tone="info" title={`You're a Gold member until ${expires}`}>
        You&apos;ve arrived in your destination country, so Gold won&apos;t be renewed after this period.
      </Banner>
    );
  } else if (isGold && canBuy) {
    heading = "Renew your Gold";
    subheading = "Keep your Gold services without a break.";
    goldButton = `Renew Gold for ${price}`;
    goldNote = `Your new ${days} days start on ${expires}, when this period ends. You won't lose any days.`;
    banner = (
      <Banner
        tone="warn"
        title={`Your Gold ends in ${daysLeft ?? "a few"} ${daysLeft === 1 ? "day" : "days"}, on ${expires}`}
      >
        Renew now and the new period is added to the end of this one.
      </Banner>
    );
  } else if (isGold) {
    heading = "Your plan";
    subheading = "You have full access to every Gold service.";
    goldButton = `Active until ${expires}`;
    goldNote = renewalOpens
      ? `Renewal opens on ${renewalOpens}, 7 days before your Gold ends.`
      : "You can renew in the last 7 days of your membership.";
    banner = (
      <Banner tone="good" title={`You're a Gold member until ${expires}`}>
        Airport pickup, temporary housing and priority support are all available to you.
      </Banner>
    );
  } else if (arrived) {
    heading = "Your plan";
    subheading = "Everything you need now that you've arrived is on your Regular plan.";
    goldButton = "Not available after arrival";
    goldNote = "Gold is for the move itself, so it can only be bought before you arrive in your destination country.";
    banner = (
      <Banner tone="info" title="You've arrived in your destination country">
        Gold covers airport pickup and temporary housing while you prepare to move, so it isn&apos;t offered once
        you&apos;re there.
      </Banner>
    );
  } else if (paymentResult === "cancelled" && !cancelDismissed) {
    banner = (
      <Banner
        tone="info"
        title="Payment cancelled"
        action={
          <button
            type="button"
            onClick={dismissCancelled}
            className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-900 hover:bg-slate-50"
          >
            <X className="h-4 w-4" aria-hidden="true" />
            Dismiss
          </button>
        }
      >
        You haven&apos;t been charged. You can upgrade whenever you&apos;re ready.
      </Banner>
    );
  }

  if (paymentResult === "success" && isGold && !arrived && !canBuy) {
    banner = (
      <Banner tone="good" title="Welcome to Gold">
        Your Gold membership is active until {expires}. Airport pickup, temporary housing and priority support
        are ready for you.
      </Banner>
    );
  }

  const goldDisabled = !canBuy || isStarting;

  return (
    <DashboardShell>
      <div className="flex flex-col gap-6 pb-8">
        <div className="flex flex-col gap-2">
          <nav aria-label="Breadcrumb" className="text-[13px] text-gray-500">
            Dashboard / Upgrade
          </nav>
          <h1 className="text-3xl font-bold text-slate-900">{heading}</h1>
          <p className="text-base text-gray-600">{subheading}</p>
        </div>

        {banner}

        {isLoading ? (
          <div className="grid max-w-[960px] grid-cols-1 gap-6 md:grid-cols-2" aria-busy="true">
            <div className="h-[520px] animate-pulse rounded-3xl border border-gray-200 bg-white" />
            <div className="h-[520px] animate-pulse rounded-3xl bg-slate-900/90" />
          </div>
        ) : (
          <div
            className={cn(
              "grid gap-6",
              isGold ? "max-w-[480px] grid-cols-1" : "max-w-[960px] grid-cols-1 md:grid-cols-2",
            )}
          >
            {/* Gold members never see Regular: there is no switching back while Gold is active. */}
            {!isGold && (
              <section className="relative flex flex-col rounded-3xl border border-gray-200 bg-white p-8">
                <CurrentPill />
                <div className="flex flex-col gap-3 text-center">
                  <h2 className="text-2xl font-bold text-slate-900">{REGULAR.title}</h2>
                  <p className="text-sm leading-5 text-gray-500">{REGULAR.description}</p>
                  <div className="mt-3 text-4xl font-extrabold text-slate-900">Free</div>
                </div>
                <FeatureList features={REGULAR.features} />
                <button
                  type="button"
                  disabled
                  className="min-h-12 w-full rounded-xl bg-gray-100 text-base font-semibold text-gray-500"
                >
                  Your current plan
                </button>
              </section>
            )}

            <section
              className={cn(
                "relative flex flex-col rounded-3xl bg-slate-950 p-8 text-white shadow-xl",
                canBuy && "ring-2 ring-yellow-500",
              )}
            >
              {isGold && <CurrentPill gold />}
              <div className="flex flex-col gap-3 text-center">
                <h2 className="flex items-center justify-center gap-2 text-2xl font-bold text-yellow-400">
                  <Crown className="h-5 w-5" aria-hidden="true" />
                  {GOLD.title}
                </h2>
                <p className="text-sm leading-5 text-gray-400">{GOLD.description}</p>
                <div className="mt-3 flex items-baseline justify-center gap-2">
                  <span className="text-4xl font-extrabold">{price}</span>
                  <span className="text-[15px] text-gray-400">for {days} days</span>
                </div>
                <ChargeEstimate
                  amount={goldPlan?.price}
                  currency={goldPlan?.currency}
                  className="mt-2 !text-gray-400"
                />
              </div>
              <FeatureList features={GOLD.features} gold />
              <button
                type="button"
                onClick={buyGold}
                disabled={goldDisabled}
                className={cn(
                  "flex min-h-12 w-full items-center justify-center gap-2 rounded-xl text-base font-semibold transition-colors",
                  goldDisabled
                    ? "cursor-not-allowed bg-gray-800 text-gray-400"
                    : "bg-yellow-500 text-black hover:bg-yellow-400",
                )}
              >
                {isStarting && <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />}
                {goldButton}
              </button>
              <p className="mt-3 text-center text-[13px] leading-[18px] text-gray-400">{goldNote}</p>
            </section>
          </div>
        )}

        <p className="max-w-[960px] text-[13px] leading-[18px] text-gray-500">
          Price and length come from your country&apos;s Gold plan. Payments are processed securely by Stripe; we
          never see your card details.
        </p>
      </div>
    </DashboardShell>
  );
}

export default function UpgradePlanPage() {
  return (
    <Suspense fallback={null}>
      <UpgradeContent />
    </Suspense>
  );
}
