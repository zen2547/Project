import z from 'zod';
import { pageOf } from '../common/pagination.js';
import { titleTh } from '../catalogue/catalogue.responses.js';
import type { Expect, SameShape } from '../openapi/response-shape.js';
import type { ReviewsController } from './reviews.controller.js';
import type { MeReviewsController } from './me-reviews.controller.js';

// Success response bodies of the Review routes, for the OpenAPI document.
// Checked against the controllers at build time.

const score = z.number().int().min(1).max(10);

export const myReviewResponse = z
  .object({
    id: z.number().int(),
    movieId: z.number().int(),
    score,
    comment: z.string().nullable(),
    createdAt: z.iso.datetime(),
    updatedAt: z.iso.datetime(),
  })
  .meta({ id: 'MyReview' });

export const movieReviewsResponse = pageOf(
  z
    .object({
      id: z.number().int(),
      score,
      comment: z.string().nullable(),
      createdAt: z.iso.datetime(),
      updatedAt: z.iso.datetime(),
      author: z.object({ id: z.number().int(), displayName: z.string() }),
    })
    .meta({ id: 'PublicReview' }),
  'MovieReviews',
);

export const myReviewsResponse = pageOf(
  myReviewResponse
    .extend({
      movie: z.object({
        id: z.number().int(),
        title: z.string(),
        titleTh,
        releaseYear: z.number().int(),
        posterUrl: z.url().nullable(),
      }),
    })
    .meta({ id: 'MyListedReview' }),
  'MyReviews',
);

export type ReviewsResponseChecks = [
  Expect<SameShape<typeof movieReviewsResponse, ReviewsController['list']>>,
  Expect<SameShape<typeof myReviewResponse, ReviewsController['put']>>,
  Expect<SameShape<typeof myReviewsResponse, MeReviewsController['list']>>,
];
