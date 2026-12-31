import "server-only";
import { cookies } from "next/headers";
import { same, sign } from "./secret";
import { secureCookies } from "./url";

const COOKIE = "settle_moderator";
const HOURS = 12;

const key = () => process.env.MODERATOR_KEY || null;
// The key is part of what is signed, so changing it signs everyone out.
const token = (expires: string, secret: string) => sign("moderator", `${expires}:${secret}`);

export const moderationOn = () => key() !== null;

export async function isModerator() {
  const secret = key();
  const [expires, signature] = ((await cookies()).get(COOKIE)?.value ?? "").split(".");
  if (!secret || !expires || !signature || Number(expires) < Date.now()) return false;
  return same(signature, token(expires, secret));
}

export async function signInModerator(attempt: string) {
  const secret = key();
  // Signing both first hides their length.
  if (!secret || !same(sign("key", attempt), sign("key", secret))) return false;
  const expires = String(Date.now() + HOURS * 3_600_000);
  (await cookies()).set(COOKIE, `${expires}.${token(expires, secret)}`, {
    httpOnly: true,
    secure: secureCookies(),
    sameSite: "strict",
    path: "/moderate",
    maxAge: HOURS * 3600,
  });
  return true;
}
