import {
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { UserRepository } from './user.repository.js';
import {
  RefreshTokenRepository,
  type RefreshTokenRecord,
} from './refresh-token.repository.js';
import { generateRefreshToken, hashRefreshToken } from './refresh-token.js';
import { PasswordHasher } from './password-hasher.service.js';
import { PublicUser, toPublicUser } from './user.types.js';
import type { RegisterDto } from './dto/register.dto.js';
import type { LoginDto } from './dto/login.dto.js';
import type { User } from '../prisma/generated/prisma/client.js';
import type { JwtPayload } from './auth-user.js';
import type { Env } from '../config/env.schema.js';

// One message for "no such email" and "wrong password", so the API never
// reveals which emails are registered.
const INVALID_CREDENTIALS = 'Invalid email or password';

// SPEC-refresh-tokens.md rule 7: one message for unknown, expired, revoked and
// reused tokens, so a caller can't tell them apart. Never include the token.
const INVALID_REFRESH_TOKEN = 'Invalid refresh token';

const DAY_MS = 24 * 60 * 60 * 1000;

export type Profile = PublicUser & { createdAt: Date };

// expiresIn = access token lifetime in seconds, so a client (the web BFF) can
// set its cookie maxAge without decoding the JWT.
export type TokenPair = {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
};

@Injectable()
export class AuthService {
  constructor(
    private readonly users: UserRepository,
    private readonly hasher: PasswordHasher,
    private readonly jwt: JwtService,
    private readonly refreshTokens: RefreshTokenRepository,
    private readonly config: ConfigService<Env, true>,
  ) {}

  async register(dto: RegisterDto): Promise<PublicUser> {
    const passwordHash = await this.hasher.hash(dto.password);

    // No "check then insert": the unique index on email is the single source of
    // truth, so two simultaneous sign-ups with one email can't both succeed.
    const user = await this.users.create({
      email: dto.email,
      passwordHash,
      displayName: dto.displayName,
    });
    if (!user) {
      throw new ConflictException('Email already in use');
    }

    // Role is never taken from the request: the DB default makes every sign-up a MEMBER.
    return toPublicUser(user);
  }

  async login(dto: LoginDto): Promise<TokenPair> {
    const user = await this.users.findByEmail(dto.email);
    if (!user) {
      throw new UnauthorizedException(INVALID_CREDENTIALS);
    }

    const matches = await this.hasher.verify(dto.password, user.passwordHash);
    if (!matches) {
      throw new UnauthorizedException(INVALID_CREDENTIALS);
    }

    // Every Sign in starts a new family, so Sign out on one device leaves
    // the others signed in.
    return this.issueTokenPair(user, randomUUID(), new Date());
  }

  // SPEC-refresh-tokens.md rule 3.
  async refresh(refreshToken: string): Promise<TokenPair> {
    const now = new Date();
    const token = await this.findUsableToken(refreshToken, now);

    if (token.rotatedAt === null) {
      // The conditional update decides the race. Losing it (false) means
      // another request rotated this token a moment ago: treat it like the
      // grace case below and issue a sibling pair, so two tabs refreshing at
      // once both stay signed in.
      await this.refreshTokens.markRotated(token.id, now);
      return this.issueForUser(token, now);
    }

    const graceMs =
      this.config.get('REFRESH_REUSE_GRACE_SECONDS', { infer: true }) * 1000;
    if (now.getTime() - token.rotatedAt.getTime() <= graceMs) {
      // Reused within the grace window: two tabs racing, not theft. We store
      // only hashes, so we can't re-send the first new pair; a sibling in the
      // same family it is. Nothing is revoked.
      return this.issueForUser(token, now);
    }

    // Reused after the grace window: someone holds a copy of this token.
    // End the whole Sign in, so the thief's and the Member's newer tokens
    // both stop working.
    await this.refreshTokens.revokeFamily(token.familyId, now);
    throw new UnauthorizedException(INVALID_REFRESH_TOKEN);
  }

  // Rule 5: revoke the presented token's family; other devices keep working.
  // No error for an unknown, expired or already revoked token, so the
  // endpoint reveals nothing and a double click is harmless.
  async logout(refreshToken: string): Promise<void> {
    const token = await this.refreshTokens.findByHash(
      hashRefreshToken(refreshToken),
    );
    if (token) {
      await this.refreshTokens.revokeFamily(token.familyId, new Date());
    }
  }

  async getProfile(userId: number): Promise<Profile> {
    const user = await this.users.findById(userId);
    // A valid token for a deleted account is no longer a valid session.
    if (!user) {
      throw new UnauthorizedException('Account no longer exists');
    }
    return { ...toPublicUser(user), createdAt: user.createdAt };
  }

  // Unknown, expired or revoked → 401. Rotated tokens are returned; the caller
  // decides what reuse means.
  private async findUsableToken(
    refreshToken: string,
    now: Date,
  ): Promise<RefreshTokenRecord> {
    const token = await this.refreshTokens.findByHash(
      hashRefreshToken(refreshToken),
    );
    if (!token || token.revokedAt !== null || token.expiresAt <= now) {
      throw new UnauthorizedException(INVALID_REFRESH_TOKEN);
    }
    return token;
  }

  // Reads the User row again so the new access token carries the CURRENT role
  // (rule 4): a role change applies on the next refresh.
  private async issueForUser(
    token: RefreshTokenRecord,
    now: Date,
  ): Promise<TokenPair> {
    const user = await this.users.findById(token.userId);
    if (!user) {
      throw new UnauthorizedException(INVALID_REFRESH_TOKEN);
    }
    return this.issueTokenPair(user, token.familyId, now);
  }

  private async issueTokenPair(
    user: Pick<User, 'id' | 'role'>,
    familyId: string,
    now: Date,
  ): Promise<TokenPair> {
    const payload: JwtPayload = { sub: String(user.id), role: user.role };
    const accessToken = await this.jwt.signAsync(payload);

    const refreshToken = generateRefreshToken();
    const ttlDays = this.config.get('REFRESH_TOKEN_TTL_DAYS', { infer: true });
    await this.refreshTokens.create({
      userId: user.id,
      familyId,
      tokenHash: hashRefreshToken(refreshToken),
      // A fresh 30 days on every refresh: the session slides while it's used.
      expiresAt: new Date(now.getTime() + ttlDays * DAY_MS),
    });

    return {
      accessToken,
      refreshToken,
      expiresIn: this.config.get('JWT_EXPIRES_IN', { infer: true }),
    };
  }
}
