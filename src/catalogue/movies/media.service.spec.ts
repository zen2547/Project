import { NotFoundException } from '@nestjs/common';
import { MediaService } from './media.service.js';
import type { MediaRepository } from './media.repository.js';
import type { MoviesRepository } from './movies.repository.js';
import type { StreamingServicesRepository } from '../streaming-services/streaming-services.repository.js';

describe('MediaService', () => {
  let media: {
    createTrailer: ReturnType<typeof vi.fn>;
    upsertStreamingLink: ReturnType<typeof vi.fn>;
    deleteStreamingLink: ReturnType<typeof vi.fn>;
    deletePhoto: ReturnType<typeof vi.fn>;
  };
  let movies: { exists: ReturnType<typeof vi.fn> };
  let services: { exists: ReturnType<typeof vi.fn> };
  let service: MediaService;

  beforeEach(() => {
    media = {
      createTrailer: vi.fn(),
      upsertStreamingLink: vi.fn(),
      deleteStreamingLink: vi.fn(),
      deletePhoto: vi.fn(),
    };
    movies = { exists: vi.fn(async () => true) };
    services = { exists: vi.fn(async () => true) };
    service = new MediaService(
      media as unknown as MediaRepository,
      movies as unknown as MoviesRepository,
      services as unknown as StreamingServicesRepository,
    );
  });

  it('addTrailer: unknown Movie → 404, nothing saved', async () => {
    movies.exists.mockResolvedValue(false);
    await expect(
      service.addTrailer(99, { title: 'T', youtubeUrl: 'https://youtu.be/x' }),
    ).rejects.toThrow(new NotFoundException('Movie not found'));
    expect(media.createTrailer).not.toHaveBeenCalled();
  });

  it('putStreamingLink: unknown Streaming Service → 404', async () => {
    services.exists.mockResolvedValue(false);
    await expect(
      service.putStreamingLink(1, 99, {
        url: 'https://netflix.com/x',
        access: 'INCLUDED',
      }),
    ).rejects.toThrow(new NotFoundException('Streaming Service not found'));
    expect(media.upsertStreamingLink).not.toHaveBeenCalled();
  });

  it('putStreamingLink returns { service, access, url } and hides internals', async () => {
    media.upsertStreamingLink.mockResolvedValue({
      movieId: 1,
      serviceId: 2,
      access: 'RENT',
      imported: false,
      url: 'https://netflix.com/x',
      service: {
        id: 2,
        name: 'Netflix',
        logoUrl: null,
        tmdbProviderId: 8,
        searchUrl: null,
      },
    });
    const link = await service.putStreamingLink(1, 2, {
      url: 'https://netflix.com/x',
      access: 'RENT',
    });
    expect(media.upsertStreamingLink).toHaveBeenCalledWith(
      1,
      2,
      'RENT',
      'https://netflix.com/x',
    );
    expect(link).toEqual({
      service: { id: 2, name: 'Netflix', logoUrl: null },
      access: 'RENT',
      url: 'https://netflix.com/x',
    });
  });

  it('deleteStreamingLink passes the optional access through; nothing deleted → 404', async () => {
    media.deleteStreamingLink.mockResolvedValue(true);
    await service.deleteStreamingLink(1, 2, 'BUY');
    expect(media.deleteStreamingLink).toHaveBeenCalledWith(1, 2, 'BUY');

    media.deleteStreamingLink.mockResolvedValue(false);
    await expect(service.deleteStreamingLink(1, 2)).rejects.toThrow(
      NotFoundException,
    );
  });

  it('deletePhoto: not on this Movie → 404', async () => {
    media.deletePhoto.mockResolvedValue(false);
    await expect(service.deletePhoto(1, 9)).rejects.toThrow(NotFoundException);
  });
});
