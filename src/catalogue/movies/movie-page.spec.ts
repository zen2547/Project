import { Decimal } from '../../prisma/generated/prisma/internal/prismaNamespace.js';
import { toMoviePage } from './movie-page.js';
import type { MoviePageRow } from './movies.repository.js';

const base: MoviePageRow = {
  id: 1,
  title: 'Parasite',
  titleTh: 'ปรสิต',
  releaseYear: 2019,
  certification: 'R',
  runtimeMinutes: 132,
  synopsis: null,
  synopsisTh: null,
  streamingCheckedAt: null,
  posterUrl: null,
  tmdbId: 496243,
  ratingAvg: null,
  reviewCount: 0,
  createdAt: new Date('2026-11-26T00:00:00Z'),
  updatedAt: new Date('2026-11-26T00:00:00Z'),
  genres: [],
  keywords: [],
  credits: [],
  trailers: [],
  photos: [],
  streamingLinks: [],
};

describe('toMoviePage', () => {
  it('never exposes tmdbId (SPEC-tmdb-import.md)', () => {
    expect(toMoviePage(base)).not.toHaveProperty('tmdbId');
  });

  it('communityRating is null when there are no Reviews', () => {
    expect(toMoviePage(base).communityRating).toBeNull();
  });

  it('communityRating turns the Decimal average into a number', () => {
    const page = toMoviePage({
      ...base,
      ratingAvg: new Decimal('8.7'),
      reviewCount: 5,
    });
    expect(page.communityRating).toEqual({ average: 8.7, count: 5 });
  });

  it('splits Credits by role; stars = the first 3 CAST in billing order', () => {
    const credit = (
      id: number,
      role: 'DIRECTOR' | 'WRITER' | 'CAST',
      name: string,
      character: string | null = null,
    ) => ({
      id,
      movieId: 1,
      personId: id,
      role,
      character,
      order: id,
      person: { id, name },
    });

    // Already in billing order, as the repository returns them.
    const page = toMoviePage({
      ...base,
      credits: [
        credit(1, 'DIRECTOR', 'Bong Joon Ho'),
        credit(2, 'WRITER', 'Bong Joon Ho'),
        credit(3, 'CAST', 'Song Kang-ho', 'Ki-taek'),
        credit(4, 'CAST', 'Lee Sun-kyun', 'Dong-ik'),
        credit(5, 'CAST', 'Cho Yeo-jeong', 'Yeon-kyo'),
        credit(6, 'CAST', 'Choi Woo-shik', 'Ki-woo'),
      ],
    });

    expect(page.directors).toEqual([{ personId: 1, name: 'Bong Joon Ho' }]);
    expect(page.writers).toEqual([{ personId: 2, name: 'Bong Joon Ho' }]);
    expect(page.stars).toEqual([
      { personId: 3, name: 'Song Kang-ho', character: 'Ki-taek' },
      { personId: 4, name: 'Lee Sun-kyun', character: 'Dong-ik' },
      { personId: 5, name: 'Cho Yeo-jeong', character: 'Yeon-kyo' },
    ]);
  });

  it('carries the Thai fields and streamingCheckedAt', () => {
    const checked = new Date('2026-11-27T01:00:00Z');
    const page = toMoviePage({
      ...base,
      synopsisTh: 'เรื่องย่อ',
      streamingCheckedAt: checked,
      genres: [{ id: 1, name: 'Drama', nameTh: 'ดราม่า' }],
    });
    expect(page).toMatchObject({
      titleTh: 'ปรสิต',
      synopsisTh: 'เรื่องย่อ',
      streamingCheckedAt: checked,
      genres: [{ id: 1, name: 'Drama', nameTh: 'ดราม่า' }],
    });
  });

  it('sorts links Included → Free → Rent → Buy, then by service name; hides internals', () => {
    const link = (
      id: number,
      name: string,
      access: 'INCLUDED' | 'FREE' | 'RENT' | 'BUY',
    ) => ({
      movieId: 1,
      serviceId: id,
      access,
      url: `https://example.com/${id}`,
      imported: true,
      service: {
        id,
        name,
        logoUrl: null,
        tmdbProviderId: id,
        searchUrl: null,
      },
    });
    // The repository hands them over by service name.
    const page = toMoviePage({
      ...base,
      streamingLinks: [
        link(1, 'Apple TV', 'BUY'),
        link(1, 'Apple TV', 'RENT'),
        link(2, 'Netflix', 'INCLUDED'),
        link(3, 'Prime Video', 'RENT'),
        link(4, 'YouTube', 'FREE'),
        link(5, 'Zee', 'INCLUDED'),
      ],
    });

    expect(page.streamingLinks.map((l) => [l.service.name, l.access])).toEqual([
      ['Netflix', 'INCLUDED'],
      ['Zee', 'INCLUDED'],
      ['YouTube', 'FREE'],
      ['Apple TV', 'RENT'],
      ['Prime Video', 'RENT'],
      ['Apple TV', 'BUY'],
    ]);
    const first = page.streamingLinks[0]!;
    expect(first).not.toHaveProperty('imported');
    expect(first.service).not.toHaveProperty('tmdbProviderId');
    expect(first.service).not.toHaveProperty('searchUrl');
  });

  it('never exposes the raw rating columns or timestamps', () => {
    const page = toMoviePage(base);
    for (const key of ['ratingAvg', 'reviewCount', 'createdAt', 'updatedAt']) {
      expect(page).not.toHaveProperty(key);
    }
  });
});
