import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
} from '@nestjs/common';
import { Public } from '../../identity/decorators/public.decorator.js';
import { Role } from '../../identity/decorators/role.decorator.js';
import { idParamSchema } from '../../common/id-param.schema.js';
import { GenresService } from './genres.service.js';
import { genreSchema, type GenreDto } from './dto/genre.dto.js';
import z from 'zod';
import {
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiTags,
} from '@nestjs/swagger';
import { genreResponse } from '../catalogue.responses.js';

@ApiTags('Genres')
@Controller('genres')
export class GenresController {
  constructor(private readonly genres: GenresService) {}

  @Public()
  @ApiOkResponse({ standardSchema: z.array(genreResponse) })
  @Get()
  list() {
    return this.genres.list();
  }

  @Role('ADMIN')
  @ApiCreatedResponse({ standardSchema: genreResponse })
  @ApiConflictResponse({ description: 'Genre name already exists' })
  @Post()
  create(@Body({ schema: genreSchema }) dto: GenreDto) {
    return this.genres.create(dto);
  }

  @Role('ADMIN')
  @ApiOkResponse({ standardSchema: genreResponse })
  @ApiConflictResponse({ description: 'Genre name already exists' })
  @Patch(':id')
  rename(
    @Param('id', { schema: idParamSchema }) id: number,
    @Body({ schema: genreSchema }) dto: GenreDto,
  ) {
    return this.genres.rename(id, dto);
  }

  // 204: nothing to send back after a delete.
  @Role('ADMIN')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse()
  @Delete(':id')
  delete(@Param('id', { schema: idParamSchema }) id: number) {
    return this.genres.delete(id);
  }
}
