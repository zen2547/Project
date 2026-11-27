import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { Activity } from "react";
import userEvent from "@testing-library/user-event";
import { vi } from "vitest";
import type { ActionResult, ReviewFormState } from "./actions";

const push = vi.fn<(href: string) => void>();
const refresh = vi.fn<() => void>();
const setInWatchlist = vi.fn<(id: number, on: boolean) => Promise<ActionResult>>();
const setWatched = vi.fn<(id: number, on: boolean) => Promise<ActionResult>>();
const saveReview = vi.fn<(id: number, prev: ReviewFormState, fd: FormData) => Promise<ReviewFormState>>();
const deleteReview = vi.fn<(id: number) => Promise<ActionResult>>();
const toastError = vi.fn<(m: string) => void>();
const toastSuccess = vi.fn<(m: string) => void>();

vi.mock("@/i18n/navigation", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/i18n/navigation")>()),
  useRouter: () => ({ push, refresh }),
}));
vi.mock("sonner", () => ({
  toast: { error: (m: string) => toastError(m), success: (m: string) => toastSuccess(m) },
}));
vi.mock("./actions", () => ({ setInWatchlist, setWatched, saveReview, deleteReview }));

const { LibraryButtons } = await import("./library-buttons");
const { ReviewPanel } = await import("./review-panel");
const { CastList, TrailerPlayer } = await import("./media");
const SIGN_IN = "/sign-in?returnTo=%2Fmovies%2F4";

beforeEach(() => {
  vi.clearAllMocks();
  sessionStorage.clear();
});

describe("LibraryButtons", () => {
  it("adds to the Watchlist at once (aria-pressed) and calls the action", async () => {
    setInWatchlist.mockResolvedValue({ ok: true });
    render(
      <LibraryButtons movieId={4} initial={{ inWatchlist: false, watched: false }} signInHref={SIGN_IN} />,
    );
    await userEvent.click(screen.getByRole("button", { name: "Watchlist" }));
    expect(screen.getByRole("button", { name: "In Watchlist" })).toHaveAttribute("aria-pressed", "true");
    expect(setInWatchlist).toHaveBeenCalledWith(4, true);
  });

  it("flips back with a toast when the call fails", async () => {
    setWatched.mockResolvedValue({ ok: false, reason: "failed" });
    render(
      <LibraryButtons movieId={4} initial={{ inWatchlist: true, watched: false }} signInHref={SIGN_IN} />,
    );
    await userEvent.click(screen.getByRole("button", { name: "Mark Watched" }));
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Mark Watched" })).toHaveAttribute("aria-pressed", "false"),
    );
    expect(toastError).toHaveBeenCalledWith("Couldn't update your Watched list. Try again.");
  });

  it("sends a Guest to Sign in with returnTo and adds nothing", async () => {
    render(<LibraryButtons movieId={4} initial={null} signInHref={SIGN_IN} />);
    await userEvent.click(screen.getByRole("button", { name: "Watchlist" }));
    expect(push).toHaveBeenCalledWith(SIGN_IN);
    expect(setInWatchlist).not.toHaveBeenCalled();
  });

  it("marking Watched keeps the Movie in the Watchlist", async () => {
    setWatched.mockResolvedValue({ ok: true });
    render(
      <LibraryButtons movieId={4} initial={{ inWatchlist: true, watched: false }} signInHref={SIGN_IN} />,
    );
    await userEvent.click(screen.getByRole("button", { name: "Mark Watched" }));
    expect(screen.getByRole("button", { name: "In Watchlist" })).toHaveAttribute("aria-pressed", "true");
  });
});

