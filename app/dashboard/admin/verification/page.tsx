"use client";

import { useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { ExternalLink, Loader2, Search, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import DashboardShell from "@/components/dashboard/dashboard-layout.tsx";
import { useAuth } from "@/components/contexts/auth-context";
import { KycStatusBadge } from "@/components/verification/kyc-status-badge";
import {
  useDecideVerificationMutation,
  useGetReviewCountsQuery,
  useGetReviewDetailQuery,
  useGetReviewQueueQuery,
  type KycQueueRow,
  type KycSubject,
} from "@/lib/api/verificationApiSlice";

const STATUSES = [
  { value: "pending", label: "Waiting" },
  { value: "unverified", label: "Not submitted" },
  { value: "rejected", label: "Rejected" },
  { value: "verified", label: "Verified" },
];

function errorText(err: unknown, fallback: string): string {
  const data = (err as { data?: { detail?: string } | string })?.data;
  if (typeof data === "string") return data;
  return data?.detail || fallback;
}

const when = (v: string | null) => (v ? new Date(v).toLocaleString() : "—");

function ReviewDialog({ row, onClose }: { row: KycQueueRow; onClose: () => void }) {
  const { data, isLoading } = useGetReviewDetailQuery({ subject: row.subject, id: row.id });
  const [decide, { isLoading: saving }] = useDecideVerificationMutation();
  const [reason, setReason] = useState("");
  const [rejecting, setRejecting] = useState(false);

  const run = async (action: "approve" | "reject") => {
    if (action === "reject" && !reason.trim()) {
      toast.error("Write the reason the person will see.");
      return;
    }
    try {
      await decide({ subject: row.subject, id: row.id, action, reason: reason.trim() }).unwrap();
      toast.success(action === "approve" ? "Approved" : "Rejected");
      onClose();
    } catch (err) {
      toast.error(errorText(err, "That didn't work. Please try again."));
    }
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto bg-white">
        <DialogHeader>
          <DialogTitle>{row.subject === "seller" ? `Seller: ${row.title}` : `${row.title}: ${row.applicant}`}</DialogTitle>
        </DialogHeader>
        {isLoading || !data ? (
          <div className="flex justify-center py-8"><Loader2 className="h-6 w-6 animate-spin text-gray-400" /></div>
        ) : (
          <div className="space-y-4 text-sm">
            <div className="flex flex-wrap items-center gap-2">
              <KycStatusBadge status={data.status} />
              <span className="text-gray-500">Submitted {when(data.submitted_at)}</span>
            </div>
            <section>
              <h3 className="mb-1 font-semibold text-gray-900">Details to check against the ID</h3>
              <dl className="grid grid-cols-1 gap-x-4 gap-y-1 sm:grid-cols-2">
                <div><dt className="text-gray-500">Account</dt><dd>{data.applicant?.name} · {data.applicant?.email}</dd></div>
                {Object.entries(data.identity ?? {}).map(([k, v]) => (
                  <div key={k}><dt className="text-gray-500 capitalize">{k.replace(/_/g, " ")}</dt><dd>{v || "—"}</dd></div>
                ))}
              </dl>
            </section>
            <section>
              <h3 className="mb-1 font-semibold text-gray-900">Documents</h3>
              {data.missing.length > 0 && (
                <p className="mb-2 rounded bg-amber-50 p-2 text-amber-900">
                  Missing: {data.required.filter((r) => data.missing.includes(r.kind)).map((r) => r.label).join(", ")}
                </p>
              )}
              <ul className="space-y-1">
                {data.documents.map((d) => (
                  <li key={d.id}>
                    <a href={d.url ?? "#"} target="_blank" rel="noreferrer"
                       className="inline-flex items-center gap-1 text-[#2C4E5B] underline">
                      {d.kind_label} <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    </a>
                    <span className="ml-2 text-gray-500">{when(d.uploaded_at)}</span>
                  </li>
                ))}
              </ul>
              <p className="mt-1 text-xs text-gray-500">Links expire after a few hours.</p>
            </section>
            {!!data.history?.length && (
              <section>
                <h3 className="mb-1 font-semibold text-gray-900">History</h3>
                <ul className="space-y-0.5 text-gray-600">
                  {data.history.map((h, i) => (
                    <li key={i}>{when(h.at)} · {h.action}{h.by ? ` by ${h.by}` : ""}{h.reason ? ` — ${h.reason}` : ""}</li>
                  ))}
                </ul>
              </section>
            )}
            {rejecting && (
              <Textarea value={reason} onChange={(e) => setReason(e.target.value)} rows={3}
                        placeholder="Reason the person will see, e.g. The ID photo is blurry." />
            )}
          </div>
        )}
        <DialogFooter className="gap-2">
          {rejecting ? (
            <>
              <Button variant="ghost" onClick={() => setRejecting(false)}>Back</Button>
              <Button variant="destructive" disabled={saving} onClick={() => run("reject")}>Reject</Button>
            </>
          ) : (
            <>
              <Button variant="outline" onClick={() => setRejecting(true)} disabled={saving}>Reject…</Button>
              <Button className="bg-[#2C4E5B] hover:bg-[#23404a] text-white" disabled={saving || !data || data.missing.length > 0 || data.status === "verified"}
                      onClick={() => run("approve")}>
                {saving && <Loader2 className="h-4 w-4 animate-spin" />} Approve
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export default function VerificationReviewPage() {
  const { user } = useAuth();
  const [status, setStatus] = useState("pending");
  const [subject, setSubject] = useState<"" | KycSubject>("");
  const [q, setQ] = useState("");
  const [open, setOpen] = useState<KycQueueRow | null>(null);
  const allowed = Boolean(user?.is_kyc_reviewer);
  const { data: counts, isLoading: countsLoading } = useGetReviewCountsQuery(undefined, { skip: !allowed });
  // currentData is only set for the filters on screen, so an old (empty) list never shows while the new one loads.
  const { currentData: rows, isFetching, isError, refetch } = useGetReviewQueueQuery({ status, subject, q }, { skip: !allowed });
  const loading = !isError && (!user || isFetching || rows === undefined);

  if (user && !allowed) {
    return <DashboardShell><p className="p-6 text-gray-600">This page is for Jehostarter reviewers.</p></DashboardShell>;
  }

  return (
    <DashboardShell>
      <div className="mx-auto max-w-5xl space-y-4 p-4 sm:p-6">
        <h1 className="flex items-center gap-2 text-2xl font-bold text-gray-900">
          <ShieldCheck className="h-6 w-6" aria-hidden="true" /> Reviews
        </h1>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            { label: "Providers waiting", value: counts?.providers_pending, href: null },
            { label: "Sellers waiting", value: counts?.sellers_pending, href: null },
            { label: "Buyer checks waiting", value: counts?.eligibility_pending, href: "/dashboard/admin/eligibility" },
            { label: "Instalment orders waiting", value: counts?.orders_pending, href: "/dashboard/admin/orders" },
          ].map((c) => {
            const body = (
              <Card className="h-full p-3">
                <p className="text-2xl font-bold text-gray-900">
                  {c.value ?? (countsLoading || !user ? <Loader2 className="my-1 h-6 w-6 animate-spin text-gray-300" aria-label="Loading" /> : "–")}
                </p>
                <p className="text-sm text-gray-600">{c.label}{c.href ? " →" : ""}</p>
              </Card>
            );
            return c.href ? <Link key={c.label} href={c.href}>{body}</Link> : <div key={c.label}>{body}</div>;
          })}
        </div>

        <div className="flex flex-wrap gap-2">
          {STATUSES.map((s) => (
            <Button key={s.value} size="sm" variant={status === s.value ? "default" : "outline"}
                    className={status === s.value ? "bg-[#2C4E5B] hover:bg-[#23404a] text-white" : ""} onClick={() => setStatus(s.value)}>
              {s.label}
            </Button>
          ))}
          <select className="h-9 rounded-md border border-gray-200 px-2 text-sm" value={subject}
                  onChange={(e) => setSubject(e.target.value as "" | KycSubject)} aria-label="Type">
            <option value="">Everyone</option>
            <option value="provider">Providers</option>
            <option value="seller">Sellers</option>
          </select>
          <div className="relative min-w-[200px] flex-1">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-gray-400" aria-hidden="true" />
            <Input className="pl-8" placeholder="Search name, email or shop" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
        </div>

        <Card className="divide-y divide-gray-100">
          {loading && (
            <div className="flex items-center justify-center gap-2 py-8 text-sm text-gray-500" role="status">
              <Loader2 className="h-5 w-5 animate-spin text-gray-400" aria-hidden="true" /> Loading…
            </div>
          )}
          {isError && !isFetching && (
            <div className="flex flex-col items-center gap-2 p-6 text-center text-gray-600">
              <p>Couldn&apos;t load the list. Check your connection.</p>
              <Button size="sm" variant="outline" onClick={() => refetch()}>Try again</Button>
            </div>
          )}
          {!loading && !isError && rows?.length === 0 && <p className="p-6 text-center text-gray-500">Nothing here.</p>}
          {!loading && rows?.map((r) => (
            <button key={`${r.subject}-${r.id}`} onClick={() => setOpen(r)}
                    className="flex w-full flex-col gap-1 p-4 text-left hover:bg-gray-50 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <p className="font-medium text-gray-900">{r.applicant} <span className="font-normal text-gray-500">· {r.title}</span></p>
                <p className="truncate text-sm text-gray-500">{r.email} · {r.document_count} documents · submitted {when(r.submitted_at)}</p>
              </div>
              <KycStatusBadge status={r.status} />
            </button>
          ))}
        </Card>
      </div>
      {open && <ReviewDialog row={open} onClose={() => setOpen(null)} />}
    </DashboardShell>
  );
}
