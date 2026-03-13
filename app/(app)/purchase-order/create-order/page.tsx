"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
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
import { Textarea } from "@/components/ui/textarea";

type Supplier = {
  id: string;
  name: string;
};

type Material = {
  id: string;
  name: string;
  unitCost: string;
};

type Item = {
  materialId: string;
  quantity: number;
  unitPrice: number;
  requestedEdd: string;
};

export default function CreateOrderPage() {
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [materials, setMaterials] = useState<Material[]>([]);
  const [message, setMessage] = useState("");

  const [poNumber, setPoNumber] = useState("");
  const [supplierId, setSupplierId] = useState("");
  const [expectedDate, setExpectedDate] = useState("");
  const [notes, setNotes] = useState("");
  const [items, setItems] = useState<Item[]>([
    { materialId: "", quantity: 1, unitPrice: 0, requestedEdd: "" },
  ]);

  useEffect(() => {
    async function load() {
      const [suppliersRes, materialsRes] = await Promise.all([
        fetch("/api/suppliers", { cache: "no-store" }),
        fetch("/api/materials", { cache: "no-store" }),
      ]);

      setSuppliers(await suppliersRes.json());
      setMaterials(await materialsRes.json());
    }

    load();
  }, []);

  const total = useMemo(
    () => items.reduce((sum, item) => sum + item.quantity * item.unitPrice, 0),
    [items],
  );

  function addLineItem() {
    setItems((prev) => [...prev, { materialId: "", quantity: 1, unitPrice: 0, requestedEdd: "" }]);
  }

  function removeLineItem(index: number) {
    setItems((prev) => prev.filter((_, itemIndex) => itemIndex !== index));
  }

  function updateItem(index: number, next: Partial<Item>) {
    setItems((prev) =>
      prev.map((item, itemIndex) => (itemIndex === index ? { ...item, ...next } : item)),
    );
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");

    if (!supplierId) {
      setMessage("Please select a supplier.");
      return;
    }

    const payload = {
      poNumber,
      supplierId,
      expectedDate: expectedDate ? new Date(expectedDate).toISOString() : null,
      notes,
      status: "PENDING",
      items: items
        .filter((item) => item.materialId && item.requestedEdd)
        .map((item) => ({
          ...item,
          requestedEdd: new Date(item.requestedEdd).toISOString(),
        })),
    };

    if (payload.items.length === 0) {
      setMessage("Please add at least one line item.");
      return;
    }

    const res = await fetch("/api/purchase-orders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      setMessage("Failed to create purchase order.");
      return;
    }

    setMessage("Purchase order created successfully.");
    setPoNumber("");
    setSupplierId("");
    setExpectedDate("");
    setNotes("");
    setItems([{ materialId: "", quantity: 1, unitPrice: 0, requestedEdd: "" }]);
  }

  return (
    <div className="p-4 space-y-4 max-w-5xl">
      <div>
        <h1 className="text-2xl font-bold">Create Order</h1>
        <p className="text-muted-foreground">Create a new purchase order with multiple items</p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <Card>
          <CardHeader>
            <CardTitle>Order Details</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-3">
            <div className="grid md:grid-cols-3 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="po-number">PO Number</Label>
                <Input
                  id="po-number"
                  placeholder="PO-2026-0007"
                  value={poNumber}
                  onChange={(event) => setPoNumber(event.target.value)}
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label>Supplier</Label>
                <Select value={supplierId} onValueChange={setSupplierId}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select Supplier" />
                  </SelectTrigger>
                  <SelectContent>
                    {suppliers.map((supplier) => (
                      <SelectItem key={supplier.id} value={supplier.id}>
                        {supplier.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="expected-date">Expected Date</Label>
                <Input
                  id="expected-date"
                  type="date"
                  value={expectedDate}
                  onChange={(event) => setExpectedDate(event.target.value)}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="notes">Notes</Label>
              <Textarea
                id="notes"
                placeholder="Add order notes"
                value={notes}
                onChange={(event) => setNotes(event.target.value)}
              />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Line Items</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex items-center justify-end">
              <Button type="button" variant="outline" onClick={addLineItem}>
                Add Item
              </Button>
            </div>

            {items.map((item, index) => (
              <div key={index} className="grid md:grid-cols-5 gap-2 border rounded-md p-2">
                <Select
                  value={item.materialId}
                  onValueChange={(value) => {
                    const material = materials.find((mat) => mat.id === value);
                    updateItem(index, {
                      materialId: value,
                      unitPrice: material ? Number(material.unitCost) : 0,
                    });
                  }}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select Material" />
                  </SelectTrigger>
                  <SelectContent>
                    {materials.map((material) => (
                      <SelectItem key={material.id} value={material.id}>
                        {material.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                <Input
                  type="number"
                  min={1}
                  value={item.quantity}
                  onChange={(event) => updateItem(index, { quantity: Number(event.target.value) })}
                  required
                />

                <Input
                  type="number"
                  step="0.01"
                  min={0.01}
                  value={item.unitPrice}
                  onChange={(event) => updateItem(index, { unitPrice: Number(event.target.value) })}
                  required
                />

                <Input
                  type="date"
                  value={item.requestedEdd}
                  onChange={(event) => updateItem(index, { requestedEdd: event.target.value })}
                  required
                />

                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm text-muted-foreground">
                    ${(item.quantity * item.unitPrice).toFixed(2)}
                  </span>
                  <Button
                    type="button"
                    variant="destructive"
                    size="sm"
                    onClick={() => removeLineItem(index)}
                    disabled={items.length === 1}
                  >
                    Remove
                  </Button>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>

        <div className="flex items-center justify-between border rounded-md p-3">
          <p className="font-semibold">Total: ${total.toFixed(2)}</p>
          <div className="flex items-center gap-2">
            <Button type="submit">Create Purchase Order</Button>
            {message && <p className="text-sm text-muted-foreground">{message}</p>}
          </div>
        </div>
      </form>
    </div>
  );
}
