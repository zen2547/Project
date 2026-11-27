import type { StreamingService } from '../../prisma/generated/prisma/client.js';

// The response shape of the /streaming-services routes. `tmdbProviderId`
// stays internal (like Movie.tmdbId).
export type StreamingServiceView = {
  id: number;
  name: string;
  logoUrl: string | null;
  searchUrl: string | null;
};

export const toStreamingServiceView = (
  s: StreamingService,
): StreamingServiceView => ({
  id: s.id,
  name: s.name,
  logoUrl: s.logoUrl,
  searchUrl: s.searchUrl,
});
