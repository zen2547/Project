import { listMoviesSchema } from './list-movies.dto.js';

describe('listMoviesSchema: serviceIds', () => {
  const parse = (serviceIds?: string) =>
    listMoviesSchema.safeParse(serviceIds === undefined ? {} : { serviceIds });

  it('is optional', () => {
    const result = parse();
    expect(result.success && result.data.serviceIds).toBeUndefined();
  });

  it('"8,192" → [8, 192]; duplicates are dropped', () => {
    const result = parse('8,192,8');
    expect(result.success && result.data.serviceIds).toEqual([8, 192]);
  });

  it.each(['', 'a', '8,', '8,,9', '0', '-1', '1.5', '1e1', '0x10'])(
    'rejects %j',
    (bad) => {
      expect(parse(bad).success).toBe(false);
    },
  );

  it('allows 20 ids but not 21', () => {
    const ids = (n: number) =>
      Array.from({ length: n }, (_, i) => i + 1).join(',');
    expect(parse(ids(20)).success).toBe(true);
    expect(parse(ids(21)).success).toBe(false);
  });
});
