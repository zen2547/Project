import { TooManyRequestsException } from '../common/too-many-requests.exception.js';
import { MemberRateLimiter } from './member-rate-limiter.js';

describe('MemberRateLimiter', () => {
  let now: number;
  const limiter = () =>
    new MemberRateLimiter(3, 60_000, () => now, 'Too many, wait');

  beforeEach(() => {
    now = 1_000_000;
  });

  const retryAfter = (fn: () => void): number => {
    try {
      fn();
    } catch (error) {
      if (error instanceof TooManyRequestsException) {
        return error.retryAfterSeconds;
      }
      throw error;
    }
    throw new Error('expected a 429');
  };

  it('allows up to the limit, then answers 429', () => {
    const l = limiter();
    l.consume(1);
    l.consume(1);
    l.consume(1);
    expect(() => l.consume(1)).toThrow(TooManyRequestsException);
  });

  it('counts each Member separately', () => {
    const l = limiter();
    for (let i = 0; i < 3; i += 1) l.consume(1);
    expect(() => l.consume(2)).not.toThrow();
  });

  it('says how many seconds until the oldest hit leaves the window', () => {
    const l = limiter();
    l.consume(1);
    now += 10_000;
    l.consume(1);
    l.consume(1);
    now += 20_000;
    // The first hit was 30 s ago: a slot frees in 30 s.
    expect(retryAfter(() => l.consume(1))).toBe(30);
  });

  it('rounds Retry-After up and never says 0', () => {
    const l = limiter();
    for (let i = 0; i < 3; i += 1) l.consume(1);
    now += 59_999;
    expect(retryAfter(() => l.consume(1))).toBe(1);
  });

  it('lets a Member back in once the window has passed', () => {
    const l = limiter();
    for (let i = 0; i < 3; i += 1) l.consume(1);
    now += 60_000;
    expect(() => l.consume(1)).not.toThrow();
  });

  it('does not count a refused request', () => {
    const l = limiter();
    for (let i = 0; i < 3; i += 1) l.consume(1);
    now += 30_000;
    expect(() => l.consume(1)).toThrow();
    expect(() => l.consume(1)).toThrow();
    // Only the three real hits count, so all three leave together.
    now += 30_000;
    expect(() => l.consume(1)).not.toThrow();
  });
});
