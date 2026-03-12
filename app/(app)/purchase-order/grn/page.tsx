"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";

type PoSummary = {
  id: string;
  poNumber: string;
  supplier: {
    name: string;
  };
  status: string;
  receivingSummary: {
    orderedQty: number;
    receivedQty: number;
    varianceQty: number;
  };
};

type PoLine = {
  id: string;
  materialId: string;
  material: {
    name: string;
    unit: string;
    sku: string;
  };
  receiving: {
    orderedQty: number;
    receivedQty: number;
    pendingQty: number;
    varianceQty: number;
  };
};

type PoDetail = {
  id: string;
  poNumber: string;
  supplier: {
    name: string;
  };
  status: string;
  items: PoLine[];
};

type GrnFormLine = {
  purchaseOrderItemId: string;
  materialId: string;
  materialName: string;
  unit: string;
  orderedQty: number;
  alreadyReceivedQty: number;
  receivedQty: number;
  acceptedQty: number;
  rejectedQty: number;
  remarks: string;
};

export default function GrnPage() {
  const [orders, setOrders] = useState<PoSummary[]>([]);
  const [selectedPoId, setSelectedPoId] = useState("");
  const [selectedPo, setSelectedPo] = useState<PoDetail | null>(null);
  const [lines, setLines] = useState<GrnFormLine[]>([]);
  const [receivedDate, setReceivedDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [receivedBy, setReceivedBy] = useState("Demo Purchaser");
  const [referenceNo, setReferenceNo] = useState("");
  const [notes, setNotes] = useState("");
  const [message, setMessage] = useState("");

  async function loadPurchaseOrder(poId: string) {
    if (!poId) {
      setSelectedPo(null);
      setLines([]);
      return;
    }

    const response = await fetch(`/api/grn/purchase-orders/${poId}`, {
      cache: "no-store",
    });
    const data = await response.json();

    setSelectedPo(data);
    setLines(
      data.items.map((item: PoLine) => ({
        purchaseOrderItemId: item.id,
        materialId: item.materialId,
        materialName: item.material.name,
        unit: item.material.unit,
        orderedQty: item.receiving.orderedQty,
        alreadyReceivedQty: item.receiving.receivedQty,
        receivedQty: 0,
        acceptedQty: 0,
        rejectedQty: 0,
        remarks: "",
      })),
    );
  }

  useEffect(() => {
    fetch("/api/grn/purchase-orders", { cache: "no-store" })
      .then((response) => response.json())
      .then((data) => {
        setOrders(data);

        const params = new URLSearchParams(window.location.search);
        const initialPoId = params.get("poId");
        if (initialPoId && data.some((order: PoSummary) => order.id === initialPoId)) {
          setSelectedPoId(initialPoId);
          loadPurchaseOrder(initialPoId);
        }
      });
  }, []);

  function updateLine(index: number, next: Partial<GrnFormLine>) {
    setLines((prev) => prev.map((line, lineIndex) => (lineIndex === index ? { ...line, ...next } : line)));
  }

  const hasOverReceipt = useMemo(() => {
    return lines.some((line) => line.alreadyReceivedQty + line.acceptedQty > line.orderedQty);
  }, [lines]);

  async function submitGrn() {
    setMessage("");

    const payloadLines = lines.filter((line) => line.receivedQty > 0);

    if (!selectedPoId) {
      setMessage("Select a purchase order.");
      return;
    }

    if (payloadLines.length === 0) {
      setMessage("Enter received quantity for at least one line.");
      return;
    }

    const invalidLine = payloadLines.find(
      (line) => line.acceptedQty + line.rejectedQty !== line.receivedQty,
    );

    if (invalidLine) {
      setMessage("Each line must satisfy: Accepted + Rejected = Received.");
      return;
    }

    const response = await fetch("/api/grn", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        purchaseOrderId: selectedPoId,
        receivedDate: new Date(receivedDate).toISOString(),
        receivedBy,
        referenceNo: referenceNo || null,
        notes: notes || null,
        items: payloadLines.map((line) => ({
          purchaseOrderItemId: line.purchaseOrderItemId,
          materialId: line.materialId,
          receivedQty: line.receivedQty,
          acceptedQty: line.acceptedQty,
          rejectedQty: line.rejectedQty,
          remarks: line.remarks || null,
        })),
      }),
    });

    const data = await response.json();

    if (!response.ok) {
      setMessage(data.error ?? "Failed to create GRN.");
      return;
    }

    setMessage(`GRN ${data.grnNumber} created successfully.`);
    await loadPurchaseOrder(selectedPoId);

    setLines((prev) =>
      prev.map((line) => ({
        ...line,
        receivedQty: 0,
        acceptedQty: 0,
        rejectedQty: 0,
        remarks: "",
      })),
    );
  }

  return (
    <div className="p-4 space-y-4">
      <Card>
        <CardHeader>
          <CardTitle>Goods Receipt Note (GRN)</CardTitle>
          <p className="text-xs text-muted-foreground">Select a PO, receive goods, and track over-receipt variance.</p>
          <div>
            <Button variant="outline" size="sm" asChild>
              <Link href="/purchase-order/grn-list">View GRN Listing</Link>
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="grid md:grid-cols-2 lg:grid-cols-5 gap-3">
            <div className="lg:col-span-2 space-y-1.5">
              <Label>Purchase Order</Label>
              <Select
                value={selectedPoId}
                onValueChange={(value) => {
                  setSelectedPoId(value);
                  loadPurchaseOrder(value);
                }}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select Purchase Order" />
                </SelectTrigger>
                <SelectContent>
                  {orders.map((order) => (
                    <SelectItem key={order.id} value={order.id}>
                      {order.poNumber} - {order.supplier.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="received-date">Received Date</Label>
              <Input
                id="received-date"
                type="date"
                value={receivedDate}
                onChange={(event) => setReceivedDate(event.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="received-by">Received By</Label>
              <Input
                id="received-by"
                value={receivedBy}
                onChange={(event) => setReceivedBy(event.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="reference-no">Reference No</Label>
              <Input
                id="reference-no"
                value={referenceNo}
                onChange={(event) => setReferenceNo(event.target.value)}
                placeholder="Challan/Invoice"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="grn-notes">Notes</Label>
            <Textarea
              id="grn-notes"
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              placeholder="Condition, packaging, discrepancies, etc."
            />
          </div>
        </CardContent>
      </Card>

      {selectedPo ? (
        <Card>
          <CardHeader>
            <CardTitle>
              Receive Goods for {selectedPo.poNumber}
            </CardTitle>
            <div className="flex flex-wrap gap-2">
              <Badge variant="outline">Supplier: {selectedPo.supplier.name}</Badge>
              <Badge variant="secondary">Status: {selectedPo.status}</Badge>
              {hasOverReceipt ? <Badge variant="destructive">Over-Receipt Present</Badge> : null}
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Material</TableHead>
                  <TableHead>Ordered</TableHead>
                  <TableHead>Already Received</TableHead>
                  <TableHead>Current Received</TableHead>
                  <TableHead>Accepted</TableHead>
                  <TableHead>Rejected</TableHead>
                  <TableHead>Post-Receive Variance</TableHead>
                  <TableHead>Remarks</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {lines.map((line, index) => {
                  const projectedReceived = line.alreadyReceivedQty + line.acceptedQty;
                  const projectedVariance = projectedReceived - line.orderedQty;

                  return (
                    <TableRow key={line.purchaseOrderItemId}>
                      <TableCell>
                        <div>
                          <p className="font-medium">{line.materialName}</p>
                          <p className="text-xs text-muted-foreground">{line.unit}</p>
                        </div>
                      </TableCell>
                      <TableCell>{line.orderedQty}</TableCell>
                      <TableCell>{line.alreadyReceivedQty}</TableCell>
                      <TableCell>
                        <Input
                          type="number"
                          min={0}
                          value={line.receivedQty}
                          onChange={(event) =>
                            updateLine(index, { receivedQty: Number(event.target.value) })
                          }
                        />
                      </TableCell>
                      <TableCell>
                        <Input
                          type="number"
                          min={0}
                          value={line.acceptedQty}
                          onChange={(event) =>
                            updateLine(index, { acceptedQty: Number(event.target.value) })
                          }
                        />
                      </TableCell>
                      <TableCell>
                        <Input
                          type="number"
                          min={0}
                          value={line.rejectedQty}
                          onChange={(event) =>
                            updateLine(index, { rejectedQty: Number(event.target.value) })
                          }
                        />
                      </TableCell>
                      <TableCell>
                        {projectedVariance > 0 ? (
                          <Badge variant="destructive">Over by {projectedVariance}</Badge>
                        ) : (
                          <Badge variant="secondary">{projectedVariance}</Badge>
                        )}
                      </TableCell>
                      <TableCell>
                        <Input
                          value={line.remarks}
                          onChange={(event) => updateLine(index, { remarks: event.target.value })}
                          placeholder="Optional"
                        />
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>

            <div className="flex items-center justify-between">
              <p className="text-sm text-muted-foreground">
                Accepted stock will be added to inventory on GRN submit.
              </p>
              <div className="flex items-center gap-2">
                {message ? <p className="text-sm text-muted-foreground">{message}</p> : null}
                <Button onClick={submitGrn}>Create GRN</Button>
              </div>
            </div>
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
