import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import type { Debate } from "@/db/schema";
import { shares } from "@/lib/ruling";

/** An argument as a strip: its colours are the score. */
export function ScoreRow({ debate, note }: { debate: Debate; note: ReactNode }) {
  const { a, b, total } = shares(debate);
  const score = (label: string, share: number) => (
    <span className="min-w-0 break-words">
      {total > 0 && (
        <b className="loud mr-2" style={{ "--wide": `${50 + share}%` } as CSSProperties}>
          {share}%
        </b>
      )}
      {label}
    </span>
  );
  return (
    <Link
      href={`/a/${debate.slug}`}
      className="split block overflow-hidden rounded-3xl p-5 hover:underline sm:p-6"
      style={{ "--split": `${a}%`, "--lean": "1.5rem" } as CSSProperties}
    >
      <h3
        className="loud text-2xl break-words sm:text-3xl"
        style={{ fontStretch: "90%" } as CSSProperties}
      >
        {debate.question}
      </h3>
      <p className="mt-5 flex items-baseline justify-between gap-4 text-lg font-semibold">
        {score(debate.sideA, a)}
        <span className="text-right">{score(debate.sideB, b)}</span>
      </p>
      <p className="mt-2 text-sm font-semibold">{note}</p>
    </Link>
  );
}
