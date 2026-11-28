// DI tokens for the TMDB module. Tests replace both: a fake client with
// fixture JSON (the real TMDB is never called) and a clock they can move.
export const TMDB_CLIENT = Symbol('TMDB_CLIENT');
export const TMDB_CLOCK = Symbol('TMDB_CLOCK');

/** Milliseconds since the epoch, like `Date.now`. */
export type Clock = () => number;
