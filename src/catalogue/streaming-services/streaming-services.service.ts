import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { StreamingServicesRepository } from './streaming-services.repository.js';
import {
  toStreamingServiceView,
  type StreamingServiceView,
} from './streaming-service.js';
import type {
  CreateStreamingServiceDto,
  UpdateStreamingServiceDto,
} from './dto/streaming-service.dto.js';

@Injectable()
export class StreamingServicesService {
  constructor(private readonly services: StreamingServicesRepository) {}

  async list(): Promise<StreamingServiceView[]> {
    return (await this.services.list()).map(toStreamingServiceView);
  }

  async create(dto: CreateStreamingServiceDto): Promise<StreamingServiceView> {
    const service = await this.services.create(dto);
    if (service === 'duplicate') throw nameTaken();
    return toStreamingServiceView(service);
  }

  async update(
    id: number,
    dto: UpdateStreamingServiceDto,
  ): Promise<StreamingServiceView> {
    const service = await this.services.update(id, dto);
    if (service === null) throw notFound();
    if (service === 'duplicate') throw nameTaken();
    return toStreamingServiceView(service);
  }

  async delete(id: number): Promise<void> {
    if (!(await this.services.delete(id))) throw notFound();
  }
}

const notFound = () => new NotFoundException('Streaming Service not found');
const nameTaken = () =>
  new ConflictException('Streaming Service name already exists');
