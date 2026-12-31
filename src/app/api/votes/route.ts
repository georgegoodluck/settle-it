import { z } from "zod";
import { getDb } from "@/db/client";
import { problem, readBody, uuid } from "@/lib/api";
import { castVote, readTally, takeBack } from "@/lib/debates";
import { allowNetwork, currentVoter, ensureVoter } from "@/lib/visitor";

const ballot = z.object({ id: uuid, side: z.enum(["a", "b"]) });

export async function POST(request: Request) {
  const body = await readBody(request, ballot);
  if (!body) return problem(400, "That vote made no sense.");
  // Generous, because a whole campus or mobile carrier can share one address.
  const allowed =
    (await allowNetwork("vote", 400, 600)) && (await allowNetwork(`vote:${body.id}`, 40, 86_400));
  if (!allowed) return problem(429, "Too many votes from your network. Try again later.");

  const db = getDb();
  const voter = await ensureVoter();
  const counted = await castVote(db, body.id, voter, body.side);
  const tally = counted ?? (await readTally(db, body.id));
  return tally ? Response.json({ tally }) : problem(404, "That argument is gone.");
}

export async function DELETE(request: Request) {
  const body = await readBody(request, z.object({ id: uuid }));
  const voter = await currentVoter();
  if (!body || !voter) return problem(400, "There is no vote to take back.");
  if (!(await allowNetwork("undo", 200, 600))) return problem(429, "Slow down a little.");
  const tally = await takeBack(getDb(), body.id, voter);
  return tally ? Response.json({ tally }) : problem(409, "Too late to take that back.");
}
