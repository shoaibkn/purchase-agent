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
    console.log("[PROCESS-SUPPLIER-REPLY] Received request");
    const body = await request.json();
    console.log("[PROCESS-SUPPLIER-REPLY] Request body:", body);
    const parsed = processSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
    }

    const payload = parsed.data;

    console.log("[PROCESS-SUPPLIER-REPLY] Looking up purchaseOrderId", {
      purchaseOrderId: payload.purchaseOrderId,
      threadId: payload.threadId,
    });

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
      console.log("[PROCESS-SUPPLIER-REPLY] ERROR: No purchaseOrderId found");
      return NextResponse.json(
        { error: "Provide purchaseOrderId or a threadId linked to purchase order" },
        { status: 400 },
      );
    }

    console.log("[PROCESS-SUPPLIER-REPLY] Found purchaseOrderId:", purchaseOrderId);

    const po = await prisma.purchaseOrder.findUnique({
      where: { id: purchaseOrderId },
      select: { id: true, supplierId: true, poNumber: true },
    });

    if (!po) {
      console.log("[PROCESS-SUPPLIER-REPLY] ERROR: PO not found:", purchaseOrderId);
      return NextResponse.json({ error: "Purchase order not found" }, { status: 404 });
    }

    console.log("[PROCESS-SUPPLIER-REPLY] Found PO:", po.poNumber);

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

    console.log("[PROCESS-SUPPLIER-REPLY] Created run:", run.id, "Calling executeAgentRun...");

    try {
      const executed = await executeAgentRun({
        runId: run.id,
        trigger: "SUPPLIER_REPLY",
        purchaseOrderId: po.id,
        threadId: payload.threadId,
        instruction:
          payload.instruction ||
          "Process latest supplier reply and decide EDD confirmation, negotiation, acknowledgement, or follow-up.",
      });

      if (!executed) {
        console.error("[PROCESS-SUPPLIER-REPLY] executeAgentRun returned null");
        return NextResponse.json({ error: "Agent execution failed" }, { status: 500 });
      }

      console.log("[PROCESS-SUPPLIER-REPLY] Agent run completed:", {
        runId: run.id,
        status: executed.run.status,
        hasEmail: !!executed.emailLink,
      });

      return NextResponse.json(executed.run, { status: 201 });
    } catch (execError) {
      console.error("[PROCESS-SUPPLIER-REPLY] executeAgentRun failed:", execError);
      throw execError;
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to process supplier reply";
    console.error("[PROCESS-SUPPLIER-REPLY] Error:", message);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
