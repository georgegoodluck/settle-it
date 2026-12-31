"use client";
import { type CSSProperties, type PointerEvent, useRef } from "react";
import type { Side } from "@/db/schema";
import type { Card } from "@/lib/debates";

/** Far enough, or fast enough, to count as a choice. */
const FAR = 96;
const FAST = 0.45;

type Props = {
  card: Card;
  place?: "top" | "next" | "below";
  exit?: Side | "skip" | null;
  /** Called while dragging with -1 (fully to side A) to 1 (fully to side B), and null on release. */
  onLean?: (lean: number | null) => void;
  onChoose?: (side: Side) => void;
};

type Drag = { id: number; startX: number; x: number; time: number; speed: number };

export function SwipeCard({ card, place = "top", exit = null, onLean, onChoose }: Props) {
  const drag = useRef<Drag | null>(null);
  const active = place === "top" && !exit;

  // The card follows the finger through a CSS variable, so dragging never re-renders React.
  const follow = (element: HTMLElement, dx: number | null) => {
    if (dx === null) {
      delete element.dataset.dragging;
      element.style.removeProperty("--dx");
    } else {
      element.dataset.dragging = "";
      element.style.setProperty("--dx", `${dx}px`);
    }
    onLean?.(dx === null ? null : Math.max(-1, Math.min(1, dx / FAR)));
  };

  const down = (e: PointerEvent<HTMLElement>) => {
    if (!active || drag.current || e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = {
      id: e.pointerId,
      startX: e.clientX,
      x: e.clientX,
      time: e.timeStamp,
      speed: 0,
    };
  };

  const move = (e: PointerEvent<HTMLElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    const elapsed = e.timeStamp - d.time;
    if (elapsed > 0) d.speed = 0.6 * ((e.clientX - d.x) / elapsed) + 0.4 * d.speed;
    d.x = e.clientX;
    d.time = e.timeStamp;
    follow(e.currentTarget, d.x - d.startX);
  };

  const up = (e: PointerEvent<HTMLElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    drag.current = null;
    const dx = d.x - d.startX;
    // Holding still before letting go cancels a flick.
    const speed = e.timeStamp - d.time > 90 ? 0 : d.speed;
    const flicked =
      Math.abs(speed) > FAST && Math.abs(dx) > 24 && Math.sign(speed) === Math.sign(dx);
    follow(e.currentTarget, null);
    if (flicked || Math.abs(dx) > FAR) onChoose?.(dx < 0 ? "a" : "b");
  };

  const cancel = (e: PointerEvent<HTMLElement>) => {
    if (!drag.current) return;
    drag.current = null;
    follow(e.currentTarget, null);
  };

  // Long questions get narrower letters before they get smaller ones.
  const length = card.question.length;
  const style = { "--wide": length > 70 ? "78%" : length > 40 ? "92%" : "108%" } as CSSProperties;
  const size =
    length > 70
      ? "text-[clamp(1.6rem,7.4vw,2.7rem)]"
      : length > 40
        ? "text-[clamp(1.9rem,8.4vw,3.1rem)]"
        : "text-[clamp(2.2rem,9.6vw,3.6rem)]";

  return (
    <article
      className="swipe-card"
      data-place={place}
      data-exit={exit ?? undefined}
      aria-hidden={!active}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={cancel}
    >
      <h2 className={`loud hyphens-auto break-words ${size}`} style={style}>
        {card.question}
      </h2>
      <p className="flex justify-between gap-4 font-semibold text-soft" aria-hidden="true">
        <span>← {card.sideA}</span>
        <span className="text-right">{card.sideB} →</span>
      </p>
    </article>
  );
}
