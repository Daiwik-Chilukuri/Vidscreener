"use client";

import { useEffect, useMemo, useState, useRef } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { WORKER_API_BASE_URL } from "../../../lib/api";

type Rubric = {
  id: number;
  title: string;
  description: string | null;
  weight: number;
};

type FormField = {
  label: string;
  type: string;
  attachmentTypes?: string[];
};

type Attachment = {
  id: number;
  fileName: string;
  type: string;
  formFieldKey?: string | null;
  url: string;
};

type ReviewItem = {
  rubricId: number;
  rating: number;
  note: string;
};

type PipelineStatus = {
  pipelineStatus: "pending" | "stage1" | "stage2" | "completed" | "failed";
  stage1Status?: "pending" | "running" | "completed" | "failed";
  stage2Status?: "pending" | "running" | "completed" | "failed";
  stage1Error?: string;
  stage2Error?: string;
  completedAt?: string;
};

type Payload = {
  video: { id: number; title: string; playbackUrl: string };
  project: { id: number; name: string };
  rubrics: Rubric[];
  formFields: FormField[];
  submittedFields: Record<string, string>;
  attachments: Attachment[];
  review: { rubricBreakdown: ReviewItem[] };
  pipelineStatus: PipelineStatus;
  // Flattened stage2 fields for direct frontend access
  overallScore: number | null;
  rubricScores: any[];
  keyMoments: any[];
  confidenceTimeline: any[];
  flaggedIssues: string[];
  transcript: string | null;
  // Keep full structure for deep access where needed
  aiReviewJson: any;
};

type ErrorPayload = { error?: string };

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

function _timestampToSeconds(ts: string | number): number {
  if (typeof ts === "number") return ts;
  const parts = String(ts).split(":").map(Number);
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  return Number(ts) || 0;
}

type PanelKey = "ai_review" | "review" | "ai_chat" | "rubric" | "submitted_form" | "attachments";

const PANELS: { key: PanelKey; label: string }[] = [
  { key: "ai_review", label: "AI Review Analysis" },
  { key: "review", label: "Human Overrides" },
  { key: "ai_chat", label: "AI Assistant" },
  { key: "rubric", label: "Rubric Specs" },
  { key: "submitted_form", label: "Submitted Form" },
  { key: "attachments", label: "Attachments" },
];

// Generates a stable deterministic AI mock score for a rubric to show prefilling.
function getMockAiScore(rubricId: number, weight: number = 10): number {
  return (rubricId % 4) + 6 - (10 - weight); // Returns a score between 6 and 9
}

