import type { Certification } from '../../src/prisma/generated/prisma/enums.js';
import type {
  TmdbMovie,
  TmdbPerson,
  TmdbReleaseDates,
  TmdbVideo,
} from './tmdb-types.js';

// Pure functions: TMDB JSON → the rows we write. The field table in
// SPEC-tmdb-import.md ("What is imported") is the source of truth.

const IMAGE_BASE = 'https://image.tmdb.org/t/p';
export const CAST_LIMIT = 10;
export const KEYWORD_LIMIT = 10;
export const TRAILER_LIMIT = 2;
export const PHOTO_LIMIT = 5;

// TMDB genre names that differ from the ones the seed already uses.
const GENRE_ALIASES: Record<string, string> = { 'Science Fiction': 'Sci-Fi' };

const US_CERTIFICATIONS: Record<string, Certification> = {
  G: 'G',
  PG: 'PG',
  'PG-13': 'PG_13',
  R: 'R',
  'NC-17': 'NC_17',
};

export type ImportedCredit =
  | { role: 'DIRECTOR' | 'WRITER'; personTmdbId: number; order: number }
  | {
      role: 'CAST';
      personTmdbId: number;
      order: number;
      character: string | null;
    };

export type ImportedMovie = {
  tmdbId: number;
  title: string;
  releaseYear: number;
  runtimeMinutes: number | null;
  synopsis: string | null;
  posterUrl: string | null;
  certification: Certification;
  genres: string[];
  keywords: string[];
  credits: ImportedCredit[];
  trailers: { title: string; youtubeUrl: string }[];
  photos: { url: string }[];
};

export type ImportedPerson = {
  tmdbId: number;
  name: string;
  bio: string | null;
  birthDate: Date | null;
  photoUrl: string | null;
};

const textOrNull = (value: string | null | undefined): string | null => {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
};

const imageUrl = (size: string, path: string | null | undefined) =>
  path ? `${IMAGE_BASE}/${size}${path}` : null;

const unique = <T>(items: T[]): T[] => [...new Set(items)];

const DAY = /^(\d{4})-\d{2}-\d{2}$/;

/** "2010-07-15" → 2010; no (or a malformed) date → null. */
export function releaseYearOf(date: string | null | undefined): number | null {
  const match = DAY.exec(date ?? '');
  return match ? Number(match[1]) : null;
}

/** US release dates: the first certification that is one of G … NC-17. */
export function certificationOf(
  releaseDates: TmdbReleaseDates | undefined,
): Certification {
  const us = releaseDates?.results?.find((r) => r.iso_3166_1 === 'US');
  for (const { certification } of us?.release_dates ?? []) {
    const mapped = US_CERTIFICATIONS[certification?.trim() ?? ''];
    if (mapped) return mapped;
  }
  return 'NOT_RATED';
}

export const genreNameOf = (tmdbName: string): string =>
  GENRE_ALIASES[tmdbName] ?? tmdbName;

/**
 * Directors (job = Director, all of them), Writers (department = Writing, one
 * Credit per Person whatever the job: Screenplay, Novel…), then the first 10
 * Cast by TMDB's `order`, renumbered 0–9.
 */
export function creditsOf(movie: TmdbMovie): ImportedCredit[] {
  const crew = movie.credits?.crew ?? [];
  const directors = unique(
    crew.filter((c) => c.job === 'Director').map((c) => c.id),
  );
  const writers = unique(
    crew.filter((c) => c.department === 'Writing').map((c) => c.id),
  );

  // The DB allows one Credit per Person and role, so an actor listed twice
  // keeps only their first (lowest order) character.
  const seenCast = new Set<number>();
  const cast = [...(movie.credits?.cast ?? [])]
    .sort((a, b) => a.order - b.order)
    .filter((c) => {
      if (seenCast.has(c.id)) return false;
      seenCast.add(c.id);
      return true;
    })
    .slice(0, CAST_LIMIT);

  return [
    ...directors.map((personTmdbId, order) => ({
      role: 'DIRECTOR' as const,
      personTmdbId,
      order,
    })),
    ...writers.map((personTmdbId, order) => ({
      role: 'WRITER' as const,
      personTmdbId,
      order,
    })),
    ...cast.map((c, order) => ({
      role: 'CAST' as const,
      personTmdbId: c.id,
      order,
      character: textOrNull(c.character),
    })),
  ];
}

/** YouTube Trailers only; official ones first, then TMDB's order; at most 2. */
export function trailersOf(
  videos: TmdbVideo[] | undefined,
): ImportedMovie['trailers'] {
  return (videos ?? [])
    .filter((v) => v.site === 'YouTube' && v.type === 'Trailer' && v.key)
    .map((video, index) => ({ video, index }))
    .sort(
      (a, b) =>
        Number(b.video.official === true) - Number(a.video.official === true) ||
        a.index - b.index,
    )
    .slice(0, TRAILER_LIMIT)
    .map(({ video }) => ({
      title: textOrNull(video.name) ?? 'Trailer',
      youtubeUrl: `https://www.youtube.com/watch?v=${encodeURIComponent(video.key)}`,
    }));
}

/** `null` means "skip this Movie": it has no release date. */
export function mapMovie(movie: TmdbMovie): ImportedMovie | null {
  const releaseYear = releaseYearOf(movie.release_date);
  if (releaseYear === null) return null;

  return {
    tmdbId: movie.id,
    title: movie.title,
    releaseYear,
    runtimeMinutes: movie.runtime ? movie.runtime : null,
    synopsis: textOrNull(movie.overview),
    posterUrl: imageUrl('w500', movie.poster_path),
    certification: certificationOf(movie.release_dates),
    genres: unique((movie.genres ?? []).map((g) => genreNameOf(g.name))),
    keywords: unique((movie.keywords?.keywords ?? []).map((k) => k.name)).slice(
      0,
      KEYWORD_LIMIT,
    ),
    credits: creditsOf(movie),
    trailers: trailersOf(movie.videos?.results),
    photos: (movie.images?.backdrops ?? [])
      .slice(0, PHOTO_LIMIT)
      .map((b) => ({ url: `${IMAGE_BASE}/w1280${b.file_path}` })),
  };
}

export function mapPerson(person: TmdbPerson): ImportedPerson {
  const birthDate = DAY.test(person.birthday ?? '')
    ? new Date(`${person.birthday}T00:00:00Z`)
    : null;
  return {
    tmdbId: person.id,
    name: person.name,
    bio: textOrNull(person.biography),
    birthDate:
      birthDate && !Number.isNaN(birthDate.getTime()) ? birthDate : null,
    photoUrl: imageUrl('w185', person.profile_path),
  };
}
