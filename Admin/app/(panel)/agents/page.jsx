"use client";

import Link from "next/link";
import { ArrowDown, ArrowUp, Pencil, Plus } from "lucide-react";
import { api, useApi } from "@/lib/api";
import { formatMoney } from "@/lib/format";
import { useCan } from "@/components/AdminShell";
import { Empty, ErrorAlert, PageHeader, Skeleton, StatusBadge, useAction } from "@/components/ui";

export default function AgentsPage() {
  const can = useCan();
  const { data, error, loading, reload } = useApi("/agents");
  const { pending, run } = useAction();

  async function move(id, direction) {
    const { ok } = await run(() => api(`/agents/${id}/move`, { method: "POST", body: { direction } }));
    if (ok) reload();
  }

  return (
    <>
      <PageHeader
        title="Agents"
        description="Each agent is one finished n8n workflow. Register it as a draft, test it, then publish it and grant it to customers."
        actions={
          can("agents:write") ? (
            <Link className="btn btn-sm btn-primary" href="/agents/new">
              <Plus size={14} aria-hidden /> Register agent
            </Link>
          ) : null
        }
      />
      <ErrorAlert error={error} onRetry={reload} />
      {loading && !data ? <Skeleton /> : null}
      {data && data.length === 0 ? <Empty title="No agents yet" body="When an n8n workflow is finished and tested, register it here." /> : null}
      {data && data.length > 0 ? (
        <div className="overflow-x-auto rounded-box border border-base-content/10 bg-base-100">
          <table className="admin-table table table-sm">
            <thead>
              <tr>
                <th>Order</th>
                <th>Agent</th>
                <th>On site</th>
                <th>Availability</th>
                <th>Price</th>
                <th>Customers with access</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {data.map((agent, index) => (
                <tr key={agent._id}>
                  <td>
                    {can("agents:write") ? (
                      <div className="join">
                        <button type="button" className="btn btn-xs join-item" disabled={pending || index === 0} onClick={() => move(agent._id, "up")} aria-label="Move up">
                          <ArrowUp size={12} aria-hidden />
                        </button>
                        <button type="button" className="btn btn-xs join-item" disabled={pending || index === data.length - 1} onClick={() => move(agent._id, "down")} aria-label="Move down">
                          <ArrowDown size={12} aria-hidden />
                        </button>
                      </div>
                    ) : (
                      index + 1
                    )}
                  </td>
                  <td>
                    <div className="font-medium text-white">{agent.name}</div>
                    <div className="font-mono text-xs text-base-content/50">{agent.slug}</div>
                  </td>
                  <td>
                    <StatusBadge value={agent.status} />
                  </td>
                  <td>
                    <StatusBadge value={agent.availability} />
                  </td>
                  <td className="text-xs">{agent.price?.amount ? formatMoney(agent.price) : "—"}</td>
                  <td>{agent.activeCustomers}</td>
                  <td className="text-right">
                    <Link className="btn btn-xs" href={`/agents/${agent._id}`}>
                      <Pencil size={12} aria-hidden /> Open
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </>
  );
}
