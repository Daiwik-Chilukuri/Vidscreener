"use client";

import Link from "next/link";
import Footer from "./Footer";

const StepIcon = ({ d }: { d: string }) => (
  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.5">
    <path strokeLinecap="round" strokeLinejoin="round" d={d} />
  </svg>
);

export default function HomeLanding({ isAuthenticated }: { isAuthenticated: boolean }) {
  return (
    <div className="min-h-screen relative bg-[var(--color-bg)] text-[var(--color-text)] selection:bg-[var(--color-primary)] selection:text-white overflow-x-hidden font-sans">

      {/* Ambient glow */}
      <div className="absolute inset-0 z-0 pointer-events-none">
        <div
          aria-hidden="true"
          className="absolute top-0 right-0 w-[50vw] h-[80vh] rounded-full"
          style={{
            background: "radial-gradient(ellipse at center, var(--glow-primary) 0%, transparent 70%)",
            filter: "blur(120px)",
            transform: "translate(10%, -15%)",
          }}
        />
      </div>

      {/* Dot texture */}
      <div
        aria-hidden="true"
        className="absolute inset-0 z-[1] pointer-events-none opacity-[0.025]"
        style={{
          backgroundImage: "radial-gradient(circle, var(--color-border) 0.5px, transparent 0.5px)",
          backgroundSize: "32px 32px",
          maskImage: "radial-gradient(ellipse 70% 80% at 60% 30%, black 20%, transparent 65%)",
          WebkitMaskImage: "radial-gradient(ellipse 70% 80% at 60% 30%, black 20%, transparent 65%)",
        }}
      />

      {/* Decorative: vertical bar chart silhouette — far right */}
      <div aria-hidden="true" className="absolute top-[40%] right-0 z-[1] pointer-events-none opacity-[0.03] hidden lg:flex items-end gap-1.5" style={{ height: "200px", transform: "translateX(40%)" }}>
        {[60, 85, 45, 100, 70, 55, 90, 40].map((h, i) => (
          <div key={i} className="w-2 rounded-t-sm" style={{ height: `${h}%`, background: i % 3 === 0 ? "var(--color-primary)" : "var(--color-border)" }} />
        ))}
      </div>

      <main className="relative z-20 mx-auto max-w-7xl px-5 sm:px-6 pt-10 md:pt-14 pb-28 md:pb-36">

        {/* ============================================================
            HERO
        ============================================================ */}
        <section className="animate-fade-in-up opacity-0 relative z-30">
          <div className="grid grid-cols-1 lg:grid-cols-[1fr_560px] gap-10 lg:gap-14 items-center">

            {/* Left: headline */}
            <div className="lg:pr-4">
              <div className="flex items-center gap-3 mb-8 md:mb-10">
                <div className="h-px w-8 bg-[var(--color-primary)]/40" />
                <span className="text-[10px] font-bold uppercase tracking-[0.25em] text-[var(--color-text-muted)]">
                  AI-Assisted Video Evaluation
                </span>
                <div className="h-px w-8 bg-[var(--color-primary)]/40" />
              </div>

              <h1 className="text-[clamp(2.5rem,5.5vw,4.75rem)] font-black tracking-tight leading-[0.95]">
                <span className="block">Screen videos</span>
                <span className="block mt-2">
                  <span className="text-[var(--color-primary)]">10x faster</span>
                  <span className="text-[var(--color-text-muted)]"> with</span>
                </span>
                <span className="block mt-2 text-[var(--color-text)]">grounded AI</span>
              </h1>

              <p className="mt-7 md:mt-8 text-[16px] leading-relaxed text-[var(--color-text-muted)] max-w-md">
                Replace manual video review with AI that grounds every score in timestamped
                evidence. Evaluators review, override, and decide. AI does the heavy lifting.
              </p>

              <div className="mt-8 md:mt-10 flex flex-col sm:flex-row gap-3">
                {isAuthenticated ? (
                  <Link
                    href="/dashboard"
                    className="h-[48px] px-7 rounded-xl bg-[var(--color-primary)] text-white flex items-center justify-center text-[15px] font-bold tracking-wide hover:opacity-90 transition-all duration-200 focus-visible:ring-2 focus-visible:ring-[var(--color-primary)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--color-bg)] outline-none"
                  >
                    Enter Workspace
                  </Link>
                ) : (
                  <>
                    <Link
                      href="/register"
                      className="h-[48px] px-7 rounded-xl bg-[var(--color-primary)] text-white flex items-center justify-center text-[15px] font-bold tracking-wide hover:opacity-90 transition-all duration-200 focus-visible:ring-2 focus-visible:ring-[var(--color-primary)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--color-bg)] outline-none"
                    >
                      Start evaluating
                    </Link>
                    <Link
                      href="/login"
                      className="h-[48px] px-7 rounded-xl bg-[var(--color-surface)] border border-[var(--color-border)] text-[var(--color-text)] flex items-center justify-center text-[15px] font-semibold tracking-wide hover:bg-[var(--color-border)] transition-all duration-200 focus-visible:ring-2 focus-visible:ring-[var(--color-primary)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--color-bg)] outline-none"
                    >
                      Sign in
                    </Link>
                  </>
                )}
              </div>

              <div className="mt-9 flex items-center gap-5 text-[13px] text-[var(--color-text-muted)] font-medium">
                <span>No credit card</span>
                <span className="text-[var(--color-border)]">·</span>
                <span>Free to start</span>
                <span className="text-[var(--color-border)]">·</span>
                <span>Setup in minutes</span>
              </div>
            </div>

            {/* Right: AI Evaluation Studio Card */}
            <div
              className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] shadow-[var(--shadow-card)] overflow-hidden transition-all duration-700 ease-out lg:[transform:rotateY(-3deg)_perspective(1200px)] lg:hover:[transform:rotateY(0deg)_perspective(1200px)] lg:hover:shadow-[var(--shadow-card-hover)] group cursor-default"
              style={{ willChange: "transform" }}
            >
              {/* Window chrome */}
              <div className="h-9 border-b border-[var(--color-border)] bg-[var(--color-bg)] flex items-center px-4 gap-2">
                <div className="h-2.5 w-2.5 rounded-full bg-[var(--color-primary)]/70" />
                <div className="h-2.5 w-2.5 rounded-full bg-[var(--color-border)]" />
                <div className="h-2.5 w-2.5 rounded-full bg-[var(--color-border)]" />
                <div className="ml-auto mr-auto h-[3px] w-32 rounded-full bg-[var(--color-border)]/50" />
              </div>

              <div className="flex flex-col sm:flex-row">

                {/* Video panel */}
                <div className="flex-1 p-4 sm:p-5 border-b sm:border-b-0 sm:border-r border-[var(--color-border)] bg-[var(--color-surface)] min-w-0">
                  <div className="aspect-video rounded-lg bg-[var(--color-bg)] border border-[var(--color-border)] relative overflow-hidden group/video flex items-center justify-center">
                    {/* Progress bar with AI markers */}
                    <div className="absolute bottom-0 left-0 right-0 h-[3px] bg-[var(--color-border)]">
                      <div className="h-full w-[42%] bg-[var(--color-primary)] rounded-r-full relative">
                        <div className="absolute -top-[3px] left-[30%] w-2 h-2 rounded-full bg-[var(--color-primary)] shadow-[0_0_6px_var(--color-primary)] animate-pulse" />
                        <div className="absolute -top-[3px] left-[65%] w-2 h-2 rounded-full bg-[var(--color-primary)] shadow-[0_0_6px_var(--color-primary)]" />
                      </div>
                    </div>

                    {/* Hover overlay */}
                    <div className="absolute inset-0 opacity-0 group-hover/video:opacity-100 transition-opacity duration-300 bg-gradient-to-t from-black/50 via-transparent to-transparent" />

                    {/* Play button */}
                    <button
                      className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-14 h-14 rounded-full border-2 border-[var(--color-primary)]/50 flex items-center justify-center text-[var(--color-primary)] hover:bg-[var(--color-primary)] hover:text-white hover:border-[var(--color-primary)] transition-all duration-300 sm:group-hover/video:scale-110"
                      aria-label="Play video"
                    >
                      <svg className="w-6 h-6 ml-0.5" fill="currentColor" viewBox="0 0 24 24">
                        <path d="M8 5v14l11-7z" />
                      </svg>
                    </button>

                    {/* AI tooltip */}
                    <div className="hidden sm:block absolute top-[32%] left-1/2 -translate-x-1/2 bg-[var(--color-surface)] border border-[var(--color-border)] text-xs font-semibold px-4 py-2 rounded-lg shadow-[var(--shadow-md)] opacity-0 group-hover/video:opacity-100 transition-all duration-500 delay-150 whitespace-nowrap z-10 pointer-events-none">
                      <span className="text-[var(--color-primary)]">AI Insight</span> · 01:12
                      <div className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 w-2.5 h-2.5 bg-[var(--color-surface)] border-r border-b border-[var(--color-border)] rotate-45" />
                    </div>
                  </div>

                  <div className="mt-3 flex items-center gap-2.5">
                    <span className="h-[5px] w-[5px] rounded-full bg-[var(--color-primary)] animate-pulse" />
                    <span className="text-[11px] text-[var(--color-text-muted)] font-medium tracking-wide">
                      Technical Interview · Senior Engineer
                    </span>
                  </div>
                </div>

                {/* AI Synthesis panel */}
                <div className="p-4 sm:p-5 bg-[var(--color-bg)] sm:w-[260px] shrink-0">
                  <div className="flex items-start justify-between mb-4">
                    <div>
                      <p className="text-[9px] font-bold uppercase tracking-[0.2em] text-[var(--color-text-muted)] mb-1">
                        AI Synthesis
                      </p>
                      <p className="text-[13px] font-bold text-[var(--color-text)] tracking-tight">
                        Evaluation Score
                      </p>
                    </div>
                    <div className="text-[2rem] font-black leading-none text-[var(--color-primary)] tabular-nums">
                      94<span className="text-xs font-semibold text-[var(--color-text-muted)] ml-0.5">/100</span>
                    </div>
                  </div>

                  <p className="text-[12px] text-[var(--color-text-muted)] leading-relaxed mb-4">
                    Strong architectural thinking with clear trade-off analysis.
                  </p>

                  {/* Key moments */}
                  <div className="space-y-2 mb-4">
                    <div className="flex items-start gap-2.5 p-2.5 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] hover:border-[var(--color-primary)]/30 transition-colors duration-200 cursor-pointer">
                      <span className="shrink-0 text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-[var(--color-bg)] border border-[var(--color-border)] text-[var(--color-text-muted)] mt-px">
                        01:12
                      </span>
                      <p className="text-[11px] text-[var(--color-text)] leading-snug font-medium">
                        Introduces system architecture with clear rationale.
                      </p>
                    </div>
                    <div className="flex items-start gap-2.5 p-2.5 rounded-lg border border-[var(--color-primary)]/40 bg-[var(--color-primary)]/5 hover:bg-[var(--color-primary)]/8 transition-colors duration-200 cursor-pointer">
                      <span className="shrink-0 text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-[var(--color-primary)]/10 border border-[var(--color-primary)]/20 text-[var(--color-primary)] mt-px">
                        03:45
                      </span>
                      <p className="text-[11px] text-[var(--color-primary)] leading-snug font-semibold">
                        Resolves primary edge case without prompting.
                      </p>
                    </div>
                  </div>

                  {/* Confidence ribbon */}
                  <div>
                    <p className="text-[9px] font-bold uppercase tracking-[0.2em] text-[var(--color-text-muted)] mb-2">
                      Confidence Ribbon
                    </p>
                    <div className="flex w-full h-[5px] rounded-full overflow-hidden gap-px bg-[var(--color-border)]">
                      <div className="bg-[var(--color-primary)] flex-[2]" />
                      <div className="bg-[var(--color-primary)]/80 flex-1" />
                      <div className="bg-[var(--color-primary)]/25 flex-1" />
                      <div className="bg-[var(--color-primary)] flex-[1.5]" />
                    </div>
                    <div className="flex justify-between mt-1.5 text-[10px] font-semibold">
                      <span className="text-[var(--color-text-muted)]">Low signal</span>
                      <span className="text-[var(--color-primary)]">High confidence</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ============================================================
            HOW IT WORKS
        ============================================================ */}
        <section
          className="mt-32 md:mt-48 animate-fade-in-up opacity-0 relative z-20"
          style={{ animationDelay: "200ms" }}
        >
          <div className="mb-12 md:mb-16">
            <p className="text-[10px] font-bold uppercase tracking-[0.25em] text-[var(--color-text-muted)] mb-4">
              How it works
            </p>
            <h2 className="text-2xl md:text-3xl font-bold tracking-tight text-[var(--color-text)] mb-8">
              From submission to decision in three steps
            </h2>
            <div className="h-px w-16 bg-[var(--color-primary)]/20" />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3">
            {[
              {
                step: "01",
                title: "Configure",
                desc: "Admins set weighted rubrics and custom forms, defining exactly what is being evaluated.",
                icon: "M9.594 3.94c.09-.542.56-.94 1.11-.94h2.593c.55 0 1.02.398 1.11.94l.213 1.281c.063.374.313.686.645.87.074.04.147.083.22.127.324.196.72.257 1.075.124l1.217-.456a1.125 1.125 0 011.37.49l1.296 2.247a1.125 1.125 0 01-.26 1.431l-1.003.827c-.293.24-.438.613-.431.992a6.759 6.759 0 010 .255c-.007.378.138.75.43.99l1.005.828c.424.35.534.954.26 1.43l-1.298 2.247a1.125 1.125 0 01-1.369.491l-1.217-.456c-.355-.133-.75-.072-1.076.124a6.57 6.57 0 01-.22.128c-.331.183-.581.495-.644.869l-.213 1.28c-.09.543-.56.941-1.11.941h-2.594c-.55 0-1.02-.398-1.11-.94l-.213-1.281c-.062-.374-.312-.686-.644-.87a6.52 6.52 0 01-.22-.127c-.325-.196-.72-.257-1.076-.124l-1.217.456a1.125 1.125 0 01-1.369-.49l-1.297-2.247a1.125 1.125 0 01.26-1.431l1.004-.827c.292-.24.437-.613.43-.992a6.932 6.932 0 010-.255c.007-.378-.138-.75-.43-.99l-1.004-.828a1.125 1.125 0 01-.26-1.43l1.297-2.247a1.125 1.125 0 011.37-.491l1.216.456c.356.133.751.072 1.076-.124.072-.044.146-.087.22-.128.332-.183.582-.495.644-.869l.214-1.281z M15 12a3 3 0 11-6 0 3 3 0 016 0z",
              },
              {
                step: "02",
                title: "Submit",
                desc: "Candidates upload video responses through branded pages. Files stream directly to edge storage.",
                icon: "M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5m-13.5-9L12 3m0 0l4.5 4.5M12 3v13.5",
              },
              {
                step: "03",
                title: "Evaluate",
                desc: "AI pre-scores every submission with timestamped evidence. Evaluators review, override, and finalize.",
                icon: "M9.813 15.904L9 18.75l-.813-2.846a4.5 4.5 0 00-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 003.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 003.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 00-3.09 3.09zM18.259 8.715L18 9.75l-.259-1.035a3.375 3.375 0 00-2.455-2.456L14.25 6l1.036-.259a3.375 3.375 0 002.455-2.456L18 2.25l.259 1.035a3.375 3.375 0 002.455 2.456L21.75 6l-1.036.259a3.375 3.375 0 00-2.455 2.456zM16.894 20.567L16.5 21.75l-.394-1.183a2.25 2.25 0 00-1.423-1.423L13.5 18.75l1.183-.394a2.25 2.25 0 001.423-1.423l.394-1.183.394 1.183a2.25 2.25 0 001.423 1.423l1.183.394-1.183.394a2.25 2.25 0 00-1.423 1.423z",
              },
            ].map((item, i) => (
              <div
                key={item.step}
                className={`relative p-8 md:p-12 ${
                  i < 2
                    ? "border-b md:border-b-0 md:border-r border-[var(--color-border)]"
                    : ""
                }`}
              >
                <span
                  aria-hidden="true"
                  className="absolute top-6 md:top-10 right-6 md:right-10 text-[4rem] md:text-[5rem] font-black leading-none text-[var(--color-border)] select-none pointer-events-none"
                >
                  {item.step}
                </span>
                <div className="relative text-[var(--color-primary)]/70 mb-4">
                  <StepIcon d={item.icon} />
                </div>
                <h3 className="relative text-lg font-bold text-[var(--color-text)] tracking-tight">
                  {item.title}
                </h3>
                <p className="relative mt-3 text-[14px] text-[var(--color-text-muted)] leading-relaxed max-w-xs">
                  {item.desc}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* ============================================================
            FEATURES BENTO
        ============================================================ */}
        <section
          className="mt-32 md:mt-44 grid grid-cols-1 md:grid-cols-3 gap-4 animate-fade-in-up opacity-0 relative z-20"
          style={{ animationDelay: "350ms" }}
        >
          {/* Explainable AI — spans 2 */}
          <div className="md:col-span-2 p-8 md:p-10 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] group relative overflow-hidden">
            <div
              aria-hidden="true"
              className="absolute top-0 right-0 w-80 h-80 opacity-[0.03] pointer-events-none"
              style={{
                background: "radial-gradient(circle at 70% 30%, var(--color-primary), transparent 60%)",
              }}
            />
            <div className="relative z-10">
              <div className="flex items-center gap-3 mb-5">
                <div className="text-[var(--color-primary)]/70">
                  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M13 10V3L4 14h7v7l9-11h-7z" />
                  </svg>
                </div>
                <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-[var(--color-primary)]">
                  Core Feature
                </span>
              </div>
              <h3 className="text-xl md:text-2xl font-bold tracking-tight text-[var(--color-text)] mb-4">
                Explainable AI Scoring
              </h3>
              <p className="text-[15px] text-[var(--color-text-muted)] leading-relaxed max-w-xl">
                Every AI score is grounded in exact video moments. Click any timestamp — the video
                jumps to where the evidence lives. No black boxes, just auditable reasoning.
              </p>
              <div className="mt-6 flex flex-wrap gap-x-5 gap-y-2 text-[13px] text-[var(--color-text-muted)]">
                {["Timestamp-grounded evidence", "Per-rubric confidence signals", "One-click override"].map((label) => (
                  <span key={label} className="inline-flex items-center gap-1.5">
                    <span className="h-1.5 w-1.5 rounded-full bg-[var(--color-primary)]" />
                    {label}
                  </span>
                ))}
              </div>
            </div>
          </div>

          {/* Human-in-the-loop */}
          <div className="p-8 md:p-10 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] flex flex-col">
            <div className="flex items-center gap-3 mb-5">
              <div className="text-[var(--color-primary)]/70">
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M15 19.128a9.38 9.38 0 002.625.372 9.337 9.337 0 004.121-.952 4.125 4.125 0 00-7.533-2.493M15 19.128v-.003c0-1.113-.285-2.16-.786-3.07M15 19.128v.106A12.318 12.318 0 018.624 21c-2.331 0-4.512-.645-6.374-1.766l-.001-.109a6.375 6.375 0 0111.964-3.07M12 6.375a3.375 3.375 0 11-6.75 0 3.375 3.375 0 016.75 0zm8.25 2.25a2.625 2.625 0 11-5.25 0 2.625 2.625 0 015.25 0z" />
                </svg>
              </div>
              <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-[var(--color-primary)]">
                Human + AI
              </span>
            </div>
            <h3 className="text-lg font-bold tracking-tight text-[var(--color-text)] mb-3">
              Human-in-the-loop
            </h3>
            <p className="text-[14px] text-[var(--color-text-muted)] leading-relaxed flex-1">
              AI assists, humans decide. Override scores, adjust weights, leave evaluator notes.
              Final judgment always stays with your team.
            </p>
            <div className="mt-6 pt-5 border-t border-[var(--color-border)]">
              <span className="text-[10px] font-bold text-[var(--color-text-muted)] uppercase tracking-[0.15em]">
                Built for evaluator trust
              </span>
            </div>
          </div>

          {/* Enterprise scale */}
          <div className="p-8 md:p-10 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] flex flex-col">
            <div className="flex items-center gap-3 mb-5">
              <div className="text-[var(--color-primary)]/70">
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 21h16.5M4.5 3h15M5.25 3v18m13.5-18v18M9 6.75h1.5m-1.5 3h1.5m-1.5 3h1.5m3-6H15m-1.5 3H15m-1.5 3H15M9 21v-3.375c0-.621.504-1.125 1.125-1.125h3.75c.621 0 1.125.504 1.125 1.125V21" />
                </svg>
              </div>
              <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-[var(--color-primary)]">
                Infrastructure
              </span>
            </div>
            <h3 className="text-lg font-bold tracking-tight text-[var(--color-text)] mb-3">
              Enterprise Scale
            </h3>
            <p className="text-[14px] text-[var(--color-text-muted)] leading-relaxed flex-1">
              Built on Cloudflare&apos;s global edge. Process hundreds of thousands of videos with
              zero infrastructure overhead. Serverless, always available.
            </p>
          </div>

          {/* Multi-tenant */}
          <div className="md:col-span-2 p-8 md:p-10 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] flex flex-col sm:flex-row gap-8 items-start">
            <div className="shrink-0">
              <div className="flex items-center gap-3 mb-4">
                <div className="text-[var(--color-primary)]/70">
                  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 12l8.954-8.955c.44-.439 1.152-.439 1.591 0L21.75 12M4.5 9.75v10.125c0 .621.504 1.125 1.125 1.125H9.75v-4.875c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125V21h4.125c.621 0 1.125-.504 1.125-1.125V9.75M8.25 21h8.25" />
                  </svg>
                </div>
                <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-[var(--color-primary)]">
                  Architecture
                </span>
              </div>
              <div className="flex items-center gap-3 text-[11px] font-semibold text-[var(--color-text-muted)]">
                <span>Admin</span>
                <span className="text-[var(--color-border)]">·</span>
                <span>Evaluator</span>
                <span className="text-[var(--color-border)]">·</span>
                <span>Submitter</span>
              </div>
            </div>
            <div>
              <h3 className="text-lg font-bold tracking-tight text-[var(--color-text)] mb-3">
                Multi-Tenant
              </h3>
              <p className="text-[14px] text-[var(--color-text-muted)] leading-relaxed max-w-lg">
                Admins, evaluators, and submitters each with their own workspace. Organizations
                stay fully isolated with role-based access control.
              </p>
            </div>
          </div>
        </section>

        {/* ============================================================
            BOTTOM CTA
        ============================================================ */}
        <section
          className="mt-28 md:mt-44 animate-fade-in-up opacity-0 relative z-20"
          style={{ animationDelay: "500ms" }}
        >
          <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] overflow-hidden relative">
            <div
              aria-hidden="true"
              className="absolute inset-0 opacity-[0.03] pointer-events-none"
              style={{
                background: "radial-gradient(ellipse at 70% 50%, var(--color-primary), transparent 60%)",
              }}
            />
            <div className="relative z-10 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-8 p-8 md:p-12 lg:py-12">
              <div className="max-w-xl">
                <p className="text-[10px] font-bold uppercase tracking-[0.25em] text-[var(--color-text-muted)] mb-4">
                  Get started
                </p>
                <h3 className="text-2xl md:text-3xl font-bold tracking-tight text-[var(--color-text)] mb-3">
                  Ready to transform your evaluations?
                </h3>
                <p className="text-[15px] text-[var(--color-text-muted)] leading-relaxed">
                  Set up rubrics, invite evaluators, and start screening with AI assistance.
                  No credit card required.
                </p>
              </div>
              <Link
                href="/register"
                className="shrink-0 h-[48px] px-8 rounded-xl bg-[var(--color-primary)] text-white text-[15px] font-bold tracking-wide hover:opacity-90 transition-all duration-200 focus-visible:ring-2 focus-visible:ring-[var(--color-primary)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--color-bg)] outline-none inline-flex items-center"
              >
                Get started free
              </Link>
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
