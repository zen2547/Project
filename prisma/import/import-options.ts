import z from 'zod';
import type { ImportSummary } from './run-import.js';

// The Import validates its own env: the API's env schema does NOT require
// TMDB_ACCESS_TOKEN, so `pnpm start:dev` works without it.
const importEnvSchema = z.object({
  TMDB_ACCESS_TOKEN: z
    .string({
      error:
        'not set. Add your TMDB "API Read Access Token" to .env (see .env.example)',
    })
    .trim()
    .min(1, 'is empty. Add your TMDB "API Read Access Token" to .env'),
  DATABASE_URL: z.url({ error: 'must be a postgresql:// URL' }),
});

export type ImportEnv = z.infer<typeof importEnvSchema>;

/** A problem the person running the script can fix: printed without a stack. */
export class ImportConfigError extends Error {}

// Messages name the variable but never echo its value (the token is secret).
export function parseImportEnv(env: NodeJS.ProcessEnv): ImportEnv {
  const result = importEnvSchema.safeParse(env);
  if (!result.success) {
    const lines = result.error.issues.map(
      (issue) => `  ${issue.path.join('.')} ${issue.message}`,
    );
    throw new ImportConfigError(
      ['Cannot start the TMDB Import:', ...lines].join('\n'),
    );
  }
  return result.data;
}

export const DEFAULT_LIMIT = 100;
const MAX_LIMIT = 500;

export type ImportArgs =
  { source: 'top-rated'; limit: number } | { source: 'existing' };

const USAGE = `Usage: pnpm import:tmdb [--limit 1-${MAX_LIMIT}] | pnpm import:tmdb --existing`;

// `pnpm import:tmdb`, `--limit 20` or `--limit=20` (1–500): TMDB Top Rated.
// `--existing`: re-import every Movie that already has a tmdbId (e.g. the
// seed's 12, which aren't in Top Rated's first pages). The two don't mix.
export function parseImportArgs(argv: string[]): ImportArgs {
  const args = argv.filter((arg) => arg !== '--');
  let limit: number | undefined;
  let existing = false;

  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i];
    let value: string | undefined;
    if (arg === '--existing') {
      existing = true;
      continue;
    } else if (arg === '--limit') {
      value = args[i + 1];
      i += 1;
    } else if (arg?.startsWith('--limit=')) {
      value = arg.slice('--limit='.length);
    } else {
      throw new ImportConfigError(`Unknown argument "${arg}". ${USAGE}`);
    }

    const parsed = Number(value);
    if (!Number.isInteger(parsed) || parsed < 1 || parsed > MAX_LIMIT) {
      throw new ImportConfigError(
        `--limit must be a whole number from 1 to ${MAX_LIMIT}`,
      );
    }
    limit = parsed;
  }

  if (existing && limit !== undefined) {
    throw new ImportConfigError(
      `--existing re-imports every Movie with a tmdbId; it can't be combined with --limit. ${USAGE}`,
    );
  }
  return existing
    ? { source: 'existing' }
    : { source: 'top-rated', limit: limit ?? DEFAULT_LIMIT };
}

// 1204 → "1 204", as in the spec's example summary.
const count = (n: number) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');

export function formatSummary(s: ImportSummary): string {
  return (
    `Movies: ${count(s.moviesCreated)} created, ${count(s.moviesUpdated)} updated` +
    ` · People: ${count(s.peopleCreated)} created, ${count(s.peopleUpdated)} updated` +
    ` · ${count(s.skipped)} skipped`
  );
}
