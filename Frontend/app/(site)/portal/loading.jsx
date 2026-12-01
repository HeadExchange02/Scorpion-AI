import { SkeletonBlock } from "@/components/ui";

export default function PortalLoading() {
  return (
    <div role="status" aria-label="Loading">
      <SkeletonBlock className="h-8 w-48" />
      <SkeletonBlock className="mt-3 h-4 w-72 max-w-full" />
      <div className="mt-8 grid gap-4 md:grid-cols-2">
        <SkeletonBlock className="h-44" />
        <SkeletonBlock className="h-44" />
      </div>
      <span className="sr-only">Loading…</span>
    </div>
  );
}
