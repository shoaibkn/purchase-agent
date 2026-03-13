/*
  Warnings:

  - Added the required column `requestedEdd` to the `PurchaseOrderItem` table without a default value. This is not possible if the table is not empty.

*/
-- CreateEnum
CREATE TYPE "EddStatus" AS ENUM ('PENDING', 'CONFIRMED', 'NEGOTIATING', 'AT_RISK', 'OVERDUE');

-- CreateEnum
CREATE TYPE "AgentNoteSource" AS ENUM ('AGENT', 'PURCHASER', 'SYSTEM');

-- CreateEnum
CREATE TYPE "AgentActorType" AS ENUM ('AGENT', 'SUPPLIER', 'PURCHASER');

-- CreateEnum
CREATE TYPE "AgentRunTrigger" AS ENUM ('MANUAL', 'PO_CREATED', 'SUPPLIER_REPLY', 'CHECK_OVERDUE', 'CHECK_PARTIAL');

-- CreateEnum
CREATE TYPE "AgentRunStatus" AS ENUM ('PENDING', 'RUNNING', 'COMPLETED', 'FAILED');

-- AlterTable
ALTER TABLE "EmailThread" ADD COLUMN     "purchaseOrderId" TEXT;

-- AlterTable
ALTER TABLE "PurchaseOrderItem" ADD COLUMN     "eddStatus" "EddStatus" NOT NULL DEFAULT 'PENDING',
ADD COLUMN     "negotiatedEdd" TIMESTAMP(3),
ADD COLUMN     "requestedEdd" TIMESTAMP(3) NOT NULL;

-- CreateTable
CREATE TABLE "AgentPurchaseOrderNote" (
    "id" TEXT NOT NULL,
    "purchaseOrderId" TEXT NOT NULL,
    "source" "AgentNoteSource" NOT NULL,
    "note" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AgentPurchaseOrderNote_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AgentCommunicationLog" (
    "id" TEXT NOT NULL,
    "purchaseOrderId" TEXT,
    "emailThreadId" TEXT,
    "actor" "AgentActorType" NOT NULL,
    "action" TEXT NOT NULL,
    "summary" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AgentCommunicationLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AgentSkill" (
    "id" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "config" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AgentSkill_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AgentRun" (
    "id" TEXT NOT NULL,
    "trigger" "AgentRunTrigger" NOT NULL,
    "status" "AgentRunStatus" NOT NULL DEFAULT 'PENDING',
    "purchaseOrderId" TEXT,
    "supplierId" TEXT,
    "input" JSONB,
    "output" JSONB,
    "error" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AgentRun_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AgentChatSession" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AgentChatSession_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AgentChatMessage" (
    "id" TEXT NOT NULL,
    "sessionId" TEXT NOT NULL,
    "role" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "contextJson" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AgentChatMessage_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "AgentPurchaseOrderNote_purchaseOrderId_idx" ON "AgentPurchaseOrderNote"("purchaseOrderId");

-- CreateIndex
CREATE INDEX "AgentPurchaseOrderNote_source_idx" ON "AgentPurchaseOrderNote"("source");

-- CreateIndex
CREATE INDEX "AgentCommunicationLog_purchaseOrderId_idx" ON "AgentCommunicationLog"("purchaseOrderId");

-- CreateIndex
CREATE INDEX "AgentCommunicationLog_emailThreadId_idx" ON "AgentCommunicationLog"("emailThreadId");

-- CreateIndex
CREATE INDEX "AgentCommunicationLog_actor_idx" ON "AgentCommunicationLog"("actor");

-- CreateIndex
CREATE UNIQUE INDEX "AgentSkill_key_key" ON "AgentSkill"("key");

-- CreateIndex
CREATE INDEX "AgentRun_trigger_idx" ON "AgentRun"("trigger");

-- CreateIndex
CREATE INDEX "AgentRun_status_idx" ON "AgentRun"("status");

-- CreateIndex
CREATE INDEX "AgentRun_purchaseOrderId_idx" ON "AgentRun"("purchaseOrderId");

-- CreateIndex
CREATE INDEX "AgentRun_supplierId_idx" ON "AgentRun"("supplierId");

-- CreateIndex
CREATE INDEX "AgentChatMessage_sessionId_idx" ON "AgentChatMessage"("sessionId");

-- CreateIndex
CREATE INDEX "AgentChatMessage_createdAt_idx" ON "AgentChatMessage"("createdAt");

-- CreateIndex
CREATE INDEX "EmailThread_purchaseOrderId_idx" ON "EmailThread"("purchaseOrderId");

-- AddForeignKey
ALTER TABLE "EmailThread" ADD CONSTRAINT "EmailThread_purchaseOrderId_fkey" FOREIGN KEY ("purchaseOrderId") REFERENCES "PurchaseOrder"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AgentPurchaseOrderNote" ADD CONSTRAINT "AgentPurchaseOrderNote_purchaseOrderId_fkey" FOREIGN KEY ("purchaseOrderId") REFERENCES "PurchaseOrder"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AgentCommunicationLog" ADD CONSTRAINT "AgentCommunicationLog_purchaseOrderId_fkey" FOREIGN KEY ("purchaseOrderId") REFERENCES "PurchaseOrder"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AgentCommunicationLog" ADD CONSTRAINT "AgentCommunicationLog_emailThreadId_fkey" FOREIGN KEY ("emailThreadId") REFERENCES "EmailThread"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AgentRun" ADD CONSTRAINT "AgentRun_purchaseOrderId_fkey" FOREIGN KEY ("purchaseOrderId") REFERENCES "PurchaseOrder"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AgentRun" ADD CONSTRAINT "AgentRun_supplierId_fkey" FOREIGN KEY ("supplierId") REFERENCES "Supplier"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AgentChatMessage" ADD CONSTRAINT "AgentChatMessage_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "AgentChatSession"("id") ON DELETE CASCADE ON UPDATE CASCADE;
