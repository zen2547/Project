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
import { KeywordsService } from './keywords.service.js';
import { keywordSchema, type KeywordDto } from './dto/keyword.dto.js';
import z from 'zod';
import {
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiTags,
} from '@nestjs/swagger';
import { keywordResponse } from '../catalogue.responses.js';

@ApiTags('Keywords')
@Controller('keywords')
export class KeywordsController {
  constructor(private readonly keywords: KeywordsService) {}

  @Public()
  @ApiOkResponse({ standardSchema: z.array(keywordResponse) })
  @Get()
  list() {
    return this.keywords.list();
  }

  @Role('ADMIN')
  @ApiCreatedResponse({ standardSchema: keywordResponse })
  @ApiConflictResponse({ description: 'Keyword name already exists' })
  @Post()
  create(@Body({ schema: keywordSchema }) dto: KeywordDto) {
    return this.keywords.create(dto);
  }

  @Role('ADMIN')
  @ApiOkResponse({ standardSchema: keywordResponse })
  @ApiConflictResponse({ description: 'Keyword name already exists' })
  @Patch(':id')
  rename(
    @Param('id', { schema: idParamSchema }) id: number,
    @Body({ schema: keywordSchema }) dto: KeywordDto,
  ) {
    return this.keywords.rename(id, dto);
  }

  // 204: nothing to send back after a delete.
  @Role('ADMIN')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse()
  @Delete(':id')
  delete(@Param('id', { schema: idParamSchema }) id: number) {
    return this.keywords.delete(id);
  }
}
