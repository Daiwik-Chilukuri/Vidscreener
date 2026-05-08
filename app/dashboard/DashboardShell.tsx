"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useMemo, useState } from "react";
import type { DashboardUser } from "./data";
import type { ReactNode } from "react";

type NavItem = { label: string; href: string };

const ADMIN_NAV_ITEMS: NavItem[] = [
  { label: "Dashboard", href: "/dashboard" },
  { label: "Projects", href: "/dashboard/projects" },
  { label: "Videos", href: "/dashboard/videos" },
  { label: "Evaluators", href: "/dashboard/evaluators" },
  { label: "Analytics", href: "/dashboard/analytics" },
  { label: "Organization", href: "/dashboard/organization" },
];

const DEFAULT_NAV_ITEMS: NavItem[] = [{ label: "Dashboard", href: "/dashboard" }];
const EVALUATOR_NAV_ITEMS: NavItem[] = [
  { label: "Dashboard", href: "/dashboard" },
  { label: "Projects", href: "/dashboard/projects" },
  { label: "Review Queue", href: "/dashboard/review-queue" },
];
const SUBMITTER_NAV_ITEMS: NavItem[] = [
  { label: "My Applications", href: "/dashboard/submitter/applications" },
  { label: "Explore Programs", href: "/dashboard/submitter/explore" },
];

const Icon = ({ children }: { children: ReactNode }) => (
  <span className="shrink-0 w-5 h-5 flex items-center justify-center [&>svg]:w-5 [&>svg]:h-5">{children}</span>
);

const NAV_ICONS: Record<string, ReactNode> = {
  Dashboard: (
    <Icon>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
        <rect x="3" y="3" width="7" height="7" rx="1" />
        <rect x="14" y="3" width="7" height="7" rx="1" />
        <rect x="3" y="14" width="7" height="7" rx="1" />
        <rect x="14" y="14" width="7" height="7" rx="1" />
      </svg>
    </Icon>
  ),
  Projects: (
    <Icon>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
        <path d="M3 7a2 2 0 0 1 2-2h5l2 2h7a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7Z" />
      </svg>
    </Icon>
  ),
  Videos: (
    <Icon>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
        <rect x="3" y="6" width="14" height="12" rx="2" />
        <path d="m17 10 4-3v10l-4-3z" />
      </svg>
    </Icon>
  ),
  Evaluators: (
    <Icon>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
        <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
        <circle cx="9" cy="7" r="4" />
        <path d="M22 21v-2a4 4 0 0 0-3-3.9" />
        <path d="M16 3.1a4 4 0 0 1 0 7.8" />
      </svg>
    </Icon>
  ),
  Analytics: (
    <Icon>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
        <path d="M3 3v18h18" />
        <path d="M8 15v-4" />
        <path d="M12 15V9" />
        <path d="M16 15V6" />
      </svg>
    </Icon>
  ),
  Organization: (
    <Icon>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="12" cy="12" r="3" />
        <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.2a1.7 1.7 0 0 0-1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.2a1.7 1.7 0 0 0 1.5-1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3h0a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.2a1.7 1.7 0 0 0 1 1.5h0a1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8v0a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.2a1.7 1.7 0 0 0-1.5 1Z" />
      </svg>
    </Icon>
  ),
  "Review Queue": (
    <Icon>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
        <path d="m3 17 2 2 4-4" />
        <path d="m3 7 2 2 4-4" />
        <path d="M13 6h8" />
        <path d="M13 12h8" />
        <path d="M13 18h8" />
      </svg>
    </Icon>
  ),
  "My Applications": (
    <Icon>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
        <path d="M14 2v6h6" />
        <path d="M16 13H8" />
        <path d="M16 17H8" />
        <path d="M10 9H8" />
      </svg>
    </Icon>
  ),
  "Explore Programs": (
    <Icon>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="11" cy="11" r="8" />
        <path d="m21 21-4.35-4.35" />
      </svg>
    </Icon>
  ),
};

