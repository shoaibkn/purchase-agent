"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type Supplier = {
  id: string;
  name: string;
  email: string;
  phone?: string | null;
  address?: string | null;
  isActive: boolean;
};

export default function SuppliersPage() {
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<Partial<Supplier>>({});

  async function loadSuppliers() {
    const res = await fetch("/api/suppliers", { cache: "no-store" });
    const data = await res.json();
    setSuppliers(data);
  }

  useEffect(() => {
    let cancelled = false;

    fetch("/api/suppliers", { cache: "no-store" })
      .then((res) => res.json())
      .then((data) => {
        if (!cancelled) {
          setSuppliers(data);
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  function startEdit(supplier: Supplier) {
    setEditingId(supplier.id);
    setForm(supplier);
  }

  async function handleUpdate() {
    if (!editingId) return;

    await fetch(`/api/suppliers/${editingId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: form.name,
        email: form.email,
        phone: form.phone,
        address: form.address,
        isActive: form.isActive,
      }),
    });

    setEditingId(null);
    setForm({});
    await loadSuppliers();
  }

  async function handleDelete(id: string) {
    await fetch(`/api/suppliers/${id}`, { method: "DELETE" });
    await loadSuppliers();
  }

  return (
    <div className="p-4 space-y-4">
      <div>
        <h1 className="text-2xl font-bold">Suppliers</h1>
        <p className="text-muted-foreground">Manage your suppliers</p>
      </div>

      <div className="border rounded-md overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-muted/50">
            <tr>
              <th className="text-left p-2">Name</th>
              <th className="text-left p-2">Email</th>
              <th className="text-left p-2">Phone</th>
              <th className="text-left p-2">Status</th>
              <th className="text-left p-2">Actions</th>
            </tr>
          </thead>
          <tbody>
            {suppliers.map((supplier) => (
              <tr key={supplier.id} className="border-t">
                <td className="p-2">{supplier.name}</td>
                <td className="p-2">{supplier.email}</td>
                <td className="p-2">{supplier.phone || "-"}</td>
                <td className="p-2">{supplier.isActive ? "Active" : "Inactive"}</td>
                <td className="p-2 flex gap-2">
                  <Button variant="outline" size="sm" onClick={() => startEdit(supplier)}>
                    Edit
                  </Button>
                  <Button
                    variant="destructive"
                    size="sm"
                    onClick={() => handleDelete(supplier.id)}
                  >
                    Delete
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {editingId && (
        <div className="border rounded-md p-4 space-y-3">
          <h2 className="font-semibold">Edit Supplier</h2>
          <div className="grid md:grid-cols-2 gap-2">
            <Input
              placeholder="Name"
              value={form.name ?? ""}
              onChange={(event) => setForm((prev) => ({ ...prev, name: event.target.value }))}
            />
            <Input
              placeholder="Email"
              value={form.email ?? ""}
              onChange={(event) =>
                setForm((prev) => ({ ...prev, email: event.target.value }))
              }
            />
            <Input
              placeholder="Phone"
              value={form.phone ?? ""}
              onChange={(event) =>
                setForm((prev) => ({ ...prev, phone: event.target.value }))
              }
            />
            <Input
              placeholder="Address"
              value={form.address ?? ""}
              onChange={(event) =>
                setForm((prev) => ({ ...prev, address: event.target.value }))
              }
            />
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={Boolean(form.isActive)}
              onChange={(event) =>
                setForm((prev) => ({ ...prev, isActive: event.target.checked }))
              }
            />
            Active
          </label>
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
