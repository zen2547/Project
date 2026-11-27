import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach, vi } from "vitest";

afterEach(() => cleanup());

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
