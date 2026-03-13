import OpenAI from "openai";
import { prisma } from "@/lib/prisma";

const model = process.env.OPENAI_MODEL ?? "gpt-4.1-mini";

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

export async function runAgentPrompt(input: {
  system: string;
  user: string;
}) {
  const client = getOpenAIClient();

  if (!client) {
    return {
      text: "OPENAI_API_KEY is not configured.",
      model,
    };
  }

  const response = await client.responses.create({
    model,
    input: [
      { role: "system", content: input.system },
      { role: "user", content: input.user },
    ],
  });

  return {
    text: response.output_text,
    model,
  };
}
