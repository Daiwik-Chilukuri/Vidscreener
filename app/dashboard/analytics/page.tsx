"use client";

export default function AnalyticsPage() {
  return (
    <div className="animate-fade-in-up opacity-0 space-y-8">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[var(--color-text-muted)] mb-2">Insights</p>
          <h1 className="text-2xl font-bold tracking-tight text-[var(--color-text)]">Analytics Preview</h1>
          <p className="mt-1 text-[14px] text-[var(--color-text-muted)]">Calibration and performance signals — design preview with sample data.</p>
        </div>
        <span className="text-[9px] font-bold uppercase tracking-[0.15em] px-2.5 py-1 rounded-full border border-[var(--color-primary)]/30 bg-[var(--color-primary)]/5 text-[var(--color-primary)]">
          Preview
        </span>
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {[
          { label: "Total Submissions", value: "1,204", sub: "12% vs last month", up: true },
          { label: "AI vs Human Deviation", value: "4.2%", sub: "Highly calibrated", up: null },
          { label: "Avg Throughput", value: "42", unit: "/ day", sub: "+5 from baseline", up: true },
        ].map((stat) => (
          <div key={stat.label} className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5">
            <div className="text-[10px] font-bold uppercase tracking-[0.15em] text-[var(--color-text-muted)] mb-2">{stat.label}</div>
            <div className="flex items-baseline gap-1.5">
              <span className="text-[2rem] font-black text-[var(--color-text)] tabular-nums leading-none">{stat.value}</span>
              {stat.unit && <span className="text-[13px] text-[var(--color-text-muted)] font-medium">{stat.unit}</span>}
            </div>
            <div className={`mt-2 text-[12px] font-semibold flex items-center gap-1 ${stat.up === true ? "text-emerald-400" : stat.up === false ? "text-rose-400" : "text-[var(--color-text-muted)]"}`}>
              {stat.up === true && (
                <svg className="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><path strokeLinecap="round" strokeLinejoin="round" d="M5 15l7-7 7 7" /></svg>
              )}
              {stat.up === false && (
                <svg className="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" /></svg>
              )}
              {stat.sub}
            </div>
          </div>
        ))}
      </div>

      {/* Submission velocity chart */}
      <div>
        <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[var(--color-text-muted)] mb-3">Signal Details</p>
        <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6 md:p-8">
          <div className="flex items-center justify-between mb-8">
            <div>
              <h3 className="text-[15px] font-bold text-[var(--color-text)]">Submission Velocity</h3>
              <p className="text-[12px] text-[var(--color-text-muted)] mt-1">Daily cadence of new submissions vs completed evaluations.</p>
            </div>
            <div className="flex items-center gap-4 text-[11px] font-semibold">
              <span className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-sm bg-[var(--color-text)]" /> Submitted</span>
              <span className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-sm bg-[var(--color-border)]" /> Reviewed</span>
            </div>
          </div>
          <div className="relative h-[220px] w-full">
            <div className="absolute inset-0 flex flex-col justify-between z-0">
              {Array.from({ length: 5 }).map((_, i) => (
                <div key={i} className="w-full border-t border-dashed border-[var(--color-border)]/50" />
              ))}
            </div>
            <svg className="absolute inset-0 z-10 w-full h-full" preserveAspectRatio="none" viewBox="0 0 100 100">
              <path d="M0,85 Q15,80 25,65 T45,55 T65,35 T85,25 T100,10" fill="none" stroke="var(--color-border)" strokeWidth="2" />
              <path d="M0,75 Q10,65 20,40 T40,25 T60,15 T80,10 T100,2" fill="none" stroke="var(--color-primary)" strokeWidth="2.5" />
            </svg>
          </div>
        </div>
      </div>

      {/* Bottom charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* AI Variance */}
        <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6 md:p-8">
          <h3 className="text-[15px] font-bold text-[var(--color-text)] mb-1">AI Variance by Criterion</h3>
          <p className="text-[12px] text-[var(--color-text-muted)] mb-6">Percentage of evaluations where human overturned AI score.</p>
          <div className="space-y-5">
            {[
              { name: "Technical Depth", val: 12 },
              { name: "Communication", val: 34, warn: true },
              { name: "System Design", val: 8 },
              { name: "Cultural Fit", val: 18 },
            ].map((r) => (
              <div key={r.name}>
                <div className="flex justify-between text-[12px] mb-1.5">
                  <span className="text-[var(--color-text)] font-medium">{r.name}</span>
                  <span className="text-[var(--color-text-muted)] font-mono text-[11px]">{r.val}%</span>
                </div>
                <div className="h-1.5 w-full bg-[var(--color-bg)] rounded-full overflow-hidden">
                  <div className={`h-full rounded-full transition-all ${r.warn ? "bg-amber-400" : "bg-[var(--color-primary)]"}`} style={{ width: `${r.val}%` }} />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Evaluator consistency */}
        <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6 md:p-8">
          <h3 className="text-[15px] font-bold text-[var(--color-text)] mb-1">Evaluator Consistency</h3>
          <p className="text-[12px] text-[var(--color-text-muted)] mb-6">Calibration drift across reviewers against org baseline.</p>
          <div className="flex items-end justify-around gap-2 h-[160px] px-2">
            {[
              { id: "Jenna", h: 80, active: false },
              { id: "Mark", h: 65, active: false },
              { id: "Alice", h: 95, active: true },
              { id: "Chris", h: 45, active: false },
              { id: "Zoe", h: 70, active: false },
            ].map((b) => (
              <div key={b.id} className="flex flex-col items-center gap-2 w-[16%]">
                <div className={`w-full max-w-[36px] rounded-t-md transition-all ${b.active ? "bg-rose-400" : "bg-[var(--color-border)]"}`} style={{ height: `${b.h}%` }} />
                <span className="text-[10px] font-semibold text-[var(--color-text-muted)]">{b.id}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
