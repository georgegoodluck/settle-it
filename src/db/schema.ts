import { sql } from "drizzle-orm";
import {
  check,
  index,
  integer,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

const instant = () => timestamp({ withTimezone: true });
const createdAt = () => instant().notNull().defaultNow();

export const side = pgEnum("side", ["a", "b"]);

/**
 * live: anyone can vote. held: hidden by reports until a moderator looks.
 * cleared: a moderator looked and kept it, so reports no longer hide it. removed: gone for good.
 */
export const argumentStatus = pgEnum("argument_status", ["live", "held", "cleared", "removed"]);

export const debates = pgTable(
  "arguments",
  {
    id: uuid().primaryKey().defaultRandom(),
    /** Short and random: it is the public link. */
    slug: text().notNull().unique(),
    question: text().notNull(),
    sideA: text().notNull(),
    sideB: text().notNull(),
    /** Empty for the house arguments that keep the deck from running dry. */
    authorId: uuid(),
    /** What the author thinks. Shown only once a ruling is in, so it cannot sway the vote. */
    authorSide: side(),
    /** Empty means it never closes. */
    closesAt: instant(),
    /** Kept in step with the votes table by the statement that writes the vote. */
    votesA: integer().notNull().default(0),
    votesB: integer().notNull().default(0),
    status: argumentStatus().notNull().default("live"),
    createdAt: createdAt(),
  },
  (t) => [
    index().on(t.authorId, t.createdAt),
    index("arguments_open").on(t.closesAt).where(sql`${t.status} in ('live', 'cleared')`),
    check("votes_not_negative", sql`${t.votesA} >= 0 and ${t.votesB} >= 0`),
    check("question_length", sql`char_length(${t.question}) between 1 and 120`),
    check(
      "side_length",
      sql`char_length(${t.sideA}) between 1 and 18 and char_length(${t.sideB}) between 1 and 18`,
    ),
  ],
);

const debateId = () =>
  uuid("argument_id")
    .notNull()
    .references(() => debates.id, { onDelete: "cascade" });

export const votes = pgTable(
  "votes",
  {
    debateId: debateId(),
    voterId: uuid().notNull(),
    side: side().notNull(),
    createdAt: createdAt(),
  },
  // The primary key is what makes it one vote each.
  (t) => [primaryKey({ columns: [t.debateId, t.voterId] }), index().on(t.voterId)],
);

export const reports = pgTable(
  "reports",
  {
    debateId: debateId(),
    voterId: uuid().notNull(),
    /** Scrambled, and only there so one network cannot hide an argument by itself. */
    network: text().notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    primaryKey({ columns: [t.debateId, t.voterId] }),
    uniqueIndex().on(t.debateId, t.network),
  ],
);

export const rateLimits = pgTable("rate_limits", {
  key: text().primaryKey(),
  hits: integer().notNull(),
  resetsAt: instant().notNull(),
});

export type Debate = typeof debates.$inferSelect;
export type Side = (typeof side.enumValues)[number];
