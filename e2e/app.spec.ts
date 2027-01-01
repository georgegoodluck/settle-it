import { randomInt, randomUUID } from "node:crypto";
import { type Browser, expect, type Page, test } from "@playwright/test";

/** Each visitor gets an address of their own, so tests never share a rate limit. */
async function visitor(browser: Browser) {
  const ip = Array.from({ length: 4 }, () => randomInt(255)).join(".");
  const context = await browser.newContext({ extraHTTPHeaders: { "x-forwarded-for": ip } });
  const page = await context.newPage();
  page.on("pageerror", (error) => {
    throw error;
  });
  return page;
}

const card = (page: Page) => page.locator("article[data-place=top]:not([data-exit])");
const percent = (page: Page, side: string) =>
  page.locator("dl > div", { hasText: side }).locator("dd");

async function swipe(page: Page, distance: number) {
  await card(page).hover();
  const box = (await card(page).boundingBox())!;
  const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + distance, y, { steps: 8 });
  // Holding still first makes this a drag and not a flick.
  await page.waitForTimeout(150);
  await page.mouse.up();
}

async function startArgument(page: Page, question = `Is ${randomUUID().slice(0, 6)} a fair name?`) {
  await page.goto("/new");
  await page.getByLabel("What’s the argument?").fill(question);
  await page.getByLabel("One side").fill("Fair");
  await page.getByLabel("The other").fill("Unfair");
  await page.getByLabel("I’m on this side").first().check();
  await page.getByRole("button", { name: "Let strangers decide" }).click();
  await expect(page).toHaveURL(/\/a\//);
  return page.url();
}

test("swipe, see the score, undo, and swipe the other way @phone", async ({ browser }) => {
  const page = await visitor(browser);
  await page.goto("/");
  const question = await card(page).locator("h2").textContent();
  await swipe(page, 40);
  await expect(card(page).locator("h2")).toHaveText(question!);
  await swipe(page, 170);
  await expect(page.getByText("You’re here")).toBeVisible();
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(card(page).locator("h2")).toHaveText(question!);
  await swipe(page, -170);
  await expect(page.getByText("You’re here")).toBeVisible();
  // The next card comes by itself.
  await expect(card(page).locator("h2")).not.toHaveText(question!);
});

test("arrow keys vote and skip", async ({ browser }) => {
  const page = await visitor(browser);
  await page.goto("/");
  const first = await card(page).locator("h2").textContent();
  await page.keyboard.press("ArrowUp");
  await expect(card(page).locator("h2")).not.toHaveText(first!);
  await page.keyboard.press("ArrowLeft");
  await expect(page.getByText("You’re here")).toBeVisible();
});

test("voted cards don’t come back after a reload", async ({ browser }) => {
  const page = await visitor(browser);
  await page.goto("/");
  const question = (await card(page).locator("h2").textContent())!;
  await swipe(page, 170);
  await expect(percent(page, "You’re here")).toContainText("%");
  for (let i = 0; i < 3; i++) {
    await page.reload();
    await expect(card(page)).toBeVisible();
    await expect(page.getByText(question)).toHaveCount(0);
  }
});

test("an argument goes from asker to strangers and the score moves live @phone", async ({
  browser,
}) => {
  const [asker, one, two] = await Promise.all([1, 2, 3].map(() => visitor(browser)));
  const link = await startArgument(asker!);
  await expect(asker!.getByText("This one is yours")).toBeVisible();

  await one!.goto(link);
  await swipe(one!, -170);
  await expect(percent(asker!, "Unfair")).toHaveText("0%");
  await two!.goto(link);
  await two!.getByRole("button", { name: "Unfair" }).click();
  await expect(percent(asker!, "Unfair")).toHaveText("50%");
  await expect(percent(one!, "Unfair")).toHaveText("50%");
  await expect(asker!.getByText("2 votes, 24 hr left")).toBeVisible();

  await asker!.goto("/mine");
  await asker!.getByText("Remove", { exact: true }).click();
  await asker!.getByRole("button", { name: "Delete it" }).click();
  await expect(asker!.getByText("You haven’t started an argument yet")).toBeVisible();
  expect((await one!.goto(link))!.status()).toBe(404);
});

test("a refused argument keeps what was typed", async ({ browser }) => {
  const page = await visitor(browser);
  await page.goto("/new");
  await page.getByLabel("What’s the argument?").fill("Is spam.com good?");
  await page.getByLabel("One side").fill("Yes");
  await page.getByLabel("The other").fill("yes");
  await page.getByLabel("I’m on this side").last().check();
  await page.getByLabel("1 week").check({ force: true });
  await page.getByRole("button", { name: "Let strangers decide" }).click();
  await expect(page.getByText("Leave out links.")).toBeVisible();
  await expect(page.getByLabel("What’s the argument?")).toHaveValue("Is spam.com good?");
  await expect(page.getByLabel("1 week")).toBeChecked();
  await expect(page.getByLabel("I’m on this side").last()).toBeChecked();
});

test("three reports hide an argument until a moderator keeps it", async ({ browser }) => {
  const asker = await visitor(browser);
  const question = `Is ${randomUUID().slice(0, 6)} worth reporting?`;
  const link = await startArgument(asker, question);
  for (let i = 0; i < 3; i++) {
    const page = await visitor(browser);
    await page.goto(link);
    await page.getByRole("button", { name: "Report" }).click();
    await expect(page.getByText("Reported. Thank you.")).toBeVisible();
  }
  await asker.goto(link);
  await expect(asker.getByRole("heading", { name: "On hold" })).toBeVisible();

  const moderator = await visitor(browser);
  await moderator.goto("/moderate");
  await moderator.getByLabel("Moderator key").fill("wrong");
  await moderator.getByRole("button", { name: "Sign in" }).click();
  await expect(moderator.getByText("That key didn’t work.")).toBeVisible();
  await moderator
    .getByLabel("Moderator key")
    .fill(process.env.MODERATOR_KEY ?? "local-moderator-key");
  await moderator.getByRole("button", { name: "Sign in" }).click();
  await moderator
    .getByRole("listitem")
    .filter({ hasText: question })
    .getByRole("button", { name: "Keep it" })
    .click();
  await expect(moderator.getByText(question)).toHaveCount(0);
  await asker.reload();
  await expect(asker.getByText("This one is yours")).toBeVisible();
});

test("a dropped connection retries the vote", async ({ browser }) => {
  const page = await visitor(browser);
  await page.goto("/");
  let failures = 0;
  await page.route("**/api/votes", (route) =>
    failures++ < 1 ? route.abort("connectionreset") : route.continue(),
  );
  await swipe(page, 170);
  await expect(percent(page, "You’re here")).toContainText("%");
  expect(failures).toBeGreaterThan(1);
});

test("other sites can’t vote or guess their way in", async ({ request }) => {
  const id = randomUUID();
  const post = (options: object) => request.post("/api/votes", options);
  const data = { id, side: "a" };
  const status = async (options: object) => (await post(options)).status();
  expect(await status({ data, headers: { origin: "https://evil.example" } })).toBe(400);
  expect(await status({ data, headers: { "sec-fetch-site": "cross-site" } })).toBe(400);
  expect(await status({ form: data })).toBe(400);
  expect(await status({ data: { id, side: "c" } })).toBe(400);
  expect(await status({ data })).toBe(404);
});

test("share pictures are drawn in both shapes", async ({ request }) => {
  for (const shape of ["wide", "tall"]) {
    const response = await request.get(`/a/cereal/card?shape=${shape}`);
    expect(response.headers()["content-type"]).toBe("image/png");
  }
});

test("every question fits its card, even in a short window", async ({ browser }) => {
  const page = await visitor(browser);
  const link = await startArgument(
    page,
    `Friend ${randomUUID().slice(0, 6)} splits a taxi with two others and gets out first. Should they still be paying a full third of it?`,
  );
  const other = await visitor(browser);
  for (const [width, height] of [
    [1225, 580],
    [320, 568],
    [844, 390],
    [390, 844],
  ] as const) {
    await other.setViewportSize({ width, height });
    for (const path of ["/", link, "/a/spoiler", "/a/laundry", "/a/early", "/a/jollof"]) {
      await other.goto(path);
      const spill = await card(other).evaluate((el) => {
        const [question, hint] = el.children;
        return question!.getBoundingClientRect().bottom - hint!.getBoundingClientRect().top;
      });
      expect(spill, `${path} at ${width}x${height}`).toBeLessThanOrEqual(0);
    }
  }
});

test("shared links carry a preview of their own", async ({ request }) => {
  const picture = async (path: string) => {
    const html = await (await request.get(path)).text();
    expect(html).toMatch(/property="og:title"/);
    expect(html).toMatch(/property="og:description"/);
    return html.match(/property="og:image" content="([^"]+)"/)![1]!.replaceAll("&amp;", "&");
  };
  const home = await picture("/");
  expect(home).toContain("opengraph-image");
  expect(await picture("/a/cereal")).toContain("/a/cereal/card");
  const response = await request.get(new URL(home).pathname);
  expect(response.headers()["content-type"]).toBe("image/png");
});
