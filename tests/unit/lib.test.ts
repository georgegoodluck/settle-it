import { describe, expect, test } from "vitest";
import { marginOf, rule, shares, timeLeft } from "@/lib/ruling";
import { newArgument, objection, tidy } from "@/lib/words";

const tally = (votesA: number, votesB: number) => ({ votesA, votesB });

describe("shares", () => {
  test.each([
    [0, 0, 50, 50],
    [1, 0, 100, 0],
    [1, 2, 33, 67],
    [999, 1, 99, 1],
    [1, 999, 1, 99],
  ])("%i to %i shows as %i and %i", (votesA, votesB, a, b) => {
    expect(shares(tally(votesA, votesB))).toMatchObject({ a, b });
  });
});

describe("rulings", () => {
  test.each([
    [2, 0, "dismissed"],
    [5, 5, "tie"],
    [51, 49, "narrow"],
    [60, 40, "clear"],
    [9, 1, "landslide"],
  ])("%i to %i is %s", (a, b, margin) => {
    expect(marginOf(tally(a, b))).toBe(margin);
  });

  test("names the winner, and nobody after a tie or too few votes", () => {
    expect(rule({ slug: "x", ...tally(1, 9) }).winner).toBe("b");
    expect(rule({ slug: "x", ...tally(5, 5) }).winner).toBeNull();
    expect(rule({ slug: "x", ...tally(2, 0) }).winner).toBeNull();
  });

  test("keep their words when shared twice", () => {
    expect(rule({ slug: "abc", ...tally(6, 4) })).toEqual(rule({ slug: "abc", ...tally(6, 4) }));
  });
});

test("time left uses the unit people would say", () => {
  const now = new Date("2027-01-01T00:00:00Z");
  const left = (ms: number) => timeLeft(new Date(now.getTime() + ms), now);
  expect(left(0)).toBe("Closed");
  expect(left(30_000)).toBe("1 min left");
  expect(left(24 * 3_600_000)).toBe("24 hr left");
  expect(left(72 * 3_600_000)).toBe("3 days left");
});

describe("words", () => {
  const good = {
    question: "Is it rude to recline your seat?",
    sideA: "Rude",
    sideB: "Fine",
    authorSide: "a",
    hours: "24",
  };
  const problem = (change: object) =>
    newArgument.safeParse({ ...good, ...change }).error?.issues[0]?.path[0];

  test("accept an ordinary argument", () => {
    expect(newArgument.parse(good).hours).toBe(24);
  });

  test.each([
    [{ question: "  " }, "question"],
    [{ question: "a".repeat(121) }, "question"],
    [{ sideA: "a".repeat(19) }, "sideA"],
    [{ sideB: " RUDE " }, "sideB"],
    [{ authorSide: "c" }, "authorSide"],
    [{ hours: "9999" }, "hours"],
  ])("refuse %o", (change, field) => {
    expect(problem(change)).toBe(field);
  });

  test.each([
    "Look at https://spam.example/x",
    "free stuff at spam.xyz now",
    "Is @someone wrong?",
    "Call 0803 555 0199 yes?",
    "Is sh1t a fine word?",
  ])("object to %s", (text) => {
    expect(objection(text)).not.toBeNull();
  });

  test.each([
    "Is Scunthorpe nicer than Grimsby?",
    "Was 1999 to 2005 the best era?",
    "Is 3.5 stars good?",
    "Is an assassin a fair class to pick?",
    "Do cocktails count as dinner?",
  ])("leave %s alone", (text) => {
    expect(objection(text)).toBeNull();
  });

  test("lose hidden characters but keep joined emoji", () => {
    expect(tidy(" a\u202eb\u200b \n c ")).toBe("ab c");
    expect(tidy("👩‍🍳")).toBe("👩‍🍳");
  });
});
