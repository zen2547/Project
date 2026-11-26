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

// `pnpm import:tmdb`, `--limit 20` or `--limit=20` (1–500).
export function parseImportArgs(argv: string[]): { limit: number } {
  const args = argv.filter((arg) => arg !== '--');
  let limit = DEFAULT_LIMIT;

  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i];
    let value: string | undefined;
    if (arg === '--limit') {
      value = args[i + 1];
      i += 1;
    } else if (arg?.startsWith('--limit=')) {
      value = arg.slice('--limit='.length);
    } else {
      throw new ImportConfigError(
        `Unknown argument "${arg}". Usage: pnpm import:tmdb [--limit 1-${MAX_LIMIT}]`,
      );
    }

    const parsed = Number(value);
    if (!Number.isInteger(parsed) || parsed < 1 || parsed > MAX_LIMIT) {
      throw new ImportConfigError(
        `--limit must be a whole number from 1 to ${MAX_LIMIT}`,
      );
    }
    limit = parsed;
  }
  return { limit };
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
