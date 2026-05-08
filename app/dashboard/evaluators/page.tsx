"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { WORKER_API_BASE_URL } from "../../lib/api";

type Evaluator = { id: number; email: string; name: string | null };
type Group = { project: { id: number; name: string }; summary: { totalEvaluators: number }; evaluators: Evaluator[] };
type ErrorPayload = { error?: string };
type EvaluatorsResponse = { groups?: Group[] } & ErrorPayload;

function getApiError(payload: unknown, fallback: string) {
  if (payload && typeof payload === "object" && "error" in payload && typeof (payload as { error?: unknown }).error === "string") {
    return (payload as { error: string }).error;
  }
  return fallback;
}

export default function EvaluatorsPage() {
  const [groups, setGroups] = useState<Group[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  async function load() {
    try {
      const res = await fetch(`${WORKER_API_BASE_URL}/api/admin/evaluators`, { method: "GET", credentials: "include" });
      const payload = (await res.json()) as EvaluatorsResponse;
      if (!res.ok) throw new Error(getApiError(payload, "Failed to load evaluators"));
      setGroups(payload.groups || []);
    } catch (e: any) { setError(e.message || "Failed to load evaluators"); }
    finally { setLoading(false); }
  }

  useEffect(() => { load(); }, []);

  async function removeEvaluator(projectId: number, evaluatorId: number) {
    setError(""); setSuccess("");
    try {
      const res = await fetch(`${WORKER_API_BASE_URL}/api/projects/${projectId}/evaluators/remove`, { method: "POST", headers: { "Content-Type": "application/json" }, credentials: "include", body: JSON.stringify({ evaluatorId }) });
      const payload = (await res.json()) as ErrorPayload;
      if (!res.ok) throw new Error(getApiError(payload, "Failed to remove evaluator"));
      setSuccess("Evaluator removed. Assigned videos are now unassigned.");
      await load();
    } catch (e: any) { setError(e.message || "Failed to remove evaluator"); }
  }

  const totalEvaluators = groups.reduce((acc, g) => acc + g.summary.totalEvaluators, 0);

  return (
    <div className="animate-fade-in-up opacity-0 space-y-8">
      <div>
        <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[var(--color-text-muted)] mb-2">Team</p>
        <h1 className="text-2xl font-bold tracking-tight text-[var(--color-text)]">Evaluators</h1>
        <p className="mt-1 text-[14px] text-[var(--color-text-muted)]">{totalEvaluators} evaluators assigned across {groups.length} projects</p>
      </div>

      {loading && (
        <div className="space-y-4">
          {Array.from({ length: 2 }).map((_, i) => (
            <div key={i} className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] h-32 animate-pulse" />
          ))}
        </div>
      )}

      {error && <div className="rounded-xl border border-[var(--color-primary)]/20 bg-[var(--color-primary)]/5 p-5 text-[13px] text-[var(--color-primary)] font-medium">{error}</div>}
      {success && <div className="rounded-xl border border-emerald-800/40 bg-emerald-900/10 p-5 text-[13px] text-emerald-400 font-medium">{success}</div>}

      {!loading && !error && groups.length === 0 && (
        <div className="rounded-xl border border-dashed border-[var(--color-border)] bg-[var(--color-surface)] p-12 text-center">
          <p className="text-[14px] text-[var(--color-text-muted)] font-medium">No evaluators assigned.</p>
        </div>
      )}

      {groups.map((group) => (
        <div key={group.project.id}>
          <div className="flex items-center justify-between mb-4">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[var(--color-text-muted)] mb-1">Project</p>
              <h2 className="text-[15px] font-bold text-[var(--color-text)]">{group.project.name}</h2>
              <p className="text-[12px] text-[var(--color-text-muted)] mt-0.5">{group.summary.totalEvaluators} evaluators</p>
            </div>
            <Link href={`/dashboard/projects/${group.project.id}`} className="h-8 px-3 rounded-lg border border-[var(--color-border)] text-[var(--color-text)] text-[12px] font-medium hover:border-[var(--color-primary)]/30 hover:text-[var(--color-primary)] transition-colors inline-flex items-center">
              Open Project
            </Link>
          </div>

          {group.evaluators.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[var(--color-border)] bg-[var(--color-surface)] p-8 text-center">
              <p className="text-[13px] text-[var(--color-text-muted)] font-medium">No evaluators in this project.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2">
              {group.evaluators.map((evaluator) => (
                <div key={evaluator.id} className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-[13px] font-semibold text-[var(--color-text)] truncate">{evaluator.name || evaluator.email}</div>
                    <div className="text-[11px] text-[var(--color-text-muted)] truncate">{evaluator.email}</div>
                  </div>
                  <button onClick={() => removeEvaluator(group.project.id, evaluator.id)} className="shrink-0 h-7 w-7 rounded-md flex items-center justify-center text-[var(--color-text-muted)] hover:text-[var(--color-primary)] hover:bg-[var(--color-primary)]/10 transition-colors" aria-label="Remove evaluator">
                    <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6M10 11v6M14 11v6" /></svg>
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
