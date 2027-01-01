"use client";

import { useState } from "react";
import { toast } from "sonner";
import { AlertTriangle, Loader2, PackageCheck, PackageOpen } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import DashboardShell from "@/components/dashboard/dashboard-layout.tsx";
import {
  unwrapList,
  useCancelOrderMutation,
  useConfirmOrderCollectionMutation,
  useRespondToProposalMutation,
  useGetMyOrdersQuery,
  useGetShopOrdersQuery,
  type OrderItem,
} from "@/lib/api/ordersApiSlice";
import { formatCharge } from "@/lib/money";

const ORDER_STATUS: Record<string, { label: string; color: string }> = {
  proposed: { label: "Waiting for the seller", color: "bg-amber-100 text-amber-700 border-amber-300" },
  declined: { label: "Declined by the seller", color: "bg-gray-100 text-gray-600 border-gray-300" },
  expired: { label: "Proposal expired", color: "bg-gray-100 text-gray-600 border-gray-300" },
  pending: { label: "Checking the buyer", color: "bg-amber-100 text-amber-700 border-amber-300" },
  approved: { label: "Paying in instalments", color: "bg-emerald-100 text-emerald-700 border-emerald-300" },
  rejected: { label: "Rejected", color: "bg-red-100 text-red-700 border-red-300" },
  in_fulfillment: { label: "Paying in instalments", color: "bg-blue-100 text-blue-700 border-blue-300" },
  ready_for_collection: { label: "Ready to collect", color: "bg-teal-100 text-teal-700 border-teal-300" },
  completed: { label: "Collected", color: "bg-emerald-100 text-emerald-700 border-emerald-300" },
  cancelled: { label: "Cancelled", color: "bg-gray-100 text-gray-600 border-gray-300" },
  refund_pending: { label: "Refund in progress", color: "bg-orange-100 text-orange-700 border-orange-300" },
  refunded: { label: "Refunded", color: "bg-gray-100 text-gray-600 border-gray-300" },
};

const INSTALLMENT_COLOR: Record<string, string> = {
  pending: "text-amber-600",
  authorized: "text-blue-600",
  paid: "text-emerald-600",
  failed: "text-red-600",
  refunded: "text-gray-500",
};

const CANCELLED_BY: Record<string, string> = {
  buyer: "the buyer",
  seller: "the seller",
  missed_payment: "a missed payment",
  admin: "Jehostarter",
};

function errorText(err: unknown, fallback: string): string {
  const data = (err as { data?: { detail?: string } | string })?.data;
  if (typeof data === "string") return data;
  return data?.detail || fallback;
}

function ProposalBox({ order, seller }: { order: OrderItem; seller: boolean }) {
  const [respond, { isLoading }] = useRespondToProposalMutation();
  const [declining, setDeclining] = useState(false);
  const [reason, setReason] = useState("");
  const until = order.proposal_expires_at
    ? new Date(order.proposal_expires_at).toLocaleString(undefined, { weekday: "short", hour: "numeric", minute: "2-digit" })
    : null;

  if (!seller) {
    return (
      <p className="rounded-lg bg-amber-50 p-3 text-xs text-amber-800">
        Sent to the seller{until ? `, who has until ${until} to answer` : ""}. Nothing is charged yet.
      </p>
    );
  }
  const answer = async (action: "accept" | "decline") => {
    try {
      await respond({ orderId: order.id, action, reason: reason.trim() || undefined }).unwrap();
      toast.success(action === "accept" ? "Accepted. We'll check the buyer next." : "Proposal declined.");
    } catch (err) {
      toast.error(errorText(err, "That didn't work. Please try again."));
    }
  };
  return (
    <div className="space-y-2 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
      <p>
        <strong>{order.buyer_username}</strong> proposes to pay in {order.plan || "monthly"} instalments.
        {until ? ` Answer by ${until}.` : ""} Nothing is charged until you accept and we&apos;ve checked the buyer.
      </p>
      {declining && (
        <input className="w-full rounded-md border border-amber-200 bg-white px-2 py-1.5 text-sm" value={reason}
               onChange={(e) => setReason(e.target.value)} placeholder="Reason (optional), e.g. already sold" />
      )}
      <div className="flex flex-wrap gap-2">
        {declining ? (
          <>
            <Button size="sm" variant="ghost" onClick={() => setDeclining(false)}>Back</Button>
            <Button size="sm" variant="destructive" disabled={isLoading} onClick={() => answer("decline")}>Decline</Button>
          </>
        ) : (
          <>
            <Button size="sm" className="bg-[#2C4E5B] hover:bg-[#23404a] text-white" disabled={isLoading} onClick={() => answer("accept")}>
              {isLoading && <Loader2 className="h-4 w-4 animate-spin" />} Accept
            </Button>
            <Button size="sm" variant="outline" disabled={isLoading} onClick={() => setDeclining(true)}>Decline…</Button>
          </>
        )}
      </div>
    </div>
  );
}

