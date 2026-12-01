"use client";

import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { en, enList, setEn, setEnList, slugify, toDateInput } from "@/lib/format";
import { cx } from "@/components/ui";

/** Reads / writes a dotted path such as "n8n.webhookPath". */
export function getPath(object, path) {
  return path.split(".").reduce((value, key) => (value == null ? undefined : value[key]), object);
}
export function setPath(object, path, value) {
  const keys = path.split(".");
  const copy = { ...(object ?? {}) };
  let cursor = copy;
  keys.slice(0, -1).forEach((key) => {
    cursor[key] = { ...(cursor[key] ?? {}) };
    cursor = cursor[key];
  });
  cursor[keys.at(-1)] = value;
  return copy;
}

/**
 * Builds the request body from a document using only the configured fields,
 * so ids, timestamps and other server fields are never sent back.
 */
export function pickFields(fields, doc) {
  let body = {};
  for (const field of fields) {
    if (field.type === "heading") continue;
    let value = getPath(doc, field.key);
    if (field.type === "json" && typeof value === "string") {
      try {
        value = JSON.parse(value || "{}");
      } catch {
        throw new Error(`${field.label}: invalid JSON.`);
      }
    }
    if (field.type === "date") value = value ? new Date(value).toISOString() : null;
    if (value === undefined) continue;
    body = setPath(body, field.key, value);
  }
  return body;
}

export function FormFields({ fields, value, onChange, errors = {} }) {
  const update = (key, next) => onChange(setPath(value, key, next));
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {fields.map((field) =>
        field.type === "heading" ? (
          <h3 key={field.label} className="pt-2 text-sm font-semibold uppercase tracking-wide text-base-content/50 sm:col-span-2">
            {field.label}
          </h3>
        ) : (
          <div key={field.key} className={cx(field.full !== false && WIDE.has(field.type) ? "sm:col-span-2" : field.full ? "sm:col-span-2" : "")}>
            {field.type !== "bool" ? (
              <label className="field-label" htmlFor={`f-${field.key}`}>
                {field.label}
                {field.required ? <span className="text-error"> *</span> : null}
              </label>
            ) : null}
            <Input field={field} value={getPath(value, field.key)} onChange={(next) => update(field.key, next)} doc={value} />
            {field.help ? <p className="mt-1 text-xs text-base-content/50">{field.help}</p> : null}
            {fieldError(errors, field.key) ? <p className="mt-1 text-xs text-error">{fieldError(errors, field.key)}</p> : null}
          </div>
        ),
      )}
    </div>
  );
}

const WIDE = new Set(["larea", "textarea", "llist", "json", "items", "seo", "cta"]);

function fieldError(errors, key) {
  if (errors[key]) return errors[key];
  const nested = Object.entries(errors).find(([path]) => path.startsWith(`${key}.`));
  return nested ? nested[1] : null;
}

