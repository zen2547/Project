import { BadRequestException, Injectable } from '@nestjs/common';
import {
  MyServicesRepository,
  type MyServiceRow,
} from './my-services.repository.js';

@Injectable()
export class MyServicesService {
  constructor(private readonly myServices: MyServicesRepository) {}

  async list(userId: number): Promise<{ data: MyServiceRow[] }> {
    return { data: await this.myServices.list(userId) };
  }

  /** 400 naming every unknown id; nothing changes then. Returns the new list. */
  async replace(
    userId: number,
    serviceIds: number[],
  ): Promise<{ data: MyServiceRow[] }> {
    const unknown = await this.myServices.missingServiceIds(serviceIds);
    if (unknown.length) {
      throw new BadRequestException(
        `Unknown serviceIds: ${unknown.join(', ')}`,
      );
    }
    await this.myServices.replace(userId, serviceIds);
    return this.list(userId);
  }
}
