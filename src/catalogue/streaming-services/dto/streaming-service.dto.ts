import z from 'zod';
import { httpsUrlSchema } from '../../../common/https-url.schema.js';

const name = z.string().trim().min(1).max(50);

// https URL with a `{query}` placeholder where the Movie title goes, e.g.
// https://www.netflix.com/search?q={query} (SPEC-where-to-watch.md).
export const searchUrlSchema = httpsUrlSchema.refine(
  (url) => url.includes('{query}'),
  { error: 'searchUrl must contain {query}' },
);

export const createStreamingServiceSchema = z.object({
  name,
  logoUrl: httpsUrlSchema.optional(),
  searchUrl: searchUrlSchema.optional(),
});
export type CreateStreamingServiceDto = z.infer<
  typeof createStreamingServiceSchema
>;

// PATCH is partial. `logoUrl: null` removes the logo and `searchUrl: null`
// the template; leaving a field out keeps it as it is. An empty body changes
// nothing, so it is a 400.
export const updateStreamingServiceSchema = z
  .object({
    name: name.optional(),
    logoUrl: httpsUrlSchema.nullable().optional(),
    searchUrl: searchUrlSchema.nullable().optional(),
  })
  .refine((body) => Object.values(body).some((v) => v !== undefined), {
    message: 'Send at least one of: name, logoUrl, searchUrl',
  });
export type UpdateStreamingServiceDto = z.infer<
  typeof updateStreamingServiceSchema
>;
