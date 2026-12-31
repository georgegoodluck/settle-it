import { Deck } from "@/components/deck";
import { getDb } from "@/db/client";
import { deal } from "@/lib/debates";
import { currentVoter } from "@/lib/visitor";

export default async function Home() {
  return <Deck initial={await deal(getDb(), await currentVoter())} />;
}