function OrderCard({ order, seller }: { order: OrderItem; seller: boolean }) {
  const money = (v: string | number) => formatCharge(typeof v === "string" ? parseFloat(v) : v, order.currency);
  const cfg = ORDER_STATUS[order.status] ?? ORDER_STATUS.pending;
  const paid = order.installments.filter((i) => i.status === "paid").length;
  const ended = ["cancelled", "refund_pending", "refunded", "rejected", "declined", "expired"].includes(order.status);
  const [cancelOrder, { isLoading: cancelling }] = useCancelOrderMutation();
  const [confirmCollection, { isLoading: confirming }] = useConfirmOrderCollectionMutation();
  const [confirmingCancel, setConfirmingCancel] = useState(false);
  const [reason, setReason] = useState("");
  const preview = order.cancel_preview;
  const planLabel = order.plan === "weekly" ? "Weekly plan" : order.plan === "monthly" ? "Monthly plan" : "Instalments";
  const sellerTotal = order.installments.reduce((sum, i) => sum + parseFloat(i.seller_amount), 0);

  const doCancel = async () => {
    try {
      const res = await cancelOrder({ orderId: order.id, reason }).unwrap();
      setConfirmingCancel(false);
      toast.success(
        res.status === "refund_pending"
          ? "Order cancelled. The refund is waiting for the seller to return the money."
          : res.status === "refunded"
            ? "Order cancelled and refunded."
            : "Order cancelled."
      );
    } catch (err) {
      toast.error(errorText(err, "Could not cancel the order."));
    }
  };

  const doConfirm = async () => {
    try {
      await confirmCollection({ orderId: order.id }).unwrap();
      toast.success("Thanks! The order is complete.");
    } catch (err) {
      toast.error(errorText(err, "Could not confirm collection."));
    }
  };

  return (
    <Card className="space-y-4 rounded-2xl border-none p-5 shadow-md">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="font-bold text-gray-900">{order.listing_title}</p>
          <p className="text-xs text-gray-500">
            {seller ? `Buyer: ${order.buyer_username}` : order.shop_name} ·{" "}
            {new Date(order.created_at).toLocaleDateString()} · {planLabel}
          </p>
        </div>
        <div className="text-right">
          <p className="text-lg font-black text-gray-900">{money(order.total_price)}</p>
          <span
            className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold ${cfg.color}`}
          >
            {cfg.label}
          </span>
        </div>
      </div>

      {seller && order.installments.length > 0 && (
        <p className="text-xs text-gray-500">
          You receive about {money(sellerTotal)} in total, paid as each instalment comes in. Stripe&apos;s card
          fee on each payment comes off first, then Jehostarter&apos;s {parseFloat(order.fee_percent)}% fee, so
          each payout is a little less.
        </p>
      )}

      {order.status === "proposed" && (
        <ProposalBox order={order} seller={seller} />
      )}
      {order.status === "pending" && (
        <p className="rounded-lg bg-amber-50 p-3 text-xs text-amber-800">
          {seller
            ? "You accepted. We're checking the buyer's documents; you'll be told when the first payment is taken."
            : "The seller accepted. We're checking your documents. Nothing is charged until that's done."}
        </p>
      )}

      {(order.status === "rejected" || order.status === "declined") && order.rejection_reason && (
        <p className="rounded-lg bg-red-50 p-3 text-xs text-red-700">
          Reason: {order.rejection_reason}
        </p>
      )}

      {order.status === "ready_for_collection" && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-teal-50 p-3 text-sm text-teal-800">
          <span>
            {seller
              ? "Fully paid. The buyer will collect the item from you."
              : "Fully paid. Arrange collection with the seller, then confirm here."}
          </span>
          {!seller && (
            <Button size="sm" onClick={doConfirm} disabled={confirming} className="bg-teal-600 hover:bg-teal-700">
              {confirming ? <Loader2 className="h-4 w-4 animate-spin" /> : <PackageCheck className="mr-1 h-4 w-4" />}
              I&apos;ve collected it
            </Button>
          )}
        </div>
      )}

      {(order.status === "cancelled" || order.status === "refund_pending" || order.status === "refunded") &&
        order.cancelled_by && (
          <div className="space-y-1 rounded-lg bg-gray-50 p-3 text-xs text-gray-700">
            <p>
              Cancelled by {CANCELLED_BY[order.cancelled_by] ?? "Jehostarter"}
              {order.cancel_reason ? `: "${order.cancel_reason}"` : ""}.
            </p>
            {parseFloat(order.refund_amount) > 0 && (
              <p>
                Refund to the buyer: <strong>{money(order.refund_amount)}</strong>
                {parseFloat(order.cancellation_fee) > 0 && <> (cancellation fee {money(order.cancellation_fee)})</>}
                {order.status === "refunded" && " — sent."}
              </p>
            )}
          </div>
        )}

      {order.status === "refund_pending" && parseFloat(order.seller_owed_amount) > 0 && (
        <p className="flex items-start gap-2 rounded-lg bg-orange-50 p-3 text-xs text-orange-800">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          {seller
            ? `You need to return ${money(order.seller_owed_amount)} for this refund, but your Stripe balance is too low. Add funds to your Stripe account. If it isn't repaid within 7 days, your shop is put on hold.`
            : "Your refund is waiting for the seller to return the money. We'll notify you as soon as it's sent."}
        </p>
      )}

      {order.installments.length > 0 && (
        <div>
          <p className="mb-2 text-xs font-bold uppercase tracking-wide text-gray-400">
            Instalments ({paid}/{order.installments.length} paid)
          </p>
          <div className="divide-y rounded-xl border">
            {order.installments.map((i) => (
              <div key={i.id} className="flex items-center justify-between px-4 py-2.5 text-sm">
                <span className="text-gray-700">
                  #{i.installment_number}
                  {i.due_date && (
                    <span className="ml-2 text-xs text-gray-400">
                      due {new Date(i.due_date).toLocaleDateString()}
                    </span>
                  )}
                </span>
                <span className="flex items-center gap-3">
                  <span className="font-semibold">{money(i.amount)}</span>
                  {ended && i.status !== "paid" ? (
                    <span className="text-xs font-bold text-gray-400">cancelled</span>
                  ) : parseFloat(i.refunded_amount) > 0 ? (
                    <span className="text-xs font-bold text-gray-500">refunded {money(i.refunded_amount)}</span>
                  ) : (
                    <span className={`text-xs font-bold ${INSTALLMENT_COLOR[i.status] ?? ""}`}>
                      {i.status === "failed" && i.attempts > 0 ? "payment failed" : i.status}
                    </span>
                  )}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* While a proposal waits, the seller answers with Decline instead of cancelling. */}
      {preview && !(seller && order.status === "proposed") && (
        <div className="border-t pt-3">
          {!confirmingCancel ? (
            <Button
              variant="outline"
              size="sm"
              className="border-red-200 text-red-600 hover:bg-red-50"
              onClick={() => setConfirmingCancel(true)}
            >
              Cancel order
            </Button>
          ) : (
            <div className="space-y-3 rounded-xl bg-red-50 p-4 text-sm text-red-900">
              <p className="font-semibold">Cancel this order?</p>
              {parseFloat(preview.paid) > 0 ? (
                <p className="text-xs">
                  Paid so far: {money(preview.paid)}.{" "}
                  {parseFloat(preview.cancellation_fee) > 0 && <>Cancellation fee: {money(preview.cancellation_fee)}. </>}
                  {seller ? "The buyer gets back" : "You get back"} <strong>{money(preview.refund)}</strong>
                  {seller
                    ? ". Your share of the payments is taken back from your Stripe account first."
                    : ", once the seller's share has been returned."}
                </p>
              ) : (
                <p className="text-xs">Nothing has been charged yet.</p>
              )}
              <textarea
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Reason (optional)"
                maxLength={500}
                className="w-full rounded-lg border border-red-200 bg-white p-2 text-xs"
              />
              <div className="flex gap-2">
                <Button size="sm" onClick={doCancel} disabled={cancelling} className="bg-red-600 hover:bg-red-700">
                  {cancelling ? <Loader2 className="h-4 w-4 animate-spin" /> : "Yes, cancel"}
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setConfirmingCancel(false)}>
                  Keep order
                </Button>
              </div>
            </div>
          )}
        </div>
      )}
    </Card>
  );
}

function OrderList({ seller }: { seller: boolean }) {
  const mine = useGetMyOrdersQuery(undefined, { skip: seller });
  const shop = useGetShopOrdersQuery(undefined, { skip: !seller });
  const q = seller ? shop : mine;
  const orders = unwrapList(q.data);

  if (q.isLoading) {
    return <Loader2 className="mx-auto mt-10 h-8 w-8 animate-spin text-teal-600" />;
  }
  if (orders.length === 0) {
    return (
      <div className="flex flex-col items-center gap-3 py-16 text-gray-400">
        <PackageOpen className="h-10 w-10" />
        <p className="text-sm">{seller ? "No orders on your shop yet." : "You have no orders yet."}</p>
      </div>
    );
  }
  return (
    <div className="space-y-4">
      {orders.map((o) => (
        <OrderCard key={o.id} order={o} seller={seller} />
      ))}
    </div>
  );
}

export default function OrdersPage() {
  const [tab, setTab] = useState<"purchases" | "sales">("purchases");

  return (
    <DashboardShell>
      <div className="min-h-screen bg-gray-50 p-4 md:p-8">
        <div className="mx-auto max-w-3xl">
          <h1 className="mb-6 text-2xl font-bold text-gray-900">Orders</h1>

          <div className="mb-6 inline-flex rounded-xl bg-gray-200 p-1 text-sm font-semibold">
            {(
              [
                ["purchases", "My purchases"],
                ["sales", "Orders on my shop"],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                onClick={() => setTab(key)}
                className={`rounded-lg px-4 py-2 transition ${
                  tab === key ? "bg-white text-teal-700 shadow" : "text-gray-600"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <OrderList seller={tab === "sales"} />
        </div>
      </div>
    </DashboardShell>
  );
}
