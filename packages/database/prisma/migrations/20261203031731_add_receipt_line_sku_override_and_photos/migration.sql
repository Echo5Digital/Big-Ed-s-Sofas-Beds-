-- AlterTable
ALTER TABLE "ReceiptLine" ADD COLUMN     "photoUrls" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "receivedSkuOverride" TEXT;
