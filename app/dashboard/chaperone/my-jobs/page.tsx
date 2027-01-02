"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { ArrowLeft, Clock, Loader2, MapPin, Play, Square, CalendarDays } from "lucide-react"
import DashboardShell from "@/components/dashboard/dashboard-layout"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import {
  useGetMyProviderJobsQuery,
  useUpdateTripStatusMutation,
  type ServiceRequest,
  type ChaperoneDetails,
} from "@/lib/api/riderApiSlice"

const BILLING_STEP_MINUTES = 15

function money(amount: string | number | null | undefined, currency: string) {
  if (amount === null || amount === undefined || amount === "") return "—"
  try {
    return new Intl.NumberFormat("en-AU", { style: "currency", currency }).format(Number(amount))
  } catch {
    return `${currency} ${Number(amount).toFixed(2)}`
  }
}

function round2(n: number) {
  return Math.round(n * 100) / 100
}

function formatDuration(minutes: number) {
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  if (!h) return `${m} min`
  return m ? `${h} h ${m} min` : `${h} h`
}

// Mirrors the backend (services/chaperone_pricing.py) so the chaperone sees what
// the customer will be charged before finishing. The backend works out the real amount.
function estimateFinal(cd: ChaperoneDetails, now: number, km: number) {
  if (!cd.started_at || !cd.hourly_rate) return null
  const worked = Math.max((now - new Date(cd.started_at).getTime()) / 60000, 0)
  let minutes = Math.ceil(worked / BILLING_STEP_MINUTES) * BILLING_STEP_MINUTES
  minutes = Math.max(minutes, Math.round(Number(cd.min_hours || 0) * 60))
  if (cd.is_full_day && cd.full_day_hours) minutes = Math.min(minutes, Math.round(Number(cd.full_day_hours) * 60))
  const hours = round2((minutes / 60) * Number(cd.hourly_rate))
  const petrol = round2(km * Number(cd.per_km_rate || 0))
  let total = round2(hours + petrol)
  const cap = cd.hold_amount ? Number(cd.hold_amount) : null
  const capped = cap !== null && total > cap
  if (capped && cap !== null) total = cap
  const fee = round2((total * Number(cd.commission_percent || 0)) / 100)
  return { minutes, hours, petrol, total, capped, fee, payout: round2(total - fee) }
}

function Row({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className="flex justify-between text-sm">
      <span className="text-gray-600">{label}</span>
      <span className={strong ? "font-semibold text-gray-900" : "text-gray-900"}>{value}</span>
    </div>
  )
}

function StatusBadge({ job }: { job: ServiceRequest }) {
  const held = job.payment_status === "authorized" || job.payment_status === "held"
  const map: Record<string, [string, string]> = {
    accepted: held ? ["Ready to start", "bg-teal-100 text-teal-800"] : ["Waiting for payment", "bg-amber-100 text-amber-800"],
    in_progress: ["In progress", "bg-blue-100 text-blue-800"],
    completed: ["Completed", "bg-green-100 text-green-800"],
    cancelled: ["Cancelled", "bg-gray-100 text-gray-600"],
    pending: ["Pending", "bg-gray-100 text-gray-600"],
  }
  const [text, cls] = map[job.status] || [job.status, "bg-gray-100 text-gray-600"]
  return <span className={`text-xs font-medium px-2.5 py-1 rounded-full ${cls}`}>{text}</span>
}

