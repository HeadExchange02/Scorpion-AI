"use client";

import { useEffect, useRef, useState } from "react";
import { Loader2, Play, RotateCcw } from "lucide-react";
import { Notice } from "@/components/portal/Notice";
import { getJson, postJson } from "@/lib/client-api";

/**
 * Builds the run form from the agent's JSON Schema (`inputSchema`).
 * Supported: string (text, long text, email, url, date, choice), number,
 * integer, boolean, and lists of strings. Anything else is entered as JSON.
 * The API validates the input again against the same schema.
 */

function widgetFor(prop) {
  if (prop.enum && (prop.type === "string" || !prop.type)) return "select";
  if (prop.type === "boolean") return "checkbox";
  if (prop.type === "number" || prop.type === "integer") return "number";
  if (prop.type === "array" && prop.items?.type === "string" && Array.isArray(prop.items.enum)) return "multi";
  if (prop.type === "array" && prop.items?.type === "string") return "lines";
  if (prop.type === "string") {
    if (prop.format === "email") return "email";
    if (prop.format === "uri" || prop.format === "url") return "url";
    if (prop.format === "date") return "date";
    if (prop["x-widget"] === "textarea" || prop.format === "textarea" || (prop.maxLength ?? 0) > 200) return "textarea";
    return "text";
  }
  return "json";
}

function initialValue(prop) {
  const widget = widgetFor(prop);
  if (prop.default !== undefined) {
    if (widget === "lines") return (prop.default ?? []).join("\n");
    if (widget === "json") return JSON.stringify(prop.default, null, 2);
    return prop.default;
  }
  if (widget === "checkbox") return false;
  if (widget === "multi") return [];
  return "";
}

function labelOf(key, prop) {
  return prop.title || key.replace(/[_-]+/g, " ").replace(/([a-z])([A-Z])/g, "$1 $2").replace(/^./, (c) => c.toUpperCase());
}

/** Converts form state to the JSON input the API expects. Returns { input, errors }. */
function toInput(properties, required, values) {
  const input = {};
  const errors = {};
  for (const [key, prop] of Object.entries(properties)) {
    const widget = widgetFor(prop);
    const raw = values[key];
    const isRequired = required.includes(key);
    if (widget === "checkbox") {
      input[key] = Boolean(raw);
      continue;
    }
    if (widget === "multi") {
      if (raw.length) input[key] = raw;
      else if (isRequired) errors[key] = "Choose at least one option.";
      continue;
    }
    const text = typeof raw === "string" ? raw.trim() : raw;
    if (text === "" || text === undefined || text === null) {
      if (isRequired) errors[key] = "This field is required.";
      continue;
    }
    if (widget === "number") {
      const number = Number(text);
      if (!Number.isFinite(number) || (prop.type === "integer" && !Number.isInteger(number))) errors[key] = prop.type === "integer" ? "Enter a whole number." : "Enter a number.";
      else input[key] = number;
    } else if (widget === "lines") {
      input[key] = String(text)
        .split("\n")
        .map((line) => line.trim())
        .filter(Boolean);
    } else if (widget === "json") {
      try {
        input[key] = JSON.parse(text);
      } catch {
        errors[key] = "Enter valid JSON.";
      }
    } else {
      input[key] = text;
    }
  }
  return { input, errors };
}

export function Output({ output }) {
  if (output === null || output === undefined) return <p className="text-[0.9rem] text-[#9aa8bd]">The agent finished without returning any text.</p>;
  const main =
    typeof output === "string"
      ? output
      : ["reply", "text", "output", "message", "result", "answer", "content"].map((key) => output?.[key]).find((value) => typeof value === "string");
  return (
    <div className="space-y-3">
      {main ? <div className="whitespace-pre-wrap break-words text-[0.93rem] leading-relaxed text-[#e2e8f0]">{main}</div> : null}
      {typeof output !== "string" ? (
        <details open={!main} className="rounded-xl border border-white/[0.07] bg-black/20 p-3">
          <summary className="cursor-pointer text-[0.78rem] font-semibold text-[#9aa8bd]">Full result (JSON)</summary>
          <pre className="mt-2 max-h-96 overflow-auto whitespace-pre-wrap break-words text-[0.78rem] text-[#cbd5e1]">{JSON.stringify(output, null, 2)}</pre>
        </details>
      ) : null}
    </div>
  );
}

