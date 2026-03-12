import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const purchaseOrders = await prisma.purchaseOrder.findMany({
    where: {
      status: {
        not: "CANCELLED",
      },
    },
    include: {
      supplier: true,
      items: {
        include: {
          goodsReceiptItems: true,
        },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  const withSummary = purchaseOrders.map((order: (typeof purchaseOrders)[number]) => {
    const orderedQty = order.items.reduce(
      (sum: number, item: (typeof order.items)[number]) => sum + item.quantity,
      0,
    );
    const receivedQty = order.items.reduce(
      (sum: number, item: (typeof order.items)[number]) =>
        sum +
        item.goodsReceiptItems.reduce(
          (lineSum: number, receiptLine: (typeof item.goodsReceiptItems)[number]) =>
            lineSum + receiptLine.acceptedQty,
          0,
        ),
      0,
    );

    return {
      id: order.id,
      poNumber: order.poNumber,
      supplier: order.supplier,
      status: order.status,
      receivingSummary: {
        orderedQty,
        receivedQty,
        varianceQty: receivedQty - orderedQty,
      },
    };
  });

  return NextResponse.json(withSummary);
}
