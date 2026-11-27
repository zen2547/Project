import z from 'zod';
import { paginationShape } from '../../../common/pagination.js';

const queryId = z.coerce.number().int().positive();

// `?serviceIds=8,192` → [8, 192]: 1 to 20 ids, duplicates dropped.
const serviceIds = z
  .string()
  .transform((list) =>
    // Digits only: "1e1" or "0x10" must not sneak in as numbers. NaN fails
    // the number check below, so a bad item is a 400.
    list.split(',').map((id) => (/^\d+$/.test(id.trim()) ? Number(id) : NaN)),
  )
  .pipe(
    z
      .array(z.number().int().positive())
      .min(1)
      .max(20)
      .transform((ids) => [...new Set(ids)]),
  );

// GET /movies?q=&genreId=&keywordId=&serviceIds=&year=&sort=&order=&page=&limit=
export const listMoviesSchema = z.object({
  // `?q=` or `?q=%20` means "no search", not "match nothing".
  q: z
    .string()
    .trim()
    .max(100)
    .optional()
    .transform((q) => q || undefined),
  genreId: queryId.optional(),
  keywordId: queryId.optional(),
  serviceIds: serviceIds.optional(),
  year: z.coerce.number().int().min(1888).max(9999).optional(),
  // newest = most recently added to the catalogue (createdAt).
  sort: z.enum(['rating', 'year', 'newest']).default('newest'),
  order: z.enum(['asc', 'desc']).default('desc'),
  ...paginationShape,
});

export type ListMoviesQuery = z.infer<typeof listMoviesSchema>;
