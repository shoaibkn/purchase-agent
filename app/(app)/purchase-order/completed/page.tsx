"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

type PurchaseOrder = {
  id: string;
  poNumber: string;
  status: string;
  totalAmount: string;
  supplier: {
    name: string;
  };
};

export default function CompletedOrdersPage() {
  const [orders, setOrders] = useState<PurchaseOrder[]>([]);

  useEffect(() => {
    let cancelled = false;

    fetch("/api/purchase-orders?status=COMPLETED", { cache: "no-store" })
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

  return (
    <div className="p-4 space-y-4">
      <div>
        <h1 className="text-2xl font-bold">Completed Orders</h1>
        <p className="text-muted-foreground">View completed purchase orders</p>
      </div>

      <div className="grid gap-2">
        {orders.map((order) => (
          <Card key={order.id}>
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center justify-between">
                <span>{order.poNumber}</span>
                <Badge variant="success">{order.status}</Badge>
              </CardTitle>
            </CardHeader>
            <CardContent className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">{order.supplier.name}</p>
                <p className="text-sm text-muted-foreground">Amount: ${Number(order.totalAmount).toFixed(2)}</p>
              </div>
              <Button variant="outline" size="sm" asChild>
                <Link href={`/print/purchase-order/${order.id}`} target="_blank">
                  Print
                </Link>
              </Button>
            </CardContent>
          </Card>
        ))}
        {orders.length === 0 && <p className="text-sm text-muted-foreground">No completed orders.</p>}
      </div>
    </div>
  );
}
