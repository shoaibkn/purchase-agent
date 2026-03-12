"use client";

import { FormEvent, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

export default function AddSupplierPage() {
  const [form, setForm] = useState({
    name: "",
    email: "",
    phone: "",
    address: "",
    isActive: true,
  });
  const [message, setMessage] = useState("");

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");

    const res = await fetch("/api/suppliers", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });

    if (!res.ok) {
      setMessage("Failed to create supplier.");
      return;
    }

    setMessage("Supplier created successfully.");
    setForm({
      name: "",
      email: "",
      phone: "",
      address: "",
      isActive: true,
    });
  }

  return (
    <div className="p-4 space-y-4 max-w-3xl">
      <div>
        <h1 className="text-2xl font-bold">Add Supplier</h1>
        <p className="text-muted-foreground">Add a new supplier</p>
      </div>

      <form onSubmit={handleSubmit} className="grid gap-3 border rounded-md p-4">
        <div className="grid md:grid-cols-2 gap-3">
          <Input
            placeholder="Supplier Name"
            value={form.name}
            onChange={(event) => setForm((prev) => ({ ...prev, name: event.target.value }))}
            required
          />
          <Input
            type="email"
            placeholder="Email"
            value={form.email}
            onChange={(event) => setForm((prev) => ({ ...prev, email: event.target.value }))}
            required
          />
          <Input
            placeholder="Phone"
            value={form.phone}
            onChange={(event) => setForm((prev) => ({ ...prev, phone: event.target.value }))}
          />
        </div>
        <Textarea
          placeholder="Address"
          value={form.address}
          onChange={(event) => setForm((prev) => ({ ...prev, address: event.target.value }))}
        />
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={form.isActive}
            onChange={(event) =>
              setForm((prev) => ({ ...prev, isActive: event.target.checked }))
            }
          />
          Active Supplier
        </label>
        <div className="flex items-center gap-2">
          <Button type="submit">Create Supplier</Button>
          {message && <p className="text-sm text-muted-foreground">{message}</p>}
        </div>
      </form>
    </div>
  );
}
