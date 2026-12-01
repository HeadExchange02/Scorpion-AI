"use client";

import { use, useState } from "react";
import { notFound } from "next/navigation";
import { ArrowDown, ArrowUp, Copy, ExternalLink, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { api, useApi } from "@/lib/api";
import { COLLECTIONS } from "@/lib/fields";
import { en, formatDate } from "@/lib/format";
import { useCan } from "@/components/AdminShell";
import { FormFields, pickFields } from "@/components/FormFields";
import { Empty, ErrorAlert, Modal, PageHeader, Pagination, Skeleton, StatusBadge, useAction } from "@/components/ui";

const SITE = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";

export default function CollectionPage({ params }) {
  const { collection } = use(params);
  const config = COLLECTIONS[collection];
  if (!config) notFound();
  return <CollectionManager key={collection} collection={collection} config={config} />;
}

function CollectionManager({ collection, config }) {
  const can = useCan();
  const [filters, setFilters] = useState({ q: "", status: "", page: 1 });
  const [query, setQuery] = useState("");
  const [editing, setEditing] = useState(null); // doc or {} for new
  const search = new URLSearchParams({ page: String(filters.page), limit: "50", ...(filters.q ? { q: filters.q } : {}), ...(filters.status ? { status: filters.status } : {}) });
  const { data, error, loading, reload } = useApi(`/collections/${collection}?${search}`, { select: (json) => json });
  const { pending, run } = useAction();
  const base = `/collections/${collection}`;

  const act = async (fn, message) => {
    const { ok } = await run(fn, message);
    if (ok) reload();
  };

  return (
    <>
      <PageHeader
        title={config.label}
        description={config.publicPath ? `Shown on the website under ${config.publicPath}. Only published items are public.` : "Shown on the website where this content is used. Only published items are public."}
        actions={
          can("content:write") ? (
            <button type="button" className="btn btn-sm btn-primary" onClick={() => setEditing({ status: "draft" })}>
              <Plus size={14} aria-hidden /> New {config.singular}
            </button>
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
          <input type="search" placeholder="Search title or slug" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Search" />
        </label>
        <select className="select select-sm w-40" value={filters.status} onChange={(e) => setFilters({ ...filters, status: e.target.value, page: 1 })} aria-label="Filter by status">
          <option value="">All</option>
          <option value="published">Published</option>
          <option value="draft">Drafts</option>
        </select>
        <button type="submit" className="btn btn-sm">
          Search
        </button>
      </form>

      <ErrorAlert error={error} onRetry={reload} />
      {loading && !data ? <Skeleton /> : null}
      {data && data.items.length === 0 ? <Empty title={`No ${config.label.toLowerCase()} yet`} body="Create one and publish it when it is ready." /> : null}
      {data && data.items.length > 0 ? (
        <div className="overflow-x-auto rounded-box border border-base-content/10 bg-base-100">
          <table className="admin-table table table-sm">
            <thead>
              <tr>
                <th>Order</th>
                <th>Title</th>
                <th>Status</th>
                <th>Updated</th>
                <th className="text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {data.items.map((item, index) => (
                <tr key={item._id}>
                  <td>
                    {can("content:write") ? (
                      <div className="join">
                        <button type="button" className="btn btn-xs join-item" disabled={pending || index === 0} onClick={() => act(() => api(`${base}/${item._id}/move`, { method: "POST", body: { direction: "up" } }))} aria-label="Move up">
                          <ArrowUp size={12} aria-hidden />
                        </button>
                        <button type="button" className="btn btn-xs join-item" disabled={pending || index === data.items.length - 1} onClick={() => act(() => api(`${base}/${item._id}/move`, { method: "POST", body: { direction: "down" } }))} aria-label="Move down">
                          <ArrowDown size={12} aria-hidden />
                        </button>
                      </div>
                    ) : (
                      index + 1
                    )}
                  </td>
                  <td>
                    <div className="font-medium text-white">{en(item[config.titleKey]) || "(untitled)"}</div>
                    {item.slug ? <div className="font-mono text-xs text-base-content/50">{item.slug}</div> : null}
                  </td>
                  <td>
                    <StatusBadge value={item.status} />
                  </td>
                  <td className="whitespace-nowrap text-xs">
                    {formatDate(item.updatedAt, true)}
                    {item.updatedBy ? <div className="text-base-content/50">{item.updatedBy}</div> : null}
                  </td>
                  <td>
                    <div className="flex justify-end gap-1">
                      {config.publicPath && item.slug && item.status === "published" ? (
                        <a className="btn btn-xs btn-ghost" href={`${SITE}${config.publicPath}/${item.slug}`} target="_blank" rel="noopener noreferrer" aria-label="Open on site">
                          <ExternalLink size={12} aria-hidden />
                        </a>
                      ) : null}
                      <button type="button" className="btn btn-xs" onClick={() => setEditing(item)}>
                        <Pencil size={12} aria-hidden /> Edit
                      </button>
                      {can("content:write") ? (
                        <button type="button" className="btn btn-xs btn-ghost" disabled={pending} onClick={() => act(() => api(`${base}/${item._id}/duplicate`, { method: "POST" }), "Duplicated as a draft")} aria-label="Duplicate">
                          <Copy size={12} aria-hidden />
                        </button>
                      ) : null}
                      {can("content:publish") ? (
                        <button
                          type="button"
                          className="btn btn-xs btn-ghost text-error"
                          disabled={pending}
                          onClick={() => window.confirm("Archive this item? It disappears from the site.") && act(() => api(`${base}/${item._id}`, { method: "DELETE" }), "Archived")}
                          aria-label="Archive"
                        >
                          <Trash2 size={12} aria-hidden />
                        </button>
                      ) : null}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
      {data ? <Pagination page={data.page} limit={data.limit} total={data.total} onPage={(page) => setFilters({ ...filters, page })} /> : null}

      <Editor
        key={editing?._id ?? (editing ? "new" : "none")}
        doc={editing}
        config={config}
        onClose={() => setEditing(null)}
        onSaved={() => {
          setEditing(null);
          reload();
        }}
        base={base}
      />
    </>
  );
}

function Editor({ doc, config, onClose, onSaved, base }) {
  const can = useCan();
  const [value, setValue] = useState(doc ?? {});
  const [errors, setErrors] = useState({});
  const { pending, run } = useAction();
  const isNew = !doc?._id;
  const canPublish = can("content:publish");
  const readOnly = !can("content:write");

  async function save(event) {
    event.preventDefault();
    setErrors({});
    let body;
    try {
      body = pickFields(config.fields, value);
    } catch (error) {
      setErrors({ form: error.message });
      return;
    }
    const { ok, error } = await run(() => api(isNew ? base : `${base}/${doc._id}`, { method: isNew ? "POST" : "PATCH", body }), "Saved");
    if (ok) onSaved();
    else setErrors(error.fields ?? {});
  }

  return (
    <Modal open={Boolean(doc)} onClose={onClose} title={isNew ? `New ${config.singular}` : `Edit ${config.singular}`} wide>
      <form onSubmit={save}>
        {errors.form ? <div className="alert alert-error alert-soft mb-3 text-sm">{errors.form}</div> : null}
        {!canPublish && !readOnly ? <div className="alert alert-info alert-soft mb-3 text-sm">Your role can save drafts. A manager or admin publishes them.</div> : null}
        <fieldset disabled={readOnly || pending}>
          <FormFields fields={config.fields} value={value} onChange={setValue} errors={errors} />
        </fieldset>
        <div className="modal-action">
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Cancel
          </button>
          {!readOnly ? (
            <button type="submit" className="btn btn-primary" disabled={pending}>
              Save
            </button>
          ) : null}
        </div>
      </form>
    </Modal>
  );
}
