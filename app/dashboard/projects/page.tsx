"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import { WORKER_API_BASE_URL } from "../../lib/api";

type AdminProject = {
  id: number;
  name: string;
  description: string | null;
  status: string;
  createdAt: string;
  submissionsCount: number;
  evaluatorsCount: number;
};

type EvaluatorProject = {
  id: number;
  name: string;
  totalAssignedVideos: number;
  pendingVideos: number;
  reviewedVideos: number;
};

type ErrorPayload = { error?: string };
type ProfileResponse = { user?: { role?: string } } & ErrorPayload;
type ProjectsResponse = {
  projects?: AdminProject[];
  summary?: { totalProjects?: number; activeProjects?: number };
} & ErrorPayload;
type EvaluatorProjectsResponse = { projects?: EvaluatorProject[] } & ErrorPayload;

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

export default function ProjectsPage() {
  const [role, setRole] = useState<string>("");
  const [loadingRole, setLoadingRole] = useState(true);

  useEffect(() => {
    async function loadRole() {
      try {
        const res = await fetch(`${WORKER_API_BASE_URL}/api/user/profile`, {
          method: "GET",
          credentials: "include",
        });
        const payload = (await res.json()) as ProfileResponse;
        if (res.ok) setRole(payload.user?.role || "");
      } finally {
        setLoadingRole(false);
      }
    }
    loadRole();
  }, []);

  if (loadingRole) {
    return (
      <div className="space-y-3">
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] h-40 animate-pulse" />
        ))}
      </div>
    );
  }

  if (role === "reviewer" || role === "evaluator") {
    return <EvaluatorProjectsSection />;
  }

  return <AdminProjectsSection />;
}

