"use client";

import { useState } from "react";
import { Download, Search, Trash2 } from "lucide-react";
import { api, useApi } from "@/lib/api";
import { LEAD_STATUSES } from "@/lib/fields";
import { formatDate } from "@/lib/format";
import { useCan } from "@/components/AdminShell";
import { Empty, ErrorAlert, Modal, PageHeader, Pagination, Skeleton, StatusBadge, useAction } from "@/components/ui";

export default function LeadsPage() {
  const can = useCan();
  const [filters, setFilters] = useState({ q: "", status: "", page: 1 });
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState(null);
  const params = new URLSearchParams({ page: String(filters.page), limit: "25", ...(filters.q ? { q: filters.q } : {}), ...(filters.status ? { status: filters.status } : {}) });
  const { data, error, loading, reload } = useApi(`/leads?${params}`, { select: (json) => json });
  const exportParams = new URLSearchParams({ ...(filters.q ? { q: filters.q } : {}), ...(filters.status ? { status: filters.status } : {}) });

  return (
    <>
      <PageHeader
        title="Leads"
        description="Enquiries from the website contact form."
        actions={
          can("leads:export") ? (
            <a className="btn btn-sm" href={`/api/admin/leads/export.csv?${exportParams}`}>
              <Download size={14} aria-hidden /> Export CSV
            </a>
          ) : null
        }
      />
      <form
        className="mb-4 flex flex-wrap gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          setFilters({ ...filters, q: query.trim(), page: 1 });
        }}
      >
        <label className="input input-sm w-64">
          <Search size={14} aria-hidden />
          <input type="search" placeholder="Name, email or company" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Search leads" />
        </label>
        <select className="select select-sm w-44" value={filters.status} onChange={(e) => setFilters({ ...filters, status: e.target.value, page: 1 })} aria-label="Filter by status">
          <option value="">All statuses</option>
          {LEAD_STATUSES.map((status) => (
            <option key={status} value={status}>
              {status.toLowerCase()}
            </option>
          ))}
        </select>
        <button type="submit" className="btn btn-sm">
          Search
        </button>
      </form>
      <ErrorAlert error={error} onRetry={reload} />
      {loading && !data ? <Skeleton /> : null}
      {data && data.items.length === 0 ? <Empty title="No leads found" body={filters.q || filters.status ? "Try a different search or status." : "New enquiries from the contact form will appear here."} /> : null}
      {data && data.items.length > 0 ? (
        <div className="overflow-x-auto rounded-box border border-base-content/10 bg-base-100">
          <table className="admin-table table table-sm">
            <thead>
              <tr>
                <th>Received</th>
                <th>Name</th>
                <th>Interest</th>
                <th>Status</th>
                <th>Notification</th>
              </tr>
            </thead>
            <tbody>
              {data.items.map((lead) => (
                <tr key={lead._id} className="hover cursor-pointer" onClick={() => setSelected(lead._id)}>
                  <td className="whitespace-nowrap">{formatDate(lead.createdAt, true)}</td>
                  <td>
                    <div className="font-medium text-white">{lead.name}</div>
                    <div className="text-xs text-base-content/50">
                      {lead.email}
                      {lead.company ? ` · ${lead.company}` : ""}
                    </div>
                  </td>
                  <td className="text-xs">{[lead.service, lead.agentSlug].filter(Boolean).join(" · ") || "General"}</td>
                  <td>
                    <StatusBadge value={lead.status === "NEW" ? "pending" : lead.status === "WON" ? "active" : lead.status === "LOST" ? "revoked" : "scheduled"} label={lead.status.toLowerCase()} />
                  </td>
                  <td className="text-xs text-base-content/60">{lead.notificationStatus.replace("_", " ")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
      {data ? <Pagination page={data.page} limit={data.limit} total={data.total} onPage={(page) => setFilters({ ...filters, page })} /> : null}
      <LeadDetail id={selected} onClose={() => setSelected(null)} onChanged={reload} />
    </>
  );
}

function LeadDetail({ id, onClose, onChanged }) {
  const can = useCan();
  const { data: lead, error, loading, reload } = useApi(id ? `/leads/${id}` : null);
  const [note, setNote] = useState("");
  const { pending, run } = useAction();

  async function update(body, message) {
    const { ok } = await run(() => api(`/leads/${id}`, { method: "PATCH", body }), message);
    if (ok) {
      setNote("");
      reload();
      onChanged();
    }
  }

  async function remove() {
    if (!window.confirm("Archive this lead? It will be hidden from the inbox.")) return;
    const { ok } = await run(() => api(`/leads/${id}`, { method: "DELETE" }), "Lead archived");
    if (ok) {
      onClose();
      onChanged();
    }
  }

  return (
    <Modal open={Boolean(id)} onClose={onClose} title={lead ? lead.name : "Lead"} wide>
      <ErrorAlert error={error} onRetry={reload} />
      {loading && !lead ? <Skeleton rows={3} /> : null}
      {lead ? (
        <div className="grid gap-5 md:grid-cols-[1.3fr_1fr]">
          <div className="space-y-3 text-sm">
            <dl className="grid grid-cols-[8rem_1fr] gap-x-3 gap-y-1.5">
              <dt className="text-base-content/50">Email</dt>
              <dd>
                <a className="link" href={`mailto:${lead.email}`}>
                  {lead.email}
                </a>
              </dd>
              <dt className="text-base-content/50">Phone</dt>
              <dd>{lead.phone || "—"}</dd>
              <dt className="text-base-content/50">Company</dt>
              <dd>{lead.company || "—"}</dd>
              <dt className="text-base-content/50">Service</dt>
              <dd>{lead.service || "—"}</dd>
              <dt className="text-base-content/50">Agent</dt>
              <dd>{lead.agentSlug || "—"}</dd>
              <dt className="text-base-content/50">Budget</dt>
              <dd>{lead.budget || "—"}</dd>
              <dt className="text-base-content/50">Source</dt>
              <dd>{lead.source}</dd>
              <dt className="text-base-content/50">Consent</dt>
              <dd>{lead.consent ? `Yes, ${formatDate(lead.consentAt, true)}` : "No"}</dd>
            </dl>
            <div>
              <p className="field-label">Message</p>
              <p className="whitespace-pre-wrap rounded-box bg-base-200 p-3">{lead.message}</p>
            </div>
          </div>
          <div className="space-y-4">
            {can("leads:write") ? (
              <>
                <div>
                  <label className="field-label" htmlFor="lead-status">
                    Status
                  </label>
                  <select id="lead-status" className="select select-sm w-full" value={lead.status} disabled={pending} onChange={(e) => update({ status: e.target.value }, "Status updated")}>
                    {LEAD_STATUSES.map((status) => (
                      <option key={status} value={status}>
                        {status.toLowerCase()}
                      </option>
                    ))}
                  </select>
                </div>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (note.trim()) update({ note: note.trim() }, "Note added");
                  }}
                >
                  <label className="field-label" htmlFor="lead-note">
                    Add a note
                  </label>
                  <textarea id="lead-note" className="textarea textarea-sm w-full" rows={3} maxLength={2000} value={note} onChange={(e) => setNote(e.target.value)} />
                  <button type="submit" className="btn btn-sm btn-primary mt-2" disabled={pending || !note.trim()}>
                    Save note
                  </button>
                </form>
              </>
            ) : null}
            <div>
              <p className="field-label">Activity</p>
              {lead.activities.length === 0 ? (
                <p className="text-xs text-base-content/50">No activity yet.</p>
              ) : (
                <ul className="space-y-2 text-xs">
                  {lead.activities.map((activity) => (
                    <li key={activity._id} className="rounded-box bg-base-200 p-2">
                      <div className="text-base-content/50">
                        {formatDate(activity.createdAt, true)} · {activity.staffEmail ?? "system"}
                      </div>
                      <div className="whitespace-pre-wrap">{activity.note}</div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            {can("leads:delete") ? (
              <button type="button" className="btn btn-sm btn-ghost text-error" onClick={remove} disabled={pending}>
                <Trash2 size={14} aria-hidden /> Archive lead
              </button>
            ) : null}
          </div>
        </div>
      ) : null}
    </Modal>
  );
}
