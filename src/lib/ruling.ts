import type { Debate, Side } from "@/db/schema";

export type Tally = { votesA: number; votesB: number };

/** Below this many votes nobody has really settled anything. */
export const QUORUM = 3;

/** Whole percentages that add up to 100. A side with any votes at all never shows as 0. */
export function shares({ votesA, votesB }: Tally) {
  const total = votesA + votesB;
  if (total === 0) return { a: 50, b: 50, total };
  let a = Math.round((100 * votesA) / total);
  if (votesB > 0) a = Math.min(a, 99);
  if (votesA > 0) a = Math.max(a, 1);
  return { a, b: 100 - a, total };
}

export type Margin = "dismissed" | "tie" | "narrow" | "clear" | "landslide";

export type Ruling = {
  margin: Margin;
  winner: Side | null;
  headline: string;
  /** What the losing side now has to do. */
  sentence: string;
};

const HEADLINES: Record<Margin, string[]> = {
  dismissed: ["Case dismissed", "Nobody cared enough"],
  tie: ["Dead even", "You’re both right. Sorry."],
  narrow: ["By a whisker", "Barely, but it counts", "Don’t get cocky"],
  clear: ["That’s settled", "The people have spoken", "Case closed"],
  landslide: ["It wasn’t even close", "Crushing", "This was never an argument"],
};

const SENTENCES: Record<Margin, string[]> = {
  dismissed: [
    "Thrown out for lack of interest. You may go on arguing in private.",
    "Too few people voted to settle it. Please sort this out yourselves.",
  ],
  tie: [
    "Both sides must now change the subject.",
    "You will argue about this forever. Buy each other lunch.",
    "To be decided by whoever makes the tea.",
  ],
  narrow: [
    "Winners may smile, but only with the mouth closed.",
    "The losing side may sigh once, loudly, and then move on.",
    "The losing side keeps the right to say “it was close” for one week.",
  ],
  clear: [
    "The losing side must say “you were right” out loud, once, with eye contact.",
    "The losing side makes the drinks until Sunday.",
    "The losing side may not bring this up again before next month.",
    "The winning side picks the film tonight.",
  ],
  landslide: [
    "The losing side must apologise to everyone who had to hear about it.",
    "The losing side is asked to sit quietly and think about what it said.",
    "The losing side may not hold opinions until Monday.",
    "The winning side may bring this up at weddings.",
  ],
};

/** The same argument always gets the same words, so a shared ruling never changes its mind. */
function pick(options: string[], seed: string) {
  let hash = 2166136261;
  for (const char of seed) hash = Math.imul(hash ^ (char.codePointAt(0) ?? 0), 16777619) >>> 0;
  return options[hash % options.length] as string;
}

export function marginOf(tally: Tally): Margin {
  const total = tally.votesA + tally.votesB;
  if (total < QUORUM) return "dismissed";
  const share = Math.max(tally.votesA, tally.votesB) / total;
  if (share === 0.5) return "tie";
  if (share < 0.56) return "narrow";
  return share < 0.8 ? "clear" : "landslide";
}

export function rule(debate: Tally & { slug: string }): Ruling {
  const margin = marginOf(debate);
  const decided = margin !== "dismissed" && margin !== "tie";
  return {
    margin,
    winner: decided ? (debate.votesA > debate.votesB ? "a" : "b") : null,
    headline: pick(HEADLINES[margin], debate.slug),
    sentence: pick(SENTENCES[margin], `${debate.slug}!`),
  };
}

export const isClosed = (debate: Pick<Debate, "closesAt">, now = new Date()) =>
  debate.closesAt !== null && debate.closesAt <= now;

export const votesText = (n: number) => `${n.toLocaleString("en")} ${n === 1 ? "vote" : "votes"}`;

/** How long is left, in the largest unit that makes sense. */
export function timeLeft(closesAt: Date, now: Date) {
  const minutes = Math.ceil((closesAt.getTime() - now.getTime()) / 60_000);
  if (minutes <= 0) return "Closed";
  if (minutes < 60) return `${minutes} min left`;
  if (minutes < 48 * 60) return `${Math.floor(minutes / 60)} hr left`;
  return `${Math.floor(minutes / 1440)} days left`;
}
