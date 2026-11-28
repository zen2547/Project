import z from 'zod';
import { ImportConfigError } from '../../src/tmdb/import-config-error.js';
import type { ImportSummary } from '../../src/tmdb/run-import.js';
import { IMPORT_LISTS, type ImportList } from '../../src/tmdb/tmdb-client.js';

export { ImportConfigError };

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
  | { source: 'list'; list: ImportList; limit: number }
  | { source: 'existing' }
  | { source: 'id'; id: number }
  | { source: 'search'; query: string };

export const USAGE = `Usage: pnpm import:tmdb [--list ${IMPORT_LISTS.join('|')}] [--limit 1-${MAX_LIMIT}] | --id <tmdb id> | --search "<title>" | --existing`;

const VALUE_FLAGS = ['--limit', '--list', '--id', '--search'];
const SOURCE_FLAGS = ['--list', '--id', '--search', '--existing'];

// One source per run; the four are mutually exclusive:
//   (nothing) / `--list <name>` [`--limit 1–500`]: a TMDB list (default top-rated)
//   `--id <n>`:        one Movie by TMDB id
//   `--search "<t>"`:  the first TMDB search result for a title
//   `--existing`:      re-import every Movie that already has a tmdbId
// `--limit` only goes with a list. `--flag value` and `--flag=value` both work.
export function parseImportArgs(argv: string[]): ImportArgs {
  const args = argv.filter((arg) => arg !== '--');
  const found = new Map<string, string>();

  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i] ?? '';
    const eq = arg.indexOf('=');
    const flag = eq === -1 ? arg : arg.slice(0, eq);
    let value = '';
    if (flag === '--existing' && eq === -1) {
      // no value
    } else if (VALUE_FLAGS.includes(flag)) {
      if (eq === -1) {
        const next = args[i + 1];
        if (next === undefined || next.startsWith('--')) {
          throw new ImportConfigError(`${flag} needs a value. ${USAGE}`);
        }
        value = next;
        i += 1;
      } else {
        value = arg.slice(eq + 1);
      }
    } else {
      throw new ImportConfigError(`Unknown argument "${arg}". ${USAGE}`);
    }
    if (found.has(flag)) {
      throw new ImportConfigError(`${flag} was given twice. ${USAGE}`);
    }
    found.set(flag, value);
  }

  const sources = SOURCE_FLAGS.filter((flag) => found.has(flag));
  if (sources.length > 1) {
    throw new ImportConfigError(
      `${sources.join(' and ')} can't be combined: pick one source. ${USAGE}`,
    );
  }
  const [source] = sources;
  if (found.has('--limit') && source !== undefined && source !== '--list') {
    throw new ImportConfigError(
      `--limit only works with a list, not with ${source}. ${USAGE}`,
    );
  }

  if (source === '--existing') return { source: 'existing' };

  if (source === '--search') {
    const query = (found.get('--search') ?? '').trim();
    if (!query) throw new ImportConfigError(`--search needs a title. ${USAGE}`);
    return { source: 'search', query };
  }

  if (source === '--id') {
    const raw = found.get('--id') ?? '';
    const id = Number(raw);
    if (!/^\d+$/.test(raw) || !Number.isSafeInteger(id) || id < 1) {
      throw new ImportConfigError(
        `--id must be a TMDB id (a whole number). ${USAGE}`,
      );
    }
    return { source: 'id', id };
  }

  const list = found.get('--list') ?? 'top-rated';
  if (!(IMPORT_LISTS as readonly string[]).includes(list)) {
    throw new ImportConfigError(
      `--list must be one of ${IMPORT_LISTS.join(', ')}. ${USAGE}`,
    );
  }
  let limit = DEFAULT_LIMIT;
  const rawLimit = found.get('--limit');
  if (rawLimit !== undefined) {
    limit = Number(rawLimit);
    if (!Number.isInteger(limit) || limit < 1 || limit > MAX_LIMIT) {
      throw new ImportConfigError(
        `--limit must be a whole number from 1 to ${MAX_LIMIT}`,
      );
    }
  }
  return { source: 'list', list: list as ImportList, limit };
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
