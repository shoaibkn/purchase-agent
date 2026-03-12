"use client";

import { FormEvent, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

export default function AddMaterialPage() {
  const [form, setForm] = useState({
    sku: "",
    name: "",
    description: "",
    category: "",
    unit: "",
    unitCost: "",
    stockQty: "",
  });
  const [message, setMessage] = useState("");

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");

    const res = await fetch("/api/materials", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...form,
        unitCost: Number(form.unitCost),
        stockQty: Number(form.stockQty),
      }),
    });

    if (!res.ok) {
      setMessage("Failed to create material.");
      return;
    }

    setMessage("Material created successfully.");
    setForm({
      sku: "",
      name: "",
      description: "",
      category: "",
      unit: "",
      unitCost: "",
      stockQty: "",
    });
  }

  return (
    <div className="p-4 space-y-4 max-w-3xl">
      <div>
        <h1 className="text-2xl font-bold">Add Material</h1>
        <p className="text-muted-foreground">Add a new material to inventory</p>
      </div>

      <form onSubmit={handleSubmit} className="grid gap-3 border rounded-md p-4">
        <div className="grid md:grid-cols-2 gap-3">
          <Input
            placeholder="SKU"
            value={form.sku}
            onChange={(event) => setForm((prev) => ({ ...prev, sku: event.target.value }))}
            required
          />
          <Input
            placeholder="Material Name"
            value={form.name}
            onChange={(event) => setForm((prev) => ({ ...prev, name: event.target.value }))}
            required
          />
          <Input
            placeholder="Category"
            value={form.category}
            onChange={(event) =>
              setForm((prev) => ({ ...prev, category: event.target.value }))
            }
            required
          />
          <Input
            placeholder="Unit (pcs, kg, sheet...)"
            value={form.unit}
            onChange={(event) => setForm((prev) => ({ ...prev, unit: event.target.value }))}
            required
          />
          <Input
            type="number"
            step="0.01"
            placeholder="Unit Cost"
            value={form.unitCost}
            onChange={(event) =>
              setForm((prev) => ({ ...prev, unitCost: event.target.value }))
            }
            required
          />
          <Input
            type="number"
            placeholder="Stock Quantity"
            value={form.stockQty}
            onChange={(event) =>
              setForm((prev) => ({ ...prev, stockQty: event.target.value }))
            }
            required
          />
        </div>
        <Textarea
          placeholder="Description"
          value={form.description}
          onChange={(event) =>
            setForm((prev) => ({ ...prev, description: event.target.value }))
          }
        />
        <div className="flex items-center gap-2">
          <Button type="submit">Create Material</Button>
          {message && <p className="text-sm text-muted-foreground">{message}</p>}
        </div>
      </form>
    </div>
  );
}
