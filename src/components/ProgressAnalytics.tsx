"use client";

import { useMemo, useState } from "react";
import { buildDailyProgress, type DailyProgressHistory } from "@/lib/daily-progress";

type Props = {
  completedCount: number;
  taskCount: number;
  focusTotal: number;
  notesCount: number;
  history: DailyProgressHistory;
  onStartFocus: () => void;
};

const ranges = [7, 30, 90] as const;
const metrics = [
  { key: "focusMinutes", label: "Focus time", color: "focus", unit: "min", token: "var(--purple)" },
  { key: "completedTasks", label: "Tasks completed", color: "tasks", unit: "tasks", token: "var(--blue)" },
  { key: "flashcardsReviewed", label: "Cards reviewed", color: "cards", unit: "cards", token: "var(--teal)" },
] as const;

function formatMinutes(minutes: number) {
  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;
  return hours ? `${hours}h ${remainingMinutes}m` : `${remainingMinutes}m`;
}

export default function ProgressAnalytics({
  completedCount,
  taskCount,
  focusTotal,
  notesCount,
  history,
  onStartFocus,
}: Props) {
  const [range, setRange] = useState<(typeof ranges)[number]>(30);
  const activity = useMemo(() => buildDailyProgress(range, history), [history, range]);
  const totals = {
    focusMinutes: activity.reduce((sum, day) => sum + day.focusMinutes, 0),
    completedTasks: activity.reduce((sum, day) => sum + day.completedTasks, 0),
    flashcardsReviewed: activity.reduce((sum, day) => sum + day.flashcardsReviewed, 0),
  };
  const reviewedTotal = Object.values(history.flashcardsReviewed).reduce(
    (sum, count) => sum + (Number.isFinite(count) ? Math.max(0, count) : 0),
    0,
  );
  const hasActivity = Object.values(totals).some((value) => value > 0);
  const completionRate = taskCount ? Math.round((completedCount / taskCount) * 100) : 0;

  return (
    <div className="page-content tool-page">
      <div className="page-heading tool-heading">
        <div>
          <div className="eyebrow">
            <span className="live-dot" /> YOUR ACTUAL PROGRESS
          </div>
          <h1>A clearer picture</h1>
          <p>Trends are built strictly from study activity recorded on this device.</p>
        </div>
        <button type="button" className="primary-btn" onClick={onStartFocus} style={{ minHeight: 38, padding: "0 16px" }}>
          Start focus session
        </button>
      </div>

      {/* Crisp KPI Summary Strip */}
      <div
        className="stats-grid analytics-stats"
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
          gap: 12,
        }}
      >
        <div className="stat-card surface" style={{ padding: "16px 16px 14px", borderRadius: 16, display: "grid", gap: 6 }}>
          <div className="stat-label" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 10.5, fontWeight: 700, letterSpacing: "0.08em", color: "var(--quiet)" }}>
            <span>TASKS FINISHED</span>
            <span
              aria-hidden="true"
              style={{
                width: 26,
                height: 26,
                borderRadius: 8,
                display: "grid",
                placeItems: "center",
                color: "var(--blue)",
                background: "color-mix(in srgb, var(--blue) 14%, transparent)",
              }}
            >
              ✓
            </span>
          </div>
          <div className="stat-number" style={{ fontSize: 28, fontWeight: 760, letterSpacing: "-0.04em", fontVariantNumeric: "tabular-nums" }}>
            {completedCount}
            <small style={{ fontSize: 14, fontWeight: 500, color: "var(--muted)", marginLeft: 3 }}>/{taskCount}</small>
          </div>
          <div className="stat-foot" style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12, color: "var(--muted)" }}>
            <span
              aria-hidden="true"
              style={{
                flex: "0 0 56px",
                height: 4,
                borderRadius: 999,
                overflow: "hidden",
                background: "var(--line)",
              }}
            >
              <i style={{ display: "block", height: "100%", width: `${completionRate}%`, background: "var(--blue)", borderRadius: 999 }} />
            </span>
            <span>{taskCount ? `${completionRate}% complete` : "No tasks yet"}</span>
          </div>
        </div>

        <div className="stat-card surface" style={{ padding: "16px 16px 14px", borderRadius: 16, display: "grid", gap: 6 }}>
          <div className="stat-label" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 10.5, fontWeight: 700, letterSpacing: "0.08em", color: "var(--quiet)" }}>
            <span>TOTAL FOCUS TIME</span>
            <span
              aria-hidden="true"
              style={{
                width: 26,
                height: 26,
                borderRadius: 8,
                display: "grid",
                placeItems: "center",
                color: "var(--purple)",
                background: "color-mix(in srgb, var(--purple) 14%, transparent)",
              }}
            >
              ◷
            </span>
          </div>
          <div className="stat-number" style={{ fontSize: 28, fontWeight: 760, letterSpacing: "-0.04em", fontVariantNumeric: "tabular-nums" }}>
            {formatMinutes(focusTotal)}
          </div>
          <div className="stat-foot" style={{ fontSize: 12, color: "var(--muted)" }}>
            <span>Tracked on this device</span>
          </div>
        </div>

        <div className="stat-card surface" style={{ padding: "16px 16px 14px", borderRadius: 16, display: "grid", gap: 6 }}>
          <div className="stat-label" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 10.5, fontWeight: 700, letterSpacing: "0.08em", color: "var(--quiet)" }}>
            <span>SAVED NOTES</span>
            <span
              aria-hidden="true"
              style={{
                width: 26,
                height: 26,
                borderRadius: 8,
                display: "grid",
                placeItems: "center",
                color: "var(--amber)",
                background: "color-mix(in srgb, var(--amber) 14%, transparent)",
              }}
            >
              ▤
            </span>
          </div>
          <div className="stat-number" style={{ fontSize: 28, fontWeight: 760, letterSpacing: "-0.04em", fontVariantNumeric: "tabular-nums" }}>
            {notesCount}
          </div>
          <div className="stat-foot" style={{ fontSize: 12, color: "var(--muted)" }}>
            <span>In your private library</span>
          </div>
        </div>

        <div className="stat-card surface" style={{ padding: "16px 16px 14px", borderRadius: 16, display: "grid", gap: 6 }}>
          <div className="stat-label" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 10.5, fontWeight: 700, letterSpacing: "0.08em", color: "var(--quiet)" }}>
            <span>CARDS REVIEWED</span>
            <span
              aria-hidden="true"
              style={{
                width: 26,
                height: 26,
                borderRadius: 8,
                display: "grid",
                placeItems: "center",
                color: "var(--teal)",
                background: "color-mix(in srgb, var(--teal) 14%, transparent)",
              }}
            >
              ✦
            </span>
          </div>
          <div className="stat-number" style={{ fontSize: 28, fontWeight: 760, letterSpacing: "-0.04em", fontVariantNumeric: "tabular-nums" }}>
            {reviewedTotal}
          </div>
          <div className="stat-foot" style={{ fontSize: 12, color: "var(--muted)" }}>
            <span>Review sessions completed</span>
          </div>
        </div>
      </div>

      {/* Study Rhythm Panel */}
      <section className="surface progress-chart-panel" style={{ padding: 20, display: "grid", gap: 18 }}>
        <div
          className="progress-chart-heading"
          style={{
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 12,
            paddingBottom: 14,
            borderBottom: "1px solid var(--line-soft)",
          }}
        >
          <div style={{ display: "grid", gap: 3 }}>
            <div className="section-kicker">YOUR STUDY RHYTHM</div>
            <h2 style={{ margin: 0, fontSize: 19, letterSpacing: "-0.025em" }}>Activity over time</h2>
            <p style={{ margin: 0, fontSize: 12.5, color: "var(--muted)" }}>Daily focus, completed tasks, and flashcard reviews</p>
          </div>
          <div
            className="analytics-range"
            role="group"
            aria-label="Progress chart date range"
            style={{
              display: "inline-flex",
              gap: 4,
              padding: 4,
              borderRadius: 999,
              background: "var(--panel-2)",
              border: "1px solid var(--line-soft)",
            }}
          >
            {ranges.map((days) => {
              const active = range === days;
              return (
                <button
                  key={days}
                  type="button"
                  aria-pressed={active}
                  className={active ? "active" : ""}
                  onClick={() => setRange(days)}
                  style={{
                    minHeight: 30,
                    padding: "0 13px",
                    borderRadius: 999,
                    border: "none",
                    fontSize: 12,
                    fontWeight: active ? 700 : 500,
                    background: active ? "var(--panel)" : "transparent",
                    color: active ? "var(--text)" : "var(--muted)",
                    boxShadow: active ? "0 1px 3px rgba(0,0,0,0.12)" : "none",
                  }}
                >
                  {days}d
                </button>
              );
            })}
          </div>
        </div>

        {hasActivity ? (
          <div className="progress-series-list" style={{ display: "grid", gap: 14 }}>
            {metrics.map((metric) => {
              const max = Math.max(1, ...activity.map((day) => day[metric.key]));
              const total = totals[metric.key];
              return (
                <section
                  className={`progress-series ${metric.color}`}
                  key={metric.key}
                  style={{
                    padding: "14px 16px",
                    borderRadius: 14,
                    background: "var(--panel-2)",
                    border: "1px solid var(--line-soft)",
                    display: "grid",
                    gap: 12,
                  }}
                >
                  <div className="progress-series-heading" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
                    <span style={{ display: "inline-flex", alignItems: "center", gap: 8, fontSize: 13, fontWeight: 600 }}>
                      <i
                        aria-hidden="true"
                        style={{
                          width: 8,
                          height: 8,
                          borderRadius: 999,
                          background: metric.token,
                        }}
                      />
                      {metric.label}
                    </span>
                    <b style={{ fontSize: 13.5, fontWeight: 760, fontVariantNumeric: "tabular-nums", color: metric.token }}>
                      {metric.key === "focusMinutes" ? formatMinutes(total) : `${total} ${metric.unit}`}
                    </b>
                  </div>
                  <div
                    className="progress-bars"
                    role="img"
                    aria-label={`${metric.label} for the last ${range} days`}
                    style={{
                      display: "grid",
                      gridTemplateColumns: `repeat(${activity.length}, minmax(0, 1fr))`,
                      gap: range === 90 ? 2 : range === 30 ? 4 : 8,
                      alignItems: "end",
                      height: 86,
                    }}
                  >
                    {activity.map((day, index) => {
                      const value = day[metric.key];
                      const showLabel = range === 7 || index % (range === 30 ? 7 : 14) === 0;
                      const heightPct = value ? Math.max(8, (value / max) * 100) : 0;
                      return (
                        <div
                          className="progress-bar-day"
                          key={day.key}
                          style={{ display: "grid", gridTemplateRows: "1fr 14px", gap: 4, height: "100%", alignItems: "end" }}
                        >
                          <span
                            className="progress-bar-track"
                            title={`${day.label}: ${value} ${metric.unit}`}
                            aria-hidden="true"
                            style={{
                              display: "flex",
                              alignItems: "flex-end",
                              height: "100%",
                              borderRadius: 4,
                              background: "color-mix(in srgb, var(--line-soft) 55%, transparent)",
                              overflow: "hidden",
                            }}
                          >
                            <i
                              style={{
                                display: "block",
                                width: "100%",
                                height: `${heightPct}%`,
                                background: metric.token,
                                borderRadius: "4px 4px 1px 1px",
                                transition: "height 0.28s ease",
                              }}
                            />
                          </span>
                          <small style={{ fontSize: 9.5, color: "var(--quiet)", textAlign: "center", whiteSpace: "nowrap", overflow: "hidden" }}>
                            {showLabel ? day.label : ""}
                          </small>
                        </div>
                      );
                    })}
                  </div>
                </section>
              );
            })}
          </div>
        ) : (
          <div className="analytics-empty empty-state" style={{ padding: "36px 16px", gap: 8 }}>
            <span
              className="empty-icon"
              aria-hidden="true"
              style={{
                width: 44,
                height: 44,
                borderRadius: 12,
                color: "var(--accent)",
                background: "color-mix(in srgb, var(--accent) 12%, var(--panel-2))",
                borderColor: "color-mix(in srgb, var(--accent) 30%, transparent)",
              }}
            >
              ↗
            </span>
            <b>Your progress starts with the next session.</b>
            <p style={{ margin: 0, maxWidth: 420, fontSize: 13, color: "var(--muted)", lineHeight: 1.55 }}>
              Focus time, task completions, and flashcard reviews will appear here as you use Student OS. Nothing is estimated or filled in.
            </p>
            <button type="button" className="primary-btn" onClick={onStartFocus} style={{ marginTop: 6 }}>
              Start a focus session
            </button>
          </div>
        )}

        {hasActivity && (
          <div
            className="progress-chart-foot"
            style={{
              display: "flex",
              flexWrap: "wrap",
              justifyContent: "space-between",
              gap: 8,
              paddingTop: 12,
              borderTop: "1px solid var(--line-soft)",
              fontSize: 11.5,
              color: "var(--quiet)",
            }}
          >
            <span>Each activity chart scales to its own daily peak.</span>
            <span>Saved privately on this device</span>
          </div>
        )}
      </section>
    </div>
  );
}
