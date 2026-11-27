import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { vi } from "vitest";
import { MobileMenu } from "./mobile-menu";
import { ThemeToggle } from "./theme-toggle";

const setTheme = vi.fn<(theme: string) => void>();
let resolvedTheme = "dark";
vi.mock("next-themes", () => ({ useTheme: () => ({ resolvedTheme, setTheme }) }));
vi.mock("@/i18n/navigation", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/i18n/navigation")>()),
  usePathname: () => "/movies/4",
}));

describe("ThemeToggle", () => {
  it("offers the light theme when dark is on, and switches to it", async () => {
    resolvedTheme = "dark";
    render(<ThemeToggle />);
    await userEvent.click(screen.getByRole("button", { name: "Switch to light theme" }));
    expect(setTheme).toHaveBeenCalledWith("light");
  });

  it("offers the dark theme when light is on", () => {
    resolvedTheme = "light";
    render(<ThemeToggle />);
    expect(screen.getByRole("button", { name: "Switch to dark theme" })).toBeInTheDocument();
  });
});

describe("MobileMenu", () => {
  it("opens by keyboard and gives a Guest a Sign in link back to the current page", async () => {
    render(<MobileMenu displayName={null} />);
    const user = userEvent.setup();
    await user.tab();
    expect(screen.getByRole("button", { name: "Open menu" })).toHaveFocus();
    await user.keyboard("{Enter}");
    const dialog = await screen.findByRole("dialog", { name: "Menu" });
    expect(within(dialog).getByRole("link", { name: "Sign in" })).toHaveAttribute(
      "href",
      "/sign-in?returnTo=%2Fmovies%2F4",
    );
    expect(within(dialog).queryByRole("link", { name: "My Watchlist" })).not.toBeInTheDocument();
  });

  it("shows the Member's links and Display Name", async () => {
    render(<MobileMenu displayName="Palm" signOut={<button type="button">Sign out</button>} />);
    await userEvent.click(screen.getByRole("button", { name: "Open menu" }));
    const dialog = await screen.findByRole("dialog", { name: "Menu" });
    expect(within(dialog).getByText("Signed in as Palm")).toBeInTheDocument();
    for (const name of ["My Watchlist", "My Watched", "My Reviews"]) {
      expect(within(dialog).getByRole("link", { name })).toBeInTheDocument();
    }
    expect(within(dialog).getByRole("button", { name: "Sign out" })).toBeInTheDocument();
  });
});
