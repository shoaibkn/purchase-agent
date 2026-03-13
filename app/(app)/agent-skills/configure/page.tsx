"use client";

import { useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";

type AgentSkill = {
  id: string;
  key: string;
  name: string;
  description?: string | null;
  enabled: boolean;
  config?: unknown;
};

export default function ConfigureSkillsPage() {
  const [skills, setSkills] = useState<AgentSkill[]>([]);
  const [selectedSkill, setSelectedSkill] = useState<AgentSkill | null>(null);
  const [configText, setConfigText] = useState("{}");
  const [message, setMessage] = useState("");

  useEffect(() => {
    fetch("/api/agent/skills", { cache: "no-store" })
      .then((res) => res.json())
      .then((data) => {
        setSkills(data);
        if (data.length > 0) {
          setSelectedSkill(data[0]);
          setConfigText(JSON.stringify(data[0].config ?? {}, null, 2));
        }
      });
  }, []);

  async function updateSkill(skillId: string, payload: Record<string, unknown>) {
    setMessage("");
    const response = await fetch(`/api/agent/skills/${skillId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      setMessage("Failed to update skill.");
      return;
    }

    const updated = await response.json();
    setSkills((prev) => prev.map((skill) => (skill.id === updated.id ? updated : skill)));
    setSelectedSkill(updated);
    setConfigText(JSON.stringify(updated.config ?? {}, null, 2));
    setMessage("Skill updated.");
  }

  async function saveConfig() {
    if (!selectedSkill) return;

    try {
      const parsedConfig = JSON.parse(configText);
      await updateSkill(selectedSkill.id, { config: parsedConfig });
    } catch {
      setMessage("Config must be valid JSON.");
    }
  }

  return (
    <div className="p-4 space-y-4">
      <Card>
        <CardHeader>
          <CardTitle>Configure Agent Skills</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-[300px_1fr]">
          <div className="space-y-2">
            {skills.map((skill) => (
              <button
                key={skill.id}
                className={`w-full text-left rounded-md border p-3 ${
                  selectedSkill?.id === skill.id ? "border-primary" : ""
                }`}
                onClick={() => {
                  setSelectedSkill(skill);
                  setConfigText(JSON.stringify(skill.config ?? {}, null, 2));
                }}
              >
                <div className="flex items-center justify-between">
                  <p className="font-medium text-sm">{skill.name}</p>
                  <Badge variant={skill.enabled ? "success" : "secondary"}>
                    {skill.enabled ? "On" : "Off"}
                  </Badge>
                </div>
                <p className="text-xs text-muted-foreground mt-1">{skill.key}</p>
              </button>
            ))}
          </div>

          {selectedSkill ? (
            <div className="space-y-3 rounded-md border p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-medium">{selectedSkill.name}</p>
                  <p className="text-xs text-muted-foreground">{selectedSkill.description || "No description"}</p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs text-muted-foreground">Enabled</span>
                  <Switch
                    checked={selectedSkill.enabled}
                    onCheckedChange={(checked) => updateSkill(selectedSkill.id, { enabled: checked })}
                  />
                </div>
              </div>

              <div className="space-y-2">
                <p className="text-sm font-medium">Config JSON</p>
                <Textarea
                  value={configText}
                  onChange={(event) => setConfigText(event.target.value)}
                  className="min-h-[260px] font-mono text-xs"
                />
              </div>

              <div className="flex items-center gap-2">
                <Button onClick={saveConfig}>Save Config</Button>
                {message ? <p className="text-sm text-muted-foreground">{message}</p> : null}
              </div>
            </div>
          ) : null}
        </CardContent>
      </Card>
    </div>
  );
}