function JobCard({ job, onChanged }: { job: ServiceRequest; onChanged: () => void }) {
  const cd = job.chaperone_details as ChaperoneDetails
  const currency = job.currency || "AUD"
  const [updateStatus, { isLoading }] = useUpdateTripStatusMutation()
  const [km, setKm] = useState("")
  const [summary, setSummary] = useState("")
  const [now, setNow] = useState(() => Date.now())
  const held = job.payment_status === "authorized" || job.payment_status === "held"
  const hourly = Boolean(cd?.hourly_rate)

  useEffect(() => {
    if (job.status !== "in_progress") return
    const t = setInterval(() => setNow(Date.now()), 30000)
    return () => clearInterval(t)
  }, [job.status])

  const services = (cd?.help_type || []).map((h) => h.replace(/_/g, " ")).join(", ") || "—"
  const when = job.scheduled_at
    ? new Date(job.scheduled_at).toLocaleString("en-AU", { dateStyle: "medium", timeStyle: "short" })
    : "—"
  const booked = cd?.is_full_day ? "Full day" : cd?.expected_hours ? `${Number(cd.expected_hours)} h` : "—"

  const start = async () => {
    try {
      await updateStatus({ serviceRequestId: job.id, payload: { status: "in_progress" } }).unwrap()
      toast.success("Service started. The clock is running.")
      onChanged()
    } catch (e: unknown) {
      toast.error((e as { data?: { detail?: string } })?.data?.detail || "Could not start the service.")
    }
  }

  const finish = async () => {
    if (km.trim() === "" || Number.isNaN(Number(km)) || Number(km) < 0) {
      toast.error("Enter the km you drove for the whole trip (0 if none).")
      return
    }
    if (!summary.trim()) {
      toast.error("Add a short summary of the work you did.")
      return
    }
    try {
      const res = await updateStatus({
        serviceRequestId: job.id,
        payload: { status: "completed", km_driven: km.trim(), work_summary: summary.trim() },
      }).unwrap()
      toast.success(`Service finished. The customer was charged ${money(res.chaperone?.charged, currency)}.`)
      onChanged()
    } catch (e: unknown) {
      toast.error((e as { data?: { detail?: string } })?.data?.detail || "Could not finish the service.")
    }
  }

  const live = job.status === "in_progress" && cd ? estimateFinal(cd, now, Number(km) || 0) : null
  const elapsed = cd?.started_at ? Math.max(Math.floor((now - new Date(cd.started_at).getTime()) / 60000), 0) : 0

  return (
    <div className="bg-white rounded-2xl border border-gray-200 p-5 sm:p-6 shadow-sm space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="font-semibold text-gray-900">{job.requester_name || "Customer"}</p>
          <p className="text-sm text-gray-500 capitalize">{services}</p>
        </div>
        <StatusBadge job={job} />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm text-gray-700">
        <span className="flex items-center gap-2"><CalendarDays className="h-4 w-4 text-gray-400" />{when}</span>
        <span className="flex items-center gap-2"><Clock className="h-4 w-4 text-gray-400" />Booked: {booked}</span>
        <span className="flex items-center gap-2"><MapPin className="h-4 w-4 text-gray-400" />{cd?.address || job.city || "—"}</span>
      </div>

      {hourly && job.status !== "completed" && job.status !== "cancelled" && (
        <p className="text-xs text-gray-500">
          {money(cd.hourly_rate, currency)} per hour + {money(cd.per_km_rate, currency)} per km. Up to{" "}
          {money(cd.hold_amount, currency)} is held on the customer&apos;s card. Stripe&apos;s card fee comes off
          first, then Jehostarter keeps {Number(cd.commission_percent)}% of the rest; tips go to you in full.
        </p>
      )}

      {/* Accepted: start */}
      {job.status === "accepted" && hourly && (
        <div className="pt-2">
          {held ? (
            <Button onClick={start} disabled={isLoading} className="bg-teal-500 hover:bg-teal-600 text-white">
              {isLoading ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Play className="h-4 w-4 mr-2" />}
              Start service
            </Button>
          ) : (
            <p className="text-sm text-amber-700">
              The customer hasn&apos;t completed payment yet. You can start once their payment is held.
            </p>
          )}
        </div>
      )}

      {/* In progress: finish */}
      {job.status === "in_progress" && hourly && (
        <div className="space-y-4 pt-2 border-t border-gray-100">
          <p className="text-sm text-blue-800 bg-blue-50 rounded-lg px-3 py-2">
            Started {new Date(cd.started_at as string).toLocaleTimeString("en-AU", { timeStyle: "short" })} ·{" "}
            {formatDuration(elapsed)} so far
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="space-y-2">
              <Label>Km driven (whole trip)</Label>
              <Input
                type="number"
                inputMode="decimal"
                min={0}
                step="0.1"
                placeholder="e.g. 20"
                value={km}
                onChange={(e) => setKm(e.target.value)}
                className="h-11"
              />
            </div>
            <div className="space-y-2 sm:col-span-2">
              <Label>What you did</Label>
              <Textarea
                placeholder="e.g. Opened a bank account and applied for a TFN"
                value={summary}
                onChange={(e) => setSummary(e.target.value)}
                className="min-h-[44px]"
              />
            </div>
          </div>
          {live && (
            <div className="rounded-xl bg-gray-50 border border-gray-200 p-4 space-y-1.5">
              <p className="text-xs font-medium text-gray-500 uppercase tracking-wide mb-1">If you finish now</p>
              <Row label={`Time (${formatDuration(live.minutes)})`} value={money(live.hours, currency)} />
              <Row label="Petrol" value={money(live.petrol, currency)} />
              <Row label="Customer pays" value={money(live.total, currency)} strong />
              <Row label={`Jehostarter (${Number(cd.commission_percent)}%)`} value={`− ${money(live.fee, currency)}`} />
              <Row label="You receive, before card fee" value={money(live.payout, currency)} strong />
              <p className="text-xs text-gray-500 pt-1">
                Stripe&apos;s card fee (usually about 2–4%) is taken off before the split, so you&apos;ll receive a
                little less. The exact amount shows here once you finish.
              </p>
              {live.capped && (
                <p className="text-xs text-amber-700 pt-1">
                  This reaches the amount held on the customer&apos;s card, so the charge stops at{" "}
                  {money(cd.hold_amount, currency)}.
                </p>
              )}
            </div>
          )}
          <Button onClick={finish} disabled={isLoading} className="bg-[#2d4a53] hover:bg-[#243a42] text-white">
            {isLoading ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Square className="h-4 w-4 mr-2" />}
            Finish service
          </Button>
        </div>
      )}

      {/* Completed: earnings */}
      {job.status === "completed" && hourly && (
        <div className="rounded-xl bg-green-50 border border-green-200 p-4 space-y-1.5">
          <Row
            label={`Time (${cd.billed_minutes ? formatDuration(cd.billed_minutes) : "—"})`}
            value={money(cd.hours_amount, currency)}
          />
          <Row label={`Petrol (${cd.km_driven ? Number(cd.km_driven) : 0} km)`} value={money(cd.km_amount, currency)} />
          <Row label="Customer paid" value={money(job.price, currency)} strong />
          {Number(job.card_fee || 0) > 0 && (
            <Row label="Card fee (Stripe)" value={`− ${money(job.card_fee, currency)}`} />
          )}
          <Row label={`Jehostarter (${Number(cd.commission_percent)}%)`} value={`− ${money(job.platform_fee, currency)}`} />
          <Row label="You receive" value={money(job.provider_payout, currency)} strong />
          {cd.work_summary && <p className="text-xs text-gray-600 pt-2">{cd.work_summary}</p>}
        </div>
      )}

      {!hourly && job.status !== "cancelled" && (
        <p className="text-xs text-gray-500">This job was booked before hourly pricing.</p>
      )}
    </div>
  )
}

