import type {
  Prisma,
  PrismaClient,
} from '../prisma/generated/prisma/client.js';
import type { Access } from '../prisma/generated/prisma/enums.js';
import { ImportConfigError } from './import-config-error.js';
import { KNOWN_SEARCH_URLS } from './known-search-urls.js';
import {
  TmdbNotFoundError,
  type ImportList,
  type TmdbClient,
} from './tmdb-client.js';
import {
  mapMovie,
  streamingUrlOf,
  mapPerson,
  type ImportedMovie,
  type ImportedPerson,
  type ImportedProvider,
} from './tmdb-mappers.js';

// The TMDB Import (SPEC-tmdb-import.md). Shared by the CLI (`pnpm import:tmdb`)
// and the API's "add from TMDB" (SPEC-add-from-tmdb.md). Uses Prisma directly.
//
// Owned by the Import, replaced on every run: a Movie's fields, Genres,
// Keywords, Credits, Trailers and Photos.
// Never touched: Reviews, ratingAvg / reviewCount (ADR 0001), Watchlist,
// Watched, My Services and Streaming Links an Admin added (imported = false).
// Streaming Links with imported = true are replaced on every run.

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
 * Which Movies to import: the first `limit` of a TMDB list (default Top
 * Rated), every Movie already in our catalogue with a tmdbId (`existing`),
 * one Movie by TMDB id, or the first search result for a title.
 */
export type ImportOptions = (
  | { source?: 'list'; list?: ImportList; limit: number }
  | { source: 'existing' }
  | { source: 'id'; id: number }
  | { source: 'search'; query: string }
) & { log?: ImportLog };

type Tx = Prisma.TransactionClient;

export type MovieResult = {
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
  // Every source goes through the same per-Movie upsert below, so every rule
  // (replace Import-owned parts, never touch Reviews…) holds for all of them.
  const ids = await resolveIds(prisma, client, options);
  const single = options.source === 'id' || options.source === 'search';
  // Genre.nameTh: fetched once per run, never cleared. A failure only costs
  // the Thai names, not the Import.
  const genreNamesTh = await client.genreNamesTh().catch((error: unknown) => {
    log.warn(`no Thai Genre names this run: ${messageOf(error)}`);
    return new Map<number, string>();
  });
  for (const [index, tmdbId] of ids.entries()) {
    const label = `[${index + 1}/${ids.length}]`;
    try {
      const result = await importMovie(
        prisma,
        client,
        tmdbId,
        peopleThisRun,
        genreNamesTh,
      );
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
        single
          ? `Imported: ${result.title} (${result.releaseYear}), TMDB ${tmdbId}`
          : `${label} ${result.created ? 'created' : 'updated'} ${result.title} (${result.releaseYear})`,
      );
    } catch (error) {
      if (options.source === 'id' && error instanceof TmdbNotFoundError) {
        throw new ImportConfigError(`No TMDB Movie with id ${tmdbId}`);
      }
      // Rule 4: this Movie rolled back; carry on with the next one.
      summary.skipped += 1;
      log.warn(`${label} skipped TMDB movie ${tmdbId}: ${messageOf(error)}`);
    }
  }
  return summary;
}

