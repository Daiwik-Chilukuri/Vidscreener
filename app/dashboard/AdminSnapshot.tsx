"use client";

import { useEffect, useMemo, useState } from "react";
import { WORKER_API_BASE_URL } from "../lib/api";

type ProjectSummary = { totalProjects: number; activeProjects: number };

type ProjectResponse = { summary?: ProjectSummary; projects?: Array<{ id: number }> };
type VideoGroup = { summary?: { totalVideos?: number }; videos?: Array<{ status?: string }> };
type EvaluatorGroup = { summary?: { totalEvaluators?: number } };
type ErrorPayload = { error?: string };
type VideoResponse = { groups?: VideoGroup[] } & ErrorPayload;
type EvaluatorResponse = { groups?: EvaluatorGroup[] } & ErrorPayload;

function getApiError(payload: unknown, fallback: string) {
  if (
    payload &&
    typeof payload === "object" &&
    "error" in payload &&
    typeof (payload as { error?: unknown }).error === "string"
  ) {
    return (payload as { error: string }).error;
  }
  return fallback;
}

export default function AdminSnapshot() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [projectPayload, setProjectPayload] = useState<ProjectResponse | null>(null);
  const [videoGroups, setVideoGroups] = useState<VideoGroup[]>([]);
  const [evaluatorGroups, setEvaluatorGroups] = useState<EvaluatorGroup[]>([]);

  useEffect(() => {
    async function load() {
      try {
        const [projectsRes, videosRes, evaluatorsRes] = await Promise.all([
          fetch(`${WORKER_API_BASE_URL}/api/projects`, { credentials: "include" }),
          fetch(`${WORKER_API_BASE_URL}/api/admin/videos`, { credentials: "include" }),
          fetch(`${WORKER_API_BASE_URL}/api/admin/evaluators`, { credentials: "include" }),
        ]);

        const [projectsJson, videosJson, evaluatorsJson] = (await Promise.all([
          projectsRes.json(),
          videosRes.json(),
          evaluatorsRes.json(),
        ])) as [ProjectResponse & ErrorPayload, VideoResponse, EvaluatorResponse];

        if (!projectsRes.ok) throw new Error(getApiError(projectsJson, "Failed to load dashboard stats"));
        if (!videosRes.ok) throw new Error(getApiError(videosJson, "Failed to load video stats"));
        if (!evaluatorsRes.ok) throw new Error(getApiError(evaluatorsJson, "Failed to load evaluator stats"));

        setProjectPayload(projectsJson || null);
        setVideoGroups(videosJson.groups || []);
        setEvaluatorGroups(evaluatorsJson.groups || []);
      } catch (e: any) {
        setError(e.message || "Failed to load dashboard stats");
      } finally {
        setLoading(false);
      }
    }

    load();
  }, []);

  const summary = useMemo(() => {
    const totalProjects = projectPayload?.summary?.totalProjects || projectPayload?.projects?.length || 0;
    const activeProjects = projectPayload?.summary?.activeProjects || 0;

    const totalVideos = videoGroups.reduce((acc, group) => {
      if (group.summary?.totalVideos) return acc + group.summary.totalVideos;
      return acc + (group.videos?.length || 0);
    }, 0);

    const reviewedVideos = videoGroups.reduce(
      (acc, group) => acc + (group.videos || []).filter((video) => video.status === "reviewed").length,
      0
    );

    const totalEvaluators = evaluatorGroups.reduce(
      (acc, group) => acc + (group.summary?.totalEvaluators || 0),
      0
    );

    return {
      totalProjects,
      activeProjects,
      totalVideos,
      reviewedVideos,
      totalEvaluators,
      completionRate: totalVideos > 0 ? Math.round((reviewedVideos / totalVideos) * 100) : 0,
    };
  }, [projectPayload, videoGroups, evaluatorGroups]);

  if (loading) {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 animate-pulse">
            <div className="h-3 w-20 bg-[var(--color-border)] rounded mb-3" />
            <div className="h-8 w-12 bg-[var(--color-border)] rounded" />
          </div>
        ))}
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-xl border border-[var(--color-primary)]/20 bg-[var(--color-primary)]/5 p-5 text-[13px] text-[var(--color-primary)] font-medium">
        {error}
      </div>
    );
  }

  const metrics = [
    { label: "Projects", value: summary.totalProjects, sub: `${summary.activeProjects} active` },
    { label: "Submissions", value: summary.totalVideos, sub: `${summary.completionRate}% reviewed` },
    { label: "Evaluators", value: summary.totalEvaluators, sub: "Assigned to projects" },
    { label: "Reviewed", value: summary.reviewedVideos, sub: `${summary.totalVideos - summary.reviewedVideos} pending` },
  ];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
      {metrics.map((m) => (
        <div
          key={m.label}
          className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 hover:border-[var(--color-border-strong)] transition-colors duration-200"
        >
          <div className="text-[11px] font-bold uppercase tracking-[0.15em] text-[var(--color-text-muted)] mb-2">
            {m.label}
          </div>
          <div className="text-[2rem] font-black leading-none text-[var(--color-text)] tracking-tight tabular-nums">
            {m.value}
          </div>
          <div className="mt-1.5 text-[12px] text-[var(--color-text-muted)] font-medium">
            {m.sub}
          </div>
        </div>
      ))}
    </div>
  );
}
