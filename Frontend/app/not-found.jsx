import Link from "next/link";
import { Logo } from "@/components/ui";

export const metadata = { title: "Page not found", robots: { index: false } };

export default function NotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center px-5 text-center">
      <Link href="/" aria-label="Scorpion AI home">
        <Logo />
      </Link>
      <p className="mt-10 text-[0.72rem] font-semibold uppercase tracking-[0.18em] text-[#a48cff]">404</p>
      <h1 className="mt-3 text-3xl font-semibold text-white">This page does not exist.</h1>
      <p className="mt-3 max-w-md text-[0.95rem] leading-relaxed text-[#9aa8bd]">The link may be old, or the page was moved. Try the homepage or tell us what you were looking for.</p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <Link href="/" className="btn btn-primary">
          Go to the homepage
        </Link>
        <Link href="/contact" className="btn btn-secondary">
          Contact us
        </Link>
      </div>
    </main>
  );
}
