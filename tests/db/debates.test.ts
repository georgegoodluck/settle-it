import { randomUUID } from "node:crypto";
import { afterAll, beforeEach, describe, expect, test } from "vitest";
import { debates } from "@/db/schema";
import {
  byAuthor,
  castVote,
  createDebate,
  deal,
  findDebate,
  moderate,
  moderationQueue,
  readTally,
  recentRulings,
  removeOwn,
  report,
  takeBack,
  voteOf,
} from "@/lib/debates";
import { allowHit } from "@/lib/rate-limit";
import { db, hoursFromNow, makeDebate, pool, reload } from "../helpers";

beforeEach(async () => {
  await db.delete(debates);
});
afterAll(() => pool.end());

const voters = (n: number) => Array.from({ length: n }, () => randomUUID());

describe("voting", () => {
  test("counts 60 people voting at once exactly", async () => {
    const { id } = await makeDebate();
    await Promise.all(voters(60).map((v, i) => castVote(db, id, v, i % 3 === 0 ? "a" : "b")));
    expect(await reload(id)).toMatchObject({ votesA: 20, votesB: 40 });
  });

  test("counts one person tapping 20 times once", async () => {
    const { id } = await makeDebate();
    const voter = randomUUID();
    const results = await Promise.all(
      Array.from({ length: 20 }, () => castVote(db, id, voter, "a")),
    );
    expect(results.filter(Boolean)).toHaveLength(1);
    expect(await reload(id)).toMatchObject({ votesA: 1, votesB: 0 });
  });

  test("is refused when closed, hidden or your own", async () => {
    const author = randomUUID();
    const closed = await makeDebate({ closesAt: hoursFromNow(-1) });
    const held = await makeDebate({ status: "held" });
    const own = await makeDebate({ authorId: author });
    expect(await castVote(db, closed.id, author, "a")).toBeNull();
    expect(await castVote(db, held.id, author, "a")).toBeNull();
    expect(await castVote(db, own.id, author, "a")).toBeNull();
    expect(await castVote(db, randomUUID(), author, "a")).toBeNull();
  });

  test("can be taken back once, then cast again", async () => {
    const { id } = await makeDebate();
    const voter = randomUUID();
    await castVote(db, id, voter, "a");
    const undone = await Promise.all([takeBack(db, id, voter), takeBack(db, id, voter)]);
    expect(undone.filter(Boolean)).toHaveLength(1);
    expect(await castVote(db, id, voter, "b")).toMatchObject({ votesA: 0, votesB: 1 });
    expect(await voteOf(db, id, voter)).toBe("b");
  });

  test("can't be taken back after closing", async () => {
    const { id } = await makeDebate();
    const voter = randomUUID();
    await castVote(db, id, voter, "a");
    await db.update(debates).set({ closesAt: hoursFromNow(-1) });
    expect(await takeBack(db, id, voter)).toBeNull();
    expect(await readTally(db, id)).toMatchObject({ votesA: 1 });
  });
});

describe("the deck", () => {
  test("leaves out everything this voter shouldn't get", async () => {
    const voter = randomUUID();
    const fresh = await makeDebate();
    const voted = await makeDebate();
    const reported = await makeDebate();
    const skipped = await makeDebate();
    await makeDebate({ authorId: voter });
    await makeDebate({ closesAt: hoursFromNow(-1) });
    await makeDebate({ status: "held" });
    await makeDebate({ status: "removed" });
    await castVote(db, voted.id, voter, "a");
    await report(db, reported.id, voter, "net");
    const cards = await deal(db, voter, [skipped.id], 20);
    expect(cards.map((c) => c.id)).toEqual([fresh.id]);
  });

  test("never carries the score", async () => {
    await makeDebate();
    const [card] = await deal(db, null);
    expect(Object.keys(card!).sort()).toEqual(["id", "question", "sideA", "sideB", "slug"]);
  });

  test("deals new arguments ahead of popular old ones most of the time", async () => {
    const fresh = await makeDebate({ authorId: randomUUID() });
    await makeDebate({ votesA: 500, votesB: 500 });
    let first = 0;
    for (let i = 0; i < 60; i++) if ((await deal(db, null, [], 1))[0]!.id === fresh.id) first++;
    expect(first).toBeGreaterThan(45);
  });
});

describe("reports", () => {
  test("from three networks hide an argument, even all at once", async () => {
    const { id } = await makeDebate();
    await Promise.all(voters(3).map((v, i) => report(db, id, v, `net-${i}`)));
    expect((await reload(id)).status).toBe("held");
    expect(await readTally(db, id)).toBeNull();
  });

  test("from one network don't", async () => {
    const { id } = await makeDebate();
    await Promise.all(voters(10).map((v) => report(db, id, v, "same-net")));
    expect((await reload(id)).status).toBe("live");
  });

  test("don't hide an argument a moderator kept", async () => {
    const { id } = await makeDebate();
    await Promise.all(voters(3).map((v, i) => report(db, id, v, `net-${i}`)));
    expect(await moderationQueue(db)).toMatchObject([{ reports: 3, debate: { id } }]);
    await moderate(db, id, "cleared");
    await report(db, id, randomUUID(), "net-9");
    expect((await reload(id)).status).toBe("cleared");
    expect(await moderationQueue(db)).toEqual([]);
  });
});

describe("authors", () => {
  test("post, find and remove only their own", async () => {
    const [author, stranger] = voters(2) as [string, string];
    const slug = await createDebate(db, author, {
      question: "Over or under?",
      sideA: "Over",
      sideB: "Under",
      authorSide: "a",
      hours: 24,
    });
    const debate = (await findDebate(db, slug))!;
    expect(debate.closesAt!.getTime()).toBeGreaterThan(Date.now() + 23 * 3_600_000);
    expect(await byAuthor(db, author)).toHaveLength(1);
    expect(await removeOwn(db, debate.id, stranger)).toBe(false);
    expect(await removeOwn(db, debate.id, author)).toBe(true);
    expect(await findDebate(db, slug)).toBeNull();
  });
});

test("rulings list only closed arguments with enough votes", async () => {
  const past = hoursFromNow(-1);
  const good = await makeDebate({ closesAt: past, votesA: 3, votesB: 1 });
  await makeDebate({ closesAt: past, votesA: 1 });
  await makeDebate({ closesAt: hoursFromNow(1), votesA: 9 });
  await makeDebate({ closesAt: past, votesA: 9, status: "removed" });
  expect((await recentRulings(db)).map((d) => d.id)).toEqual([good.id]);
});

test("a rate limit lets exactly the allowed number through", async () => {
  const key = randomUUID();
  const hits = await Promise.all(Array.from({ length: 25 }, () => allowHit(db, key, 10, 60)));
  expect(hits.filter(Boolean)).toHaveLength(10);
});
