import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import type { RefreshToken } from '../prisma/generated/prisma/client.js';

export type CreateRefreshTokenData = {
  userId: number;
  familyId: string;
  tokenHash: string;
  expiresAt: Date;
};

export type RefreshTokenRecord = Pick<
  RefreshToken,
  'id' | 'userId' | 'familyId' | 'expiresAt' | 'rotatedAt' | 'revokedAt'
>;

const recordSelect = {
  id: true,
  userId: true,
  familyId: true,
  expiresAt: true,
  rotatedAt: true,
  revokedAt: true,
} satisfies Record<keyof RefreshTokenRecord, true>;

// Prisma only. The rotation and reuse rules live in AuthService.
@Injectable()
export class RefreshTokenRepository {
  constructor(private readonly prisma: PrismaService) {}

  async create(data: CreateRefreshTokenData): Promise<void> {
    await this.prisma.refreshToken.create({ data });
  }

  findByHash(tokenHash: string): Promise<RefreshTokenRecord | null> {
    return this.prisma.refreshToken.findUnique({
      where: { tokenHash },
      select: recordSelect,
    });
  }

  /**
   * Conditional update: only a token that is not rotated yet gets marked.
   * Returns `false` when another request rotated it first, so the database,
   * not a "check then write" in code, decides who won the race.
   */
  async markRotated(id: number, now: Date): Promise<boolean> {
    const { count } = await this.prisma.refreshToken.updateMany({
      where: { id, rotatedAt: null },
      data: { rotatedAt: now },
    });
    return count === 1;
  }

  /** Sign out, or detected reuse: end every token of one Sign in. */
  async revokeFamily(familyId: string, now: Date): Promise<void> {
    await this.prisma.refreshToken.updateMany({
      where: { familyId, revokedAt: null },
      data: { revokedAt: now },
    });
  }
}
