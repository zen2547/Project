import { TooManyRequestsException } from '../common/too-many-requests.exception.js';

// Sliding-window limit per Member, in memory (SPEC-add-from-tmdb.md: 30
// searches and 10 adds a minute). One API process, so no shared store is
// needed. The clock is injected so tests can move time.
export class MemberRateLimiter {
  // Member id → timestamps (ms) of their requests inside the window.
  private readonly hits = new Map<number, number[]>();

  constructor(
    private readonly limit: number,
    private readonly windowMs: number,
    private readonly now: () => number,
    private readonly message: string,
  ) {}

  /** Counts one request, or throws 429 with the seconds until a slot frees up. */
  consume(memberId: number): void {
    const now = this.now();
    const recent = (this.hits.get(memberId) ?? []).filter(
      (at) => at > now - this.windowMs,
    );
    const oldest = recent[0];
    if (recent.length >= this.limit && oldest !== undefined) {
      this.hits.set(memberId, recent);
      const waitMs = oldest + this.windowMs - now;
      throw new TooManyRequestsException(
        this.message,
        Math.max(1, Math.ceil(waitMs / 1000)),
      );
    }
    recent.push(now);
    this.hits.set(memberId, recent);
    this.sweep(now);
  }

  // Members who stopped asking would stay in the map forever: drop them once
  // the map grows.
  private sweep(now: number): void {
    if (this.hits.size < 1000) return;
    for (const [id, times] of this.hits) {
      const last = times[times.length - 1];
      if (last === undefined || last <= now - this.windowMs)
        this.hits.delete(id);
    }
  }
}