function Input({ field, value, onChange, doc }) {
  const id = `f-${field.key}`;
  switch (field.type) {
    case "textarea":
      return <textarea id={id} className="textarea w-full" rows={field.rows ?? 4} value={value ?? ""} onChange={(e) => onChange(e.target.value)} placeholder={field.placeholder} />;
    case "number":
      return <input id={id} type="number" className="input w-full" value={value ?? ""} min={field.min} max={field.max} onChange={(e) => onChange(e.target.value === "" ? undefined : Number(e.target.value))} />;
    case "slug":
      return (
        <div className="join w-full">
          <input id={id} className="input join-item w-full font-mono" value={value ?? ""} onChange={(e) => onChange(slugify(e.target.value))} placeholder="my-page-address" required={field.required} />
          {field.from ? (
            <button type="button" className="btn join-item" onClick={() => onChange(slugify(en(getPath(doc, field.from))))}>
              From title
            </button>
          ) : null}
        </div>
      );
    case "ltext":
      return <input id={id} className="input w-full" value={en(value)} onChange={(e) => onChange(setEn(value, e.target.value))} placeholder={field.placeholder} />;
    case "larea":
      return <textarea id={id} className="textarea w-full" rows={field.rows ?? 4} value={en(value)} onChange={(e) => onChange(setEn(value, e.target.value))} placeholder={field.placeholder} />;
    case "llist":
      return <ListArea id={id} value={enList(value)} onChange={(list) => onChange(setEnList(value, list))} />;
    case "list":
      return <ListArea id={id} value={Array.isArray(value) ? value : []} onChange={onChange} placeholder="One per line" />;
    case "money":
      return (
        <div className="join w-full">
          <input
            id={id}
            type="number"
            min="0"
            step="0.01"
            className="input join-item w-full"
            value={value?.amount != null ? value.amount / 100 : ""}
            onChange={(e) => onChange({ currency: value?.currency || "USD", amount: Math.round(Number(e.target.value || 0) * 100) })}
          />
          <input aria-label={`${field.label} currency`} className="input join-item w-24 uppercase" maxLength={3} value={value?.currency ?? "USD"} onChange={(e) => onChange({ amount: value?.amount ?? 0, currency: e.target.value.toUpperCase() })} />
        </div>
      );
    case "usdt":
      // Stored as USDT cents (integer), typed as a decimal: 5.00 -> 500.
      return (
        <div className="join w-full">
          <input id={id} type="number" min="0" step="0.01" className="input join-item w-full" value={value ? value / 100 : ""} onChange={(e) => onChange(Math.round(Number(e.target.value || 0) * 100))} />
          <span className="btn join-item no-animation pointer-events-none">USDT</span>
        </div>
      );
    case "select":
      return (
        <select id={id} className="select w-full" value={value ?? field.options[0]?.[0] ?? ""} onChange={(e) => onChange(e.target.value)}>
          {field.options.map(([optionValue, label]) => (
            <option key={optionValue} value={optionValue}>
              {label}
            </option>
          ))}
        </select>
      );
    case "bool":
      return (
        <label className="label mt-6 cursor-pointer gap-3">
          <input id={id} type="checkbox" className="toggle toggle-primary toggle-sm" checked={Boolean(value)} onChange={(e) => onChange(e.target.checked)} />
          <span className="text-sm">{field.label}</span>
        </label>
      );
    case "date":
      return <input id={id} type="date" className="input w-full" value={toDateInput(value)} onChange={(e) => onChange(e.target.value || null)} />;
    case "json":
      return <JsonArea id={id} value={value} onChange={onChange} rows={field.rows} />;
    case "cta":
      return (
        <div className="grid gap-2 sm:grid-cols-2">
          <input id={id} aria-label={`${field.label} label`} className="input w-full" placeholder="Button label" value={en(value?.label)} onChange={(e) => onChange({ href: value?.href ?? "", label: setEn(value?.label, e.target.value) })} />
          <input aria-label={`${field.label} link`} className="input w-full" placeholder="/contact or https://…" value={value?.href ?? ""} onChange={(e) => onChange({ label: value?.label ?? { en: "", bn: "" }, href: e.target.value })} />
        </div>
      );
    case "seo":
      return (
        <div className="grid gap-2">
          <input id={id} aria-label="SEO title" className="input w-full" placeholder="SEO title (leave empty to use the page title)" value={en(value?.title)} onChange={(e) => onChange({ description: value?.description ?? { en: "", bn: "" }, title: setEn(value?.title, e.target.value) })} />
          <textarea aria-label="SEO description" className="textarea w-full" rows={2} placeholder="SEO description (about 150 characters)" value={en(value?.description)} onChange={(e) => onChange({ title: value?.title ?? { en: "", bn: "" }, description: setEn(value?.description, e.target.value) })} />
        </div>
      );
    case "items":
      return <ItemsEditor value={Array.isArray(value) ? value : []} onChange={onChange} />;
    case "url":
      return <input id={id} type="url" className="input w-full" value={value ?? ""} onChange={(e) => onChange(e.target.value)} placeholder={field.placeholder ?? "https://…"} />;
    default:
      return <input id={id} className="input w-full" value={value ?? ""} onChange={(e) => onChange(e.target.value)} placeholder={field.placeholder} required={field.required} />;
  }
}

function ListArea({ id, value, onChange, placeholder = "One item per line" }) {
  const [text, setText] = useState(value.join("\n"));
  return (
    <textarea
      id={id}
      className="textarea w-full"
      rows={Math.max(3, Math.min(10, value.length + 1))}
      value={text}
      placeholder={placeholder}
      onChange={(e) => {
        setText(e.target.value);
        onChange(
          e.target.value
            .split("\n")
            .map((line) => line.trim())
            .filter(Boolean),
        );
      }}
    />
  );
}

function JsonArea({ id, value, onChange, rows = 10 }) {
  const [text, setText] = useState(typeof value === "string" ? value : JSON.stringify(value ?? {}, null, 2));
  const [error, setError] = useState("");
  return (
    <>
      <textarea
        id={id}
        className={cx("textarea w-full font-mono text-xs", error && "textarea-error")}
        rows={rows}
        value={text}
        spellCheck={false}
        onChange={(e) => {
          setText(e.target.value);
          try {
            onChange(JSON.parse(e.target.value || "{}"));
            setError("");
          } catch {
            onChange(e.target.value);
            setError("Not valid JSON yet.");
          }
        }}
      />
      {error ? <p className="mt-1 text-xs text-warning">{error}</p> : null}
    </>
  );
}

/** Cards / steps inside a homepage section: title + body, other keys kept. */
function ItemsEditor({ value, onChange }) {
  const set = (index, patch) => onChange(value.map((item, i) => (i === index ? { ...item, ...patch } : item)));
  return (
    <div className="space-y-2">
      {value.map((item, index) => (
        <div key={index} className="grid gap-2 rounded-box border border-base-content/10 p-3 sm:grid-cols-[1fr_2fr_auto]">
          <input aria-label={`Item ${index + 1} title`} className="input input-sm w-full" placeholder="Title" value={en(item.title)} onChange={(e) => set(index, { title: setEn(item.title, e.target.value) })} />
          <textarea aria-label={`Item ${index + 1} text`} className="textarea textarea-sm w-full" rows={2} placeholder="Text" value={en(item.body)} onChange={(e) => set(index, { body: setEn(item.body, e.target.value) })} />
          <button type="button" className="btn btn-sm btn-ghost text-error" onClick={() => onChange(value.filter((_, i) => i !== index))} aria-label={`Remove item ${index + 1}`}>
            <Trash2 size={14} aria-hidden />
          </button>
        </div>
      ))}
      <button type="button" className="btn btn-sm btn-ghost" onClick={() => onChange([...value, { title: { en: "", bn: "" }, body: { en: "", bn: "" } }])} disabled={value.length >= 30}>
        <Plus size={14} aria-hidden /> Add item
      </button>
    </div>
  );
}
