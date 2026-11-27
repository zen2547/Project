import {
  Body,
  Controller,
  Delete,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { Role } from '../../identity/decorators/role.decorator.js';
import { idParamSchema } from '../../common/id-param.schema.js';
import { MediaService } from './media.service.js';
import {
  createPhotoSchema,
  createTrailerSchema,
  deleteStreamingLinkQuerySchema,
  streamingLinkSchema,
  type CreatePhotoDto,
  type CreateTrailerDto,
  type DeleteStreamingLinkQuery,
  type StreamingLinkDto,
} from './dto/media.dto.js';
import {
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiTags,
} from '@nestjs/swagger';
import {
  photoResponse,
  streamingLinkResponse,
  trailerResponse,
} from '../catalogue.responses.js';

// Admin-only writes. Reading happens through GET /movies/:id.
@Role('ADMIN')
@ApiTags('Movie Media')
@Controller('movies/:movieId')
export class MediaController {
  constructor(private readonly media: MediaService) {}

  @ApiCreatedResponse({ standardSchema: trailerResponse })
  @Post('trailers')
  addTrailer(
    @Param('movieId', { schema: idParamSchema }) movieId: number,
    @Body({ schema: createTrailerSchema }) dto: CreateTrailerDto,
  ) {
    return this.media.addTrailer(movieId, dto);
  }

  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse()
  @Delete('trailers/:trailerId')
  deleteTrailer(
    @Param('movieId', { schema: idParamSchema }) movieId: number,
    @Param('trailerId', { schema: idParamSchema }) trailerId: number,
  ) {
    return this.media.deleteTrailer(movieId, trailerId);
  }

  @ApiCreatedResponse({ standardSchema: photoResponse })
  @Post('photos')
  addPhoto(
    @Param('movieId', { schema: idParamSchema }) movieId: number,
    @Body({ schema: createPhotoSchema }) dto: CreatePhotoDto,
  ) {
    return this.media.addPhoto(movieId, dto);
  }

  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse()
  @Delete('photos/:photoId')
  deletePhoto(
    @Param('movieId', { schema: idParamSchema }) movieId: number,
    @Param('photoId', { schema: idParamSchema }) photoId: number,
  ) {
    return this.media.deletePhoto(movieId, photoId);
  }

  // PUT = create or replace; 200 either way.
  @ApiOkResponse({ standardSchema: streamingLinkResponse })
  @Put('streaming-links/:serviceId')
  putStreamingLink(
    @Param('movieId', { schema: idParamSchema }) movieId: number,
    @Param('serviceId', { schema: idParamSchema }) serviceId: number,
    @Body({ schema: streamingLinkSchema }) dto: StreamingLinkDto,
  ) {
    return this.media.putStreamingLink(movieId, serviceId, dto);
  }

  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse()
  @Delete('streaming-links/:serviceId')
  deleteStreamingLink(
    @Param('movieId', { schema: idParamSchema }) movieId: number,
    @Param('serviceId', { schema: idParamSchema }) serviceId: number,
    @Query({ schema: deleteStreamingLinkQuerySchema })
    query: DeleteStreamingLinkQuery,
  ) {
    return this.media.deleteStreamingLink(movieId, serviceId, query.access);
  }
}
