import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { vi } from "vitest";
import type { ActionResult } from "@/app/[locale]/movies/[id]/actions";

const push = vi.fn<(href: string) => void>();
const refresh = vi.fn<() => void>();
const setInWatchlist = vi.fn<(id: number, on: boolean) => Promise<ActionResult>>();
const setWatched = vi.fn<(id: number, on: boolean) => Promise<ActionResult>>();
const toastError = vi.fn<(m: string) => void>();

vi.mock("@/i18n/navigation", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/i18n/navigation")>()),
  useRouter: () => ({ push, refresh }),
}));
vi.mock("sonner", () => ({ toast: { error: (m: string) => toastError(m), success: vi.fn<(m: string) => void>() } }));
vi.mock("@/app/[locale]/movies/[id]/actions", () => ({ setInWatchlist, setWatched }));

const { LibraryGrid } = await import("./library-grid");
const movie = (id: number, title: string) => ({ id, title, titleTh: null, releaseYear: 2010, posterUrl: null, communityRating: null });

beforeEach(() => vi.clearAllMocks());

describe("LibraryGrid", () => {
  it("removes the card at once and refreshes the list", async () => {
    setInWatchlist.mockResolvedValue({ ok: true });
    render(<LibraryGrid list="watchlist" movies={[movie(4, "Inception"), movie(5, "Interstellar")]} page={1} />);
    await userEvent.click(screen.getByRole("button", { name: "Remove Inception" }));
    expect(screen.queryByRole("button", { name: "Remove Inception" })).not.toBeInTheDocument();
    await waitFor(() => expect(refresh).toHaveBeenCalled());
    expect(setInWatchlist).toHaveBeenCalledWith(4, false);
  });

  it("brings the card back with a toast when removing fails", async () => {
    setWatched.mockResolvedValue({ ok: false, reason: "failed" });
    render(<LibraryGrid list="watched" movies={[movie(4, "Inception")]} page={1} />);
    await userEvent.click(screen.getByRole("button", { name: "Remove Inception" }));
    expect(await screen.findByRole("button", { name: "Remove Inception" })).toBeInTheDocument();
    expect(toastError).toHaveBeenCalledWith("Couldn't remove Inception from your Watched list. Try again.");
  });

  it("goes to the previous page after removing the last card on a later page", async () => {
    setInWatchlist.mockResolvedValue({ ok: true });
    render(<LibraryGrid list="watchlist" movies={[movie(9, "Fight Club")]} page={3} />);
    await userEvent.click(screen.getByRole("button", { name: "Remove Fight Club" }));
    await waitFor(() => expect(push).toHaveBeenCalledWith("/me/watchlist?page=2"));
  });
});
