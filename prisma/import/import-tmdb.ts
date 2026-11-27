// `pnpm import:tmdb [--limit 1-500]` or `pnpm import:tmdb --existing`
// (SPEC-tmdb-import.md).
// Copies TMDB's Top Rated Movies, their People, Credits, posters and Trailers
// into the database DATABASE_URL points at. Safe to run again: it updates
// what it imported before (matched by tmdbId) and never makes copies.
// Full local setup: `pnpm prisma db seed`, then `pnpm import:tmdb`.
import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../../src/prisma/generated/prisma/client.js';
import {
  formatSummary,
  ImportConfigError,
  parseImportArgs,
  parseImportEnv,
} from './import-options.js';
import { importFromTmdb } from './run-import.js';
import { TmdbHttpClient } from './tmdb-client.js';

async function main() {
  const env = parseImportEnv(process.env);
  const args = parseImportArgs(process.argv.slice(2));

  const prisma = new PrismaClient({
    adapter: new PrismaPg({ connectionString: env.DATABASE_URL }),
  });
  try {
    console.log(
      args.source === 'existing'
        ? 'Re-importing every Movie that already has a tmdbId…'
        : `Importing the first ${args.limit} Top Rated Movies from TMDB…`,
    );
    const summary = await importFromTmdb(
      prisma,
      new TmdbHttpClient(env.TMDB_ACCESS_TOKEN),
      { ...args, log: { info: console.log, warn: console.warn } },
    );
    console.log(`✔ ${formatSummary(summary)}`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  // Config problems get a plain message; anything else keeps its stack.
  console.error(
    error instanceof ImportConfigError ? `✖ ${error.message}` : error,
  );
  process.exitCode = 1;
});
