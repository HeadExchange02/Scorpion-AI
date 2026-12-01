"use client";

import Link from "next/link";
import { AlertTriangle, RotateCcw } from "lucide-react";
import { Container } from "@/components/ui";

/** Keeps the header and footer when a page fails, so visitors can still move around the site. */
export default function SiteError({ reset }) {
  return (
    <Container className="flex min-h-[55vh] items-center justify-center py-16">
      <div className="card max-w-lg p-7 text-center">
        <span className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-xl border border-[rgba(248,113,113,0.35)] bg-[rgba(248,113,113,0.08)] text-[#fca5a5]">
          <AlertTriangle size={22} aria-hidden />
        </span>
        <h1 className="mt-4 text-2xl font-semibold text-white">This page did not load</h1>
        <p className="mt-3 text-[0.92rem] leading-relaxed text-[#9aa8bd]">Please try again. If it keeps happening, contact us and we will look into it.</p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button type="button" onClick={() => reset()} className="btn btn-primary">
            <RotateCcw size={15} aria-hidden /> Try again
          </button>
          <Link href="/" className="btn btn-secondary">
            Homepage
          </Link>
        </div>
      </div>
    </Container>
  );
}
