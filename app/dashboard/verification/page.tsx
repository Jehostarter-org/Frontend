"use client";

import { useRef } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { CheckCircle2, FileText, Loader2, Lock, Trash2, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import DashboardShell from "@/components/dashboard/dashboard-layout.tsx";
import { KycStatusBadge } from "@/components/verification/kyc-status-badge";
import {
  useDeleteKycDocumentMutation,
  useGetMyVerificationQuery,
  useSetOffersTransportMutation,
  useSubmitVerificationMutation,
  useUploadKycDocumentMutation,
  type KycVerification,
} from "@/lib/api/verificationApiSlice";

const ACCEPT = "image/jpeg,image/png,image/webp,image/heic,application/pdf";

const HINTS: Record<string, string> = {
  photo_id: "Passport, driver's licence or national ID card. All four corners visible.",
  selfie: "A photo of you holding the same ID next to your face.",
  police_check: "Issued in the last 12 months (in Australia, a National Police Certificate).",
  right_to_work: "Citizenship, permanent residency, or a visa with work rights (for example a VEVO result).",
  driver_licence: "Needed because you drive customers.",
};

function errorText(err: unknown, fallback: string): string {
  const data = (err as { data?: { detail?: string } | string })?.data;
  if (typeof data === "string") return data;
  return data?.detail || fallback;
}

function formatDate(value: string | null) {
  return value ? new Date(value).toLocaleDateString(undefined, { day: "numeric", month: "long", year: "numeric" }) : "";
}

function DocumentRow({ v, kind, label }: { v: KycVerification; kind: string; label: string }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [upload, { isLoading }] = useUploadKycDocumentMutation();
  const [remove, { isLoading: removing }] = useDeleteKycDocumentMutation();
  const doc = v.documents.find((d) => d.kind === kind);
  const locked = v.status === "pending" || v.status === "verified";

  const onFile = async (file?: File) => {
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      toast.error("That file is too big (10 MB at most).");
      return;
    }
    if (v.status === "verified" && (kind === "photo_id" || kind === "selfie") &&
        !window.confirm("Replacing your ID sends your account back for review. Continue?")) {
      return;
    }
    try {
      await upload({ subject: v.subject, id: v.id, kind, file }).unwrap();
      toast.success(`${label} uploaded`);
    } catch (err) {
      toast.error(errorText(err, "Upload failed. Please try again."));
    } finally {
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  return (
    <li className="flex flex-col gap-2 border-b border-gray-100 py-3 last:border-0 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <p className="flex items-center gap-2 font-medium text-gray-900">
          {doc ? <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" aria-label="Uploaded" />
               : <FileText className="h-4 w-4 shrink-0 text-gray-400" aria-hidden="true" />}
          {label}
        </p>
        {HINTS[kind] && <p className="mt-0.5 text-sm text-gray-500">{HINTS[kind]}</p>}
        {doc && (
          <p className="mt-0.5 truncate text-xs text-gray-500">
            {doc.url ? <a href={doc.url} target="_blank" rel="noreferrer" className="underline">{doc.name || "View file"}</a> : doc.name}
          </p>
        )}
      </div>
      <div className="flex shrink-0 gap-2">
        <input ref={inputRef} type="file" accept={ACCEPT} className="hidden" onChange={(e) => onFile(e.target.files?.[0])} />
        <Button size="sm" variant={doc ? "outline" : "default"} className={doc ? "" : "bg-[#2C4E5B] hover:bg-[#23404a] text-white"} disabled={isLoading || v.status === "pending"}
                onClick={() => inputRef.current?.click()}>
          {isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
          {doc ? "Replace" : "Upload"}
        </Button>
        {doc && !locked && (
          <Button size="sm" variant="ghost" disabled={removing} aria-label={`Remove ${label}`}
                  onClick={() => remove(doc.id).unwrap().catch((err) => toast.error(errorText(err, "Could not remove it.")))}>
            <Trash2 className="h-4 w-4" />
          </Button>
        )}
      </div>
    </li>
  );
}

function VerificationCard({ v }: { v: KycVerification }) {
  const [submit, { isLoading }] = useSubmitVerificationMutation();
  const [setTransport] = useSetOffersTransportMutation();
  const what = v.subject === "seller" ? `Shop: ${v.title}` : `${v.title} profile`;

  const onSubmit = async () => {
    try {
      await submit({ subject: v.subject, id: v.id }).unwrap();
      toast.success("Sent for review. We'll let you know the result.");
    } catch (err) {
      toast.error(errorText(err, "Could not submit. Please try again."));
    }
  };

  return (
    <Card className="p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-semibold text-gray-900">{what}</h2>
        <KycStatusBadge status={v.status} />
      </div>

      {v.status === "verified" && (
        <p className="mt-2 text-sm text-emerald-700">
          You&apos;re verified. Others see a Verified badge on your {v.subject === "seller" ? "shop" : "profile"}; your documents stay private.
        </p>
      )}
      {v.status === "pending" && (
        <p className="mt-2 text-sm text-amber-800">A reviewer is checking your documents. You&apos;ll get a notification with the result.</p>
      )}
      {v.status === "rejected" && (
        <p className="mt-2 rounded-md bg-red-50 p-3 text-sm text-red-800">
          <strong>Not approved:</strong> {v.reason} Upload the correct documents and submit again.
        </p>
      )}
      {v.deadline && v.status !== "verified" && (
        <p className="mt-2 rounded-md bg-amber-50 p-3 text-sm text-amber-900">
          Please verify by <strong>{formatDate(v.deadline)}</strong>. After that your{" "}
          {v.subject === "seller" ? "shop" : "profile"} is paused until you&apos;re verified.
        </p>
      )}

      {v.subject === "provider" && v.service_type === "chaperone" && v.status !== "pending" && (
        <label className="mt-4 flex items-center gap-2 text-sm text-gray-700">
          <Checkbox
            checked={Boolean(v.offers_transport)}
            onCheckedChange={(checked) =>
              setTransport({ id: v.id, value: Boolean(checked) }).unwrap()
                .catch((err) => toast.error(errorText(err, "Could not save that.")))}
          />
          I drive customers (adds a driver&apos;s licence)
        </label>
      )}

      <ul className="mt-3">
        {v.required.map((r) => <DocumentRow key={r.kind} v={v} kind={r.kind} label={r.label} />)}
      </ul>

      <p className="mt-3 flex items-center gap-1.5 text-xs text-gray-500">
        <Lock className="h-3.5 w-3.5" aria-hidden="true" />
        Only you and Jehostarter reviewers can see these documents.
      </p>

      {(v.status === "unverified" || v.status === "rejected") && (
        <Button className="mt-4 w-full sm:w-auto bg-[#2C4E5B] hover:bg-[#23404a] text-white" disabled={isLoading || v.missing.length > 0} onClick={onSubmit}>
          {isLoading && <Loader2 className="h-4 w-4 animate-spin" />}
          {v.missing.length > 0 ? `Upload ${v.missing.length} more to submit` : "Submit for review"}
        </Button>
      )}
    </Card>
  );
}

export default function VerificationPage() {
  const { data, isLoading, isError, refetch } = useGetMyVerificationQuery();

  return (
    <DashboardShell>
      <div className="mx-auto max-w-3xl space-y-4 p-4 sm:p-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Verify your identity</h1>
          <p className="mt-1 text-gray-600">
            Chaperones, drivers and sellers need their identity checked by our team before they can work or sell.
          </p>
        </div>
        {isLoading && <div className="flex justify-center py-10"><Loader2 className="h-6 w-6 animate-spin text-gray-400" /></div>}
        {isError && (
          <Card className="p-5 text-sm text-red-700">
            Couldn&apos;t load your verification. <button className="underline" onClick={() => refetch()}>Try again</button>
          </Card>
        )}
        {data && data.length === 0 && (
          <Card className="p-5 text-gray-600">
            You don&apos;t need to verify yet. Verification is for people who{" "}
            <Link className="underline" href="/dashboard/chaperone">offer services</Link> or{" "}
            <Link className="underline" href="/dashboard/add-products?tab=list">sell in the marketplace</Link>.
          </Card>
        )}
        {data?.map((v) => <VerificationCard key={`${v.subject}-${v.id}`} v={v} />)}
      </div>
    </DashboardShell>
  );
}
