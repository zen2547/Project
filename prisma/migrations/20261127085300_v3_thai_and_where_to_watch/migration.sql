-- CreateEnum
CREATE TYPE "Access" AS ENUM ('INCLUDED', 'FREE', 'RENT', 'BUY');

-- AlterTable
ALTER TABLE "Movie" ADD COLUMN     "streamingCheckedAt" TIMESTAMP(3),
ADD COLUMN     "synopsisTh" TEXT,
ADD COLUMN     "titleTh" TEXT;

-- AlterTable
ALTER TABLE "Genre" ADD COLUMN     "nameTh" TEXT;

-- AlterTable
ALTER TABLE "StreamingService" ADD COLUMN     "searchUrl" TEXT,
ADD COLUMN     "tmdbProviderId" INTEGER;

-- AlterTable
ALTER TABLE "StreamingLink" DROP CONSTRAINT "StreamingLink_pkey",
ADD COLUMN     "access" "Access" NOT NULL DEFAULT 'INCLUDED',
ADD COLUMN     "imported" BOOLEAN NOT NULL DEFAULT false,
ADD CONSTRAINT "StreamingLink_pkey" PRIMARY KEY ("movieId", "serviceId", "access");

-- CreateTable
CREATE TABLE "MyService" (
    "userId" INTEGER NOT NULL,
    "serviceId" INTEGER NOT NULL,

    CONSTRAINT "MyService_pkey" PRIMARY KEY ("userId","serviceId")
);

-- CreateIndex
CREATE UNIQUE INDEX "StreamingService_tmdbProviderId_key" ON "StreamingService"("tmdbProviderId");

-- AddForeignKey
ALTER TABLE "MyService" ADD CONSTRAINT "MyService_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MyService" ADD CONSTRAINT "MyService_serviceId_fkey" FOREIGN KEY ("serviceId") REFERENCES "StreamingService"("id") ON DELETE CASCADE ON UPDATE CASCADE;
