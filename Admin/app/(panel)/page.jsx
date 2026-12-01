"use client";

import Link from "next/link";
import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useApi } from "@/lib/api";
import { useCan } from "@/components/AdminShell";
import { LEAD_STATUSES } from "@/lib/fields";
import { Empty, ErrorAlert, PageHeader, Skeleton } from "@/components/ui";

const AXIS = { stroke: "#64748b", fontSize: 11 };

function fillDays(rows) {
  const byDay = Object.fromEntries((rows ?? []).map((row) => [row._id, row.total]));
  return Array.from({ length: 30 }, (_, index) => {
    const date = new Date(Date.now() - (29 - index) * 86_400_000).toISOString().slice(0, 10);
    return { day: date.slice(5), total: byDay[date] ?? 0 };
  });
}

export default function DashboardPage() {
  const { data, error, loading, reload } = useApi("/stats");
  const can = useCan();
  const orders = useApi(can("customers:read") ? "/orders" : null);
  const toReview = (orders.data ?? []).filter((order) => order.method === "binance_uid" && order.status === "pending").length;

  return (
    <>
      <PageHeader title="Dashboard" description="Real counts from the database. Test leads are excluded." />
      <ErrorAlert error={error} onRetry={reload} />
      {toReview > 0 ? (
        <div role="status" className="alert alert-warning mb-4 text-sm">
          <span className="flex-1">
            {toReview} Binance payment{toReview === 1 ? " is" : "s are"} waiting for your review.
          </span>
          <Link href="/orders" className="btn btn-sm">
            Review payments
          </Link>
        </div>
      ) : null}
      {loading ? <Skeleton rows={3} /> : null}
      {data ? (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Stat label="New leads" value={data.leads.new} hint={`${data.leads.total} total`} href="/leads" />
            <Stat label="Leads, last 30 days" value={data.leads.last30Days} />
            <Stat label="Customers" value={data.customers.total} hint={`${data.customers.activeAccess} active agent accesses`} href="/customers" />
            <Stat label="Live agents" value={data.agents.live} hint={`${data.agents.runsLast30Days} customer runs in 30 days`} href="/agents" />
          </div>
          <div className="mt-4 grid gap-4 lg:grid-cols-[1.4fr_1fr]">
            <ChartCard title="Leads per day (30 days)">
              {data.leads.last30Days === 0 ? (
                <Empty title="No leads in the last 30 days" body="Enquiries from the website contact form will appear here." />
              ) : (
                <ResponsiveContainer width="100%" height={240}>
                  <LineChart data={fillDays(data.leads.byDay)} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                    <CartesianGrid stroke="rgba(148,163,184,0.1)" vertical={false} />
                    <XAxis dataKey="day" {...AXIS} interval={4} />
                    <YAxis allowDecimals={false} {...AXIS} />
                    <Tooltip contentStyle={{ background: "#0c1120", border: "1px solid rgba(148,163,184,0.2)", borderRadius: 8 }} />
                    <Line type="monotone" dataKey="total" name="Leads" stroke="#7c5cff" strokeWidth={2} dot={false} />
                  </LineChart>
                </ResponsiveContainer>
              )}
            </ChartCard>
            <ChartCard title="Leads by status">
              {data.leads.total === 0 ? (
                <Empty title="No leads yet" />
              ) : (
                <ResponsiveContainer width="100%" height={240}>
                  <BarChart data={LEAD_STATUSES.map((status) => ({ status: status.toLowerCase(), total: data.leads.byStatus.find((row) => row._id === status)?.total ?? 0 }))} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                    <CartesianGrid stroke="rgba(148,163,184,0.1)" vertical={false} />
                    <XAxis dataKey="status" {...AXIS} />
                    <YAxis allowDecimals={false} {...AXIS} />
                    <Tooltip cursor={{ fill: "rgba(124,92,255,0.08)" }} contentStyle={{ background: "#0c1120", border: "1px solid rgba(148,163,184,0.2)", borderRadius: 8 }} />
                    <Bar dataKey="total" name="Leads" fill="#7c5cff" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </ChartCard>
          </div>
          <ChartCard title="Agent runs by result (30 days)" className="mt-4">
            {data.agents.runsByStatus.length === 0 ? (
              <p className="text-sm text-base-content/60">No customer agent runs yet.</p>
            ) : (
              <div className="flex flex-wrap gap-6 text-sm">
                {data.agents.runsByStatus.map((row) => (
                  <div key={row._id}>
                    <div className="text-2xl font-semibold text-white">{row.total}</div>
                    <div className="text-base-content/60">{row._id}</div>
                  </div>
                ))}
              </div>
            )}
          </ChartCard>
        </>
      ) : null}
    </>
  );
}

function Stat({ label, value, hint, href }) {
  const body = (
    <div className="card border border-base-content/10 bg-base-100 p-4 transition-colors hover:border-primary/40">
      <div className="text-xs uppercase tracking-wide text-base-content/50">{label}</div>
      <div className="mt-1 text-3xl font-semibold text-white">{value}</div>
      {hint ? <div className="mt-1 text-xs text-base-content/50">{hint}</div> : null}
    </div>
  );
  return href ? <Link href={href}>{body}</Link> : body;
}

function ChartCard({ title, children, className = "" }) {
  return (
    <section className={`card border border-base-content/10 bg-base-100 p-4 ${className}`}>
      <h2 className="mb-3 text-sm font-semibold text-white">{title}</h2>
      {children}
    </section>
  );
}
