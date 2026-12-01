import { timingSafeEqual } from "node:crypto";
import { revalidatePath, revalidateTag } from "next/cache";
import { CONTENT_TAG } from "@/lib/content";

/**
 * Called by the API after admin saves content, settings or agents, so the
 * public site shows the change without a deploy. Protected by a shared secret.
 */
function authorized(request) {
  const secret = process.env.REVALIDATE_SECRET || "";
  const given = request.headers.get("x-revalidate-secret") || "";
  if (secret.length < 16 || given.length !== secret.length) return false;
  return timingSafeEqual(Buffer.from(given), Buffer.from(secret));
}

export async function POST(request) {
  if (!authorized(request)) return Response.json({ error: { code: "UNAUTHORIZED", message: "Invalid revalidation secret." } }, { status: 401 });
  revalidateTag(CONTENT_TAG, { expire: 0 });
  revalidatePath("/", "layout");
  return Response.json({ data: { revalidated: true, at: new Date().toISOString() } });
}
