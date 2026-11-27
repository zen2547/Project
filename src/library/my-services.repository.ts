import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';

export type MyServiceRow = { id: number; name: string; logoUrl: string | null };

const serviceSelect = {
  id: true,
  name: true,
  logoUrl: true,
} as const;

// A Member's My Services (SPEC-where-to-watch.md). Every method takes the
// caller's own userId, so one Member can never read another's list.
@Injectable()
export class MyServicesRepository {
  constructor(private readonly prisma: PrismaService) {}

  list(userId: number): Promise<MyServiceRow[]> {
    return this.prisma.streamingService.findMany({
      where: { members: { some: { userId } } },
      select: serviceSelect,
      orderBy: [{ name: 'asc' }, { id: 'asc' }],
    });
  }

  /** The ids in `ids` that have no Streaming Service. */
  async missingServiceIds(ids: number[]): Promise<number[]> {
    if (ids.length === 0) return [];
    const found = await this.prisma.streamingService.findMany({
      where: { id: { in: ids } },
      select: { id: true },
    });
    const have = new Set(found.map((row) => row.id));
    return ids.filter((id) => !have.has(id));
  }

  /** Replaces the whole set in one transaction (all or nothing). */
  async replace(userId: number, serviceIds: number[]): Promise<void> {
    await this.prisma.$transaction([
      this.prisma.myService.deleteMany({ where: { userId } }),
      this.prisma.myService.createMany({
        data: serviceIds.map((serviceId) => ({ userId, serviceId })),
      }),
    ]);
  }
}
