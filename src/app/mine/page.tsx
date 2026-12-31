import type { Metadata } from "next";
import Link from "next/link";
import { removeArgument } from "@/actions/arguments";
import { Header } from "@/components/header";
import { ScoreRow } from "@/components/score-row";
import { getDb } from "@/db/client";
import { byAuthor } from "@/lib/debates";
import { isClosed, timeLeft, votesText } from "@/lib/ruling";
import { currentVoter } from "@/lib/visitor";

export const metadata: Metadata = { title: "Your arguments" };

export default async function MinePage() {
  const voter = await currentVoter();
  const mine = voter ? await byAuthor(getDb(), voter) : [];
  const now = new Date();
  return (
    <>
      <Header />
      <main className="mx-auto max-w-3xl px-4 py-8 sm:px-8">
        <h1 className="loud text-[clamp(3rem,13vw,6rem)]" style={{ fontStretch: "120%" }}>
          Yours
        </h1>
        {mine.length === 0 ? (
          <div className="mt-6">
            <p className="mb-6 text-lg">You haven’t started an argument yet. Here, anyway.</p>
            <Link href="/new" className="btn">
              Start an argument
            </Link>
          </div>
        ) : (
          <ul className="mt-8 grid gap-6">
            {mine.map((debate) => (
              <li key={debate.id}>
                <ScoreRow
                  debate={debate}
                  note={
                    debate.status === "held"
                      ? "On hold after several reports"
                      : `${votesText(debate.votesA + debate.votesB)}, ${
                          debate.closesAt && !isClosed(debate, now)
                            ? timeLeft(debate.closesAt, now)
                            : "ruling is in"
                        }`
                  }
                />
                <details className="mt-1 text-sm">
                  <summary className="inline-flex min-h-11 items-center font-semibold">
                    Remove
                  </summary>
                  <form action={removeArgument} className="flex flex-wrap items-center gap-3 pb-2">
                    <input type="hidden" name="id" value={debate.id} />
                    <p>This deletes the argument and every vote on it. There’s no undo.</p>
                    <button type="submit" className="btn min-h-11">
                      Delete it
                    </button>
                  </form>
                </details>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-14 max-w-xl text-sm text-soft">
          There are no accounts. A cookie in this browser remembers what you posted and voted on, so
          clearing your cookies means starting fresh.
        </p>
      </main>
    </>
  );
}
