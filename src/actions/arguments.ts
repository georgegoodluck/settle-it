"use server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getDb } from "@/db/client";
import { uuid } from "@/lib/api";
import { sweepRateLimits } from "@/lib/cleanup";
import { createDebate, removeOwn } from "@/lib/debates";
import { allowHit } from "@/lib/rate-limit";
import { allowNetwork, currentVoter, ensureVoter } from "@/lib/visitor";
import { newArgument } from "@/lib/words";

export type StartState = {
  errors: { question?: string[]; sideA?: string[]; sideB?: string[]; authorSide?: string[] };
  message?: string;
};

export async function startArgument(_: StartState, form: FormData): Promise<StartState> {
  const parsed = newArgument.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { errors: z.flattenError(parsed.error).fieldErrors };

  const db = getDb();
  const author = await ensureVoter();
  const allowed =
    (await allowHit(db, `post:${author}`, 5, 86_400)) && (await allowNetwork("post", 15, 86_400));
  if (!allowed)
    return { errors: {}, message: "That’s a lot of arguments for one day. Come back tomorrow." };

  const slug = await createDebate(db, author, parsed.data);
  await sweepRateLimits(db);
  redirect(`/a/${slug}`);
}

export async function removeArgument(form: FormData) {
  const id = uuid.safeParse(form.get("id"));
  const author = await currentVoter();
  if (id.success && author) await removeOwn(getDb(), id.data, author);
  redirect("/mine");
}
