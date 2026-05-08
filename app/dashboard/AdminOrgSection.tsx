"use client";

import { useEffect, useMemo, useState } from "react";
import { WORKER_API_BASE_URL } from "../lib/api";

type AdminUser = { id: number; email: string; name: string; phone: string | null; isSuperAdmin: boolean };
type AdminPayload = { organization: { id: number; name: string; superAdminUserId: number }; isSuperAdmin: boolean; admins: AdminUser[] };
type ErrorPayload = { error?: string };

function getApiError(payload: unknown, fallback: string) {
  if (payload && typeof payload === "object" && "error" in payload && typeof (payload as { error?: unknown }).error === "string") {
    return (payload as { error: string }).error;
  }
  return fallback;
}

export default function AdminOrgSection({ user }: { user: any }) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [data, setData] = useState<AdminPayload | null>(null);
  const [renameName, setRenameName] = useState("");
  const [newAdminEmail, setNewAdminEmail] = useState("");
  const [newAdminName, setNewAdminName] = useState("");
  const [newAdminPassword, setNewAdminPassword] = useState("");
  const [transferUserId, setTransferUserId] = useState<number | "">("");

  const otherAdmins = useMemo(() => (data?.admins || []).filter((admin) => admin.id !== user.id), [data, user.id]);

  async function fetchAdmins() {
    setLoading(true); setError("");
    try {
      const res = await fetch(`${WORKER_API_BASE_URL}/api/organization/admins`, { method: "GET", credentials: "include" });
      const payload = (await res.json()) as AdminPayload & ErrorPayload;
      if (!res.ok) throw new Error(getApiError(payload, "Failed to load admins"));
      setData(payload);
      setRenameName(payload.organization?.name || "");
      if (payload.admins?.length > 1) { const c = payload.admins.find((a: AdminUser) => a.id !== user.id); setTransferUserId(c?.id ?? ""); }
    } catch (e: any) { setError(e.message || "Failed to load admin data"); }
    finally { setLoading(false); }
  }

  useEffect(() => { fetchAdmins(); }, []);

  async function submitRename(e: React.FormEvent) { e.preventDefault(); setError(""); setSuccess(""); try {
    const res = await fetch(`${WORKER_API_BASE_URL}/api/organization/rename`, { method: "POST", headers: { "Content-Type": "application/json" }, credentials: "include", body: JSON.stringify({ name: renameName }) });
    const payload = (await res.json()) as ErrorPayload;
    if (!res.ok) throw new Error(getApiError(payload, "Rename failed"));
    setSuccess("Organization renamed."); await fetchAdmins();
  } catch (e: any) { setError(e.message || "Rename failed"); }}

  async function submitAddAdmin(e: React.FormEvent) { e.preventDefault(); setError(""); setSuccess(""); try {
    const res = await fetch(`${WORKER_API_BASE_URL}/api/organization/admins/add`, { method: "POST", headers: { "Content-Type": "application/json" }, credentials: "include", body: JSON.stringify({ email: newAdminEmail, name: newAdminName, password: newAdminPassword, phone: null }) });
    const payload = (await res.json()) as ErrorPayload;
    if (!res.ok) throw new Error(getApiError(payload, "Failed to add admin"));
    setSuccess("Admin added."); setNewAdminEmail(""); setNewAdminName(""); setNewAdminPassword(""); await fetchAdmins();
  } catch (e: any) { setError(e.message || "Failed to add admin"); }}

  async function removeAdmin(adminUserId: number) { setError(""); setSuccess(""); try {
    const res = await fetch(`${WORKER_API_BASE_URL}/api/organization/admins/remove`, { method: "POST", headers: { "Content-Type": "application/json" }, credentials: "include", body: JSON.stringify({ adminUserId }) });
    const payload = (await res.json()) as ErrorPayload;
    if (!res.ok) throw new Error(getApiError(payload, "Failed to remove admin"));
    setSuccess("Admin removed."); await fetchAdmins();
  } catch (e: any) { setError(e.message || "Failed to remove admin"); }}

  async function transferSuperadmin(e: React.FormEvent) { e.preventDefault(); setError(""); setSuccess(""); if (!transferUserId) { setError("Select an admin first."); return; } try {
    const res = await fetch(`${WORKER_API_BASE_URL}/api/organization/superadmin/transfer`, { method: "POST", headers: { "Content-Type": "application/json" }, credentials: "include", body: JSON.stringify({ newSuperadminUserId: transferUserId }) });
    const payload = (await res.json()) as ErrorPayload;
    if (!res.ok) throw new Error(getApiError(payload, "Transfer failed"));
    setSuccess("Superadmin transferred."); await fetchAdmins();
  } catch (e: any) { setError(e.message || "Transfer failed"); }}

  async function exitOrganization() { setError(""); setSuccess(""); try {
    const res = await fetch(`${WORKER_API_BASE_URL}/api/organization/exit`, { method: "POST", credentials: "include" });
    const payload = (await res.json()) as ErrorPayload;
    if (!res.ok) throw new Error(getApiError(payload, "Failed to exit organization"));
    setSuccess("Exited organization."); setTimeout(() => window.location.reload(), 700);
  } catch (e: any) { setError(e.message || "Failed to exit organization"); }}

  if (loading) {
    return (
      <div className="animate-fade-in-up opacity-0 space-y-4">
        {Array.from({ length: 3 }).map((_, i) => (<div key={i} className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] h-24 animate-pulse" />))}
      </div>
    );
  }

  if (!data) {
    return <div className="rounded-xl border border-[var(--color-primary)]/20 bg-[var(--color-primary)]/5 p-5 text-[13px] text-[var(--color-primary)] font-medium">{error || "Failed to load"}</div>;
  }

  return (
    <div className="animate-fade-in-up opacity-0 space-y-8">
      <div>
        <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[var(--color-text-muted)] mb-2">Settings</p>
        <h1 className="text-2xl font-bold tracking-tight text-[var(--color-text)]">{data.organization.name}</h1>
        <p className="mt-1 text-[14px] text-[var(--color-text-muted)]">{data.isSuperAdmin ? "Superadmin" : "Admin"} access</p>
      </div>

      {error && <div className="rounded-xl border border-[var(--color-primary)]/20 bg-[var(--color-primary)]/5 p-4 text-[13px] text-[var(--color-primary)] font-medium">{error}</div>}
      {success && <div className="rounded-xl border border-emerald-800/40 bg-emerald-900/10 p-4 text-[13px] text-emerald-400 font-medium">{success}</div>}

      {/* Admin list */}
      <div>
        <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[var(--color-text-muted)] mb-3">Members</p>
        <div className="space-y-1.5">
          {data.admins.map((admin) => (
            <div key={admin.id} className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-2.5 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <span className="text-[13px] font-semibold text-[var(--color-text)]">{admin.name || admin.email}</span>
                <span className="text-[11px] text-[var(--color-text-muted)] ml-2">{admin.email}</span>
                {admin.isSuperAdmin && <span className="ml-2 text-[9px] font-bold uppercase tracking-[0.15em] text-[var(--color-primary)] bg-[var(--color-primary)]/10 border border-[var(--color-primary)]/20 px-1.5 py-0.5 rounded">Superadmin</span>}
              </div>
              {data.isSuperAdmin && !admin.isSuperAdmin && (
                <button onClick={() => removeAdmin(admin.id)} className="shrink-0 text-[11px] font-semibold text-[var(--color-text-muted)] hover:text-[var(--color-primary)] transition-colors">Remove</button>
              )}
            </div>
          ))}
        </div>
      </div>

      {data.isSuperAdmin && (
        <>
          {/* Rename */}
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[var(--color-text-muted)] mb-3">Rename</p>
            <form onSubmit={submitRename} className="flex gap-2">
              <input value={renameName} onChange={(e) => setRenameName(e.target.value)} className="input-base focus-ring flex-1 rounded-lg px-3 py-2 text-[13px]" placeholder="Organization name" required />
              <button type="submit" className="h-9 px-4 rounded-lg bg-[var(--color-primary)] text-white text-[12px] font-semibold hover:opacity-90 transition-colors">Save</button>
            </form>
          </div>

          {/* Add admin */}
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[var(--color-text-muted)] mb-3">Add Admin</p>
            <form onSubmit={submitAddAdmin} className="space-y-2 max-w-md">
              <input value={newAdminEmail} onChange={(e) => setNewAdminEmail(e.target.value)} className="input-base focus-ring w-full rounded-lg px-3 py-2 text-[13px]" type="email" placeholder="Email" required />
              <input value={newAdminName} onChange={(e) => setNewAdminName(e.target.value)} className="input-base focus-ring w-full rounded-lg px-3 py-2 text-[13px]" type="text" placeholder="Name (optional)" />
              <input value={newAdminPassword} onChange={(e) => setNewAdminPassword(e.target.value)} className="input-base focus-ring w-full rounded-lg px-3 py-2 text-[13px]" type="password" placeholder="Password" />
              <button type="submit" className="h-9 px-4 rounded-lg bg-[var(--color-primary)] text-white text-[12px] font-semibold hover:opacity-90 transition-colors">Add Admin</button>
            </form>
          </div>

          {/* Transfer superadmin */}
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[var(--color-text-muted)] mb-3">Transfer Superadmin</p>
            <form onSubmit={transferSuperadmin} className="flex gap-2 max-w-md">
              <select className="input-base focus-ring flex-1 rounded-lg px-3 py-2 text-[13px]" value={transferUserId} onChange={(e) => setTransferUserId(e.target.value ? Number(e.target.value) : "")}>
                {otherAdmins.length === 0 ? <option value="">No other admins</option> : null}
                {otherAdmins.map((admin) => (<option key={admin.id} value={admin.id}>{admin.name || admin.email}</option>))}
              </select>
              <button type="submit" className="h-9 px-4 rounded-lg border border-[var(--color-border)] text-[var(--color-text)] text-[12px] font-medium hover:bg-[var(--color-bg)] transition-colors" disabled={otherAdmins.length === 0}>Transfer</button>
            </form>
          </div>
        </>
      )}

      {/* Exit */}
      <div className="rounded-xl border border-rose-900/30 bg-rose-950/10 p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-[13px] font-bold text-rose-400">Exit Organization</h2>
          <p className="text-[11px] text-[var(--color-text-muted)] mt-0.5">{data.isSuperAdmin ? "Transfer superadmin before exiting." : "You can leave this organization at any time."}</p>
        </div>
        <button onClick={exitOrganization} className="shrink-0 h-8 px-4 rounded-lg bg-rose-900/40 border border-rose-800/60 text-rose-400 text-[12px] font-semibold hover:bg-rose-900/70 transition-colors">Exit</button>
      </div>
    </div>
  );
}
