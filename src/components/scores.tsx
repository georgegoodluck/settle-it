import type { CSSProperties } from "react";
import type { Side } from "@/db/schema";
import { shares, type Tally } from "@/lib/ruling";

type Props = {
  sideA: string;
  sideB: string;
  tally: Tally | null;
  yours?: Side | null;
};

/** Each side's share, in letters as wide as the share is large. */
export function Scores({ sideA, sideB, tally, yours }: Props) {
  const { a, b, total } = tally ? shares(tally) : { a: 50, b: 50, total: 0 };
  const known = tally !== null && total > 0;
  const column = (side: Side, label: string, share: number) => (
    <div className={`min-w-0 ${side === "b" ? "text-right" : ""}`}>
      <dt className="text-lg leading-tight font-semibold break-words sm:text-2xl">
        {label}
        {yours === side && <span className="block text-sm sm:text-base">You’re here</span>}
      </dt>
      <dd
        className="loud swell -order-1 text-[clamp(4.2rem,19vw,13rem)] tabular-nums"
        style={{ "--wide": `${50 + share}%` } as CSSProperties}
      >
        {known ? share : "–"}
        {known && <span className="text-[0.45em]">%</span>}
      </dd>
    </div>
  );
  return (
    <dl className="flex w-full items-start justify-between gap-2 *:flex *:flex-col">
      {column("a", sideA, a)}
      {column("b", sideB, b)}
    </dl>
  );
}
