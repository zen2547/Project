import { publicApi } from "@/lib/api/client";
import type { Genre, MovieListItem } from "@/lib/api/types";
import { getGenreRow, getRecentlyAdded, getTopRated, keepRated, pickHomeGenres, seeAll } from "./home";

vi.mock("next/cache", () => ({ cacheLife: vi.fn<() => void>(), cacheTag: vi.fn<() => void>() }));
vi.mock("@/lib/api/client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api/client")>()),
  publicApi: { GET: vi.fn<typeof import("@/lib/api/client").publicApi.GET>() },
}));

const GET = vi.mocked(publicApi.GET);
const page = (data: MovieListItem[], total = data.length) =>
  Promise.resolve({
    data: { data, meta: { page: 1, limit: 12, total } },
    response: new Response(null, { status: 200 }),
  }) as unknown as ReturnType<typeof publicApi.GET>;

export const movie = (id: number, rated: boolean): MovieListItem => ({
  id,
  title: `Movie ${id}`,
  titleTh: null,
  releaseYear: 2000 + id,
  certification: "PG_13",
  runtimeMinutes: 120,
  posterUrl: null,
  communityRating: rated ? { average: 8, count: 2 } : null,
});

describe("Top rated (SPEC-web-home.md)", () => {
  it("[criterion 2] keeps only Movies with a Community Rating", () => {
    expect(keepRated([movie(1, true), movie(2, false), movie(3, true)]).map((m) => m.id)).toEqual([1, 3]);
  });

  it("asks for the 12 best rated and drops the unrated tail", async () => {
    GET.mockReturnValueOnce(page([movie(1, true), movie(2, true), movie(3, false)]));
    await expect(getTopRated()).resolves.toHaveLength(2);
    expect(GET).toHaveBeenLastCalledWith("/movies", {
      params: { query: { sort: "rating", order: "desc", limit: 12 } },
    });
  });
});

describe("Recently added", () => {
  it("asks for the 12 newest", async () => {
    GET.mockReturnValueOnce(page([movie(1, false)], 40));
    await expect(getRecentlyAdded()).resolves.toEqual({ movies: [movie(1, false)], catalogueEmpty: false });
    expect(GET).toHaveBeenLastCalledWith("/movies", { params: { query: { sort: "newest", limit: 12 } } });
  });

  it("reports an empty catalogue", async () => {
    GET.mockReturnValueOnce(page([], 0));
    await expect(getRecentlyAdded()).resolves.toEqual({ movies: [], catalogueEmpty: true });
  });
});

describe("Genre rows", () => {
  const genres: Genre[] = [
    { id: 1, name: "Action", nameTh: null },
    { id: 2, name: "Animation", nameTh: null },
    { id: 3, name: "Drama", nameTh: null },
    { id: 4, name: "Sci-Fi", nameTh: null },
  ];

  it("picks Drama, Sci-Fi, Animation in that order", () => {
    expect(pickHomeGenres(genres).map((g) => g.name)).toEqual(["Drama", "Sci-Fi", "Animation"]);
  });

  it("skips a Genre name the catalogue doesn't have", () => {
    expect(pickHomeGenres(genres.filter((g) => g.name !== "Sci-Fi")).map((g) => g.name)).toEqual([
      "Drama",
      "Animation",
    ]);
    expect(pickHomeGenres([])).toEqual([]);
  });

  it("asks for the Genre's best rated Movies", async () => {
    GET.mockReturnValueOnce(page([movie(1, true)]));
    await getGenreRow(3);
    expect(GET).toHaveBeenLastCalledWith("/movies", {
      params: { query: { genreId: 3, sort: "rating", order: "desc", limit: 12 } },
    });
  });
});

describe("[criterion 1] See all links", () => {
  it("open Browse with the row's filter", () => {
    expect(seeAll.topRated).toBe("/movies?sort=rating");
    expect(seeAll.recentlyAdded).toBe("/movies?sort=newest");
    expect(seeAll.genre(3)).toBe("/movies?genreId=3&sort=rating");
  });
});
