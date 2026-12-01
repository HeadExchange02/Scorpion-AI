"use client";

import { useState } from "react";
import { CalendarClock, History, Lock, Unlock, XCircle } from "lucide-react";
import { api, useApi } from "@/lib/api";
import { formatDate, toDateInput } from "@/lib/format";
import { useCan } from "@/components/AdminShell";
import { Empty, ErrorAlert, Modal, Skeleton, StatusBadge, useAction } from "@/components/ui";

/**
 * One row per customer × agent access. Every button calls the API, which
 * records an EntitlementEvent and an audit entry. The agent gate on the API
 * checks this record on every run, so a lock takes effect immediately.
 */
export function EntitlementTable({ items, onChanged, show = "agent" }) {
  const can = useCan();
  const [dialog, setDialog] = useState(null); // { kind, item }
  const [history, setHistory] = useState(null);

  if (!items?.length) return <Empty title="No agent access yet" body="Grant access after a customer has paid, or record an order." />;

  return (
    <>
      <div className="overflow-x-auto rounded-box border border-base-content/10 bg-base-100">
        <table className="admin-table table table-sm">
          <thead>
            <tr>
              <th>{show === "agent" ? "Agent" : "Customer"}</th>
              <th>State</th>
              <th>Starts</th>
              <th>Expires</th>
              <th>Source</th>
              <th className="text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {items.map((item) => (
              <tr key={item._id}>
                <td>
                  {show === "agent" ? (
                    <span className="font-medium text-white">{item.agentId?.name ?? "Unknown agent"}</span>
                  ) : (
                    <a className="link link-hover font-medium text-white" href={`/customers/${item.userId}`}>
                      {item.customer?.email ?? item.userId}
                    </a>
                  )}
                  {item.lockedReason ? <div className="text-xs text-error">Locked: {item.lockedReason}</div> : null}
                  {item.note ? <div className="text-xs text-base-content/50">{item.note}</div> : null}
                </td>
                <td>
                  <StatusBadge value={item.state} />
                </td>
                <td className="whitespace-nowrap text-xs">{formatDate(item.startsAt)}</td>
                <td className="whitespace-nowrap text-xs">{item.expiresAt ? formatDate(item.expiresAt) : "No expiry"}</td>
                <td className="text-xs">{item.source}</td>
                <td>
                  <div className="flex justify-end gap-1">
                    {can("access:write") && item.status !== "revoked" ? (
                      <>
                        {item.status === "locked" ? (
                          <button type="button" className="btn btn-xs btn-success btn-soft" onClick={() => setDialog({ kind: "unlock", item })}>
                            <Unlock size={12} aria-hidden /> Unlock
                          </button>
                        ) : (
                          <button type="button" className="btn btn-xs btn-error btn-soft" onClick={() => setDialog({ kind: "lock", item })}>
                            <Lock size={12} aria-hidden /> Lock
                          </button>
                        )}
                        <button type="button" className="btn btn-xs" onClick={() => setDialog({ kind: "expiry", item })}>
                          <CalendarClock size={12} aria-hidden /> Expiry
                        </button>
                        <button type="button" className="btn btn-xs btn-ghost text-error" onClick={() => setDialog({ kind: "revoke", item })} aria-label="Revoke">
                          <XCircle size={12} aria-hidden />
                        </button>
                      </>
                    ) : null}
                    {item.status === "revoked" ? <span className="self-center text-xs text-base-content/50">Grant again to restore</span> : null}
                    <button type="button" className="btn btn-xs btn-ghost" onClick={() => setHistory(item)} aria-label="History">
                      <History size={12} aria-hidden />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <AccessDialog dialog={dialog} onClose={() => setDialog(null)} onDone={() => { setDialog(null); onChanged(); }} />
      <HistoryDialog item={history} onClose={() => setHistory(null)} />
    </>
  );
}

const DIALOG = {
  lock: { title: "Lock access", button: "Lock now", tone: "btn-error", success: "Access locked. The next run will be refused." },
  unlock: { title: "Unlock access", button: "Unlock", tone: "btn-success", success: "Access unlocked" },
  revoke: { title: "Revoke access", button: "Revoke", tone: "btn-error", success: "Access revoked" },
  expiry: { title: "Set expiry date", button: "Save expiry", tone: "btn-primary", success: "Expiry updated" },
};

