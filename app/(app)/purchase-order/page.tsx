"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { PurchaseOrderPreview, type PurchaseOrderDetail } from "@/components/purchase-order-preview";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

type PurchaseOrder = PurchaseOrderDetail;

type PurchaseOrderListItem = PurchaseOrder & {
  receivingSummary?: {
    orderedQty: number;
    receivedQty: number;
    varianceQty: number;
  };
};

const statuses: PurchaseOrder["status"][] = [
  "DRAFT",
  "PENDING",
  "APPROVED",
  "COMPLETED",
  "CANCELLED",
];

export default function PurchaseOrderPage() {
  const [orders, setOrders] = useState<PurchaseOrderListItem[]>([]);
  const [selectedOrder, setSelectedOrder] = useState<PurchaseOrder | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);

  function formatCurrency(value: unknown) {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
    }).format(Number(value));
  }

  function statusVariant(status: PurchaseOrder["status"]) {
    if (status === "COMPLETED") return "success" as const;
    if (status === "PENDING" || status === "APPROVED") return "warning" as const;
    if (status === "CANCELLED") return "destructive" as const;
    return "secondary" as const;
  }

  async function loadOrders() {
    const res = await fetch("/api/purchase-orders", { cache: "no-store" });
    const data = await res.json();
    setOrders(data);
  }

  useEffect(() => {
    let cancelled = false;

    fetch("/api/purchase-orders", { cache: "no-store" })
      .then((res) => res.json())
      .then((data) => {
        if (!cancelled) {
          setOrders(data);
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  async function updateStatus(id: string, status: PurchaseOrder["status"]) {
    await fetch(`/api/purchase-orders/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    await loadOrders();
  }

  async function deleteOrder(id: string) {
    await fetch(`/api/purchase-orders/${id}`, { method: "DELETE" });
    await loadOrders();
  }

  async function openPreview(order: PurchaseOrderListItem) {
    const response = await fetch(`/api/purchase-orders/${order.id}`, { cache: "no-store" });
    const detail = await response.json();
    setSelectedOrder(detail);
    setPreviewOpen(true);
  }

  return (
    <div className="p-4 space-y-4">
      <Card>
        <CardHeader>
          <CardTitle>Purchase Orders</CardTitle>
          <p className="text-xs text-muted-foreground">Manage orders, preview documents, and print a single PO.</p>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>PO Number</TableHead>
                <TableHead>Supplier</TableHead>
                <TableHead>Amount</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Ordered</TableHead>
                <TableHead>Received</TableHead>
                <TableHead>Variance</TableHead>
                <TableHead className="w-[300px]">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {orders.map((order) => (
                <TableRow key={order.id}>
                  <TableCell className="font-medium">{order.poNumber}</TableCell>
                  <TableCell>{order.supplier?.name ?? "-"}</TableCell>
                  <TableCell>{formatCurrency(order.totalAmount)}</TableCell>
                  <TableCell>
                    <Badge variant={statusVariant(order.status)}>{order.status}</Badge>
                  </TableCell>
                  <TableCell>{order.receivingSummary?.orderedQty ?? "-"}</TableCell>
                  <TableCell>{order.receivingSummary?.receivedQty ?? "-"}</TableCell>
                  <TableCell>
                    <Badge
                      variant={
                        (order.receivingSummary?.varianceQty ?? 0) > 0 ? "destructive" : "secondary"
                      }
                    >
                      {order.receivingSummary?.varianceQty ?? 0}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-wrap items-center gap-2">
                      <Select
                        value={order.status}
                        onValueChange={(value) =>
                          updateStatus(order.id, value as PurchaseOrder["status"])
                        }
                      >
                        <SelectTrigger className="w-[130px]">
                          <SelectValue placeholder="Status" />
                        </SelectTrigger>
                        <SelectContent>
                          {statuses.map((status) => (
                            <SelectItem key={status} value={status}>
                              {status}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>

                      <Button variant="outline" size="sm" onClick={() => openPreview(order)}>
                        Preview
                      </Button>

                      <Button variant="outline" size="sm" asChild>
                        <Link href={`/purchase-order/grn?poId=${order.id}`}>Receive Goods</Link>
                      </Button>

                      <Button variant="outline" size="sm" asChild>
                        <Link href={`/print/purchase-order/${order.id}`} target="_blank">
                          Print
                        </Link>
                      </Button>

                      <Button variant="destructive" size="sm" onClick={() => deleteOrder(order.id)}>
                        Delete
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Sheet open={previewOpen} onOpenChange={setPreviewOpen}>
        <SheetContent className="w-full sm:max-w-3xl overflow-y-auto" side="right">
          <SheetHeader>
            <SheetTitle>Purchase Order Preview</SheetTitle>
            <SheetDescription>Review the single purchase order before printing.</SheetDescription>
          </SheetHeader>
          {selectedOrder ? (
            <div className="px-6 pb-6">
              <PurchaseOrderPreview order={selectedOrder} />
            </div>
          ) : null}
        </SheetContent>
      </Sheet>
    </div>
  );
}