async function resolveIds(
  prisma: PrismaClient,
  client: TmdbClient,
  options: ImportOptions,
): Promise<number[]> {
  switch (options.source) {
    case 'existing':
      return existingTmdbIds(prisma);
    case 'id':
      return [options.id];
    case 'search': {
      const id = await client.searchMovieId(options.query);
      if (id === null) {
        throw new ImportConfigError(
          `No TMDB Movie found for "${options.query}"`,
        );
      }
      return [id];
    }
    default:
      return client.listMovieIds(options.list ?? 'top-rated', options.limit);
  }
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

export async function importMovie(
  prisma: PrismaClient,
  client: TmdbClient,
  tmdbId: number,
  peopleThisRun: ReadonlyMap<number, number>,
  genreNamesTh: ReadonlyMap<number, string>,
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

      const { id: movieId, created } = await upsertMovie(
        tx,
        movie,
        genreNamesTh,
      );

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
      await replaceImportedStreamingLinks(tx, movieId, movie);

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
// Watchlist, Watched and Admin Streaming Links are left alone.
async function upsertMovie(
  tx: Tx,
  movie: ImportedMovie,
  genreNamesTh: ReadonlyMap<number, string>,
): Promise<{ id: number; created: boolean }> {
  const genreIds = await idsByName(tx, 'genre', movie.genres);
  await setGenreNamesTh(tx, movie, genreNamesTh);
  const keywordIds = await idsByName(tx, 'keyword', movie.keywords);
  const fields = {
    title: movie.title,
    titleTh: movie.titleTh,
    releaseYear: movie.releaseYear,
    runtimeMinutes: movie.runtimeMinutes,
    synopsis: movie.synopsis,
    synopsisTh: movie.synopsisTh,
    posterUrl: movie.posterUrl,
    certification: movie.certification,
    // We read TMDB's watch providers for this Movie just now (even if none).
    streamingCheckedAt: new Date(),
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

// Genre.nameTh: set from TMDB's Thai genre list by TMDB genre id; a Genre
// TMDB has no Thai name for keeps what it has (never cleared).
async function setGenreNamesTh(
  tx: Tx,
  movie: ImportedMovie,
  genreNamesTh: ReadonlyMap<number, string>,
): Promise<void> {
  for (const { tmdbId, name } of movie.genreRefs) {
    const nameTh = genreNamesTh.get(tmdbId);
    if (nameTh) await tx.genre.update({ where: { name }, data: { nameTh } });
  }
}

// Streaming Links from TMDB (Thailand): delete this Movie's `imported` links
// and write the current ones. Admin links (imported = false) are never touched,
// and win if they share the same service and Access (skipDuplicates).
async function replaceImportedStreamingLinks(
  tx: Tx,
  movieId: number,
  movie: ImportedMovie,
): Promise<void> {
  await tx.streamingLink.deleteMany({ where: { movieId, imported: true } });

  const links: {
    movieId: number;
    serviceId: number;
    access: Access;
    url: string;
    imported: true;
  }[] = [];
  for (const provider of movie.watch?.providers ?? []) {
    const service = await streamingServiceOf(tx, provider);
    const url = streamingUrlOf(
      service.searchUrl,
      movie.title,
      movie.watch?.link ?? tmdbWatchPage(movie.tmdbId),
    );
    if (url === null) continue;
    links.push({
      movieId,
      serviceId: service.id,
      access: provider.access,
      url,
      imported: true,
    });
  }
  await tx.streamingLink.createMany({ data: links, skipDuplicates: true });
}

// Last resort when TMDB gave no `link` and the service has no template.
const tmdbWatchPage = (tmdbId: number) =>
  `https://www.themoviedb.org/movie/${tmdbId}/watch?locale=TH`;

// Streaming Service: by tmdbProviderId; else claim a seed/Admin service with
// the exact name and no tmdbProviderId; else create it with TMDB's logo.
// Existing rows are never renamed or re-logoed. A missing searchUrl is filled
// from KNOWN_SEARCH_URLS (created, claimed or found); a set one is never
// overwritten (an Admin may have chosen it).
async function streamingServiceOf(
  tx: Tx,
  provider: ImportedProvider,
): Promise<{ id: number; searchUrl: string | null }> {
  const select = { id: true, searchUrl: true } as const;
  const known = KNOWN_SEARCH_URLS.get(provider.providerTmdbId) ?? null;
  const fillSearchUrl = async (row: {
    id: number;
    searchUrl: string | null;
  }) => {
    if (row.searchUrl !== null || known === null) return row;
    await tx.streamingService.update({
      where: { id: row.id },
      data: { searchUrl: known },
    });
    return { id: row.id, searchUrl: known };
  };

  const byProviderId = await tx.streamingService.findUnique({
    where: { tmdbProviderId: provider.providerTmdbId },
    select,
  });
  if (byProviderId) return fillSearchUrl(byProviderId);

  const byName = await tx.streamingService.findUnique({
    where: { name: provider.name },
    select: { ...select, tmdbProviderId: true },
  });
  if (byName) {
    // Claim it only when it isn't another TMDB provider's row already.
    if (byName.tmdbProviderId === null) {
      await tx.streamingService.update({
        where: { id: byName.id },
        data: { tmdbProviderId: provider.providerTmdbId },
      });
      return fillSearchUrl(byName);
    }
    return byName;
  }

  return tx.streamingService.create({
    data: {
      name: provider.name,
      tmdbProviderId: provider.providerTmdbId,
      logoUrl: provider.logoPath
        ? `https://image.tmdb.org/t/p/w92${provider.logoPath}`
        : null,
      searchUrl: known,
    },
    select,
  });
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
