"use client";

import { useState } from "react";
import { api } from "@/lib/api";
import { ORDER_METHODS } from "@/lib/fields";
import { useAction } from "@/components/ui";

export function OrderForm({ userId, agents, onDone }) {
  const [form, setForm] = useState({ agentId: "", amount: "", currency: "BDT", method: "bkash", reference: "", status: "paid", periodDays: 30, grantAccess: true, note: "" });
  const { pending, run } = useAction();
  const set = (patch) => setForm((current) => ({ ...current, ...patch }));

  async function submit(event) {
    event.preventDefault();
    const body = {
      userId,
      agentId: form.agentId,
      amount: { amount: Math.round(Number(form.amount || 0) * 100), currency: form.currency.toUpperCase() },
      method: form.method,
      reference: form.reference,
      status: form.status,
      periodDays: form.periodDays ? Number(form.periodDays) : null,
      grantAccess: form.grantAccess,
      note: form.note,
    };
    const { ok, result } = await run(() => api("/orders", { method: "POST", body }), "Order recorded");
    if (ok) {
      set({ agentId: "", amount: "", reference: "", note: "" });
      onDone(result);
    }
  }

  return (
    <form onSubmit={submit} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <div>
        <label className="field-label" htmlFor="o-agent">
          Agent
        </label>
        <select id="o-agent" className="select select-sm w-full" required value={form.agentId} onChange={(e) => set({ agentId: e.target.value })}>
          <option value="">Choose…</option>
          {agents.map((agent) => (
            <option key={agent._id} value={agent._id}>
              {agent.name}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label className="field-label" htmlFor="o-amount">
          Amount
        </label>
        <div className="join w-full">
          <input id="o-amount" type="number" min="0" step="0.01" required className="input input-sm join-item w-full" value={form.amount} onChange={(e) => set({ amount: e.target.value })} />
          <input aria-label="Currency" className="input input-sm join-item w-20 uppercase" maxLength={5} value={form.currency} onChange={(e) => set({ currency: e.target.value })} />
        </div>
      </div>
      <div>
        <label className="field-label" htmlFor="o-method">
          Method
        </label>
        <select id="o-method" className="select select-sm w-full" value={form.method} onChange={(e) => set({ method: e.target.value })}>
          {ORDER_METHODS.map((method) => (
            <option key={method} value={method}>
              {method}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label className="field-label" htmlFor="o-ref">
          Transaction / reference
        </label>
        <input id="o-ref" className="input input-sm w-full" maxLength={200} value={form.reference} onChange={(e) => set({ reference: e.target.value })} />
      </div>
      <div>
        <label className="field-label" htmlFor="o-status">
          Status
        </label>
        <select id="o-status" className="select select-sm w-full" value={form.status} onChange={(e) => set({ status: e.target.value })}>
          {["paid", "pending", "refunded", "cancelled"].map((status) => (
            <option key={status} value={status}>
              {status}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label className="field-label" htmlFor="o-days">
          Paid period (days, empty = no expiry)
        </label>
        <input id="o-days" type="number" min={1} max={3650} className="input input-sm w-full" value={form.periodDays} onChange={(e) => set({ periodDays: e.target.value })} />
      </div>
      <div className="sm:col-span-2">
        <label className="field-label" htmlFor="o-note">
          Note
        </label>
        <input id="o-note" className="input input-sm w-full" maxLength={1000} value={form.note} onChange={(e) => set({ note: e.target.value })} />
      </div>
      <label className="label cursor-pointer gap-2 text-sm sm:col-span-2 lg:col-span-4">
        <input type="checkbox" className="checkbox checkbox-sm checkbox-primary" checked={form.grantAccess} onChange={(e) => set({ grantAccess: e.target.checked })} /> Grant access now (only if status is paid)
      </label>
      <div className="sm:col-span-2 lg:col-span-4">
        <button type="submit" className="btn btn-sm btn-primary" disabled={pending}>
          Record order
        </button>
      </div>
    </form>
  );
}
