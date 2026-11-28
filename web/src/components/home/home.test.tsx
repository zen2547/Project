import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactElement, ReactNode } from "react";
import { SiteSearch } from "@/components/site-search";
import { ApiError } from "@/lib/api/errors";
import type { Genre, MovieListItem } from "@/lib/api/types";
import { getGenreRow, getGenres, getRecentlyAdded, getTopRated } from "@/lib/data/home";
import { GenreRow, GenreRows, RecentlyAddedRow, TopRatedRow } from "./home-rows";
import { MovieRow } from "./movie-row";
import { RowError } from "./row-states";

const refresh = vi.fn<() => void>();
vi.mock("next/navigation", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/navigation")>()),
  useRouter: () => ({ refresh }),
}));
vi.mock("next/server", () => ({ connection: vi.fn<() => Promise<void>>(async () => {}) }));
vi.mock("next/cache", () => ({ cacheLife: vi.fn<() => void>(), cacheTag: vi.fn<() => void>() }));
vi.mock("@/lib/data/home", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/data/home")>()),
  getTopRated: vi.fn<typeof import("@/lib/data/home").getTopRated>(),
  getRecentlyAdded: vi.fn<typeof import("@/lib/data/home").getRecentlyAdded>(),
  getGenres: vi.fn<typeof import("@/lib/data/home").getGenres>(),
  getGenreRow: vi.fn<typeof import("@/lib/data/home").getGenreRow>(),
}));

const movie = (id: number): MovieListItem => ({
  id,
  title: `Movie ${id}`,
  titleTh: null,
  releaseYear: 2000 + id,
  certification: "PG_13",
  runtimeMinutes: 120,
  posterUrl: null,
  communityRating: { average: 8, count: 2 },
});
const movies = [1, 2, 3].map(movie);
const apiDown = () => new ApiError(0, ["Can't reach the Lumen API. Is it running?"], "network");

/** Renders what an async Server Component returns (an element, a list, or null). */
const renderRow = (node: ReactNode) => render(<>{node}</>);

/** GenreRows returns Suspense-wrapped GenreRow elements: resolve them so the test sees the rows. */
async function resolveGenreRows(): Promise<ReactNode> {
  const out = (await GenreRows()) as
    ReactElement | ReactElement<{ children: ReactElement<{ genre: Genre }> }>[];
  if (!Array.isArray(out)) return out;
  return Promise.all(out.map((suspense) => GenreRow({ genre: suspense.props.children.props.genre })));
}

describe("Home rows (SPEC-web-home.md)", () => {
  it("[criterion 1] Top rated, Recently added and the Genre rows each link to See all", async () => {
    vi.mocked(getTopRated).mockResolvedValue(movies);
    vi.mocked(getRecentlyAdded).mockResolvedValue({ movies, catalogueEmpty: false });
    vi.mocked(getGenres).mockResolvedValue([
      { id: 3, name: "Drama", nameTh: null },
      { id: 4, name: "Sci-Fi", nameTh: null },
      { id: 5, name: "Animation", nameTh: null },
      { id: 6, name: "Action", nameTh: null },
    ]);
    vi.mocked(getGenreRow).mockResolvedValue(movies);

    renderRow([await TopRatedRow(), await RecentlyAddedRow(), await resolveGenreRows()]);

    const rows = screen.getAllByRole("region").map((section) => ({
      name: within(section).getByRole("heading", { level: 2 }).textContent,
      seeAll: within(section)
        .getByRole("link", { name: /^See all/ })
        .getAttribute("href"),
    }));
    expect(rows).toEqual([
      { name: "Top rated", seeAll: "/movies?sort=rating" },
      { name: "Recently added", seeAll: "/movies?sort=newest" },
      { name: "Drama", seeAll: "/movies?genreId=3&sort=rating" },
      { name: "Sci-Fi", seeAll: "/movies?genreId=4&sort=rating" },
      { name: "Animation", seeAll: "/movies?genreId=5&sort=rating" },
    ]);
    expect(screen.getByRole("region", { name: "Top rated" })).toBeInTheDocument();
  });

  it("[criterion 2] Top rated is skipped when no Movie has a Community Rating", async () => {
    vi.mocked(getTopRated).mockResolvedValue([]);
    expect(await TopRatedRow()).toBeNull();
  });

  it("[criterion 3] one failing row shows its own error; the next row still renders", async () => {
    vi.mocked(getTopRated).mockRejectedValue(apiDown());
    vi.mocked(getRecentlyAdded).mockResolvedValue({ movies, catalogueEmpty: false });

    renderRow([await TopRatedRow(), await RecentlyAddedRow()]);

    const failed = screen.getByRole("region", { name: "Top rated" });
    expect(within(failed).getByRole("alert")).toHaveTextContent("Couldn't load this row");
    expect(within(failed).getByRole("button", { name: "Retry" })).toBeInTheDocument();
    expect(
      within(screen.getByRole("region", { name: "Recently added" })).getAllByRole("listitem"),
    ).toHaveLength(3);
  });

  it("[criterion 3] a failing Genre lookup shows one error; Top rated still renders", async () => {
    vi.mocked(getGenres).mockRejectedValue(apiDown());
    vi.mocked(getTopRated).mockResolvedValue(movies);

    renderRow([await TopRatedRow(), await GenreRows()]);

    expect(within(screen.getByRole("region", { name: "Genres" })).getByRole("alert")).toBeInTheDocument();
    expect(
      within(screen.getByRole("region", { name: "Top rated" })).queryByRole("alert"),
    ).not.toBeInTheDocument();
  });

  it("one failing Genre row doesn't hide the other Genre rows", async () => {
    vi.mocked(getGenres).mockResolvedValue([
      { id: 3, name: "Drama", nameTh: null },
      { id: 4, name: "Sci-Fi", nameTh: null },
    ]);
    vi.mocked(getGenreRow).mockImplementation(async (id) => {
      if (id === 3) throw apiDown();
      return movies;
    });

    renderRow(await resolveGenreRows());

    expect(within(screen.getByRole("region", { name: "Drama" })).getByRole("alert")).toBeInTheDocument();
    expect(within(screen.getByRole("region", { name: "Sci-Fi" })).getAllByRole("listitem")).toHaveLength(3);
  });

  it("a Genre with no Movies is skipped", async () => {
    vi.mocked(getGenreRow).mockResolvedValue([]);
    expect(await GenreRow({ genre: { id: 3, name: "Drama", nameTh: null } })).toBeNull();
  });

  it("an empty catalogue shows one EmptyState instead of the Recently added row", async () => {
    vi.mocked(getRecentlyAdded).mockResolvedValue({ movies: [], catalogueEmpty: true });
    renderRow(await RecentlyAddedRow());
    expect(screen.getByRole("status")).toHaveTextContent("No Movies yet");
    expect(screen.queryByRole("region")).not.toBeInTheDocument();
  });

  it("Retry re-renders the page on the server", async () => {
    render(<RowError title="Top rated" />);
    await userEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(refresh).toHaveBeenCalledTimes(1);
  });
});

