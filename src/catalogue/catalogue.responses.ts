import z from 'zod';
import { pageOf } from '../common/pagination.js';
import type { Expect, SameShape } from '../openapi/response-shape.js';
import type { GenresController } from './genres/genres.controller.js';
import type { KeywordsController } from './keywords/keywords.controller.js';
import type { StreamingServicesController } from './streaming-services/streaming-services.controller.js';
import type { MoviesController } from './movies/movies.controller.js';
import type { CreditsController } from './movies/credits.controller.js';
import type { MediaController } from './movies/media.controller.js';
import type { PeopleController } from './people/people.controller.js';

// Success response bodies of the catalogue routes, for the OpenAPI document
// (SPEC-catalogue.md has the prose). The mappers in movie-page.ts,
// credit-view.ts and person.ts produce them; AuthResponseChecks-style
// assertions at the bottom keep the two in step at build time.

const id = z.number().int();
const httpsUrl = z.url();

// ─── taxonomy ───

export const genreResponse = z
  .object({
    id,
    name: z.string(),
    nameTh: z.string().nullable().meta({ description: 'Thai name' }),
  })
  .meta({ id: 'Genre' });

export const keywordResponse = z
  .object({ id, name: z.string() })
  .meta({ id: 'Keyword' });

// The service as a Streaming Link or a Member's My Services shows it.
export const streamingServiceRefResponse = z
  .object({ id, name: z.string(), logoUrl: httpsUrl.nullable() })
  .meta({ id: 'StreamingServiceRef' });

export const streamingServiceResponse = streamingServiceRefResponse
  .extend({
    searchUrl: httpsUrl.nullable().meta({
      description:
        'https template with {query} (the Movie title) for a search on the service; null when unknown',
    }),
  })
  .meta({ id: 'StreamingService' });

export const accessResponse = z.enum(['INCLUDED', 'FREE', 'RENT', 'BUY']).meta({
  id: 'Access',
  description:
    'INCLUDED in the subscription, FREE (maybe with ads), RENT or BUY',
});

// ─── movies ───

// Thai title (SPEC-web-i18n.md); null when the Movie has none.
export const titleTh = z
  .string()
  .nullable()
  .meta({ description: 'Thai title' });

export const certificationResponse = z
  .enum(['G', 'PG', 'PG_13', 'R', 'NC_17', 'NOT_RATED'])
  .meta({ id: 'Certification' });

export const communityRatingResponse = z
  .object({
    average: z.number().meta({ description: 'Mean Score, 1 decimal' }),
    count: z.number().int(),
  })
  .nullable()
  .meta({
    id: 'CommunityRating',
    description: 'null until the Movie has its first Review',
  });

export const movieListItemResponse = z
  .object({
    id,
    title: z.string(),
    titleTh,
    releaseYear: z.number().int(),
    certification: certificationResponse,
    runtimeMinutes: z.number().int().nullable(),
    posterUrl: httpsUrl.nullable(),
    communityRating: communityRatingResponse,
  })
  .meta({ id: 'MovieListItem' });

export const movieListResponse = pageOf(movieListItemResponse, 'MovieList');

const crewMember = z.object({ personId: id, name: z.string() });

export const trailerResponse = z
  .object({ id, title: z.string(), youtubeUrl: httpsUrl })
  .meta({ id: 'Trailer' });

export const photoResponse = z
  .object({ id, url: httpsUrl, caption: z.string().nullable() })
  .meta({ id: 'Photo' });

export const streamingLinkResponse = z
  .object({
    service: streamingServiceRefResponse,
    access: accessResponse,
    url: httpsUrl,
  })
  .meta({ id: 'StreamingLink' });

