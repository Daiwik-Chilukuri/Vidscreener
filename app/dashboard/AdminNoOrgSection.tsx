"use client";

import CreateOrganizationForm from "./CreateOrganizationForm";

export default function AdminNoOrgSection({ user }: { user: any }) {
  return (
    <div className="animate-fade-in-up opacity-0 space-y-6">
      <div>
        <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[var(--color-text-muted)] mb-2">Setup</p>
        <h1 className="text-2xl font-bold tracking-tight text-[var(--color-text)]">Organization Setup</h1>
        <p className="mt-2 text-[14px] text-[var(--color-text-muted)] max-w-lg">
          Welcome, {user?.name || user?.email}. You are not part of any organization yet. Create one or ask a superadmin to add you.
        </p>
      </div>
      <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6">
        <CreateOrganizationForm />
      </div>
    </div>
  );
}
