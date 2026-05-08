"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import VideoPlayerCard from "../projects/VideoPlayerCard";
import { WORKER_API_BASE_URL } from "../../lib/api";

type Video = { id: number; title: string; status: string; playbackUrl: string };
type Group = { project: { id: number; name: string }; summary: { totalVideos: number }; videos: Video[] };
type VideosResponse = { groups?: Group[]; error?: string };

export default function VideosPage() {
  const [groups, setGroups] = useState<Group[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    async function load() {
      try {
        const res = await fetch(`${WORKER_API_BASE_URL}/api/admin/videos`, { method: "GET", credentials: "include" });
        const payload = (await res.json()) as VideosResponse;
        if (!res.ok) throw new Error(payload.error || "Failed to load videos");
        setGroups(payload.groups || []);
      } catch (e: any) { setError(e.message || "Failed to load videos"); }
      finally { setLoading(false); }
    }
    load();
  }, []);

  const totalVideos = groups.reduce((acc, g) => acc + g.summary.totalVideos, 0);

  return (
    <div className="animate-fade-in-up opacity-0 space-y-8">
      <div>
        <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[var(--color-text-muted)] mb-2">Browse</p>
        <h1 className="text-2xl font-bold tracking-tight text-[var(--color-text)]">Videos</h1>
        <p className="mt-1 text-[14px] text-[var(--color-text-muted)]">{totalVideos} submissions across {groups.length} projects</p>
      </div>

      {loading && (
        <div className="space-y-4">
          {Array.from({ length: 2 }).map((_, i) => (
            <div key={i} className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] h-48 animate-pulse" />
          ))}
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-[var(--color-primary)]/20 bg-[var(--color-primary)]/5 p-5 text-[13px] text-[var(--color-primary)] font-medium">{error}</div>
      )}

      {!loading && !error && groups.length === 0 && (
        <div className="rounded-xl border border-dashed border-[var(--color-border)] bg-[var(--color-surface)] p-12 text-center">
          <p className="text-[14px] text-[var(--color-text-muted)] font-medium">No videos submitted.</p>
        </div>
      )}

      {groups.map((group) => (
        <div key={group.project.id}>
          <div className="flex items-center justify-between mb-4">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[var(--color-text-muted)] mb-1">Project</p>
              <h2 className="text-[15px] font-bold text-[var(--color-text)]">{group.project.name}</h2>
              <p className="text-[12px] text-[var(--color-text-muted)] mt-0.5">{group.summary.totalVideos} videos</p>
            </div>
            <Link href={`/dashboard/projects/${group.project.id}`} className="h-8 px-3 rounded-lg border border-[var(--color-border)] text-[var(--color-text)] text-[12px] font-medium hover:border-[var(--color-primary)]/30 hover:text-[var(--color-primary)] transition-colors inline-flex items-center">
              Open Project
            </Link>
          </div>

          {group.videos.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[var(--color-border)] bg-[var(--color-surface)] p-8 text-center">
              <p className="text-[13px] text-[var(--color-text-muted)] font-medium">No videos in this project.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {group.videos.map((video) => (
                <VideoPlayerCard key={video.id} title={video.title} status={video.status} playbackUrl={video.playbackUrl} />
              ))}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
