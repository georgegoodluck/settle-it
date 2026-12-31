import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";

/** One secret, many jobs: the purpose keeps a signature made for one from working for another. */
export function sign(purpose: string, value: string) {
  const secret = process.env.APP_SECRET;
  if (!secret || secret.length < 32) throw new Error("APP_SECRET must be at least 32 characters");
  return createHmac("sha256", secret).update(`${purpose}:${value}`).digest("base64url");
}

export function same(a: string, b: string) {
  const [left, right] = [Buffer.from(a), Buffer.from(b)];
  return left.length === right.length && timingSafeEqual(left, right);
}
