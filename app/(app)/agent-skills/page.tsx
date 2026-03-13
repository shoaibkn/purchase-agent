"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

type AgentSkill = {
  id: string;
  key: string;
  name: string;
  enabled: boolean;
};

type AgentRun = {
  id: string;
  trigger: string;
  status: string;
  createdAt: string;
  purchaseOrder?: { poNumber: string } | null;
};

export default function AgentSkillsPage() {
  const [skills, setSkills] = useState<AgentSkill[]>([]);
  const [runs, setRuns] = useState<AgentRun[]>([]);

  useEffect(() => {
    Promise.all([
      fetch("/api/agent/skills", { cache: "no-store" }).then((res) => res.json()),
      fetch("/api/agent/runs", { cache: "no-store" }).then((res) => res.json()),
    ]).then(([skillsData, runsData]) => {
      setSkills(skillsData);
      setRuns(runsData);
    });
  }, []);

  return (
    <div className="p-4 space-y-4">
      <Card>
        <CardHeader className="flex-row items-center justify-between">
          <CardTitle>Agent Skills</CardTitle>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" asChild>
              <Link href="/agent-skills/configure">Configure</Link>
            </Button>
            <Button variant="outline" size="sm" asChild>
              <Link href="/agent-skills/prompts">Prompts</Link>
            </Button>
            <Button size="sm" asChild>
              <Link href="/agent-skills/test">Test</Link>
            </Button>
          </div>
        </CardHeader>
        <CardContent className="grid gap-2 md:grid-cols-2 lg:grid-cols-3">
          {skills.map((skill) => (
            <div key={skill.id} className="rounded-md border p-3">
              <div className="flex items-center justify-between">
                <p className="font-medium">{skill.name}</p>
                <Badge variant={skill.enabled ? "success" : "secondary"}>
                  {skill.enabled ? "Enabled" : "Disabled"}
                </Badge>
              </div>
              <p className="text-xs text-muted-foreground mt-1">{skill.key}</p>
            </div>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Recent Agent Runs</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {runs.slice(0, 10).map((run) => (
            <div key={run.id} className="rounded-md border p-3 flex items-center justify-between">
              <div>
                <p className="font-medium">{run.trigger}</p>
                <p className="text-xs text-muted-foreground">
                  {run.purchaseOrder?.poNumber ?? "General"} - {new Date(run.createdAt).toLocaleString()}
                </p>
              </div>
              <Badge
                variant={
                  run.status === "COMPLETED"
                    ? "success"
                    : run.status === "FAILED"
                      ? "destructive"
                      : "warning"
                }
              >
                {run.status}
              </Badge>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
