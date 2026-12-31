import type { Metadata } from "next";
import Link from "next/link";
import { Header } from "@/components/header";
import { ScoreRow } from "@/components/score-row";
import { getDb } from "@/db/client";
import { recentRulings, standingArguments } from "@/lib/debates";
import { rule, votesText } from "@/lib/ruling";

export const metadata: Metadata = {
  title: "Rulings",
  description: "Petty arguments, settled by strangers.",
};
export const dynamic = "force-dynamic";

export default async function RulingsPage() {
  const db = getDb();
  const [settled, standing] = await Promise.all([recentRulings(db), standingArguments(db)]);
  return (
    <>
      <Header />
      <main className="mx-auto max-w-3xl px-4 py-8 sm:px-8">
        <h1 className="loud text-[clamp(3rem,13vw,6rem)]" style={{ fontStretch: "120%" }}>
          Settled
        </h1>
        {settled.length > 0 ? (
          <ul className="mt-8 grid gap-4">
            {settled.map((debate) => (
              <li key={debate.id}>
                <ScoreRow
                  debate={debate}
                  note={`${rule(debate).headline}. ${votesText(debate.votesA + debate.votesB)}.`}
                />
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-6 text-lg">
            Nothing has been settled for good yet.{" "}
            <Link href="/new" className="link">
              Start an argument
            </Link>{" "}
            and yours could be first.
          </p>
        )}
        {standing.length > 0 && (
          <section className="mt-14">
            <h2 className="loud text-4xl">Never settled</h2>
            <p className="mt-2 text-lg">These stay open for good. The line keeps moving.</p>
            <ul className="mt-6 grid gap-4">
              {standing.map((debate) => (
                <li key={debate.id}>
                  <ScoreRow
                    debate={debate}
                    note={`${votesText(debate.votesA + debate.votesB)} so far`}
                  />
                </li>
              ))}
            </ul>
          </section>
        )}
      </main>
    </>
  );
}
