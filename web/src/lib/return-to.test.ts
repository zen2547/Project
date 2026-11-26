import { safeReturnTo, signInHref } from "./return-to";

describe("safeReturnTo", () => {
  it.each(["/movies/4", "/me/watchlist", "/movies?genreId=3&page=2"])("keeps the same-site path %s", (path) => {
    expect(safeReturnTo(path)).toBe(path);
  });

  it.each([
    ["an absolute URL", "https://evil.example"],
    ["a protocol-relative URL", "//evil.example"],
    ["a backslash trick", "/\\evil.example"],
    ["a javascript: URL", "javascript:alert(1)"],
    ["a relative path", "movies/4"],
    ["an empty string", ""],
    ["a newline", "/movies\n/4"],
    ["the sign-in page", "/sign-in"],
    ["the sign-up page", "/sign-up?returnTo=/x"],
    ["not a string", 42],
  ])("falls back to / for %s", (_label, value) => {
    expect(safeReturnTo(value)).toBe("/");
  });
});

describe("signInHref", () => {
  it("adds an encoded returnTo for a normal page", () => {
    expect(signInHref("/me/watchlist")).toBe("/sign-in?returnTo=%2Fme%2Fwatchlist");
  });

  it("omits returnTo for Home and for unsafe paths", () => {
    expect(signInHref("/")).toBe("/sign-in");
    expect(signInHref("//evil.example")).toBe("/sign-in");
  });

  it("can point at sign-up", () => {
    expect(signInHref("/movies/4", "/sign-up")).toBe("/sign-up?returnTo=%2Fmovies%2F4");
  });
});
