import {
  certificationOf,
  creditsOf,
  genreNameOf,
  mapMovie,
  mapPerson,
  releaseYearOf,
  streamingUrlOf,
  thaiTextOf,
  trailersOf,
  watchOf,
} from './tmdb-mappers.js';
import type { TmdbMovie, TmdbProvider } from './tmdb-types.js';

const provider = (id: number, name = `P${id}`): TmdbProvider => ({
  provider_id: id,
  provider_name: name,
  logo_path: `/${id}.jpg`,
});

const withThai = (data: { title?: string | null; overview?: string | null }) =>
  ({
    ...minimal,
    translations: {
      translations: [
        { iso_639_1: 'en', data: { title: 'English', overview: 'English' } },
        { iso_639_1: 'th', data },
      ],
    },
  }) satisfies TmdbMovie;

const minimal: TmdbMovie = {
  id: 27205,
  title: 'Inception',
  release_date: '2010-07-15',
};

const us = (...certifications: string[]) => ({
  results: [
    { iso_3166_1: 'GB', release_dates: [{ certification: '12A' }] },
    {
      iso_3166_1: 'US',
      release_dates: certifications.map((certification) => ({ certification })),
    },
  ],
});

describe('TMDB mappers (SPEC-tmdb-import.md field table)', () => {
  describe('mapMovie', () => {
    it('maps the Movie fields and builds https image URLs', () => {
      const movie = mapMovie({
        ...minimal,
        runtime: 148,
        overview: '  A thief who steals secrets.  ',
        poster_path: '/poster.jpg',
        images: {
          backdrops: [1, 2, 3, 4, 5, 6].map((n) => ({
            file_path: `/b${n}.jpg`,
          })),
        },
      });

      expect(movie).toMatchObject({
        tmdbId: 27205,
        title: 'Inception',
        releaseYear: 2010,
        runtimeMinutes: 148,
        synopsis: 'A thief who steals secrets.',
        posterUrl: 'https://image.tmdb.org/t/p/w500/poster.jpg',
      });
      expect(movie?.photos).toEqual(
        [1, 2, 3, 4, 5].map((n) => ({
          url: `https://image.tmdb.org/t/p/w1280/b${n}.jpg`,
        })),
      );
    });

    it('missing fields → null or empty lists, never undefined', () => {
      const movie = mapMovie({
        ...minimal,
        runtime: 0,
        overview: '',
        poster_path: null,
      });

      expect(movie).toEqual({
        tmdbId: 27205,
        title: 'Inception',
        titleTh: null,
        releaseYear: 2010,
        runtimeMinutes: null,
        synopsis: null,
        synopsisTh: null,
        genreRefs: [],
        watch: null,
        posterUrl: null,
        certification: 'NOT_RATED',
        genres: [],
        keywords: [],
        credits: [],
        trailers: [],
        photos: [],
      });
    });

    it.each([undefined, null, '', '2010', 'soon'])(
      'no usable release date (%s) → skipped (null)',
      (release_date) => {
        expect(mapMovie({ ...minimal, release_date })).toBeNull();
      },
    );

    it('takes the first 10 keywords in TMDB order', () => {
      const keywords = Array.from({ length: 12 }, (_, i) => ({
        id: i,
        name: `k${i}`,
      }));
      const movie = mapMovie({ ...minimal, keywords: { keywords } });
      expect(movie?.keywords).toEqual(keywords.slice(0, 10).map((k) => k.name));
    });

    it('TMDB "Science Fiction" becomes our "Sci-Fi" Genre', () => {
      const movie = mapMovie({
        ...minimal,
        genres: [
          { id: 28, name: 'Action' },
          { id: 878, name: 'Science Fiction' },
        ],
      });
      expect(movie?.genres).toEqual(['Action', 'Sci-Fi']);
      expect(genreNameOf('Drama')).toBe('Drama');
    });
  });

  it('releaseYearOf takes the year part', () => {
    expect(releaseYearOf('1994-09-23')).toBe(1994);
  });

  describe('certificationOf (US release dates only)', () => {
    it.each([
      ['G', 'G'],
      ['PG', 'PG'],
      ['PG-13', 'PG_13'],
      ['R', 'R'],
      ['NC-17', 'NC_17'],
    ] as const)('%s → %s', (tmdb, ours) => {
      expect(certificationOf(us(tmdb))).toBe(ours);
    });

    it('skips empty certifications and takes the first usable one', () => {
      expect(certificationOf(us('', 'PG-13', 'R'))).toBe('PG_13');
    });

    it.each([
      ['an unknown rating', us('NR')],
      ['only empty ones', us('', '')],
      [
        'no US entry',
        {
          results: [
            { iso_3166_1: 'GB', release_dates: [{ certification: '15' }] },
          ],
        },
      ],
      ['no release dates at all', undefined],
    ])('%s → NOT_RATED', (_case, releaseDates) => {
      expect(certificationOf(releaseDates)).toBe('NOT_RATED');
    });
  });

  describe('creditsOf', () => {
    it('every Director; one WRITER Credit per Person whatever the Writing job', () => {
      const credits = creditsOf({
        ...minimal,
        credits: {
          crew: [
            { id: 1, name: 'Lana', job: 'Director', department: 'Directing' },
            { id: 2, name: 'Lilly', job: 'Director', department: 'Directing' },
            { id: 1, name: 'Lana', job: 'Screenplay', department: 'Writing' },
            { id: 1, name: 'Lana', job: 'Writer', department: 'Writing' },
            { id: 3, name: 'Author', job: 'Novel', department: 'Writing' },
            {
              id: 4,
              name: 'Producer',
              job: 'Producer',
              department: 'Production',
            },
          ],
        },
      });

      expect(credits).toEqual([
        { role: 'DIRECTOR', personTmdbId: 1, order: 0 },
        { role: 'DIRECTOR', personTmdbId: 2, order: 1 },
        { role: 'WRITER', personTmdbId: 1, order: 0 },
        { role: 'WRITER', personTmdbId: 3, order: 1 },
      ]);
    });

    it('Cast: sorted by order, the first 10, renumbered 0–9, character as-is', () => {
      const cast = Array.from({ length: 12 }, (_, i) => ({
        id: 100 + i,
        name: `Actor ${i}`,
        character: `Role ${i}`,
        order: 11 - i, // reversed on purpose
      }));

      const credits = creditsOf({ ...minimal, credits: { cast } });

      expect(credits).toHaveLength(10);
      expect(credits[0]).toEqual({
        role: 'CAST',
        personTmdbId: 111,
        order: 0,
        character: 'Role 11',
      });
      expect(credits.map((c) => c.order)).toEqual([
        0, 1, 2, 3, 4, 5, 6, 7, 8, 9,
      ]);
      expect(credits.map((c) => c.personTmdbId)).not.toContain(100);
    });

    it('an actor listed twice keeps only their first character; empty character → null', () => {
      const credits = creditsOf({
        ...minimal,
        credits: {
          cast: [
            { id: 7, name: 'Twin', character: 'Twin A', order: 0 },
            { id: 7, name: 'Twin', character: 'Twin B', order: 1 },
            { id: 8, name: 'Extra', character: '', order: 2 },
          ],
        },
      });
      expect(credits).toEqual([
        { role: 'CAST', personTmdbId: 7, order: 0, character: 'Twin A' },
        { role: 'CAST', personTmdbId: 8, order: 1, character: null },
      ]);
    });
  });

  describe('trailersOf', () => {
    it('YouTube Trailers only, official first, at most 2', () => {
      const trailers = trailersOf([
        { key: 'teaser', site: 'YouTube', type: 'Teaser', official: true },
        { key: 'vimeo', site: 'Vimeo', type: 'Trailer', official: true },
        {
          key: 'fan',
          name: 'Fan cut',
          site: 'YouTube',
          type: 'Trailer',
          official: false,
        },
        {
          key: 'off1',
          name: 'Official Trailer',
          site: 'YouTube',
          type: 'Trailer',
          official: true,
        },
        {
          key: 'off2',
          name: 'Trailer 2',
          site: 'YouTube',
          type: 'Trailer',
          official: true,
        },
      ]);

      expect(trailers).toEqual([
        {
          title: 'Official Trailer',
          youtubeUrl: 'https://www.youtube.com/watch?v=off1',
        },
        {
          title: 'Trailer 2',
          youtubeUrl: 'https://www.youtube.com/watch?v=off2',
        },
      ]);
    });

    it('falls back to unofficial ones and to the title "Trailer"', () => {
      expect(
        trailersOf([{ key: 'abc', site: 'YouTube', type: 'Trailer' }]),
      ).toEqual([
        { title: 'Trailer', youtubeUrl: 'https://www.youtube.com/watch?v=abc' },
      ]);
      expect(trailersOf(undefined)).toEqual([]);
    });
  });

  describe('mapPerson', () => {
    it('maps name, bio, birthday and a w185 photo', () => {
      expect(
        mapPerson({
          id: 525,
          name: 'Christopher Nolan',
          biography: 'British-American filmmaker.',
          birthday: '1970-07-30',
          profile_path: '/nolan.jpg',
        }),
      ).toEqual({
        tmdbId: 525,
        name: 'Christopher Nolan',
        bio: 'British-American filmmaker.',
        birthDate: new Date('1970-07-30T00:00:00Z'),
        photoUrl: 'https://image.tmdb.org/t/p/w185/nolan.jpg',
      });
    });

    it('empty or missing fields → null', () => {
      expect(
        mapPerson({ id: 1, name: 'Nobody', biography: '', birthday: null }),
      ).toEqual({
        tmdbId: 1,
        name: 'Nobody',
        bio: null,
        birthDate: null,
        photoUrl: null,
      });
    });
  });
});