export default function EvaluatorReviewPage() {
  const params = useParams<{ videoId: string }>();
  // default to 1 if NaN for mock design testing
  const videoId = Number(params.videoId) || 1;

  const [data, setData] = useState<Payload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [activePanel, setActivePanel] = useState<PanelKey>("ai_review");
  const [reviewValues, setReviewValues] = useState<Record<number, { rating: number; note: string }>>({});
  const [expandedNotes, setExpandedNotes] = useState<Record<number, boolean>>({});
  const [saveMessage, setSaveMessage] = useState("");
  const [savingReview, setSavingReview] = useState(false);
  const [triggeringPipeline, setTriggeringPipeline] = useState(false);
  const [triggerPipelineError, setTriggerPipelineError] = useState("");
  const videoRef = useRef<HTMLVideoElement>(null);

  function seekToTime(seconds: number) {
    if (videoRef.current) {
      videoRef.current.currentTime = seconds;
      videoRef.current.play().catch(() => {});
    }
  }

  useEffect(() => {
    async function load() {
      try {
        const res = await fetch(`${WORKER_API_BASE_URL}/api/evaluator/review-queue/${videoId}`, {
          method: "GET",
          credentials: "include",
        });
        const payload = (await res.json()) as Payload & ErrorPayload;

        let dataToUse: Payload;

        if (!res.ok) {
          throw new Error(getApiError(payload, "Failed to load review context"));
        } else {
           dataToUse = payload;
        }

        setData(dataToUse);

        // Pre-fill human overrides with AI scores (or existing human scores if they already adjusted it).
        const seed: Record<number, { rating: number; note: string }> = {};
        const nextExpandedNotes: Record<number, boolean> = {};

        const existingBreakdown = dataToUse.review?.rubricBreakdown || [];

        dataToUse.rubrics.forEach(rubric => {
          const existing = existingBreakdown.find(b => b.rubricId === rubric.id);

          // Determine the AI score for this rubric
          let aiScore = 0;
          if (dataToUse.rubricScores?.length) {
            const rs = dataToUse.rubricScores.find((r: any) => r.rubricId === rubric.id);
            if (rs) {
              const maxVal = rs.scoreRange?.max || rubric.weight || 10;
              // Normalize to 0-10 scale
              aiScore = Math.round((rs.score / maxVal) * 10);
            }
          }
          if (aiScore === 0) {
            aiScore = getMockAiScore(rubric.id);
          }

          // Use human rating if it exists and is > 0, else default to AI score
          const rating = (existing && existing.rating > 0) ? existing.rating : aiScore;
          const note = existing?.note || "";

          seed[rubric.id] = { rating, note };
          if (note.trim()) {
            nextExpandedNotes[rubric.id] = true;
          }
        });

        setReviewValues(seed);
        setExpandedNotes(nextExpandedNotes);
      } catch (e: any) {
        setError(e.message || "Failed to load review context");
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [videoId]);

  function setReviewValue(rubricId: number, key: "rating" | "note", value: number | string) {
    setReviewValues((prev) => ({
      ...prev,
      [rubricId]: {
        rating: key === "rating" ? Math.max(0, Math.min(10, Number(value) || 0)) : prev[rubricId]?.rating || 0,
        note: key === "note" ? String(value) : prev[rubricId]?.note || "",
      },
    }));
  }

  function setNoteValue(rubricId: number, value: string) {
    setReviewValue(rubricId, "note", value);
    if (value.trim()) {
      setExpandedNotes((prev) => ({ ...prev, [rubricId]: true }));
    }
  }

  async function triggerPipeline() {
    setTriggerPipelineError("");
    setTriggeringPipeline(true);
    try {
      const res = await fetch(`${WORKER_API_BASE_URL}/api/pipeline/videos/${videoId}/trigger`, {
        method: "POST",
        credentials: "include",
      });
      const payload = await res.json() as ErrorPayload;
      if (!res.ok) throw new Error(getApiError(payload, "Failed to trigger pipeline"));
      // Refresh to get updated status
      setData((prev) => prev ? { ...prev, pipelineStatus: { pipelineStatus: "pending" } } : prev);
    } catch (e: any) {
      setTriggerPipelineError(e.message || "Failed to trigger pipeline");
    } finally {
      setTriggeringPipeline(false);
    }
  }

  async function saveReview() {
    if (!data) return;
    setSaveMessage("");
    if (!(reviewSummary.total > 0 && reviewSummary.completed === reviewSummary.total)) {
      setSaveMessage("Please score all rubric criteria before saving.");
      return;
    }
    setSavingReview(true);
    try {
      const rubricBreakdown = data.rubrics.map((rubric) => ({
        rubricId: rubric.id,
        rating: reviewValues[rubric.id]?.rating || 0,
        note: reviewValues[rubric.id]?.note || "",
      }));
      const res = await fetch(`${WORKER_API_BASE_URL}/api/evaluator/review-queue/${videoId}/review`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ rubricBreakdown }),
      });
      const payload = (await res.json()) as ErrorPayload;
      if (!res.ok) throw new Error(getApiError(payload, "Failed to save review"));
      setSaveMessage("Review saved.");
    } catch (e: any) {
      setSaveMessage(e.message || "Failed to save review");
    } finally {
      setSavingReview(false);
    }
  }

  const reviewSummary = useMemo(() => {
    if (!data) return { completed: 0, total: 0, totalScore: 0, totalAiScore: 0 };
    const total = data.rubrics.length;
    let completed = 0;
    let totalScore = 0;
    for (const rubric of data.rubrics) {
      const rating = Math.max(0, Math.min(10, reviewValues[rubric.id]?.rating || 0));
      if (rating > 0) completed += 1;
      totalScore += (rating / 10) * rubric.weight;
    }
    // Use real AI scores from flattened stage2 field if available
    let totalAiScore = 0;
    if (data.overallScore) {
      totalAiScore = Math.round(Number(data.overallScore));
    }
    return { completed, total, totalScore: Number(totalScore.toFixed(2)), totalAiScore: Number(totalAiScore.toFixed(2)) };
  }, [data, reviewValues]);

  if (loading) return <div className="p-12 text-center text-[var(--muted)] animate-pulse font-medium">Loading evaluation studio...</div>;
  if (error || !data) return <div className="p-12 text-center text-[var(--color-primary)] font-medium">{error || "Not found"}</div>;

  const pipelineStatus = data.pipelineStatus?.pipelineStatus;
  const stage1Status = data.pipelineStatus?.stage1Status;
  const stage2Status = data.pipelineStatus?.stage2Status;

  // Never triggered — no stage record exists at all
  const isNotTriggered = pipelineStatus === "pending" && !stage1Status && !stage2Status;
  // AI pipeline has run (completed, failed, or in-progress)
  const hasRunOrFailed = !isNotTriggered;
  const isCompleted = pipelineStatus === "completed";

  const RADIUS = 28;
  const CIRCUMFERENCE = 2 * Math.PI * RADIUS;
  const DASH_OFFSET = CIRCUMFERENCE - (reviewSummary.totalAiScore / 100) * CIRCUMFERENCE;

  return (
    <div className="rounded-none md:rounded-2xl p-4 h-full min-h-0 overflow-hidden flex flex-col max-w-[1500px] mx-auto min-h-[calc(100dvh-64px)]">
      {/* Top Header Row with Subtle, Intuitive Bold Colored Flags */}
      <div className="mb-5">
        <div className="flex items-center gap-3 mb-2">
           <Link
              href="/dashboard/review-queue"
              className="text-[12px] font-semibold text-[var(--muted)] hover:text-[var(--foreground)] transition-colors flex items-center gap-1.5"
           >
              <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5"><path strokeLinecap="round" strokeLinejoin="round" d="M10 19l-7-7m0 0l7-7m-7 7h18" /></svg>
              Queue
           </Link>
           <span className="text-[var(--border-strong)]">/</span>
           <span className="text-[12px] text-[var(--muted)] font-medium">{data.project.name}</span>
        </div>

        <div className="flex flex-col md:flex-row md:items-center gap-4">
           <h1 className="text-2xl font-bold tracking-tight text-[var(--foreground)] leading-none">{data.video.title}</h1>
        </div>
      </div>

      {/* Not yet triggered */}
      {/* {isNotTriggered ? (
        <div className="flex flex-col items-center justify-center flex-1 gap-6 py-16">
          <div className="w-16 h-16 rounded-full bg-[var(--surface-1)] border border-[var(--border-soft)] flex items-center justify-center">
            <svg className="w-8 h-8 text-[var(--muted)]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.5">
              <path strokeLinecap="round" strokeLinejoin="round" d="M9.75 9.75l4.5 4.5m0-4.5l-4.5 4.5M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
          <div className="text-center max-w-sm">
            <h2 className="text-xl font-bold text-[var(--foreground)] mb-2">AI evaluation not yet started</h2>
            <p className="text-[13px] text-[var(--muted)] leading-relaxed">
              Add this video to the AI pipeline for automated transcription, segmentation, and rubric scoring. Or start your manual evaluation now.
            </p>
          </div>
          <div className="flex flex-col sm:flex-row gap-3">
            <button
              onClick={triggerPipeline}
              disabled={triggeringPipeline}
              className="button-primary h-10 px-6 rounded-lg text-[13px] font-semibold shadow-sm disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
            >
              {triggeringPipeline ? (
                <>
                  <div className="w-4 h-4 border-2 border-[var(--background)]/30 border-t-[var(--background)] rounded-full animate-spin" />
                  Adding to queue...
                </>
              ) : (
                <>
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2"><path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" /></svg>
                  Add to AI Pipeline
                </>
              )}
            </button>
            {triggerPipelineError && (
              <p className="text-[12px] text-rose-400">{triggerPipelineError}</p>
            )}
            <button
              className="button-secondary h-10 px-6 rounded-lg text-[13px] font-semibold"
            >
              Start Manual Evaluation
            </button>
          </div>
        </div>
      ) : null} */}

      {/* AI has run, failed, or stuck — show Add to AI Pipeline to retry */}
      {/* {hasRunOrFailed && !isCompleted ? (
        <div className="flex flex-col items-center justify-center flex-1 gap-6 py-16">
          <div className="w-16 h-16 rounded-full bg-[var(--surface-1)] border border-[var(--border-soft)] flex items-center justify-center">
            <svg className="w-8 h-8 text-[var(--muted)]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.5">
              <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 10.5c0 7.142-7.5 11.25-7.5 11.25S4.5 17.642 4.5 10.5a7.5 7.5 0 1115 0z" />
            </svg>
          </div>
          <div className="text-center max-w-sm">
            <h2 className="text-xl font-bold text-[var(--foreground)] mb-2">AI pipeline not complete</h2>
            <p className="text-[13px] text-[var(--muted)] leading-relaxed">
              The AI pipeline hasn&apos;t finished processing this video yet, or it encountered an issue. Add it to the queue again to retry, or start your manual evaluation now.
            </p>
          </div>
          <div className="flex flex-col sm:flex-row gap-3">
            <button
              onClick={triggerPipeline}
              disabled={triggeringPipeline}
              className="button-primary h-10 px-6 rounded-lg text-[13px] font-semibold shadow-sm disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
            >
              {triggeringPipeline ? (
                <>
                  <div className="w-4 h-4 border-2 border-[var(--background)]/30 border-t-[var(--background)] rounded-full animate-spin" />
                  Adding to queue...
                </>
              ) : (
                <>
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2"><path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" /></svg>
                  {pipelineStatus === "failed" || stage1Status === "failed" || stage2Status === "failed" ? "Retry AI Pipeline" : "Add to AI Pipeline"}
                </>
              )}
            </button>
            {triggerPipelineError && (
              <p className="text-[12px] text-rose-400">{triggerPipelineError}</p>
            )}
            <button
              className="button-secondary h-10 px-6 rounded-lg text-[13px] font-semibold"
            >
              Start Manual Evaluation
            </button>
          </div>
        </div>
      ) : null} */}

      {/* Main Studio Split Grid */}
      {isCompleted ? (
      <div className="grid grid-cols-1 xl:grid-cols-[2fr_1fr] gap-4 flex-1 min-h-0 overflow-hidden">

        {/* Left Side: Video & Tooling Tabs */}
        <div className="min-h-0 flex flex-col gap-3">
          <div className="rounded-xl border border-[var(--border-soft)] bg-black p-1 shadow-[var(--shadow-md)] flex-1 min-h-0 flex items-center justify-center">
            <video
              ref={videoRef}
              className="w-full h-full object-contain rounded-lg"
              src={data.video.playbackUrl}
              controls
              playsInline
            />
          </div>

          <div className="flex flex-wrap gap-2 shrink-0">
            {PANELS.map((panel) => {
              const isLocked = panel.key === "ai_chat";
              return (
                <div key={panel.key} className="relative group">
                  <button
                    disabled={isLocked}
                    onClick={() => {
                      if (!isLocked) setActivePanel(panel.key);
                    }}
                    className={`px-3 py-1.5 rounded-md text-[13px] font-medium transition-all flex items-center gap-1.5 ${
                      activePanel === panel.key && !isLocked
                        ? "bg-[var(--foreground)] text-[var(--background)] shadow-[var(--shadow-sm)]"
                        : isLocked
                        ? "bg-[var(--surface-1)] border border-[var(--border-soft)] text-[var(--muted)] opacity-50 cursor-not-allowed select-none"
                        : "bg-[var(--surface-1)] border border-[var(--border-soft)] text-[var(--muted)] hover:text-[var(--foreground)] hover:bg-[var(--surface-2)] shadow-[var(--shadow-sm)]"
                    }`}
                  >
                    {isLocked && (
                      <svg className="w-3 h-3 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                      </svg>
                    )}
                    {panel.label}
                  </button>
                  {isLocked && (
                    <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 hidden group-hover:flex flex-col items-center z-50 pointer-events-none">
                      <div className="bg-[var(--foreground)] text-[var(--background)] text-[11px] font-semibold px-3 py-1.5 rounded-lg shadow-xl whitespace-nowrap">
                        Premium feature — you do not have access
                      </div>
                      <div className="w-2 h-2 bg-[var(--foreground)] rotate-45 -mt-1"></div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Right Side: Active Analysis Panel */}
        <div className="rounded-xl border border-[var(--border-soft)] bg-[var(--surface-1)] shadow-[var(--shadow-sm)] h-full overflow-hidden flex flex-col">
          <div className="flex-1 overflow-y-auto scroll-subtle p-5 md:p-6">

            {/* 1. AI REVIEW SECTION */}
            {activePanel === "ai_review" && (data.overallScore != null || data.aiReviewJson) ? (
              <div className="flex flex-col h-full animate-fade-in-up">

                {/* AI Review Header with Circular SVG Score Indicator */}
                <div className="flex justify-between items-start mb-6 pb-6 border-b border-[var(--border-soft)]">
                   <div className="pt-1">
                     <h2 className="text-lg font-bold tracking-tight text-[var(--foreground)]">AI Synthesis</h2>
                     <p className="text-[13px] text-[var(--muted)] mt-1 font-medium">Automated first-pass evaluation.</p>
                   </div>

                   <div className="flex flex-col items-center gap-1.5">
                      <div className="relative w-[70px] h-[70px] flex items-center justify-center">
                         <svg className="w-full h-full transform -rotate-90">
                           {/* Tracker Background */}
                           <circle className="text-[var(--surface-2)]" strokeWidth="5.5" stroke="currentColor" fill="transparent" r={RADIUS} cx="35" cy="35" />
                           {/* Progressive Filled Track */}
                           <circle
                             className="text-emerald-500 transition-all duration-1000 ease-out fill-transparent"
                             strokeWidth="5.5"
                             strokeDasharray={CIRCUMFERENCE}
                             strokeDashoffset={data.overallScore == null ? CIRCUMFERENCE : CIRCUMFERENCE - (Number(data.overallScore) / 100) * CIRCUMFERENCE}
                             strokeLinecap="round"
                             stroke="currentColor"
                             r={RADIUS} cx="35" cy="35"
                           />
                         </svg>
                         <div className="absolute inset-0 flex flex-col items-center justify-center pt-[2px]">
                            <span className="text-[19px] font-extrabold tracking-tighter text-[var(--foreground)] leading-none">
                               {data.overallScore == null ? 0 : Math.round(Number(data.overallScore))}
                            </span>
                         </div>
                      </div>
                      {(() => {
                        const avgConfidence = data.rubricScores?.length
                          ? data.rubricScores.reduce((s: number, r: any) => s + (r.confidenceScore || 0), 0) / data.rubricScores.length
                          : 0;
                        const label = avgConfidence >= 0.8 ? "High Confidence" : avgConfidence >= 0.5 ? "Medium Confidence" : "Low Confidence";
                        const colorClass = avgConfidence >= 0.8 ? "text-emerald-400 bg-emerald-900/30 border-emerald-800" : avgConfidence >= 0.5 ? "text-amber-400 bg-amber-900/30 border-amber-800" : "text-rose-400 bg-rose-900/30 border-rose-800";
                        return (
                          <div className={`text-[9px] font-bold tracking-wider uppercase px-2.5 py-1 rounded-md shadow-sm border mt-1 ${colorClass}`}>{label}</div>
                        );
                      })()}
                   </div>
                </div>

                {data.rubricScores?.[0]?.justification ? (
                  <p className="text-[13.5px] text-[var(--muted)] leading-relaxed mb-6">
                    {data.rubricScores[0].justification}
                  </p>
                ) : null}

                {data.keyMoments?.length ? (
                  <>
                    <h3 className="text-[11px] font-bold text-[var(--muted)] mb-3 tracking-wide uppercase">Key Moments</h3>
                    <div className="space-y-2.5 mb-8">
                      {data.keyMoments.map((moment: any, i: number) => {
                        const startSeconds = _timestampToSeconds(moment.timestampStart);
                        return (
                          <div key={i} onClick={() => seekToTime(startSeconds)} className="flex gap-3 border border-[var(--border-soft)] rounded-lg p-3 hover:border-[var(--foreground)] transition-colors cursor-pointer">
                            <div className="px-1.5 py-0.5 rounded bg-[var(--surface-2)] border border-[var(--border-strong)] text-[var(--foreground)] font-mono text-[10px] font-semibold h-fit mt-0.5">{moment.timestampStart}</div>
                            <div>
                              <div className="text-[13px] font-semibold text-[var(--foreground)] tracking-tight">{moment.label}</div>
                              <p className="text-[12px] text-[var(--muted)] mt-1.5 leading-snug">{moment.description}</p>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </>
                ) : null}

                {data.rubricScores?.length ? (
                  <>
                    <h3 className="text-[11px] font-bold text-[var(--muted)] mb-3 tracking-wide uppercase">Per Rubric AI Score</h3>
                    <div className="space-y-2 mb-8">
                      {data.rubricScores.map((rs: any) => {
                        const rubric = data.rubrics.find((r: any) => r.id === rs.rubricId);
                        return (
                          <div key={rs.rubricId} className="flex items-center justify-between text-[13px] border-b border-[var(--border-soft)] pb-2 last:border-0 last:pb-0">
                            <span className="text-[var(--foreground)] font-medium">{rs.rubricTitle || rubric?.title || `Rubric ${rs.rubricId}`}</span>
                            <span className="font-mono font-bold text-[var(--foreground)] bg-[var(--surface-2)] px-2 py-0.5 rounded border border-[var(--border-strong)] shadow-sm">
                              {Math.round(rs.score)}/{rubric?.weight || 10}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </>
                ) : null}

                {data.confidenceTimeline?.length ? (
                  <>
                    <h3 className="text-[11px] font-bold text-[var(--muted)] mb-3 tracking-wide uppercase">Confidence Signal Block</h3>
                    <div className="bg-[var(--surface-1)] border border-[var(--border-strong)] rounded-xl p-5 shadow-sm">
                       <div className="flex w-full h-[26px] rounded-md overflow-hidden ring-1 ring-black/5 shadow-inner">
                         {data.confidenceTimeline.map((entry: any, i: number) => {
                           const seconds = _timestampToSeconds(entry.timestamp);
                           const colorClass = entry.confidence >= 0.7 ? "bg-emerald-500" : entry.confidence >= 0.4 ? "bg-amber-400" : "bg-rose-500";
                           return (
                             <div key={i} onClick={() => seekToTime(seconds)} className={`${colorClass} hover:brightness-110 transition-colors relative group cursor-pointer`} style={{ width: `${(entry.confidence || 0.5) * 100}%` }} title={`${entry.timestamp} - ${Math.round(entry.confidence * 100)}%`}>
                               <div className="absolute opacity-0 group-hover:opacity-100 -top-8 left-1/2 -translate-x-1/2 bg-slate-800 text-white text-[10px] py-1 px-2 rounded font-semibold whitespace-nowrap z-10 shadow-lg pointer-events-none transition-opacity">{entry.timestamp} {entry.label}</div>
                             </div>
                           );
                         })}
                       </div>
                       <div className="flex justify-between mt-4 text-[10px] font-bold text-[var(--muted)] uppercase tracking-wider">
                         <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm bg-emerald-500 shadow-sm"></span> High Signal</span>
                         <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm bg-amber-400 shadow-sm"></span> Low Signal</span>
                       </div>
                    </div>
                  </>
                ) : null}

                {data.flaggedIssues?.length ? (
                  <div className="mt-6 p-4 bg-rose-900/20 border border-rose-800/40 rounded-xl">
                    <h3 className="text-[11px] font-bold text-rose-400/80 mb-2 tracking-wide uppercase">Flagged Issues</h3>
                    <ul className="space-y-1">
                      {data.flaggedIssues.map((issue: string, i: number) => (
                        <li key={i} className="text-[12px] text-rose-300/70 flex items-start gap-2">
                          <span className="mt-0.5 text-rose-400">⚠</span>
                          {issue}
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}

              </div>
            ) : (
              // <div className="flex flex-col items-center justify-center h-full text-center py-16">
              //   <div className="w-16 h-16 rounded-full bg-[var(--surface-1)] border border-[var(--border-soft)] flex items-center justify-center mb-4">
              //     <svg className="w-8 h-8 text-[var(--muted)]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.5">
              //       <path strokeLinecap="round" strokeLinejoin="round" d="M9.75 9.75l4.5 4.5m0-4.5l-4.5 4.5M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              //     </svg>
              //   </div>
              //   <p className="text-[13px] text-[var(--muted)]">AI evaluation not available.</p>
              // </div>
              <></>
            )}

            {/* 2. HUMAN REVIEW / OVERRIDE SECTION */}
            {activePanel === "review" ? (
              <div className="flex flex-col h-full animate-fade-in-up">
                <div className="flex items-start justify-between mb-6 pb-4 border-b border-[var(--border-soft)]">
                   <div>
                     <h2 className="text-lg font-bold tracking-tight text-[var(--foreground)]">Human Overrides</h2>
                   </div>
                   <div className="flex flex-col items-end">
                      <div className="flex items-baseline gap-1">
                        <span className="text-3xl font-extrabold tracking-tighter text-[var(--foreground)] leading-none">{reviewSummary.totalScore}</span>
                        <span className="text-xs text-[var(--muted)] font-bold tracking-widest">/100</span>
                      </div>
                   </div>
                </div>

                <p className="text-[12.5px] text-[var(--muted)] mb-6 font-medium bg-[var(--surface-2)] px-3 py-2 rounded-lg border border-[var(--border-soft)]">
                  Scores have been prefilled based on the AI synthesis. You may override them below.
                </p>

                <div className="space-y-4 flex-1">
                  {data.rubrics.map((rubric) => {
                    const noteValue = reviewValues[rubric.id]?.note || "";
                    const isExpanded = !!expandedNotes[rubric.id] || !!noteValue.trim();
                    return (
                       <div key={rubric.id} className="bg-[var(--surface-1)] border border-[var(--border-soft)] rounded-xl p-4 transition-colors focus-within:border-[var(--border-strong)]">
                          <div className="flex items-center justify-between mb-3">
                             <div className="text-[14px] font-semibold text-[var(--foreground)] tracking-tight">{rubric.title}</div>
                             <span className="bg-[var(--surface-2)] border border-[var(--border-strong)] text-[var(--foreground)] px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-widest rounded-md">
                                Weight: {rubric.weight}%
                             </span>
                          </div>
                          <div className="flex items-center gap-3 mb-3">
                            <input
                              type="range"
                              min={0}
                              max={10}
                              step={1}
                              className="w-full h-1.5 bg-[var(--surface-2)] rounded-lg appearance-none cursor-pointer accent-[var(--foreground)] outline-none focus:ring-2 focus:ring-[var(--foreground)] focus:ring-offset-2 focus:ring-offset-[var(--background)]"
                              value={reviewValues[rubric.id]?.rating || 0}
                              onChange={(e) => setReviewValue(rubric.id, "rating", Number(e.target.value))}
                            />
                            <div className="bg-[var(--surface-1)] border border-[var(--border-strong)] px-2.5 py-1 rounded-md text-[13px] font-mono font-bold w-10 text-center select-none shadow-sm">
                               {reviewValues[rubric.id]?.rating || 0}
                            </div>
                          </div>

                          {/* Note Field */}
                          {isExpanded ? (
                             <textarea
                               className="w-full text-[13px] bg-transparent border-b-2 border-transparent focus:border-[var(--foreground)] outline-none py-1.5 placeholder-[var(--muted)] resize-none bg-[var(--surface-2)] px-2 rounded-t-md mt-1"
                               placeholder="Add reasoning for manual override..."
                               rows={2}
                               value={noteValue}
                               onChange={(e) => setNoteValue(rubric.id, e.target.value)}
                               onBlur={() => {
                                 if (!noteValue.trim()) setExpandedNotes((prev) => ({ ...prev, [rubric.id]: false }));
                               }}
                             />
                          ) : (
                             <button
                               onClick={() => setExpandedNotes((prev) => ({ ...prev, [rubric.id]: true }))}
                               className="text-[11px] font-semibold text-[var(--muted)] hover:text-[var(--foreground)] transition-colors uppercase tracking-wider flex items-center gap-1 mt-1"
                             >
                                <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5"><path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" /></svg>
                                Add manual reasoning
                             </button>
                          )}
                       </div>
                    );
                  })}
                </div>

                <div className="sticky bottom-[-20px] bg-[var(--surface-1)] pt-4 pb-1 border-t border-[var(--border-soft)] mt-6 flex flex-col sm:flex-row items-center justify-between gap-3 z-10">
                   <div className="text-[11px] font-semibold tracking-wide uppercase text-[var(--muted)]">
                     {reviewSummary.completed === reviewSummary.total ? (
                       <span className="text-[var(--foreground)] flex items-center gap-1">
                         <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5"><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" /></svg>
                         Ready to Finalize
                       </span>
                     ) : (
                       `${reviewSummary.total - reviewSummary.completed} criteria pending`
                     )}
                   </div>
                   <button
                     className="button-primary h-10 px-5 rounded-lg text-[13px] font-semibold tracking-wide disabled:opacity-40 disabled:cursor-not-allowed transition-all w-full sm:w-auto shadow-sm"
                     disabled={reviewSummary.completed !== reviewSummary.total || savingReview}
                     onClick={saveReview}
                   >
                     {savingReview ? "Locking..." : "Finalize & Lock Score"}
                   </button>
                </div>
              </div>
            ) : null}

            {/* 3. AI CHAT SECTION */}
            {activePanel === "ai_chat" ? (
              <div className="flex flex-col h-full animate-fade-in-up">
                 <div className="mb-4">
                   <h2 className="text-lg font-bold tracking-tight text-[var(--foreground)]">AI Assistant</h2>
                 </div>

                 <div className="flex-1 flex flex-col items-center justify-center border-2 border-dashed border-[var(--border-soft)] rounded-xl mb-4 bg-[var(--surface-2)]">
                   <svg className="w-8 h-8 text-[var(--border-strong)] mb-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2"><path strokeLinecap="round" strokeLinejoin="round" d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" /></svg>
                   <p className="text-[13px] font-medium text-[var(--muted)]">Ask the AI questions about the video context.</p>
                 </div>

                 <div className="relative shrink-0">
                    <input
                      disabled
                      placeholder="Ask 'Why did you score Technical Depth low?'"
                      className="w-full input-base px-4 py-3 rounded-xl text-[13.5px] pr-12 cursor-not-allowed opacity-70 shadow-sm"
                    />
                    <button disabled className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--border-strong)]">
                      <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5"><path strokeLinecap="round" strokeLinejoin="round" d="M14 5l7 7m0 0l-7 7m7-7H3" /></svg>
                    </button>
                 </div>
              </div>
            ) : null}

            {/* 4. RUBRIC */}
            {activePanel === "rubric" && (
              <div className="animate-fade-in-up space-y-3">
                 <h2 className="text-lg font-bold text-[var(--foreground)] mb-4">Rubric Specs</h2>
                 {data.rubrics.map((rubric) => (
                   <div key={rubric.id} className="bg-[var(--surface-2)] border border-[var(--border-soft)] rounded-lg p-3">
                     <div className="flex items-center justify-between">
                       <div className="font-semibold text-[14px]">{rubric.title}</div>
                       <span className="text-[11px] font-bold text-[var(--muted)] tracking-wider">
                         {rubric.weight}%
                       </span>
                     </div>
                     <div className="text-[12.5px] text-[var(--muted)] mt-1.5 leading-snug">{rubric.description || "No description provided."}</div>
                   </div>
                 ))}
              </div>
            )}

            {/* 5. SUBMITTED FORM */}
            {activePanel === "submitted_form" && (
               <div className="animate-fade-in-up space-y-3">
                 <h2 className="text-lg font-bold text-[var(--foreground)] mb-4">Submitted Form</h2>
                 {data.formFields.length === 0 ? <p className="text-[13px] text-[var(--muted)]">No form fields submitted.</p> : null}
                 {data.formFields.map((field, index) => {
                   const key = `${field.label || "field"}-${index}`;
                   const value = data.submittedFields[key];
                   if (field.type === "attachment") {
                     const attachments = data.attachments.filter(
                       (attachment) => attachment.formFieldKey === `attachment_${index}`
                     );
                     return (
                       <div key={key} className="bg-[var(--surface-2)] border border-[var(--border-soft)] rounded-lg p-3">
                         <div className="font-semibold text-[13.5px]">{field.label}</div>
                         <div className="text-[12.5px] text-[var(--muted)] mt-1.5 break-all">
                           {attachments.length > 0 ? (
                             attachments.map((attachment) => (
                               <div key={attachment.id} className="mt-1">
                                 <a href={attachment.url} target="_blank" rel="noreferrer" className="text-[var(--foreground)] underline underline-offset-4 decoration-[var(--border-strong)] hover:decoration-[var(--foreground)] transition-colors">
                                   ↗ {attachment.fileName}
                                 </a>
                               </div>
                             ))
                           ) : (
                             "No attachment provided"
                           )}
                         </div>
                       </div>
                     );
                   }
                   return (
                     <div key={key} className="bg-[var(--surface-2)] border border-[var(--border-soft)] rounded-lg p-3">
                       <div className="font-semibold text-[13.5px]">{field.label}</div>
                       <div className="text-[13px] text-[var(--muted)] mt-1.5">{value || "-"}</div>
                     </div>
                   );
                 })}
               </div>
            )}

            {/* 6. ATTACHMENTS */}
            {activePanel === "attachments" && (
              <div className="animate-fade-in-up space-y-3">
                 <h2 className="text-lg font-bold text-[var(--foreground)] mb-4">Attachments</h2>
                 {data.attachments.length === 0 ? (
                   <div className="text-[13px] text-[var(--muted)]">No non-video attachments provided.</div>
                 ) : (
                   data.attachments.map((attachment) => (
                     <div key={attachment.id} className="bg-[var(--surface-2)] border border-[var(--border-soft)] rounded-lg p-3 text-[13px]">
                       <div className="flex flex-col gap-1">
                          <span className="font-semibold text-[var(--foreground)] truncate">{attachment.fileName}</span>
                          <span className="text-[var(--muted)] uppercase text-[10px] tracking-wider font-bold mb-1">{attachment.type} format</span>
                       </div>
                       <div>
                         <a href={attachment.url} target="_blank" rel="noreferrer" className="text-[var(--foreground)] text-[12px] font-medium underline underline-offset-4 decoration-[var(--border-strong)] hover:decoration-[var(--foreground)] transition-colors">
                           Open file ↗
                         </a>
                       </div>
                     </div>
                   ))
                 )}
              </div>
            )}
          </div>
        </div>
      </div>
      ) : null}
    </div>
  );
}
