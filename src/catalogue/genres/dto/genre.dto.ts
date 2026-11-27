import z from 'zod';

// Same body for create (POST) and rename (PATCH). `nameTh` is the Thai name
// (SPEC-web-i18n.md): left out it stays as it is, `null` clears it.
export const genreSchema = z.object({
  name: z.string().trim().min(1).max(50),
  nameTh: z.string().trim().min(1).max(50).nullable().optional(),
});

export type GenreDto = z.infer<typeof genreSchema>;