describe("[criterion 4] MovieRow scrolls by touch and by keyboard", () => {
  it("is a scroll-snapping, horizontally scrollable list (touch: swipe)", () => {
    render(<MovieRow title="Top rated" seeAllHref="/movies?sort=rating" movies={movies} />);
    const scroller = screen.getByTestId("movie-row-scroller");
    expect(scroller).toHaveClass("overflow-x-auto", "snap-x", "snap-mandatory");
    // `relative` makes the scroller clip the cards' absolutely positioned sr-only text; without it
    // that text sat outside the row and the whole page scrolled sideways at 390 px.
    expect(scroller).toHaveClass("relative");
    for (const item of within(scroller).getAllByRole("listitem"))
      expect(item).toHaveClass("snap-start", "shrink-0");
  });

  it("is keyboard reachable: Tab walks the cards, each a link to its Movie", async () => {
    render(<MovieRow title="Top rated" seeAllHref="/movies?sort=rating" movies={movies} />);
    const scroller = screen.getByRole("list", { name: "Top rated, scrolls sideways" });
    const cards = within(scroller).getAllByRole("link");
    expect(cards.map((a) => a.getAttribute("href"))).toEqual(["/movies/1", "/movies/2", "/movies/3"]);

    await userEvent.tab(); // "See all"
    for (const card of cards) {
      await userEvent.tab();
      // A focused card opens its peek, and Tab goes through the peek (its Open link) before the next card.
      if (document.activeElement !== card) await userEvent.tab();
      expect(card).toHaveFocus();
    }
  });

  it("desktop arrow buttons scroll the row by about a screen width", async () => {
    render(<MovieRow title="Top rated" seeAllHref="/movies?sort=rating" movies={movies} />);
    const scroller = screen.getByTestId("movie-row-scroller");
    Object.defineProperties(scroller, {
      clientWidth: { value: 1000, configurable: true },
      scrollWidth: { value: 3000, configurable: true },
    });
    const scrollBy = vi.fn<(options: ScrollToOptions) => void>();
    scroller.scrollBy = scrollBy as unknown as typeof scroller.scrollBy;
    scroller.dispatchEvent(new Event("scroll"));

    const back = screen.getByRole("button", { name: "Scroll Top rated back" });
    expect(back).toBeDisabled(); // at the start
    await userEvent.click(screen.getByRole("button", { name: "Scroll Top rated forward" }));
    expect(scrollBy).toHaveBeenCalledWith(expect.objectContaining({ left: 900 }));
  });
});

describe("[criterion 5] hero search", () => {
  it("submits ?q=<text> to /movies", () => {
    render(<SiteSearch id="home-search" />);
    const input = screen.getByRole("searchbox", { name: "Search Movies by title" });
    expect(input).toHaveAttribute("name", "q");
    expect(input.closest("form")).toHaveAttribute("action", "/movies");
  });
});
