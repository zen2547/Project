import { expect, test, type Page } from "@playwright/test";

// SPEC-web-motion: the card → Movie page transition and the anchor scroll, against the real API and
// seed data. The seed has no backdrop photos, so the backdrop band itself is not covered here.

type VtWindow = Window & { __vt?: { calls: number; poster: string[]; title: string[] } };

/** Records what the page names at the moment something starts a view transition. */
async function spyOnViewTransitions(page: Page) {
  await page.evaluate(() => {
    const w = window as VtWindow;
    w.__vt = { calls: 0, poster: [], title: [] };
    const start = document.startViewTransition?.bind(document);
    if (!start) return;
    document.startViewTransition = ((arg?: unknown) => {
      const vt = w.__vt!;
      vt.calls += 1;
      const names = (selector: string) =>
        Array.from(document.querySelectorAll<HTMLElement>(selector))
          .map((el) => el.style.viewTransitionName)
          .filter(Boolean);
      vt.poster.push(...names("[data-vt-poster]"));
      vt.title.push(...names("[data-vt-title]"));
      return start(arg as never);
    }) as typeof document.startViewTransition;
  });
}

for (const reduced of [false, true]) {
  test.describe(`Opening a Movie from Browse, ${reduced ? "reduced motion" : "full motion"}`, () => {
    test.use({ reducedMotion: reduced ? "reduce" : "no-preference" });

    test("clicking a poster opens its Movie page", async ({ page, browserName }) => {
      test.skip(browserName !== "chromium", "View Transitions are checked in Chromium");
      await page.goto("/movies?q=inception");
      const card = page.getByRole("link", { name: /^Inception/ }).first();
      await expect(card).toBeVisible();
      await page.waitForLoadState("networkidle");
      expect(await page.evaluate(() => typeof document.startViewTransition)).toBe("function");
      await spyOnViewTransitions(page);

      await card.locator("[data-vt-poster]").click();
      await expect(page).toHaveURL(/\/movies\/\d+$/);
      await expect(page.getByRole("heading", { name: "Inception", level: 1 })).toBeVisible();
      const id = new URL(page.url()).pathname.split("/").pop();

      const vt = await page.evaluate(() => (window as VtWindow).__vt!);
      if (reduced) {
        // Nothing is named and nothing animates.
        expect(vt.poster).toEqual([]);
        expect(vt.title).toEqual([]);
      } else {
        // The clicked card's poster and title carried the Movie's names when the transition started.
        expect(vt.calls).toBeGreaterThan(0);
        expect(vt.poster).toEqual([`poster-${id}`]);
        expect(vt.title).toEqual([`title-${id}`]);
      }
      // Whatever happened, the names are gone again soon after.
      await expect
        .poll(() => page.evaluate(() => document.querySelectorAll("[data-vt-poster][style*='view-transition-name']").length))
        .toBe(0);
    });
  });
}

test.describe("Anchors land below the sticky header", () => {
  for (const reduced of [false, true]) {
    test(`#trailer, ${reduced ? "reduced" : "full"} motion`, async ({ page }) => {
      await page.emulateMedia({ reducedMotion: reduced ? "reduce" : "no-preference" });
      await page.goto("/movies?q=inception");
      await page
        .getByRole("link", { name: /^Inception/ })
        .first()
        .click();
      await expect(page.getByRole("heading", { name: "Inception", level: 1 })).toBeVisible();
      await page.waitForLoadState("networkidle");
      const path = new URL(page.url()).pathname;

      // A same-page #link (the Movie page has none of its own, so add one the way a hero link would).
      await page.evaluate(() => {
        const a = document.createElement("a");
        a.href = "#trailer";
        a.textContent = "Jump to trailer";
        document.querySelector("#main")!.prepend(a);
      });
      await page.getByRole("link", { name: "Jump to trailer" }).click();
      const heading = page.getByRole("heading", { name: "Trailer", level: 2 });
      await expect.poll(async () => Math.round((await heading.boundingBox())!.y)).toBeGreaterThanOrEqual(50);
      await expect.poll(async () => Math.round((await heading.boundingBox())!.y)).toBeLessThanOrEqual(100);

      // Arriving from another page with the hash in the URL lands there too.
      await page.goto("/movies");
      await page.goto(`${path}#trailer`);
      await expect.poll(async () => Math.round((await heading.boundingBox())!.y)).toBeGreaterThanOrEqual(50);
      await expect.poll(async () => Math.round((await heading.boundingBox())!.y)).toBeLessThanOrEqual(100);
    });
  }
});
