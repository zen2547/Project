import { NextRequest } from "next/server";
import { vi } from "vitest";
import { handleSession } from "./handle-session";
import type { RefreshCall, RefreshOutcome } from "./refresh";

const NOW = 1_800_000_000_000;
const jwt = (secondsLeft: number) =>
  `h.${btoa(JSON.stringify({ sub: "1", exp: NOW / 1000 + secondsLeft })).replace(/=+$/, "")}.s`;
const fresh = { accessToken: jwt(900), refreshToken: "new-refresh", expiresIn: 900 };

function request(path: string, cookies: Record<string, string>) {
  const cookie = Object.entries(cookies)
    .map(([k, v]) => `${k}=${v}`)
    .join("; ");
  return new NextRequest(new URL(path, "http://localhost:3001"), { headers: cookie ? { cookie } : {} });
}
const refreshWith = (outcome: RefreshOutcome) => vi.fn<RefreshCall>().mockResolvedValue(outcome);
const setCookies = (res: Response) => res.headers.getSetCookie().join("\n");

describe("handleSession", () => {
  it("does nothing when the access token has more than a minute left", async () => {
    const refresh = refreshWith({ kind: "rejected" });
    const res = await handleSession(request("/movies", { rr_access: jwt(600), rr_refresh: "r" }), refresh, NOW);
    expect(refresh).not.toHaveBeenCalled();
    expect(res.headers.get("x-middleware-next")).toBe("1");
  });

  it("refreshes an expired access token and rotates both cookies", async () => {
    const refresh = refreshWith({ kind: "ok", tokens: fresh });
    const res = await handleSession(request("/me/watchlist", { rr_access: jwt(0), rr_refresh: "old" }), refresh, NOW);
    expect(refresh).toHaveBeenCalledWith("old");
    const cookies = setCookies(res);
    expect(cookies).toContain(`rr_access=${fresh.accessToken}`);
    expect(cookies).toContain("rr_refresh=new-refresh");
    expect(cookies).toMatch(/HttpOnly/i);
    // The page rendered by this same request already gets the new token.
    expect(res.headers.get("x-middleware-request-cookie") ?? "").toContain("rr_refresh=new-refresh");
  });

  it("refreshes when only the refresh cookie is left (a Member coming back after 20 min)", async () => {
    const refresh = refreshWith({ kind: "ok", tokens: fresh });
    await handleSession(request("/movies/4", { rr_refresh: "old" }), refresh, NOW);
    expect(refresh).toHaveBeenCalledOnce();
  });

  it("sends /me/* to Sign in with returnTo and clears cookies when the refresh token is revoked", async () => {
    const res = await handleSession(
      request("/me/watchlist?page=2", { rr_access: jwt(0), rr_refresh: "revoked" }),
      refreshWith({ kind: "rejected" }),
      NOW,
    );
    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe("http://localhost:3001/sign-in?returnTo=%2Fme%2Fwatchlist%3Fpage%3D2");
    expect(setCookies(res)).toMatch(/rr_access=;/);
    expect(setCookies(res)).toMatch(/rr_refresh=;/);
  });

  it("lets a public page continue as a Guest when the refresh token is revoked", async () => {
    const res = await handleSession(request("/movies/4", { rr_refresh: "revoked" }), refreshWith({ kind: "rejected" }), NOW);
    expect(res.status).toBe(200);
    expect(setCookies(res)).toMatch(/rr_refresh=;/);
  });

  it("keeps the cookies when the API is unreachable", async () => {
    const res = await handleSession(request("/me/watched", { rr_refresh: "r" }), refreshWith({ kind: "unreachable" }), NOW);
    expect(res.status).toBe(200);
    expect(setCookies(res)).toBe("");
  });

  it("sends a Guest without any session cookie from /me/* to Sign in", async () => {
    const res = await handleSession(request("/me/reviews", {}), refreshWith({ kind: "rejected" }), NOW);
    expect(res.headers.get("location")).toBe("http://localhost:3001/sign-in?returnTo=%2Fme%2Freviews");
  });

  it("keeps a Thai Member page in Thai when it sends them to Sign in (ADR 0004)", async () => {
    const res = await handleSession(request("/th/me/watchlist", {}), refreshWith({ kind: "rejected" }), NOW);
    expect(res.headers.get("location")).toBe("http://localhost:3001/th/sign-in?returnTo=%2Fme%2Fwatchlist");
  });

  it("treats /th/me like /me but not /thriller", async () => {
    const guest = await handleSession(request("/th/me", {}), refreshWith({ kind: "rejected" }), NOW);
    expect(guest.headers.get("location")).toContain("/th/sign-in");
    const other = await handleSession(request("/thriller", {}), refreshWith({ kind: "rejected" }), NOW);
    expect(other.headers.get("x-middleware-next")).toBe("1");
  });
});
