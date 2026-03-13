import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { executeAgentRun } from "@/lib/agent-orchestrator";
import { prisma } from "@/lib/prisma";

const createRunSchema = z.object({
  trigger: z.enum(["MANUAL", "PO_CREATED", "SUPPLIER_REPLY", "CHECK_OVERDUE", "CHECK_PARTIAL"]),
  purchaseOrderId: z.string().optional(),
  instruction: z.string().optional(),
});

export async function GET() {
  const runs = await prisma.agentRun.findMany({
    orderBy: { createdAt: "desc" },
    take: 50,
    include: {
      purchaseOrder: {
        select: {
          id: true,
          poNumber: true,
        },
      },
      supplier: {
        select: {
          id: true,
          name: true,
        },
      },
    },
  });

  return NextResponse.json(runs);
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = createRunSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
    }

    const payload = parsed.data;
    let supplierId: string | undefined;

    if (payload.purchaseOrderId) {
      const po = await prisma.purchaseOrder.findUnique({
        where: { id: payload.purchaseOrderId },
        select: { supplierId: true },
      });

      if (!po) {
        return NextResponse.json({ error: "Purchase order not found" }, { status: 404 });
      }

      supplierId = po.supplierId;
    }

    const run = await prisma.agentRun.create({
      data: {
        trigger: payload.trigger,
        status: "RUNNING",
        purchaseOrderId: payload.purchaseOrderId,
        supplierId,
        input: {
          instruction: payload.instruction ?? null,
          purchaseOrderId: payload.purchaseOrderId ?? null,
        },
      },
    });

    const executed = await executeAgentRun({
      runId: run.id,
      trigger: payload.trigger,
      purchaseOrderId: payload.purchaseOrderId,
      instruction: payload.instruction,
    });

    if (!executed) {
      return NextResponse.json({ error: "Agent execution failed" }, { status: 500 });
    }

    return NextResponse.json(executed.run, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to run agent";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
