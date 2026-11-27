import { vi } from "vitest";
import { memberApi } from "@/lib/api/client";
import { ApiError } from "@/lib/api/errors";
import type { TmdbSearchItem } from "@/lib/api/types";
import { searchTmdb, TMDB_RESULT_LIMIT } from "./tmdb";

const GET = vi.fn<(path: string, init: unknown) => Promise<unknown>>();
vi.mock("@/lib/api/client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api/client")>()),
  memberApi: vi.fn<typeof import("@/lib/api/client").memberApi>(() => ({ GET }) as never),
}));

const item = (tmdbId: number): TmdbSearchItem => ({
  tmdbId,
  title: `Film ${tmdbId}`,
  releaseYear: 2000,
  posterUrl: null,
  movieId: null,
});
const answer = (status: number, body: unknown) =>
  Promise.resolve({
    data: status < 400 ? body : undefined,
    error: status < 400 ? undefined : body,
    response: new Response(null, { status }),
  });

beforeEach(() => vi.clearAllMocks());

describe("searchTmdb (SPEC-add-from-tmdb)", () => {
  it("asks the API as that Member and keeps the first 10 matches", async () => {
    GET.mockReturnValue(
      answer(200, { data: Array.from({ length: 20 }, (_, i) => item(i + 1)), meta: { page: 1, totalPages: 2 } }),
    );
    const result = await searchTmdb("member-token", "oppen");

    expect(memberApi).toHaveBeenCalledWith("member-token");
    expect(GET).toHaveBeenCalledWith("/tmdb/search", { params: { query: { q: "oppen" } } });
    expect(result.map((r) => r.tmdbId)).toEqual(Array.from({ length: TMDB_RESULT_LIMIT }, (_, i) => i + 1));
  });

  it.each([503, 429, 502, 401])("answers nothing instead of failing when the API says %i", async (status) => {
    GET.mockReturnValue(answer(status, { message: "nope" }));
    await expect(searchTmdb("t", "x")).resolves.toEqual([]);
  });

  it("answers nothing when the API can't be reached", async () => {
    GET.mockRejectedValue(new ApiError(0, ["Can't reach"], "network"));
    await expect(searchTmdb("t", "x")).resolves.toEqual([]);
  });
});
