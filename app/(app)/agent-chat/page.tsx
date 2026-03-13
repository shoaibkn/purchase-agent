"use client";

import { FormEvent, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";

type ChatSession = {
  id: string;
  title: string;
};

type ChatMessage = {
  role: "user" | "assistant";
  content: string;
};

export default function AgentChatPage() {
  const [sessions, setSessions] = useState<ChatSession[]>([]);
  const [sessionId, setSessionId] = useState<string | undefined>();
  const [prompt, setPrompt] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loading, setLoading] = useState(false);

  async function loadSessions() {
    const response = await fetch("/api/agent/chat/sessions", { cache: "no-store" });
    const data = await response.json();
    setSessions(data);
  }

  useEffect(() => {
    let cancelled = false;

    fetch("/api/agent/chat/sessions", { cache: "no-store" })
      .then((res) => res.json())
      .then((data) => {
        if (!cancelled) {
          setSessions(data);
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  async function createSession() {
    const response = await fetch("/api/agent/chat/sessions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: "Purchaser chat" }),
    });
    const data = await response.json();
    setSessionId(data.id);
    setMessages([]);
    await loadSessions();
  }

  async function sendMessage(event: FormEvent) {
    event.preventDefault();
    if (!prompt.trim()) return;

    const userMessage: ChatMessage = { role: "user", content: prompt.trim() };
    setMessages((prev) => [...prev, userMessage]);
    setLoading(true);

    const response = await fetch("/api/agent/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        sessionId,
        actor: "PURCHASER",
        message: prompt.trim(),
      }),
    });

    const data = await response.json();
    setLoading(false);
    setPrompt("");

    if (!response.ok) {
      setMessages((prev) => [...prev, { role: "assistant", content: data.error ?? "Failed to respond." }]);
      return;
    }

    if (!sessionId) {
      setSessionId(data.sessionId);
      await loadSessions();
    }

    setMessages((prev) => [...prev, { role: "assistant", content: data.message.content }]);
  }

  return (
    <div className="p-4">
      <Card className="h-[calc(100vh-110px)]">
        <CardHeader className="flex-row items-center justify-between">
          <CardTitle>Purchaser Agent Chat</CardTitle>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={createSession}>
              New Session
            </Button>
            <select
              className="h-9 rounded-md border bg-background px-2 text-sm"
              value={sessionId ?? ""}
              onChange={(event) => setSessionId(event.target.value || undefined)}
            >
              <option value="">Current session</option>
              {sessions.map((session) => (
                <option key={session.id} value={session.id}>
                  {session.title}
                </option>
              ))}
            </select>
          </div>
        </CardHeader>
        <CardContent className="h-[calc(100%-72px)] flex flex-col gap-3">
          <ScrollArea className="flex-1 rounded-md border p-3">
            <div className="space-y-3">
              {messages.map((message, index) => (
                <div
                  key={index}
                  className={`rounded-md p-3 text-sm ${
                    message.role === "assistant" ? "bg-muted" : "bg-primary text-primary-foreground"
                  }`}
                >
                  <p className="font-medium mb-1">{message.role === "assistant" ? "Agent" : "You"}</p>
                  <p className="whitespace-pre-wrap">{message.content}</p>
                </div>
              ))}
              {messages.length === 0 ? (
                <p className="text-sm text-muted-foreground">Ask PO status, supplier performance, or GRN updates.</p>
              ) : null}
            </div>
          </ScrollArea>

          <form onSubmit={sendMessage} className="flex items-center gap-2">
            <Input
              value={prompt}
              onChange={(event) => setPrompt(event.target.value)}
              placeholder="Ask the agent about purchase order status..."
            />
            <Button type="submit" disabled={loading}>
              {loading ? "Thinking..." : "Send"}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
