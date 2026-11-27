import { Module } from '@nestjs/common';
import { CatalogueModule } from '../catalogue/catalogue.module.js';
import { LibraryRepository } from './library.repository.js';
import { LibraryService } from './library.service.js';
import { WatchlistController } from './watchlist.controller.js';
import { WatchedController } from './watched.controller.js';
import { MeMovieController } from './me-movie.controller.js';
import { MyServicesController } from './my-services.controller.js';
import { MyServicesService } from './my-services.service.js';
import { MyServicesRepository } from './my-services.repository.js';

// SPEC-library.md: a Member's Watchlist, Watched list and per-Movie state.
@Module({
  imports: [CatalogueModule],
  controllers: [
    WatchlistController,
    WatchedController,
    MeMovieController,
    MyServicesController,
  ],
  providers: [
    LibraryRepository,
    LibraryService,
    MyServicesRepository,
    MyServicesService,
  ],
  // Reviews calls markWatched inside its own transaction.
  exports: [LibraryService],
})
export class LibraryModule {}
