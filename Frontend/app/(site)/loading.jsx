import { Container, SkeletonBlock } from "@/components/ui";

export default function Loading() {
  return (
    <div role="status" aria-label="Loading page">
      <div className="border-b border-white/[0.06]">
        <Container className="py-12 sm:py-16">
          <SkeletonBlock className="h-6 w-32 rounded-full" />
          <SkeletonBlock className="mt-5 h-10 w-full max-w-xl" />
          <SkeletonBlock className="mt-4 h-4 w-full max-w-lg" />
        </Container>
      </div>
      <Container className="grid gap-4 py-14 sm:grid-cols-2 lg:grid-cols-3">
        {[0, 1, 2].map((key) => (
          <SkeletonBlock key={key} className="h-48" />
        ))}
      </Container>
      <span className="sr-only">Loading…</span>
    </div>
  );
}
