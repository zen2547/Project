import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Env } from '../config/env.schema.js';
import { TmdbController } from './tmdb.controller.js';
import { TMDB_CLIENT, TMDB_CLOCK, type Clock } from './tmdb.constants.js';
import { TmdbService } from './tmdb.service.js';
import { TmdbHttpClient, type TmdbClient } from './tmdb-client.js';

// SPEC-add-from-tmdb.md: a Member searches TMDB and adds one Movie. The
// client is null without TMDB_ACCESS_TOKEN, and the service answers 503.
@Module({
  controllers: [TmdbController],
  providers: [
    TmdbService,
    {
      provide: TMDB_CLIENT,
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>): TmdbClient | null => {
        const token = config.get('TMDB_ACCESS_TOKEN', { infer: true });
        if (!token) return null;
        const baseUrl = config.get('TMDB_BASE_URL', { infer: true });
        return new TmdbHttpClient(token, baseUrl ? { baseUrl } : {});
      },
    },
    {
      provide: TMDB_CLOCK,
      useValue: ((): number => Date.now()) satisfies Clock,
    },
  ],
})
export class TmdbModule {}
