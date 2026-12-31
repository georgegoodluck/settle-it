import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { Case } from "@/components/case";
import { Header } from "@/components/header";
import { getDb } from "@/db/client";
import { findDebate, voteOf } from "@/lib/debates";
import { isClosed, rule } from "@/lib/ruling";
import { currentVoter } from "@/lib/visitor";

type Props = { params: Promise<{ slug: string }> };

const load = cache(async (slug: string) => {
  const debate = await findDebate(getDb(), slug);
  if (!debate || debate.status === "removed") notFound();
  return debate;
});

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const debate = await load((await params).slug);
  if (debate.status === "held") return { title: "On hold", robots: { index: false } };
  const closed = isClosed(debate);
  const description = closed
    ? `The ruling: ${rule(debate).headline}.`
    : `${debate.sideA} or ${debate.sideB}? Swipe to settle it.`;
  // The address changes when voting closes, so chat apps fetch the ruling and not the old card.
  const image = {
    url: `/a/${debate.slug}/card?v=${closed ? "ruling" : "open"}`,
    width: 1200,
    height: 630,
    alt: debate.question,
  };
  return {
    title: debate.question,
    description,
    // Strangers wrote these, so search engines only get the house arguments.
    robots: { index: debate.authorId === null },
    openGraph: { title: debate.question, description, images: [image] },
    twitter: { card: "summary_large_image" },
  };
}

export default async function ArgumentPage({ params }: Props) {
  const debate = await load((await params).slug);
  if (debate.status === "held")
    return (
      <>
        <Header />
        <main className="mx-auto max-w-xl px-4 py-20">
          <h1 className="loud text-5xl">On hold</h1>
          <p className="mt-4 mb-6 text-lg">
            Several people reported this argument, so nobody can see it until it has been checked.
          </p>
          <Link href="/" className="btn">
            Settle something else
          </Link>
        </main>
      </>
    );
  const voter = await currentVoter();
  const closed = isClosed(debate);
  const now = Date.now();
  return (
    <Case
      // A new key once it closes, so the page starts over from the final count.
      key={closed ? "closed" : "open"}
      card={{
        id: debate.id,
        slug: debate.slug,
        question: debate.question,
        sideA: debate.sideA,
        sideB: debate.sideB,
      }}
      tally={{ votesA: debate.votesA, votesB: debate.votesB, asOf: 0 }}
      yours={await voteOf(getDb(), debate.id, voter)}
      mine={voter !== null && voter === debate.authorId}
      closed={closed}
      closesAt={debate.closesAt?.getTime() ?? null}
      now={now}
      authorSide={closed ? debate.authorSide : null}
    />
  );
}
