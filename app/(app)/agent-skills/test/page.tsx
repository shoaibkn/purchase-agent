"use client";

import { useEffect, useState } from "react";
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
import { Textarea } from "@/components/ui/textarea";

type PurchaseOrderOption = {
  id: string;
  poNumber: string;
};

type AgentRunResponse = {
  id: string;
  status: string;
  error?: string | null;
  output?: {
    model?: string;
    parsed?: unknown;
    rawText?: string;
    repairedRawText?: string | null;
  } | null;
};

export default function TestSkillsPage() {
  const [orders, setOrders] = useState<PurchaseOrderOption[]>([]);
  const [purchaseOrderId, setPurchaseOrderId] = useState("none");
  const [trigger, setTrigger] = useState("MANUAL");
  const [instruction, setInstruction] = useState("Draft supplier communication for this PO.");
  const [result, setResult] = useState<string>("");
  const [runDebug, setRunDebug] = useState<AgentRunResponse | null>(null);
  const [message, setMessage] = useState("");

  useEffect(() => {
    fetch("/api/purchase-orders", { cache: "no-store" })
      .then((res) => res.json())
      .then((data) => {
        setOrders(data.map((item: { id: string; poNumber: string }) => ({ id: item.id, poNumber: item.poNumber })));
      });
  }, []);

  async function runTest() {
    setMessage("");
    setResult("");
    setRunDebug(null);

    const response = await fetch("/api/agent/runs", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        trigger,
        purchaseOrderId: purchaseOrderId && purchaseOrderId !== "none" ? purchaseOrderId : undefined,
        instruction,
      }),
    });

    const data = (await response.json()) as AgentRunResponse | { error?: string };

    if (!response.ok) {
      setMessage((data as { error?: string }).error ?? "Failed to run test.");
      return;
    }

    const runData = data as AgentRunResponse;
    setRunDebug(runData);

    if (runData.status === "FAILED") {
      setMessage(runData.error || "Agent run failed.");
    } else {
      setMessage("Agent run completed.");
    }

    const parsedOutput = runData.output?.parsed
      ? JSON.stringify(runData.output.parsed, null, 2)
      : "No parsed output";
    setResult(parsedOutput);
  }

  return (
    <div className="p-4 space-y-4">
      <Card>
        <CardHeader>
          <CardTitle>Test Agent Skills</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 max-w-3xl">
          <div className="grid gap-3 md:grid-cols-2">
            <Select value={trigger} onValueChange={setTrigger}>
              <SelectTrigger>
                <SelectValue placeholder="Trigger" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="MANUAL">MANUAL</SelectItem>
                <SelectItem value="PO_CREATED">PO_CREATED</SelectItem>
                <SelectItem value="SUPPLIER_REPLY">SUPPLIER_REPLY</SelectItem>
                <SelectItem value="CHECK_OVERDUE">CHECK_OVERDUE</SelectItem>
                <SelectItem value="CHECK_PARTIAL">CHECK_PARTIAL</SelectItem>
              </SelectContent>
            </Select>

            <Select value={purchaseOrderId} onValueChange={setPurchaseOrderId}>
              <SelectTrigger>
                <SelectValue placeholder="Select Purchase Order (optional)" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">No specific PO</SelectItem>
                {orders.map((order) => (
                  <SelectItem key={order.id} value={order.id}>
                    {order.poNumber}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <Input value={instruction} onChange={(event) => setInstruction(event.target.value)} />

          <Button onClick={runTest}>Run Test</Button>
          {message ? <p className="text-sm text-muted-foreground">{message}</p> : null}

          <div className="space-y-2">
            <p className="text-sm font-medium">Parsed Output</p>
            <Textarea value={result} readOnly className="min-h-[220px] font-mono text-xs" />
          </div>

          {runDebug ? (
            <div className="space-y-3 rounded-md border p-3">
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium">Debug</p>
                <p className="text-xs text-muted-foreground">
                  Run ID: <span className="font-mono">{runDebug.id}</span>
                </p>
              </div>

              <div className="grid gap-2 md:grid-cols-3 text-xs">
                <div className="rounded-md border p-2">
                  <p className="text-muted-foreground">Status</p>
                  <p className="font-medium">{runDebug.status}</p>
                </div>
                <div className="rounded-md border p-2">
                  <p className="text-muted-foreground">Model</p>
                  <p className="font-medium">{runDebug.output?.model || "-"}</p>
                </div>
                <div className="rounded-md border p-2">
                  <p className="text-muted-foreground">Repair Fallback</p>
                  <p className="font-medium">
                    {runDebug.output?.repairedRawText ? "Used" : "Not used"}
                  </p>
                </div>
              </div>

              <div className="space-y-2">
                <p className="text-sm font-medium">Raw LLM Output</p>
                <Textarea
                  value={runDebug.output?.rawText || "No raw output"}
                  readOnly
                  className="min-h-[160px] font-mono text-xs"
                />
              </div>

              {runDebug.output?.repairedRawText ? (
                <div className="space-y-2">
                  <p className="text-sm font-medium">Repaired LLM Output</p>
                  <Textarea
                    value={runDebug.output.repairedRawText}
                    readOnly
                    className="min-h-[160px] font-mono text-xs"
                  />
                </div>
              ) : null}
            </div>
          ) : null}
        </CardContent>
      </Card>
    </div>
  );
}