function AccessDialog({ dialog, onClose, onDone }) {
  const [reason, setReason] = useState("");
  const [expiresAt, setExpiresAt] = useState("");
  const [noExpiry, setNoExpiry] = useState(false);
  const { pending, run } = useAction();
  const config = dialog ? DIALOG[dialog.kind] : null;

  async function submit(event) {
    event.preventDefault();
    const { kind, item } = dialog;
    const body = kind === "expiry" ? { expiresAt: noExpiry ? null : new Date(`${expiresAt}T23:59:59`).toISOString(), reason } : { reason };
    const { ok } = await run(() => api(`/entitlements/${item._id}/${kind}`, { method: "POST", body }), config.success);
    if (ok) {
      setReason("");
      setExpiresAt("");
      setNoExpiry(false);
      onDone();
    }
  }

  return (
    <Modal open={Boolean(dialog)} onClose={onClose} title={config?.title ?? ""}>
      {dialog ? (
        <form onSubmit={submit} className="space-y-3">
          <p className="text-sm text-base-content/70">
            {dialog.item.agentId?.name ?? "Agent"} · current state <StatusBadge value={dialog.item.state} />
          </p>
          {dialog.kind === "expiry" ? (
            <div>
              <label className="field-label" htmlFor="expires">
                Access ends at the end of
              </label>
              <input id="expires" type="date" className="input w-full" disabled={noExpiry} required={!noExpiry} defaultValue={toDateInput(dialog.item.expiresAt)} onChange={(e) => setExpiresAt(e.target.value)} />
              <label className="label mt-2 cursor-pointer gap-2 text-sm">
                <input type="checkbox" className="checkbox checkbox-sm" checked={noExpiry} onChange={(e) => setNoExpiry(e.target.checked)} /> No expiry
              </label>
            </div>
          ) : null}
          <div>
            <label className="field-label" htmlFor="reason">
              Reason (saved in the history{dialog.kind === "lock" ? "; shown to the customer" : ""})
            </label>
            <textarea id="reason" className="textarea w-full" rows={2} maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} />
          </div>
          <div className="modal-action">
            <button type="button" className="btn btn-ghost" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className={`btn ${config.tone}`} disabled={pending || (dialog.kind === "expiry" && !noExpiry && !expiresAt && !dialog.item.expiresAt)}>
              {config.button}
            </button>
          </div>
        </form>
      ) : null}
    </Modal>
  );
}

function HistoryDialog({ item, onClose }) {
  const { data, error, loading, reload } = useApi(item ? `/entitlements/${item._id}/history` : null);
  return (
    <Modal open={Boolean(item)} onClose={onClose} title="Access history">
      <ErrorAlert error={error} onRetry={reload} />
      {loading ? <Skeleton rows={3} /> : null}
      {data && data.length === 0 ? <p className="text-sm text-base-content/60">No changes recorded.</p> : null}
      {data && data.length > 0 ? (
        <ul className="space-y-2 text-sm">
          {data.map((event) => (
            <li key={event._id} className="rounded-box bg-base-200 p-2">
              <div className="flex items-center justify-between">
                <span className="font-medium capitalize text-white">{event.action.replace("_", " ")}</span>
                <span className="text-xs text-base-content/50">{formatDate(event.createdAt, true)}</span>
              </div>
              <div className="text-xs text-base-content/60">
                by {event.actorEmail ?? "system"}
                {event.reason ? ` · ${event.reason}` : ""}
                {event.after?.expiresAt !== undefined && event.action === "set_expiry" ? ` · expires ${event.after.expiresAt ? formatDate(event.after.expiresAt) : "never"}` : ""}
              </div>
            </li>
          ))}
        </ul>
      ) : null}
    </Modal>
  );
}

/** Grant one customer access to one agent. */
export function GrantForm({ userId, agents, onDone }) {
  const [form, setForm] = useState({ agentId: "", mode: "days", durationDays: 30, expiresAt: "", note: "" });
  const { pending, run } = useAction();

  async function submit(event) {
    event.preventDefault();
    const body = { userId, agentId: form.agentId, note: form.note };
    if (form.mode === "days") body.durationDays = Number(form.durationDays);
    if (form.mode === "date") body.expiresAt = new Date(`${form.expiresAt}T23:59:59`).toISOString();
    const { ok } = await run(() => api("/entitlements", { method: "POST", body }), "Access granted");
    if (ok) {
      setForm({ ...form, agentId: "", note: "" });
      onDone();
    }
  }

  return (
    <form onSubmit={submit} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <div>
        <label className="field-label" htmlFor="grant-agent">
          Agent
        </label>
        <select id="grant-agent" className="select select-sm w-full" required value={form.agentId} onChange={(e) => setForm({ ...form, agentId: e.target.value })}>
          <option value="">Choose…</option>
          {agents.map((agent) => (
            <option key={agent._id} value={agent._id}>
              {agent.name} {agent.availability !== "available" ? `(${agent.availability.replace("_", " ")})` : ""}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label className="field-label" htmlFor="grant-mode">
          Length
        </label>
        <select id="grant-mode" className="select select-sm w-full" value={form.mode} onChange={(e) => setForm({ ...form, mode: e.target.value })}>
          <option value="days">Number of days</option>
          <option value="date">Until a date</option>
          <option value="none">No expiry</option>
        </select>
      </div>
      <div>
        {form.mode === "days" ? (
          <>
            <label className="field-label" htmlFor="grant-days">
              Days
            </label>
            <input id="grant-days" type="number" min={1} max={3650} className="input input-sm w-full" required value={form.durationDays} onChange={(e) => setForm({ ...form, durationDays: e.target.value })} />
          </>
        ) : null}
        {form.mode === "date" ? (
          <>
            <label className="field-label" htmlFor="grant-date">
              Expires on
            </label>
            <input id="grant-date" type="date" className="input input-sm w-full" required value={form.expiresAt} onChange={(e) => setForm({ ...form, expiresAt: e.target.value })} />
          </>
        ) : null}
      </div>
      <div>
        <label className="field-label" htmlFor="grant-note">
          Note
        </label>
        <input id="grant-note" className="input input-sm w-full" maxLength={500} value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} />
      </div>
      <div className="sm:col-span-2 lg:col-span-4">
        <button type="submit" className="btn btn-sm btn-primary" disabled={pending}>
          Grant access
        </button>
      </div>
    </form>
  );
}
