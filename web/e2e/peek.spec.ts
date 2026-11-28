import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

// SPEC-web-motion, 6: the hover peek on Home rows. Mouse and keyboard only, so desktop project only.

test.beforeEach(({}, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "The peek is for a fine pointer");
});

async function openHome(page: Page) {
  await page.goto("/");
  const row = page.getByRole("list", { name: "Top rated, scrolls sideways" });
  await expect(row.getByRole("link").first()).toBeVisible();
  await page.waitForLoadState("networkidle");
  return row;
}

const peekOf = (page: Page) => page.getByRole("group", { name: /^Quick look: / });

test("hovering a Home card opens a peek with its title and Open, and Open lands on the Movie page", async ({
  page,
}) => {
  const row = await openHome(page);
  const card = row.getByRole("link").first();
  await card.hover();
  const peek = peekOf(page);
  await expect(peek).toBeVisible();
  await expect(peek.getByRole("heading", { level: 3 })).toBeVisible();
  const open = peek.getByRole("link", { name: /^Open / });
  await expect(open).toBeVisible();
  // The details arrive after it opened (rating, facts, a Guest's Sign in link for the Watchlist).
  await expect(peek.getByRole("link", { name: /^Sign in to add / })).toBeVisible();

  // It floats over the row without moving the cards under it.
  const box = (await peek.boundingBox())!;
  expect(box.width).toBeGreaterThanOrEqual(279);
  expect(box.width).toBeLessThanOrEqual(341);

  await open.click();
  await expect(page).toHaveURL(/\/movies\/\d+$/);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
});

test("Tab opens it at once, Tab continues into it, Escape returns to the card", async ({ page }) => {
  const row = await openHome(page);
  await page.getByRole("link", { name: /^See all Top rated/ }).focus();
  await page.keyboard.press("Tab");
  const first = row.getByRole("link").first();
  await expect(first).toBeFocused();
  const peek = peekOf(page);
  await expect(peek).toBeVisible();

  await page.keyboard.press("Tab");
  await expect(peek.getByRole("link", { name: /^Sign in to add / })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(peek).toHaveCount(0);
  await expect(first).toBeFocused();
  // It does not reopen by itself.
  await page.waitForTimeout(600);
  await expect(peek).toHaveCount(0);
});

test("Home has no serious accessibility violations with a peek open", async ({ page }) => {
  const row = await openHome(page);
  await row.getByRole("link").first().hover();
  const peek = peekOf(page);
  await expect(peek.getByRole("link", { name: /^Sign in to add / })).toBeVisible();
  // Let its open animation finish: axe reads contrast from final colours.
  await expect.poll(async () => peek.evaluate((el) => getComputedStyle(el).opacity)).toBe("1");
  await page.waitForTimeout(700);
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
    .analyze();
  const serious = results.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
  expect(
    serious.map((v) => `${v.id}: ${v.help} → ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`),
  ).toEqual([]);
});
