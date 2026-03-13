import { NextResponse } from "next/server";
import { executeAgentRun } from "@/lib/agent-orchestrator";
import { prisma } from "@/lib/prisma";

function getLineAcceptedQty(line: { goodsReceiptItems: Array<{ acceptedQty: number }> }) {
  return line.goodsReceiptItems.reduce(
    (sum: number, item: (typeof line.goodsReceiptItems)[number]) => sum + item.acceptedQty,
    0,
  );
}

export async function POST() {
  const now = new Date();

  const purchaseOrders = await prisma.purchaseOrder.findMany({
    where: {
      status: {
        not: "CANCELLED",
      },
    },
    include: {
      items: {
        include: {
          goodsReceiptItems: true,
        },
      },
    },
  });

  const overdueCandidates = purchaseOrders.filter((po: (typeof purchaseOrders)[number]) => {
    return po.items.some((line: (typeof po.items)[number]) => {
      const accepted = getLineAcceptedQty(line);
      const effectiveEdd = line.negotiatedEdd ?? line.requestedEdd;
      return effectiveEdd < now && accepted < line.quantity;
    });
  });

  const partialCandidates = purchaseOrders.filter((po: (typeof purchaseOrders)[number]) => {
    return po.items.some((line: (typeof po.items)[number]) => {
      const accepted = getLineAcceptedQty(line);
      return line.goodsReceiptItems.length > 0 && accepted > 0 && accepted < line.quantity;
    });
  });

  const executedRunIds: string[] = [];

  for (const po of overdueCandidates) {
    const run = await prisma.agentRun.create({
      data: {
        trigger: "CHECK_OVERDUE",
        status: "RUNNING",
        purchaseOrderId: po.id,
        supplierId: po.supplierId,
        input: {
          mode: "scheduled",
          reason: "overdue-detected",
        },
      },
    });

    await executeAgentRun({
      runId: run.id,
      trigger: "CHECK_OVERDUE",
      purchaseOrderId: po.id,
      instruction: "Detected overdue lines. Draft supplier follow-up and update line EDD statuses.",
    });

    executedRunIds.push(run.id);
  }

  for (const po of partialCandidates) {
    const run = await prisma.agentRun.create({
      data: {
        trigger: "CHECK_PARTIAL",
        status: "RUNNING",
        purchaseOrderId: po.id,
        supplierId: po.supplierId,
        input: {
          mode: "scheduled",
          reason: "partial-delivery-detected",
        },
      },
    });

    await executeAgentRun({
      runId: run.id,
      trigger: "CHECK_PARTIAL",
      purchaseOrderId: po.id,
      instruction:
        "Detected partial delivery. Draft supplier follow-up for remaining quantities and update statuses.",
    });

    executedRunIds.push(run.id);
  }

  return NextResponse.json({
    overdueCount: overdueCandidates.length,
    partialCount: partialCandidates.length,
    executedRunIds,
  });
}
