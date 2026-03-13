import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { createGrnSchema } from "@/lib/validators";

type Tx = {
  goodsReceipt: typeof prisma.goodsReceipt;
  material: typeof prisma.material;
  purchaseOrderItem: typeof prisma.purchaseOrderItem;
  purchaseOrder: typeof prisma.purchaseOrder;
};

function buildGrnNumber(sequence: number) {
  const year = new Date().getFullYear();
  return `GRN-${year}-${String(sequence).padStart(4, "0")}`;
}

export async function GET(request: NextRequest) {
  const search = request.nextUrl.searchParams.get("search")?.trim();
  const purchaseOrderId = request.nextUrl.searchParams.get("purchaseOrderId")?.trim();
  const overReceipt = request.nextUrl.searchParams.get("overReceipt")?.trim();

  const receipts = await prisma.goodsReceipt.findMany({
    where: {
      ...(purchaseOrderId ? { purchaseOrderId } : {}),
      ...(search
        ? {
            OR: [
              { grnNumber: { contains: search, mode: "insensitive" } },
              { purchaseOrder: { poNumber: { contains: search, mode: "insensitive" } } },
              { purchaseOrder: { supplier: { name: { contains: search, mode: "insensitive" } } } },
            ],
          }
        : {}),
      ...(overReceipt === "only"
        ? { items: { some: { isOverReceipt: true } } }
        : overReceipt === "none"
          ? { items: { none: { isOverReceipt: true } } }
          : {}),
    },
    include: {
      purchaseOrder: {
        include: {
          supplier: true,
        },
      },
      items: {
        include: {
          material: true,
        },
      },
    },
    orderBy: { receivedDate: "desc" },
  });

  const data = receipts.map((receipt: (typeof receipts)[number]) => {
    const acceptedQty = receipt.items.reduce(
      (sum: number, item: (typeof receipt.items)[number]) => sum + item.acceptedQty,
      0,
    );
    const rejectedQty = receipt.items.reduce(
      (sum: number, item: (typeof receipt.items)[number]) => sum + item.rejectedQty,
      0,
    );
    const overReceiptQty = receipt.items.reduce(
      (sum: number, item: (typeof receipt.items)[number]) => sum + item.overReceiptQty,
      0,
    );

    return {
      id: receipt.id,
      grnNumber: receipt.grnNumber,
      receivedDate: receipt.receivedDate,
      receivedBy: receipt.receivedBy,
      referenceNo: receipt.referenceNo,
      notes: receipt.notes,
      purchaseOrderId: receipt.purchaseOrderId,
      purchaseOrder: {
        poNumber: receipt.purchaseOrder.poNumber,
        supplier: receipt.purchaseOrder.supplier,
      },
      summary: {
        acceptedQty,
        rejectedQty,
        overReceiptQty,
        itemCount: receipt.items.length,
      },
    };
  });

  return NextResponse.json(data);
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = createGrnSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
    }

    const payload = parsed.data;

    const purchaseOrder = await prisma.purchaseOrder.findUnique({
      where: { id: payload.purchaseOrderId },
      include: {
        items: {
          include: {
            goodsReceiptItems: true,
          },
        },
      },
    });

    if (!purchaseOrder) {
      return NextResponse.json({ error: "Purchase order not found" }, { status: 404 });
    }

    if (purchaseOrder.status === "CANCELLED") {
      return NextResponse.json({ error: "Cannot receive goods for cancelled PO" }, { status: 400 });
    }

    for (const item of payload.items) {
      if (item.acceptedQty + item.rejectedQty !== item.receivedQty) {
        return NextResponse.json(
          { error: "acceptedQty + rejectedQty must equal receivedQty for every line item" },
          { status: 400 },
        );
      }
    }

    const now = new Date();
    const grnCount = await prisma.goodsReceipt.count();
    const grnNumber = buildGrnNumber(grnCount + 1);

    const preparedItems = payload.items.map((line) => {
      const poItem = purchaseOrder.items.find(
        (item: (typeof purchaseOrder.items)[number]) => item.id === line.purchaseOrderItemId,
      );

      if (!poItem) {
        throw new Error(`PO item not found: ${line.purchaseOrderItemId}`);
      }

      if (poItem.materialId !== line.materialId) {
        throw new Error(`Material mismatch for PO item: ${line.purchaseOrderItemId}`);
      }

      const historicalAcceptedQty = poItem.goodsReceiptItems.reduce(
        (sum: number, existing: (typeof poItem.goodsReceiptItems)[number]) => sum + existing.acceptedQty,
        0,
      );

      const newAcceptedQty = historicalAcceptedQty + line.acceptedQty;
      const overReceiptQty = Math.max(0, newAcceptedQty - poItem.quantity);

      return {
        ...line,
        orderedQty: poItem.quantity,
        overReceiptQty,
        isOverReceipt: overReceiptQty > 0,
      };
    });

    const created = await prisma.$transaction(
      async (tx: Tx) => {
        const grn = await tx.goodsReceipt.create({
          data: {
            grnNumber,
            purchaseOrderId: payload.purchaseOrderId,
            receivedDate: payload.receivedDate,
            receivedBy: payload.receivedBy,
            referenceNo: payload.referenceNo,
            notes: payload.notes,
            items: {
              create: preparedItems.map((line) => ({
                purchaseOrderItemId: line.purchaseOrderItemId,
                materialId: line.materialId,
                receivedQty: line.receivedQty,
                acceptedQty: line.acceptedQty,
                rejectedQty: line.rejectedQty,
                overReceiptQty: line.overReceiptQty,
                isOverReceipt: line.isOverReceipt,
                remarks: line.remarks,
              })),
            },
          },
          include: {
            items: {
              include: {
                material: true,
              },
            },
          },
        });

        const itemsToUpdate = preparedItems.filter((line) => line.acceptedQty > 0);
        if (itemsToUpdate.length > 0) {
          await Promise.all(
            itemsToUpdate.map((line) =>
              tx.material.update({
                where: { id: line.materialId },
                data: {
                  stockQty: {
                    increment: line.acceptedQty,
                  },
                },
              })
            )
          );
        }

        const refreshedPoItems = await tx.purchaseOrderItem.findMany({
          where: {
            purchaseOrderId: payload.purchaseOrderId,
          },
          include: {
            goodsReceiptItems: true,
          },
        });

        const isFullyReceived = refreshedPoItems.every((item: { goodsReceiptItems: { acceptedQty: number }[]; quantity: number }) => {
          const totalAccepted = item.goodsReceiptItems.reduce(
            (sum: number, receiptItem: { acceptedQty: number }) => sum + receiptItem.acceptedQty,
            0
          );
          return totalAccepted >= item.quantity;
        });

        await tx.purchaseOrder.update({
          where: { id: payload.purchaseOrderId },
          data: {
            status: isFullyReceived ? "COMPLETED" : purchaseOrder.status,
            updatedAt: now,
          },
        });

        return grn;
      },
      { timeout: 30000 }
    );

    return NextResponse.json(created, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to create GRN";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
