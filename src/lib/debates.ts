import { randomBytes } from "node:crypto";
import {
  and,
  desc,
  eq,
  gt,
  inArray,
  isNull,
  lte,
  notInArray,
  or,
  type SQL,
  sql,
} from "drizzle-orm";
import type { Db } from "@/db/client";
import { type Debate, debates, reports, type Side, votes } from "@/db/schema";
import { QUORUM, type Tally } from "./ruling";
import type { NewArgument } from "./words";

/** What a voter sees before voting. No counts, so nobody is swayed. */
export type Card = Pick<Debate, "id" | "slug" | "question" | "sideA" | "sideB">;

export type LiveTally = Tally & {
  /** Database time in milliseconds, so a slow old answer can't replace a newer one. */
  asOf: number;
};

const card = {
  id: debates.id,
  slug: debates.slug,
  question: debates.question,
  sideA: debates.sideA,
  sideB: debates.sideB,
};

const showing = inArray(debates.status, ["live", "cleared"]);
const open = and(showing, or(isNull(debates.closesAt), gt(debates.closesAt, sql`now()`)));

/** Reports from this many different networks hide an argument until a moderator looks. */
export const REPORTS_TO_HIDE = 3;

// No vowels, so a random link never spells anything.
const ALPHABET = "bcdfghjkmnpqrstvwxz23456789";
const newSlug = () => Array.from(randomBytes(9), (b) => ALPHABET[b % ALPHABET.length]).join("");

export async function createDebate(db: Db, authorId: string, input: NewArgument) {
  const { hours, ...words } = input;
  const [row] = await db
    .insert(debates)
    .values({
      ...words,
      authorId,
      slug: newSlug(),
      closesAt: sql`now() + make_interval(hours => ${hours})`,
    })
    .returning({ slug: debates.slug });
  if (!row) throw new Error("The argument was not saved");
  return row.slug;
}

/**
 * Deals cards this voter has not seen. A weighted shuffle: new and little-voted arguments come up
 * more often, but every open one has a chance.
 */
export async function deal(db: Db, voterId: string | null, exclude: string[] = [], count = 6) {
  const filters: (SQL | undefined)[] = [open];
  if (exclude.length > 0) filters.push(notInArray(debates.id, exclude));
  if (voterId) {
    filters.push(
      sql`${debates.authorId} is distinct from ${voterId}`,
      sql`not exists (select 1 from ${votes} where ${votes.debateId} = ${debates.id} and ${votes.voterId} = ${voterId})`,
      sql`not exists (select 1 from ${reports} where ${reports.debateId} = ${debates.id} and ${reports.voterId} = ${voterId})`,
    );
  }
  const ageHours = sql`extract(epoch from now() - ${debates.createdAt}) / 3600`;
  const weight = sql`(1 / sqrt(1 + ${debates.votesA} + ${debates.votesB}) + case when ${debates.authorId} is null then 0 else 3 / (1 + ${ageHours} / 24) end)`;
  return db
    .select(card)
    .from(debates)
    .where(and(...filters))
    .orderBy(sql`-ln(1 - random()) / ${weight}`)
    .limit(count);
}

const tallyOf = (row: { votes_a: number; votes_b: number; as_of: string }): LiveTally => ({
  votesA: row.votes_a,
  votesB: row.votes_b,
  asOf: Number(row.as_of),
});

const asOf = sql`(extract(epoch from clock_timestamp()) * 1000)::bigint as as_of`;
type TallyRow = { votes_a: number; votes_b: number; as_of: string };

/**
 * Saves the vote and moves the count in one statement, so they can't disagree. Returns null when
 * the vote doesn't count: already voted, closed, hidden, or the voter's own argument.
 */
export async function castVote(db: Db, debateId: string, voterId: string, side: Side) {
  const { rows } = await db.execute<TallyRow>(sql`
    with ballot as (
      insert into votes (argument_id, voter_id, side)
      select id, ${voterId}::uuid, ${side}::side from arguments
      where id = ${debateId}
        and status in ('live', 'cleared')
        and (closes_at is null or closes_at > now())
        and author_id is distinct from ${voterId}::uuid
      on conflict do nothing
      returning argument_id, side
    )
    update arguments set
      votes_a = votes_a + (ballot.side = 'a')::int,
      votes_b = votes_b + (ballot.side = 'b')::int
    from ballot where arguments.id = ballot.argument_id
    returning votes_a, votes_b, ${asOf}`);
  return rows[0] ? tallyOf(rows[0]) : null;
}

