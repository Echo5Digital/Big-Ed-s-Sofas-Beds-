-- CreateEnum
CREATE TYPE "ReturnDisposition" AS ENUM ('PENDING', 'RESTOCKED', 'RETURN_TO_VENDOR', 'REPAIR', 'APPROVED_CLEARANCE_SALE', 'WRITE_OFF');

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "StockMovementType" ADD VALUE 'RETURN_TO_VENDOR';
ALTER TYPE "StockMovementType" ADD VALUE 'WRITE_OFF';
ALTER TYPE "StockMovementType" ADD VALUE 'CLEARANCE_RELEASE';

-- AlterTable
ALTER TABLE "ReturnLine" ADD COLUMN     "clearancePriceCents" INTEGER,
ADD COLUMN     "disposition" "ReturnDisposition" NOT NULL DEFAULT 'PENDING',
ADD COLUMN     "dispositionAt" TIMESTAMP(3),
ADD COLUMN     "dispositionById" TEXT,
ADD COLUMN     "dispositionNotes" TEXT,
ADD COLUMN     "locationId" TEXT;

-- CreateIndex
CREATE INDEX "ReturnLine_disposition_idx" ON "ReturnLine"("disposition");

-- AddForeignKey
ALTER TABLE "ReturnLine" ADD CONSTRAINT "ReturnLine_locationId_fkey" FOREIGN KEY ("locationId") REFERENCES "Location"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReturnLine" ADD CONSTRAINT "ReturnLine_dispositionById_fkey" FOREIGN KEY ("dispositionById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
