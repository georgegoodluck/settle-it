import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { getDb } from "@/db/client";
import type { Debate } from "@/db/schema";
import { problem } from "@/lib/api";
import { findDebate } from "@/lib/debates";
import { isClosed, rule, shares, votesText } from "@/lib/ruling";

const [A, B, INK] = ["#ff8a3d", "#a3b4ff", "#17143a"];

const font = (file: string) => readFile(join(process.cwd(), "assets/fonts", file));
let fonts: Promise<[Buffer, Buffer]> | undefined;

const SHAPES = {
  wide: { width: 1200, height: 630, pad: 56, question: 76, score: 170, text: 30 },
  tall: { width: 1080, height: 1350, pad: 72, question: 104, score: 190, text: 42 },
};
type Shape = (typeof SHAPES)[keyof typeof SHAPES];

function Picture({ debate, shape }: { debate: Debate; shape: Shape }) {
  const { width, height, pad, text } = shape;
  const closed = isClosed(debate);
  const ruling = rule(debate);
  const { a, b, total } = shares(debate);
  // Before the ruling the line stays in the middle, so a preview never gives the score away.
  const split = (width * (closed ? a : 50)) / 100;
  const tilt = Math.min(width * 0.06, split / 2, (width - split) / 2);
  const winner = ruling.winner && (ruling.winner === "a" ? debate.sideA : debate.sideB);
  const length = debate.question.length;
  const question = shape.question * (length > 85 ? 0.62 : length > 50 ? 0.78 : 1);
  const side = (label: string, share: number, right: boolean) => (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: right ? "flex-end" : "flex-start",
      }}
    >
      {closed && (
        <span style={{ fontFamily: "Anybody", fontWeight: 900, fontSize: shape.score }}>
          {share}%
        </span>
      )}
      <span
        style={{
          maxWidth: (width - 2 * pad) * (closed ? 0.4 : 0.48),
          textAlign: right ? "right" : "left",
          fontFamily: "Anybody",
          fontWeight: 900,
          fontSize: closed ? text * 1.2 : text * 2,
        }}
      >
        {label}
      </span>
    </div>
  );
  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        width: "100%",
        height: "100%",
        padding: pad,
        background: B,
        color: INK,
        fontFamily: "Instrument Sans",
        fontSize: text,
        lineHeight: 1.05,
      }}
    >
      <svg
        role="img"
        aria-label="The score"
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        style={{ position: "absolute", left: 0, top: 0 }}
      >
        <path d={`M0 0H${split + tilt}L${split - tilt} ${height}H0Z`} fill={A} />
      </svg>
      <div style={{ display: "flex", fontFamily: "Anybody", fontWeight: 900, fontSize: question }}>
        {debate.question}
      </div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end" }}>
        {side(debate.sideA, a, false)}
        {side(debate.sideB, b, true)}
      </div>
      {closed && height > width && (
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            background: "#fff",
            borderRadius: 48,
            padding: 48,
          }}
        >
          <span style={{ fontFamily: "Anybody", fontWeight: 900, fontSize: 76 }}>
            {ruling.headline}
          </span>
          <span style={{ marginTop: 20, lineHeight: 1.3 }}>
            {winner ? `“${winner}” wins. ` : ""}
            {ruling.sentence}
          </span>
        </div>
      )}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <span style={{ fontFamily: "Anybody", fontWeight: 900 }}>Settle It</span>
        <span>
          {!closed
            ? "Swipe to settle it"
            : height > width
              ? votesText(total)
              : `${ruling.headline}. ${votesText(total)}.`}
        </span>
      </div>
    </div>
  );
}

/** The picture shown when a link is shared, and the taller one people save and post. */
export async function GET(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const debate = await findDebate(getDb(), (await params).slug);
  if (!debate || !["live", "cleared"].includes(debate.status)) return problem(404, "Not found.");
  const shape = new URL(request.url).searchParams.get("shape") === "tall" ? "tall" : "wide";
  fonts ??= Promise.all([
    font("anybody-latin-900-normal.woff"),
    font("instrument-sans-latin-600-normal.woff"),
  ]);
  const [display, body] = await fonts;
  return new ImageResponse(<Picture debate={debate} shape={SHAPES[shape]} />, {
    width: SHAPES[shape].width,
    height: SHAPES[shape].height,
    fonts: [
      { name: "Anybody", data: display, weight: 900 },
      { name: "Instrument Sans", data: body, weight: 600 },
    ],
    // Short, so a removed argument's picture doesn't live on in the CDN.
    headers: { "Cache-Control": "public, max-age=0, s-maxage=60" },
  });
}
