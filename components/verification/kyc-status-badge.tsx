import { CheckCircle2, Clock, ShieldAlert, ShieldQuestion } from "lucide-react";
import type { KycStatus } from "@/lib/api/verificationApiSlice";

const CONFIG: Record<KycStatus, { label: string; className: string; Icon: typeof Clock }> = {
  unverified: { label: "Not verified", className: "bg-gray-100 text-gray-700 border-gray-200", Icon: ShieldQuestion },
  pending: { label: "Waiting for review", className: "bg-amber-50 text-amber-800 border-amber-200", Icon: Clock },
  verified: { label: "Verified", className: "bg-emerald-50 text-emerald-700 border-emerald-200", Icon: CheckCircle2 },
  rejected: { label: "Not approved", className: "bg-red-50 text-red-700 border-red-200", Icon: ShieldAlert },
};

export function KycStatusBadge({ status }: { status: KycStatus }) {
  const { label, className, Icon } = CONFIG[status] ?? CONFIG.unverified;
  return (
    <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${className}`}>
      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
      {label}
    </span>
  );
}

/** The only thing other users see: a small "Verified" tick. */
export function VerifiedBadge({ className = "" }: { className?: string }) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700 ${className}`}
      title="Identity checked by Jehostarter"
    >
      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
      Verified
    </span>
  );
}
