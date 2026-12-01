"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { use, useEffect, useState } from "react";
import { ArrowLeft, FlaskConical, Lock, Trash2 } from "lucide-react";
import { api, useApi } from "@/lib/api";
import { AGENT_FIELDS } from "@/lib/fields";
import { formatDate } from "@/lib/format";
import { useCan } from "@/components/AdminShell";
import { EntitlementTable } from "@/components/Access";
import { FormFields, pickFields } from "@/components/FormFields";
import { ErrorAlert, PageHeader, Skeleton, StatusBadge, useAction } from "@/components/ui";

const NEW_AGENT = {
  status: "draft",
  availability: "coming_soon",
  billing: "month",
  runMode: "sync",
  price: { amount: 0, currency: "USD" },
  n8n: { webhookPath: "", method: "POST", timeoutMs: 30000 },
  inputSchema: { type: "object", properties: { question: { type: "string", title: "Your question", minLength: 1, maxLength: 2000 } }, required: ["question"], additionalProperties: false },
};

export default function AgentEditor({ params }) {
  const { id } = use(params);
  const isNew = id === "new";
  const router = useRouter();
  const can = useCan();
  const { data: agent, error, loading, reload } = useApi(isNew ? null : `/agents/${id}`);
  const [value, setValue] = useState(isNew ? NEW_AGENT : null);
  const [errors, setErrors] = useState({});
  const { pending, run } = useAction();
  const writable = can("agents:write");

  useEffect(() => {
    if (agent) setValue(agent);
  }, [agent]);

  if (error) return <ErrorAlert error={error} onRetry={reload} />;
  if (!value || (loading && !isNew)) return <Skeleton rows={8} />;

  async function save(event) {
    event.preventDefault();
    setErrors({});
    let body;
    try {
      body = pickFields(AGENT_FIELDS, value);
    } catch (err) {
      setErrors({ inputSchema: err.message });
      return;
    }
    const { ok, result, error: err } = await run(() => api(isNew ? "/agents" : `/agents/${id}`, { method: isNew ? "POST" : "PATCH", body }), "Agent saved");
    if (ok && isNew) router.replace(`/agents/${result.data._id}`);
    else if (ok) reload();
    else setErrors(err.fields ?? {});
  }

  async function lockAll() {
    const reason = window.prompt("Lock every customer's access to this agent? Give a reason (shown to customers):", "Agent paused for maintenance");
    if (reason === null) return;
    const { ok, result } = await run(() => api(`/agents/${id}/lock-all`, { method: "POST", body: { reason } }));
    if (ok) {
      window.alert(`${result.data.locked} customer access(es) locked.`);
      reload();
    }
  }

  async function retire() {
    if (!window.confirm("Retire this agent? It is removed from the site and every customer's access is locked.")) return;
    const { ok } = await run(() => api(`/agents/${id}`, { method: "DELETE" }), "Agent retired");
    if (ok) router.replace("/agents");
  }

  return (
    <>
      <Link href="/agents" className="mb-3 inline-flex items-center gap-1 text-sm text-base-content/60 hover:text-white">
        <ArrowLeft size={14} aria-hidden /> All agents
      </Link>
      <PageHeader
        title={isNew ? "Register an agent" : value.name}
        description={isNew ? "Paste the n8n webhook, describe the inputs, save as draft and run a test before publishing." : `Slug: ${value.slug}`}
        actions={
          !isNew ? (
            <>
              <StatusBadge value={value.status} />
              <StatusBadge value={value.availability} />
              {can("access:write") ? (
                <button type="button" className="btn btn-sm btn-error btn-soft" onClick={lockAll} disabled={pending}>
                  <Lock size={14} aria-hidden /> Lock all customers
                </button>
              ) : null}
              {writable ? (
                <button type="button" className="btn btn-sm btn-ghost text-error" onClick={retire} disabled={pending}>
                  <Trash2 size={14} aria-hidden /> Retire
                </button>
              ) : null}
            </>
          ) : null
        }
      />

      <form onSubmit={save} className="card border border-base-content/10 bg-base-100 p-4">
        {!writable ? <div className="alert alert-info alert-soft mb-3 text-sm">Only admins can change agents. n8n connection details are hidden for your role.</div> : null}
        <fieldset disabled={!writable || pending}>
          <FormFields fields={writable ? AGENT_FIELDS : AGENT_FIELDS.filter((field) => !field.key?.startsWith("n8n") && field.label !== "n8n connection (never shown to customers)")} value={value} onChange={setValue} errors={errors} />
        </fieldset>
        {writable ? (
          <div className="mt-4 flex gap-2">
            <button type="submit" className="btn btn-primary" disabled={pending}>
              {isNew ? "Save as draft" : "Save changes"}
            </button>
          </div>
        ) : null}
      </form>

      {!isNew && writable ? <TestRun agentId={id} /> : null}
      {!isNew && can("customers:read") ? <AgentAccess agentId={id} /> : null}
      {!isNew && can("customers:read") ? <AgentRuns agentId={id} /> : null}
    </>
  );
}

