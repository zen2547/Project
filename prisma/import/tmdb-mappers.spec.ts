import {
  certificationOf,
  creditsOf,
  genreNameOf,
  mapMovie,
  mapPerson,
  releaseYearOf,
  trailersOf,
} from './tmdb-mappers.js';
import type { TmdbMovie } from './tmdb-types.js';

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
        releaseYear: 2010,
        runtimeMinutes: null,
        synopsis: null,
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
