// `pnpm import:tmdb [--list top-rated|popular|now-playing|thai] [--limit 1-500]`,
// `--id <n>`, `--search "<title>"` or `--existing` (SPEC-tmdb-import.md).
// Copies TMDB Movies, their People, Credits, posters, Trailers, Thai text and
// Thai watch providers into the database DATABASE_URL points at. Safe to run again: it updates
// what it imported before (matched by tmdbId) and never makes copies.
// Full local setup: `pnpm prisma db seed`, then `pnpm import:tmdb`.
import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../../src/prisma/generated/prisma/client.js';
import {
  formatSummary,
  ImportConfigError,
  type ImportArgs,
  parseImportArgs,
  parseImportEnv,
} from './import-options.js';
import { importFromTmdb } from '../../src/tmdb/run-import.js';
import { TmdbHttpClient } from '../../src/tmdb/tmdb-client.js';

function describe(args: ImportArgs): string {
  switch (args.source) {
    case 'existing':
      return 'Re-importing every Movie that already has a tmdbId…';
    case 'id':
      return `Importing TMDB Movie ${args.id}…`;
    case 'search':
      return `Searching TMDB for "${args.query}"…`;
    case 'list':
      return `Importing the first ${args.limit} ${args.list} Movies from TMDB…`;
  }
}

async function main() {
  const env = parseImportEnv(process.env);
  const args = parseImportArgs(process.argv.slice(2));

  const prisma = new PrismaClient({
    adapter: new PrismaPg({ connectionString: env.DATABASE_URL }),
  });
  try {
    console.log(describe(args));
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