function TestRun({ agentId }) {
  const [input, setInput] = useState('{\n  "question": "Hello"\n}');
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);
  const { pending, run } = useAction();

  async function test(event) {
    event.preventDefault();
    setError(null);
    setResult(null);
    let parsed;
    try {
      parsed = JSON.parse(input || "{}");
    } catch {
      setError(new Error("Test input is not valid JSON."));
      return;
    }
    const { ok, result: json, error: err } = await run(() => api(`/agents/${agentId}/test`, { method: "POST", body: { input: parsed } }));
    if (ok) setResult(json.data);
    else setError(err);
  }

  return (
    <section className="card mt-6 border border-base-content/10 bg-base-100 p-4">
      <h2 className="mb-1 flex items-center gap-2 text-sm font-semibold text-white">
        <FlaskConical size={15} aria-hidden /> Test run
      </h2>
      <p className="mb-3 text-xs text-base-content/50">Calls the real n8n workflow through the server (signed request). Save the agent first if you changed the webhook or input schema.</p>
      <form onSubmit={test} className="grid gap-3 lg:grid-cols-2">
        <div>
          <label className="field-label" htmlFor="test-input">
            Input (JSON)
          </label>
          <textarea id="test-input" className="textarea w-full font-mono text-xs" rows={8} value={input} onChange={(e) => setInput(e.target.value)} spellCheck={false} />
          <button type="submit" className="btn btn-sm btn-primary mt-2" disabled={pending}>
            {pending ? "Running…" : "Run test"}
          </button>
        </div>
        <div>
          <p className="field-label">Result</p>
          {error ? <ErrorAlert error={error} /> : null}
          {result ? <pre className="max-h-64 overflow-auto rounded-box bg-base-200 p-3 text-xs">{JSON.stringify(result, null, 2)}</pre> : null}
          {!error && !result ? <p className="text-xs text-base-content/50">No test run yet.</p> : null}
        </div>
      </form>
    </section>
  );
}

function AgentAccess({ agentId }) {
  const { data, error, loading, reload } = useApi(`/entitlements?agentId=${agentId}`);
  return (
    <section className="mt-6">
      <h2 className="mb-2 text-sm font-semibold text-white">Customers with access</h2>
      <ErrorAlert error={error} onRetry={reload} />
      {loading && !data ? <Skeleton rows={2} /> : null}
      {data ? <EntitlementTable items={data} onChanged={reload} show="customer" /> : null}
      <p className="mt-2 text-xs text-base-content/50">To grant this agent to someone, open the customer under Customers & access, or record an order.</p>
    </section>
  );
}

function AgentRuns({ agentId }) {
  const { data, error, reload } = useApi(`/agents/${agentId}/runs`);
  if (error) return <ErrorAlert error={error} onRetry={reload} />;
  if (!data || data.length === 0) return null;
  return (
    <section className="mt-6">
      <h2 className="mb-2 text-sm font-semibold text-white">Recent runs</h2>
      <div className="overflow-x-auto rounded-box border border-base-content/10 bg-base-100">
        <table className="admin-table table table-sm">
          <thead>
            <tr>
              <th>When</th>
              <th>Source</th>
              <th>Result</th>
              <th>Duration</th>
              <th>Error</th>
            </tr>
          </thead>
          <tbody>
            {data.map((runItem) => (
              <tr key={runItem._id}>
                <td className="whitespace-nowrap text-xs">{formatDate(runItem.createdAt, true)}</td>
                <td className="text-xs">{runItem.source}</td>
                <td>
                  <StatusBadge value={runItem.status} />
                </td>
                <td className="text-xs">{runItem.durationMs != null ? `${runItem.durationMs} ms` : "—"}</td>
                <td className="max-w-xs truncate text-xs text-error">{runItem.error ?? ""}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