export default function MyChaperoneJobsPage() {
  const router = useRouter()
  const { data, isLoading, isError, refetch } = useGetMyProviderJobsQuery(undefined, {
    refetchOnMountOrArgChange: true,
  })
  const list = (Array.isArray(data) ? data : ((data as unknown as { results?: ServiceRequest[] })?.results ?? []))
    .filter((j) => j.service_type === "chaperone")
  const active = list.filter((j) => j.status === "accepted" || j.status === "in_progress")
  const past = list.filter((j) => j.status === "completed" || j.status === "cancelled")

  return (
    <DashboardShell>
      <div className="max-w-3xl mx-auto p-5 mb-10 space-y-6">
        <Button variant="ghost" className="bg-gray-200 hover:bg-gray-400 text-gray-700" onClick={() => router.back()}>
          <ArrowLeft className="h-4 w-4 mr-2" />
          Back
        </Button>

        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-gray-900">My chaperone jobs</h1>
          <p className="text-sm text-gray-500 mt-1">Start the service when you meet the customer, and finish it when you&apos;re done.</p>
        </div>

        {isLoading && (
          <div className="flex justify-center py-10"><Loader2 className="h-6 w-6 animate-spin text-teal-500" /></div>
        )}
        {isError && (
          <div className="text-sm text-red-600">
            Couldn&apos;t load your jobs.{" "}
            <button className="underline" onClick={() => refetch()}>Try again</button>
          </div>
        )}
        {!isLoading && !isError && list.length === 0 && (
          <p className="text-sm text-gray-500">You haven&apos;t accepted any chaperone jobs yet.</p>
        )}

        {active.length > 0 && (
          <section className="space-y-4">
            <h2 className="font-semibold text-gray-900">Current</h2>
            {active.map((j) => <JobCard key={j.id} job={j} onChanged={refetch} />)}
          </section>
        )}
        {past.length > 0 && (
          <section className="space-y-4">
            <h2 className="font-semibold text-gray-900">Past</h2>
            {past.map((j) => <JobCard key={j.id} job={j} onChanged={refetch} />)}
          </section>
        )}
      </div>
    </DashboardShell>
  )
}
