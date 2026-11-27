import type {
  Prisma,
  PrismaClient,
} from '../../src/prisma/generated/prisma/client.js';
import type { TmdbClient } from './tmdb-client.js';
import {
  mapMovie,
  mapPerson,
  type ImportedMovie,
  type ImportedPerson,
} from './tmdb-mappers.js';

// The TMDB Import (SPEC-tmdb-import.md). Uses Prisma directly, like the seed.
//
// Owned by the Import, replaced on every run: a Movie's fields, Genres,
// Keywords, Credits, Trailers and Photos.
// Never touched: Reviews, ratingAvg / reviewCount (ADR 0001), Watchlist,
// Watched and Streaming Links.

export type ImportSummary = {
  moviesCreated: number;
  moviesUpdated: number;
  peopleCreated: number;
  peopleUpdated: number;
  skipped: number;
};

export type ImportLog = {
  info: (message: string) => void;
  warn: (message: string) => void;
};

/**
 * Which Movies to import: TMDB's Top Rated (the first `limit`), or every Movie
 * already in our catalogue with a tmdbId (`--existing`), by id.
 */
export type ImportOptions = (
  { source?: 'top-rated'; limit: number } | { source: 'existing' }
) & { log?: ImportLog };

type Tx = Prisma.TransactionClient;

type MovieResult = {
  title: string;
  releaseYear: number;
  created: boolean;
  peopleCreated: number;
  peopleUpdated: number;
  // tmdbId → Person.id for every Person written in this Movie's transaction.
  people: Map<number, number>;
};

const silent: ImportLog = { info: () => {}, warn: () => {} };

const messageOf = (error: unknown) =>
  error instanceof Error ? error.message : String(error);

export async function importFromTmdb(
  prisma: PrismaClient,
  client: TmdbClient,
  options: ImportOptions,
): Promise<ImportSummary> {
  const summary: ImportSummary = {
    moviesCreated: 0,
    moviesUpdated: 0,
    peopleCreated: 0,
    peopleUpdated: 0,
    skipped: 0,
  };
  // Rule 6: a Person is fetched and updated once per run (from the first
  // Movie that mentions them); later Movies reuse the row.
  const peopleThisRun = new Map<number, number>();

  const log = options.log ?? silent;
  // Both sources go through the same per-Movie upsert below, so every rule
  // (replace Import-owned parts, never touch Reviews…) holds for both.
  const ids =
    options.source === 'existing'
      ? await existingTmdbIds(prisma)
      : await client.topRatedMovieIds(options.limit);
  for (const [index, tmdbId] of ids.entries()) {
    const label = `[${index + 1}/${ids.length}]`;
    try {
      const result = await importMovie(prisma, client, tmdbId, peopleThisRun);
      if (!result) {
        summary.skipped += 1;
        log.warn(`${label} skipped TMDB movie ${tmdbId}: no release date`);
        continue;
      }
      // Only after the transaction committed: a rolled-back Movie must not
      // leave Person ids behind that no longer exist.
      for (const [personTmdbId, personId] of result.people) {
        peopleThisRun.set(personTmdbId, personId);
      }
      if (result.created) summary.moviesCreated += 1;
      else summary.moviesUpdated += 1;
      summary.peopleCreated += result.peopleCreated;
      summary.peopleUpdated += result.peopleUpdated;
      log.info(
        `${label} ${result.created ? 'created' : 'updated'} ${result.title} (${result.releaseYear})`,
      );
    } catch (error) {
      // Rule 4: this Movie rolled back; carry on with the next one.
      summary.skipped += 1;
      log.warn(`${label} skipped TMDB movie ${tmdbId}: ${messageOf(error)}`);
    }
  }
  return summary;
}

/** Every tmdbId in our catalogue, oldest Movie first. */
async function existingTmdbIds(prisma: PrismaClient): Promise<number[]> {
  const rows = await prisma.movie.findMany({
    where: { tmdbId: { not: null } },
    select: { tmdbId: true },
    orderBy: { id: 'asc' },
  });
  return rows.flatMap((row) => (row.tmdbId === null ? [] : [row.tmdbId]));
}

