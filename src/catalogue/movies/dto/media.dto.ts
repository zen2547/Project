import z from 'zod';
import { httpsUrlSchema } from '../../../common/https-url.schema.js';
import { Access } from '../../../prisma/generated/prisma/enums.js';

// https on youtube.com (www./m.) or youtu.be only, so the frontend can embed it.
// The anchored regex stops look-alikes such as youtube.com.evil.com.
export const youtubeUrlSchema = z
  .url({
    protocol: /^https$/,
    hostname: /^((www|m)\.)?youtube\.com$|^youtu\.be$/,
    error: 'youtubeUrl must be an https link on youtube.com or youtu.be',
  })
  .max(2048);

export const createTrailerSchema = z.strictObject({
  title: z.string().trim().min(1).max(120),
  youtubeUrl: youtubeUrlSchema,
});
export type CreateTrailerDto = z.infer<typeof createTrailerSchema>;

export const createPhotoSchema = z.strictObject({
  url: httpsUrlSchema,
  caption: z.string().trim().min(1).max(300).optional(),
});
export type CreatePhotoDto = z.infer<typeof createPhotoSchema>;

// PUT /movies/:movieId/streaming-links/:serviceId — the URL to watch it there
// and how (Access). One Movie can have several links on one service, one per
// Access (e.g. Rent and Buy on Apple TV).
export const streamingLinkSchema = z.strictObject({
  url: httpsUrlSchema,
  access: z.enum(Access).default('INCLUDED'),
});
export type StreamingLinkDto = z.infer<typeof streamingLinkSchema>;

// DELETE …/streaming-links/:serviceId?access=RENT — without `access`, every
// link of that service on the Movie goes.
export const deleteStreamingLinkQuerySchema = z.object({
  access: z.enum(Access).optional(),
});
export type DeleteStreamingLinkQuery = z.infer<
  typeof deleteStreamingLinkQuerySchema
>;
