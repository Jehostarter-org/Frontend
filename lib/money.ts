/**
 * Format an amount in the currency it is actually charged in, with no conversion.
 *
 * Use this on every payment screen (Gold, boosts, chaperone holds, instalments)
 * and on orders and jobs: the user's bank does any conversion, so showing a
 * converted figure would not match what Stripe charges. Example: "AUD 171.00".
 */
export function formatCharge(
  amount: string | number | null | undefined,
  currency: string | null | undefined,
): string {
  if (amount === null || amount === undefined || amount === "") return "—";
  const value = typeof amount === "string" ? parseFloat(amount) : amount;
  if (!Number.isFinite(value)) return "—";
  const code = (currency || "").toUpperCase();
  if (!code) return value.toFixed(2);
  try {
    return new Intl.NumberFormat("en-GB", {
      style: "currency",
      currency: code,
      currencyDisplay: "code",
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })
      .format(value)
      .replace(/\u00a0/g, " ");
  } catch {
    return `${code} ${value.toFixed(2)}`;
  }
}
