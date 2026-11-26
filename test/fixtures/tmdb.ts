import type { TmdbClient } from '../../prisma/import/tmdb-client.js';
import type {
  TmdbCast,
  TmdbMovie,
  TmdbPerson,
} from '../../prisma/import/tmdb-types.js';

// Hand-written TMDB-shaped JSON for the Import's e2e tests. The real TMDB is
// never called in tests, and no token is needed.

export const PEOPLE = {
  nolan: { id: 525, name: 'Christopher Nolan' },
  dicaprio: { id: 6193, name: 'Leonardo DiCaprio' },
  gordonLevitt: { id: 24045, name: 'Joseph Gordon-Levitt' },
  page: { id: 27578, name: 'Elliot Page' },
  hardy: { id: 2524, name: 'Tom Hardy' },
  watanabe: { id: 3899, name: 'Ken Watanabe' },
  director2: { id: 880001, name: 'Fixture Director' },
  actor2: { id: 880002, name: 'Fixture Actor' },
  doomed: { id: 880003, name: 'Doomed Actor' },
} satisfies Record<string, { id: number; name: string }>;

const castOf = (people: { id: number; name: string }[]): TmdbCast[] =>
  people.map((p, order) => ({
    id: p.id,
    name: p.name,
    character: `${p.name.split(' ')[0]} role`,
    order,
  }));

/** Seed Movie (tmdbId 27205 in prisma/seed-data/movies.ts). */
export function inception(
  cast = [
    PEOPLE.dicaprio,
    PEOPLE.gordonLevitt,
    PEOPLE.page,
    PEOPLE.hardy,
    PEOPLE.watanabe,
  ],
): TmdbMovie {
  return {
    id: 27205,
    title: 'Inception',
    release_date: '2010-07-15',
    runtime: 148,
    overview: 'Cobb steals secrets from dreams.',
    poster_path: '/inception.jpg',
    genres: [
      { id: 28, name: 'Action' },
      { id: 878, name: 'Science Fiction' },
      { id: 12, name: 'Adventure' },
    ],
    credits: {
      cast: castOf(cast),
      crew: [
        {
          id: 525,
          name: 'Christopher Nolan',
          job: 'Director',
          department: 'Directing',
        },
        {
          id: 525,
          name: 'Christopher Nolan',
          job: 'Screenplay',
          department: 'Writing',
        },
        {
          id: 525,
          name: 'Christopher Nolan',
          job: 'Producer',
          department: 'Production',
        },
      ],
    },
    keywords: {
      keywords: [
        { id: 1, name: 'dream' },
        { id: 2, name: 'heist' },
        { id: 3, name: 'mind' },
      ],
    },
    videos: {
      results: [
        {
          key: 'YoHD9XEInc0',
          name: 'Official Trailer',
          site: 'YouTube',
          type: 'Trailer',
          official: true,
        },
        {
          key: 'teaser1',
          name: 'Teaser',
          site: 'YouTube',
          type: 'Teaser',
          official: true,
        },
      ],
    },
    images: { backdrops: [{ file_path: '/b1.jpg' }, { file_path: '/b2.jpg' }] },
    release_dates: {
      results: [
        {
          iso_3166_1: 'US',
          release_dates: [{ certification: '' }, { certification: 'PG-13' }],
        },
      ],
    },
  };
}

/** A Movie the seed doesn't have; shares Christopher Nolan with Inception. */
export function fixtureOne(): TmdbMovie {
  return {
    id: 990001,
    title: 'The Fixture',
    release_date: '2001-05-04',
    runtime: 101,
    overview: '',
    poster_path: '/fixture.jpg',
    genres: [{ id: 18, name: 'Drama' }],
    credits: {
      cast: castOf([PEOPLE.actor2, PEOPLE.hardy]),
      crew: [
        {
          id: 880001,
          name: 'Fixture Director',
          job: 'Director',
          department: 'Directing',
        },
        {
          id: 525,
          name: 'Christopher Nolan',
          job: 'Novel',
          department: 'Writing',
        },
      ],
    },
    keywords: { keywords: [{ id: 9, name: 'fixture' }] },
    videos: { results: [] },
    images: { backdrops: [] },
    release_dates: {
      results: [{ iso_3166_1: 'US', release_dates: [{ certification: 'R' }] }],
    },
  };
}

/** A second new Movie, with no US certification. */
export function fixtureTwo(): TmdbMovie {
  return {
    id: 990002,
    title: 'Second Fixture',
    release_date: '2015-11-20',
    runtime: 0,
    genres: [{ id: 878, name: 'Science Fiction' }],
    credits: {
      cast: castOf([PEOPLE.actor2]),
      crew: [
        {
          id: 880001,
          name: 'Fixture Director',
          job: 'Director',
          department: 'Directing',
        },
      ],
    },
  };
}

/** Fails to save: runtime is out of range for an INTEGER column. */
export function brokenMovie(): TmdbMovie {
  return {
    id: 990003,
    title: 'Broken Fixture',
    release_date: '2020-01-01',
    runtime: 2 ** 31,
    credits: { cast: castOf([PEOPLE.doomed]) },
  };
}

export function personFixture(p: { id: number; name: string }): TmdbPerson {
  return {
    id: p.id,
    name: p.name,
    biography: `${p.name} biography.`,
    birthday: '1970-07-30',
    profile_path: `/p${p.id}.jpg`,
  };
}

/** Serves fixtures in place of TMDB and records what was asked for. */
export class FakeTmdbClient implements TmdbClient {
  readonly personCalls: number[] = [];
  private readonly people = new Map(
    Object.values(PEOPLE).map((p) => [p.id, personFixture(p)]),
  );

  constructor(private readonly movies: TmdbMovie[]) {}

  async topRatedMovieIds(limit: number): Promise<number[]> {
    return this.movies.map((m) => m.id).slice(0, limit);
  }

  async movie(id: number): Promise<TmdbMovie> {
    const movie = this.movies.find((m) => m.id === id);
    if (!movie) throw new Error(`TMDB 404 on /movie/${id}`);
    return structuredClone(movie);
  }

  async person(id: number): Promise<TmdbPerson> {
    this.personCalls.push(id);
    const person = this.people.get(id);
    if (!person) throw new Error(`TMDB 404 on /person/${id}`);
    return structuredClone(person);
  }
}