/** Undo for a slip of the thumb. Only while the argument is open. */
export async function takeBack(db: Db, debateId: string, voterId: string) {
  const { rows } = await db.execute<TallyRow>(sql`
    with ballot as (
      delete from votes using arguments
      where votes.argument_id = ${debateId}
        and votes.voter_id = ${voterId}::uuid
        and arguments.id = votes.argument_id
        and (arguments.closes_at is null or arguments.closes_at > now())
      returning votes.argument_id, votes.side
    )
    update arguments set
      votes_a = votes_a - (ballot.side = 'a')::int,
      votes_b = votes_b - (ballot.side = 'b')::int
    from ballot where arguments.id = ballot.argument_id
    returning votes_a, votes_b, ${asOf}`);
  return rows[0] ? tallyOf(rows[0]) : null;
}

export async function readTally(db: Db, debateId: string) {
  const { rows } = await db.execute<TallyRow>(sql`
    select votes_a, votes_b, ${asOf} from arguments
    where id = ${debateId} and status in ('live', 'cleared')`);
  return rows[0] ? tallyOf(rows[0]) : null;
}

export async function voteOf(db: Db, debateId: string, voterId: string | null) {
  if (!voterId) return null;
  const [row] = await db
    .select({ side: votes.side })
    .from(votes)
    .where(and(eq(votes.debateId, debateId), eq(votes.voterId, voterId)));
  return row?.side ?? null;
}

export async function findDebate(db: Db, slug: string) {
  const [row] = await db.select().from(debates).where(eq(debates.slug, slug));
  return row ?? null;
}

export async function byAuthor(db: Db, authorId: string) {
  return db
    .select()
    .from(debates)
    .where(
      and(eq(debates.authorId, authorId), inArray(debates.status, ["live", "cleared", "held"])),
    )
    .orderBy(desc(debates.createdAt))
    .limit(50);
}

/** Closed arguments with enough votes for a real ruling, newest first. */
export async function recentRulings(db: Db) {
  return db
    .select()
    .from(debates)
    .where(
      and(
        showing,
        lte(debates.closesAt, sql`now()`),
        sql`${debates.votesA} + ${debates.votesB} >= ${QUORUM}`,
      ),
    )
    .orderBy(desc(debates.closesAt))
    .limit(30);
}

/** House arguments people have voted on. They never close, so theirs is a running score. */
export async function standingArguments(db: Db) {
  return db
    .select()
    .from(debates)
    .where(and(open, isNull(debates.authorId), sql`${debates.votesA} + ${debates.votesB} > 0`))
    .orderBy(desc(sql`${debates.votesA} + ${debates.votesB}`))
    .limit(30);
}

/** Records a report, and hides the argument once enough separate networks agree. */
export async function report(db: Db, debateId: string, voterId: string, network: string) {
  await db.transaction(async (tx) => {
    // Two reports at once would each miss the other's row. The lock makes them take turns.
    const [row] = await tx
      .select({ status: debates.status })
      .from(debates)
      .where(eq(debates.id, debateId))
      .for("update");
    if (!row) return;
    await tx.insert(reports).values({ debateId, voterId, network }).onConflictDoNothing();
    if (row.status !== "live") return;
    const count = await tx.$count(reports, eq(reports.debateId, debateId));
    if (count >= REPORTS_TO_HIDE)
      await tx.update(debates).set({ status: "held" }).where(eq(debates.id, debateId));
  });
}

/** Removes the author's own argument. Says whether there was one to remove. */
export async function removeOwn(db: Db, debateId: string, authorId: string) {
  const rows = await db
    .delete(debates)
    .where(and(eq(debates.id, debateId), eq(debates.authorId, authorId)))
    .returning({ id: debates.id });
  return rows.length > 0;
}

export async function moderationQueue(db: Db) {
  const reported = db
    .select({
      debateId: reports.debateId,
      count: sql<number>`count(*)::int`.as("count"),
    })
    .from(reports)
    .groupBy(reports.debateId)
    .as("reported");
  return db
    .select({ debate: debates, reports: reported.count })
    .from(debates)
    .innerJoin(reported, eq(reported.debateId, debates.id))
    .where(inArray(debates.status, ["live", "held"]))
    .orderBy(desc(sql`${debates.status} = 'held'`), desc(reported.count))
    .limit(100);
}

export async function moderate(db: Db, debateId: string, decision: "cleared" | "removed") {
  await db.update(debates).set({ status: decision }).where(eq(debates.id, debateId));
}
