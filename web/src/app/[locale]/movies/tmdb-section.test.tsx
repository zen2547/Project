import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { vi } from "vitest";
import type { TmdbSearchItem } from "@/lib/api/types";
import { parseMovieQuery } from "@/lib/movie-query";
import type { AddFromTmdbResult } from "@/lib/tmdb-add";
import { intlWrapper } from "@/test/intl";

// SPEC-add-from-tmdb → Web. The session, the API call and the Server Action are mocked.
const getAccessToken = vi.fn<() => Promise<string | null>>();
const searchTmdb = vi.fn<(token: string, q: string) => Promise<TmdbSearchItem[]>>();
const addFromTmdb = vi.fn<(tmdbId: number) => Promise<AddFromTmdbResult>>();
const push = vi.fn<(href: string) => void>();
const toastError = vi.fn<(m: string) => void>();
const toastSuccess = vi.fn<(m: string) => void>();

vi.mock("@/lib/session/server", () => ({ getAccessToken }));
vi.mock("@/lib/data/tmdb", () => ({ searchTmdb }));
vi.mock("./tmdb-actions", () => ({ addFromTmdb }));
vi.mock("@/i18n/navigation", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/i18n/navigation")>()),
  useRouter: () => ({ push }),
}));
vi.mock("sonner", () => ({
  toast: { error: (m: string) => toastError(m), success: (m: string) => toastSuccess(m) },
}));

const { TmdbSection } = await import("./tmdb-section");
const { AddToLumenButton } = await import("./add-to-lumen-button");

const query = { ...parseMovieQuery({ q: "oppen" }, 2026), q: "oppen" };
const SIGN_IN = "/sign-in?returnTo=%2Fmovies%3Fq%3Doppen";

const newFilm: TmdbSearchItem = {
  tmdbId: 872585,
  title: "Oppenheimer",
  releaseYear: 2023,
  posterUrl: "https://image.tmdb.org/t/p/w185/o.jpg",
  movieId: null,
};
const knownFilm: TmdbSearchItem = { ...newFilm, tmdbId: 1, title: "Oppenheim", releaseYear: 1938, movieId: 7 };

beforeEach(() => {
  vi.clearAllMocks();
  (globalThis as { __testLocale?: string }).__testLocale = undefined;
});

describe("TmdbSection", () => {
  it("shows a Member the matches: a link when the film is in Lumen, a button when it is not", async () => {
    getAccessToken.mockResolvedValue("token");
    searchTmdb.mockResolvedValue([newFilm, knownFilm]);
    render(await TmdbSection({ query }));

    expect(searchTmdb).toHaveBeenCalledWith("token", "oppen");
    expect(screen.getByRole("heading", { name: "More from TMDB", level: 2 })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Oppenheim.*In Lumen/ })).toHaveAttribute("href", "/movies/7");
    expect(screen.getByRole("button", { name: "Add to Lumen: Oppenheimer" })).toBeInTheDocument();
    // The film already in Lumen has no button.
    expect(screen.getAllByRole("button")).toHaveLength(1);
    expect(screen.getByText("2023")).toBeInTheDocument();
    expect(screen.queryByText("Sign in to add films from TMDB")).not.toBeInTheDocument();
  });

  it("shows a Guest one line with a Sign in link back to this search, and never the button", async () => {
    getAccessToken.mockResolvedValue(null);
    render(await TmdbSection({ query }));

    expect(screen.getByText("Sign in to add films from TMDB")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Sign in" })).toHaveAttribute("href", SIGN_IN);
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
    expect(searchTmdb).not.toHaveBeenCalled();
  });

  it("is hidden when TMDB has nothing (or the API can't answer: 503)", async () => {
    getAccessToken.mockResolvedValue("token");
    searchTmdb.mockResolvedValue([]);
    const { container } = render(await TmdbSection({ query }));
    expect(container).toBeEmptyDOMElement();
  });

  it("when Lumen found nothing, leads with 'Not in Lumen yet' instead of the empty state", async () => {
    getAccessToken.mockResolvedValue("token");
    searchTmdb.mockResolvedValue([newFilm]);
    render(await TmdbSection({ query, emptyState: <p>No Movies match</p> }));

    expect(screen.getByRole("heading", { name: "Not in Lumen yet. Here's what TMDB has:" })).toBeInTheDocument();
    expect(screen.queryByText("No Movies match")).not.toBeInTheDocument();
  });

  it("when Lumen found nothing and TMDB has nothing, keeps the empty state", async () => {
    getAccessToken.mockResolvedValue("token");
    searchTmdb.mockResolvedValue([]);
    render(await TmdbSection({ query, emptyState: <p>No Movies match</p> }));
    expect(screen.getByText("No Movies match")).toBeInTheDocument();
  });

  it("when Lumen found nothing, a Guest sees the empty state and the Sign in line", async () => {
    getAccessToken.mockResolvedValue(null);
    render(await TmdbSection({ query, emptyState: <p>No Movies match</p> }));
    expect(screen.getByText("No Movies match")).toBeInTheDocument();
    expect(screen.getByText("Sign in to add films from TMDB")).toBeInTheDocument();
  });

  it("renders in Thai on a Thai page", async () => {
    (globalThis as { __testLocale?: string }).__testLocale = "th";
    getAccessToken.mockResolvedValue("token");
    searchTmdb.mockResolvedValue([newFilm]);
    render(await TmdbSection({ query }), { wrapper: intlWrapper("th") });

    expect(screen.getByRole("heading", { name: "เพิ่มเติมจาก TMDB" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "เพิ่มเข้า Lumen: Oppenheimer" })).toBeInTheDocument();
  });

  it("renders the Guest line in Thai", async () => {
    (globalThis as { __testLocale?: string }).__testLocale = "th";
    getAccessToken.mockResolvedValue(null);
    render(await TmdbSection({ query }), { wrapper: intlWrapper("th") });
    expect(screen.getByText("เข้าสู่ระบบเพื่อเพิ่มหนังจาก TMDB")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "เข้าสู่ระบบ" })).toBeInTheDocument();
  });
});

