import { getDb } from "@/db/client";
import { problem, uuid } from "@/lib/api";
import { readTally } from "@/lib/debates";

/**
 * Pages ask for this every two seconds. The answer is the same for everyone, so the CDN keeps it
 * for a second: a thousand people watching one argument cost the database one query a second.
 */
export async function GET(request: Request) {
  const id = uuid.safeParse(new URL(request.url).searchParams.get("id"));
  if (!id.success) return problem(400, "Which argument?");
  const tally = await readTally(getDb(), id.data);
  if (!tally) return problem(404, "That argument is gone.");
  return Response.json(
    { tally },
    { headers: { "Cache-Control": "public, max-age=0, s-maxage=1, stale-while-revalidate=2" } },
  );
}
