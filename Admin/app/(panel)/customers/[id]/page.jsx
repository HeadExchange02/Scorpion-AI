"use client";

import Link from "next/link";
import { use } from "react";
import { ArrowLeft } from "lucide-react";
import { api, useApi } from "@/lib/api";
import { formatDate, formatMoney } from "@/lib/format";
import { useCan } from "@/components/AdminShell";
import { EntitlementTable, GrantForm } from "@/components/Access";
import { OrderForm } from "@/components/Orders";
import { ErrorAlert, PageHeader, Skeleton, StatusBadge, useAction } from "@/components/ui";

export default function CustomerDetail({ params }) {
  const { id } = use(params);
  const can = useCan();
  const { data: customer, error, loading, reload } = useApi(`/customers/${id}`);
  const { data: agents } = useApi("/agents");
  const { pending, run } = useAction();

  if (error) return <ErrorAlert error={error} onRetry={reload} />;
  if (loading && !customer) return <Skeleton rows={6} />;
  if (!customer) return null;

  async function toggleStatus() {
    const next = customer.status === "active" ? "suspended" : "active";
    if (next === "suspended" && !window.confirm("Suspend this customer? They are signed out and cannot run any agent until reactivated.")) return;
    const { ok } = await run(() => api(`/customers/${id}/status`, { method: "PATCH", body: { status: next } }), next === "suspended" ? "Customer suspended" : "Customer reactivated");
    if (ok) reload();
  }

  return (
    <>
      <Link href="/customers" className="mb-3 inline-flex items-center gap-1 text-sm text-base-content/60 hover:text-white">
        <ArrowLeft size={14} aria-hidden /> All customers
      </Link>
      <PageHeader
        title={customer.name}
        description={`${customer.email}${customer.company ? ` · ${customer.company}` : ""}${customer.phone ? ` · ${customer.phone}` : ""} · joined ${formatDate(customer.createdAt)}`}
        actions={
          <>
            <StatusBadge value={customer.status} />
            {can("customers:write") ? (
              <button type="button" className={`btn btn-sm ${customer.status === "active" ? "btn-error btn-soft" : "btn-success btn-soft"}`} onClick={toggleStatus} disabled={pending}>
                {customer.status === "active" ? "Suspend account" : "Reactivate account"}
              </button>
            ) : null}
          </>
        }
      />

      <section className="mb-6">
        <h2 className="mb-2 text-sm font-semibold text-white">Agent access</h2>
        <p className="mb-3 text-xs text-base-content/50">The server checks this on every run: only active access inside its dates works. Locked, expired, revoked or not-bought agents are refused.</p>
        <EntitlementTable items={customer.entitlements} onChanged={reload} show="agent" />
      </section>

      {can("access:write") ? (
        <section className="card mb-6 border border-base-content/10 bg-base-100 p-4">
          <h2 className="mb-3 text-sm font-semibold text-white">Grant an agent</h2>
          <GrantForm userId={id} agents={agents ?? []} onDone={reload} />
        </section>
      ) : null}

      {can("orders:write") ? (
        <section className="card mb-6 border border-base-content/10 bg-base-100 p-4">
          <h2 className="mb-1 text-sm font-semibold text-white">Record a payment</h2>
          <p className="mb-3 text-xs text-base-content/50">For payments received outside the site (bKash, bank, …). A paid order can grant access for the paid period.</p>
          <OrderForm userId={id} agents={agents ?? []} onDone={reload} />
        </section>
      ) : null}

      <section className="mb-6">
        <h2 className="mb-2 text-sm font-semibold text-white">Orders</h2>
        {customer.orders.length === 0 ? (
          <p className="text-sm text-base-content/50">No orders recorded.</p>
        ) : (
          <div className="overflow-x-auto rounded-box border border-base-content/10 bg-base-100">
            <table className="admin-table table table-sm">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Amount</th>
                  <th>Method</th>
                  <th>Reference</th>
                  <th>Status</th>
                  <th>Period</th>
                </tr>
              </thead>
              <tbody>
                {customer.orders.map((order) => (
                  <tr key={order._id}>
                    <td className="text-xs">{formatDate(order.createdAt, true)}</td>
                    <td>{formatMoney(order.amount)}</td>
                    <td className="text-xs">{order.method}</td>
                    <td className="text-xs">{order.reference || "—"}</td>
                    <td>
                      <StatusBadge value={order.status} />
                    </td>
                    <td className="text-xs">{order.periodDays ? `${order.periodDays} days` : "No expiry"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section>
        <h2 className="mb-2 text-sm font-semibold text-white">Recent agent runs</h2>
        {customer.runs.length === 0 ? (
          <p className="text-sm text-base-content/50">No runs yet.</p>
        ) : (
          <div className="overflow-x-auto rounded-box border border-base-content/10 bg-base-100">
            <table className="admin-table table table-sm">
              <thead>
                <tr>
                  <th>When</th>
                  <th>Agent</th>
                  <th>Source</th>
                  <th>Result</th>
                  <th>Note</th>
                </tr>
              </thead>
              <tbody>
                {customer.runs.map((runItem) => (
                  <tr key={runItem._id}>
                    <td className="whitespace-nowrap text-xs">{formatDate(runItem.createdAt, true)}</td>
                    <td className="font-mono text-xs">{runItem.agentSlug}</td>
                    <td className="text-xs">{runItem.source}</td>
                    <td>
                      <StatusBadge value={runItem.status} />
                    </td>
                    <td className="max-w-xs truncate text-xs text-base-content/60">{runItem.error ?? ""}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}
