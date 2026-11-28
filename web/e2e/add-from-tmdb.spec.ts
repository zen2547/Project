import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { FAKE_FILMS } from "./fake-tmdb.mjs";

// SPEC-add-from-tmdb → Success Criteria: a signed-in Member searches for a film that only the (fake)
// TMDB has, adds it with one button and lands on its Movie page. start-api.mjs points the API at
// e2e/fake-tmdb.mjs, so the real TMDB is never called. One film per project: the first add makes it
// part of the shared database.

async function expectNoSeriousAxeViolations(page: Page) {
  await page.evaluate(() => window.scrollTo(0, 0));
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
    .analyze();
  const serious = results.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
  expect(
    serious.map((v) => `${v.id}: ${v.help} → ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`),
  ).toEqual([]);
}

test("a Member adds a film from TMDB while searching and lands on its Movie page", async ({ page }, testInfo) => {
  const film = testInfo.project.name === "mobile" ? FAKE_FILMS.mobile : FAKE_FILMS.desktop;
  const search = `/movies?q=${encodeURIComponent(film.title)}`;
  const id = `${Date.now()}-${Math.floor(Math.random() * 1e6)}`;

  // A Guest sees the Sign in line and never the button.
  await page.goto(search);
  const main = page.locator("#main");
  await expect(main.getByText("Sign in to add films from TMDB")).toBeVisible();
  await expect(page.getByRole("button", { name: /Add to Lumen/ })).toHaveCount(0);

  // Sign up from the line: the Member comes back to this search.
  await main.getByRole("link", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/sign-in\?returnTo=/);
  await page.getByRole("link", { name: "Create an account" }).click();
  await expect(page.getByRole("heading", { name: "Create your account", level: 1 })).toBeVisible();
  await page.waitForLoadState("networkidle");
  await page.getByLabel("Email").filter({ visible: true }).fill(`e2e-tmdb-${id}@example.test`);
  await page.getByLabel("Password", { exact: true }).filter({ visible: true }).fill(`e2e-pass-${id}`);
  await page.getByLabel("Display Name").filter({ visible: true }).fill(`E2E ${id.slice(-6)}`);
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL(/\/movies\?q=/);

  // Lumen has nothing, so TMDB's matches lead, with the film's year.
  await expect(page.getByRole("heading", { name: "Not in Lumen yet. Here's what TMDB has:", level: 2 })).toBeVisible();
  await expect(page.getByText(String(film.year), { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: `Add to Lumen: ${film.title}` })).toBeVisible();
  await expectNoSeriousAxeViolations(page);

  // The same page in Thai.
  await page.goto(`/th${search}`);
  await expect(page.getByRole("heading", { name: "ยังไม่มีใน Lumen นี่คือสิ่งที่ TMDB มี:", level: 2 })).toBeVisible();
  await expect(page.getByRole("button", { name: /เพิ่มเข้า Lumen/ })).toBeVisible();
  await expectNoSeriousAxeViolations(page);

  // One press adds it and the Member stays on the search (to add more): the button becomes an
  // "Added" link to the new Movie page, which has everything the Import brings.
  // (Visiting /th made Thai the remembered language, so switch back with the header switch.)
  await page.getByRole("button", { name: "Switch to English" }).click();
  await expect(page).toHaveURL(/\/movies\?q=/);
  await expect(page).not.toHaveURL(/\/th\//);
  await page.getByRole("button", { name: `Add to Lumen: ${film.title}` }).click();
  // The card turns into a link to the film ("Added", or "In Lumen" once the section re-renders).
  await expect(page.getByRole("button", { name: `Add to Lumen: ${film.title}` })).toHaveCount(0);
  const added = page.getByRole("link", { name: new RegExp(`(Added: ${film.title}|${film.title}.*In Lumen)`) });
  await expect(added).toBeVisible();
  await expect(page).toHaveURL(/\/movies\?q=/);
  await added.click();
  await expect(page).toHaveURL(/\/movies\/\d+$/);
  await expect(page.getByRole("heading", { name: film.title, level: 1 })).toBeVisible();
  await expect(page.getByText("Jon Vale").first()).toBeVisible();
  await expect(page.getByRole("link", { name: `Search for ${film.title} on Netflix` })).toBeVisible();
  const moviePath = new URL(page.url()).pathname;

  // Searching again shows it as a link into Lumen, not a button. (The Lumen results refresh in the
  // background, so the first search after adding may still lead with the TMDB section.)
  await page.goto(search);
  await expect(
    page.getByRole("heading", { name: /^(More from TMDB|Not in Lumen yet\. Here's what TMDB has:)$/, level: 2 }),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: /Add to Lumen/ })).toHaveCount(0);
  await expect(page.getByRole("link", { name: /In Lumen/ })).toHaveAttribute("href", moviePath);
});
