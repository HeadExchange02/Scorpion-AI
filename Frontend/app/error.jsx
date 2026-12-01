"use client";

export default function Error({ reset }) {
  return (
    <main className="flex min-h-[60vh] flex-col items-center justify-center px-5 text-center">
      <h1 className="text-2xl font-semibold text-white">Something went wrong loading this page.</h1>
      <p className="mt-3 max-w-md text-[0.92rem] text-[#9aa8bd]">Please try again. If it keeps happening, email us and we will look into it.</p>
      <button type="button" onClick={() => reset()} className="btn btn-primary mt-6">
        Try again
      </button>
    </main>
  );
}
