"use client";

import Link from "next/link";
import { useState } from "react";
import { api, useApi } from "@/lib/api";
import { formatDate, formatMoney } from "@/lib/format";
import { Empty, ErrorAlert, Modal, PageHeader, Skeleton, StatusBadge, useAction, useToast } from "@/components/ui";

const METHOD = { bkash: "bKash", binance_uid: "Binance (UID)", manual: "Manual", bank: "Bank", nagad: "Nagad", card: "Card", sslcommerz: "SSLCommerz", stripe: "Stripe", other: "Other" };
const needsReview = (order) => order.method === "binance_uid" && order.status === "pending";

export default function OrdersPage() {
  const { data, error, loading, reload } = useApi("/orders");
  const { pending, run } = useAction();
  const toast = useToast();
  const [rejecting, setRejecting] = useState(null);
  const [reason, setReason] = useState("");
  const [filter, setFilter] = useState("all");
  const waiting = (data ?? []).filter(needsReview);
  const shown = filter === "review" ? waiting : (data ?? []);

  async function approve(order) {
    const { ok } = await run(() => api(`/orders/${order._id}/approve`, { method: "POST", body: {} }), "Payment approved. The agent is unlocked for the customer.");
    if (ok) reload();
  }

  async function reject(event) {
    event.preventDefault();
    const { ok } = await run(() => api(`/orders/${rejecting._id}/reject`, { method: "POST", body: { reason } }), "Payment rejected. No access was given.");
    if (ok) {
      setRejecting(null);
      setReason("");
      reload();
    }
  }

  async function recheck(order) {
    const { ok, result } = await run(() => api(`/orders/${order._id}/recheck`, { method: "POST", body: {} }));
    if (!ok) return;
    toast(result?.status === "paid" ? "Payment confirmed by bKash. Access granted." : `bKash says: ${result?.gateway?.transactionStatus || result?.status || "no answer yet"}`);
    reload();
  }

  const statusCell = (order) => (
    <>
      <StatusBadge value={order.status} />
      {order.gateway?.lastError ? <p className="mt-1 max-w-[16rem] text-[0.7rem] text-error">{order.gateway.lastError}</p> : null}
      {order.method === "bkash" && order.gateway?.paymentId && order.status === "pending" ? (
        <button type="button" className="btn btn-xs btn-outline mt-1" disabled={pending} onClick={() => recheck(order)}>
          Re-check with bKash
        </button>
      ) : null}
      {needsReview(order) ? (
        <div className="mt-1.5 flex gap-1">
          <button type="button" className="btn btn-xs btn-success" disabled={pending} onClick={() => approve(order)}>
            Approve
          </button>
          <button type="button" className="btn btn-xs btn-outline btn-error" disabled={pending} onClick={() => setRejecting(order)}>
            Reject
          </button>
        </div>
      ) : null}
      {order.method === "binance_uid" && order.status === "failed" && order.note ? <p className="mt-1 max-w-[16rem] text-[0.7rem] text-base-content/60">{order.note.split(" | ").slice(1).join(" | ")}</p> : null}
    </>
  );

  return (
    <>
      <PageHeader title="Orders" description="bKash and Binance payments from the website appear here. Check each Binance payment in your Binance app before you approve it. To record a manual payment, open the customer." />
      {waiting.length > 0 ? (
        <div role="status" className="alert alert-warning mb-4 text-sm">
          <span>
            {waiting.length} Binance payment{waiting.length === 1 ? "" : "s"} waiting for your review. Find the order ID in Binance (Pay → History), check the amount is right, then approve.
          </span>
        </div>
      ) : null}
      {data && data.length > 0 ? (
        <div role="tablist" className="tabs tabs-box tabs-sm mb-3 w-fit">
          <button type="button" role="tab" aria-selected={filter === "all"} className={`tab ${filter === "all" ? "tab-active" : ""}`} onClick={() => setFilter("all")}>
            All orders
          </button>
          <button type="button" role="tab" aria-selected={filter === "review"} className={`tab ${filter === "review" ? "tab-active" : ""}`} onClick={() => setFilter("review")}>
            Needs review{waiting.length ? ` (${waiting.length})` : ""}
          </button>
        </div>
      ) : null}
      <ErrorAlert error={error} onRetry={reload} />
      {loading && !data ? <Skeleton /> : null}
      {data && data.length === 0 ? <Empty title="No orders yet" body="Open a customer under Customers & access to record a payment." /> : null}
      {data && data.length > 0 && shown.length === 0 ? <Empty title="Nothing to review" body="New Binance payments will appear here." /> : null}
      {shown.length > 0 ? (
        <ul className="space-y-2 md:hidden">
          {shown.map((order) => (
            <li key={order._id} className={`rounded-box border border-base-content/10 p-4 ${needsReview(order) ? "bg-warning/5" : "bg-base-100"}`}>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-semibold">{formatMoney(order.amount)}</p>
                  <p className="text-xs text-base-content/60">
                    {order.agentId?.name ?? "—"} · {METHOD[order.method] ?? order.method}
                  </p>
                </div>
                <p className="shrink-0 text-xs text-base-content/60">{formatDate(order.createdAt, true)}</p>
              </div>
              {order.reference ? <p className="mt-2 break-all font-mono text-xs text-base-content/70">{order.reference}</p> : null}
              <div className="mt-2">{statusCell(order)}</div>
              <Link className="link link-hover mt-2 inline-block text-xs" href={`/customers/${order.userId}`}>
                Open customer
              </Link>
            </li>
          ))}
        </ul>
      ) : null}
      {shown.length > 0 ? (
        <div className="hidden overflow-x-auto rounded-box md:block border border-base-content/10 bg-base-100">
          <table className="admin-table table table-sm">
            <thead>
              <tr>
                <th>Date</th>
                <th>Customer</th>
                <th>Agent</th>
                <th>Amount</th>
                <th>Method</th>
                <th>Reference</th>
                <th>Status</th>
                <th>Recorded by</th>
              </tr>
            </thead>
            <tbody>
              {shown.map((order) => (
                <tr key={order._id} className={needsReview(order) ? "bg-warning/5" : undefined}>
                  <td className="whitespace-nowrap text-xs">{formatDate(order.createdAt, true)}</td>
                  <td>
                    <Link className="link link-hover text-xs" href={`/customers/${order.userId}`}>
                      Open customer
                    </Link>
                  </td>
                  <td className="text-xs">{order.agentId?.name ?? "—"}</td>
                  <td>{formatMoney(order.amount)}</td>
                  <td className="whitespace-nowrap text-xs">{METHOD[order.method] ?? order.method}</td>
                  <td className="font-mono text-xs">{order.reference || "—"}</td>
                  <td>
                    {statusCell(order)}
                  </td>
                  <td className="text-xs">{order.recordedBy ?? (order.gateway?.provider === "bkash" ? "Website (bKash)" : order.method === "binance_uid" ? "Customer (Binance)" : "—")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
      <Modal
        open={Boolean(rejecting)}
        title="Reject this Binance payment?"
        onClose={() => setRejecting(null)}
        footer={
          <>
            <button type="button" className="btn btn-sm btn-ghost" onClick={() => setRejecting(null)}>
              Cancel
            </button>
            <button type="submit" form="reject-form" className="btn btn-sm btn-error" disabled={pending}>
              Reject payment
            </button>
          </>
        }
      >
        <form id="reject-form" onSubmit={reject}>
          <p className="text-sm text-base-content/70">
            Order ID <span className="font-mono">{rejecting?.reference}</span>, {rejecting ? formatMoney(rejecting.amount) : ""}. The customer gets no access and sees the order as failed.
          </p>
          <label className="field-label mt-3 block" htmlFor="reject-reason">
            Reason (saved on the order)
          </label>
          <input id="reject-reason" className="input input-sm w-full" maxLength={300} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Not found in Binance, wrong amount" />
        </form>
      </Modal>
    </>
  );
}
