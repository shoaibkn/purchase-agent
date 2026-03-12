-- AlterTable
ALTER TABLE "EmailMessage" ADD COLUMN     "important" BOOLEAN NOT NULL DEFAULT false;

-- CreateIndex
CREATE INDEX "EmailMessage_important_idx" ON "EmailMessage"("important");
