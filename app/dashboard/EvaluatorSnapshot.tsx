"use client";

import { useEffect, useMemo, useState } from "react";
import { WORKER_API_BASE_URL } from "../lib/api";

type EvaluatorProject = { id: number; name: string; totalAssignedVideos: number; pendingVideos: number; reviewedVideos: number };
type QueueItem = { id: number; projectId: number; projectName: string; title: string; status: string };
type ErrorPayload = { error?: string };
type ProjectsResponse = { projects?: EvaluatorProject[] } & ErrorPayload;
type QueueResponse = { queue?: QueueItem[] } & ErrorPayload;

function getApiError(payload: unknown, fallback: string) {
  if (payload && typeof payload === "object" && "error" in payload && typeof (payload as { error?: unknown }).error === "string") {
    return (payload as { error: string }).error;
  }
  return fallback;
}

export default function EvaluatorSnapshot() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [projects, setProjects] = useState<EvaluatorProject[]>([]);
  const [queue, setQueue] = useState<QueueItem[]>([]);

  useEffect(() => {
    async function load() {
      try {
        const [projectsRes, queueRes] = await Promise.all([
          fetch(`${WORKER_API_BASE_URL}/api/evaluator/projects`, { credentials: "include" }),
          fetch(`${WORKER_API_BASE_URL}/api/evaluator/review-queue`, { credentials: "include" }),
        ]);
        const [projectsJson, queueJson] = (await Promise.all([projectsRes.json(), queueRes.json()])) as [ProjectsResponse, QueueResponse];
        if (!projectsRes.ok) throw new Error(getApiError(projectsJson, "Failed to load projects"));
        if (!queueRes.ok) throw new Error(getApiError(queueJson, "Failed to load queue"));
        setProjects(projectsJson.projects || []);
        setQueue(queueJson.queue || []);
      } catch (e: any) { setError(e.message || "Failed to load evaluator snapshot"); }
      finally { setLoading(false); }
    }
    load();
  }, []);

  const summary = useMemo(() => ({
    assignedVideos: projects.reduce((sum, p) => sum + (p.totalAssignedVideos || 0), 0),
    pendingVideos: projects.reduce((sum, p) => sum + (p.pendingVideos || 0), 0),
    reviewedVideos: projects.reduce((sum, p) => sum + (p.reviewedVideos || 0), 0),
    totalProjects: projects.length,
  }), [projects]);

  if (loading) {
    return (
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {Array.from({ length: 4 }).map((_, i) => (<div key={i} className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] h-20 animate-pulse" />))}
      </div>
    );
  }

  if (error) {
    return <div className="rounded-xl border border-[var(--color-primary)]/20 bg-[var(--color-primary)]/5 p-4 text-[13px] text-[var(--color-primary)] font-medium">{error}</div>;
  }

  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
      {[
        { label: "Projects", value: summary.totalProjects },
        { label: "Assigned", value: summary.assignedVideos },
        { label: "Pending", value: summary.pendingVideos },
        { label: "Reviewed", value: summary.reviewedVideos },
      ].map((m) => (
        <div key={m.label} className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4 hover:border-[var(--color-primary)]/20 transition-colors duration-200">
          <div className="text-[10px] font-bold uppercase tracking-[0.15em] text-[var(--color-text-muted)] mb-1.5">{m.label}</div>
          <div className="text-2xl font-bold text-[var(--color-text)] tabular-nums">{m.value}</div>
        </div>
      ))}
    </div>
  );
}
