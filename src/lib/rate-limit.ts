import { sql } from "drizzle-orm";
import type { Db } from "@/db/client";
import { rateLimits } from "@/db/schema";

/**
 * Counts a hit and says whether it is allowed. The count lives in Postgres because serverless
 * instances share no memory, and one upsert keeps it exact under concurrent requests.
 */
export async function allowHit(db: Db, key: string, max: number, windowSec: number) {
  const next = sql`now() + make_interval(secs => ${windowSec})`;
  const [row] = await db
    .insert(rateLimits)
    .values({ key, hits: 1, resetsAt: next })
    .onConflictDoUpdate({
      target: rateLimits.key,
      set: {
        hits: sql`case when ${rateLimits.resetsAt} <= now() then 1 else ${rateLimits.hits} + 1 end`,
        resetsAt: sql`case when ${rateLimits.resetsAt} <= now() then ${next} else ${rateLimits.resetsAt} end`,
      },
    })
    .returning({ hits: rateLimits.hits });
  return (row?.hits ?? 1) <= max;
}
