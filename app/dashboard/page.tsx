import Link from "next/link";
import { redirect } from "next/navigation";
import AdminSnapshot from "./AdminSnapshot";
import EvaluatorSnapshot from "./EvaluatorSnapshot";
import CreateOrganizationForm from "./CreateOrganizationForm";
import { getDashboardContext } from "./data";

export default async function DashboardPage() {
  const { user, organization } = await getDashboardContext();
  if (!user) return null;

  if (user.role === "submitter") {
    redirect("/dashboard/submitter/applications");
  }

  if (user.role === "admin" && !organization) {
    return (
      <div className="animate-fade-in-up opacity-0">
        <div className="mb-6">
          <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[var(--color-primary)] mb-2">
            Setup Required
          </p>
          <h1 className="text-2xl font-bold tracking-tight text-[var(--color-text)]">
            Welcome{user.name ? `, ${user.name.split(" ")[0]}` : ""}
          </h1>
          <p className="mt-2 text-[14px] text-[var(--color-text-muted)] max-w-lg">
            Create or join an organization to start using VidScreener.
          </p>
        </div>
        <CreateOrganizationForm />
      </div>
    );
  }

  if (user.role === "reviewer" || user.role === "evaluator") {
    return (
      <div className="animate-fade-in-up opacity-0 space-y-6">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[var(--color-text-muted)] mb-2">
            Evaluator
          </p>
          <h1 className="text-2xl font-bold tracking-tight text-[var(--color-text)]">
            Dashboard
          </h1>
          <p className="mt-1 text-[14px] text-[var(--color-text-muted)] max-w-xl">
            Review assigned videos with rubric guidance and AI-supported timestamp evidence.
          </p>
        </div>

        <EvaluatorSnapshot />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Link
            href="/dashboard/review-queue"
            className="group rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 hover:border-[var(--color-primary)]/30 transition-colors duration-200"
          >
            <div className="text-[var(--color-primary)]/60 group-hover:text-[var(--color-primary)] transition-colors mb-3">
              <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                <path d="m3 17 2 2 4-4m-6-8 2 2 4-4m4 2h8m-8 6h8m-8 6h8" />
              </svg>
            </div>
            <h3 className="text-[15px] font-bold text-[var(--color-text)]">Open Review Queue</h3>
            <p className="mt-1 text-[13px] text-[var(--color-text-muted)]">
              Prioritize pending videos and complete evaluations.
            </p>
          </Link>
          <Link
            href="/dashboard/projects"
            className="group rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 hover:border-[var(--color-primary)]/30 transition-colors duration-200"
          >
            <div className="text-[var(--color-primary)]/60 group-hover:text-[var(--color-primary)] transition-colors mb-3">
              <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                <path d="M3 7a2 2 0 0 1 2-2h5l2 2h7a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7Z" />
              </svg>
            </div>
            <h3 className="text-[15px] font-bold text-[var(--color-text)]">Assigned Projects</h3>
            <p className="mt-1 text-[13px] text-[var(--color-text-muted)]">
              Track workload and project-wise progress.
            </p>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="animate-fade-in-up opacity-0 space-y-6">
      {/* Welcome header */}
      <div>
        <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[var(--color-text-muted)] mb-2">
          {organization?.name || "Dashboard"}
        </p>
        <h1 className="text-2xl font-bold tracking-tight text-[var(--color-text)]">
          Welcome back{user.name ? `, ${user.name.split(" ")[0]}` : ""}
        </h1>
      </div>

      {/* Stats */}
      <AdminSnapshot />

      {/* Quick actions */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {[
          {
            label: "Create Project",
            desc: "Set up a new evaluation project with rubrics and forms.",
            href: "/dashboard/projects",
            icon: (
              <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                <rect x="3" y="3" width="18" height="18" rx="3" />
                <path d="M12 8v8M8 12h8" />
              </svg>
            ),
          },
          {
            label: "Manage Evaluators",
            desc: "Invite evaluators and assign them to projects.",
            href: "/dashboard/evaluators",
            icon: (
              <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="9" cy="7" r="3" />
                <path d="M3 21v-2a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v2" />
                <circle cx="18" cy="8" r="2" />
                <path d="M21 21v-2a3 3 0 0 0-3-3" />
                <path d="M15 3.5a3 3 0 0 1 0 5" />
              </svg>
            ),
          },
          {
            label: "Browse Videos",
            desc: "View and track all submitted video responses.",
            href: "/dashboard/videos",
            icon: (
              <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                <rect x="2" y="4" width="20" height="16" rx="3" />
                <polygon points="10,8 17,12 10,16" />
              </svg>
            ),
          },
        ].map((action) => (
          <Link
            key={action.label}
            href={action.href}
            className="group rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 hover:border-[var(--color-primary)]/30 transition-colors duration-200"
          >
            <div className="text-[var(--color-primary)]/60 group-hover:text-[var(--color-primary)] transition-colors mb-3">
              {action.icon}
            </div>
            <h3 className="text-[15px] font-bold text-[var(--color-text)] group-hover:text-[var(--color-primary)] transition-colors">
              {action.label}
            </h3>
            <p className="mt-1 text-[13px] text-[var(--color-text-muted)]">{action.desc}</p>
          </Link>
        ))}
      </div>
    </div>
  );
}