export default function DashboardShell({
  user,
  children,
}: {
  user: DashboardUser;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);
  const isReviewDetailRoute =
    pathname.startsWith("/dashboard/review-queue/") && pathname !== "/dashboard/review-queue";
  const hasOrg = Boolean(user.organizationId);

  const navItems = useMemo(() => {
    if (user.role === "admin" && !hasOrg) return DEFAULT_NAV_ITEMS;
    if (user.role === "admin") return ADMIN_NAV_ITEMS;
    if (user.role === "reviewer" || user.role === "evaluator") return EVALUATOR_NAV_ITEMS;
    if (user.role === "submitter") return SUBMITTER_NAV_ITEMS;
    return DEFAULT_NAV_ITEMS;
  }, [user.role, hasOrg]);

  const userName = user.name || user.email;

  return (
    <div className="relative h-[calc(100dvh-53px)] overflow-hidden bg-transparent text-[var(--color-text)] flex">
      {/* Sidebar */}
      <aside
        className={`relative h-full border-r border-[var(--color-border)] bg-[var(--color-surface)] transition-all duration-200 flex flex-col shrink-0 ${
          collapsed ? "w-[56px]" : "w-[220px]"
        }`}
      >
        {/* Top bar — collapse button always visible */}
        <div className="shrink-0 h-12 border-b border-[var(--color-border)] flex items-center px-3">
          {collapsed ? (
            <button
              onClick={() => setCollapsed(false)}
              className="h-8 w-8 rounded-lg flex items-center justify-center text-[var(--color-text-muted)] hover:text-[var(--color-text)] hover:bg-[var(--color-border)] transition-colors"
              aria-label="Expand sidebar"
            >
              <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            </button>
          ) : (
            <button
              onClick={() => setCollapsed(true)}
              className="ml-auto h-8 w-8 rounded-lg flex items-center justify-center text-[var(--color-text-muted)] hover:text-[var(--color-text)] hover:bg-[var(--color-border)] transition-colors"
              aria-label="Collapse sidebar"
            >
              <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M18 6 6 18M6 6l12 12" />
              </svg>
            </button>
          )}
        </div>

        {/* Nav items */}
        <nav className="flex-1 p-2 space-y-0.5 overflow-y-auto scroll-subtle">
          {navItems.map((item) => {
            const active =
              item.href === "/dashboard"
                ? pathname === "/dashboard"
                : pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center rounded-lg transition-colors duration-150 ${
                  collapsed ? "justify-center px-0 py-2.5" : "px-3 py-2 gap-3"
                } ${
                  active
                    ? "bg-[var(--color-primary)]/10 text-[var(--color-primary)] font-semibold"
                    : "text-[var(--color-text-muted)] hover:text-[var(--color-text)] hover:bg-[var(--color-bg)]"
                }`}
                title={collapsed ? item.label : undefined}
              >
                {NAV_ICONS[item.label] || NAV_ICONS.Dashboard}
                {!collapsed && <span className="text-[13px] leading-none">{item.label}</span>}
              </Link>
            );
          })}
        </nav>

        {/* Bottom section */}
        <div className="shrink-0 border-t border-[var(--color-border)] p-2 space-y-0.5">
          <Link
            href="/dashboard/profile"
            className={`flex items-center rounded-lg transition-colors duration-150 ${
              collapsed ? "justify-center px-0 py-2.5" : "px-3 py-2 gap-3"
            } ${
              pathname === "/dashboard/profile"
                ? "bg-[var(--color-primary)]/10 text-[var(--color-primary)] font-semibold"
                : "text-[var(--color-text-muted)] hover:text-[var(--color-text)] hover:bg-[var(--color-bg)]"
            }`}
            title={collapsed ? "Profile" : undefined}
          >
            <Icon>
              <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M20 21a8 8 0 1 0-16 0" />
                <circle cx="12" cy="7" r="4" />
              </svg>
            </Icon>
            {!collapsed && <span className="text-[13px] leading-none">Profile</span>}
          </Link>

          <a
            href="/logout"
            className={`flex items-center rounded-lg transition-colors duration-150 ${
              collapsed ? "justify-center px-0 py-2.5" : "px-3 py-2 gap-3"
            } text-[var(--color-text-muted)] hover:text-[var(--color-primary)] hover:bg-[var(--color-bg)]`}
            title={collapsed ? "Logout" : undefined}
          >
            <Icon>
              <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                <path d="M16 17l5-5-5-5" />
                <path d="M21 12H9" />
              </svg>
            </Icon>
            {!collapsed && <span className="text-[13px] leading-none">Logout</span>}
          </a>

          {!collapsed && (
            <div className="mt-2 px-3 py-2 rounded-lg bg-[var(--color-bg)] border border-[var(--color-border)]">
              <div className="text-[12px] font-semibold text-[var(--color-text)] truncate leading-tight">
                {userName}
              </div>
              <div className="text-[10px] text-[var(--color-text-muted)] capitalize mt-0.5">
                {user.role}
              </div>
            </div>
          )}
        </div>
      </aside>

      {/* Main content */}
      <main
        className={`flex-1 min-w-0 h-full bg-[var(--color-bg)] ${
          isReviewDetailRoute ? "overflow-hidden p-0" : "overflow-y-auto p-4 md:p-5 lg:p-6 scroll-subtle"
        }`}
      >
        <div className={`${isReviewDetailRoute ? "h-full w-full" : "mx-auto w-full max-w-[1200px]"}`}>
          {children}
        </div>
      </main>
    </div>
  );
}
