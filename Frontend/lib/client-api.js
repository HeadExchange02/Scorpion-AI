/** Browser helper: JSON calls to this site's own /api (proxied to the Express API). */
export async function postJson(path, body = {}) {
  let res;
  try {
    res = await fetch(path, { method: "POST", headers: { "content-type": "application/json" }, credentials: "same-origin", body: JSON.stringify(body) });
  } catch {
    return { ok: false, status: 0, data: null, message: "Network problem. Check your connection and try again." };
  }
  let json = null;
  try {
    json = await res.json();
  } catch {
    /* empty body */
  }
  // Express API errors: { error: { message, details } }. Better Auth errors: { message, code }.
  const message = json?.error?.message ?? json?.message ?? (res.ok ? "" : "Something went wrong. Please try again.");
  return { ok: res.ok, status: res.status, data: json?.data ?? json, message, fields: json?.error?.details?.fields ?? null, code: json?.error?.code ?? json?.code ?? null };
}

export async function getJson(path) {
  try {
    const res = await fetch(path, { credentials: "same-origin", cache: "no-store" });
    const json = await res.json().catch(() => null);
    return { ok: res.ok, status: res.status, data: json?.data ?? null };
  } catch {
    return { ok: false, status: 0, data: null };
  }
}

/** Same rule as the server: only relative same-site paths. */
export function safeNext(value, fallback = "/portal") {
  return typeof value === "string" && /^\/(?!\/)[\w\-/.?=&%]*$/.test(value) ? value : fallback;
}
