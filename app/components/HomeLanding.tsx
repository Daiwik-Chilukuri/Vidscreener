"use client";

import Link from "next/link";
import Footer from "./Footer";

export default function HomeLanding({ isAuthenticated }: { isAuthenticated: boolean }) {
  return (
    <div className="min-h-screen relative bg-[var(--color-bg)] text-[var(--color-text)] selection:bg-[var(--color-primary)] selection:text-white overflow-x-hidden font-sans">

      {/* Single ambient coral glow — behind hero, anchors the page without visual noise */}
      <div className="absolute inset-0 z-0 pointer-events-none">
        <div
          aria-hidden="true"
          className="absolute top-[-15%] left-1/2 -translate-x-1/2 w-[80vw] md:w-[55vw] h-[65vh] rounded-full"
          style={{
            background: "radial-gradient(ellipse at center, var(--glow-primary) 0%, transparent 70%)",
            filter: "blur(80px)",
          }}
        />
      </div>

      <main className="relative z-20 mx-auto max-w-7xl px-4 sm:px-6 pt-20 md:pt-36 pb-28 md:pb-36">

        {/* ============================================================
            HERO
        ============================================================ */}
        <section className="flex flex-col items-center text-center animate-fade-in-up opacity-0 relative z-30">

          <div className="inline-flex items-center gap-2 pl-4 pr-5 py-1.5 rounded-full border border-[var(--color-border)] bg-[var(--color-surface)] text-xs font-semibold text-[var(--color-text-muted)] mb-10 md:mb-12 uppercase tracking-widest">
            <span className="flex h-1.5 w-1.5 rounded-full bg-[var(--color-primary)]" />
            VidScreener v3
          </div>

          <h1 className="text-5xl sm:text-6xl lg:text-[clamp(3.5rem,7vw,6.5rem)] font-extrabold tracking-tight leading-[1.02] text-[var(--color-text)] w-full max-w-5xl">
            <span className="text-[var(--color-primary)]">Evaluate with AI.</span>
            <br />
            <span className="whitespace-nowrap headline-accent">Decide with conviction.</span>
          </h1>

          <p className="mt-6 md:mt-8 mx-auto max-w-2xl text-[17px] sm:text-[19px] leading-relaxed text-[var(--color-text-muted)] font-normal text-balance px-2">
            Faster, consistent, and explainable decision-making for admissions, hiring, and program selection. Unifying rigorous human judgment with scalable AI analysis.
          </p>

          <div className="mt-10 md:mt-12 flex flex-col sm:flex-row flex-wrap justify-center gap-4 w-full sm:w-auto px-4">
            {isAuthenticated ? (
              <Link
                href="/dashboard"
                className="w-full sm:w-auto h-14 px-8 rounded-xl bg-[var(--color-primary)] text-white flex items-center justify-center text-[15px] font-bold tracking-wide hover:opacity-90 transition-all duration-200 hover:-translate-y-0.5 shadow-[var(--shadow-cta)] focus-visible:ring-2 focus-visible:ring-[var(--color-primary)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--color-bg)] outline-none"
              >
                Enter Workspace
                <svg className="w-5 h-5 ml-2" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M14 5l7 7m0 0l-7 7m7-7H3" />
                </svg>
              </Link>
            ) : (
              <>
                <Link
                  href="/login"
                  className="w-full sm:w-auto h-14 px-8 rounded-xl bg-[var(--color-surface)] border border-[var(--color-border)] text-[var(--color-text)] flex items-center justify-center text-[15px] font-semibold tracking-wide hover:bg-[var(--color-border)] transition-all duration-200 focus-visible:ring-2 focus-visible:ring-[var(--color-primary)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--color-bg)] outline-none"
                >
                  Sign in
                </Link>
                <Link
                  href="/register"
                  className="w-full sm:w-auto h-14 px-8 rounded-xl bg-[var(--color-primary)] text-white flex items-center justify-center text-[15px] font-bold tracking-wide hover:opacity-90 transition-all duration-200 hover:-translate-y-0.5 shadow-[var(--shadow-cta)] focus-visible:ring-2 focus-visible:ring-[var(--color-primary)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--color-bg)] outline-none"
                >
                  Start evaluating
                </Link>
              </>
            )}
          </div>
        </section>

        {/* ============================================================
            VIDEO PLAYER MOCKUP
        ============================================================ */}
        <section
          aria-label="AI evaluation interface preview"
          className="mt-20 md:mt-36 w-full animate-fade-in-up opacity-0 delay-150 perspective-[2000px] z-20 relative"
          style={{ animationDelay: "150ms" }}
        >
          <h2 className="sr-only">AI Evaluation Interface</h2>

          <div
            className="mx-auto max-w-[1000px] relative rounded-[1.75rem] border border-[var(--color-border)] bg-[var(--color-surface)] shadow-[var(--shadow-card)] overflow-hidden transition-all duration-700 ease-out md:[transform:rotateX(5deg)_scale(0.96)] md:hover:[transform:rotateX(0deg)_scale(1)] md:hover:shadow-[var(--shadow-card-hover)] group cursor-default"
            style={{ willChange: "transform" }}
          >

            <div className="h-10 md:h-11 border-b border-[var(--color-border)] bg-[var(--color-bg)] flex items-center px-4 md:px-5 gap-2.5 w-full relative">
              <div className="h-2.5 md:h-3 w-2.5 md:w-3 rounded-full bg-[var(--color-primary)] opacity-80" />
              <div className="h-2.5 md:h-3 w-2.5 md:w-3 rounded-full bg-[var(--color-border)]" />
              <div className="h-2.5 md:h-3 w-2.5 md:w-3 rounded-full bg-[var(--color-border)]" />
              <div className="absolute left-1/2 -translate-x-1/2 h-[3px] w-28 md:w-44 rounded-full bg-[var(--color-border)] opacity-40" />
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-[1fr_340px]">

              {/* Left: Video player */}
              <div className="p-5 md:p-7 border-b lg:border-b-0 lg:border-r border-[var(--color-border)] flex flex-col justify-center relative bg-[var(--color-surface)]">

                <div className="w-full aspect-video rounded-2xl bg-[var(--color-bg)] border border-[var(--color-border)] relative overflow-hidden group/video flex items-center justify-center">

                  <div className="absolute bottom-0 left-0 right-0 h-1 bg-[var(--color-border)]">
                    <div className="h-full w-[38%] bg-[var(--color-primary)] rounded-r-full" />
                  </div>

                  <div className="absolute inset-0 opacity-0 group-hover/video:opacity-100 transition-opacity duration-300 bg-gradient-to-t from-black/60 via-transparent to-transparent" />

                  <button
                    className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-14 h-14 md:w-16 md:h-16 rounded-full border border-[var(--color-primary)] flex items-center justify-center text-[var(--color-primary)] hover:bg-[var(--color-primary)] hover:text-white transition-all duration-300 md:group-hover/video:scale-110 focus-visible:ring-2 focus-visible:ring-[var(--color-primary)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--color-bg)] outline-none"
                    aria-label="Play video"
                  >
                    <svg className="w-6 h-6 md:w-7 md:h-7 ml-0.5" fill="currentColor" viewBox="0 0 24 24">
                      <path d="M8 5v14l11-7z" />
                    </svg>
                  </button>

                  <div className="hidden lg:block absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-[140%] bg-[var(--color-surface)] border border-[var(--color-border)] text-[var(--color-text)] text-xs font-semibold px-4 py-2 rounded-xl shadow-[var(--shadow-md)] opacity-0 group-hover/video:opacity-100 transition-all duration-500 delay-200 whitespace-nowrap z-10 pointer-events-none">
                    <span className="text-[var(--color-primary)]">AI</span> Context Segment · 01:12
                    <div className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 w-2.5 h-2.5 bg-[var(--color-surface)] border-r border-b border-[var(--color-border)] rotate-45" />
                  </div>
                </div>

                <div className="mt-4 flex items-center gap-3">
                  <div className="h-2 w-2 rounded-full bg-[var(--color-primary)]" />
                  <span className="text-xs text-[var(--color-text-muted)] font-medium tracking-wide">
                    Technical Interview · Senior Engineer · Q4 2025
                  </span>
                </div>
              </div>

              {/* Right: AI Synthesis panel */}
              <div className="p-5 md:p-7 bg-[var(--color-bg)]">

                <div className="flex items-start justify-between mb-5">
                  <div>
                    <h3 className="text-xs font-bold uppercase tracking-widest text-[var(--color-text-muted)] mb-1">AI Synthesis</h3>
                    <h4 className="text-sm font-bold text-[var(--color-text)] tracking-tight">Evaluation Score</h4>
                  </div>
                  <div className="text-4xl font-black leading-none text-[var(--color-primary)]">
                    94<span className="text-sm font-semibold text-[var(--color-text-muted)] ml-1">/100</span>
                  </div>
                </div>

                <p className="text-sm text-[var(--color-text-muted)] leading-relaxed mb-5">
                  Demonstrates structured problem-solving throughout the technical brief. Strong architectural thinking with clear trade-off analysis.
                </p>

                <div className="space-y-3 mb-5">
                  <div className="flex items-start gap-3 p-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] hover:border-[var(--color-primary)]/40 transition-colors duration-200">
                    <span className="shrink-0 text-xs font-mono font-bold px-2 py-1 rounded-md bg-[var(--color-bg)] border border-[var(--color-border)] text-[var(--color-text-muted)] mt-0.5">01:12</span>
                    <p className="text-[13px] text-[var(--color-text)] leading-snug font-medium">Introduces system architecture methodology with clear rationale.</p>
                  </div>
                  <div className="flex items-start gap-3 p-3 rounded-xl border border-[var(--color-primary)]/50 bg-[var(--color-primary)]/5 hover:bg-[var(--color-primary)]/10 transition-colors duration-200">
                    <span className="shrink-0 text-xs font-mono font-bold px-2 py-1 rounded-md bg-[var(--color-primary)]/15 border border-[var(--color-primary)]/30 text-[var(--color-primary)] mt-0.5">03:45</span>
                    <p className="text-[13px] text-[var(--color-primary)] leading-snug font-semibold">Resolves the primary edge case without prompting.</p>
                  </div>
                </div>

                <div>
                  <p className="text-xs font-bold uppercase tracking-widest text-[var(--color-text-muted)] mb-2.5">Confidence Ribbon</p>
                  <div className="flex w-full h-[6px] rounded-full overflow-hidden gap-px bg-[var(--color-border)]">
                    <div className="bg-[var(--color-primary)] flex-1" />
                    <div className="bg-[var(--color-primary)] opacity-80 flex-1" />
                    <div className="bg-[var(--color-primary)] opacity-30 flex-1" />
                    <div className="bg-[var(--color-primary)] flex-1" />
                  </div>
                  <div className="flex justify-between mt-1.5">
                    <span className="text-xs text-[var(--color-text-muted)]">Low signal</span>
                    <span className="text-xs text-[var(--color-primary)] font-semibold">High confidence</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ============================================================
            FEATURES BENTO
        ============================================================ */}
        <section
          className="mt-24 md:mt-40 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 animate-fade-in-up opacity-0 relative z-20"
          style={{ animationDelay: "300ms" }}
        >

          <div className="md:col-span-2 p-8 md:p-10 lg:pr-16 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] hover:border-[var(--color-primary)]/30 transition-colors duration-300">
            <div className="mb-7">
              <div className="h-11 w-11 rounded-xl bg-[var(--color-primary)] flex items-center justify-center mb-6">
                <svg className="w-5 h-5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M13 10V3L4 14h7v7l9-11h-7z" />
                </svg>
              </div>
              <h3 className="text-xl md:text-2xl font-bold tracking-tight text-[var(--color-text)]">Explainable AI Scoring</h3>
            </div>
            <p className="text-[var(--color-text-muted)] text-[15px] md:text-[16px] leading-relaxed max-w-xl">
              AI pre-populates rubric scores with timestamped video evidence. Every score is backed by a specific moment in the recording — reviewers see exactly why the model reached each conclusion, then override or confirm with a single click.
            </p>
            <div className="mt-7 flex flex-wrap items-center gap-4 text-[13px] text-[var(--color-text-muted)]">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-1.5 w-1.5 rounded-full bg-[var(--color-primary)]" />
                Timestamp-grounded evidence
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-1.5 w-1.5 rounded-full bg-[var(--color-primary)]" />
                Per-rubric confidence signals
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-1.5 w-1.5 rounded-full bg-[var(--color-primary)]" />
                One-click override workflow
              </span>
            </div>
          </div>

          <div className="p-8 md:p-10 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] hover:border-[var(--color-primary)]/30 transition-colors duration-300 flex flex-col">
            <div className="h-10 w-10 rounded-xl bg-[var(--color-bg)] border border-[var(--color-border)] flex items-center justify-center mb-6">
              <svg className="w-5 h-5 text-[var(--color-primary)]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5">
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
              </svg>
            </div>
            <h3 className="text-lg font-bold tracking-tight text-[var(--color-text)] mb-3">Human-in-the-loop</h3>
            <p className="text-[var(--color-text-muted)] text-[14px] leading-relaxed flex-1">
              AI assists, humans decide. Override any score, adjust rubric weights, and leave evaluator notes — the final judgment always belongs to your team.
            </p>
            <div className="mt-6 pt-5 border-t border-[var(--color-border)]">
              <span className="text-xs font-semibold text-[var(--color-primary)] uppercase tracking-wider">Calibration dashboard included</span>
            </div>
          </div>

          <div className="md:col-span-2 lg:col-span-3 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] overflow-hidden group relative">
            <div
              aria-hidden="true"
              className="absolute inset-0 -translate-x-full group-hover:translate-x-0 transition-transform duration-700 ease-out"
              style={{ background: "linear-gradient(90deg, rgba(240,84,56,0.12) 0%, rgba(240,84,56,0.06) 60%, transparent 100%)" }}
            />

            <div className="relative z-10 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-8 p-8 md:p-12 lg:py-10">
              <div className="max-w-2xl">
                <h3 className="text-2xl md:text-3xl font-bold tracking-tight text-[var(--color-text)] mb-3">
                  Ready to scale your evaluations?
                </h3>
                <p className="text-[var(--color-text-muted)] text-[15px] md:text-[16px] leading-relaxed">
                  Set up rubrics once, distribute to evaluators, and track AI vs. human calibration across every project. Built for teams processing hundreds of video submissions.
                </p>
              </div>
              <Link
                href="/register"
                className="shrink-0 h-[52px] px-8 py-3.5 rounded-xl bg-[var(--color-primary)] text-white text-[15px] font-bold hover:opacity-90 transition-all duration-200 hover:-translate-y-0.5 shadow-[var(--shadow-deploy)] focus-visible:ring-2 focus-visible:ring-[var(--color-primary)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--color-bg)] outline-none"
              >
                Deploy Organization
              </Link>
            </div>
          </div>

        </section>
      </main>

      <Footer />
    </div>
  );
}
