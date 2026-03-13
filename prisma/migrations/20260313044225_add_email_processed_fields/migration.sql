-- AlterTable
ALTER TABLE "EmailMessage" ADD COLUMN     "processed" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "processedAt" TIMESTAMP(3);

-- CreateIndex
CREATE INDEX "EmailMessage_processed_idx" ON "EmailMessage"("processed");
