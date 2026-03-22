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
  console.log("[SCHEDULED-CHECKS] Starting scheduled checks...");

  const now = new Date();
  console.log("[SCHEDULED-CHECKS] Current time:", now.toISOString());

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

  console.log("[SCHEDULED-CHECKS] Found POs:", purchaseOrders.length);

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

  console.log("[SCHEDULED-CHECKS] Overdue POs:", overdueCandidates.length);
  console.log("[SCHEDULED-CHECKS] Partial delivery POs:", partialCandidates.length);

  const executedRunIds: string[] = [];

  for (const po of overdueCandidates) {
    console.log("[SCHEDULED-CHECKS] Processing overdue PO:", po.poNumber);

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

    console.log("[SCHEDULED-CHECKS] Created overdue run:", run.id);

    const result = await executeAgentRun({
      runId: run.id,
      trigger: "CHECK_OVERDUE",
      purchaseOrderId: po.id,
      instruction: "Detected overdue lines. Draft supplier follow-up and update line EDD statuses.",
    });

    if (!result) {
      console.error("[SCHEDULED-CHECKS] Overdue run returned null:", run.id);
    } else {
      console.log("[SCHEDULED-CHECKS] Overdue run completed:", {
        runId: run.id,
        status: result.run.status,
        hasEmail: !!result.emailLink,
      });
    }

    executedRunIds.push(run.id);
  }

  for (const po of partialCandidates) {
    console.log("[SCHEDULED-CHECKS] Processing partial delivery PO:", po.poNumber);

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

    console.log("[SCHEDULED-CHECKS] Created partial run:", run.id);

    const result = await executeAgentRun({
      runId: run.id,
      trigger: "CHECK_PARTIAL",
      purchaseOrderId: po.id,
      instruction:
        "Detected partial delivery. Draft supplier follow-up for remaining quantities and update statuses.",
    });

    if (!result) {
      console.error("[SCHEDULED-CHECKS] Partial run returned null:", run.id);
    } else {
      console.log("[SCHEDULED-CHECKS] Partial run completed:", {
        runId: run.id,
        status: result.run.status,
        hasEmail: !!result.emailLink,
      });
    }

    executedRunIds.push(run.id);
  }

  console.log("[SCHEDULED-CHECKS] All checks completed. Total runs:", executedRunIds.length);

  return NextResponse.json({
    overdueCount: overdueCandidates.length,
    partialCount: partialCandidates.length,
    executedRunIds,
  });
}