export const moviePageResponse = z
  .object({
    id,
    title: z.string(),
    titleTh,
    releaseYear: z.number().int(),
    certification: certificationResponse,
    runtimeMinutes: z.number().int().nullable(),
    synopsis: z.string().nullable(),
    synopsisTh: z.string().nullable().meta({ description: 'Thai synopsis' }),
    posterUrl: httpsUrl.nullable(),
    genres: z.array(genreResponse),
    keywords: z.array(keywordResponse),
    directors: z.array(crewMember),
    writers: z.array(crewMember),
    stars: z
      .array(crewMember.extend({ character: z.string().nullable() }))
      .meta({ description: 'The first 3 Cast in billing order' }),
    trailers: z.array(trailerResponse),
    photos: z.array(photoResponse),
    communityRating: communityRatingResponse,
    streamingLinks: z.array(streamingLinkResponse).meta({
      description: 'Sorted Included, Free, Rent, Buy, then by service name',
    }),
    streamingCheckedAt: z.iso.datetime().nullable().meta({
      description:
        'When the Import last read where-to-watch data for this Movie; null if never',
    }),
  })
  .meta({ id: 'MoviePage' });

// ─── credits ───

export const creditResponse = z
  .object({
    creditId: id,
    personId: id,
    name: z.string(),
    role: z.enum(['DIRECTOR', 'WRITER', 'CAST']),
    character: z.string().nullable(),
    order: z.number().int(),
  })
  .meta({ id: 'Credit' });

export const movieCreditsResponse = z
  .object({
    directors: z.array(creditResponse),
    writers: z.array(creditResponse),
    cast: z.array(creditResponse),
  })
  .meta({ id: 'MovieCredits' });

// ─── people ───

export const personSummaryResponse = z
  .object({ id, name: z.string(), photoUrl: httpsUrl.nullable() })
  .meta({ id: 'PersonSummary' });

export const personListResponse = pageOf(personSummaryResponse, 'PersonList');

export const personDetailsResponse = personSummaryResponse
  .extend({
    bio: z.string().nullable(),
    birthDate: z.iso.date().nullable(),
  })
  .meta({ id: 'PersonDetails' });

export const personPageResponse = personDetailsResponse
  .extend({
    filmography: z.array(
      z.object({
        creditId: id,
        role: z.enum(['DIRECTOR', 'WRITER', 'CAST']),
        character: z.string().nullable(),
        movie: z.object({
          id,
          title: z.string(),
          titleTh,
          releaseYear: z.number().int(),
          posterUrl: httpsUrl.nullable(),
        }),
      }),
    ),
  })
  .meta({ id: 'PersonPage' });

export type CatalogueResponseChecks = [
  Expect<SameShape<z.ZodArray<typeof genreResponse>, GenresController['list']>>,
  Expect<SameShape<typeof genreResponse, GenresController['create']>>,
  Expect<SameShape<typeof genreResponse, GenresController['rename']>>,
  Expect<
    SameShape<z.ZodArray<typeof keywordResponse>, KeywordsController['list']>
  >,
  Expect<SameShape<typeof keywordResponse, KeywordsController['create']>>,
  Expect<SameShape<typeof keywordResponse, KeywordsController['rename']>>,
  Expect<
    SameShape<
      z.ZodArray<typeof streamingServiceResponse>,
      StreamingServicesController['list']
    >
  >,
  Expect<
    SameShape<
      typeof streamingServiceResponse,
      StreamingServicesController['create']
    >
  >,
  Expect<
    SameShape<
      typeof streamingServiceResponse,
      StreamingServicesController['update']
    >
  >,
  Expect<SameShape<typeof movieListResponse, MoviesController['list']>>,
  Expect<SameShape<typeof moviePageResponse, MoviesController['getPage']>>,
  Expect<SameShape<typeof moviePageResponse, MoviesController['create']>>,
  Expect<SameShape<typeof moviePageResponse, MoviesController['update']>>,
  Expect<SameShape<typeof movieCreditsResponse, CreditsController['list']>>,
  Expect<SameShape<typeof creditResponse, CreditsController['create']>>,
  Expect<SameShape<typeof creditResponse, CreditsController['update']>>,
  Expect<SameShape<typeof trailerResponse, MediaController['addTrailer']>>,
  Expect<SameShape<typeof photoResponse, MediaController['addPhoto']>>,
  Expect<
    SameShape<typeof streamingLinkResponse, MediaController['putStreamingLink']>
  >,
  Expect<SameShape<typeof personListResponse, PeopleController['list']>>,
  Expect<SameShape<typeof personPageResponse, PeopleController['getPage']>>,
  Expect<SameShape<typeof personDetailsResponse, PeopleController['create']>>,
  Expect<SameShape<typeof personDetailsResponse, PeopleController['update']>>,
];
