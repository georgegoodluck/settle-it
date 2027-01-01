import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";

export const alt = "Settle It. Swipe to settle petty arguments.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const INK = "#17143a";
const font = (file: string) => readFile(join(process.cwd(), "assets/fonts", file));

/** What chat apps and social sites show for the home page. Drawn once, when the app is built. */
export default async function Image() {
  const [display, body] = await Promise.all([
    font("anybody-latin-900-normal.woff"),
    font("instrument-sans-latin-600-normal.woff"),
  ]);
  return new ImageResponse(
    <div
      style={{
        display: "flex",
        width: "100%",
        height: "100%",
        background: "#a3b4ff",
        color: INK,
        fontFamily: "Anybody",
      }}
    >
      <svg
        role="img"
        aria-label="Two sides"
        width={1200}
        height={630}
        viewBox="0 0 1200 630"
        style={{ position: "absolute", left: 0, top: 0 }}
      >
        <path d="M0 0H790L650 630H0Z" fill="#ff8a3d" />
      </svg>
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          width: 680,
          padding: "60px 0 60px 64px",
        }}
      >
        <span style={{ fontSize: 148, lineHeight: 0.95 }}>Settle It</span>
        <span style={{ fontFamily: "Instrument Sans", fontSize: 36, lineHeight: 1.3 }}>
          Post a petty argument. Strangers swipe. You get a ruling.
        </span>
      </div>
      <div
        style={{
          position: "absolute",
          left: 720,
          top: 85,
          width: 390,
          height: 460,
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: 40,
          borderRadius: 44,
          background: "#fff",
          transform: "rotate(6deg)",
        }}
      >
        <span style={{ fontSize: 50, lineHeight: 1.02 }}>Is a hot dog a sandwich?</span>
        <span style={{ fontFamily: "Instrument Sans", fontSize: 28 }}>Swipe to your side</span>
      </div>
    </div>,
    {
      ...size,
      fonts: [
        { name: "Anybody", data: display, weight: 900 },
        { name: "Instrument Sans", data: body, weight: 600 },
      ],
    },
  );
}