async function importMovie(
  prisma: PrismaClient,
  client: TmdbClient,
  tmdbId: number,
  peopleThisRun: ReadonlyMap<number, number>,
): Promise<MovieResult | null> {
  // All TMDB calls happen before the transaction, so it stays short.
  const movie = mapMovie(await client.movie(tmdbId));
  if (!movie) return null;

  const toFetch = [...new Set(movie.credits.map((c) => c.personTmdbId))].filter(
    (id) => !peopleThisRun.has(id),
  );
  const people = await Promise.all(
    toFetch.map(async (id) => mapPerson(await client.person(id))),
  );

  // Rule 4: one transaction per Movie.
  return prisma.$transaction(
    async (tx) => {
      const written = new Map<number, number>();
      let peopleCreated = 0;
      let peopleUpdated = 0;
      for (const person of people) {
        const { id, created } = await upsertPerson(tx, person);
        written.set(person.tmdbId, id);
        if (created) peopleCreated += 1;
        else peopleUpdated += 1;
      }

      const { id: movieId, created } = await upsertMovie(tx, movie);

      const personId = (personTmdbId: number) => {
        const id = written.get(personTmdbId) ?? peopleThisRun.get(personTmdbId);
        if (id === undefined) {
          throw new Error(`no Person row for TMDB person ${personTmdbId}`);
        }
        return id;
      };
      await tx.credit.createMany({
        data: movie.credits.map((credit) => ({
          movieId,
          personId: personId(credit.personTmdbId),
          role: credit.role,
          order: credit.order,
          character: credit.role === 'CAST' ? credit.character : null,
        })),
      });
      await tx.trailer.createMany({
        data: movie.trailers.map((t) => ({ movieId, ...t })),
      });
      await tx.photo.createMany({
        data: movie.photos.map((p) => ({ movieId, url: p.url })),
      });

      return {
        title: movie.title,
        releaseYear: movie.releaseYear,
        created,
        peopleCreated,
        peopleUpdated,
        people: written,
      };
    },
    { timeout: 30_000 },
  );
}

// Rule 1 (upsert by tmdbId) and rule 2 (an imported Movie's Genres, Keywords,
// Credits, Trailers and Photos are replaced). Reviews, the Community Rating,
// Watchlist, Watched and Streaming Links are left alone.
async function upsertMovie(
  tx: Tx,
  movie: ImportedMovie,
): Promise<{ id: number; created: boolean }> {
  const genreIds = await idsByName(tx, 'genre', movie.genres);
  const keywordIds = await idsByName(tx, 'keyword', movie.keywords);
  const fields = {
    title: movie.title,
    releaseYear: movie.releaseYear,
    runtimeMinutes: movie.runtimeMinutes,
    synopsis: movie.synopsis,
    posterUrl: movie.posterUrl,
    certification: movie.certification,
  };

  const existing = await tx.movie.findUnique({
    where: { tmdbId: movie.tmdbId },
    select: { id: true },
  });
  if (!existing) {
    const created = await tx.movie.create({
      data: {
        ...fields,
        tmdbId: movie.tmdbId,
        genres: { connect: genreIds.map((id) => ({ id })) },
        keywords: { connect: keywordIds.map((id) => ({ id })) },
      },
      select: { id: true },
    });
    return { id: created.id, created: true };
  }

  const movieId = existing.id;
  await tx.movie.update({
    where: { id: movieId },
    data: {
      ...fields,
      genres: { set: genreIds.map((id) => ({ id })) },
      keywords: { set: keywordIds.map((id) => ({ id })) },
    },
  });
  await tx.credit.deleteMany({ where: { movieId } });
  await tx.trailer.deleteMany({ where: { movieId } });
  await tx.photo.deleteMany({ where: { movieId } });
  return { id: movieId, created: false };
}

// Genres and Keywords are matched by exact name and created if missing.
async function idsByName(
  tx: Tx,
  table: 'genre' | 'keyword',
  names: string[],
): Promise<number[]> {
  const ids: number[] = [];
  for (const name of names) {
    const row =
      table === 'genre'
        ? await tx.genre.upsert({
            where: { name },
            create: { name },
            update: {},
            select: { id: true },
          })
        : await tx.keyword.upsert({
            where: { name },
            create: { name },
            update: {},
            select: { id: true },
          });
    ids.push(row.id);
  }
  return ids;
}

// Rule 1 + rule 5: match by tmdbId; else claim the ONE seed Person with the
// same name and no tmdbId; else (zero or several matches) create a new one.
async function upsertPerson(
  tx: Tx,
  person: ImportedPerson,
): Promise<{ id: number; created: boolean }> {
  const fields = {
    name: person.name,
    bio: person.bio,
    birthDate: person.birthDate,
    photoUrl: person.photoUrl,
  };

  const byTmdbId = await tx.person.findUnique({
    where: { tmdbId: person.tmdbId },
    select: { id: true },
  });
  if (byTmdbId) {
    await tx.person.update({ where: { id: byTmdbId.id }, data: fields });
    return { id: byTmdbId.id, created: false };
  }

  const sameName = await tx.person.findMany({
    where: { name: person.name, tmdbId: null },
    select: { id: true },
    take: 2,
  });
  const [claimable] = sameName;
  if (sameName.length === 1 && claimable) {
    await tx.person.update({
      where: { id: claimable.id },
      data: { ...fields, tmdbId: person.tmdbId },
    });
    return { id: claimable.id, created: false };
  }

  const created = await tx.person.create({
    data: { ...fields, tmdbId: person.tmdbId },
    select: { id: true },
  });
  return { id: created.id, created: true };
}
