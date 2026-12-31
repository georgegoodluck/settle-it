"use server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getDb } from "@/db/client";
import { uuid } from "@/lib/api";
import { moderate } from "@/lib/debates";
import { isModerator, signInModerator } from "@/lib/moderator";
import { allowNetwork } from "@/lib/visitor";

export async function moderatorSignIn(form: FormData) {
  const allowed = await allowNetwork("moderator", 10, 3600);
  const ok = allowed && (await signInModerator(String(form.get("key") ?? "")));
  redirect(ok ? "/moderate" : "/moderate?wrong=1");
}

const decision = z.object({ id: uuid, decision: z.enum(["cleared", "removed"]) });

export async function decide(form: FormData) {
  if (!(await isModerator())) redirect("/moderate");
  const parsed = decision.safeParse(Object.fromEntries(form));
  if (parsed.success) await moderate(getDb(), parsed.data.id, parsed.data.decision);
  redirect("/moderate");
}
