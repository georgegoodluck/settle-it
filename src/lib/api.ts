import "server-only";
import { z } from "zod";
import { appUrl } from "./url";

export const uuid = z.uuid();

export const problem = (status: number, message: string) =>
  Response.json({ error: message }, { status });

/** Reads a JSON body sent by our own pages. Other sites can't send this content type unasked. */
export async function readBody<T>(request: Request, shape: z.ZodType<T>): Promise<T | null> {
  if (!request.headers.get("content-type")?.startsWith("application/json")) return null;
  const site = request.headers.get("sec-fetch-site");
  if (site && site !== "same-origin") return null;
  const origin = request.headers.get("origin");
  if (origin && origin !== new URL(request.url).origin && origin !== new URL(appUrl()).origin)
    return null;
  const parsed = shape.safeParse(await request.json().catch(() => null));
  return parsed.success ? parsed.data : null;
}
