import Link from "next/link";
import BrandLogo from "./BrandLogo";

export default function Footer() {
  return (
    <footer className="border-t border-[var(--color-border)] bg-[var(--color-surface)]">
      <div className="mx-auto max-w-6xl px-6 py-8 flex flex-col md:flex-row items-center justify-between gap-4">
        <BrandLogo href="/" compact iconSize="sm" />
        <p className="text-xs text-[var(--color-text-muted)]">
          &copy; {new Date().getFullYear()} VidScreener. All rights reserved.
        </p>
      </div>
    </footer>
  );
}
