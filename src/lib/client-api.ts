import type { Side } from "@/db/schema";
import type { Card, LiveTally } from "./debates";

export class ApiError extends Error {}

async function call<T>(path: string, method = "GET", body?: object): Promise<T> {
  const response = await fetch(path, {
    method,
    headers: body && { "Content-Type": "application/json" },
    body: body && JSON.stringify(body),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new ApiError(data.error ?? "Something went wrong. Try again.");
  return data as T;
}

/** Tries again after a dropped connection, but not after a clear no from the server. */
async function persist<T>(attempt: () => Promise<T>): Promise<T> {
  for (let wait = 400; ; wait *= 3) {
    try {
      return await attempt();
    } catch (error) {
      if (error instanceof ApiError) throw error;
      if (wait > 4000) throw new ApiError("You seem to be offline. That didn’t count.");
      await new Promise((resolve) => setTimeout(resolve, wait));
    }
  }
}

// Changes go one at a time. The first one is what hands this browser its voter id, so two at once
// would hand out two, and an undo must never overtake its vote.
let line: Promise<unknown> = Promise.resolve();
function inOrder<T>(job: () => Promise<T>): Promise<T> {
  const result = line.then(job, job);
  line = result.catch(() => {});
  return result;
}

const change = <T>(path: string, method: string, body: object) =>
  inOrder(() => persist(() => call<T>(path, method, body)));

export const sendVote = (id: string, side: Side) =>
  change<{ tally: LiveTally }>("/api/votes", "POST", { id, side }).then((r) => r.tally);

export const undoVote = (id: string) =>
  change<{ tally: LiveTally }>("/api/votes", "DELETE", { id }).then((r) => r.tally);

export const sendReport = (id: string) => change("/api/reports", "POST", { id });

export const fetchCards = (not: string[]) =>
  inOrder(() => call<{ cards: Card[] }>(`/api/deck?not=${not.join(",")}`)).then((r) => r.cards);

export const fetchTally = (id: string) =>
  call<{ tally: LiveTally }>(`/api/tally?id=${id}`).then((r) => r.tally);
