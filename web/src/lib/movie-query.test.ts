import { browseHref, hasFilters, parseMovieQuery, toSearchString } from "./movie-query";

describe("parseMovieQuery", () => {
  it("reads every filter from the URL", () => {
    expect(parseMovieQuery({ q: " dark ", genreId: "3", keywordId: "9", year: "2010", sort: "rating", order: "asc", page: "2" }, 2026)).toEqual({
      q: "dark",
      genreId: 3,
      keywordId: 9,
      year: 2010,
      sort: "rating",
      order: "asc",
      page: 2,
    });
  });

  it("drops or defaults invalid values instead of failing (/movies?page=abc&sort=foo)", () => {
    expect(parseMovieQuery({ page: "abc", sort: "foo", order: "sideways", genreId: "-1", year: "1700", q: "" }, 2026)).toEqual({
      q: undefined,
      genreId: undefined,
      keywordId: undefined,
      year: undefined,
      sort: "newest",
      order: "desc",
      page: 1,
    });
  });

  it("accepts years up to five years ahead", () => {
    expect(parseMovieQuery({ year: "2031" }, 2026).year).toBe(2031);
    expect(parseMovieQuery({ year: "2032" }, 2026).year).toBeUndefined();
  });

  it("takes the first value of a repeated parameter", () => {
    expect(parseMovieQuery({ genreId: ["4", "5"] }, 2026).genreId).toBe(4);
  });
});

describe("toSearchString / browseHref", () => {
  it("leaves defaults out", () => {
    expect(toSearchString({ sort: "newest", order: "desc", page: 1 })).toBe("");
    expect(browseHref({})).toBe("/movies");
  });

  it("round-trips a full query", () => {
    const query = parseMovieQuery({ q: "dark", genreId: "3", sort: "rating", page: "2" }, 2026);
    expect(toSearchString(query)).toBe("?q=dark&genreId=3&sort=rating&page=2");
    expect(parseMovieQuery(Object.fromEntries(new URLSearchParams(toSearchString(query))), 2026)).toEqual(query);
  });
});

describe("hasFilters", () => {
  it("ignores sort and page", () => {
    expect(hasFilters(parseMovieQuery({ sort: "rating", page: "3" }, 2026))).toBe(false);
    expect(hasFilters(parseMovieQuery({ year: "1999" }, 2026))).toBe(true);
  });
});

describe("ready (Ready to watch on my apps)", () => {
  it("is on only for ?ready=1 and lives in the URL", () => {
    expect(parseMovieQuery({ ready: "1" }, 2026).ready).toBe(true);
    expect(parseMovieQuery({ ready: "true" }, 2026).ready).toBeUndefined();
    expect(parseMovieQuery({}, 2026).ready).toBeUndefined();
    expect(toSearchString({ genreId: 3, ready: true, page: 2 })).toBe("?genreId=3&ready=1&page=2");
    expect(hasFilters(parseMovieQuery({ ready: "1" }, 2026))).toBe(true);
  });
});
