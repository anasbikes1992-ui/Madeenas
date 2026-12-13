-- AlterEnum
ALTER TYPE "RfidTagStatus" ADD VALUE 'PENDING';

-- AlterTable
ALTER TABLE "RfidTag" ADD COLUMN "batchRef" TEXT;

-- CreateIndex
CREATE INDEX "RfidTag_batchRef_idx" ON "RfidTag"("batchRef");
