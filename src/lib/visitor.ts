import "server-only";
import { randomUUID } from "node:crypto";
import { cookies, headers } from "next/headers";
import { cache } from "react";
import { getDb } from "@/db/client";
import { allowHit } from "./rate-limit";
import { same, sign } from "./secret";
import { secureCookies } from "./url";

const COOKIE = "settle_voter";
const YEAR = 365 * 86_400;

/** There are no accounts. A random id in a signed cookie is all that tells voters apart. */
export const currentVoter = cache(async (): Promise<string | null> => {
  const [id, signature] = ((await cookies()).get(COOKIE)?.value ?? "").split(".");
  if (!id || !signature) return null;
  return same(signature, sign("voter", id)) ? id : null;
});

/** The id is only handed out on a first vote, post or report, so just looking leaves no cookie. */
export async function ensureVoter(): Promise<string> {
  const known = await currentVoter();
  if (known) return known;
  const id = randomUUID();
  (await cookies()).set(COOKIE, `${id}.${sign("voter", id)}`, {
    httpOnly: true,
    secure: secureCookies(),
    sameSite: "lax",
    path: "/",
    maxAge: YEAR,
  });
  return id;
}

/** The visitor's network, scrambled with a key that changes daily, so no address is ever stored. */
export async function visitorNetwork() {
  // Vercel overwrites this header, so visitors cannot forge it there.
  const ip = (await headers()).get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  return sign(`network:${new Date().toISOString().slice(0, 10)}`, ip).slice(0, 22);
}

export async function allowNetwork(action: string, max: number, windowSec: number) {
  return allowHit(getDb(), `${action}:${await visitorNetwork()}`, max, windowSec);
}
