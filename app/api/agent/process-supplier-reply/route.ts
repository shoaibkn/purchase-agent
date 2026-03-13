import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { executeAgentRun } from "@/lib/agent-orchestrator";
import { prisma } from "@/lib/prisma";

const processSchema = z.object({
  purchaseOrderId: z.string().optional(),
  threadId: z.string().optional(),
  instruction: z.string().optional(),
});

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = processSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
    }

    const payload = parsed.data;

    const purchaseOrderId = payload.purchaseOrderId
      ? payload.purchaseOrderId
      : payload.threadId
        ? (
            await prisma.emailThread.findUnique({
              where: { id: payload.threadId },
              select: { purchaseOrderId: true },
            })
          )?.purchaseOrderId
        : undefined;

    if (!purchaseOrderId) {
      return NextResponse.json(
        { error: "Provide purchaseOrderId or a threadId linked to purchase order" },
        { status: 400 },
      );
    }

    const po = await prisma.purchaseOrder.findUnique({
      where: { id: purchaseOrderId },
      select: { id: true, supplierId: true },
    });

    if (!po) {
      return NextResponse.json({ error: "Purchase order not found" }, { status: 404 });
    }

    const run = await prisma.agentRun.create({
      data: {
        trigger: "SUPPLIER_REPLY",
        status: "RUNNING",
        purchaseOrderId: po.id,
        supplierId: po.supplierId,
        input: {
          mode: "supplier-reply",
          threadId: payload.threadId ?? null,
          instruction: payload.instruction ?? null,
        },
      },
    });

    const executed = await executeAgentRun({
      runId: run.id,
      trigger: "SUPPLIER_REPLY",
      purchaseOrderId: po.id,
      instruction:
        payload.instruction ||
        "Process latest supplier reply and decide EDD confirmation, negotiation, acknowledgement, or follow-up.",
    });

    return NextResponse.json(executed.run, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to process supplier reply";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
