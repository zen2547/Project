import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Put,
  Query,
} from '@nestjs/common';
import { Public } from '../identity/decorators/public.decorator.js';
import { CurrentUser } from '../identity/decorators/current-user.decorator.js';
import { idParamSchema } from '../common/id-param.schema.js';
import type { PageQuery } from '../common/pagination.js';
import { ReviewsService } from './reviews.service.js';
import {
  putReviewSchema,
  reviewPageSchema,
  type PutReviewDto,
} from './dto/review.dto.js';
import { ApiNoContentResponse, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { movieReviewsResponse, myReviewResponse } from './reviews.responses.js';

// `review` (singular) is the caller's own one: a Member has at most one per
// Movie, so PUT is create-or-replace and there is no review id in the URL.
@ApiTags('Reviews')
@Controller('movies/:movieId')
export class ReviewsController {
  constructor(private readonly reviews: ReviewsService) {}

  @Public()
  @ApiOkResponse({ standardSchema: movieReviewsResponse })
  @Get('reviews')
  list(
    @Param('movieId', { schema: idParamSchema }) movieId: number,
    @Query({ schema: reviewPageSchema }) page: PageQuery,
  ) {
    return this.reviews.listForMovie(movieId, page);
  }

  @ApiOkResponse({ standardSchema: myReviewResponse })
  @Put('review')
  put(
    @CurrentUser('id') userId: number,
    @Param('movieId', { schema: idParamSchema }) movieId: number,
    @Body({ schema: putReviewSchema }) dto: PutReviewDto,
  ) {
    return this.reviews.putReview(userId, movieId, dto);
  }

  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse()
  @Delete('review')
  delete(
    @CurrentUser('id') userId: number,
    @Param('movieId', { schema: idParamSchema }) movieId: number,
  ) {
    return this.reviews.deleteReview(userId, movieId);
  }
}
