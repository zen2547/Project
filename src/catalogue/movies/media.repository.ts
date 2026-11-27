import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
import type {
  Access,
  Photo,
  Prisma,
  Trailer,
} from '../../prisma/generated/prisma/client.js';
import type { CreatePhotoDto, CreateTrailerDto } from './dto/media.dto.js';

export type StreamingLinkWithService = Prisma.StreamingLinkGetPayload<{
  include: { service: true };
}>;

// Trailers, Photos and Streaming Links of a Movie. Deletes are scoped to the
// Movie in the URL, so /movies/1/photos/9 can't delete Movie 2's photo 9.
@Injectable()
export class MediaRepository {
  constructor(private readonly prisma: PrismaService) {}

  createTrailer(movieId: number, dto: CreateTrailerDto): Promise<Trailer> {
    return this.prisma.trailer.create({ data: { movieId, ...dto } });
  }

  async deleteTrailer(movieId: number, trailerId: number): Promise<boolean> {
    const { count } = await this.prisma.trailer.deleteMany({
      where: { id: trailerId, movieId },
    });
    return count > 0;
  }

  createPhoto(movieId: number, dto: CreatePhotoDto): Promise<Photo> {
    return this.prisma.photo.create({ data: { movieId, ...dto } });
  }

  async deletePhoto(movieId: number, photoId: number): Promise<boolean> {
    const { count } = await this.prisma.photo.deleteMany({
      where: { id: photoId, movieId },
    });
    return count > 0;
  }

  // Create or replace: PUT twice → still one row, with the newest URL.
  // `imported: false` on both paths: a link an Admin writes is theirs, so an
  // Import never replaces it (even if it overwrote an imported one).
  upsertStreamingLink(
    movieId: number,
    serviceId: number,
    access: Access,
    url: string,
  ): Promise<StreamingLinkWithService> {
    return this.prisma.streamingLink.upsert({
      where: { movieId_serviceId_access: { movieId, serviceId, access } },
      create: { movieId, serviceId, access, url, imported: false },
      update: { url, imported: false },
      include: { service: true },
    });
  }

  /** `access` left out → every link of that service on the Movie. */
  async deleteStreamingLink(
    movieId: number,
    serviceId: number,
    access?: Access,
  ): Promise<boolean> {
    const { count } = await this.prisma.streamingLink.deleteMany({
      where: { movieId, serviceId, ...(access && { access }) },
    });
    return count > 0;
  }
}
