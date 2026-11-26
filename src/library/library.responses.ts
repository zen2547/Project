import z from 'zod';
import { pageOf } from '../common/pagination.js';
import { communityRatingResponse } from '../catalogue/catalogue.responses.js';
import type { Expect, SameShape } from '../openapi/response-shape.js';
import type { WatchlistController } from './watchlist.controller.js';
import type { WatchedController } from './watched.controller.js';
import type { MeMovieController } from './me-movie.controller.js';

// Success response bodies of /me/watchlist, /me/watched and /me/movies,
// for the OpenAPI document. Checked against the controllers at build time.

export const movieCardResponse = z
  .object({
    id: z.number().int(),
    title: z.string(),
    releaseYear: z.number().int(),
    posterUrl: z.url().nullable(),
    communityRating: communityRatingResponse,
  })
  .meta({ id: 'MovieCard' });

export const watchlistResponse = pageOf(
  z
    .object({ addedAt: z.iso.datetime(), movie: movieCardResponse })
    .meta({ id: 'WatchlistItem' }),
  'Watchlist',
);

export const watchedResponse = pageOf(
  z
    .object({ watchedAt: z.iso.datetime(), movie: movieCardResponse })
    .meta({ id: 'WatchedEntry' }),
  'WatchedList',
);

export const myMovieStateResponse = z
  .object({
    inWatchlist: z.boolean(),
    watched: z.boolean(),
    myReview: z
      .object({ score: z.number().int(), comment: z.string().nullable() })
      .nullable(),
  })
  .meta({ id: 'MyMovieState' });

export type LibraryResponseChecks = [
  Expect<SameShape<typeof watchlistResponse, WatchlistController['list']>>,
  Expect<SameShape<typeof watchedResponse, WatchedController['list']>>,
  Expect<SameShape<typeof myMovieStateResponse, MeMovieController['state']>>,
];
