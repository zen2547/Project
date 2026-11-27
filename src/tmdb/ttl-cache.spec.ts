import { TtlCache } from './ttl-cache.js';

describe('TtlCache', () => {
  let now: number;
  beforeEach(() => {
    now = 0;
  });

  it('returns a value until it expires', () => {
    const cache = new TtlCache<string, number>(1000, () => now);
    cache.set('a', 1);
    now = 999;
    expect(cache.get('a')).toBe(1);
    now = 1000;
    expect(cache.get('a')).toBeUndefined();
  });

  it('drops the oldest entry past maxEntries', () => {
    const cache = new TtlCache<string, number>(1000, () => now, 2);
    cache.set('a', 1);
    cache.set('b', 2);
    cache.set('c', 3);
    expect(cache.get('a')).toBeUndefined();
    expect(cache.get('b')).toBe(2);
    expect(cache.get('c')).toBe(3);
  });

  it('restarts the clock when a key is set again', () => {
    const cache = new TtlCache<string, number>(1000, () => now);
    cache.set('a', 1);
    now = 800;
    cache.set('a', 2);
    now = 1500;
    expect(cache.get('a')).toBe(2);
  });
});
