-- CreateEnum
CREATE TYPE "ContactMessageResolution" AS ENUM ('RESOLVED', 'REJECTED');

-- AlterTable
ALTER TABLE "ContactMessage" ADD COLUMN     "resolution" "ContactMessageResolution",
ADD COLUMN     "resolutionNote" TEXT,
ADD COLUMN     "resolvedAt" TIMESTAMP(3);

-- CreateIndex
CREATE INDEX "ContactMessage_resolution_idx" ON "ContactMessage"("resolution");
