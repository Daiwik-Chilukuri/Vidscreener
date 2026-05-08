"use client";

import Link from "next/link";
import Image from "next/image";
import { useParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import VideoPlayerCard from "../VideoPlayerCard";
import { WORKER_API_BASE_URL } from "../../../lib/api";

type Rubric = { id: number; title: string; description: string | null; weight: number };
type Evaluator = { id: number; email: string; name: string | null };
type FormField = { label: string; type: string; required?: boolean; attachmentTypes?: string[] };
type Video = { id: number; title: string; status: string; playbackUrl: string };
type OverviewPayload = {
  project: { id: number; name: string; description: string | null; status: string };
  metrics: { totalVideos: number; evaluatorsAssigned: number; pendingReviews: number; videosEvaluated: number };
  rubrics: Rubric[];
  formFields: FormField[];
  videosPreview: Video[];
  evaluators: Evaluator[];
};
type ErrorPayload = { error?: string };
type EvaluatorsResponse = { evaluators?: Evaluator[] } & ErrorPayload;
type UpdateProjectResponse = { project?: Partial<OverviewPayload["project"]> } & ErrorPayload;

function getApiError(payload: unknown, fallback: string) {
  if (payload && typeof payload === "object" && "error" in payload && typeof (payload as { error?: unknown }).error === "string") {
    return (payload as { error: string }).error;
  }
  return fallback;
}

export default function ProjectDetailPage() {
  const params = useParams<{ projectId: string }>();
  const projectId = Number(params.projectId);

  const [overview, setOverview] = useState<OverviewPayload | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  // Edit
  const [editingProject, setEditingProject] = useState(false);
  const [editName, setEditName] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [editStatus, setEditStatus] = useState("active");
  const [editError, setEditError] = useState("");
  const [editSaving, setEditSaving] = useState(false);

  // Delete
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState("");
  const [deleteError, setDeleteError] = useState("");
  const [deleteLoading, setDeleteLoading] = useState(false);

  // Assign evaluator
  const [showAssign, setShowAssign] = useState(false);
  const [assignMode, setAssignMode] = useState<"existing" | "new">("existing");
  const [availableEvaluators, setAvailableEvaluators] = useState<Evaluator[]>([]);
  const [evaluatorId, setEvaluatorId] = useState<number | "">("");
  const [evaluatorEmail, setEvaluatorEmail] = useState("");
  const [evaluatorName, setEvaluatorName] = useState("");
  const [assignError, setAssignError] = useState("");
  const [assignSuccess, setAssignSuccess] = useState("");
  const [evaluatorActionError, setEvaluatorActionError] = useState("");
  const [evaluatorActionSuccess, setEvaluatorActionSuccess] = useState("");

  const metrics = useMemo(() => [
    { label: "Videos", value: overview?.metrics.totalVideos ?? 0 },
    { label: "Evaluators", value: overview?.metrics.evaluatorsAssigned ?? 0 },
    { label: "Pending", value: overview?.metrics.pendingReviews ?? 0 },
    { label: "Reviewed", value: overview?.metrics.videosEvaluated ?? 0 },
  ], [overview]);

  async function loadOverview() {
    const res = await fetch(`${WORKER_API_BASE_URL}/api/projects/${projectId}/overview`, { method: "GET", credentials: "include" });
    const payload = (await res.json()) as OverviewPayload & ErrorPayload;
    if (!res.ok) throw new Error(getApiError(payload, "Failed to load project"));
    setOverview(payload);
  }

  useEffect(() => {
    let active = true;
    async function load() {
      try { await loadOverview(); } catch (e: any) { if (active) setError(e.message || "Failed to load project"); }
      finally { if (active) setLoading(false); }
    }
    load();
    return () => { active = false; };
  }, [projectId]);

  async function loadAvailableEvaluators() {
    const res = await fetch(`${WORKER_API_BASE_URL}/api/evaluators`, { method: "GET", credentials: "include" });
    const payload = (await res.json()) as EvaluatorsResponse;
    if (!res.ok) throw new Error(getApiError(payload, "Failed to load evaluators"));
    setAvailableEvaluators(payload.evaluators || []);
    if (payload.evaluators?.length) setEvaluatorId(payload.evaluators[0].id);
  }

  async function openAssignEvaluator() {
    setAssignError(""); setAssignSuccess(""); setEvaluatorActionError(""); setEvaluatorActionSuccess("");
    setShowAssign(true);
    try { await loadAvailableEvaluators(); } catch (e: any) { setAssignError(e.message || "Failed to load evaluators"); }
  }

  async function assignEvaluator(e: React.FormEvent) {
    e.preventDefault(); setAssignError(""); setAssignSuccess(""); setEvaluatorActionError(""); setEvaluatorActionSuccess("");
    try {
      const body = assignMode === "existing" ? { mode: "existing", evaluatorId } : { mode: "new", email: evaluatorEmail, name: evaluatorName };
      const res = await fetch(`${WORKER_API_BASE_URL}/api/projects/${projectId}/evaluators/assign`, { method: "POST", headers: { "Content-Type": "application/json" }, credentials: "include", body: JSON.stringify(body) });
      const payload = (await res.json()) as ErrorPayload;
      if (!res.ok) throw new Error(getApiError(payload, "Failed to assign evaluator"));
      setAssignSuccess("Evaluator assigned.");
      await loadOverview();
      setTimeout(() => setShowAssign(false), 600);
    } catch (e: any) { setAssignError(e.message || "Failed to assign evaluator"); }
  }

  async function removeEvaluator(evaluatorIdToRemove: number) {
    setEvaluatorActionError(""); setEvaluatorActionSuccess("");
    try {
      const res = await fetch(`${WORKER_API_BASE_URL}/api/projects/${projectId}/evaluators/remove`, { method: "POST", headers: { "Content-Type": "application/json" }, credentials: "include", body: JSON.stringify({ evaluatorId: evaluatorIdToRemove }) });
      const payload = (await res.json()) as ErrorPayload;
      if (!res.ok) throw new Error(getApiError(payload, "Failed to remove evaluator"));
      setEvaluatorActionSuccess("Evaluator removed.");
      await loadOverview();
    } catch (e: any) { setEvaluatorActionError(e.message || "Failed to remove evaluator"); }
  }

  function openEditProject() {
    setEditName(overview?.project?.name || "");
    setEditDescription(overview?.project?.description || "");
    setEditStatus(overview?.project?.status || "active");
    setEditError("");
    setEditingProject(true);
  }

  async function saveEditProject(e: React.FormEvent) {
    e.preventDefault(); setEditError(""); setEditSaving(true);
    try {
      const res = await fetch(`${WORKER_API_BASE_URL}/api/projects/${projectId}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, credentials: "include", body: JSON.stringify({ name: editName, description: editDescription, status: editStatus }) });
      const data = (await res.json()) as UpdateProjectResponse;
      if (!res.ok) throw new Error(getApiError(data, "Failed to update project"));
      setOverview((prev) => prev ? { ...prev, project: { ...prev.project, ...data.project } } : prev);
      setEditingProject(false);
    } catch (e: any) { setEditError(e.message || "Failed to update project"); }
    finally { setEditSaving(false); }
  }

  async function deleteProject() {
    if (deleteConfirmText !== overview?.project?.name) return;
    setDeleteError(""); setDeleteLoading(true);
    try {
      const res = await fetch(`${WORKER_API_BASE_URL}/api/projects/${projectId}`, { method: "DELETE", headers: { "Content-Type": "application/json" }, credentials: "include" });
      const data = (await res.json()) as ErrorPayload;
      if (!res.ok) throw new Error(getApiError(data, "Failed to delete project"));
      window.location.href = "/dashboard/projects";
    } catch (e: any) { setDeleteError(e.message || "Failed to delete project"); setDeleteLoading(false); }
  }

  if (loading) {
    return (
      <div className="animate-fade-in-up opacity-0 space-y-5">
        <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] h-32 animate-pulse" />
        <div className="grid grid-cols-4 gap-3">
          {Array.from({ length: 4 }).map((_, i) => (<div key={i} className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] h-24 animate-pulse" />))}
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="animate-fade-in-up opacity-0 rounded-xl border border-[var(--color-primary)]/20 bg-[var(--color-primary)]/5 p-6 text-[14px] text-[var(--color-primary)] font-medium">{error}</div>
    );
  }

  return (
    <div className="animate-fade-in-up opacity-0 space-y-8">
      {/* Breadcrumb */}
      <div className="flex items-center gap-2 text-[12px]">
        <Link href="/dashboard/projects" className="text-[var(--color-text-muted)] hover:text-[var(--color-text)] transition-colors font-medium">Projects</Link>
        <span className="text-[var(--color-border)]">/</span>
        <span className="text-[var(--color-text)] font-semibold truncate">{overview?.project?.name}</span>
      </div>

      {/* Hero header */}
      <div className="flex flex-col sm:flex-row items-start gap-6">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-3 flex-wrap mb-2">
            <h1 className="text-2xl font-bold tracking-tight text-[var(--color-text)]">{overview?.project?.name}</h1>
            <span className={`text-[9px] font-bold uppercase tracking-[0.15em] px-2.5 py-1 rounded-full border ${
              overview?.project?.status === "active"
                ? "bg-emerald-900/20 text-emerald-400 border-emerald-800/40"
                : "bg-[var(--color-bg)] text-[var(--color-text-muted)] border-[var(--color-border)]"
            }`}>
              {overview?.project?.status || "active"}
            </span>
          </div>
          <p className="text-[14px] text-[var(--color-text-muted)] leading-relaxed max-w-xl">
            {overview?.project?.description || "Configure rubrics, manage evaluators, and track video submissions."}
          </p>
        </div>
        <button
          onClick={openEditProject}
          className="shrink-0 h-9 px-4 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text)] text-[13px] font-medium hover:border-[var(--color-primary)]/30 hover:text-[var(--color-primary)] transition-colors inline-flex items-center gap-2"
        >
          <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M16.862 4.487l1.687-1.688a1.875 1.875 0 112.652 2.652L10.582 16.07a4.5 4.5 0 01-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 011.13-1.897l8.932-8.931zM19.5 7.125M18 14v4.75A2.25 2.25 0 0115.75 21H5.25A2.25 2.25 0 013 18.75V8.25A2.25 2.25 0 015.25 6H10" />
          </svg>
          Edit
        </button>
      </div>

      {/* Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {metrics.map((m) => (
          <div key={m.label} className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4 hover:border-[var(--color-primary)]/20 transition-colors duration-200">
            <div className="text-[10px] font-bold uppercase tracking-[0.15em] text-[var(--color-text-muted)] mb-1.5">{m.label}</div>
            <div className="text-2xl font-bold text-[var(--color-text)] tabular-nums">{m.value}</div>
          </div>
        ))}
      </div>

      {/* Edit modal */}
      {editingProject && (
        <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6">
          <h2 className="text-[14px] font-bold text-[var(--color-text)] mb-5">Edit Project</h2>
          <form onSubmit={saveEditProject} className="space-y-4 max-w-lg">
            <div>
              <label className="text-[10px] font-bold uppercase tracking-[0.15em] text-[var(--color-text-muted)] block mb-1.5">Name</label>
              <input type="text" value={editName} onChange={(e) => setEditName(e.target.value)} className="input-base focus-ring w-full rounded-lg px-3 py-2.5 text-[14px]" required maxLength={120} />
            </div>
            <div>
              <label className="text-[10px] font-bold uppercase tracking-[0.15em] text-[var(--color-text-muted)] block mb-1.5">Description</label>
              <textarea value={editDescription} onChange={(e) => setEditDescription(e.target.value)} className="input-base focus-ring w-full rounded-lg px-3 py-2.5 text-[14px] min-h-[80px] resize-none" placeholder="Optional" />
            </div>
            <div>
              <label className="text-[10px] font-bold uppercase tracking-[0.15em] text-[var(--color-text-muted)] block mb-1.5">Status</label>
              <select value={editStatus} onChange={(e) => setEditStatus(e.target.value)} className="input-base focus-ring w-full rounded-lg px-3 py-2.5 text-[14px]">
                <option value="active">Active</option>
                <option value="paused">Paused</option>
                <option value="archived">Archived</option>
                <option value="closed">Closed</option>
              </select>
            </div>
            {editError && <div className="text-[13px] text-[var(--color-primary)]">{editError}</div>}
            <div className="flex gap-2 pt-1">
              <button type="submit" disabled={editSaving} className="h-9 px-4 rounded-lg bg-[var(--color-primary)] text-white text-[13px] font-semibold hover:opacity-90 disabled:opacity-50 transition-colors">{editSaving ? "Saving..." : "Save"}</button>
              <button type="button" onClick={() => setEditingProject(false)} className="h-9 px-4 rounded-lg border border-[var(--color-border)] text-[var(--color-text)] text-[13px] font-medium hover:bg-[var(--color-bg)] transition-colors">Cancel</button>
            </div>
          </form>
        </div>
      )}

      {/* Rubrics */}
      <div>
        <div className="flex items-center justify-between mb-4">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[var(--color-text-muted)] mb-1">Evaluation</p>
            <h2 className="text-[15px] font-bold text-[var(--color-text)]">Rubric Criteria</h2>
          </div>
          <Link href={`/dashboard/projects/${projectId}/rubrics`} className="h-8 px-3 rounded-lg border border-[var(--color-border)] text-[var(--color-text)] text-[12px] font-medium hover:border-[var(--color-primary)]/30 hover:text-[var(--color-primary)] transition-colors inline-flex items-center gap-1.5">
            <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M16.862 4.487l1.687-1.688a1.875 1.875 0 112.652 2.652L10.582 16.07a4.5 4.5 0 01-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 011.13-1.897l8.932-8.931z" /></svg>
            Edit
          </Link>
        </div>
        {overview?.rubrics?.length ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {overview.rubrics.map((rubric) => (
              <div key={rubric.id} className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4 hover:border-[var(--color-primary)]/20 transition-colors duration-200">
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <h3 className="text-[14px] font-semibold text-[var(--color-text)] truncate">{rubric.title}</h3>
                  <span className="shrink-0 text-[10px] font-bold text-[var(--color-primary)] bg-[var(--color-primary)]/10 border border-[var(--color-primary)]/20 px-2 py-0.5 rounded-md">{rubric.weight}%</span>
                </div>
                <p className="text-[12px] text-[var(--color-text-muted)] leading-relaxed line-clamp-2">{rubric.description || "No description"}</p>
              </div>
            ))}
          </div>
        ) : (
          <div className="rounded-xl border border-dashed border-[var(--color-border)] bg-[var(--color-surface)] p-8 text-center">
            <p className="text-[13px] text-[var(--color-text-muted)] font-medium">No rubrics configured.</p>
            <Link href={`/dashboard/projects/${projectId}/rubrics`} className="text-[12px] text-[var(--color-primary)] font-semibold hover:underline mt-1 inline-block">Set up rubrics</Link>
          </div>
        )}
      </div>

      {/* Videos */}
      <div>
        <div className="flex items-center justify-between mb-4">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[var(--color-text-muted)] mb-1">Submissions</p>
            <h2 className="text-[15px] font-bold text-[var(--color-text)]">Videos</h2>
          </div>
          <div className="flex items-center gap-2">
            <Link href={`/dashboard/projects/${projectId}/assign-videos`} className="h-8 px-3 rounded-lg bg-[var(--color-primary)] text-white text-[12px] font-semibold hover:opacity-90 transition-colors inline-flex items-center">Assign</Link>
            <Link href={`/dashboard/projects/${projectId}/videos`} className="h-8 px-3 rounded-lg border border-[var(--color-border)] text-[var(--color-text)] text-[12px] font-medium hover:border-[var(--color-primary)]/30 transition-colors inline-flex items-center">View all</Link>
          </div>
        </div>
        {overview?.videosPreview?.length ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {overview.videosPreview.map((video) => (
              <VideoPlayerCard key={video.id} title={video.title} status={video.status} playbackUrl={video.playbackUrl} />
            ))}
          </div>
        ) : (
          <div className="rounded-xl border border-dashed border-[var(--color-border)] bg-[var(--color-surface)] p-8 text-center">
            <p className="text-[13px] text-[var(--color-text-muted)] font-medium">No videos submitted yet.</p>
          </div>
        )}
      </div>

      {/* Evaluators */}
      <div>
        <div className="flex items-center justify-between mb-4">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[var(--color-text-muted)] mb-1">Team</p>
            <h2 className="text-[15px] font-bold text-[var(--color-text)]">Assigned Evaluators</h2>
          </div>
          <button onClick={openAssignEvaluator} className="h-8 px-3 rounded-lg bg-[var(--color-primary)] text-white text-[12px] font-semibold hover:opacity-90 transition-colors inline-flex items-center gap-1.5">
            <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M12 5v14m-7-7h14" /></svg>
            Assign
          </button>
        </div>
        {overview?.evaluators?.length ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2">
            {overview.evaluators.map((evaluator) => (
              <div key={evaluator.id} className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-3 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-[13px] font-semibold text-[var(--color-text)] truncate">{evaluator.name || evaluator.email}</div>
                  <div className="text-[11px] text-[var(--color-text-muted)] truncate">{evaluator.email}</div>
                </div>
                <button onClick={() => removeEvaluator(evaluator.id)} className="shrink-0 h-7 w-7 rounded-md flex items-center justify-center text-[var(--color-text-muted)] hover:text-[var(--color-primary)] hover:bg-[var(--color-primary)]/10 transition-colors" aria-label="Remove evaluator">
                  <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6M10 11v6M14 11v6" /></svg>
                </button>
              </div>
            ))}
          </div>
        ) : (
          <div className="rounded-xl border border-dashed border-[var(--color-border)] bg-[var(--color-surface)] p-8 text-center">
            <p className="text-[13px] text-[var(--color-text-muted)] font-medium">No evaluators assigned.</p>
          </div>
        )}
        {evaluatorActionError && <div className="mt-2 text-[12px] text-[var(--color-primary)]">{evaluatorActionError}</div>}
        {evaluatorActionSuccess && <div className="mt-2 text-[12px] text-emerald-400">{evaluatorActionSuccess}</div>}

        {showAssign && (
          <form onSubmit={assignEvaluator} className="mt-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4 space-y-3">
            <div className="flex gap-4 text-[13px]">
              <label className="flex items-center gap-1.5 cursor-pointer"><input type="radio" checked={assignMode === "existing"} onChange={() => setAssignMode("existing")} />Existing</label>
              <label className="flex items-center gap-1.5 cursor-pointer"><input type="radio" checked={assignMode === "new"} onChange={() => setAssignMode("new")} />New</label>
            </div>
            {assignMode === "existing" ? (
              <select className="input-base focus-ring w-full rounded-lg px-3 py-2 text-[13px]" value={evaluatorId} onChange={(e) => setEvaluatorId(e.target.value ? Number(e.target.value) : "")} required>
                {availableEvaluators.map((ev) => (<option key={ev.id} value={ev.id}>{ev.name || ev.email} ({ev.email})</option>))}
              </select>
            ) : (
              <div className="space-y-2">
                <input className="input-base focus-ring w-full rounded-lg px-3 py-2 text-[13px]" type="email" placeholder="Email" value={evaluatorEmail} onChange={(e) => setEvaluatorEmail(e.target.value)} required />
                <input className="input-base focus-ring w-full rounded-lg px-3 py-2 text-[13px]" type="text" placeholder="Name (optional)" value={evaluatorName} onChange={(e) => setEvaluatorName(e.target.value)} />
              </div>
            )}
            {assignError && <div className="text-[12px] text-[var(--color-primary)]">{assignError}</div>}
            {assignSuccess && <div className="text-[12px] text-emerald-400">{assignSuccess}</div>}
            <div className="flex gap-2 pt-1">
              <button type="submit" className="h-8 px-4 rounded-lg bg-[var(--color-primary)] text-white text-[12px] font-semibold hover:opacity-90 transition-colors">Save</button>
              <button type="button" onClick={() => setShowAssign(false)} className="h-8 px-4 rounded-lg border border-[var(--color-border)] text-[var(--color-text)] text-[12px] font-medium hover:bg-[var(--color-bg)] transition-colors">Cancel</button>
            </div>
          </form>
        )}
      </div>

      {/* Form Preview */}
      <div>
        <div className="flex items-center justify-between mb-4">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[var(--color-text-muted)] mb-1">Application</p>
            <h2 className="text-[15px] font-bold text-[var(--color-text)]">Submitter Form</h2>
          </div>
          <Link href={`/dashboard/projects/${projectId}/form`} className="h-8 px-3 rounded-lg border border-[var(--color-border)] text-[var(--color-text)] text-[12px] font-medium hover:border-[var(--color-primary)]/30 hover:text-[var(--color-primary)] transition-colors inline-flex items-center gap-1.5">
            <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M16.862 4.487l1.687-1.688a1.875 1.875 0 112.652 2.652L10.582 16.07a4.5 4.5 0 01-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 011.13-1.897l8.932-8.931z" /></svg>
            Edit
          </Link>
        </div>
        {overview?.formFields?.length ? (
          <div className="space-y-1.5">
            {overview.formFields.map((field, idx) => (
              <div key={`${field.label}-${idx}`} className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-2.5 flex items-center justify-between gap-3">
                <span className="text-[13px] text-[var(--color-text)] font-medium">{field.label || "Untitled field"}</span>
                <span className="text-[11px] text-[var(--color-text-muted)] shrink-0">
                  {field.type}{field.required ? " · Required" : ""}{field.type === "attachment" && field.attachmentTypes?.length ? ` · ${field.attachmentTypes.join(", ")}` : ""}
                </span>
              </div>
            ))}
          </div>
        ) : (
          <div className="rounded-xl border border-dashed border-[var(--color-border)] bg-[var(--color-surface)] p-8 text-center">
            <p className="text-[13px] text-[var(--color-text-muted)] font-medium">No form fields configured.</p>
            <Link href={`/dashboard/projects/${projectId}/form`} className="text-[12px] text-[var(--color-primary)] font-semibold hover:underline mt-1 inline-block">Set up form</Link>
          </div>
        )}
      </div>

      {/* Danger zone */}
      <div className="rounded-xl border border-rose-900/30 bg-rose-950/10 p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-[13px] font-bold text-rose-400">Danger Zone</h2>
          <p className="text-[11px] text-[var(--color-text-muted)] mt-0.5 max-w-md">Deleting this project is permanent. All submissions, rubrics, and data will be lost.</p>
        </div>
        <button onClick={() => { setDeleteConfirmText(""); setShowDeleteDialog(true); }} className="shrink-0 h-8 px-4 rounded-lg bg-rose-900/40 border border-rose-800/60 text-rose-400 text-[12px] font-semibold hover:bg-rose-900/70 transition-colors">
          Delete Project
        </button>
      </div>

      {/* Delete dialog */}
      {showDeleteDialog && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6 w-full max-w-md shadow-[var(--shadow-card)]">
            <div className="flex items-center gap-3 mb-4">
              <div className="h-10 w-10 rounded-full bg-rose-900/30 border border-rose-800/60 flex items-center justify-center shrink-0">
                <svg className="h-5 w-5 text-rose-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z" /></svg>
              </div>
              <div>
                <h3 className="text-[15px] font-bold">Delete Project</h3>
                <p className="text-[12px] text-[var(--color-text-muted)]">This cannot be undone.</p>
              </div>
            </div>
            <p className="text-[13px] text-[var(--color-text-muted)] mb-4">Type <span className="font-bold text-[var(--color-text)]">{overview?.project?.name}</span> to confirm:</p>
            <input type="text" value={deleteConfirmText} onChange={(e) => setDeleteConfirmText(e.target.value)} placeholder={overview?.project?.name} className="input-base focus-ring w-full rounded-lg px-3 py-2.5 text-[14px] mb-3" />
            {deleteError && <div className="text-[13px] text-[var(--color-primary)] mb-3">{deleteError}</div>}
            <div className="flex gap-2">
              <button onClick={deleteProject} disabled={deleteConfirmText !== overview?.project?.name || deleteLoading} className="h-9 px-4 rounded-lg bg-rose-700 text-white text-[13px] font-semibold hover:bg-rose-600 disabled:opacity-40 disabled:cursor-not-allowed transition-colors">{deleteLoading ? "Deleting..." : "Delete permanently"}</button>
              <button onClick={() => { setShowDeleteDialog(false); setDeleteConfirmText(""); setDeleteError(""); }} className="h-9 px-4 rounded-lg border border-[var(--color-border)] text-[var(--color-text)] text-[13px] font-medium hover:bg-[var(--color-bg)] transition-colors">Cancel</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
