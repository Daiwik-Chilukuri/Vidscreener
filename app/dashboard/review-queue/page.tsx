"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { WORKER_API_BASE_URL } from "../../lib/api";

type QueueItem = { id: number; projectId: number; projectName: string; title: string; status: string };
type QueueResponse = { queue?: QueueItem[]; error?: string };

export default function ReviewQueuePage() {
  const [queue, setQueue] = useState<QueueItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    async function load() {
      try {
        const res = await fetch(`${WORKER_API_BASE_URL}/api/evaluator/review-queue`, { method: "GET", credentials: "include" });
        const payload = (await res.json()) as QueueResponse;
        if (!res.ok) throw new Error(payload.error || "Failed to load queue");
        setQueue(payload.queue || []);
      } catch (e: any) { setError(e.message || "Failed to load queue"); }
      finally { setLoading(false); }
    }
    load();
  }, []);

  const byProject = useMemo(() => {
    const grouped = new Map<string, QueueItem[]>();
    queue.forEach((item) => {
      const existing = grouped.get(item.projectName) || [];
      existing.push(item);
      grouped.set(item.projectName, existing);
    });
    return [...grouped.entries()];
  }, [queue]);

  const reviewedCount = queue.filter((item) => item.status === "reviewed").length;

  return (
    <div className="animate-fade-in-up opacity-0 space-y-8">
      <div>
        <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[var(--color-text-muted)] mb-2">Evaluator</p>
        <h1 className="text-2xl font-bold tracking-tight text-[var(--color-text)]">Review Queue</h1>
        <p className="mt-1 text-[14px] text-[var(--color-text-muted)]">{queue.length} videos assigned · {reviewedCount} completed</p>
      </div>

      {loading && (
        <div className="space-y-4">
          {Array.from({ length: 3 }).map((_, i) => (<div key={i} className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] h-16 animate-pulse" />))}
        </div>
      )}

      {error && <div className="rounded-xl border border-[var(--color-primary)]/20 bg-[var(--color-primary)]/5 p-5 text-[13px] text-[var(--color-primary)] font-medium">{error}</div>}

      {!loading && !error && queue.length === 0 && (
        <div className="rounded-xl border border-dashed border-[var(--color-border)] bg-[var(--color-surface)] p-12 text-center">
          <p className="text-[14px] text-[var(--color-text-muted)] font-medium">Your queue is empty.</p>
          <p className="text-[12px] text-[var(--color-text-muted)] mt-1">Videos assigned to you will appear here.</p>
        </div>
      )}

      {/* Stats row */}
      {!loading && !error && queue.length > 0 && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {[
            { label: "Total", value: queue.length },
            { label: "Projects", value: byProject.length },
            { label: "Pending", value: queue.length - reviewedCount, warn: true },
            { label: "Completed", value: reviewedCount, success: true },
          ].map((s) => (
            <div key={s.label} className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4">
              <div className="text-[10px] font-bold uppercase tracking-[0.15em] text-[var(--color-text-muted)] mb-1.5">{s.label}</div>
              <div className={`text-2xl font-bold tabular-nums ${s.warn ? "text-amber-400" : s.success ? "text-emerald-400" : "text-[var(--color-text)]"}`}>{s.value}</div>
            </div>
          ))}
        </div>
      )}

      {/* Grouped by project */}
      {byProject.map(([projectName, items]) => (
        <div key={projectName}>
          <div className="flex items-center justify-between mb-3">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[var(--color-text-muted)] mb-1">Project</p>
              <h2 className="text-[15px] font-bold text-[var(--color-text)]">{projectName}</h2>
            </div>
            <span className="text-[11px] text-[var(--color-text-muted)] font-medium">{items.length} videos</span>
          </div>

          <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] overflow-hidden">
            {items.map((item) => {
              const isReviewed = item.status === "reviewed";
              return (
                <div key={item.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3 border-b border-[var(--color-border)] last:border-b-0 hover:bg-[var(--color-bg)] transition-colors">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className={`shrink-0 w-1.5 h-1.5 rounded-full ${isReviewed ? "bg-emerald-400" : "bg-amber-400 animate-pulse"}`} />
                    <span className="text-[13px] font-semibold text-[var(--color-text)] truncate">{item.title}</span>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <span className={`text-[10px] font-bold uppercase tracking-[0.1em] ${isReviewed ? "text-emerald-400" : "text-amber-400"}`}>{item.status}</span>
                    <Link href={`/dashboard/review-queue/${item.id}`} className="h-7 px-3 rounded-lg border border-[var(--color-border)] text-[var(--color-text)] text-[11px] font-semibold hover:border-[var(--color-primary)]/30 hover:text-[var(--color-primary)] transition-colors inline-flex items-center">
                      {isReviewed ? "View" : "Evaluate"}
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}
