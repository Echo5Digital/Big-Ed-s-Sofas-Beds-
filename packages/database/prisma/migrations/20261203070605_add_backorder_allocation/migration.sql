-- CreateEnum
CREATE TYPE "BackorderStatus" AS ENUM ('WAITING', 'ALLOCATED', 'CANCELED');

-- CreateTable
CREATE TABLE "BackorderAllocation" (
    "id" TEXT NOT NULL,
    "variantId" TEXT NOT NULL,
    "locationId" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL,
    "status" "BackorderStatus" NOT NULL DEFAULT 'WAITING',
    "allocatedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BackorderAllocation_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "BackorderAllocation_variantId_locationId_status_idx" ON "BackorderAllocation"("variantId", "locationId", "status");

-- CreateIndex
CREATE INDEX "BackorderAllocation_orderId_idx" ON "BackorderAllocation"("orderId");

-- AddForeignKey
ALTER TABLE "BackorderAllocation" ADD CONSTRAINT "BackorderAllocation_variantId_fkey" FOREIGN KEY ("variantId") REFERENCES "Variant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BackorderAllocation" ADD CONSTRAINT "BackorderAllocation_locationId_fkey" FOREIGN KEY ("locationId") REFERENCES "Location"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BackorderAllocation" ADD CONSTRAINT "BackorderAllocation_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE CASCADE ON UPDATE CASCADE;
