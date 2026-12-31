import { getDb } from "@/db/client";
import { uuid } from "@/lib/api";
import { deal } from "@/lib/debates";
import { currentVoter } from "@/lib/visitor";

export async function GET(request: Request) {
  const seen = (new URL(request.url).searchParams.get("not") ?? "")
    .split(",")
    .filter((id) => uuid.safeParse(id).success)
    .slice(0, 100);
  const cards = await deal(getDb(), await currentVoter(), seen);
  return Response.json({ cards }, { headers: { "Cache-Control": "no-store" } });
}
