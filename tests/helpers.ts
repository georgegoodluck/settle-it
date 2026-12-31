import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { connect } from "@/db/client";
import { debates } from "@/db/schema";
import { TEST_URL } from "./setup";

export const { db, pool } = connect(TEST_URL, 30);

export async function makeDebate(values: Partial<typeof debates.$inferInsert> = {}) {
  const [row] = await db
    .insert(debates)
    .values({
      slug: randomUUID().slice(0, 8),
      question: "Is a hot dog a sandwich?",
      sideA: "Sandwich",
      sideB: "No",
      ...values,
    })
    .returning();
  return row!;
}

export const reload = async (id: string) =>
  (await db.select().from(debates).where(eq(debates.id, id)))[0]!;

export const hoursFromNow = (hours: number) => new Date(Date.now() + hours * 3_600_000);
