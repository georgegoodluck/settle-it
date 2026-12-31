"use client";
import { useState } from "react";

type Props = { slug: string; text: string; closed: boolean };

export function Share({ slug, text, closed }: Props) {
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const image = `/a/${slug}/card?shape=tall`;

  const share = async () => {
    const url = new URL(`/a/${slug}`, location.href).href;
    setBusy(true);
    setNotice("");
    try {
      if (navigator.share) {
        const data: ShareData = { title: "Settle It", text, url };
        if (closed) {
          const blob = await fetch(image).then((r) => (r.ok ? r.blob() : null));
          const file = blob && new File([blob], "ruling.png", { type: "image/png" });
          if (file && navigator.canShare?.({ ...data, files: [file] })) data.files = [file];
        }
        await navigator.share(data);
      } else {
        await navigator.clipboard.writeText(url);
        setNotice("Link copied.");
      }
    } catch (error) {
      // Closing the share sheet is not a failure.
      if ((error as Error).name !== "AbortError") setNotice(`Copy this link: ${url}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-3">
      <button type="button" onClick={share} disabled={busy} className="btn">
        {closed ? "Share the ruling" : "Get more votes"}
      </button>
      {closed && (
        <a href={image} download={`settle-it-${slug}.png`} className="btn btn-quiet">
          Save as picture
        </a>
      )}
      <p role="status" className="text-sm font-semibold break-all">
        {notice}
      </p>
    </div>
  );
}
