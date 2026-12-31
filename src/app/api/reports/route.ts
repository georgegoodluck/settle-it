import { z } from "zod";
import { getDb } from "@/db/client";
import { problem, readBody, uuid } from "@/lib/api";
import { report } from "@/lib/debates";
import { allowNetwork, ensureVoter, visitorNetwork } from "@/lib/visitor";

export async function POST(request: Request) {
  const body = await readBody(request, z.object({ id: uuid }));
  if (!body) return problem(400, "Which argument?");
  if (!(await allowNetwork("report", 20, 3600))) return problem(429, "Too many reports for now.");
  await report(getDb(), body.id, await ensureVoter(), await visitorNetwork());
  return Response.json({ ok: true });
}
