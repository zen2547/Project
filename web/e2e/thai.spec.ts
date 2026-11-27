import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

// docs/web/SPEC-web-i18n.md → Tests (Playwright): a Thai browser lands on /th, the switch keeps the
// page and sticks, and the Thai pages pass axe. Runs against the same seeded API as main-flow.spec.ts.

async function expectNoSeriousAxeViolations(page: Page) {
  // Check from the top: the sticky header overlapping content mid-scroll makes axe report false target-size hits.
  await page.evaluate(() => window.scrollTo(0, 0));
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
    .analyze();
  const serious = results.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
  expect(
    serious.map((v) => `${v.id}: ${v.help} → ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`),
  ).toEqual([]);
}

test.describe("a Thai browser", () => {
  // Sends `Accept-Language: th-TH`, which is what a Thai phone does on its first visit.
  test.use({ locale: "th-TH" });

  test("lands on /th with Thai navigation", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveURL(/\/th$/);
    await expect(page.locator("html")).toHaveAttribute("lang", "th");
    // The header switch shows the other language; the logo link is named in Thai (both viewports).
    await expect(page.getByRole("button", { name: "Switch to English" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Lumen หน้าแรก" }).first()).toBeVisible();
    await expect(page.getByRole("heading", { name: "คะแนนสูงสุด", exact: true })).toBeVisible();
    // Links stay in Thai.
    await expect(page.locator('main a[href^="/th/movies/"]').first()).toBeVisible();
    // No English UI text on the page (the brand and Movie data aside).
    await expect(page.getByRole("heading", { name: "Top rated" })).toHaveCount(0);
    const desktop = (page.viewportSize()?.width ?? 0) >= 768;
    if (desktop) await expect(page.getByRole("link", { name: "เลือกดู", exact: true })).toBeVisible();
  });

  test("the switch goes to English on the same page and sticks after a reload", async ({ page }) => {
    await page.goto("/th/about");
    await expect(page.getByRole("heading", { name: "เกี่ยวกับ Lumen", level: 1 })).toBeVisible();

    await page.getByRole("button", { name: "Switch to English" }).click();
    await expect(page).toHaveURL(/\/about$/);
    await expect(page).not.toHaveURL(/\/th\//);
    await expect(page.getByRole("heading", { name: "About Lumen", level: 1 })).toBeVisible();
    await expect(page.locator("html")).toHaveAttribute("lang", "en");

    // NEXT_LOCALE now says English, so the Thai Accept-Language no longer redirects.
    await page.reload();
    await expect(page).toHaveURL(/\/about$/);
    await expect(page.getByRole("heading", { name: "About Lumen", level: 1 })).toBeVisible();
    await page.goto("/");
    await expect(page).toHaveURL(/\/$/);
    await expect(page).not.toHaveURL(/\/th/);

    // And back to Thai with the same switch.
    await page.getByRole("button", { name: "เปลี่ยนเป็นภาษาไทย" }).click();
    await expect(page).toHaveURL(/\/th$/);
  });

  test("Thai pages have no serious accessibility violations", async ({ page }) => {
    await page.goto("/th");
    await page.waitForLoadState("networkidle");
    await expect(page.getByRole("heading", { name: "คะแนนสูงสุด", exact: true })).toBeVisible();
    await expectNoSeriousAxeViolations(page);

    // A Movie page, reached the way a visitor would.
    await page.goto("/th/movies?q=inception");
    await page
      .getByRole("link", { name: /^Inception/ })
      .first()
      .click();
    await expect(page).toHaveURL(/\/th\/movies\/\d+$/);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.getByRole("heading", { name: "รีวิว", level: 2, exact: true })).toBeVisible();
    // Where to watch in Thai: the section, and a service link named in Thai.
    await expect(page.getByRole("heading", { name: "ดูได้ที่ไหน", level: 2 })).toBeVisible();
    await expect(page.getByRole("link", { name: /^ค้นหา .+ บน Netflix$/ })).toBeVisible();
    await expectNoSeriousAxeViolations(page);

    // The switch keeps the Movie.
    const thaiPath = new URL(page.url()).pathname;
    await page.getByRole("button", { name: "Switch to English" }).click();
    await expect(page).toHaveURL(new RegExp(`${thaiPath.replace(/^\/th/, "")}$`));
    await expect(page.getByRole("heading", { name: "Reviews", level: 2, exact: true })).toBeVisible();
  });
});

test("an English browser stays on the English URLs", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveURL(/\/$/);
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.getByRole("button", { name: "เปลี่ยนเป็นภาษาไทย" })).toBeVisible();
});
