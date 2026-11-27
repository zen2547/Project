import type {
  Access,
  Certification,
  CreditRole,
  Prisma,
} from '../../prisma/generated/prisma/client.js';
import type { MovieListRow, MoviePageRow } from './movies.repository.js';

export type CommunityRating = { average: number; count: number } | null;

// No Reviews yet → null, never { average: 0 }: 0 would read as "terrible".
export function toCommunityRating(
  ratingAvg: Prisma.Decimal | null,
  reviewCount: number,
): CommunityRating {
  return ratingAvg === null
    ? null
    : { average: ratingAvg.toNumber(), count: reviewCount };
}

// One row of GET /movies.
export type MovieListItem = {
  id: number;
  title: string;
  titleTh: string | null;
  releaseYear: number;
  certification: Certification;
  runtimeMinutes: number | null;
  posterUrl: string | null;
  communityRating: CommunityRating;
};

export function toMovieListItem(row: MovieListRow): MovieListItem {
  return {
    id: row.id,
    title: row.title,
    titleTh: row.titleTh,
    releaseYear: row.releaseYear,
    certification: row.certification,
    runtimeMinutes: row.runtimeMinutes,
    posterUrl: row.posterUrl,
    communityRating: toCommunityRating(row.ratingAvg, row.reviewCount),
  };
}

// How many Cast Credits the page header shows as "Stars".
export const STAR_COUNT = 3;

type CrewMember = { personId: number; name: string };

export type StreamingLinkView = {
  service: { id: number; name: string; logoUrl: string | null };
  access: Access;
  url: string;
};

// The response shape of GET /movies/:id (SPEC-catalogue.md).
export type MoviePage = {
  id: number;
  title: string;
  titleTh: string | null;
  releaseYear: number;
  certification: Certification;
  runtimeMinutes: number | null;
  synopsis: string | null;
  synopsisTh: string | null;
  posterUrl: string | null;
  genres: { id: number; name: string; nameTh: string | null }[];
  keywords: { id: number; name: string }[];
  directors: CrewMember[];
  writers: CrewMember[];
  stars: (CrewMember & { character: string | null })[];
  trailers: { id: number; title: string; youtubeUrl: string }[];
  photos: { id: number; url: string; caption: string | null }[];
  communityRating: CommunityRating;
  streamingLinks: StreamingLinkView[];
  streamingCheckedAt: Date | null;
};

// Included → Free → Rent → Buy (SPEC-where-to-watch.md): what the family can
// watch without paying extra comes first.
const ACCESS_RANK: Record<Access, number> = {
  INCLUDED: 0,
  FREE: 1,
  RENT: 2,
  BUY: 3,
};

export const toStreamingLink = ({
  service,
  access,
  url,
}: {
  service: { id: number; name: string; logoUrl: string | null };
  access: Access;
  url: string;
}): StreamingLinkView => ({
  service: { id: service.id, name: service.name, logoUrl: service.logoUrl },
  access,
  url,
});

// `Array.sort` is stable, so links with the same Access keep the order they
// arrived in (the repository sorts by service name).
export const sortByAccess = <T extends { access: Access }>(links: T[]): T[] =>
  [...links].sort((a, b) => ACCESS_RANK[a.access] - ACCESS_RANK[b.access]);

export function toMoviePage(movie: MoviePageRow): MoviePage {
  // `credits` arrive in billing order, so the first CAST are the stars.
  const byRole = (role: CreditRole) =>
    movie.credits.filter((c) => c.role === role);
  const crew = (role: CreditRole) =>
    byRole(role).map((c) => ({ personId: c.person.id, name: c.person.name }));

  return {
    id: movie.id,
    title: movie.title,
    titleTh: movie.titleTh,
    releaseYear: movie.releaseYear,
    certification: movie.certification,
    runtimeMinutes: movie.runtimeMinutes,
    synopsis: movie.synopsis,
    synopsisTh: movie.synopsisTh,
    posterUrl: movie.posterUrl,
    genres: movie.genres.map(({ id, name, nameTh }) => ({ id, name, nameTh })),
    keywords: movie.keywords.map(({ id, name }) => ({ id, name })),
    directors: crew('DIRECTOR'),
    writers: crew('WRITER'),
    stars: byRole('CAST')
      .slice(0, STAR_COUNT)
      .map((c) => ({
        personId: c.person.id,
        name: c.person.name,
        character: c.character,
      })),
    trailers: movie.trailers.map(({ id, title, youtubeUrl }) => ({
      id,
      title,
      youtubeUrl,
    })),
    photos: movie.photos.map(({ id, url, caption }) => ({ id, url, caption })),
    communityRating: toCommunityRating(movie.ratingAvg, movie.reviewCount),
    streamingLinks: sortByAccess(movie.streamingLinks).map(toStreamingLink),
    streamingCheckedAt: movie.streamingCheckedAt,
  };
}
