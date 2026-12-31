"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import type { Side } from "@/db/schema";
import { sendReport, sendVote } from "@/lib/client-api";
import type { Card, LiveTally } from "@/lib/debates";
import { rule, shares, timeLeft, votesText } from "@/lib/ruling";
import { Choices } from "./choices";
import { Header } from "./header";
import { Scores } from "./scores";
import { Share } from "./share";
import { Stage } from "./stage";
import { SwipeCard } from "./swipe-card";
import { useLean } from "./use-lean";
import { useLiveTally } from "./use-live-tally";

type Props = {
  card: Card;
  tally: LiveTally;
  yours: Side | null;
  mine: boolean;
  closed: boolean;
  /** Milliseconds, or null for an argument that never closes. */
  closesAt: number | null;
  /** Server time, so the first render matches in both places. */
  now: number;
  /** Only sent once the ruling is in. */
  authorSide: Side | null;
};

export function Case(props: Props) {
  const { card, mine, closed, closesAt, authorSide } = props;
  const router = useRouter();
  const [yours, setYours] = useState(props.yours);
  const [open, setOpen] = useState(closed || mine || props.yours !== null);
  const [exit, setExit] = useState<Side | null>(null);
  const [notice, setNotice] = useState("");
  const [now, setNow] = useState(props.now);
  const [tally, accept] = useLiveTally(card.id, props.tally, open && !closed);
  const { stage, lean } = useLean();

  // Watch the clock, and fetch the ruling the moment voting ends.
  useEffect(() => {
    if (closed || closesAt === null) return;
    const started = performance.now();
    const timer = setInterval(() => {
      const time = props.now + performance.now() - started;
      setNow(time);
      if (time > closesAt + 500) router.refresh();
    }, 5000);
    return () => clearInterval(timer);
  }, [closed, closesAt, props.now, router]);

  const choose = async (side: Side) => {
    if (exit) return;
    setNotice("");
    setExit(side);
    try {
      const next = await sendVote(card.id, side);
      accept(next);
      setYours(side);
      setOpen(true);
    } catch (error) {
      setExit(null);
      setNotice((error as Error).message);
    }
  };

  const report = async () => {
    try {
      await sendReport(card.id);
      setNotice("Reported. Thank you.");
    } catch (error) {
      setNotice((error as Error).message);
    }
  };

  const { a, total } = shares(tally);
  const footer = (
    <div className="flex min-h-11 items-center justify-between gap-4 text-sm font-semibold">
      <p role="status">{notice}</p>
      {!mine && (
        <button type="button" onClick={report} className="link min-h-11">
          Report
        </button>
      )}
    </div>
  );
  const frame =
    "mx-auto flex w-full max-w-5xl flex-1 flex-col px-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:px-8";

  if (!open)
    return (
      <Stage ref={stage} split={50}>
        <Header />
        <div className={frame}>
          <h1 className="sr-only">{card.question}</h1>
          <div className="relative my-4 flex min-h-72 flex-1">
            <div className="absolute inset-0 m-auto h-full max-h-[29rem] min-h-72 w-full max-w-md">
              <SwipeCard card={card} exit={exit} onLean={lean} onChoose={choose} />
            </div>
          </div>
          <div className="flex min-h-20 items-center">
            <Choices card={card} onChoose={choose} disabled={exit !== null} />
          </div>
          <button type="button" onClick={() => setOpen(true)} className="link mx-auto min-h-11">
            Just show me the votes
          </button>
          {footer}
        </div>
      </Stage>
    );

  const ruling = closed ? rule({ ...tally, slug: card.slug }) : null;
  const winner = ruling?.winner && (ruling.winner === "a" ? card.sideA : card.sideB);
  const left = closesAt === null ? "Always open" : timeLeft(new Date(closesAt), new Date(now));

  return (
    <Stage split={a}>
      <Header />
      <div className={`${frame} gap-8 pt-6 sm:pt-10`}>
        <h1
          className="loud max-w-3xl text-[clamp(1.9rem,6vw,3.6rem)] break-words"
          style={{ fontStretch: "88%" }}
        >
          {card.question}
        </h1>
        <div className="my-auto">
          <Scores {...card} tally={tally} yours={yours} />
          <p className="mt-4 text-center text-lg font-semibold tabular-nums">
            {votesText(total)}
            {!closed && `, ${left.toLowerCase()}`}
          </p>
        </div>
        {ruling ? (
          <section className="land rounded-[2rem] bg-paper p-6 sm:p-9" aria-label="The ruling">
            <h2 className="loud text-[clamp(2rem,8vw,4rem)]">{ruling.headline}</h2>
            <p className="mt-3 max-w-2xl text-xl font-semibold text-balance">
              {winner && `“${winner}” wins. `}
              {ruling.sentence}
            </p>
            {ruling.winner && authorSide && (
              <p className="mt-3 text-lg">
                {authorSide === ruling.winner
                  ? "Whoever asked was right all along, and will be unbearable about it."
                  : "Whoever asked was wrong, and has only themselves to blame."}
              </p>
            )}
            <div className="mt-6">
              <Share slug={card.slug} closed text={`${card.question} ${ruling.headline}.`} />
            </div>
          </section>
        ) : (
          <div>
            {mine && (
              <p className="mb-4 max-w-xl text-lg font-semibold">
                This one is yours, so you can’t vote on it. Send the link to people who can.
              </p>
            )}
            <Share slug={card.slug} closed={false} text={`Settle this for us: ${card.question}`} />
          </div>
        )}
        {footer}
      </div>
    </Stage>
  );
}
