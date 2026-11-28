import z from 'zod';
import type { Expect, SameShape } from '../openapi/response-shape.js';
import type { TmdbController } from './tmdb.controller.js';

// Success response bodies of /tmdb/*, for the OpenAPI document
// (SPEC-add-from-tmdb.md). Checked against the controller at build time.

export const tmdbSearchResponse = z
  .object({
    data: z.array(
      z
        .object({
          tmdbId: z.number().int(),
          title: z.string(),
          releaseYear: z.number().int().nullable(),
          posterUrl: z
            .url()
            .nullable()
            .meta({ description: 'TMDB w185 poster' }),
          movieId: z.number().int().nullable().meta({
            description:
              "Our Movie's id when this film is already in Lumen, else null",
          }),
        })
        .meta({ id: 'TmdbSearchItem' }),
    ),
    meta: z.object({ page: z.number().int(), totalPages: z.number().int() }),
  })
  .meta({ id: 'TmdbSearch' });

export const addedMovieResponse = z
  .object({ movieId: z.number().int() })
  .meta({ id: 'AddedMovie' });

export type TmdbResponseChecks = [
  Expect<SameShape<typeof tmdbSearchResponse, TmdbController['search']>>,
  Expect<SameShape<typeof addedMovieResponse, TmdbController['add']>>,
];
