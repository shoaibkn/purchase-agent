import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { runAgentPrompt } from "@/lib/agent";

const chatSchema = z.object({
  sessionId: z.string().optional(),
  message: z.string().min(1),
  actor: z.enum(["PURCHASER", "SUPPLIER"]).default("PURCHASER"),
  supplierEmail: z.email().optional(),
});

function summarizePurchaseOrder(order: {
  poNumber: string;
  status: string;
  supplier: { name: string };
  items: Array<{ quantity: number; material: { name: string } }>;
  goodsReceipts: Array<{ id: string; grnNumber: string }>;
}) {
  return {
    poNumber: order.poNumber,
    status: order.status,
    supplier: order.supplier.name,
    items: order.items.map((item) => ({ material: item.material.name, quantity: item.quantity })),
    grnCount: order.goodsReceipts.length,
    grnNumbers: order.goodsReceipts.map((grn) => grn.grnNumber),
  };
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = chatSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
    }

    const payload = parsed.data;

    if (payload.actor === "SUPPLIER" && !payload.supplierEmail) {
      return NextResponse.json({ error: "supplierEmail is required for supplier queries" }, { status: 400 });
    }

    const session = payload.sessionId
      ? await prisma.agentChatSession.findUnique({ where: { id: payload.sessionId } })
      : await prisma.agentChatSession.create({
          data: {
            title: payload.message.slice(0, 50),
          },
        });

    if (!session) {
      return NextResponse.json({ error: "Session not found" }, { status: 404 });
    }

    let purchaseOrders;

    if (payload.actor === "SUPPLIER") {
      purchaseOrders = await prisma.purchaseOrder.findMany({
        where: {
          supplier: {
            email: payload.supplierEmail,
          },
        },
        include: {
          supplier: true,
          items: {
            include: {
              material: true,
            },
          },
          goodsReceipts: true,
        },
        orderBy: { updatedAt: "desc" },
      });
    } else {
      purchaseOrders = await prisma.purchaseOrder.findMany({
        include: {
          supplier: true,
          items: {
            include: {
              material: true,
            },
          },
          goodsReceipts: true,
        },
        orderBy: { updatedAt: "desc" },
        take: 25,
      });
    }

    const summarizedOrders = purchaseOrders.map(summarizePurchaseOrder);

    const promptTemplate = await prisma.agentPromptTemplate.findFirst({
      where: {
        skill: {
          key: "purchaser-chat",
        },
      },
      include: {
        skill: true,
      },
    });

    await prisma.agentChatMessage.create({
      data: {
        sessionId: session.id,
        role: "user",
        content: payload.message,
        contextJson: {
          actor: payload.actor,
          supplierEmail: payload.supplierEmail ?? null,
        },
      },
    });

    const llm = await runAgentPrompt({
      system:
        promptTemplate?.systemPrompt ||
        (payload.actor === "SUPPLIER"
          ? "You are a procurement support AI. Answer ONLY using supplier-scoped data and never reveal other suppliers' orders."
          : "You are a procurement support AI for purchaser. Provide concise order status grounded in DB context."),
      user: JSON.stringify(
        {
          promptTemplate: promptTemplate
            ? {
                skillKey: promptTemplate.skill.key,
                skillName: promptTemplate.skill.name,
                userPrompt: promptTemplate.userPrompt,
                outputContract: promptTemplate.outputContract,
              }
            : null,
          question: payload.message,
          actor: payload.actor,
          supplierEmail: payload.supplierEmail ?? null,
          purchaseOrders: summarizedOrders,
        },
        null,
        2,
      ),
    });

    const assistantMessage = await prisma.agentChatMessage.create({
      data: {
        sessionId: session.id,
        role: "assistant",
        content: llm.text,
        contextJson: {
          orderCount: summarizedOrders.length,
        },
      },
    });

    await prisma.agentChatSession.update({
      where: { id: session.id },
      data: {
        updatedAt: new Date(),
      },
    });

    return NextResponse.json({
      sessionId: session.id,
      message: assistantMessage,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to process chat";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
