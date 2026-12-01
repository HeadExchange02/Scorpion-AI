"use client";

import Link from "next/link";
import { api, useApi } from "@/lib/api";
import { formatDate, formatMoney } from "@/lib/format";
import { Empty, ErrorAlert, PageHeader, Skeleton, StatusBadge, useAction, useToast } from "@/components/ui";

const GATEWAY = { bkash: "bKash", binance_pay: "Binance Pay" };

export default function OrdersPage() {
  const { data, error, loading, reload } = useApi("/orders");
  const { pending, run } = useAction();
  const toast = useToast();

  async function recheck(order) {
    const { ok, result } = await run(() => api(`/orders/${order._id}/recheck`, { method: "POST", body: {} }));
    if (!ok) return;
    const name = GATEWAY[order.method] ?? "The gateway";
    toast(result?.status === "paid" ? `Payment confirmed by ${name}. Access granted.` : `${name} says: ${result?.gateway?.transactionStatus || result?.status || "no answer yet"}`);
    reload();
  }

  return (
    <>
      <PageHeader title="Orders" description="bKash and Binance Pay payments from the website appear here automatically. To record a manual payment, open the customer." />
      <ErrorAlert error={error} onRetry={reload} />
      {loading && !data ? <Skeleton /> : null}
      {data && data.length === 0 ? <Empty title="No orders yet" body="Open a customer under Customers & access to record a payment." /> : null}
      {data && data.length > 0 ? (
        <div className="overflow-x-auto rounded-box border border-base-content/10 bg-base-100">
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
              {data.map((order) => (
                <tr key={order._id}>
                  <td className="whitespace-nowrap text-xs">{formatDate(order.createdAt, true)}</td>
                  <td>
                    <Link className="link link-hover text-xs" href={`/customers/${order.userId}`}>
                      Open customer
                    </Link>
                  </td>
                  <td className="text-xs">{order.agentId?.name ?? "—"}</td>
                  <td>{formatMoney(order.amount)}</td>
                  <td className="text-xs">{order.method}</td>
                  <td className="text-xs">{order.reference || "—"}</td>
                  <td>
                    <StatusBadge value={order.status} />
                    {order.gateway?.lastError ? <p className="mt-1 max-w-[16rem] text-[0.7rem] text-error">{order.gateway.lastError}</p> : null}
                    {GATEWAY[order.method] && order.gateway?.paymentId && order.status === "pending" ? (
                      <button type="button" className="btn btn-xs btn-outline mt-1" disabled={pending} onClick={() => recheck(order)}>
                        Re-check with {GATEWAY[order.method]}
                      </button>
                    ) : null}
                  </td>
                  <td className="text-xs">{order.recordedBy ?? (GATEWAY[order.gateway?.provider] ? `Website (${GATEWAY[order.gateway.provider]})` : "—")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </>
  );
}
