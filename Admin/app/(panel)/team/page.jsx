"use client";

import { useState } from "react";
import { api, useApi } from "@/lib/api";
import { formatDate } from "@/lib/format";
import { ROLES } from "@/lib/fields";
import { useMe } from "@/components/AdminShell";
import { Empty, ErrorAlert, Modal, PageHeader, Skeleton, StatusBadge, useAction, useToast } from "@/components/ui";

const RANK = { SUPER_ADMIN: 4, ADMIN: 3, MANAGER: 2, STAFF: 1 };
const label = (role) => role.replace("_", " ").toLowerCase().replace(/^\w/, (c) => c.toUpperCase());

export default function TeamPage() {
  const me = useMe();
  const toast = useToast();
  const { data, error, loading, reload } = useApi("/team");
  const [invite, setInvite] = useState({ email: "", name: "", role: "STAFF" });
  const [created, setCreated] = useState(null);
  const { pending, run } = useAction();
  const myRank = RANK[me?.role] ?? 0;
  const assignable = ROLES.filter((role) => RANK[role] < myRank && role !== "SUPER_ADMIN");

  async function sendInvite(event) {
    event.preventDefault();
    const { ok, result } = await run(() => api("/team", { method: "POST", body: invite }), "Staff account created");
    if (ok) {
      setCreated(result.data);
      setInvite({ email: "", name: "", role: "STAFF" });
      reload();
    }
  }

  async function act(path, body, message, confirmText) {
    if (confirmText && !window.confirm(confirmText)) return;
    const { ok } = await run(() => api(path, { method: body === undefined ? "POST" : "PATCH", body }), message);
    if (ok) reload();
  }

  return (
    <>
      <PageHeader title="Team" description="Staff accounts for this admin app. Every account must change its temporary password and set up two-factor authentication before it can do anything." />

      <form onSubmit={sendInvite} className="card mb-6 grid gap-3 border border-base-content/10 bg-base-100 p-4 sm:grid-cols-[2fr_2fr_1fr_auto] sm:items-end">
        <div>
          <label className="field-label" htmlFor="t-email">
            Email
          </label>
          <input id="t-email" type="email" required className="input input-sm w-full" value={invite.email} onChange={(e) => setInvite({ ...invite, email: e.target.value })} />
        </div>
        <div>
          <label className="field-label" htmlFor="t-name">
            Name
          </label>
          <input id="t-name" required minLength={2} maxLength={120} className="input input-sm w-full" value={invite.name} onChange={(e) => setInvite({ ...invite, name: e.target.value })} />
        </div>
        <div>
          <label className="field-label" htmlFor="t-role">
            Role
          </label>
          <select id="t-role" className="select select-sm w-full" value={invite.role} onChange={(e) => setInvite({ ...invite, role: e.target.value })}>
            {assignable.map((role) => (
              <option key={role} value={role}>
                {label(role)}
              </option>
            ))}
          </select>
        </div>
        <button type="submit" className="btn btn-sm btn-primary" disabled={pending || assignable.length === 0}>
          Invite
        </button>
      </form>

      <ErrorAlert error={error} onRetry={reload} />
      {loading && !data ? <Skeleton /> : null}
      {data && data.length === 0 ? <Empty title="No staff" /> : null}
      {data && data.length > 0 ? (
        <div className="overflow-x-auto rounded-box border border-base-content/10 bg-base-100">
          <table className="admin-table table table-sm">
            <thead>
              <tr>
                <th>Person</th>
                <th>Role</th>
                <th>Status</th>
                <th>2FA</th>
                <th>Added</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {data.map((person) => {
                const self = person.id === me?.id;
                const manageable = !self && RANK[person.role] < myRank;
                return (
                  <tr key={person.id}>
                    <td>
                      <div className="font-medium text-white">
                        {person.name} {self ? <span className="text-xs text-base-content/50">(you)</span> : null}
                      </div>
                      <div className="text-xs text-base-content/50">{person.email}</div>
                    </td>
                    <td>
                      {manageable ? (
                        <select
                          aria-label={`Role for ${person.email}`}
                          className="select select-xs"
                          value={person.role}
                          disabled={pending}
                          onChange={(e) => act(`/team/${person.id}`, { role: e.target.value }, "Role changed. Their sessions were signed out.")}
                        >
                          {ROLES.filter((role) => RANK[role] < myRank || role === person.role).map((role) => (
                            <option key={role} value={role}>
                              {label(role)}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <span className="text-xs">{label(person.role)}</span>
                      )}
                    </td>
                    <td>
                      <StatusBadge value={person.status} />
                      {person.mustChangePassword ? <div className="mt-1 text-[11px] text-warning">Temporary password</div> : null}
                    </td>
                    <td>{person.twoFactorEnabled ? <StatusBadge value="active" label="On" /> : <StatusBadge value="pending" label="Not set up" />}</td>
                    <td className="text-xs">{formatDate(person.createdAt)}</td>
                    <td className="space-x-1 whitespace-nowrap text-right">
                      {manageable ? (
                        person.status === "active" ? (
                          <button type="button" className="btn btn-xs btn-error btn-soft" disabled={pending} onClick={() => act(`/team/${person.id}`, { status: "disabled" }, "Account disabled", `Disable ${person.email}? They are signed out at once.`)}>
                            Disable
                          </button>
                        ) : (
                          <button type="button" className="btn btn-xs btn-success btn-soft" disabled={pending} onClick={() => act(`/team/${person.id}`, { status: "active" }, "Account enabled")}>
                            Enable
                          </button>
                        )
                      ) : null}
                      {self || manageable ? (
                        <button type="button" className="btn btn-xs" disabled={pending} onClick={() => act(`/team/${person.id}/revoke-sessions`, undefined, "Sessions signed out", self ? "Sign out all your sessions, including this one?" : `Sign ${person.email} out everywhere?`)}>
                          Sign out everywhere
                        </button>
                      ) : null}
                      {me?.role === "SUPER_ADMIN" && !self ? (
                        <button type="button" className="btn btn-xs btn-warning btn-soft" disabled={pending} onClick={() => act(`/team/${person.id}/reset-2fa`, undefined, "2FA reset. They must set it up again at next sign-in.", `Reset two-factor for ${person.email}? Use this only after checking who is asking.`)}>
                          Reset 2FA
                        </button>
                      ) : null}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : null}

      <Modal
        open={Boolean(created)}
        title="Temporary password"
        onClose={() => setCreated(null)}
        footer={
          <button type="button" className="btn btn-sm btn-primary" onClick={() => setCreated(null)}>
            I have shared it
          </button>
        }
      >
        {created ? (
          <div className="space-y-3 text-sm">
            <p>
              Account for <strong className="text-white">{created.email}</strong> ({label(created.role)}). This password is shown only once.
            </p>
            <div className="flex items-center gap-2">
              <code className="flex-1 rounded bg-base-200 px-3 py-2 font-mono text-white">{created.temporaryPassword}</code>
              <button
                type="button"
                className="btn btn-sm"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(created.temporaryPassword);
                    toast("Copied");
                  } catch {
                    toast("Copy failed. Select it manually.", "error");
                  }
                }}
              >
                Copy
              </button>
            </div>
            <p className="text-xs text-base-content/60">Share it through a private channel. At first sign-in they must choose a new password and set up an authenticator app.</p>
          </div>
        ) : null}
      </Modal>
    </>
  );
}
