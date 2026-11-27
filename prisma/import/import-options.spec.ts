import {
  formatSummary,
  ImportConfigError,
  parseImportArgs,
  parseImportEnv,
} from './import-options.js';

const DATABASE_URL = 'postgresql://u:p@localhost:5432/imdb_dev';

describe('Import options', () => {
  describe('parseImportEnv', () => {
    it('accepts a token and a database URL', () => {
      expect(
        parseImportEnv({ TMDB_ACCESS_TOKEN: 'abc', DATABASE_URL }),
      ).toEqual({ TMDB_ACCESS_TOKEN: 'abc', DATABASE_URL });
    });

    it.each([
      ['missing', {}],
      ['empty', { TMDB_ACCESS_TOKEN: '' }],
      ['blank', { TMDB_ACCESS_TOKEN: '   ' }],
    ])(
      '[criterion 9] %s TMDB_ACCESS_TOKEN → a readable error naming it',
      (_case, env) => {
        const error = (() => {
          try {
            parseImportEnv({ DATABASE_URL, ...env });
          } catch (e) {
            return e;
          }
        })() as Error;

        expect(error).toBeInstanceOf(ImportConfigError);
        expect(error.message).toContain('Cannot start the TMDB Import');
        expect(error.message).toContain('TMDB_ACCESS_TOKEN');
      },
    );

    it('never echoes a value in its error', () => {
      expect(() =>
        parseImportEnv({
          TMDB_ACCESS_TOKEN: 'secret-value',
          DATABASE_URL: 'nope',
        }),
      ).toThrow(/DATABASE_URL/);
      try {
        parseImportEnv({
          TMDB_ACCESS_TOKEN: 'secret-value',
          DATABASE_URL: 'nope',
        });
      } catch (e) {
        expect((e as Error).message).not.toContain('secret-value');
      }
    });
  });

  describe('parseImportArgs', () => {
    it.each([
      [[], 100],
      [['--limit', '20'], 20],
      [['--limit=5'], 5],
      [['--', '--limit', '500'], 500],
      [['--limit', '1'], 1],
    ])('%j → limit %i', (argv, limit) => {
      expect(parseImportArgs(argv)).toEqual({ source: 'top-rated', limit });
    });

    it.each([
      [['--limit', '0']],
      [['--limit', '501']],
      [['--limit', '2.5']],
      [['--limit']],
      [['--list', 'popular']],
    ])('%j → ImportConfigError', (argv) => {
      expect(() => parseImportArgs(argv)).toThrow(ImportConfigError);
    });
  });

  describe('--existing (re-import Movies that already have a tmdbId)', () => {
    it.each([[['--existing']], [['--', '--existing']]])(
      '%j → source existing',
      (argv) => {
        expect(parseImportArgs(argv)).toEqual({ source: 'existing' });
      },
    );

    it.each([[['--existing', '--limit', '5']], [['--limit=5', '--existing']]])(
      '%j → ImportConfigError: --existing and --limit do not mix',
      (argv) => {
        expect(() => parseImportArgs(argv)).toThrow(/can't be combined/);
      },
    );
  });

  it('formatSummary matches the spec example', () => {
    expect(
      formatSummary({
        moviesCreated: 87,
        moviesUpdated: 13,
        peopleCreated: 1204,
        peopleUpdated: 96,
        skipped: 2,
      }),
    ).toBe(
      'Movies: 87 created, 13 updated · People: 1 204 created, 96 updated · 2 skipped',
    );
  });
});
