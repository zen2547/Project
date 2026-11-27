import {
  Controller,
  Get,
  HttpStatus,
  Param,
  Post,
  Query,
  Res,
} from '@nestjs/common';
import {
  ApiBadGatewayResponse,
  ApiCreatedResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiServiceUnavailableResponse,
  ApiTags,
  ApiTooManyRequestsResponse,
  ApiUnprocessableEntityResponse,
} from '@nestjs/swagger';
import type { Response } from 'express';
import z from 'zod';
import { idParamSchema } from '../common/id-param.schema.js';
import { CurrentUser } from '../identity/decorators/current-user.decorator.js';
import { addedMovieResponse, tmdbSearchResponse } from './tmdb.responses.js';
import { TmdbService } from './tmdb.service.js';

export const tmdbSearchQuerySchema = z.object({
  q: z.string().trim().min(1).max(100),
  // TMDB serves at most 500 pages.
  page: z.coerce.number().int().min(1).max(500).default(1),
});

// SPEC-add-from-tmdb.md. Member-only (no @Public()): AuthGuard needs a JWT.
@ApiTags('TMDB')
@Controller('tmdb')
export class TmdbController {
  constructor(private readonly tmdb: TmdbService) {}

  @ApiOkResponse({ standardSchema: tmdbSearchResponse })
  @ApiServiceUnavailableResponse({
    description: "Adding from TMDB isn't set up on this server",
  })
  @ApiTooManyRequestsResponse({
    description: 'Over 30 searches a minute; see Retry-After',
  })
  @ApiBadGatewayResponse({ description: "TMDB isn't answering" })
  @Get('search')
  search(
    @CurrentUser('id') memberId: number,
    @Query({ schema: tmdbSearchQuerySchema })
    query: z.output<typeof tmdbSearchQuerySchema>,
  ) {
    return this.tmdb.search(memberId, query.q, query.page);
  }

  @ApiCreatedResponse({
    standardSchema: addedMovieResponse,
    description:
      'Imported now. Answers 200 with the same body when the film was already in Lumen (nothing is imported)',
  })
  @ApiNotFoundResponse({ description: 'TMDB has no film with that id' })
  @ApiUnprocessableEntityResponse({
    description: 'This film has no release date on TMDB yet',
  })
  @ApiServiceUnavailableResponse({
    description: "Adding from TMDB isn't set up on this server",
  })
  @ApiTooManyRequestsResponse({
    description: 'Over 10 adds a minute; see Retry-After',
  })
  @ApiBadGatewayResponse({ description: "TMDB isn't answering" })
  @Post('movies/:tmdbId')
  async add(
    @CurrentUser('id') memberId: number,
    @Param('tmdbId', { schema: idParamSchema }) tmdbId: number,
    @Res({ passthrough: true }) res: Response,
  ) {
    const { movieId, created } = await this.tmdb.add(memberId, tmdbId);
    // 201 when this call created the Movie, 200 when it was already there.
    res.status(created ? HttpStatus.CREATED : HttpStatus.OK);
    return { movieId };
  }
}
