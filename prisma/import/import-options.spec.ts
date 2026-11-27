import {
  formatSummary,
  ImportConfigError,
  parseImportArgs,
  parseImportEnv,
  USAGE,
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
      [[], 'top-rated', 100],
      [['--limit', '20'], 'top-rated', 20],
      [['--limit=5'], 'top-rated', 5],
      [['--', '--limit', '500'], 'top-rated', 500],
      [['--limit', '1'], 'top-rated', 1],
      [['--list', 'top-rated'], 'top-rated', 100],
      [['--list', 'popular'], 'popular', 100],
      [['--list=now-playing', '--limit', '30'], 'now-playing', 30],
      [['--limit', '30', '--list', 'thai'], 'thai', 30],
    ])('%j → list %s, limit %i', (argv, list, limit) => {
      expect(parseImportArgs(argv)).toEqual({ source: 'list', list, limit });
    });

    it.each([
      [['--limit', '0']],
      [['--limit', '501']],
      [['--limit', '2.5']],
      [['--limit']],
      [['--limit', '--list', 'thai']],
      [['--list']],
      [['--list', 'latest']],
      [['--list=']],
      [['--nope']],
      [['popular']],
      [['--limit', '5', '--limit', '6']],
    ])('%j → ImportConfigError', (argv) => {
      expect(() => parseImportArgs(argv)).toThrow(ImportConfigError);
    });

    it('every error carries the usage line', () => {
      expect(() => parseImportArgs(['--nope'])).toThrow(USAGE);
      expect(USAGE).toContain('--list top-rated|popular|now-playing|thai');
      expect(USAGE).toContain('--id');
      expect(USAGE).toContain('--search');
      expect(USAGE).toContain('--existing');
    });
  });

  describe('--id and --search', () => {
    it.each([
      [['--id', '27205'], 27205],
      [['--id=27205'], 27205],
      [['--', '--id', '1'], 1],
    ])('%j → source id %i', (argv, id) => {
      expect(parseImportArgs(argv)).toEqual({ source: 'id', id });
    });

    it.each([
      [['--id']],
      [['--id', 'abc']],
      [['--id', '0']],
      [['--id', '-3']],
      [['--id', '12.5']],
      [['--id', '']],
    ])('%j → ImportConfigError (id must be a whole number)', (argv) => {
      expect(() => parseImportArgs(argv)).toThrow(ImportConfigError);
    });

    it.each([
      [['--search', 'Inception'], 'Inception'],
      [['--search=The Dark Knight'], 'The Dark Knight'],
      [['--search', '  Parasite  '], 'Parasite'],
    ])('%j → source search %j', (argv, query) => {
      expect(parseImportArgs(argv)).toEqual({ source: 'search', query });
    });

    it.each([[['--search']], [['--search', '   ']], [['--search=']]])(
      '%j → ImportConfigError (needs a title)',
      (argv) => {
        expect(() => parseImportArgs(argv)).toThrow(ImportConfigError);
      },
    );
  });

  describe('--existing (re-import Movies that already have a tmdbId)', () => {
    it.each([[['--existing']], [['--', '--existing']]])(
      '%j → source existing',
      (argv) => {
        expect(parseImportArgs(argv)).toEqual({ source: 'existing' });
      },
    );
  });

  describe('sources are mutually exclusive; --limit only goes with a list', () => {
    it.each([
      [['--existing', '--list', 'popular']],
      [['--existing', '--id', '5']],
      [['--existing', '--search', 'x']],
      [['--id', '5', '--search', 'x']],
      [['--id', '5', '--list', 'thai']],
      [['--search', 'x', '--list', 'thai']],
    ])('%j → "can\'t be combined"', (argv) => {
      expect(() => parseImportArgs(argv)).toThrow(/can't be combined/);
    });

    it.each([
      [['--existing', '--limit', '5']],
      [['--limit=5', '--existing']],
      [['--id', '5', '--limit', '5']],
      [['--search', 'x', '--limit', '5']],
    ])('%j → "--limit only works with a list"', (argv) => {
      expect(() => parseImportArgs(argv)).toThrow(/--limit only works/);
    });

    it('--limit with --list is fine', () => {
      expect(parseImportArgs(['--list', 'popular', '--limit', '5'])).toEqual({
        source: 'list',
        list: 'popular',
        limit: 5,
      });
    });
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
