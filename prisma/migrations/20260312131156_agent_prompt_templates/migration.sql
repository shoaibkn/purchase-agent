-- CreateTable
CREATE TABLE "AgentPromptTemplate" (
    "id" TEXT NOT NULL,
    "skillId" TEXT NOT NULL,
    "systemPrompt" TEXT NOT NULL,
    "userPrompt" TEXT NOT NULL,
    "outputContract" TEXT NOT NULL,
    "defaultSystemPrompt" TEXT NOT NULL,
    "defaultUserPrompt" TEXT NOT NULL,
    "defaultOutputContract" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AgentPromptTemplate_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "AgentPromptTemplate_skillId_key" ON "AgentPromptTemplate"("skillId");

-- AddForeignKey
ALTER TABLE "AgentPromptTemplate" ADD CONSTRAINT "AgentPromptTemplate_skillId_fkey" FOREIGN KEY ("skillId") REFERENCES "AgentSkill"("id") ON DELETE CASCADE ON UPDATE CASCADE;
