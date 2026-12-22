import { toast } from "sonner";

/**
 * The backend refuses anything outside the countries a user's plan covers
 * (Regular: their own country; Gold: plus their destination) with a 403 and one of
 * these codes. This turns that answer into a message the user can act on.
 */
export type CountryAccessCode = "gold_required" | "country_not_available";

interface CountryAccessError {
  code: CountryAccessCode;
  detail?: string;
}

export const UPGRADE_PATH = "/dashboard/upgrade";

export function getCountryAccessError(data: unknown): CountryAccessError | null {
  if (!data || typeof data !== "object") return null;
  const code = (data as { code?: unknown }).code;
  if (code !== "gold_required" && code !== "country_not_available") return null;
  const detail = (data as { detail?: unknown }).detail;
  return { code, detail: typeof detail === "string" ? detail : undefined };
}

/**
 * Shows the right prompt for a country-access refusal. Returns true when `data` was one,
 * so callers can skip their own generic error message.
 */
export function showCountryAccessError(data: unknown): boolean {
  const error = getCountryAccessError(data);
  if (!error) return false;

  if (error.code === "gold_required") {
    // One prompt at a time, even when several requests are refused together.
    toast.warning("Gold membership needed", {
      id: "gold-required",
      description:
        error.detail ?? "Upgrade to Gold to use services in your destination country before you move.",
      duration: 10000,
      action: {
        label: "Upgrade to Gold",
        onClick: () => window.location.assign(UPGRADE_PATH),
      },
    });
  } else {
    toast.error("Not available in your country", {
      id: "country-not-available",
      description: error.detail ?? "This isn't available in your country.",
    });
  }
  return true;
}
