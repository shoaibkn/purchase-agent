import { PurchaseOrderPreview } from "@/components/purchase-order-preview";
import { PrintActions } from "@/components/print-actions";
import { prisma } from "@/lib/prisma";
import { notFound } from "next/navigation";

export default async function PurchaseOrderPrintPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  const order = await prisma.purchaseOrder.findUnique({
    where: { id },
    include: {
      supplier: true,
      items: {
        include: {
          material: true,
        },
      },
    },
  });

  if (!order) {
    notFound();
  }

  return (
    <div className="min-h-screen bg-muted/30 p-4 print:bg-white print:p-0">
      <div className="mx-auto w-full max-w-4xl space-y-4">
        <PrintActions />

        <div className="rounded-lg border bg-background p-4 print:border-0 print:p-0">
          <PurchaseOrderPreview order={order} />
        </div>
      </div>
    </div>
  );
}
