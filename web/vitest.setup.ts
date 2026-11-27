import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach, vi } from "vitest";

afterEach(() => cleanup());

// jsdom has no matchMedia. GSAP's ScrollTrigger needs one when it registers; by default nothing
// matches, so the motion layer stays still in tests (a test that needs a match replaces this).
if (typeof window !== "undefined" && typeof window.matchMedia !== "function") {
  window.matchMedia = ((query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia;
}

// `server-only` throws when imported outside a React Server environment; tests run server modules directly.
vi.mock("server-only", () => ({}));

// Every render gets the English messages (docs/web/SPEC-web-i18n.md). A test that needs Thai passes
// its own wrapper: render(ui, { wrapper: intlWrapper("th") }) from src/test/intl.tsx.
vi.mock("@testing-library/react", async (importOriginal) => {
  const rtl = await importOriginal<typeof import("@testing-library/react")>();
  const { intlWrapper } = await import("./src/test/intl");
  const english = intlWrapper("en");
  // Same signature as RTL's render; only the default wrapper changes.
  const render = ((ui: Parameters<typeof rtl.render>[0], options?: object) =>
    rtl.render(ui, { wrapper: english, ...options })) as unknown as typeof rtl.render;
  return { ...rtl, render };
});

// Async Server Components call getTranslations() / getLocale(), which need a request. Tests run
// them directly, so these answer from the message files: English, or Thai when a test sets
// `globalThis.__testLocale = "th"` (and resets it afterwards).
vi.mock("next-intl/server", async () => {
  const { createTranslator } = await import("next-intl");
  const { default: en } = await import("./messages/en.json");
  const { default: th } = await import("./messages/th.json");
  const current = () => (globalThis as { __testLocale?: "en" | "th" }).__testLocale ?? "en";
  return {
    getLocale: async () => current(),
    getTranslations: async (arg?: string | { locale?: "en" | "th"; namespace?: string }) => {
      const options = typeof arg === "string" ? { namespace: arg } : (arg ?? {});
      const locale = options.locale ?? current();
      return createTranslator({
        locale,
        messages: locale === "th" ? th : en,
        namespace: options.namespace as never,
        timeZone: "UTC",
      });
    },
  };
});
