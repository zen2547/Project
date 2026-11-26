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
import { StreamingServicesService } from './streaming-services.service.js';
import {
  createStreamingServiceSchema,
  updateStreamingServiceSchema,
  type CreateStreamingServiceDto,
  type UpdateStreamingServiceDto,
} from './dto/streaming-service.dto.js';
import z from 'zod';
import {
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiTags,
} from '@nestjs/swagger';
import { streamingServiceResponse } from '../catalogue.responses.js';

@ApiTags('Streaming Services')
@Controller('streaming-services')
export class StreamingServicesController {
  constructor(private readonly services: StreamingServicesService) {}

  @Public()
  @ApiOkResponse({ standardSchema: z.array(streamingServiceResponse) })
  @Get()
  list() {
    return this.services.list();
  }

  @Role('ADMIN')
  @ApiCreatedResponse({ standardSchema: streamingServiceResponse })
  @ApiConflictResponse({ description: 'Streaming Service name already exists' })
  @Post()
  create(
    @Body({ schema: createStreamingServiceSchema })
    dto: CreateStreamingServiceDto,
  ) {
    return this.services.create(dto);
  }

  @Role('ADMIN')
  @ApiOkResponse({ standardSchema: streamingServiceResponse })
  @ApiConflictResponse({ description: 'Streaming Service name already exists' })
  @Patch(':id')
  update(
    @Param('id', { schema: idParamSchema }) id: number,
    @Body({ schema: updateStreamingServiceSchema })
    dto: UpdateStreamingServiceDto,
  ) {
    return this.services.update(id, dto);
  }

  @Role('ADMIN')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse()
  @Delete(':id')
  delete(@Param('id', { schema: idParamSchema }) id: number) {
    return this.services.delete(id);
  }
}
