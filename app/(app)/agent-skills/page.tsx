"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Loader2, Play } from "lucide-react";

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
  const [isRunningChecks, setIsRunningChecks] = useState(false);
  const [checkResult, setCheckResult] = useState<{ overdue: number; partial: number } | null>(null);

  useEffect(() => {
    Promise.all([
      fetch("/api/agent/skills", { cache: "no-store" }).then((res) => res.json()),
      fetch("/api/agent/runs", { cache: "no-store" }).then((res) => res.json()),
    ]).then(([skillsData, runsData]) => {
      setSkills(skillsData);
      setRuns(runsData);
    });
  }, []);

  async function runScheduledChecks() {
    setIsRunningChecks(true);
    setCheckResult(null);

    try {
      const response = await fetch("/api/agent/run-scheduled", {
        method: "POST",
      });
      const data = await response.json();

      setCheckResult({
        overdue: data.overdueCount || 0,
        partial: data.partialCount || 0,
      });

      const runsResponse = await fetch("/api/agent/runs", { cache: "no-store" });
      const runsData = await runsResponse.json();
      setRuns(runsData);
    } catch (error) {
      console.error("Failed to run scheduled checks:", error);
    } finally {
      setIsRunningChecks(false);
    }
  }

  return (
    <div className="p-4 space-y-4">
      <Card>
        <CardHeader className="flex-row items-center justify-between">
          <CardTitle>Agent Skills</CardTitle>
          <div className="flex items-center gap-2">
            <Button
              variant="default"
              size="sm"
              onClick={runScheduledChecks}
              disabled={isRunningChecks}
            >
              {isRunningChecks ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Running...
                </>
              ) : (
                <>
                  <Play className="mr-2 h-4 w-4" />
                  Run Scheduled Checks
                </>
              )}
            </Button>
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
        {checkResult && (
          <CardContent className="pt-0 pb-4">
            <div className="rounded-md bg-muted p-3 text-sm">
              <p className="font-medium">Scheduled Checks Result:</p>
              <p className="text-muted-foreground">
                Overdue POs: {checkResult.overdue} | Partial Delivery POs: {checkResult.partial}
              </p>
            </div>
          </CardContent>
        )}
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
