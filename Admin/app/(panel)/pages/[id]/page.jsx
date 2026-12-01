"use client";

import Link from "next/link";
import { use, useEffect, useState } from "react";
import { ArrowDown, ArrowLeft, ArrowUp, Copy, Eye, EyeOff, History, Pencil, Plus, Trash2 } from "lucide-react";
import { api, useApi } from "@/lib/api";
import { PAGE_FIELDS, SECTION_FIELDS, SECTION_TYPES } from "@/lib/fields";
import { en, formatDate } from "@/lib/format";
import { useCan } from "@/components/AdminShell";
import { FormFields, pickFields } from "@/components/FormFields";
import { Empty, ErrorAlert, Modal, PageHeader, Skeleton, StatusBadge, useAction } from "@/components/ui";

const TYPE_LABEL = Object.fromEntries(SECTION_TYPES);
const SITE = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";

export default function PageEditor({ params }) {
  const { id } = use(params);
  const can = useCan();
  const { data: page, error, loading, reload } = useApi(`/pages/${id}`);
  const [value, setValue] = useState(null);
  const [errors, setErrors] = useState({});
  const [section, setSection] = useState(null);
  const [showVersions, setShowVersions] = useState(false);
  const { pending, run } = useAction();

  useEffect(() => {
    if (page) setValue(page);
  }, [page]);

  if (error) return <ErrorAlert error={error} onRetry={reload} />;
  if (loading || !page || !value) return <Skeleton rows={6} />;

  const sections = page.sections ?? [];
  const writable = can("content:write");

  async function savePage(event) {
    event.preventDefault();
    setErrors({});
    const { ok, error: err } = await run(() => api(`/pages/${id}`, { method: "PUT", body: pickFields(PAGE_FIELDS, value) }), "Page saved");
    if (ok) reload();
    else setErrors(err.fields ?? {});
  }

  async function sectionAction(fn, message) {
    const { ok } = await run(fn, message);
    if (ok) reload();
  }

  function move(index, direction) {
    const order = sections.map((item) => item._id);
    const target = direction === "up" ? index - 1 : index + 1;
    [order[index], order[target]] = [order[target], order[index]];
    sectionAction(() => api(`/pages/${id}/sections-order`, { method: "PUT", body: { order } }), "Order saved");
  }

  const sectionBody = (item, patch = {}) => pickFields(SECTION_FIELDS, { ...item, ...patch });

  return (
    <>
      <Link href="/pages" className="mb-3 inline-flex items-center gap-1 text-sm text-base-content/60 hover:text-white">
        <ArrowLeft size={14} aria-hidden /> All pages
      </Link>
      <PageHeader
        title={en(page.title) || page.slug}
        description={`Address: ${page.slug === "home" ? "/" : `/${page.slug}`}`}
        actions={
          <>
            <a className="btn btn-sm btn-ghost" href={`${SITE}/${page.slug === "home" ? "" : page.slug}`} target="_blank" rel="noopener noreferrer">
              View on site
            </a>
            <button type="button" className="btn btn-sm" onClick={() => setShowVersions(true)}>
              <History size={14} aria-hidden /> Versions
            </button>
          </>
        }
      />

      <section className="card mb-6 border border-base-content/10 bg-base-100 p-4">
        <h2 className="mb-3 text-sm font-semibold text-white">Page text and SEO</h2>
        <form onSubmit={savePage}>
          <fieldset disabled={!writable || pending}>
            <FormFields fields={PAGE_FIELDS} value={value} onChange={setValue} errors={errors} />
          </fieldset>
          {writable ? (
            <button type="submit" className="btn btn-sm btn-primary mt-4" disabled={pending}>
              Save page
            </button>
          ) : null}
        </form>
      </section>

      <section className="card border border-base-content/10 bg-base-100 p-4">
        <div className="mb-3 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-white">Sections</h2>
            <p className="text-xs text-base-content/50">Only sections that are published and visible appear on the site, in this order.</p>
          </div>
          {writable ? (
            <button type="button" className="btn btn-sm btn-primary" onClick={() => setSection({ type: "richText", status: "draft", visible: true, items: [] })}>
              <Plus size={14} aria-hidden /> Add section
            </button>
          ) : null}
        </div>
        {sections.length === 0 ? (
          <Empty title="No sections" body={page.slug === "home" ? "Add a hero section to start the homepage." : "This page does not use sections."} />
        ) : (
          <ul className="space-y-2">
            {sections.map((item, index) => (
              <li key={item._id} className="flex flex-wrap items-center gap-3 rounded-box border border-base-content/10 bg-base-200 p-3">
                <div className="join">
                  <button type="button" className="btn btn-xs join-item" disabled={!writable || pending || index === 0} onClick={() => move(index, "up")} aria-label="Move up">
                    <ArrowUp size={12} aria-hidden />
                  </button>
                  <button type="button" className="btn btn-xs join-item" disabled={!writable || pending || index === sections.length - 1} onClick={() => move(index, "down")} aria-label="Move down">
                    <ArrowDown size={12} aria-hidden />
                  </button>
                </div>
                <div className="min-w-0 flex-1">
                  <div className="font-medium text-white">{item.name || en(item.heading) || TYPE_LABEL[item.type]}</div>
                  <div className="text-xs text-base-content/50">{TYPE_LABEL[item.type] ?? item.type}</div>
                </div>
                <StatusBadge value={item.status} />
                {!item.visible ? <StatusBadge value="disabled" label="hidden" /> : null}
                {writable ? (
                  <div className="flex gap-1">
                    <button type="button" className="btn btn-xs" onClick={() => setSection(item)}>
                      <Pencil size={12} aria-hidden /> Edit
                    </button>
                    <button type="button" className="btn btn-xs btn-ghost" disabled={pending} onClick={() => sectionAction(() => api(`/pages/${id}/sections/${item._id}`, { method: "PUT", body: sectionBody(item, { visible: !item.visible }) }), item.visible ? "Section hidden" : "Section shown")} aria-label={item.visible ? "Hide" : "Show"}>
                      {item.visible ? <EyeOff size={12} aria-hidden /> : <Eye size={12} aria-hidden />}
                    </button>
                    {can("content:publish") ? (
                      <button type="button" className="btn btn-xs btn-ghost" disabled={pending} onClick={() => sectionAction(() => api(`/pages/${id}/sections/${item._id}`, { method: "PUT", body: sectionBody(item, { status: item.status === "published" ? "draft" : "published" }) }), item.status === "published" ? "Moved to draft" : "Published")}>
                        {item.status === "published" ? "Unpublish" : "Publish"}
                      </button>
                    ) : null}
                    <button type="button" className="btn btn-xs btn-ghost" disabled={pending} onClick={() => sectionAction(() => api(`/pages/${id}/sections/${item._id}/duplicate`, { method: "POST" }), "Duplicated as draft")} aria-label="Duplicate">
                      <Copy size={12} aria-hidden />
                    </button>
                    {can("content:publish") ? (
                      <button type="button" className="btn btn-xs btn-ghost text-error" disabled={pending} onClick={() => window.confirm("Delete this section? A version snapshot is saved first, so you can restore it.") && sectionAction(() => api(`/pages/${id}/sections/${item._id}`, { method: "DELETE" }), "Section deleted")} aria-label="Delete">
                        <Trash2 size={12} aria-hidden />
                      </button>
                    ) : null}
                  </div>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </section>

      <SectionEditor
        key={section?._id ?? (section ? "new" : "none")}
        pageId={id}
        section={section}
        onClose={() => setSection(null)}
        onSaved={() => {
          setSection(null);
          reload();
        }}
      />
      <Versions pageId={id} open={showVersions} onClose={() => setShowVersions(false)} onRestored={reload} />
    </>
  );
}

function SectionEditor({ pageId, section, onClose, onSaved }) {
  const can = useCan();
  const [value, setValue] = useState(section ?? {});
  const [errors, setErrors] = useState({});
  const { pending, run } = useAction();
  const isNew = !section?._id;

  async function save(event) {
    event.preventDefault();
    setErrors({});
    const body = pickFields(SECTION_FIELDS, value);
    const { ok, error } = await run(() => api(isNew ? `/pages/${pageId}/sections` : `/pages/${pageId}/sections/${section._id}`, { method: isNew ? "POST" : "PUT", body }), "Section saved");
    if (ok) onSaved();
    else setErrors(error.fields ?? {});
  }

  return (
    <Modal open={Boolean(section)} onClose={onClose} title={isNew ? "Add section" : "Edit section"} wide>
      <form onSubmit={save}>
        {!can("content:publish") ? <div className="alert alert-info alert-soft mb-3 text-sm">Your role can save drafts. A manager or admin publishes them.</div> : null}
        <p className="mb-3 text-xs text-base-content/50">Catalogue sections (services, agents, pricing…) show items from their own lists; here you only set the heading and text around them.</p>
        <fieldset disabled={pending}>
          <FormFields fields={SECTION_FIELDS} value={value} onChange={setValue} errors={errors} />
        </fieldset>
        <div className="modal-action">
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary" disabled={pending}>
            Save section
          </button>
        </div>
      </form>
    </Modal>
  );
}

function Versions({ pageId, open, onClose, onRestored }) {
  const can = useCan();
  const { data, error, loading, reload } = useApi(open ? `/pages/${pageId}/versions` : null);
  const { pending, run } = useAction();

  async function snapshot() {
    const label = window.prompt("Name this snapshot", "Manual snapshot");
    if (label === null) return;
    const { ok } = await run(() => api(`/pages/${pageId}/versions`, { method: "POST", body: { label } }), "Snapshot saved");
    if (ok) reload();
  }

  async function restore(version) {
    if (!window.confirm(`Restore the version from ${formatDate(version.createdAt, true)}? The current state is saved as a version first.`)) return;
    const { ok } = await run(() => api(`/versions/${version._id}/restore`, { method: "POST" }), "Version restored");
    if (ok) {
      reload();
      onRestored();
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="Versions">
      {can("content:publish") ? (
        <button type="button" className="btn btn-sm mb-3" onClick={snapshot} disabled={pending}>
          Save a snapshot now
        </button>
      ) : null}
      <ErrorAlert error={error} onRetry={reload} />
      {loading ? <Skeleton rows={3} /> : null}
      {data && data.length === 0 ? <p className="text-sm text-base-content/60">No versions yet. A version is saved automatically before a section is deleted or a version is restored.</p> : null}
      {data && data.length > 0 ? (
        <ul className="space-y-2">
          {data.map((version) => (
            <li key={version._id} className="flex items-center justify-between gap-3 rounded-box bg-base-200 p-2 text-sm">
              <div>
                <div className="font-medium text-white">{version.label || "Snapshot"}</div>
                <div className="text-xs text-base-content/50">
                  {formatDate(version.createdAt, true)} · {version.createdBy ?? "system"}
                </div>
              </div>
              {can("content:publish") ? (
                <button type="button" className="btn btn-xs" onClick={() => restore(version)} disabled={pending}>
                  Restore
                </button>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}
    </Modal>
  );
}
