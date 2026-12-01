"use client";

import Link from "next/link";
import { useApi } from "@/lib/api";
import { formatDate, formatMoney } from "@/lib/format";
import { Empty, ErrorAlert, PageHeader, Skeleton, StatusBadge } from "@/components/ui";

export default function OrdersPage() {
  const { data, error, loading, reload } = useApi("/orders");
  return (
    <>
      <PageHeader title="Orders" description="Payments recorded by staff. To record a new one, open the customer." />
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
                  </td>
                  <td className="text-xs">{order.recordedBy}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </>
  );
}
