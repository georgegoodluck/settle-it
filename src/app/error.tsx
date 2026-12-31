"use client";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="mx-auto max-w-xl px-4 py-20">
      <h1 className="loud text-5xl">That broke</h1>
      <p className="mt-4 mb-6 text-lg">It’s our fault, and nobody is arguing about that.</p>
      <button type="button" onClick={reset} className="btn">
        Try again
      </button>
    </main>
  );
}