describe("ReviewPanel", () => {
  it("asks a Guest to Sign in, with the Score picker disabled", () => {
    render(<ReviewPanel movieId={4} member={false} myReview={null} signInHref={SIGN_IN} />);
    expect(screen.getByRole("link", { name: "Sign in to write a Review" })).toHaveAttribute("href", SIGN_IN);
    expect(screen.getByRole("radio", { name: "Score 5 of 10" })).toBeDisabled();
  });

  it("keeps Post Review disabled until a Score is picked", async () => {
    render(<ReviewPanel movieId={4} member myReview={null} signInHref={SIGN_IN} />);
    const post = screen.getByRole("button", { name: "Post Review" });
    expect(post).toBeDisabled();
    await userEvent.click(screen.getByRole("radio", { name: "Score 9 of 10" }));
    expect(post).toBeEnabled();
  });

  it("blocks a Comment over 2,000 characters and shows the limit", async () => {
    render(<ReviewPanel movieId={4} member myReview={null} signInHref={SIGN_IN} />);
    await userEvent.click(screen.getByRole("radio", { name: "Score 7 of 10" }));
    const box = screen.getByLabelText("Comment (optional)");
    await userEvent.click(box);
    await userEvent.paste("x".repeat(2001));
    expect(screen.getByText("2,001 / 2,000")).toBeInTheDocument();
    expect(screen.getByText("Comment is longer than 2,000 characters")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Post Review" })).toBeDisabled();
  });

  it("pre-fills Edit with the current Score and Comment", async () => {
    render(
      <ReviewPanel
        movieId={4}
        member
        myReview={{ score: 9, comment: "The kick scene." }}
        signInHref={SIGN_IN}
      />,
    );
    await userEvent.click(screen.getByRole("button", { name: "Edit" }));
    expect(screen.getByRole("radio", { name: "Score 9 of 10" })).toBeChecked();
    expect(screen.getByLabelText("Comment (optional)")).toHaveValue("The kick scene.");
    expect(screen.getByRole("button", { name: "Save changes" })).toBeInTheDocument();
  });

  it("keeps the text and goes to Sign in when the session is gone, then restores it (Flow D)", async () => {
    saveReview.mockResolvedValue({ signedOut: true });
    const { unmount } = render(<ReviewPanel movieId={4} member myReview={null} signInHref={SIGN_IN} />);
    await userEvent.click(screen.getByRole("radio", { name: "Score 8 of 10" }));
    await userEvent.type(screen.getByLabelText("Comment (optional)"), "Half a thought");
    await userEvent.click(screen.getByRole("button", { name: "Post Review" }));
    await waitFor(() => expect(push).toHaveBeenCalledWith(SIGN_IN));
    unmount();

    render(<ReviewPanel movieId={4} member myReview={null} signInHref={SIGN_IN} />);
    expect(await screen.findByText("We kept what you were writing.")).toBeInTheDocument();
    expect(screen.getByLabelText("Comment (optional)")).toHaveValue("Half a thought");
    expect(screen.getByRole("radio", { name: "Score 8 of 10" })).toBeChecked();
  });

  it("asks before deleting, then deletes", async () => {
    deleteReview.mockResolvedValue({ ok: true });
    render(<ReviewPanel movieId={4} member myReview={{ score: 6, comment: null }} signInHref={SIGN_IN} />);
    await userEvent.click(screen.getByRole("button", { name: "Delete" }));
    const dialog = await screen.findByRole("dialog", { name: "Delete your Review?" });
    expect(dialog).toHaveTextContent("The Movie stays in your Watched list.");
    await userEvent.click(screen.getAllByRole("button", { name: "Delete" }).at(-1)!);
    await waitFor(() => expect(deleteReview).toHaveBeenCalledWith(4));
    expect(toastSuccess).toHaveBeenCalledWith("Review deleted. The Movie stays Watched.");
  });
});

describe("CastList", () => {
  const cast = Array.from({ length: 12 }, (_, i) => ({
    creditId: i,
    personId: 100 + i,
    name: `Actor ${i}`,
    character: `Role ${i}`,
  }));

  it("shows the first 10 in billing order, then all of them", async () => {
    render(<CastList cast={cast} />);
    expect(screen.getAllByRole("link")).toHaveLength(10);
    expect(screen.getAllByRole("link")[0]).toHaveAttribute("href", "/people/100");
    await userEvent.click(screen.getByRole("button", { name: "Show all 12" }));
    expect(screen.getAllByRole("link")).toHaveLength(12);
  });
});

describe("TrailerPlayer (SPEC-web-movie rule 5)", () => {
  const trailer = { id: 1, title: "Trailer #1", youtubeUrl: "https://www.youtube.com/watch?v=MONVPR1dnRQ" };

  it("shows the video's HD cover through our own image optimizer, and no iframe until play", async () => {
    const { container } = render(<TrailerPlayer trailer={trailer} movieTitle="Inception" />);
    const cover = container.querySelector("img");
    expect(cover?.getAttribute("src")).toMatch(
      /\/_next\/image\?url=https%3A%2F%2Fi\.ytimg\.com%2Fvi%2FMONVPR1dnRQ%2Fmaxresdefault\.jpg/,
    );
    expect(screen.getByText("Trailer #1")).toBeInTheDocument();
    expect(container.querySelector("iframe")).toBeNull();

    // A video with no HD cover: the 404 falls back to hqdefault.
    fireEvent.error(cover!);
    expect(container.querySelector("img")?.getAttribute("src")).toContain("hqdefault.jpg");

    await userEvent.click(screen.getByRole("button", { name: "Play trailer: Inception, Trailer #1" }));

    expect(container.querySelector("iframe")).toHaveAttribute(
      "src",
      "https://www.youtube-nocookie.com/embed/MONVPR1dnRQ?autoplay=1",
    );
  });

  it("stops the video when you leave the page (Next keeps it hidden, not gone) and shows the cover on return", async () => {
    const page = (mode: "visible" | "hidden") => (
      <Activity mode={mode}>
        <TrailerPlayer trailer={trailer} movieTitle="Inception" />
      </Activity>
    );
    const { container, rerender } = render(page("visible"));
    await userEvent.click(screen.getByRole("button", { name: "Play trailer: Inception, Trailer #1" }));
    const frame = container.querySelector("iframe")!;
    expect(frame).toBeInTheDocument();

    act(() => rerender(page("hidden")));
    // The sound stops at once: the frame no longer points at the video.
    expect(frame.getAttribute("src") === "about:blank" || !frame.isConnected).toBe(true);

    act(() => rerender(page("visible")));
    await waitFor(() => expect(container.querySelector("iframe")).toBeNull());
    expect(screen.getByRole("button", { name: "Play trailer: Inception, Trailer #1" })).toBeInTheDocument();
  });
});
