import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { purchaseOrderSchema, purchaseOrderStatusSchema } from "@/lib/validators";

export async function GET(request: NextRequest) {
  const statusParam = request.nextUrl.searchParams.get("status");
  const search = request.nextUrl.searchParams.get("search")?.trim();

  const status = statusParam
    ? purchaseOrderStatusSchema.safeParse(statusParam).data
    : undefined;

  const purchaseOrders = await prisma.purchaseOrder.findMany({
    where: {
      ...(status ? { status } : {}),
      ...(search
        ? {
            OR: [
              { poNumber: { contains: search, mode: "insensitive" } },
              { supplier: { name: { contains: search, mode: "insensitive" } } },
            ],
          }
        : {}),
    },
    include: {
      supplier: true,
      items: {
        include: {
          material: true,
        },
      },
      goodsReceipts: {
        include: {
          items: true,
        },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  const withReceivingSummary = purchaseOrders.map((order: (typeof purchaseOrders)[number]) => {
    const orderedQty = order.items.reduce(
      (sum: number, item: (typeof order.items)[number]) => sum + item.quantity,
      0,
    );
    const receivedQty = order.goodsReceipts.reduce(
      (sum: number, receipt: (typeof order.goodsReceipts)[number]) =>
        sum +
        receipt.items.reduce(
          (receiptSum: number, receiptItem: (typeof receipt.items)[number]) =>
            receiptSum + receiptItem.acceptedQty,
          0,
        ),
      0,
    );

    return {
      ...order,
      receivingSummary: {
        orderedQty,
        receivedQty,
        varianceQty: receivedQty - orderedQty,
      },
    };
  });

  return NextResponse.json(withReceivingSummary);
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = purchaseOrderSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
    }

    const totalAmount = parsed.data.items.reduce(
      (sum, item) => sum + item.quantity * item.unitPrice,
      0,
    );

    const purchaseOrder = await prisma.purchaseOrder.create({
      data: {
        poNumber: parsed.data.poNumber,
        supplierId: parsed.data.supplierId,
        status: parsed.data.status ?? "DRAFT",
        orderDate: parsed.data.orderDate,
        expectedDate: parsed.data.expectedDate,
        notes: parsed.data.notes,
        totalAmount,
        items: {
          create: parsed.data.items.map((item) => ({
            materialId: item.materialId,
            quantity: item.quantity,
            unitPrice: item.unitPrice,
            lineTotal: item.quantity * item.unitPrice,
          })),
        },
      },
      include: {
        supplier: true,
        items: { include: { material: true } },
      },
    });

    return NextResponse.json(purchaseOrder, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Failed to create purchase order" }, { status: 500 });
  }
}