describe("AddToLumenButton", () => {
  it("says 'Adding…' while it works", async () => {
    let finish: (r: AddFromTmdbResult) => void = () => {};
    addFromTmdb.mockReturnValue(new Promise((resolve) => (finish = resolve)));
    render(<AddToLumenButton tmdbId={872585} title="Oppenheimer" signInHref={SIGN_IN} />);

    await userEvent.click(screen.getByRole("button", { name: "Add to Lumen: Oppenheimer" }));
    expect(addFromTmdb).toHaveBeenCalledWith(872585);
    const busy = await screen.findByRole("button", { name: "Adding…: Oppenheimer" });
    expect(busy).toBeDisabled();
    expect(busy).toHaveAttribute("aria-busy", "true");

    finish({ error: "generic" });
    await waitFor(() => expect(screen.getByRole("button", { name: /Add to Lumen/ })).toBeEnabled());
  });

  it("says 'กำลังเพิ่ม…' in Thai", async () => {
    let finish: (r: AddFromTmdbResult) => void = () => {};
    addFromTmdb.mockReturnValue(new Promise((resolve) => (finish = resolve)));
    render(<AddToLumenButton tmdbId={5} title="Oppenheimer" signInHref={SIGN_IN} />, {
      wrapper: intlWrapper("th"),
    });
    await userEvent.click(screen.getByRole("button", { name: /เพิ่มเข้า Lumen/ }));
        expect(await screen.findByRole("button", { name: /กำลังเพิ่ม…/ })).toBeDisabled();
    // Let the action finish: React runs async transitions one after another.
    finish({ error: "generic" });
    await waitFor(() => expect(screen.getByRole("button", { name: /เพิ่มเข้า Lumen/ })).toBeEnabled());
  });

  it.each([
    ["tmdbNotFound", "TMDB doesn't have that film any more."],
    ["tmdbNoReleaseDate", "This film has no release date on TMDB yet, so it can't be added."],
    ["tmdbRateLimited", "You've added a lot of films. Wait a minute, then try again."],
    ["tmdbNotSetUp", "Adding from TMDB isn't set up on this server."],
    ["tmdbUnreachable", "TMDB isn't answering right now. Try again in a moment."],
  ] as const)("a %s failure shows a toast and the button comes back", async (error, text) => {
    addFromTmdb.mockResolvedValue({ error });
    render(<AddToLumenButton tmdbId={5} title="Oppenheimer" signInHref={SIGN_IN} />);
    await userEvent.click(screen.getByRole("button"));
    await waitFor(() => expect(toastError).toHaveBeenCalledWith(text));
    await waitFor(() => expect(screen.getByRole("button", { name: /Add to Lumen/ })).toBeEnabled());
  });

  it("shows the toast in Thai", async () => {
    addFromTmdb.mockResolvedValue({ error: "tmdbRateLimited" });
    render(<AddToLumenButton tmdbId={5} title="Oppenheimer" signInHref={SIGN_IN} />, {
      wrapper: intlWrapper("th"),
    });
    await userEvent.click(screen.getByRole("button"));
    await waitFor(() => expect(toastError).toHaveBeenCalledWith("เพิ่มหนังหลายเรื่องแล้ว รอสักครู่แล้วลองใหม่"));
  });

  it("stays on the search: once added the button becomes an 'Added' link to the Movie", async () => {
    addFromTmdb.mockResolvedValue({ movieId: 42 });
    render(<AddToLumenButton tmdbId={5} title="Oppenheimer" signInHref={SIGN_IN} />);
    await userEvent.click(screen.getByRole("button", { name: "Add to Lumen: Oppenheimer" }));
    const added = await screen.findByRole("link", { name: "Added: Oppenheimer" });
    expect(added).toHaveAttribute("href", "/movies/42");
    expect(push).not.toHaveBeenCalled();
    expect(toastSuccess).toHaveBeenCalledWith("Added Oppenheimer to Lumen");
  });

  it("adds several in a row: each button keeps its own state", async () => {
    addFromTmdb.mockImplementation(async (id) => ({ movieId: id * 10 }));
    render(
      <>
        <AddToLumenButton tmdbId={1} title="First" signInHref={SIGN_IN} />
        <AddToLumenButton tmdbId={2} title="Second" signInHref={SIGN_IN} />
      </>,
    );
    await userEvent.click(screen.getByRole("button", { name: "Add to Lumen: First" }));
    await userEvent.click(screen.getByRole("button", { name: "Add to Lumen: Second" }));
    expect(await screen.findByRole("link", { name: "Added: First" })).toHaveAttribute("href", "/movies/10");
    expect(await screen.findByRole("link", { name: "Added: Second" })).toHaveAttribute("href", "/movies/20");
  });

  it("sends a Member whose session ended to Sign in, with no toast", async () => {
    addFromTmdb.mockResolvedValue({ error: "signed-out" });
    render(<AddToLumenButton tmdbId={5} title="Oppenheimer" signInHref={SIGN_IN} />);
    await userEvent.click(screen.getByRole("button"));
    await waitFor(() => expect(push).toHaveBeenCalledWith(SIGN_IN));
    expect(toastError).not.toHaveBeenCalled();
  });
});
