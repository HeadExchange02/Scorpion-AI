import { cookies } from "next/headers";

/**
 * Server-side calls to the customer API, forwarding the visitor's own session
 * cookie. Every access decision is made by the API; these helpers only read.
 */
const API = () => (process.env.API_INTERNAL_URL || "http://localhost:4000").replace(/\/$/, "");

export async function customerApi(path) {
  const jar = await cookies();
  const cookie = jar
    .getAll()
    .map((item) => `${item.name}=${encodeURIComponent(item.value)}`)
    .join("; ");
  try {
    const res = await fetch(`${API()}/api${path}`, { headers: { cookie, accept: "application/json" }, cache: "no-store", signal: AbortSignal.timeout(8000) });
    if (res.status === 401 || res.status === 403) return { status: res.status, data: null };
    if (!res.ok) return { status: res.status, data: null };
    const body = await res.json();
    return { status: res.status, data: body?.data ?? null };
  } catch (error) {
    console.error(`[portal] ${path} failed: ${error.message}`);
    return { status: 503, data: null };
  }
}

export const getMe = () => customerApi("/me");
export const getMyAgents = () => customerApi("/me/agents");
export const getMyRuns = () => customerApi("/me/runs");
export const getMyOrders = () => customerApi("/me/orders");

/** Only same-site relative paths are allowed as a post-login destination. */
export function safeNext(value, fallback = "/portal") {
  return typeof value === "string" && /^\/(?!\/)[\w\-/.?=&%]*$/.test(value) ? value : fallback;
}
