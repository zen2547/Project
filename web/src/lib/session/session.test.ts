import { vi } from "vitest";
import { accessCookie, refreshCookie, secondsUntilExpiry } from "./cookies";
import { refreshViaApi, singleFlight, type RefreshCall, type RefreshOutcome } from "./refresh";

const jwtWithExp = (exp: number) => `x.${btoa(JSON.stringify({ sub: "1", exp })).replace(/=+$/, "")}.y`;
const pair = { accessToken: "a", refreshToken: "r", expiresIn: 900 };

describe("cookies", () => {
  it("sets both cookies httpOnly, SameSite=Lax, path=/, with the right lifetimes", () => {
    const [aName, aValue, aOpts] = accessCookie(pair);
    const [rName, rValue, rOpts] = refreshCookie(pair);
    expect([aName, aValue, aOpts.maxAge]).toEqual(["rr_access", "a", 900]);
    expect([rName, rValue, rOpts.maxAge]).toEqual(["rr_refresh", "r", 30 * 24 * 60 * 60]);
    for (const o of [aOpts, rOpts]) expect(o).toMatchObject({ httpOnly: true, sameSite: "lax", path: "/" });
  });
});

describe("secondsUntilExpiry", () => {
  const now = 1_800_000_000_000;
  it("reads exp from the JWT payload", () => {
    expect(secondsUntilExpiry(jwtWithExp(now / 1000 + 120), now)).toBe(120);
  });
  it("is 0 for expired, missing or garbage tokens", () => {
    expect(secondsUntilExpiry(jwtWithExp(now / 1000 - 5), now)).toBe(0);
    expect(secondsUntilExpiry(undefined, now)).toBe(0);
    expect(secondsUntilExpiry("not-a-jwt", now)).toBe(0);
    expect(secondsUntilExpiry("a.%%%.b", now)).toBe(0);
  });
});

describe("refreshViaApi", () => {
  it("returns the new pair on 200", async () => {
    const fetchImpl = vi.fn<typeof fetch>().mockResolvedValue(new Response(JSON.stringify(pair), { status: 200 }));
    await expect(refreshViaApi("http://api", fetchImpl)("r")).resolves.toEqual({ kind: "ok", tokens: pair });
    expect(fetchImpl).toHaveBeenCalledWith("http://api/auth/refresh", expect.objectContaining({ method: "POST" }));
  });
  it("says rejected on 401 and unreachable when the API is down", async () => {
    const rejected = vi.fn<typeof fetch>().mockResolvedValue(new Response("{}", { status: 401 }));
    const down = vi.fn<typeof fetch>().mockRejectedValue(new TypeError("fetch failed"));
    await expect(refreshViaApi("http://api", rejected)("r")).resolves.toEqual({ kind: "rejected" });
    await expect(refreshViaApi("http://api", down)("r")).resolves.toEqual({ kind: "unreachable" });
  });
});

describe("singleFlight", () => {
  it("shares one call between concurrent refreshes of the same token", async () => {
    let resolve!: (o: RefreshOutcome) => void;
    const call = vi.fn<RefreshCall>(() => new Promise<RefreshOutcome>((r) => (resolve = r)));
    const refresh = singleFlight(call);
    const a = refresh("same");
    const b = refresh("same");
    resolve({ kind: "ok", tokens: pair });
    await expect(Promise.all([a, b])).resolves.toHaveLength(2);
    expect(call).toHaveBeenCalledTimes(1);
  });
  it("makes a new call once the previous one settled", async () => {
    const call = vi.fn<RefreshCall>(async (): Promise<RefreshOutcome> => ({ kind: "rejected" }));
    const refresh = singleFlight(call);
    await refresh("t");
    await refresh("t");
    expect(call).toHaveBeenCalledTimes(2);
  });
});