function AdminProjectsSection() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [projects, setProjects] = useState<AdminProject[]>([]);
  const [totalProjects, setTotalProjects] = useState(0);
  const [activeProjects, setActiveProjects] = useState(0);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<AdminProject | null>(null);
  const [deleteConfirmText, setDeleteConfirmText] = useState("");
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  function formatProjectDate(createdAt: string) {
    const date = new Date(createdAt);
    if (Number.isNaN(date.getTime())) return createdAt;
    return date.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
  }

  async function loadProjects() {
    setLoading(true);
    setError("");
    try {
      const res = await fetch(`${WORKER_API_BASE_URL}/api/projects`, {
        method: "GET",
        credentials: "include",
      });
      const payload = (await res.json()) as ProjectsResponse;
      if (!res.ok) throw new Error(getApiError(payload, "Failed to load projects"));
      setProjects(payload.projects || []);
      setTotalProjects(payload.summary?.totalProjects || 0);
      setActiveProjects(payload.summary?.activeProjects || 0);
    } catch (e: any) {
      setError(e.message || "Failed to load projects");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadProjects();
  }, []);

  async function createProject(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setSuccess("");
    try {
      const res = await fetch(`${WORKER_API_BASE_URL}/api/projects/create`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ name, description }),
      });
      const payload = (await res.json()) as ErrorPayload;
      if (!res.ok) throw new Error(getApiError(payload, "Failed to create project"));
      setSuccess("Project created.");
      setName("");
      setDescription("");
      setShowCreateForm(false);
      await loadProjects();
    } catch (e: any) {
      setError(e.message || "Failed to create project");
    }
  }

  async function deleteProject() {
    if (!deleteTarget || deleteConfirmText !== deleteTarget.name) return;
    setDeleteError("");
    setDeleteLoading(true);
    try {
      const res = await fetch(`${WORKER_API_BASE_URL}/api/projects/${deleteTarget.id}`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
      });
      const data = (await res.json()) as ErrorPayload;
      if (!res.ok) throw new Error(getApiError(data, "Failed to delete project"));
      setDeleteTarget(null);
      setDeleteConfirmText("");
      await loadProjects();
    } catch (e: any) {
      setDeleteError(e.message || "Failed to delete project");
      setDeleteLoading(false);
    }
  }

  return (
    <div className="animate-fade-in-up opacity-0 space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[var(--color-text-muted)] mb-2">
            Manage
          </p>
          <h1 className="text-2xl font-bold tracking-tight text-[var(--color-text)]">Projects</h1>
        </div>
        <button
          type="button"
          onClick={() => setShowCreateForm((prev) => !prev)}
          className="h-10 px-5 rounded-xl bg-[var(--color-primary)] text-white text-[13px] font-bold tracking-wide hover:opacity-90 transition-all duration-200"
        >
          {showCreateForm ? "Close" : "+ New Project"}
        </button>
      </div>

      {/* Stats bar */}
      <div className="flex items-center gap-6 text-[13px]">
        <span className="font-semibold text-[var(--color-text)]">
          {totalProjects} <span className="text-[var(--color-text-muted)] font-normal">total</span>
        </span>
        <span className="text-[var(--color-border)]">·</span>
        <span className="font-semibold text-[var(--color-text)]">
          {activeProjects} <span className="text-[var(--color-text-muted)] font-normal">active</span>
        </span>
      </div>

      {/* Create form */}
      {showCreateForm && (
        <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5">
          <h2 className="text-[13px] font-bold text-[var(--color-text)] mb-4">Create Project</h2>
          <form onSubmit={createProject} className="space-y-3">
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="input-base focus-ring w-full rounded-lg px-3 py-2.5 text-[14px]"
              placeholder="Project name"
              required
            />
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="input-base focus-ring w-full rounded-lg px-3 py-2.5 text-[14px] min-h-[80px] resize-none"
              placeholder="Project description (optional)"
            />
            <div className="flex gap-2">
              <button type="submit" className="h-9 px-4 rounded-lg bg-[var(--color-primary)] text-white text-[13px] font-semibold hover:opacity-90 transition-colors">
                Create
              </button>
              <button type="button" onClick={() => setShowCreateForm(false)} className="h-9 px-4 rounded-lg border border-[var(--color-border)] text-[var(--color-text)] text-[13px] font-medium hover:bg-[var(--color-bg)] transition-colors">
                Cancel
              </button>
            </div>
          </form>
          {error && <div className="mt-3 text-[13px] text-[var(--color-primary)]">{error}</div>}
          {success && <div className="mt-3 text-[13px] text-emerald-400">{success}</div>}
        </div>
      )}

      {/* Project cards */}
      {loading && (
        <div className="grid grid-cols-1 gap-4">
          {Array.from({ length: 2 }).map((_, i) => (
            <div key={i} className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] h-40 animate-pulse" />
          ))}
        </div>
      )}

      {!loading && projects.length === 0 && (
        <div className="rounded-xl border border-dashed border-[var(--color-border)] bg-[var(--color-surface)] p-12 text-center">
          <p className="text-[14px] text-[var(--color-text-muted)] font-medium">No projects yet.</p>
          <p className="text-[12px] text-[var(--color-text-muted)] mt-1">Create your first project to get started.</p>
        </div>
      )}

      {!loading && projects.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {projects.map((project) => (
            <Link
              key={project.id}
              href={`/dashboard/projects/${project.id}`}
              className="group rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] overflow-hidden hover:border-[var(--color-primary)]/30 transition-all duration-200 flex flex-col sm:flex-row"
            >
              {/* Details — left */}
              <div className="flex-1 p-5 flex flex-col justify-center min-w-0">
                <div className="flex items-center gap-3 mb-1">
                  <h3 className="text-[16px] font-bold text-[var(--color-text)] tracking-tight group-hover:text-[var(--color-primary)] transition-colors">
                    {project.name}
                  </h3>
                  <span className={`text-[9px] font-bold uppercase tracking-[0.15em] px-2 py-0.5 rounded-full border shrink-0 ${
                    project.status === "active"
                      ? "bg-emerald-900/20 text-emerald-400 border-emerald-800/40"
                      : "bg-[var(--color-bg)]/60 text-[var(--color-text-muted)] border-[var(--color-border)]"
                  }`}>
                    {project.status || "active"}
                  </span>
                </div>
                {project.description && (
                  <p className="mt-1.5 text-[13px] text-[var(--color-text-muted)] leading-relaxed line-clamp-2">
                    {project.description}
                  </p>
                )}

                <div className="mt-4 flex items-center gap-5">
                  <div>
                    <div className="text-lg font-bold text-[var(--color-text)] tabular-nums leading-none">
                      {project.submissionsCount || 0}
                    </div>
                    <div className="text-[10px] text-[var(--color-text-muted)] font-semibold uppercase tracking-[0.1em] mt-0.5">
                      Submissions
                    </div>
                  </div>
                  <div className="h-6 w-px bg-[var(--color-border)]" />
                  <div>
                    <div className="text-lg font-bold text-[var(--color-text)] tabular-nums leading-none">
                      {project.evaluatorsCount || 0}
                    </div>
                    <div className="text-[10px] text-[var(--color-text-muted)] font-semibold uppercase tracking-[0.1em] mt-0.5">
                      Evaluators
                    </div>
                  </div>
                  <div className="h-6 w-px bg-[var(--color-border)]" />
                  <div>
                    <div className="text-[11px] text-[var(--color-text-muted)] font-semibold uppercase tracking-[0.1em]">
                      Created
                    </div>
                    <div className="text-[13px] text-[var(--color-text)] font-medium mt-0.5">
                      {formatProjectDate(project.createdAt)}
                    </div>
                  </div>
                </div>
              </div>

              {/* Image — right, square */}
              <div className="relative sm:w-40 sm:min-h-full shrink-0 aspect-square sm:aspect-auto bg-[var(--color-bg)] flex items-center justify-center p-4">
                <Image
                  src="/ycl-placeholder.png"
                  alt=""
                  width={128}
                  height={128}
                  className="object-contain opacity-60 group-hover:opacity-75 transition-opacity duration-500"
                />
              </div>

              {/* Delete button */}
              <button
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setDeleteTarget(project);
                  setDeleteConfirmText("");
                  setDeleteError("");
                }}
                className="absolute top-3 left-3 opacity-0 group-hover:opacity-100 transition-opacity rounded-lg bg-rose-900/60 border border-rose-800/60 p-1.5 text-rose-400 hover:bg-rose-900/90 z-10"
                title="Delete project"
              >
                <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M14.74 9l-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 01-2.244 2.077H8.084a2.25 2.25 0 01-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 00-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 013.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 00-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.167 48.167 0 00-7.5 0" />
                </svg>
              </button>
            </Link>
          ))}
        </div>
      )}

      {/* Delete confirmation dialog */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6 w-full max-w-md shadow-[var(--shadow-card)]">
            <div className="flex items-center gap-3 mb-4">
              <div className="h-10 w-10 rounded-full bg-rose-900/30 border border-rose-800/60 flex items-center justify-center shrink-0">
                <svg className="h-5 w-5 text-rose-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z" />
                </svg>
              </div>
              <div>
                <h3 className="text-[15px] font-bold">Delete Project</h3>
                <p className="text-[12px] text-[var(--color-text-muted)]">This action cannot be undone.</p>
              </div>
            </div>
            <p className="text-[13px] text-[var(--color-text-muted)] mb-4">
              Type <span className="font-bold text-[var(--color-text)]">{deleteTarget.name}</span> to confirm:
            </p>
            <input
              type="text"
              value={deleteConfirmText}
              onChange={(e) => setDeleteConfirmText(e.target.value)}
              placeholder={deleteTarget.name}
              className="input-base focus-ring w-full rounded-lg px-3 py-2.5 text-[14px] mb-3"
            />
            {deleteError && <div className="text-[13px] text-[var(--color-primary)] mb-3">{deleteError}</div>}
            <div className="flex gap-2">
              <button
                onClick={deleteProject}
                disabled={deleteConfirmText !== deleteTarget.name || deleteLoading}
                className="h-9 px-4 rounded-lg bg-rose-700 text-white text-[13px] font-semibold hover:bg-rose-600 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              >
                {deleteLoading ? "Deleting..." : "Delete permanently"}
              </button>
              <button
                onClick={() => { setDeleteTarget(null); setDeleteConfirmText(""); setDeleteError(""); }}
                className="h-9 px-4 rounded-lg border border-[var(--color-border)] text-[var(--color-text)] text-[13px] font-medium hover:bg-[var(--color-bg)] transition-colors"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function EvaluatorProjectsSection() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [projects, setProjects] = useState<EvaluatorProject[]>([]);

  const summary = useMemo(() => {
    return projects.reduce(
      (acc, project) => {
        acc.assigned += project.totalAssignedVideos || 0;
        acc.pending += project.pendingVideos || 0;
        acc.reviewed += project.reviewedVideos || 0;
        return acc;
      },
      { assigned: 0, pending: 0, reviewed: 0 }
    );
  }, [projects]);

  useEffect(() => {
    async function load() {
      try {
        const res = await fetch(`${WORKER_API_BASE_URL}/api/evaluator/projects`, {
          method: "GET",
          credentials: "include",
        });
        const payload = (await res.json()) as EvaluatorProjectsResponse;
        if (!res.ok) throw new Error(getApiError(payload, "Failed to load projects"));
        setProjects(payload.projects || []);
      } catch (e: any) {
        setError(e.message || "Failed to load projects");
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  return (
    <div className="animate-fade-in-up opacity-0 space-y-6">
      <div>
        <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[var(--color-text-muted)] mb-2">
          Evaluator
        </p>
        <h1 className="text-2xl font-bold tracking-tight text-[var(--color-text)]">My Projects</h1>
      </div>

      {loading && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] h-24 animate-pulse" />
          ))}
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-[var(--color-primary)]/20 bg-[var(--color-primary)]/5 p-5 text-[13px] text-[var(--color-primary)] font-medium">
          {error}
        </div>
      )}

      {!loading && !error && projects.length === 0 && (
        <div className="rounded-xl border border-dashed border-[var(--color-border)] bg-[var(--color-surface)] p-12 text-center">
          <p className="text-[14px] text-[var(--color-text-muted)] font-medium">No assigned projects yet.</p>
        </div>
      )}

      {!loading && !error && projects.length > 0 && (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              { label: "Projects", value: projects.length },
              { label: "Assigned", value: summary.assigned },
              { label: "Pending", value: summary.pending },
              { label: "Reviewed", value: summary.reviewed },
            ].map((s) => (
              <div key={s.label} className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4">
                <div className="text-[11px] font-bold uppercase tracking-[0.15em] text-[var(--color-text-muted)] mb-1.5">
                  {s.label}
                </div>
                <div className="text-2xl font-bold text-[var(--color-text)] tabular-nums">{s.value}</div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-4">
            {projects.map((project) => (
              <div key={project.id} className="group rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] overflow-hidden hover:border-[var(--color-primary)]/30 transition-all duration-200 flex flex-col sm:flex-row">
                {/* Details — left */}
                <div className="flex-1 p-5 flex flex-col justify-center min-w-0">
                  <div className="flex items-center gap-3 mb-1">
                    <h3 className="text-[16px] font-bold text-[var(--color-text)] tracking-tight group-hover:text-[var(--color-primary)] transition-colors">
                      {project.name}
                    </h3>
                    <Link
                      href="/dashboard/review-queue"
                      className="h-7 px-2.5 rounded-md border border-[var(--color-primary)]/30 bg-[var(--color-primary)]/10 text-[var(--color-primary)] text-[10px] font-bold hover:bg-[var(--color-primary)]/20 transition-colors inline-flex items-center"
                    >
                      Queue
                    </Link>
                  </div>

                  <div className="mt-4 flex items-center gap-5">
                    <div>
                      <div className="text-lg font-bold text-[var(--color-text)] tabular-nums leading-none">
                        {project.totalAssignedVideos || 0}
                      </div>
                      <div className="text-[10px] text-[var(--color-text-muted)] font-semibold uppercase tracking-[0.1em] mt-0.5">
                        Assigned
                      </div>
                    </div>
                    <div className="h-6 w-px bg-[var(--color-border)]" />
                    <div>
                      <div className="text-lg font-bold text-[var(--color-text)] tabular-nums leading-none">
                        {project.pendingVideos || 0}
                      </div>
                      <div className="text-[10px] text-[var(--color-text-muted)] font-semibold uppercase tracking-[0.1em] mt-0.5">
                        Pending
                      </div>
                    </div>
                    <div className="h-6 w-px bg-[var(--color-border)]" />
                    <div>
                      <div className="text-lg font-bold text-[var(--color-text)] tabular-nums leading-none">
                        {project.reviewedVideos || 0}
                      </div>
                      <div className="text-[10px] text-[var(--color-text-muted)] font-semibold uppercase tracking-[0.1em] mt-0.5">
                        Reviewed
                      </div>
                    </div>
                  </div>
                </div>

                {/* Image — right */}
                <div className="relative sm:w-40 sm:min-h-full shrink-0 aspect-square sm:aspect-auto bg-[var(--color-bg)] flex items-center justify-center p-4">
                  <Image src="/ycl-placeholder.png" alt="" width={128} height={128} className="object-contain opacity-50 group-hover:opacity-65 transition-opacity duration-500" />
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