const POLL_MS = 3000;
const POLL_LIMIT = 100; // about 5 minutes

export function RunForm({ slug, schema }) {
  const properties = schema?.properties ?? {};
  const required = Array.isArray(schema?.required) ? schema.required : [];
  const [values, setValues] = useState(() => Object.fromEntries(Object.entries(properties).map(([key, prop]) => [key, initialValue(prop)])));
  const [errors, setErrors] = useState({});
  const [phase, setPhase] = useState("idle"); // idle | running | waiting | done | error
  const [message, setMessage] = useState("");
  const [output, setOutput] = useState(null);
  const poll = useRef(null);

  useEffect(() => () => clearTimeout(poll.current), []);
  const set = (key, value) => setValues((current) => ({ ...current, [key]: value }));

  function waitFor(runId, attempt = 0) {
    poll.current = setTimeout(async () => {
      const res = await getJson(`/api/me/runs/${runId}`);
      const run = res.data;
      if (run?.status === "succeeded") {
        setOutput(run.output);
        setPhase("done");
      } else if (run?.status === "failed") {
        setPhase("error");
        setMessage("The agent could not finish this request. Please try again.");
      } else if (attempt >= POLL_LIMIT) {
        setPhase("error");
        setMessage("This is taking longer than usual. The result will appear in your run history when it is ready.");
      } else {
        waitFor(runId, attempt + 1);
      }
    }, POLL_MS);
  }

  async function onSubmit(event) {
    event.preventDefault();
    const { input, errors: fieldErrors } = toInput(properties, required, values);
    setErrors(fieldErrors);
    if (Object.keys(fieldErrors).length) return;
    setPhase("running");
    setMessage("");
    setOutput(null);
    const res = await postJson(`/api/agents/${encodeURIComponent(slug)}/run`, { input });
    if (res.status === 202 && res.data?.runId) {
      setPhase("waiting");
      waitFor(res.data.runId);
      return;
    }
    if (!res.ok) {
      setPhase("error");
      setMessage(res.status === 429 ? "You are running this agent too often. Please wait a minute." : res.message);
      if (res.fields) setErrors(res.fields);
      return;
    }
    setOutput(res.data?.output ?? null);
    setPhase("done");
  }

  const busy = phase === "running" || phase === "waiting";
  const entries = Object.entries(properties);

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <form onSubmit={onSubmit} noValidate className="card space-y-4 p-5 sm:p-6">
        <h2 className="text-lg font-semibold text-white">Inputs</h2>
        {entries.length === 0 ? <p className="text-[0.88rem] text-[#9aa8bd]">This agent needs no inputs. Press Run.</p> : null}
        {entries.map(([key, prop]) => {
          const widget = widgetFor(prop);
          const id = `in-${key}`;
          const label = labelOf(key, prop);
          const isRequired = required.includes(key);
          const describedBy = errors[key] ? `${id}-error` : prop.description ? `${id}-help` : undefined;
          const common = { id, name: key, disabled: busy, "aria-invalid": Boolean(errors[key]), "aria-describedby": describedBy };
          return (
            <div key={key}>
              {widget === "checkbox" ? (
                <label className="flex items-center gap-2.5 text-[0.88rem] text-[#cbd5e1]">
                  <input type="checkbox" {...common} checked={Boolean(values[key])} onChange={(e) => set(key, e.target.checked)} className="h-4 w-4 accent-[#7c5cff]" />
                  {label}
                </label>
              ) : (
                <label htmlFor={id} className="label">
                  {label}
                  {isRequired ? <span className="text-[#fca5a5]"> *</span> : null}
                </label>
              )}
              {widget === "select" ? (
                <select {...common} className="field" value={values[key]} onChange={(e) => set(key, e.target.value)}>
                  <option value="">Choose…</option>
                  {prop.enum.map((option) => (
                    <option key={String(option)} value={option}>
                      {String(option)}
                    </option>
                  ))}
                </select>
              ) : null}
              {widget === "multi" ? (
                <div role="group" aria-labelledby={id} className="flex flex-wrap gap-3">
                  {prop.items.enum.map((option) => (
                    <label key={option} className="flex items-center gap-2 text-[0.86rem] text-[#cbd5e1]">
                      <input type="checkbox" disabled={busy} checked={values[key].includes(option)} onChange={(e) => set(key, e.target.checked ? [...values[key], option] : values[key].filter((item) => item !== option))} className="h-4 w-4 accent-[#7c5cff]" />
                      {option}
                    </label>
                  ))}
                </div>
              ) : null}
              {widget === "textarea" || widget === "lines" || widget === "json" ? (
                <textarea {...common} rows={widget === "json" ? 6 : 5} maxLength={prop.maxLength} className="field font-[inherit]" placeholder={widget === "lines" ? "One item per line" : prop.examples?.[0] ?? ""} value={values[key]} onChange={(e) => set(key, e.target.value)} />
              ) : null}
              {["text", "email", "url", "date", "number"].includes(widget) ? (
                <input
                  {...common}
                  type={widget}
                  className="field"
                  value={values[key]}
                  maxLength={prop.maxLength}
                  min={prop.minimum}
                  max={prop.maximum}
                  step={prop.type === "integer" ? 1 : "any"}
                  placeholder={prop.examples?.[0] !== undefined ? String(prop.examples[0]) : ""}
                  onChange={(e) => set(key, e.target.value)}
                />
              ) : null}
              {prop.description && !errors[key] ? (
                <p id={`${id}-help`} className="mt-1 text-[0.74rem] text-[#7d8ca3]">
                  {prop.description}
                </p>
              ) : null}
              {errors[key] ? (
                <p id={`${id}-error`} className="mt-1 text-[0.76rem] text-[#fca5a5]">
                  {errors[key]}
                </p>
              ) : null}
            </div>
          );
        })}
        <button type="submit" className="btn btn-primary w-full sm:w-auto" disabled={busy}>
          {busy ? <Loader2 size={16} className="animate-spin" aria-hidden /> : <Play size={16} aria-hidden />}
          {phase === "running" ? "Running…" : phase === "waiting" ? "Working on it…" : "Run agent"}
        </button>
      </form>

      <section aria-live="polite" className="card p-5 sm:p-6">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-lg font-semibold text-white">Result</h2>
          {phase === "done" || phase === "error" ? (
            <button type="button" className="btn btn-ghost px-3 py-1.5 text-[0.8rem]" onClick={() => { setPhase("idle"); setOutput(null); setMessage(""); }}>
              <RotateCcw size={14} aria-hidden /> Clear
            </button>
          ) : null}
        </div>
        <div className="mt-4">
          {phase === "idle" ? <p className="text-[0.9rem] text-[#7d8ca3]">Fill in the inputs and press Run. The result shows here.</p> : null}
          {phase === "running" ? (
            <p className="inline-flex items-center gap-2 text-[0.9rem] text-[#c2b4ff]">
              <Loader2 size={16} className="animate-spin" aria-hidden /> The agent is working…
            </p>
          ) : null}
          {phase === "waiting" ? (
            <p className="inline-flex items-center gap-2 text-[0.9rem] text-[#c2b4ff]">
              <Loader2 size={16} className="animate-spin" aria-hidden /> This agent takes a little longer. You can keep this page open or check your run history later.
            </p>
          ) : null}
          {phase === "error" ? <Notice tone="error">{message}</Notice> : null}
          {phase === "done" ? <Output output={output} /> : null}
        </div>
      </section>
    </div>
  );
}
