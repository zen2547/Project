import type { TokenPair } from "./cookies";

export type RefreshOutcome =
  | { kind: "ok"; tokens: TokenPair }
  | { kind: "rejected" } // 401: the refresh token is unknown, expired, revoked or reused
  | { kind: "unreachable" }; // the API is down: keep the cookies and let the page show its error

export type RefreshCall = (refreshToken: string) => Promise<RefreshOutcome>;

/** Calls POST /auth/refresh. `fetchImpl` is injectable for tests. */
export function refreshViaApi(apiUrl: string, fetchImpl: typeof fetch = fetch): RefreshCall {
  return async (refreshToken) => {
    let response: Response;
    try {
      response = await fetchImpl(`${apiUrl}/auth/refresh`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refreshToken }),
        cache: "no-store",
      });
    } catch {
      return { kind: "unreachable" };
    }
    if (response.status === 401 || response.status === 400) return { kind: "rejected" };
    if (!response.ok) return { kind: "unreachable" };
    return { kind: "ok", tokens: (await response.json()) as TokenPair };
  };
}

/**
 * Single-flight (SPEC-web-session rule 4): concurrent refreshes with the same refresh token inside
 * one server process share one API call. Two browser tabs on two processes are covered by the API's
 * 10 s grace window instead.
 */
export function singleFlight(call: RefreshCall): RefreshCall {
  const inFlight = new Map<string, Promise<RefreshOutcome>>();
  return (refreshToken) => {
    const pending = inFlight.get(refreshToken);
    if (pending) return pending;
    const promise = call(refreshToken).finally(() => inFlight.delete(refreshToken));
    inFlight.set(refreshToken, promise);
    return promise;
  };
}
