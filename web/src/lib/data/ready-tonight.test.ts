import { vi } from "vitest";
import type { MovieCardData } from "@/lib/api/types";
import { getMyServices, getMyWatchlist } from "@/lib/data/me";
import { listMovies } from "@/lib/data/movies";
import { getAccessToken } from "@/lib/session/server";
import { getReadyTonight, readyFromWatchlist } from "./ready-tonight";

vi.mock("@/lib/session/server", () => ({ getAccessToken: vi.fn<() => Promise<string | null>>() }));
vi.mock("@/lib/data/me", () => ({
  getMyServices: vi.fn<typeof import("@/lib/data/me").getMyServices>(),
  getMyWatchlist: vi.fn<typeof import("@/lib/data/me").getMyWatchlist>(),
}));
vi.mock("@/lib/data/movies", () => ({ listMovies: vi.fn<typeof import("@/lib/data/movies").listMovies>() }));

const card = (id: number): MovieCardData => ({
  id,
  title: `Movie ${id}`,
  titleTh: null,
  releaseYear: 2000,
  posterUrl: null,
  communityRating: null,
});
const meta = { page: 1, limit: 50, total: 0 };
const watchlist = (ids: number[]) => ({
  data: ids.map((id) => ({ addedAt: "2026-01-01T00:00:00Z", movie: card(id) })),
  meta,
});
const available = (ids: number[]) => ({
  data: ids.map((id) => ({ ...card(id), certification: "PG" as const, runtimeMinutes: null })),
  meta,
});

beforeEach(() => vi.resetAllMocks());

describe("readyFromWatchlist", () => {
  it("keeps Watchlist order, only Movies that are ready, at most 12", () => {
    const list = [5, 4, 3, 2, 1].map(card);
    expect(readyFromWatchlist(list, [{ id: 1 }, { id: 4 }, { id: 5 }]).map((m) => m.id)).toEqual([5, 4, 1]);
    const long = Array.from({ length: 20 }, (_, i) => card(i + 1));
    expect(readyFromWatchlist(long, long)).toHaveLength(12);
  });
});

describe("getReadyTonight", () => {
  it("is empty for a Guest and never calls the API", async () => {
    vi.mocked(getAccessToken).mockResolvedValue(null);
    expect(await getReadyTonight()).toEqual([]);
    expect(getMyServices).not.toHaveBeenCalled();
  });

  it("is empty for a Member with no My Services", async () => {
    vi.mocked(getAccessToken).mockResolvedValue("t");
    vi.mocked(getMyServices).mockResolvedValue({ data: [] });
    expect(await getReadyTonight()).toEqual([]);
    expect(listMovies).not.toHaveBeenCalled();
  });

  it("intersects the Watchlist with Movies Included or Free on My Services", async () => {
    vi.mocked(getAccessToken).mockResolvedValue("t");
    vi.mocked(getMyServices).mockResolvedValue({
      data: [
        { id: 8, name: "Netflix", logoUrl: null },
        { id: 192, name: "YouTube", logoUrl: null },
      ],
    });
    vi.mocked(listMovies).mockResolvedValue(available([2, 3, 9]));
    vi.mocked(getMyWatchlist).mockResolvedValue(watchlist([9, 1, 3, 7]));

    const ready = await getReadyTonight();

    expect(ready.map((m) => m.id)).toEqual([9, 3]);
    expect(vi.mocked(listMovies).mock.calls[0][2]).toEqual([8, 192]);
    expect(vi.mocked(listMovies).mock.calls[0][1]).toBe(48);
    expect(getMyWatchlist).toHaveBeenCalledWith("t", 1, 50);
  });

  it("is empty when nothing on the Watchlist is ready", async () => {
    vi.mocked(getAccessToken).mockResolvedValue("t");
    vi.mocked(getMyServices).mockResolvedValue({ data: [{ id: 8, name: "Netflix", logoUrl: null }] });
    vi.mocked(listMovies).mockResolvedValue(available([2]));
    vi.mocked(getMyWatchlist).mockResolvedValue(watchlist([1]));
    expect(await getReadyTonight()).toEqual([]);
  });
});
