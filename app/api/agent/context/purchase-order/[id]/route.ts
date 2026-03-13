import { NextRequest, NextResponse } from "next/server";
import { getPurchaseOrderContext } from "@/lib/agent";

export async function GET(_: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const context = await getPurchaseOrderContext(id);

  if (!context) {
    return NextResponse.json({ error: "Purchase order not found" }, { status: 404 });
  }

  const orderedQty = context.items.reduce(
    (sum: number, item: (typeof context.items)[number]) => sum + item.quantity,
    0,
  );
  const receivedQty = context.items.reduce((sum: number, item: (typeof context.items)[number]) => {
    const accepted = item.goodsReceiptItems.reduce(
      (lineSum: number, grnItem: (typeof item.goodsReceiptItems)[number]) => lineSum + grnItem.acceptedQty,
      0,
    );
    return sum + accepted;
  }, 0);

  return NextResponse.json({
    ...context,
    receivingSummary: {
      orderedQty,
      receivedQty,
      varianceQty: receivedQty - orderedQty,
    },
  });
}
