import { ApiError } from "@/lib/api/errors";
import type { MovieListItem, MoviePage, Watchlist } from "@/lib/api/types";
import { getRecentlyAdded, getTopRated } from "@/lib/data/home";
import { getMyWatchlist } from "@/lib/data/me";
import { getMovie } from "@/lib/data/movies";
import { getAccessToken } from "@/lib/session/server";
import { getHero } from "./hero";

vi.mock("@/lib/session/server", () => ({ getAccessToken: vi.fn<() => Promise<string | null>>() }));
vi.mock("@/lib/data/me", () => ({ getMyWatchlist: vi.fn<typeof getMyWatchlist>() }));
vi.mock("@/lib/data/movies", () => ({ getMovie: vi.fn<typeof getMovie>() }));
vi.mock("@/lib/data/home", () => ({
  getTopRated: vi.fn<typeof getTopRated>(),
  getRecentlyAdded: vi.fn<typeof getRecentlyAdded>(),
}));

const listItem = (id: number): MovieListItem => ({
  id,
  title: `Movie ${id}`,
  titleTh: null,
  releaseYear: 2000 + id,
  certification: "PG_13",
  runtimeMinutes: 120,
  posterUrl: null,
  communityRating: { average: 8, count: 2 },
});

const watchlist = (ids: number[]) =>
  ({
    data: ids.map((id) => ({ addedAt: "2026-11-27T00:00:00Z", movie: { ...listItem(id) } })),
    meta: { page: 1, limit: 5, total: ids.length },
  }) as unknown as Watchlist;

const moviePage = (id: number, extra: Partial<MoviePage> = {}) =>
  ({
    id,
    title: `Movie ${id}`,
  titleTh: null,
    releaseYear: 2000 + id,
    posterUrl: `https://image.tmdb.org/t/p/w500/${id}.jpg`,
    photos: [{ id: 1, url: `https://image.tmdb.org/t/p/w1280/${id}-backdrop.jpg`, caption: null }],
    genres: [{ id: 3, name: "Drama" }],
    trailers: [],
    communityRating: { average: 8, count: 2 },
    ...extra,
  }) as unknown as MoviePage;

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(getMovie).mockImplementation(async (id) => moviePage(id));
  vi.mocked(getTopRated).mockResolvedValue([listItem(1), listItem(2)]);
  vi.mocked(getRecentlyAdded).mockResolvedValue({ movies: [listItem(9)], catalogueEmpty: false });
});

describe("Home hero (SPEC-web-home.md → Hero)", () => {
  it("[criterion 6] a Member with a Watchlist gets their newest Watchlist Movies", async () => {
    vi.mocked(getAccessToken).mockResolvedValue("token");
    vi.mocked(getMyWatchlist).mockResolvedValue(watchlist([7, 8]));

    const hero = await getHero();

    expect(getMyWatchlist).toHaveBeenCalledWith("token", 1, 5);
    expect(hero.source).toBe("watchlist");
    expect(hero.movies.map((m) => m.id)).toEqual([7, 8]);
    expect(getTopRated).not.toHaveBeenCalled();
  });

  it("gives the Thai title and Genre name on a Thai page, and English otherwise", async () => {
    vi.mocked(getAccessToken).mockResolvedValue(null);
    vi.mocked(getMovie).mockImplementation(async (id) =>
      moviePage(id, { titleTh: "หนัง", genres: [{ id: 3, name: "Drama", nameTh: "ดราม่า" }] }),
    );

    const th = await getHero("th");
    expect(th.movies[0]).toMatchObject({ title: "หนัง", genre: "ดราม่า" });
    const en = await getHero("en");
    expect(en.movies[0]).toMatchObject({ title: "Movie 1", genre: "Drama" });
  });

  it("[criterion 6] a Guest gets the highest rated Movies and the Watchlist is never asked for", async () => {
    vi.mocked(getAccessToken).mockResolvedValue(null);

    const hero = await getHero();

    expect(hero).toMatchObject({ source: "top-rated" });
    expect(hero.movies.map((m) => m.id)).toEqual([1, 2]);
    expect(getMyWatchlist).not.toHaveBeenCalled();
  });

  it("falls back to Top rated when the Watchlist is empty or its call fails", async () => {
    vi.mocked(getAccessToken).mockResolvedValue("token");
    vi.mocked(getMyWatchlist).mockResolvedValueOnce(watchlist([]));
    expect((await getHero()).source).toBe("top-rated");

    vi.mocked(getMyWatchlist).mockRejectedValueOnce(new ApiError(500, ["boom"]));
    expect((await getHero()).source).toBe("top-rated");
  });

  it("uses Recently added when nothing is rated yet", async () => {
    vi.mocked(getAccessToken).mockResolvedValue(null);
    vi.mocked(getTopRated).mockResolvedValue([]);

    expect((await getHero()).movies.map((m) => m.id)).toEqual([9]);
  });

  it("takes the first Photo as the backdrop, the first Genre, and whether there is a Trailer", async () => {
    vi.mocked(getAccessToken).mockResolvedValue(null);
    vi.mocked(getMovie).mockImplementation(async (id) =>
      id === 1
        ? moviePage(1, {
            trailers: [{ id: 5, title: "Trailer", youtubeUrl: "https://youtu.be/x" }],
          } as Partial<MoviePage>)
        : moviePage(id, { photos: [], genres: [] }),
    );

    const [withPhoto, without] = (await getHero()).movies;

    expect(withPhoto).toMatchObject({
      backdropUrl: "https://image.tmdb.org/t/p/w1280/1-backdrop.jpg",
      genre: "Drama",
      hasTrailer: true,
    });
    expect(without).toMatchObject({ backdropUrl: null, genre: null, hasTrailer: false });
  });

  it("leaves out a Movie whose page can't be loaded, and is empty when the catalogue is", async () => {
    vi.mocked(getAccessToken).mockResolvedValue(null);
    vi.mocked(getMovie).mockImplementation(async (id) => {
      if (id === 1) throw new ApiError(404, ["Movie not found"]);
      return moviePage(id);
    });
    expect((await getHero()).movies.map((m) => m.id)).toEqual([2]);

    vi.mocked(getTopRated).mockResolvedValue([]);
    vi.mocked(getRecentlyAdded).mockResolvedValue({ movies: [], catalogueEmpty: true });
    expect((await getHero()).movies).toEqual([]);
  });
});
