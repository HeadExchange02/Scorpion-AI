"use client";

import { useState } from "react";
import { Copy, Trash2 } from "lucide-react";
import { api, useApi } from "@/lib/api";
import { formatDate } from "@/lib/format";
import { useCan } from "@/components/AdminShell";
import { Empty, ErrorAlert, PageHeader, Skeleton, useAction, useToast } from "@/components/ui";

export default function MediaPage() {
  const can = useCan();
  const toast = useToast();
  const { data, error, loading, reload } = useApi("/media");
  const [form, setForm] = useState({ url: "", kind: "image", alt: "" });
  const { pending, run } = useAction();

  async function add(event) {
    event.preventDefault();
    const { ok } = await run(() => api("/media", { method: "POST", body: { url: form.url.trim(), kind: form.kind, alt: { en: form.alt.trim(), bn: "" } } }), "Media added");
    if (ok) {
      setForm({ url: "", kind: "image", alt: "" });
      reload();
    }
  }

  async function remove(item) {
    if (!window.confirm("Remove this item from the media library? Pages that already use the URL keep working.")) return;
    const { ok } = await run(() => api(`/media/${item._id}`, { method: "DELETE" }), "Removed");
    if (ok) reload();
  }

  return (
    <>
      <PageHeader title="Media" description="A library of image and file links (https) to reuse in pages and catalogue items. Host files on your CDN or image service and paste the link here." />
      {can("media:write") ? (
        <form onSubmit={add} className="card mb-6 grid gap-3 border border-base-content/10 bg-base-100 p-4 sm:grid-cols-[2fr_1fr_2fr_auto] sm:items-end">
          <div>
            <label className="field-label" htmlFor="m-url">
              https URL
            </label>
            <input id="m-url" type="url" required pattern="https://.*" className="input input-sm w-full" value={form.url} onChange={(e) => setForm({ ...form, url: e.target.value })} />
          </div>
          <div>
            <label className="field-label" htmlFor="m-kind">
              Kind
            </label>
            <select id="m-kind" className="select select-sm w-full" value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value })}>
              <option value="image">Image</option>
              <option value="video">Video</option>
              <option value="file">File</option>
            </select>
          </div>
          <div>
            <label className="field-label" htmlFor="m-alt">
              Alt text (describe the image)
            </label>
            <input id="m-alt" required minLength={3} maxLength={200} className="input input-sm w-full" value={form.alt} onChange={(e) => setForm({ ...form, alt: e.target.value })} />
          </div>
          <button type="submit" className="btn btn-sm btn-primary" disabled={pending}>
            Add
          </button>
        </form>
      ) : null}
      <ErrorAlert error={error} onRetry={reload} />
      {loading && !data ? <Skeleton /> : null}
      {data && data.length === 0 ? <Empty title="No media yet" body="Add an https link above." /> : null}
      {data && data.length > 0 ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {data.map((item) => (
            <figure key={item._id} className="card overflow-hidden border border-base-content/10 bg-base-100">
              {item.kind === "image" ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={item.url} alt={item.alt?.en ?? ""} className="aspect-video w-full bg-base-200 object-cover" loading="lazy" referrerPolicy="no-referrer" />
              ) : (
                <div className="flex aspect-video items-center justify-center bg-base-200 text-xs uppercase text-base-content/50">{item.kind}</div>
              )}
              <figcaption className="space-y-2 p-3">
                <p className="truncate text-xs text-base-content/70" title={item.url}>
                  {item.alt?.en}
                </p>
                <p className="text-[11px] text-base-content/40">{formatDate(item.createdAt)}</p>
                <div className="flex gap-1">
                  <button
                    type="button"
                    className="btn btn-xs"
                    onClick={async () => {
                      try {
                        await navigator.clipboard.writeText(item.url);
                        toast("Link copied");
                      } catch {
                        toast("Could not copy. Select the link manually.", "error");
                      }
                    }}
                  >
                    <Copy size={12} aria-hidden /> Copy link
                  </button>
                  {can("media:write") ? (
                    <button type="button" className="btn btn-xs btn-ghost text-error" onClick={() => remove(item)} disabled={pending} aria-label="Remove">
                      <Trash2 size={12} aria-hidden />
                    </button>
                  ) : null}
                </div>
              </figcaption>
            </figure>
          ))}
        </div>
      ) : null}
    </>
  );
}
