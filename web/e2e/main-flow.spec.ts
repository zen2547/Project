import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

// T28: the main flow from docs/ux/flows.md (A + B + C) against the real API and seed data.
// A fresh Member is created each run (sign-up flow), so the run doesn't depend on seed passwords.

const member = () => {
  const id = `${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
  return { email: `e2e-${id}@example.test`, password: `e2e-pass-${id}`, displayName: `E2E ${id.slice(-6)}` };
};

async function expectNoSeriousAxeViolations(page: Page) {
  // Check from the top: the sticky header overlapping content mid-scroll makes axe report false target-size hits.
  await page.evaluate(() => window.scrollTo(0, 0));
  // Sections rise in as they are scrolled to (opacity 0 → 1 over ~1s): axe reads contrast from the
  // final colours, so let any reveal in flight finish first (sections not yet reached sit at
  // exactly 0 until scrolled to, and axe skips invisible text).
  await page.waitForFunction(() =>
    Array.from(document.querySelectorAll<HTMLElement>("[data-reveal] [style*='opacity']")).every((el) => {
      const opacity = Number(el.style.opacity);
      return Number.isNaN(opacity) || opacity === 0 || opacity >= 1;
    }),
  );
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
    .analyze();
  const serious = results.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
  expect(
    serious.map((v) => `${v.id}: ${v.help} → ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`),
  ).toEqual([]);
}

test("Guest browses, signs up from a Movie, uses the Watchlist, reviews and signs out", async ({ page }) => {
  const m = member();

  // Flow A: Browse → search → Movie
  await page.goto("/movies");
  await expect(page.getByRole("heading", { name: "Browse Movies", level: 1 })).toBeVisible();
  const search = page
    .getByRole("searchbox", { name: /Search Movies by title|Title/ })
    .filter({ visible: true })
    .first();
  await search.fill("inception");
  await search.press("Enter");
  await expect(page).toHaveURL(/\/movies\?q=inception/);
  await page
    .getByRole("link", { name: /^Inception/ })
    .first()
    .click();
  await expect(page.getByRole("heading", { name: "Inception", level: 1 })).toBeVisible();
  const moviePath = new URL(page.url()).pathname;

  // Where to watch: each service is a link named for the Movie and the service, opening a new tab.
  const netflix = page.getByRole("link", { name: "Search for Inception on Netflix" });
  await expect(netflix).toBeVisible();
  await expect(netflix).toHaveAttribute("target", "_blank");
  await expect(netflix).toHaveAttribute("rel", /noopener/);

  // Flow B: a Guest presses + Watchlist → Sign in → Create an account → back on the Movie, nothing added
  await page.getByRole("button", { name: "Watchlist", exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`/sign-in\\?returnTo=${encodeURIComponent(moviePath)}`));
  await page.getByRole("link", { name: "Create an account" }).click();
  await expect(page.getByRole("heading", { name: "Create your account", level: 1 })).toBeVisible();
  await page.getByLabel("Email").filter({ visible: true }).fill(m.email);
  await page.getByLabel("Password", { exact: true }).filter({ visible: true }).fill(m.password);
  await page.getByLabel("Display Name").filter({ visible: true }).fill(m.displayName);
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL(new RegExp(`${moviePath}$`));
  const watchlist = page.getByRole("button", { name: "Watchlist", exact: true });
  await expect(watchlist).toHaveAttribute("aria-pressed", "false");

  // The tokens never reach JavaScript (httpOnly cookies, ADR 0002)
  expect(await page.evaluate(() => document.cookie)).not.toMatch(/rr_access|rr_refresh/);

  // Add to the Watchlist
  await watchlist.click();
  await expect(page.getByRole("button", { name: "In Watchlist" })).toHaveAttribute("aria-pressed", "true");

  // Flow C: write a Review → Watched turns on, the Review shows
  const countBefore = await reviewCount(page);
  await page.getByRole("radio", { name: "Score 9 of 10" }).check({ force: true });
  await page.getByLabel("Comment (optional)").fill("Rewatched it for the end-to-end test.");
  await page.getByRole("button", { name: "Post Review" }).click();
  await expect(page.getByRole("heading", { name: "Your Review" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Watched", exact: true })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect.poll(() => reviewCount(page)).toBe(countBefore + 1);

  await expectNoSeriousAxeViolations(page);

  // Home opens on the Member's Watchlist (SPEC-web-home → Hero)
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "From your Watchlist", level: 2 })).toBeVisible();
  await expect(
    page
      .getByRole("region", { name: "Featured Movies" })
      .getByRole("heading", { name: "Inception", level: 3 }),
  ).toBeVisible();

  // My Reviews lists it; My Watchlist has the Movie
  await page.goto("/me/reviews");
  await expect(page.getByRole("link", { name: /Inception \(2010\)/ })).toBeVisible();
  await expect(
    page.getByText("Rewatched it for the end-to-end test.").filter({ visible: true }),
  ).toBeVisible();
  await page.goto("/me/watchlist");
  await expect(page.getByRole("button", { name: "Remove Inception" })).toBeVisible();

  // Sign out (desktop menu or mobile sheet)
  const desktop = (page.viewportSize()?.width ?? 0) >= 768;
  if (desktop) {
    await page.getByRole("button", { name: m.displayName }).filter({ visible: true }).click();
    await page.getByRole("menuitem", { name: "Sign out" }).click();
  } else {
    await page.getByRole("button", { name: "Open menu" }).filter({ visible: true }).click();
    await page.getByRole("dialog", { name: "Menu" }).getByRole("button", { name: "Sign out" }).click();
  }
  await expect(page).toHaveURL(/\/$/);
  await page.goto("/me/watchlist");
  await expect(page).toHaveURL(/\/sign-in\?returnTo=%2Fme%2Fwatchlist/);
});

test("public pages have no serious accessibility violations", async ({ page }) => {
  for (const path of [
    "/",
    "/movies",
    "/movies?q=zzzz",
    "/about",
    "/sign-in",
    "/sign-up",
    "/this-page-does-not-exist",
  ]) {
    await page.goto(path);
    await page.waitForLoadState("networkidle");
    await expectNoSeriousAxeViolations(page);
  }

  // Home rows have loaded real cards (not just skeletons)
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Top rated" })).toBeVisible();
  await expect(page.locator('main a[href^="/movies/"]').first()).toBeVisible();
  await expectNoSeriousAxeViolations(page);

  // A Movie page and a Person page, reached the way a visitor would
  await page.goto("/movies?q=inception");
  await page
    .getByRole("link", { name: /^Inception/ })
    .first()
    .click();
  await expect(page.getByRole("heading", { name: "Inception", level: 1 })).toBeVisible();
  await expectNoSeriousAxeViolations(page);
  await page.getByRole("link", { name: "Christopher Nolan" }).first().click();
  await expect(page.getByRole("heading", { name: "Christopher Nolan", level: 1 })).toBeVisible();
  await expectNoSeriousAxeViolations(page);

  // No sideways scrolling on any of these at the current width
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

async function reviewCount(page: Page): Promise<number> {
  const label = await page
    .getByText(/Community Rating .* from \d+ Reviews?/)
    .first()
    .textContent()
    .catch(() => null);
  const match = label?.match(/from (\d+) Review/);
  return match ? Number(match[1]) : 0;
}
