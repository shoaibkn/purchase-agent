"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

type GrnRow = {
  id: string;
  grnNumber: string;
  receivedDate: string;
  receivedBy: string;
  referenceNo?: string | null;
  purchaseOrderId: string;
  purchaseOrder: {
    poNumber: string;
    supplier: {
      name: string;
    };
  };
  summary: {
    acceptedQty: number;
    rejectedQty: number;
    overReceiptQty: number;
    itemCount: number;
  };
};

export default function GrnListPage() {
  const [rows, setRows] = useState<GrnRow[]>([]);
  const [search, setSearch] = useState("");
  const [overReceipt, setOverReceipt] = useState<"all" | "only" | "none">("all");

  function buildQuery() {
    const params = new URLSearchParams();
    if (search.trim()) params.set("search", search.trim());
    if (overReceipt !== "all") params.set("overReceipt", overReceipt);
    return params.toString();
  }

  async function load() {
    const query = buildQuery();
    const response = await fetch(`/api/grn${query ? `?${query}` : ""}`, { cache: "no-store" });
    const data = await response.json();
    setRows(data);
  }

  useEffect(() => {
    let cancelled = false;

    fetch("/api/grn", { cache: "no-store" })
      .then((response) => response.json())
      .then((data) => {
        if (!cancelled) {
          setRows(data);
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="p-4 space-y-4">
      <Card>
        <CardHeader>
          <CardTitle>GRN Listing</CardTitle>
          <p className="text-xs text-muted-foreground">
            Review all goods receipts, including over-receipt variance.
          </p>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <Input
              placeholder="Search by GRN, PO, or supplier"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              className="max-w-sm"
            />
            <Select
              value={overReceipt}
              onValueChange={(value) => setOverReceipt(value as "all" | "only" | "none")}
            >
              <SelectTrigger className="w-[220px]">
                <SelectValue placeholder="Over-receipt filter" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All GRNs</SelectItem>
                <SelectItem value="only">Over-receipt only</SelectItem>
                <SelectItem value="none">No over-receipt</SelectItem>
              </SelectContent>
            </Select>
            <Button onClick={load}>Apply</Button>
            <Button variant="outline" asChild>
              <Link href="/purchase-order/grn">New GRN</Link>
            </Button>
          </div>

          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>GRN Number</TableHead>
                <TableHead>Date</TableHead>
                <TableHead>PO Number</TableHead>
                <TableHead>Supplier</TableHead>
                <TableHead>Received By</TableHead>
                <TableHead>Accepted</TableHead>
                <TableHead>Rejected</TableHead>
                <TableHead>Over-Receipt</TableHead>
                <TableHead>Items</TableHead>
                <TableHead>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => (
                <TableRow key={row.id}>
                  <TableCell className="font-medium">{row.grnNumber}</TableCell>
                  <TableCell>{new Date(row.receivedDate).toLocaleDateString()}</TableCell>
                  <TableCell>{row.purchaseOrder.poNumber}</TableCell>
                  <TableCell>{row.purchaseOrder.supplier.name}</TableCell>
                  <TableCell>{row.receivedBy}</TableCell>
                  <TableCell>{row.summary.acceptedQty}</TableCell>
                  <TableCell>{row.summary.rejectedQty}</TableCell>
                  <TableCell>
                    {row.summary.overReceiptQty > 0 ? (
                      <Badge variant="destructive">{row.summary.overReceiptQty}</Badge>
                    ) : (
                      <Badge variant="secondary">0</Badge>
                    )}
                  </TableCell>
                  <TableCell>{row.summary.itemCount}</TableCell>
                  <TableCell>
                    <Button variant="outline" size="sm" asChild>
                      <Link href={`/purchase-order/grn?poId=${row.purchaseOrderId}`}>Open PO Receive</Link>
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
              {rows.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={10} className="text-center text-muted-foreground">
                    No GRNs found.
                  </TableCell>
                </TableRow>
              ) : null}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
