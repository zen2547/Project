// `searchUrl` templates (SPEC-where-to-watch.md, "Search URL templates") keyed
// by TMDB watch-provider id, so a Streaming Service the Import creates or
// claims gets one. Only providers in TMDB's Thailand list
// (GET /watch/providers/movie?watch_region=TH, checked 2026-11-27).
// YouTube and Google Play Movies are NOT in that list, so they have no entry:
// add their ids here if TMDB ever lists them.
export const KNOWN_SEARCH_URLS: ReadonlyMap<number, string> = new Map([
  [8, 'https://www.netflix.com/search?q={query}'], // Netflix
  [119, 'https://www.primevideo.com/search?phrase={query}'], // Amazon Prime Video
  [122, 'https://www.hotstar.com/th/explore?search_query={query}'], // Disney+ (Hotstar in Thailand)
  [350, 'https://tv.apple.com/th/search?term={query}'], // Apple TV
  [2, 'https://tv.apple.com/th/search?term={query}'], // Apple TV Store
]);
