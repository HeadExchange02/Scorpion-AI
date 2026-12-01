"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { AlertTriangle, Inbox, Loader2, RotateCw, X } from "lucide-react";

export function cx(...classes) {
  return classes.filter(Boolean).join(" ");
}

export function PageHeader({ title, description, actions }) {
  return (
    <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="text-xl font-semibold text-white">{title}</h1>
        {description ? <p className="mt-1 max-w-2xl text-sm text-base-content/60">{description}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap gap-2">{actions}</div> : null}
    </div>
  );
}

export function Loading({ label = "Loading…" }) {
  return (
    <div className="flex items-center gap-2 py-10 text-sm text-base-content/60" role="status">
      <Loader2 size={16} className="animate-spin" aria-hidden /> {label}
    </div>
  );
}

export function Skeleton({ rows = 4 }) {
  return (
    <div className="space-y-2 py-2" aria-busy="true" aria-label="Loading">
      {Array.from({ length: rows }).map((_, index) => (
        <div key={index} className="skeleton h-10 w-full" />
      ))}
    </div>
  );
}

export function ErrorAlert({ error, onRetry }) {
  if (!error) return null;
  return (
    <div role="alert" className="alert alert-error alert-soft my-3">
      <AlertTriangle size={16} aria-hidden />
      <span>{error.message ?? String(error)}</span>
      {onRetry ? (
        <button type="button" className="btn btn-sm btn-ghost" onClick={onRetry}>
          <RotateCw size={14} aria-hidden /> Retry
        </button>
      ) : null}
    </div>
  );
}

export function Empty({ title, body, action }) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-box border border-dashed border-base-content/15 px-6 py-12 text-center">
      <Inbox size={22} className="text-base-content/40" aria-hidden />
      <p className="text-sm font-semibold">{title}</p>
      {body ? <p className="max-w-md text-sm text-base-content/60">{body}</p> : null}
      {action}
    </div>
  );
}

const TONES = {
  published: "badge-success",
  active: "badge-success",
  available: "badge-success",
  paid: "badge-success",
  draft: "badge-ghost",
  coming_soon: "badge-warning",
  scheduled: "badge-info",
  pending: "badge-warning",
  locked: "badge-error",
  expired: "badge-warning",
  revoked: "badge-neutral",
  retired: "badge-neutral",
  disabled: "badge-error",
  suspended: "badge-error",
  refunded: "badge-neutral",
  cancelled: "badge-neutral",
  succeeded: "badge-success",
  failed: "badge-error",
  denied: "badge-error",
  queued: "badge-info",
  running: "badge-info",
};

export function StatusBadge({ value, label }) {
  return <span className={cx("badge badge-sm badge-soft whitespace-nowrap", TONES[value] ?? "badge-ghost")}>{label ?? String(value ?? "").replace(/_/g, " ")}</span>;
}

/** A simple accessible dialog. */
export function Modal({ open, title, onClose, children, footer, wide = false }) {
  const ref = useRef(null);
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);
  return (
    <dialog ref={ref} className="modal" onClose={onClose} aria-labelledby="modal-title">
      <div className={cx("modal-box max-h-[90vh] overflow-y-auto", wide ? "max-w-4xl" : "max-w-xl")}>
        <div className="mb-4 flex items-start justify-between gap-4">
          <h2 id="modal-title" className="text-lg font-semibold text-white">
            {title}
          </h2>
          <button type="button" className="btn btn-sm btn-circle btn-ghost" onClick={onClose} aria-label="Close">
            <X size={16} aria-hidden />
          </button>
        </div>
        {open ? children : null}
        {footer ? <div className="modal-action">{footer}</div> : null}
      </div>
      <form method="dialog" className="modal-backdrop">
        <button type="submit" aria-label="Close dialog">
          close
        </button>
      </form>
    </dialog>
  );
}

/* --------------------------------- toasts --------------------------------- */
const ToastContext = createContext({ toast: () => undefined });

export function ToastProvider({ children }) {
  const [items, setItems] = useState([]);
  const toast = useCallback((message, tone = "success") => {
    const id = Math.random().toString(36).slice(2);
    setItems((list) => [...list, { id, message, tone }]);
    setTimeout(() => setItems((list) => list.filter((item) => item.id !== id)), 4500);
  }, []);
  return (
    <ToastContext.Provider value={{ toast }}>
      {children}
      <div className="toast toast-end z-[1000]" aria-live="polite">
        {items.map((item) => (
          <div key={item.id} className={cx("alert text-sm", item.tone === "error" ? "alert-error" : item.tone === "info" ? "alert-info" : "alert-success")}>
            {item.message}
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export const useToast = () => useContext(ToastContext).toast;

/** Runs an async action with pending state and toast feedback. */
export function useAction() {
  const toast = useToast();
  const [pending, setPending] = useState(false);
  const run = useCallback(
    async (fn, success) => {
      setPending(true);
      try {
        const result = await fn();
        if (success) toast(success);
        return { ok: true, result };
      } catch (error) {
        toast(error.message ?? "Something went wrong.", "error");
        return { ok: false, error };
      } finally {
        setPending(false);
      }
    },
    [toast],
  );
  return { pending, run };
}

export function Pagination({ page, limit, total, onPage }) {
  const pages = Math.max(1, Math.ceil((total ?? 0) / limit));
  if (pages <= 1) return null;
  return (
    <div className="mt-4 flex items-center justify-between text-sm text-base-content/60">
      <span>
        Page {page} of {pages} · {total} total
      </span>
      <div className="join">
        <button type="button" className="btn btn-sm join-item" disabled={page <= 1} onClick={() => onPage(page - 1)}>
          Previous
        </button>
        <button type="button" className="btn btn-sm join-item" disabled={page >= pages} onClick={() => onPage(page + 1)}>
          Next
        </button>
      </div>
    </div>
  );
}
