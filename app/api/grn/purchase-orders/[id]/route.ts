import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(_: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  const purchaseOrder = await prisma.purchaseOrder.findUnique({
    where: { id },
    include: {
      supplier: true,
      items: {
        include: {
          material: true,
          goodsReceiptItems: true,
        },
      },
      goodsReceipts: {
        orderBy: { receivedDate: "desc" },
        include: {
          items: {
            include: {
              material: true,
            },
          },
        },
      },
    },
  });

  if (!purchaseOrder) {
    return NextResponse.json({ error: "Purchase order not found" }, { status: 404 });
  }

  const itemsWithBalances = purchaseOrder.items.map((item: (typeof purchaseOrder.items)[number]) => {
    const receivedQty = item.goodsReceiptItems.reduce(
      (sum: number, receiptItem: (typeof item.goodsReceiptItems)[number]) => sum + receiptItem.acceptedQty,
      0,
    );

    return {
      ...item,
      receiving: {
        orderedQty: item.quantity,
        receivedQty,
        pendingQty: item.quantity - receivedQty,
        varianceQty: receivedQty - item.quantity,
      },
    };
  });

  const orderedQty = itemsWithBalances.reduce(
    (sum: number, item: (typeof itemsWithBalances)[number]) => sum + item.receiving.orderedQty,
    0,
  );
  const receivedQty = itemsWithBalances.reduce(
    (sum: number, item: (typeof itemsWithBalances)[number]) => sum + item.receiving.receivedQty,
    0,
  );

  return NextResponse.json({
    ...purchaseOrder,
    items: itemsWithBalances,
    receivingSummary: {
      orderedQty,
      receivedQty,
      varianceQty: receivedQty - orderedQty,
    },
  });
}