describe('V3 mappers: Thai text and where to watch (SPEC-tmdb-import.md)', () => {
  describe('thaiTextOf', () => {
    it('takes the Thai translation, whatever its position', () => {
      expect(
        thaiTextOf(withThai({ title: ' อินเซ็ปชัน ', overview: ' เรื่องย่อ ' })),
      ).toEqual({ titleTh: 'อินเซ็ปชัน', synopsisTh: 'เรื่องย่อ' });
    });

    it.each([
      ['no translations at all', minimal],
      ['no Thai entry', { ...minimal, translations: { translations: [] } }],
      [
        'an empty Thai title and overview',
        withThai({ title: '', overview: '  ' }),
      ],
      ['null data', withThai({ title: null, overview: null })],
    ])('%s → both null', (_label, movie) => {
      expect(thaiTextOf(movie)).toEqual({ titleTh: null, synopsisTh: null });
    });

    it('a Thai title equal to the English title → null (the overview is kept)', () => {
      expect(
        thaiTextOf(withThai({ title: 'Inception', overview: 'ไทย' })),
      ).toEqual({ titleTh: null, synopsisTh: 'ไทย' });
    });

    it('mapMovie carries the Thai text and the genre ids', () => {
      const movie = mapMovie({
        ...withThai({ title: 'อินเซ็ปชัน', overview: 'ไทย' }),
        genres: [{ id: 878, name: 'Science Fiction' }],
      });
      expect(movie).toMatchObject({
        titleTh: 'อินเซ็ปชัน',
        synopsisTh: 'ไทย',
        genreRefs: [{ tmdbId: 878, name: 'Sci-Fi' }],
      });
    });
  });

  describe('watchOf', () => {
    const watch = (region: object | undefined, other = {}) => ({
      ...minimal,
      'watch/providers': {
        results: { ...(region ? { TH: region } : {}), ...other },
      },
    });
    const pairs = (movie: TmdbMovie) =>
      watchOf(movie)?.providers.map((p) => [p.providerTmdbId, p.access]);

    it('maps each TMDB group to its Access and keeps the TMDB link', () => {
      const link = 'https://www.themoviedb.org/movie/1/watch?locale=TH';
      const movie = watch({
        link,
        flatrate: [provider(1)],
        free: [provider(2)],
        rent: [provider(3)],
        buy: [provider(4)],
      });
      expect(watchOf(movie)?.link).toBe(link);
      expect(pairs(movie)).toEqual([
        [1, 'INCLUDED'],
        [2, 'FREE'],
        [3, 'RENT'],
        [4, 'BUY'],
      ]);
    });

    it('`free` and `ads` both mean Free; the same provider in both gives ONE link', () => {
      expect(
        pairs(watch({ free: [provider(7)], ads: [provider(7), provider(8)] })),
      ).toEqual([
        [7, 'FREE'],
        [8, 'FREE'],
      ]);
    });

    it('a provider in two groups gives two links', () => {
      expect(
        pairs(watch({ flatrate: [provider(8)], rent: [provider(8)] })),
      ).toEqual([
        [8, 'INCLUDED'],
        [8, 'RENT'],
      ]);
    });

    it('keeps the name and logo path for creating the service', () => {
      expect(
        watchOf(watch({ flatrate: [provider(8, 'Netflix')] }))?.providers,
      ).toEqual([
        {
          providerTmdbId: 8,
          name: 'Netflix',
          logoPath: '/8.jpg',
          access: 'INCLUDED',
        },
      ]);
    });

    it('only Thailand counts: another country or no entry → null', () => {
      expect(
        watchOf(watch(undefined, { US: { flatrate: [provider(1)] } })),
      ).toBeNull();
      expect(watchOf(minimal)).toBeNull();
    });

    it('a Thai entry with no providers → an empty list (still "checked")', () => {
      expect(watchOf(watch({ link: 'https://x.test' }))).toEqual({
        link: 'https://x.test',
        providers: [],
      });
    });
  });

  describe('streamingUrlOf', () => {
    const NETFLIX = 'https://www.netflix.com/search?q={query}';

    it('fills {query} with the URL-encoded title', () => {
      expect(streamingUrlOf(NETFLIX, 'The Fixture', null)).toBe(
        'https://www.netflix.com/search?q=The%20Fixture',
      );
      expect(streamingUrlOf(NETFLIX, 'Tom & Jerry: 100%?', null)).toBe(
        'https://www.netflix.com/search?q=Tom%20%26%20Jerry%3A%20100%25%3F',
      );
    });

    it('keeps the rest of the template', () => {
      expect(
        streamingUrlOf(
          'https://play.google.com/store/search?q={query}&c=movies',
          'Up',
          null,
        ),
      ).toBe('https://play.google.com/store/search?q=Up&c=movies');
    });

    it('without a template, falls back to the TMDB link (null if TMDB gave none)', () => {
      const tmdb = 'https://www.themoviedb.org/movie/1/watch?locale=TH';
      expect(streamingUrlOf(null, 'Up', tmdb)).toBe(tmdb);
      expect(streamingUrlOf(null, 'Up', null)).toBeNull();
    });
  });
});
