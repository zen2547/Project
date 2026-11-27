import { Body, Controller, Get, Put } from '@nestjs/common';
import { ApiBadRequestResponse, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import z from 'zod';
import { CurrentUser } from '../identity/decorators/current-user.decorator.js';
import { MyServicesService } from './my-services.service.js';
import { myServicesResponse } from './library.responses.js';

// 0 to 20 distinct ids. A duplicate is a 400, not silently dropped: the
// client sends the whole set, so a repeat means a bug on its side.
export const replaceMyServicesSchema = z.strictObject({
  serviceIds: z
    .array(z.number().int().positive())
    .max(20)
    .refine((ids) => new Set(ids).size === ids.length, {
      error: 'serviceIds must be unique',
    }),
});
export type ReplaceMyServicesDto = z.infer<typeof replaceMyServicesSchema>;

// The Streaming Services a Member has at home. Private: only the caller's
// own list is reachable (the userId comes from the JWT).
@ApiTags('Library')
@Controller('me/services')
export class MyServicesController {
  constructor(private readonly myServices: MyServicesService) {}

  @ApiOkResponse({ standardSchema: myServicesResponse })
  @Get()
  list(@CurrentUser('id') userId: number) {
    return this.myServices.list(userId);
  }

  @ApiOkResponse({ standardSchema: myServicesResponse })
  @ApiBadRequestResponse({ description: 'Unknown Streaming Service id' })
  @Put()
  replace(
    @CurrentUser('id') userId: number,
    @Body({ schema: replaceMyServicesSchema }) dto: ReplaceMyServicesDto,
  ) {
    return this.myServices.replace(userId, dto.serviceIds);
  }
}
