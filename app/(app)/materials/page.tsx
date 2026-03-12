"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type Material = {
  id: string;
  sku: string;
  name: string;
  category: string;
  unit: string;
  unitCost: string;
  stockQty: number;
};

export default function MaterialsPage() {
  const [materials, setMaterials] = useState<Material[]>([]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [form, setForm] = useState<Partial<Material>>({});

  async function loadMaterials() {
    const query = search ? `?search=${encodeURIComponent(search)}` : "";
    const res = await fetch(`/api/materials${query}`, { cache: "no-store" });
    const data = await res.json();
    setMaterials(data);
  }

  useEffect(() => {
    let cancelled = false;

    fetch("/api/materials", { cache: "no-store" })
      .then((res) => res.json())
      .then((data) => {
        if (!cancelled) {
          setMaterials(data);
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  async function handleDelete(id: string) {
    await fetch(`/api/materials/${id}`, { method: "DELETE" });
    await loadMaterials();
  }

  function startEdit(item: Material) {
    setEditingId(item.id);
    setForm(item);
  }

  async function handleUpdate() {
    if (!editingId) return;
    await fetch(`/api/materials/${editingId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        sku: form.sku,
        name: form.name,
        category: form.category,
        unit: form.unit,
        unitCost: Number(form.unitCost),
        stockQty: Number(form.stockQty),
      }),
    });

    setEditingId(null);
    setForm({});
    await loadMaterials();
  }

  return (
    <div className="p-4 space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Materials</h1>
          <p className="text-muted-foreground">Manage your materials inventory</p>
        </div>
      </div>

      <div className="flex gap-2">
        <Input
          placeholder="Search by name or SKU"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
        <Button onClick={loadMaterials}>Search</Button>
      </div>

      <div className="border rounded-md overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-muted/50">
            <tr>
              <th className="text-left p-2">SKU</th>
              <th className="text-left p-2">Name</th>
              <th className="text-left p-2">Category</th>
              <th className="text-left p-2">Unit Cost</th>
              <th className="text-left p-2">Stock</th>
              <th className="text-left p-2">Actions</th>
            </tr>
          </thead>
          <tbody>
            {materials.map((item) => (
              <tr key={item.id} className="border-t">
                <td className="p-2">{item.sku}</td>
                <td className="p-2">{item.name}</td>
                <td className="p-2">{item.category}</td>
                <td className="p-2">${Number(item.unitCost).toFixed(2)}</td>
                <td className="p-2">{item.stockQty}</td>
                <td className="p-2 flex gap-2">
                  <Button variant="outline" size="sm" onClick={() => startEdit(item)}>
                    Edit
                  </Button>
                  <Button variant="destructive" size="sm" onClick={() => handleDelete(item.id)}>
                    Delete
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {editingId && (
        <div className="border rounded-md p-4 space-y-2">
          <h2 className="font-semibold">Edit Material</h2>
          <div className="grid md:grid-cols-3 gap-2">
            <Input
              placeholder="SKU"
              value={form.sku ?? ""}
              onChange={(event) => setForm((prev) => ({ ...prev, sku: event.target.value }))}
            />
            <Input
              placeholder="Name"
              value={form.name ?? ""}
              onChange={(event) => setForm((prev) => ({ ...prev, name: event.target.value }))}
            />
            <Input
              placeholder="Category"
              value={form.category ?? ""}
              onChange={(event) =>
                setForm((prev) => ({ ...prev, category: event.target.value }))
              }
            />
            <Input
              placeholder="Unit"
              value={form.unit ?? ""}
              onChange={(event) => setForm((prev) => ({ ...prev, unit: event.target.value }))}
            />
            <Input
              type="number"
              placeholder="Unit Cost"
              value={form.unitCost ?? ""}
              onChange={(event) =>
                setForm((prev) => ({ ...prev, unitCost: event.target.value }))
              }
            />
            <Input
              type="number"
              placeholder="Stock"
              value={form.stockQty ?? ""}
              onChange={(event) =>
                setForm((prev) => ({ ...prev, stockQty: Number(event.target.value) }))
              }
            />
          </div>
          <div className="flex gap-2">
            <Button onClick={handleUpdate}>Save</Button>
            <Button variant="outline" onClick={() => setEditingId(null)}>
              Cancel
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
