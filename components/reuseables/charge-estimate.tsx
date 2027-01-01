"use client";

import { useCurrency } from "@/components/contexts/currencyContext";
import { useGetExchangeRatesQuery } from "@/lib/api/exchangeRatesApiSlice";

/**
 * A small "≈ GHS 1,234" line under a payment amount, in the currency of where the user is.
 * The card is charged in `currency`; the user's bank converts it at its own rate.
 */
export function ChargeEstimate({ amount, currency, className = "" }: {
  amount: number | string | null | undefined;
  currency: string | null | undefined;
  className?: string;
}) {
  const { currency: local } = useCurrency();
  const base = (currency || "").toUpperCase();
  const value = Number(amount);
  const skip = !base || !local || local === base || !Number.isFinite(value) || value <= 0;
  const { data } = useGetExchangeRatesQuery({ base, to: local }, { skip });
  const rate = data?.rates?.[local];
  if (skip || !rate) return null;

  let approx: string;
  try {
    approx = new Intl.NumberFormat("en-GB", {
      style: "currency", currency: local, currencyDisplay: "code", maximumFractionDigits: 0,
    }).format(value * rate).replace(/\u00a0/g, " ");
  } catch {
    approx = `${local} ${Math.round(value * rate).toLocaleString("en-GB")}`;
  }

  return (
    <p className={`text-xs text-gray-500 ${className}`}>
      About {approx} at today&apos;s rate. You pay in {base}; your bank sets the final amount in {local},
      which may be a little higher or lower.
    </p>
  );
}
