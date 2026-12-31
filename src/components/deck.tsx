"use client";
import Link from "next/link";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import type { Side } from "@/db/schema";
import { fetchCards, sendReport, sendVote, undoVote } from "@/lib/client-api";
import type { Card, LiveTally } from "@/lib/debates";
import { shares } from "@/lib/ruling";
import { Choices } from "./choices";
import { Header } from "./header";
import { Scores } from "./scores";
import { Stage } from "./stage";
import { SwipeCard } from "./swipe-card";
import { useLean } from "./use-lean";

/** Long enough to enjoy the score, short enough to keep going. */
const REVEAL_MS = 2600;

type Voted = { card: Card; side: Side; tally: LiveTally | null };
type Leaving = { card: Card; exit: Side | "skip" };

/** How it feels to be on this side of the score. */
function remark(side: Side, tally: LiveTally) {
  const { a, b, total } = shares(tally);
  if (total === 1) return "First vote. No pressure.";
  const mine = side === "a" ? a : b;
  if (mine === 50) return "Dead even. Tense.";
  if (mine >= 80) return "Everybody agrees with you.";
  if (mine > 50) return "You’re with the majority.";
  if (mine > 20) return "You’re outnumbered.";
  return "Bold of you.";
}

export function Deck({ initial }: { initial: Card[] }) {
  const [cards, setCards] = useState(initial);
  const [voted, setVoted] = useState<Voted | null>(null);
  const [showing, setShowing] = useState(false);
  const [leaving, setLeaving] = useState<Leaving | null>(null);
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(false);
  const seen = useRef<string[]>(initial.map((card) => card.id));
  const dry = useRef(false);
  const { stage, lean } = useLean();

  const top = cards[0];

  const refill = useEffectEvent(async () => {
    if (loading || dry.current || cards.length > 2) return;
    setLoading(true);
    try {
      const more = await fetchCards(seen.current.slice(-100));
      // Nothing new this time. A reload asks again, and brings back skipped cards.
      if (more.length === 0) dry.current = true;
      seen.current.push(...more.map((card) => card.id));
      setCards((now) => [...now, ...more]);
    } catch {
      dry.current = true;
      setNotice("Couldn’t load more arguments. Reload to try again.");
    }
    setLoading(false);
  });
  useEffect(() => void refill(), [cards.length]);

  const discard = (card: Card, exit: Leaving["exit"]) => {
    setNotice("");
    setLeaving({ card, exit });
    setCards((now) => now.filter((c) => c.id !== card.id));
  };

  const choose = async (side: Side) => {
    if (!top || showing) return;
    const card = top;
    navigator.vibrate?.(12);
    discard(card, side);
    setVoted({ card, side, tally: null });
    setShowing(true);
    const settle = (update: (now: Voted) => Voted | null) =>
      setVoted((now) => (now?.card.id === card.id ? update(now) : now));
    try {
      const tally = await sendVote(card.id, side);
      settle((now) => ({ ...now, tally }));
    } catch (error) {
      settle(() => null);
      setShowing(false);
      setNotice((error as Error).message);
    }
  };

  const skip = () => {
    if (top && !showing) discard(top, "skip");
  };

  const undo = async () => {
    if (!voted?.tally) return;
    const { card } = voted;
    setShowing(false);
    setVoted(null);
    setLeaving(null);
    try {
      await undoVote(card.id);
      setCards((now) => [card, ...now]);
    } catch (error) {
      setNotice((error as Error).message);
    }
  };

  const reportTop = async () => {
    if (!top) return;
    discard(top, "skip");
    try {
      await sendReport(top.id);
      setNotice("Reported. You won’t see that one again.");
    } catch (error) {
      setNotice((error as Error).message);
    }
  };

  const tally = voted?.tally;
  useEffect(() => {
    if (!showing || !tally) return;
    const timer = setTimeout(() => setShowing(false), REVEAL_MS);
    return () => clearTimeout(timer);
  }, [showing, tally]);

  const onKey = useEffectEvent((e: KeyboardEvent) => {
    if (e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
    if (showing && e.key.startsWith("Arrow")) setShowing(false);
    else if (e.key === "ArrowLeft") choose("a");
    else if (e.key === "ArrowRight") choose("b");
    else if (e.key === "ArrowUp") skip();
    else return;
    e.preventDefault();
  });
  useEffect(() => {
    const listener = (e: KeyboardEvent) => onKey(e);
    window.addEventListener("keydown", listener);
    return () => window.removeEventListener("keydown", listener);
  }, []);

  const split = showing && tally ? shares(tally).a : 50;

  return (
    <Stage ref={stage} split={split}>
      <Header />
      <h1 className="sr-only">Swipe to settle petty arguments</h1>
      <div className="relative mx-auto flex w-full max-w-5xl flex-1 flex-col px-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:px-8">
        <div className="relative my-4 flex min-h-72 flex-1 items-center justify-center">
          {showing && voted && (
            <div key={voted.card.id} className="land flex w-full flex-col gap-6 sm:gap-10">
              <p className="mx-auto max-w-xl text-center text-lg font-semibold text-balance sm:text-xl">
                {voted.card.question}
              </p>
              <Scores {...voted.card} tally={voted.tally} yours={voted.side} />
              <p role="status" className="min-h-8 text-center text-xl font-semibold sm:text-2xl">
                {tally && remark(voted.side, tally)}
              </p>
            </div>
          )}
          {!showing && !top && !loading && (
            <div className="land max-w-md text-center">
              <h2 className="loud text-5xl">That’s all of them</h2>
              <p className="mt-4 mb-6 text-lg">
                You’ve settled every open argument. Surely you have one of your own.
              </p>
              <Link href="/new" className="btn">
                Start an argument
              </Link>
            </div>
          )}
          <div className="pointer-events-none absolute inset-0 m-auto h-full max-h-[29rem] min-h-72 w-full max-w-md *:pointer-events-auto">
            {/* One keyed list, so a card keeps its place on screen as it goes from top to leaving. */}
            {[
              ...cards
                .slice(0, 2)
                .reverse()
                .map((card) => ({ card, exit: null })),
              ...(leaving ? [leaving] : []),
            ].map(({ card, exit }) => (
              <SwipeCard
                key={card.id}
                card={card}
                exit={exit}
                place={exit ? "top" : showing ? "below" : card === top ? "top" : "next"}
                onLean={lean}
                onChoose={choose}
              />
            ))}
          </div>
        </div>

        <div className="flex min-h-20 items-center">
          {showing && voted ? (
            <div className="flex w-full items-center justify-between gap-3">
              <button type="button" onClick={undo} disabled={!tally} className="btn btn-quiet px-5">
                Undo
              </button>
              <Link
                href={`/a/${voted.card.slug}`}
                className="link text-center whitespace-nowrap text-sm sm:text-base"
              >
                Share this one
              </Link>
              <button type="button" onClick={() => setShowing(false)} className="btn">
                Next
              </button>
            </div>
          ) : (
            top && <Choices card={top} onChoose={choose} onSkip={skip} />
          )}
        </div>
        <div className="flex min-h-11 items-center justify-between gap-4 text-sm font-semibold">
          <p role="status">{notice}</p>
          {!showing && top && (
            <span className="flex shrink-0 gap-4">
              {voted && (
                <button type="button" onClick={undo} className="link min-h-11">
                  Undo last vote
                </button>
              )}
              <button type="button" onClick={reportTop} className="link min-h-11">
                Report
              </button>
            </span>
          )}
        </div>
      </div>
    </Stage>
  );
}
