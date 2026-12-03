-- AddForeignKey
ALTER TABLE "CountLine" ADD CONSTRAINT "CountLine_variantId_fkey" FOREIGN KEY ("variantId") REFERENCES "Variant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
