"use client";

import { useCallback, useEffect, useState } from "react";

/**
 * One client for every admin request. All calls are same-origin (the admin
 * host proxies /api/admin and /api/admin-auth to the API), so the staff cookie
 * is sent automatically and never leaves this host.
 */
export class ApiError extends Error {
  constructor(message, { status, code, fields } = {}) {
    super(message);
    this.status = status;
    this.code = code;
    this.fields = fields ?? {};
  }
}

const ONBOARDING_CODES = new Set(["MFA_REQUIRED", "PASSWORD_CHANGE_REQUIRED"]);

export async function api(path, { method = "GET", body, redirectOn401 = true } = {}) {
  const url = path.startsWith("/api/") ? path : `/api/admin${path}`;
  let res;
  try {
    res = await fetch(url, {
      method,
      credentials: "same-origin",
      cache: "no-store",
      headers: body !== undefined ? { "content-type": "application/json" } : undefined,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError("Cannot reach the server. Check your connection and try again.", { status: 0, code: "NETWORK" });
  }
  if (res.status === 204) return null;
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const code = data?.error?.code ?? data?.code;
    const message = data?.error?.message ?? data?.message ?? `Request failed (${res.status}).`;
    if (typeof window !== "undefined") {
      if (res.status === 401 && redirectOn401) window.location.assign("/login");
      else if (res.status === 403 && ONBOARDING_CODES.has(code) && !window.location.pathname.startsWith("/setup")) window.location.assign("/setup");
    }
    const retryAfter = res.headers.get("retry-after");
    throw new ApiError(res.status === 429 ? `Too many attempts. Try again${retryAfter ? ` in ${retryAfter} seconds` : " later"}.` : message, { status: res.status, code, fields: data?.error?.details?.fields });
  }
  return data;
}

/** Loads `path` and exposes { data, error, loading, reload }. `select` picks part of the JSON. */
export function useApi(path, { select = (json) => json?.data } = {}) {
  const [state, setState] = useState({ data: undefined, error: null, loading: Boolean(path) });
  const [tick, setTick] = useState(0);
  const reload = useCallback(() => setTick((value) => value + 1), []);

  useEffect(() => {
    if (!path) return undefined;
    let cancelled = false;
    setState((previous) => ({ ...previous, loading: true, error: null }));
    api(path)
      .then((json) => !cancelled && setState({ data: select(json), error: null, loading: false }))
      .catch((error) => !cancelled && setState({ data: undefined, error, loading: false }));
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path, tick]);

  return { ...state, reload };
}
