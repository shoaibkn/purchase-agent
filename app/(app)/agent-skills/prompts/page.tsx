"use client";

import { useEffect, useMemo, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";

type AgentSkill = {
  id: string;
  key: string;
  name: string;
  enabled: boolean;
  description?: string | null;
};

type PromptTemplate = {
  id: string;
  skillId: string;
  systemPrompt: string;
  userPrompt: string;
  outputContract: string;
  defaultSystemPrompt: string;
  defaultUserPrompt: string;
  defaultOutputContract: string;
  skill: AgentSkill;
};

const defaultOutputContract = `Return ONLY valid JSON with this shape:\n{\n  "decision": { "primaryAction": "SEND_EMAIL|UPDATE_EDD|ADD_NOTE|NO_ACTION|REQUEST_CLARIFICATION", "reason": "string", "confidence": 0.0 },\n  "action": { "plan": "string", "requiresHumanApproval": false, "followUpDate": "YYYY-MM-DD or null" },\n  "emailDraft": { "shouldSend": false, "threadId": "string or null", "subject": "string or null", "to": [], "body": "string or null" },\n  "databaseUpdates": { "purchaseOrderUpdates": { "status": "DRAFT|PENDING|APPROVED|COMPLETED|CANCELLED or null" }, "itemUpdates": [], "addPurchaseOrderNote": "string or null", "addCommunicationLog": { "action": "string", "summary": "string", "status": "PENDING|COMPLETED|FAILED" } },\n  "purchaserResponse": { "summary": "string", "highlights": ["string"], "risks": ["string"], "nextSteps": ["string"] }\n}`;

export default function AgentPromptsPage() {
  const [templates, setTemplates] = useState<PromptTemplate[]>([]);
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>("");
  const [systemPrompt, setSystemPrompt] = useState("");
  const [userPrompt, setUserPrompt] = useState("");
  const [outputContract, setOutputContract] = useState(defaultOutputContract);
  const [message, setMessage] = useState("");

  const selectedTemplate = useMemo(
    () => templates.find((template) => template.id === selectedTemplateId) ?? null,
    [templates, selectedTemplateId],
  );

  useEffect(() => {
    fetch("/api/agent/prompts", { cache: "no-store" })
      .then((response) => response.json())
      .then((data) => {
        setTemplates(data);
        if (data.length > 0) {
          const first = data[0] as PromptTemplate;
          setSelectedTemplateId(first.id);
          setSystemPrompt(first.systemPrompt);
          setUserPrompt(first.userPrompt);
          setOutputContract(first.outputContract || defaultOutputContract);
        }
      });
  }, []);

  function selectTemplate(template: PromptTemplate) {
    setSelectedTemplateId(template.id);
    setSystemPrompt(template.systemPrompt);
    setUserPrompt(template.userPrompt);
    setOutputContract(template.outputContract || defaultOutputContract);
    setMessage("");
  }

  async function savePrompts() {
    if (!selectedTemplate) return;

    const response = await fetch(`/api/agent/prompts/${selectedTemplate.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        systemPrompt,
        userPrompt,
        outputContract,
      }),
    });

    if (!response.ok) {
      setMessage("Failed to save prompts.");
      return;
    }

    const updated = (await response.json()) as PromptTemplate;
    setTemplates((prev) => prev.map((template) => (template.id === updated.id ? updated : template)));
    setMessage("Prompt templates saved.");
  }

  async function resetToDefault() {
    if (!selectedTemplate) return;

    const response = await fetch(`/api/agent/prompts/${selectedTemplate.id}/reset`, {
      method: "POST",
    });

    if (!response.ok) {
      setMessage("Failed to reset prompts.");
      return;
    }

    const updated = (await response.json()) as PromptTemplate;
    setTemplates((prev) => prev.map((template) => (template.id === updated.id ? updated : template)));
    setSelectedTemplateId(updated.id);
    setSystemPrompt(updated.systemPrompt);
    setUserPrompt(updated.userPrompt);
    setOutputContract(updated.outputContract || defaultOutputContract);
    setMessage("Prompt templates reset to default.");
  }

  return (
    <div className="p-4 space-y-4">
      <Card>
        <CardHeader>
          <CardTitle>Agent Prompt Templates</CardTitle>
          <p className="text-xs text-muted-foreground">
            Configure per-skill system and user prompts used by the LLM orchestration.
          </p>
        </CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-[280px_1fr]">
          <div className="space-y-2">
            {templates.map((template) => (
              <button
                key={template.id}
                className={`w-full rounded-md border p-3 text-left ${
                  selectedTemplateId === template.id ? "border-primary" : ""
                }`}
                onClick={() => selectTemplate(template)}
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="font-medium text-sm">{template.skill.name}</p>
                  <Badge variant={template.skill.enabled ? "success" : "secondary"}>
                    {template.skill.enabled ? "On" : "Off"}
                  </Badge>
                </div>
                <p className="mt-1 text-xs text-muted-foreground">{template.skill.key}</p>
              </button>
            ))}
          </div>

          {selectedTemplate ? (
            <div className="space-y-3 rounded-md border p-4">
              <p className="font-medium">{selectedTemplate.skill.name}</p>
              <p className="text-xs text-muted-foreground">
                {selectedTemplate.skill.description || "No description provided."}
              </p>

              <div className="space-y-2">
                <p className="text-sm font-medium">System Prompt</p>
                <Textarea
                  value={systemPrompt}
                  onChange={(event) => setSystemPrompt(event.target.value)}
                  className="min-h-[170px] font-mono text-xs"
                  placeholder="Global behavior and hard rules"
                />
              </div>

              <div className="space-y-2">
                <p className="text-sm font-medium">User Prompt Template</p>
                <Textarea
                  value={userPrompt}
                  onChange={(event) => setUserPrompt(event.target.value)}
                  className="min-h-[170px] font-mono text-xs"
                  placeholder="Skill-specific prompt instructions"
                />
              </div>

              <div className="space-y-2">
                <p className="text-sm font-medium">Output Contract</p>
                <Textarea
                  value={outputContract}
                  onChange={(event) => setOutputContract(event.target.value)}
                  className="min-h-[170px] font-mono text-xs"
                />
              </div>

              <div className="flex items-center gap-2">
                <Button onClick={savePrompts}>Save Prompts</Button>
                <Button variant="outline" onClick={resetToDefault}>
                  Reset to Default
                </Button>
                {message ? <p className="text-sm text-muted-foreground">{message}</p> : null}
              </div>
            </div>
          ) : null}
        </CardContent>
      </Card>
    </div>
  );
}
