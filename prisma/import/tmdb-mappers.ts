import type {
  Access,
  Certification,
} from '../../src/prisma/generated/prisma/enums.js';
import type {
  TmdbMovie,
  TmdbPerson,
  TmdbProvider,
  TmdbReleaseDates,
  TmdbVideo,
  TmdbWatchRegion,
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

/** The only country whose watch providers are imported (SPEC-where-to-watch.md). */
export const WATCH_REGION = 'TH';

/** One provider in one TMDB group, as the Access it gives. */
export type ImportedProvider = {
  providerTmdbId: number;
  name: string;
  logoPath: string | null;
  access: Access;
};

export type ImportedWatch = {
  /** TMDB's own "where to watch" page for this Movie (the URL fallback). */
  link: string | null;
  providers: ImportedProvider[];
};

export type ImportedMovie = {
  tmdbId: number;
  title: string;
  titleTh: string | null;
  releaseYear: number;
  runtimeMinutes: number | null;
  synopsis: string | null;
  synopsisTh: string | null;
  /** TMDB's genre ids next to our (aliased) names, for Genre.nameTh. */
  genreRefs: { tmdbId: number; name: string }[];
  /** `null`: TMDB lists nothing for Thailand. The Import still clears old links. */
  watch: ImportedWatch | null;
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

// TMDB groups → Access. `free` and `ads` are both Free.
const ACCESS_OF_GROUP = [
  ['flatrate', 'INCLUDED'],
  ['free', 'FREE'],
  ['ads', 'FREE'],
  ['rent', 'RENT'],
  ['buy', 'BUY'],
] as const satisfies readonly (readonly [keyof TmdbWatchRegion, Access])[];

/**
 * Thailand's watch providers → one entry per provider and Access. A provider
 * in two groups (say flatrate and rent) gives two; `free` + `ads` for the same
 * provider give one Free. `null` when TMDB has no entry for Thailand.
 */
export function watchOf(movie: TmdbMovie): ImportedWatch | null {
  const region = movie['watch/providers']?.results?.[WATCH_REGION];
  if (!region) return null;

  const providers: ImportedProvider[] = [];
  const seen = new Set<string>();
  for (const [group, access] of ACCESS_OF_GROUP) {
    const list: TmdbProvider[] = region[group] ?? [];
    for (const p of list) {
      const key = `${p.provider_id}:${access}`;
      if (seen.has(key)) continue;
      seen.add(key);
      providers.push({
        providerTmdbId: p.provider_id,
        name: p.provider_name,
        logoPath: p.logo_path ?? null,
        access,
      });
    }
  }
  return { link: textOrNull(region.link), providers };
}

/** The Thai translation's title/overview; `null` when missing, empty or (title) same as English. */
export function thaiTextOf(movie: TmdbMovie): {
  titleTh: string | null;
  synopsisTh: string | null;
} {
  const th = movie.translations?.translations?.find(
    (t) => t.iso_639_1 === 'th',
  );
  const title = textOrNull(th?.data?.title);
  return {
    titleTh: title !== null && title !== movie.title.trim() ? title : null,
    synopsisTh: textOrNull(th?.data?.overview),
  };
}

/**
 * Where a Streaming Link sends you: the service's search template with
 * {query} replaced by the URL-encoded English title; without a template,
 * TMDB's own "where to watch" page (null if TMDB gave none).
 */
export function streamingUrlOf(
  searchUrl: string | null,
  title: string,
  tmdbLink: string | null,
): string | null {
  if (searchUrl) {
    return searchUrl.replaceAll('{query}', encodeURIComponent(title));
  }
  return tmdbLink;
}

/** `null` means "skip this Movie": it has no release date. */
export function mapMovie(movie: TmdbMovie): ImportedMovie | null {
  const releaseYear = releaseYearOf(movie.release_date);
  if (releaseYear === null) return null;

  return {
    tmdbId: movie.id,
    title: movie.title,
    ...thaiTextOf(movie),
    releaseYear,
    runtimeMinutes: movie.runtime ? movie.runtime : null,
    synopsis: textOrNull(movie.overview),
    genreRefs: (movie.genres ?? []).map((g) => ({
      tmdbId: g.id,
      name: genreNameOf(g.name),
    })),
    watch: watchOf(movie),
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
