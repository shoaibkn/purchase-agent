import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export type PurchaseOrderDetail = {
  id: string;
  poNumber: string;
  status: "DRAFT" | "PENDING" | "APPROVED" | "COMPLETED" | "CANCELLED";
  orderDate: string | Date;
  expectedDate: string | Date | null;
  notes: string | null;
  totalAmount: unknown;
  supplier: {
    name: string;
    email: string;
    phone: string | null;
    address: string | null;
  };
  items: Array<{
    id: string;
    quantity: number;
    unitPrice: unknown;
    lineTotal: unknown;
    receiving?: {
      orderedQty: number;
      receivedQty: number;
      pendingQty: number;
      varianceQty: number;
    };
    material: {
      name: string;
      sku: string;
      unit: string;
    };
  }>;
  goodsReceipts?: Array<{
    id: string;
    grnNumber: string;
    receivedDate: string | Date;
    receivedBy: string;
    referenceNo?: string | null;
    items: Array<{
      id: string;
      acceptedQty: number;
      rejectedQty: number;
      overReceiptQty: number;
      material: {
        name: string;
        unit: string;
      };
    }>;
  }>;
};

function getStatusVariant(status: PurchaseOrderDetail["status"]) {
  if (status === "COMPLETED") return "success" as const;
  if (status === "PENDING" || status === "APPROVED") return "warning" as const;
  if (status === "CANCELLED") return "destructive" as const;
  return "secondary" as const;
}

function formatCurrency(value: unknown) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  }).format(Number(value));
}

function formatDate(value: string | Date | null) {
  if (!value) return "-";
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "2-digit",
    year: "numeric",
  }).format(new Date(value));
}

export function PurchaseOrderPreview({ order }: { order: PurchaseOrderDetail }) {
  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle>{order.poNumber}</CardTitle>
            <p className="text-xs text-muted-foreground">Purchase order document preview</p>
          </div>
          <Badge variant={getStatusVariant(order.status)}>{order.status}</Badge>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-2">
          <div>
            <p className="text-[0.625rem] uppercase text-muted-foreground">Order Date</p>
            <p>{formatDate(order.orderDate)}</p>
          </div>
          <div>
            <p className="text-[0.625rem] uppercase text-muted-foreground">Expected Date</p>
            <p>{formatDate(order.expectedDate)}</p>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Supplier</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-2 sm:grid-cols-2">
          <div>
            <p className="text-[0.625rem] uppercase text-muted-foreground">Name</p>
            <p>{order.supplier.name}</p>
          </div>
          <div>
            <p className="text-[0.625rem] uppercase text-muted-foreground">Email</p>
            <p>{order.supplier.email}</p>
          </div>
          <div>
            <p className="text-[0.625rem] uppercase text-muted-foreground">Phone</p>
            <p>{order.supplier.phone || "-"}</p>
          </div>
          <div>
            <p className="text-[0.625rem] uppercase text-muted-foreground">Address</p>
            <p>{order.supplier.address || "-"}</p>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Line Items</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Material</TableHead>
                <TableHead>SKU</TableHead>
                <TableHead>Ordered</TableHead>
                <TableHead>Received</TableHead>
                <TableHead>Variance</TableHead>
                <TableHead>Unit Price</TableHead>
                <TableHead className="text-right">Line Total</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {order.items.map((item) => (
                <TableRow key={item.id}>
                  <TableCell>{item.material.name}</TableCell>
                  <TableCell>{item.material.sku}</TableCell>
                  <TableCell>
                    {item.receiving?.orderedQty ?? item.quantity} {item.material.unit}
                  </TableCell>
                  <TableCell>{item.receiving?.receivedQty ?? 0}</TableCell>
                  <TableCell>
                    {item.receiving ? (
                      <Badge variant={item.receiving.varianceQty > 0 ? "destructive" : "secondary"}>
                        {item.receiving.varianceQty}
                      </Badge>
                    ) : (
                      <Badge variant="secondary">0</Badge>
                    )}
                  </TableCell>
                  <TableCell>{formatCurrency(item.unitPrice)}</TableCell>
                  <TableCell className="text-right">{formatCurrency(item.lineTotal)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <div className="mt-3 flex justify-end">
            <div className="w-56 space-y-1">
              <div className="flex justify-between text-muted-foreground">
                <span>Total</span>
                <span>{formatCurrency(order.totalAmount)}</span>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {order.goodsReceipts && order.goodsReceipts.length > 0 ? (
        <Card>
          <CardHeader>
            <CardTitle>GRN History</CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>GRN Number</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead>Received By</TableHead>
                  <TableHead>Reference</TableHead>
                  <TableHead>Accepted Qty</TableHead>
                  <TableHead>Rejected Qty</TableHead>
                  <TableHead>Over-Receipt</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {order.goodsReceipts.map((grn) => {
                  const acceptedQty = grn.items.reduce(
                    (sum: number, item: (typeof grn.items)[number]) => sum + item.acceptedQty,
                    0,
                  );
                  const rejectedQty = grn.items.reduce(
                    (sum: number, item: (typeof grn.items)[number]) => sum + item.rejectedQty,
                    0,
                  );
                  const overReceiptQty = grn.items.reduce(
                    (sum: number, item: (typeof grn.items)[number]) => sum + item.overReceiptQty,
                    0,
                  );

                  return (
                    <TableRow key={grn.id}>
                      <TableCell className="font-medium">{grn.grnNumber}</TableCell>
                      <TableCell>{formatDate(grn.receivedDate)}</TableCell>
                      <TableCell>{grn.receivedBy}</TableCell>
                      <TableCell>{grn.referenceNo || "-"}</TableCell>
                      <TableCell>{acceptedQty}</TableCell>
                      <TableCell>{rejectedQty}</TableCell>
                      <TableCell>
                        {overReceiptQty > 0 ? (
                          <Badge variant="destructive">{overReceiptQty}</Badge>
                        ) : (
                          <Badge variant="secondary">0</Badge>
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      ) : null}

      {order.notes && (
        <Card>
          <CardHeader>
            <CardTitle>Notes</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-muted-foreground whitespace-pre-wrap">{order.notes}</p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
