import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { vi } from "vitest";
import { intlWrapper } from "@/test/intl";

const replace = vi.fn<(href: string, options: { locale: string }) => void>();
vi.mock("@/i18n/navigation", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/i18n/navigation")>()),
  useRouter: () => ({ replace }),
}));

const { LanguageSwitch, currentPath } = await import("./language-switch");

describe("LanguageSwitch (SPEC-web-i18n)", () => {
  beforeEach(() => replace.mockClear());

  it("offers Thai on English pages and keeps the page and its query", async () => {
    window.history.pushState({}, "", "/movies?genreId=3");
    render(<LanguageSwitch />);
    const button = screen.getByRole("button", { name: "เปลี่ยนเป็นภาษาไทย" });
    expect(button).toHaveTextContent("ไทย");
    expect(button).toHaveAttribute("lang", "th");
    await userEvent.click(button);
    expect(replace).toHaveBeenCalledWith("/movies?genreId=3", { locale: "th" });
  });

  it("offers English on Thai pages", async () => {
    window.history.pushState({}, "", "/th/movies/4");
    render(<LanguageSwitch />, { wrapper: intlWrapper("th") });
    await userEvent.click(screen.getByRole("button", { name: "Switch to English" }));
    expect(replace).toHaveBeenCalledWith("/movies/4", { locale: "en" });
  });

  it("strips only a real /th prefix", () => {
    expect(currentPath({ pathname: "/th", search: "" })).toBe("/");
    expect(currentPath({ pathname: "/thriller", search: "" })).toBe("/thriller");
    expect(currentPath({ pathname: "/th/me/watchlist", search: "?page=2" })).toBe("/me/watchlist?page=2");
  });
});
