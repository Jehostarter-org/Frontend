"use client";

import { useState } from "react";
import { Zap, Loader2 } from "lucide-react";
import { toast } from "sonner";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { formatCharge } from "@/lib/money";
import { ChargeEstimate } from "@/components/reuseables/charge-estimate";
import { useBoostListingMutation, useGetBoostInfoQuery } from "@/lib/api/productsApiSlice";

export function formatBoostEnd(iso?: string | null) {
  if (!iso) return "";
  return new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
}

/** Lets a seller pick 7, 14 or 30 days and pay on Stripe. Extends a boost that's still running. */
export function BoostDialog({
  listingId, listingTitle, open, onOpenChange,
}: { listingId: string; listingTitle: string; open: boolean; onOpenChange: (open: boolean) => void }) {
  const { data: info, isLoading, isError } = useGetBoostInfoQuery(listingId, { skip: !open });
  const [boost, { isLoading: paying }] = useBoostListingMutation();
  const [days, setDays] = useState(7);

  const chosen = info?.options.find((o) => o.days === days);

  const pay = async () => {
    try {
      const res = await boost({ id: listingId, duration_days: days }).unwrap();
      if (!res.checkout_url) throw new Error("no checkout");
      window.location.href = res.checkout_url;
    } catch (err) {
      const detail = (err as { data?: { detail?: string } })?.data?.detail;
      toast.error(detail || "We couldn't start the payment. Please try again.");
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md bg-white border-gray-200 shadow-2xl rounded-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Zap className="w-5 h-5 text-amber-500" /> Boost &ldquo;{listingTitle}&rdquo;
          </DialogTitle>
          <DialogDescription>
            Boosted listings show above other listings for buyers in your area, whatever sort or filter they use.
            Buyers don&apos;t see that a listing is boosted.
          </DialogDescription>
        </DialogHeader>

        {isLoading ? (
          <div className="py-8 flex justify-center"><Loader2 className="w-6 h-6 animate-spin text-teal-600" /></div>
        ) : isError || !info ? (
          <p className="py-6 text-sm text-red-600">We couldn&apos;t load boost prices. Please try again.</p>
        ) : info.shop_on_hold ? (
          <p className="py-6 text-sm text-amber-700">
            Your shop is on hold until you repay a refund you owe, so listings can&apos;t be boosted right now.
          </p>
        ) : (
          <div className="space-y-3">
            {info.is_boosted && (
              <p className="text-sm rounded-lg bg-amber-50 text-amber-800 px-3 py-2">
                Boosted until <strong>{formatBoostEnd(info.boost_expires_at)}</strong>. Buying more adds the days on.
              </p>
            )}
            <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Boost length">
              {info.options.map((o) => (
                <button
                  key={o.days}
                  type="button"
                  role="radio"
                  aria-checked={days === o.days}
                  onClick={() => setDays(o.days)}
                  className={cn(
                    "rounded-xl border p-3 text-center transition-colors",
                    days === o.days ? "border-amber-500 bg-amber-50 ring-1 ring-amber-500" : "border-gray-200 hover:border-amber-300",
                  )}
                >
                  <div className="text-sm font-bold text-gray-900">{o.days} days</div>
                  <div className="text-xs text-gray-600 mt-1">{formatCharge(Number(o.amount), info.currency)}</div>
                </button>
              ))}
            </div>
            {chosen && <ChargeEstimate amount={Number(chosen.amount)} currency={info.currency} />}
          </div>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={paying}>Cancel</Button>
          <Button
            onClick={pay}
            disabled={!chosen || paying || !!info?.shop_on_hold}
            className="bg-amber-500 hover:bg-amber-600 text-white"
          >
            {paying ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <Zap className="w-4 h-4 mr-2" />}
            {chosen ? `Pay ${formatCharge(Number(chosen.amount), info!.currency)}` : "Pay"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
