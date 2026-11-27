import { KNOWN_SEARCH_URLS } from './known-search-urls.js';

describe('KNOWN_SEARCH_URLS (keyed by TMDB provider id)', () => {
  it('knows the Thai providers from the spec table', () => {
    expect(KNOWN_SEARCH_URLS.get(8)).toBe(
      'https://www.netflix.com/search?q={query}',
    );
    expect(KNOWN_SEARCH_URLS.get(119)).toBe(
      'https://www.primevideo.com/search?phrase={query}',
    );
    expect(KNOWN_SEARCH_URLS.get(122)).toContain('hotstar.com/th/');
    // Apple TV (350) and Apple TV Store (2) share one template.
    expect(KNOWN_SEARCH_URLS.get(350)).toBe(KNOWN_SEARCH_URLS.get(2));
  });

  it('every template is https and has exactly one {query}', () => {
    for (const template of KNOWN_SEARCH_URLS.values()) {
      expect(template.startsWith('https://')).toBe(true);
      expect(template.split('{query}')).toHaveLength(2);
    }
  });

  it('an unknown provider has no template', () => {
    expect(KNOWN_SEARCH_URLS.get(999_999)).toBeUndefined();
  });
});
