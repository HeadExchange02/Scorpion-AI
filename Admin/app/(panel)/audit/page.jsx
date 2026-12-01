"use client";

import { useState } from "react";
import { useApi } from "@/lib/api";
import { formatDate } from "@/lib/format";
import { Empty, ErrorAlert, PageHeader, Skeleton } from "@/components/ui";

export default function AuditPage() {
  const [action, setAction] = useState("");
  const [applied, setApplied] = useState("");
  const { data, error, loading, reload } = useApi(`/audit?limit=300${applied ? `&action=${encodeURIComponent(applied)}` : ""}`);

  return (
    <>
      <PageHeader title="Audit log" description="Sensitive actions by staff and the system: sign-ins, access changes, content publishing, team changes. Latest first." />
      <form
        className="mb-4 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          setApplied(action.trim());
        }}
      >
        <input className="input input-sm w-72" placeholder="Exact action, e.g. access.lock" value={action} onChange={(e) => setAction(e.target.value)} aria-label="Filter by action" />
        <button type="submit" className="btn btn-sm">
          Filter
        </button>
        {applied ? (
          <button
            type="button"
            className="btn btn-sm btn-ghost"
            onClick={() => {
              setAction("");
              setApplied("");
            }}
          >
            Clear
          </button>
        ) : null}
      </form>
      <ErrorAlert error={error} onRetry={reload} />
      {loading && !data ? <Skeleton /> : null}
      {data && data.length === 0 ? <Empty title="Nothing logged" body={applied ? "No entries for that action." : undefined} /> : null}
      {data && data.length > 0 ? (
        <div className="overflow-x-auto rounded-box border border-base-content/10 bg-base-100">
          <table className="admin-table table table-sm">
            <thead>
              <tr>
                <th>When</th>
                <th>Who</th>
                <th>Action</th>
                <th>Summary</th>
              </tr>
            </thead>
            <tbody>
              {data.map((entry) => (
                <tr key={entry._id}>
                  <td className="whitespace-nowrap text-xs">{formatDate(entry.createdAt, true)}</td>
                  <td className="text-xs">{entry.actorEmail ?? entry.actorType}</td>
                  <td>
                    <button type="button" className="font-mono text-xs text-primary hover:underline" onClick={() => { setAction(entry.action); setApplied(entry.action); }}>
                      {entry.action}
                    </button>
                  </td>
                  <td className="text-xs text-base-content/70">{entry.summary}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </>
  );
}
