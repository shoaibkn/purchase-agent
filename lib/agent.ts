import OpenAI from "openai";
import { prisma } from "@/lib/prisma";

// const model = process.env.OPENAI_MODEL ?? "gpt-4.1-mini";
const model = process.env.OPENAI_MODEL ?? "gpt-4.1";

let openaiClient: OpenAI | null = null;

function getOpenAIClient() {
  if (!process.env.OPENAI_API_KEY) {
    return null;
  }

  if (!openaiClient) {
    openaiClient = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
  }

  return openaiClient;
}

export async function getPurchaseOrderContext(purchaseOrderId: string) {
  const purchaseOrder = await prisma.purchaseOrder.findUnique({
    where: { id: purchaseOrderId },
    include: {
      supplier: true,
      items: {
        include: {
          material: true,
          goodsReceiptItems: true,
        },
      },
      goodsReceipts: {
        include: {
          items: {
            include: {
              material: true,
            },
          },
        },
        orderBy: { receivedDate: "desc" },
      },
      agentNotes: {
        orderBy: { createdAt: "desc" },
        take: 30,
      },
      communicationLogs: {
        orderBy: { createdAt: "desc" },
        take: 30,
      },
      emailThreads: {
        include: {
          messages: {
            include: {
              recipients: true,
            },
            orderBy: { sentAt: "asc" },
            take: 30,
          },
        },
        orderBy: { updatedAt: "desc" },
      },
    },
  });

  return purchaseOrder;
}

export async function runAgentPrompt(input: { system: string; user: string }) {
  console.log("[OPENAI] Starting OpenAI call", {
    model,
    systemLength: input.system.length,
    userLength: input.user.length,
    systemPreview: input.system.substring(0, 100),
  });

  const client = getOpenAIClient();

  if (!client) {
    console.error(
      "[OPENAI] ERROR: No OpenAI client - OPENAI_API_KEY not configured",
    );
    return {
      text: "OPENAI_API_KEY is not configured.",
      model,
    };
  }

  try {
    const startTime = Date.now();
    const response = await client.responses.create({
      model,
      input: [
        { role: "system", content: input.system },
        { role: "user", content: input.user },
      ],
    });

    const duration = Date.now() - startTime;
    const outputText = response.output_text;

    console.log("[OPENAI] OpenAI call completed", {
      duration,
      textLength: outputText?.length,
      textPreview: outputText?.substring(0, 200),
    });

    return {
      text: outputText,
      model,
    };
  } catch (error) {
    console.error("[OPENAI] OpenAI API call failed", {
      error: error instanceof Error ? error.message : "Unknown error",
      stack: error instanceof Error ? error.stack : undefined,
    });
    throw error;
  }
}
