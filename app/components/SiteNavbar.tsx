"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import BrandLogo from "./BrandLogo";
import type { SessionUser } from "../lib/session";

export default function SiteNavbar({ user }: { user: SessionUser }) {
  const pathname = usePathname();
  const isDashboard = pathname?.startsWith("/dashboard");

  return (
    <header className="sticky top-0 z-50 border-b border-[var(--color-border)] bg-[var(--color-surface)]/90 backdrop-blur">
      <div className="mx-auto max-w-7xl px-5 sm:px-6 py-3 flex items-center justify-between">
        <div className="flex items-center gap-3">
          {user && isDashboard ? (
            <div className="flex items-center gap-3">
              <Link href="/dashboard" className="flex items-center gap-2">
                <img src="/plakshauniversity_logo.jpg" alt="" width={36} height={36} className="rounded-md" />
              </Link>
              <div className="flex flex-col">
                <Link href="/dashboard" className="text-base font-semibold text-[var(--color-text)] leading-tight">
                  Organization: Plaksha University
                </Link>
                <span className="text-xs text-[var(--color-text-muted)] leading-tight">
                  powered by{" "}
                  <Link href="/" className="text-[var(--color-text)] font-semibold hover:underline">
                    VidScreener
                  </Link>
                </span>
              </div>
            </div>
          ) : (
            <BrandLogo href="/" />
          )}
        </div>

        <nav className="flex items-center gap-2">
          {user ? (
            <>
              <Link href="/dashboard" className="button-primary rounded-lg px-3.5 py-2 text-sm font-medium">
                Dashboard
              </Link>
              <Link href="/logout" className="button-secondary rounded-lg px-3.5 py-2 text-sm text-[var(--color-primary)] border-[var(--color-border)] hover:bg-[var(--color-surface)]/80">
                Logout
              </Link>
            </>
          ) : (
            <>
              <Link href="/login" className="button-secondary rounded-lg px-3.5 py-2 text-sm border-[var(--color-border)] hover:bg-[var(--color-surface)]/80">
                Login
              </Link>
              <Link href="/register" className="button-primary rounded-lg px-3.5 py-2 text-sm font-medium">
                Register
              </Link>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
