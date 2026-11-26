-- AlterTable
ALTER TABLE "Movie" ADD COLUMN     "tmdbId" INTEGER;

-- AlterTable
ALTER TABLE "Person" ADD COLUMN     "tmdbId" INTEGER;

-- CreateIndex
CREATE UNIQUE INDEX "Movie_tmdbId_key" ON "Movie"("tmdbId");

-- CreateIndex
CREATE UNIQUE INDEX "Person_tmdbId_key" ON "Person"("tmdbId");
