import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { decide, moderatorSignIn } from "@/actions/moderation";
import { Header } from "@/components/header";
import { getDb } from "@/db/client";
import { moderationQueue } from "@/lib/debates";
import { isModerator, moderationOn } from "@/lib/moderator";

export const metadata: Metadata = { title: "Moderate", robots: { index: false } };

type Props = { searchParams: Promise<{ wrong?: string }> };

export default async function ModeratePage({ searchParams }: Props) {
  if (!moderationOn()) notFound();
  const { wrong } = await searchParams;
  if (!(await isModerator()))
    return (
      <>
        <Header />
        <main className="mx-auto max-w-md px-4 py-20">
          <h1 className="loud text-5xl">Moderate</h1>
          <form action={moderatorSignIn} className="mt-6 grid gap-4">
            <label className="grid gap-2 font-semibold">
              Moderator key
              <input
                type="password"
                name="key"
                required
                autoComplete="current-password"
                className="min-h-12 rounded-xl border-2 border-ink bg-paper px-3"
              />
            </label>
            {wrong && <p className="font-semibold text-bad">That key didn’t work.</p>}
            <button type="submit" className="btn">
              Sign in
            </button>
          </form>
        </main>
      </>
    );

  const queue = await moderationQueue(getDb());
  return (
    <>
      <Header />
      <main className="mx-auto max-w-3xl px-4 py-8 sm:px-8">
        <h1 className="loud text-5xl">Reported</h1>
        {queue.length === 0 && <p className="mt-6 text-lg">Nothing to look at.</p>}
        <ul className="mt-8 grid gap-4">
          {queue.map(({ debate, reports }) => (
            <li key={debate.id} className="rounded-3xl bg-paper p-6">
              <h2 className="loud text-2xl break-words" style={{ fontStretch: "90%" }}>
                {debate.question}
              </h2>
              <p className="mt-2">
                {debate.sideA} / {debate.sideB}
              </p>
              <p className="mt-1 text-sm text-soft">
                {reports} {reports === 1 ? "report" : "reports"},{" "}
                {debate.status === "held" ? "hidden now" : "still showing"}
              </p>
              <form action={decide} className="mt-4 flex gap-3">
                <input type="hidden" name="id" value={debate.id} />
                <button type="submit" name="decision" value="cleared" className="btn btn-quiet">
                  Keep it
                </button>
                <button type="submit" name="decision" value="removed" className="btn">
                  Remove it
                </button>
              </form>
            </li>
          ))}
        </ul>
      </main>
    </>
  );
}
