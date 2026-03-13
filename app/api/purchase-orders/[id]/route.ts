import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  purchaseOrderItemSchema,
  purchaseOrderSchema,
  purchaseOrderStatusSchema,
} from "@/lib/validators";
import { z } from "zod";

type Tx = {
  purchaseOrderItem: typeof prisma.purchaseOrderItem;
  purchaseOrder: typeof prisma.purchaseOrder;
};

const purchaseOrderUpdateSchema = purchaseOrderSchema
  .omit({ items: true, poNumber: true, supplierId: true })
  .extend({
    poNumber: z.string().trim().min(1).optional(),
    supplierId: z.string().trim().min(1).optional(),
    items: z.array(purchaseOrderItemSchema).min(1).optional(),
  });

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

  const itemsWithReceiving = purchaseOrder.items.map((item: (typeof purchaseOrder.items)[number]) => {
    const receivedQty = item.goodsReceiptItems.reduce(
      (sum: number, grnItem: (typeof item.goodsReceiptItems)[number]) => sum + grnItem.acceptedQty,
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

  const orderedQty = purchaseOrder.items.reduce(
    (sum: number, item: (typeof purchaseOrder.items)[number]) => sum + item.quantity,
    0,
  );
  const receivedQty = itemsWithReceiving.reduce(
    (sum: number, item: (typeof itemsWithReceiving)[number]) => sum + item.receiving.receivedQty,
    0,
  );

  return NextResponse.json({
    ...purchaseOrder,
    items: itemsWithReceiving,
    receivingSummary: {
      orderedQty,
      receivedQty,
      varianceQty: receivedQty - orderedQty,
    },
  });
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    const body = await request.json();
    const parsed = purchaseOrderUpdateSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
    }

    const data = parsed.data;

    const purchaseOrder = await prisma.$transaction(async (tx: Tx) => {
      if (data.items) {
        await tx.purchaseOrderItem.deleteMany({ where: { purchaseOrderId: id } });

        await tx.purchaseOrderItem.createMany({
          data: data.items.map((item) => ({
            purchaseOrderId: id,
            materialId: item.materialId,
            quantity: item.quantity,
            requestedEdd: item.requestedEdd,
            unitPrice: item.unitPrice,
            lineTotal: item.quantity * item.unitPrice,
          })),
        });
      }

      const recomputeItems = data.items
        ? data.items
        : await tx.purchaseOrderItem.findMany({ where: { purchaseOrderId: id } });

      const normalizedItems = recomputeItems.map((item: { quantity: number; unitPrice: unknown }) => ({
        quantity: item.quantity,
        unitPrice: Number(item.unitPrice),
      }));

      const totalAmount = normalizedItems.reduce(
        (sum: number, item: { quantity: number; unitPrice: number }) =>
          sum + item.quantity * item.unitPrice,
        0,
      );

      return tx.purchaseOrder.update({
        where: { id },
        data: {
          poNumber: data.poNumber,
          supplierId: data.supplierId,
          status: data.status,
          orderDate: data.orderDate,
          expectedDate: data.expectedDate,
          notes: data.notes,
          totalAmount,
        },
        include: {
          supplier: true,
          items: {
            include: {
              material: true,
            },
          },
        },
      });
    });

    return NextResponse.json(purchaseOrder);
  } catch {
    return NextResponse.json({ error: "Failed to update purchase order" }, { status: 500 });
  }
}

export async function DELETE(
  _: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    await prisma.purchaseOrder.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: "Failed to delete purchase order" }, { status: 500 });
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    const body = await request.json();
    const statusParsed = purchaseOrderStatusSchema.safeParse(body.status);

    if (!statusParsed.success) {
      return NextResponse.json({ error: statusParsed.error.flatten() }, { status: 400 });
    }

    const purchaseOrder = await prisma.purchaseOrder.update({
      where: { id },
      data: { status: statusParsed.data },
    });

    return NextResponse.json(purchaseOrder);
  } catch {
    return NextResponse.json({ error: "Failed to update purchase order status" }, { status: 500 });
  }
}
