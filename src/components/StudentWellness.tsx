"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import AIAnswer from "@/components/AIAnswer";
import { readAPIResponse } from "@/lib/api-client";
import { apiUrl } from "@/lib/api-url";

type MoodId = "calm" | "focused" | "tired" | "stressed" | "energized";

type WellnessEntry = {
  id: string;
  date: string;
  sleepHours: number | null;
  waterCups: number;
  mood: MoodId | null;
  energy: number | null; // 1..5
  note: string;
};

type HabitItem = {
  id: string;
  label: string;
  doneDates: string[];
};

type WellnessStore = {
  enabled: boolean;
  breakIntervalMin: number;
  dailyWaterGoal: number;
  entries: WellnessEntry[];
  habits: HabitItem[];
};

const STORAGE_KEY = "student-os-wellness-v1";

const DEFAULT_HABITS: HabitItem[] = [
  { id: "stretch", label: "5-minute stretch break", doneDates: [] },
  { id: "screen-break", label: "20-20-20 eye rest from screens", doneDates: [] },
  { id: "walk", label: "Short walk or fresh air", doneDates: [] },
];

const MOOD_OPTIONS: { id: MoodId; label: string; hint: string }[] = [
  { id: "energized", label: "Energized", hint: "High momentum" },
  { id: "focused", label: "Focused", hint: "Locked in" },
  { id: "calm", label: "Calm", hint: "Steady pace" },
  { id: "tired", label: "Tired", hint: "Take it light" },
  { id: "stressed", label: "Stressed", hint: "Pause & breathe" },
];

function MoodIcon({ id, size = 15 }: { id: MoodId; size?: number }) {
  const props = {
    width: size,
    height: size,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.9,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true,
    style: { flexShrink: 0 },
  };
  switch (id) {
    case "energized":
      return (
        <svg {...props}>
          <path d="M13 2 4 14h7l-1 8 9-12h-7l1-8Z" />
        </svg>
      );
    case "focused":
      return (
        <svg {...props}>
          <circle cx="12" cy="12" r="9" />
          <circle cx="12" cy="12" r="4" />
          <circle cx="12" cy="12" r="1" fill="currentColor" stroke="none" />
        </svg>
      );
    case "calm":
      return (
        <svg {...props}>
          <path d="M12 20c5-1.5 8-5.5 8-11 0-2-1-4-3-5-3.5 0-5 2-5 4 0-2-1.5-4-5-4-2 1-3 3-3 5 0 5.5 3 9.5 8 11Z" />
          <path d="M12 12v8" />
        </svg>
      );
    case "tired":
      return (
        <svg {...props}>
          <path d="M21 12.8A8.5 8.5 0 1 1 11.2 3a6.6 6.6 0 0 0 9.8 9.8Z" />
        </svg>
      );
    case "stressed":
      return (
        <svg {...props}>
          <path d="M2 12h4l2-5 4 10 2-5h8" />
        </svg>
      );
  }
}

function todayKey(): string {
  return new Date().toISOString().slice(0, 10);
}

function loadStore(): WellnessStore {
  if (typeof window === "undefined") {
    return { enabled: true, breakIntervalMin: 45, dailyWaterGoal: 8, entries: [], habits: DEFAULT_HABITS };
  }
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return { enabled: true, breakIntervalMin: 45, dailyWaterGoal: 8, entries: [], habits: DEFAULT_HABITS };
    }
    const parsed = JSON.parse(raw) as Partial<WellnessStore>;
    return {
      enabled: parsed.enabled !== false,
      breakIntervalMin: Number(parsed.breakIntervalMin) || 45,
      dailyWaterGoal: Math.max(4, Math.min(16, Number(parsed.dailyWaterGoal) || 8)),
      entries: Array.isArray(parsed.entries) ? parsed.entries : [],
      habits: Array.isArray(parsed.habits) && parsed.habits.length ? parsed.habits : DEFAULT_HABITS,
    };
  } catch {
    return { enabled: true, breakIntervalMin: 45, dailyWaterGoal: 8, entries: [], habits: DEFAULT_HABITS };
  }
}

function saveStore(store: WellnessStore) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
  } catch {
    // Ignore storage errors safely.
  }
}

export default function StudentWellness({
  onStatus,
}: {
  onStatus?: (message: string) => void;
}) {
  const [store, setStore] = useState<WellnessStore>(() => loadStore());
  const [sleepInput, setSleepInput] = useState("");
  const [newHabit, setNewHabit] = useState("");
  const [advisorPrompt, setAdvisorPrompt] = useState("");
  const [advisorReply, setAdvisorReply] = useState("");
  const [advisorBusy, setAdvisorBusy] = useState(false);
  const [advisorError, setAdvisorError] = useState("");

  useEffect(() => {
    saveStore(store);
  }, [store]);

  const today = todayKey();
  const todayEntry = useMemo<WellnessEntry>(
    () =>
      store.entries.find((e) => e.date === today) || {
        id: today,
        date: today,
        sleepHours: null,
        waterCups: 0,
        mood: null,
        energy: null,
        note: "",
      },
    [store.entries, today],
  );

  function upsertToday(patch: Partial<WellnessEntry>) {
    setStore((curr) => {
      const idx = curr.entries.findIndex((e) => e.date === today);
      const nextEntry: WellnessEntry = { ...todayEntry, ...patch, id: today, date: today };
      const entries =
        idx >= 0
          ? curr.entries.map((e, i) => (i === idx ? nextEntry : e))
          : [nextEntry, ...curr.entries].slice(0, 60);
      return { ...curr, entries };
    });
  }

  function toggleHabit(habitId: string) {
    setStore((curr) => ({
      ...curr,
      habits: curr.habits.map((h) => {
        if (h.id !== habitId) return h;
        const done = h.doneDates.includes(today);
        return {
          ...h,
          doneDates: done ? h.doneDates.filter((d) => d !== today) : [...h.doneDates, today],
        };
      }),
    }));
  }

  function addHabit(e: FormEvent) {
    e.preventDefault();
    const label = newHabit.trim();
    if (!label) return;
    setStore((curr) => ({
      ...curr,
      habits: [...curr.habits, { id: `h-${Date.now()}`, label: label.slice(0, 60), doneDates: [] }],
    }));
    setNewHabit("");
  }

  function clearAllWellnessData() {
    if (!window.confirm("Delete all local Student Wellness check-ins and routines from this device?")) return;
    const reset: WellnessStore = {
      enabled: store.enabled,
      breakIntervalMin: 45,
      dailyWaterGoal: 8,
      entries: [],
      habits: DEFAULT_HABITS,
    };
    setStore(reset);
    onStatus?.("Wellness entries cleared from this device.");
  }

  function exportWellness() {
    const blob = new Blob([JSON.stringify(store, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `student-os-wellness-${today}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
    onStatus?.("Exported your private wellness backup.");
  }

  async function askAdvisor(e: FormEvent) {
    e.preventDefault();
    const q = advisorPrompt.trim();
    if (!q || advisorBusy) return;
    setAdvisorBusy(true);
    setAdvisorError("");
    try {
      const form = new FormData();
      form.set("feature", "tutor");
      form.set(
        "prompt",
        `Student Wellness Advisor (non-medical, supportive, practical study-routine advice ONLY; never diagnose or prescribe; if the student mentions serious or persistent health concerns, gently encourage speaking to a trusted adult or healthcare professional). Student question: ${q}`,
      );
      const res = await fetch(apiUrl("/api/ai"), { method: "POST", body: form });
      const data = await readAPIResponse<{ answer: string }>(res);
      if (!data.ok) {
        setAdvisorError(data.error);
        return;
      }
      setAdvisorReply(data.data.answer);
    } catch {
      setAdvisorError("Could not reach the AI study advisor right now. Check your internet connection.");
    } finally {
      setAdvisorBusy(false);
    }
  }

  const avgSleep = useMemo(() => {
    const valid = store.entries.filter((e) => typeof e.sleepHours === "number" && e.sleepHours > 0).slice(0, 7);
    if (!valid.length) return null;
    const sum = valid.reduce((acc, e) => acc + (e.sleepHours || 0), 0);
    return Math.round((sum / valid.length) * 10) / 10;
  }, [store.entries]);

  const habitsDoneToday = store.habits.filter((h) => h.doneDates.includes(today)).length;
  const hydrationPct = Math.min(100, Math.round((todayEntry.waterCups / store.dailyWaterGoal) * 100));
  const activeMoodObj = MOOD_OPTIONS.find((m) => m.id === todayEntry.mood);

  return (
    <div className="page-content tool-page sos-module-page">
      <div className="page-heading tool-heading">
        <div>
          <div className="eyebrow">
            <span className="live-dot" /> PRIVATE · LOCAL ONLY
          </div>
          <h1>Student Wellness</h1>
          <p>Optional healthy routines, breaks, and gentle reflection. Never shared in Community or Study XP.</p>
        </div>
        <div className="heading-actions">
          <button
            type="button"
            className="subtle-button"
            onClick={() => setStore((curr) => ({ ...curr, enabled: !curr.enabled }))}
            style={{
              minHeight: 36,
              padding: "0 14px",
              borderColor: store.enabled ? "color-mix(in srgb, var(--teal) 45%, transparent)" : undefined,
              color: store.enabled ? "var(--teal)" : undefined,
            }}
          >
            {store.enabled ? "● Tracking On" : "Tracking Paused"}
          </button>
        </div>
      </div>

      {/* Gentle non-medical disclaimer pill */}
      <section
        className="surface sos-disclaimer-banner"
        role="note"
        style={{
          padding: "11px 16px",
          borderRadius: 14,
          fontSize: 12.5,
          lineHeight: 1.5,
          color: "var(--muted)",
          background: "color-mix(in srgb, var(--blue) 8%, var(--panel))",
          borderColor: "color-mix(in srgb, var(--blue) 24%, var(--line))",
        }}
      >
        <b style={{ color: "var(--text)" }}>Not a medical tool:</b> Student Wellness supports everyday study balance only — it does not diagnose, treat, or replace a trusted adult, counselor, or healthcare professional.
      </section>

      {!store.enabled ? (
        <section className="surface empty-state" style={{ padding: "36px 16px", gap: 8 }}>
          <h3 style={{ margin: 0, fontSize: 16 }}>Wellness tracking is paused</h3>
          <p style={{ margin: 0, maxWidth: 420, fontSize: 13, color: "var(--muted)" }}>
            Your past entries remain stored privately on this device. Resume anytime using &ldquo;Tracking Paused&rdquo; above.
          </p>
        </section>
      ) : (
        <>
          {/* Clean KPI Summary Strip */}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", gap: 12 }}>
            <div className="surface" style={{ padding: "14px 15px", borderRadius: 14, display: "grid", gap: 4 }}>
              <small style={{ fontSize: 10, fontWeight: 700, letterSpacing: "0.08em", color: "var(--quiet)" }}>TODAY&apos;S MOOD</small>
              <strong style={{ fontSize: 19, fontWeight: 740, display: "inline-flex", alignItems: "center", gap: 8 }}>
                {activeMoodObj ? (
                  <>
                    <span style={{ color: "var(--accent)", display: "inline-flex" }}>
                      <MoodIcon id={activeMoodObj.id} size={18} />
                    </span>
                    {activeMoodObj.label}
                  </>
                ) : (
                  "Unset"
                )}
              </strong>
              <span style={{ fontSize: 11.5, color: "var(--muted)" }}>
                {activeMoodObj
                  ? `${activeMoodObj.hint}${todayEntry.energy ? ` · Energy ${todayEntry.energy}/5` : ""}`
                  : todayEntry.energy
                    ? `Energy ${todayEntry.energy}/5`
                    : "Tap below to log"}
              </span>
            </div>

            <div className="surface" style={{ padding: "14px 15px", borderRadius: 14, display: "grid", gap: 4 }}>
              <small style={{ fontSize: 10, fontWeight: 700, letterSpacing: "0.08em", color: "var(--quiet)" }}>HYDRATION</small>
              <strong style={{ fontSize: 19, fontWeight: 740, fontVariantNumeric: "tabular-nums" }}>
                {todayEntry.waterCups}
                <span style={{ fontSize: 13, fontWeight: 500, color: "var(--muted)" }}> / {store.dailyWaterGoal} cups</span>
              </strong>
              <span style={{ height: 4, borderRadius: 999, background: "var(--line)", overflow: "hidden", marginTop: 2 }}>
                <i style={{ display: "block", height: "100%", width: `${hydrationPct}%`, background: "var(--blue)", borderRadius: 999 }} />
              </span>
            </div>

            <div className="surface" style={{ padding: "14px 15px", borderRadius: 14, display: "grid", gap: 4 }}>
              <small style={{ fontSize: 10, fontWeight: 700, letterSpacing: "0.08em", color: "var(--quiet)" }}>7-DAY AVG SLEEP</small>
              <strong style={{ fontSize: 19, fontWeight: 740, fontVariantNumeric: "tabular-nums" }}>
                {avgSleep !== null ? `${avgSleep}h` : "—"}
              </strong>
              <span style={{ fontSize: 11.5, color: "var(--muted)" }}>
                {todayEntry.sleepHours ? `Today: ${todayEntry.sleepHours}h` : "No log today"}
              </span>
            </div>

            <div className="surface" style={{ padding: "14px 15px", borderRadius: 14, display: "grid", gap: 4 }}>
              <small style={{ fontSize: 10, fontWeight: 700, letterSpacing: "0.08em", color: "var(--quiet)" }}>HABITS TODAY</small>
              <strong style={{ fontSize: 19, fontWeight: 740, fontVariantNumeric: "tabular-nums" }}>
                {habitsDoneToday}
                <span style={{ fontSize: 13, fontWeight: 500, color: "var(--muted)" }}> / {store.habits.length}</span>
              </strong>
              <span style={{ fontSize: 11.5, color: "var(--muted)" }}>Gentle &amp; zero pressure</span>
            </div>
          </div>

          <div
            className="sos-module-grid"
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))",
              gap: 14,
              alignItems: "start",
            }}
          >
            {/* Today's Check-in Card */}
            <section className="surface sos-module-card" style={{ padding: 20, display: "grid", gap: 15 }}>
              <div style={{ display: "grid", gap: 3 }}>
                <div className="section-kicker">TODAY&apos;S CHECK-IN</div>
                <h3 style={{ margin: 0, fontSize: 17.5 }}>How are you feeling today?</h3>
              </div>

              <div className="sos-chip-row" role="group" aria-label="Mood check-in" style={{ display: "flex", flexWrap: "wrap", gap: 7 }}>
                {MOOD_OPTIONS.map((m) => {
                  const active = todayEntry.mood === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      className={`sos-select-chip${active ? " active" : ""}`}
                      onClick={() => upsertToday({ mood: active ? null : m.id })}
                      style={{
                        minHeight: 36,
                        padding: "0 14px",
                        borderRadius: 999,
                        fontSize: 12.5,
                        fontWeight: active ? 700 : 550,
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 7,
                        border: active
                          ? "1px solid color-mix(in srgb, var(--accent) 60%, transparent)"
                          : "1px solid var(--line)",
                        background: active ? "color-mix(in srgb, var(--accent) 16%, var(--panel-2))" : "var(--panel-2)",
                        color: active ? "var(--text)" : "var(--muted)",
                        transition: "transform 0.14s ease, border-color 0.18s ease, background-color 0.18s ease, color 0.18s ease",
                      }}
                    >
                      <span style={{ color: active ? "var(--accent)" : "var(--quiet)", display: "inline-flex" }}>
                        <MoodIcon id={m.id} size={14} />
                      </span>
                      {m.label}
                    </button>
                  );
                })}
              </div>

              <div
                className="sos-module-subrow"
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 8,
                  paddingTop: 10,
                  borderTop: "1px solid var(--line-soft)",
                }}
              >
                <span style={{ fontSize: 12.5, color: "var(--muted)", fontWeight: 500 }}>Energy level (optional)</span>
                <div className="sos-chip-row" style={{ display: "flex", gap: 5 }}>
                  {[1, 2, 3, 4, 5].map((lvl) => {
                    const active = todayEntry.energy === lvl;
                    return (
                      <button
                        key={lvl}
                        type="button"
                        className={`sos-select-chip${active ? " active" : ""}`}
                        onClick={() => upsertToday({ energy: active ? null : lvl })}
                        style={{
                          width: 32,
                          height: 32,
                          borderRadius: 999,
                          fontSize: 12,
                          fontWeight: 700,
                          border: active
                            ? "1px solid color-mix(in srgb, var(--teal) 55%, transparent)"
                            : "1px solid var(--line)",
                          background: active ? "color-mix(in srgb, var(--teal) 15%, var(--panel-2))" : "var(--panel-2)",
                          color: active ? "var(--text)" : "var(--muted)",
                        }}
                      >
                        {lvl}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div
                className="sos-module-subrow"
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 8,
                  paddingTop: 10,
                  borderTop: "1px solid var(--line-soft)",
                }}
              >
                <span style={{ fontSize: 12.5, color: "var(--muted)", fontWeight: 500 }}>
                  Hydration ({todayEntry.waterCups} / {store.dailyWaterGoal} cups)
                </span>
                <div className="sos-chip-row" style={{ display: "flex", gap: 6 }}>
                  <button
                    type="button"
                    className="subtle-button"
                    onClick={() => upsertToday({ waterCups: Math.max(0, todayEntry.waterCups - 1) })}
                    style={{ minHeight: 32, padding: "0 11px", fontSize: 12 }}
                  >
                    −1 cup
                  </button>
                  <button
                    type="button"
                    className="primary-btn"
                    onClick={() => upsertToday({ waterCups: Math.min(24, todayEntry.waterCups + 1) })}
                    style={{ minHeight: 32, padding: "0 13px", fontSize: 12 }}
                  >
                    +1 cup
                  </button>
                </div>
              </div>

              <form
                className="sos-module-inline-form"
                onSubmit={(e) => {
                  e.preventDefault();
                  const val = Number(sleepInput);
                  if (!Number.isFinite(val) || val <= 0 || val > 24) return;
                  upsertToday({ sleepHours: Math.round(val * 10) / 10 });
                  setSleepInput("");
                  onStatus?.("Sleep log saved locally.");
                }}
                style={{
                  display: "flex",
                  alignItems: "flex-end",
                  gap: 8,
                  paddingTop: 10,
                  borderTop: "1px solid var(--line-soft)",
                }}
              >
                <label style={{ flex: 1, display: "grid", gap: 5, fontSize: 12, color: "var(--muted)", fontWeight: 500 }}>
                  Sleep hours {todayEntry.sleepHours ? `(Today: ${todayEntry.sleepHours}h)` : ""}
                  <input
                    type="number"
                    step="0.5"
                    min="0.5"
                    max="24"
                    value={sleepInput}
                    onChange={(e) => setSleepInput(e.target.value)}
                    placeholder="e.g. 7.5"
                    style={{ minHeight: 36, padding: "0 11px", background: "var(--panel-2)", color: "var(--text)", fontSize: 13 }}
                  />
                </label>
                <button type="submit" className="subtle-button" style={{ minHeight: 36, padding: "0 14px" }}>
                  Save
                </button>
              </form>
              {avgSleep !== null && (
                <p style={{ margin: 0, fontSize: 11.5, color: "var(--quiet)" }}>
                  Recent 7-day average: <b style={{ color: "var(--text)" }}>{avgSleep}h</b> (self-reported pattern only).
                </p>
              )}
            </section>

            {/* Gentle Daily Habits Card */}
            <section className="surface sos-module-card" style={{ padding: 20, display: "grid", gap: 14 }}>
              <div style={{ display: "grid", gap: 3 }}>
                <div className="section-kicker">HEALTHY ROUTINE</div>
                <h3 style={{ margin: 0, fontSize: 17.5 }}>Gentle daily habits</h3>
                <p style={{ margin: 0, fontSize: 12.5, color: "var(--muted)" }}>
                  Zero pressure or streak shaming — pick what helps your focus today.
                </p>
              </div>

              <div className="sos-habit-list" style={{ display: "grid", gap: 8 }}>
                {store.habits.map((h) => {
                  const done = h.doneDates.includes(today);
                  return (
                    <button
                      key={h.id}
                      type="button"
                      className={`sos-habit-row${done ? " is-done" : ""}`}
                      onClick={() => toggleHabit(h.id)}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 10,
                        padding: "10px 12px",
                        borderRadius: 12,
                        textAlign: "left",
                        fontSize: 13,
                        border: done
                          ? "1px solid color-mix(in srgb, var(--teal) 42%, transparent)"
                          : "1px solid var(--line-soft)",
                        background: done
                          ? "color-mix(in srgb, var(--teal) 11%, var(--panel-2))"
                          : "var(--panel-2)",
                        color: done ? "var(--text)" : "var(--muted)",
                      }}
                    >
                      <span
                        className="sos-habit-check"
                        aria-hidden="true"
                        style={{
                          width: 20,
                          height: 20,
                          flex: "none",
                          borderRadius: 6,
                          display: "grid",
                          placeItems: "center",
                          fontSize: 12,
                          fontWeight: 800,
                          color: done ? "var(--teal)" : "transparent",
                          border: done
                            ? "1.5px solid var(--teal)"
                            : "1.5px solid var(--line)",
                          background: "var(--panel)",
                        }}
                      >
                        ✓
                      </span>
                      <span style={{ textDecoration: done ? "line-through" : "none" }}>{h.label}</span>
                    </button>
                  );
                })}
              </div>

              <form
                className="sos-module-inline-form"
                onSubmit={addHabit}
                style={{ display: "flex", gap: 8 }}
              >
                <input
                  value={newHabit}
                  onChange={(e) => setNewHabit(e.target.value)}
                  placeholder="Add a personal habit…"
                  aria-label="Add a personal habit"
                  style={{
                    flex: 1,
                    minWidth: 0,
                    minHeight: 36,
                    padding: "0 12px",
                    borderRadius: 999,
                    background: "var(--panel-2)",
                    color: "var(--text)",
                    fontSize: 12.5,
                  }}
                />
                <button type="submit" className="subtle-button" disabled={!newHabit.trim()} style={{ minHeight: 36, padding: "0 14px" }}>
                  Add
                </button>
              </form>

              <div
                className="sos-module-subrow"
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 8,
                  paddingTop: 10,
                  borderTop: "1px solid var(--line-soft)",
                }}
              >
                <span style={{ fontSize: 12.5, color: "var(--muted)" }}>Break reminder preference</span>
                <select
                  value={store.breakIntervalMin}
                  onChange={(e) => setStore((curr) => ({ ...curr, breakIntervalMin: Number(e.target.value) }))}
                  aria-label="Break reminder interval"
                  style={{ minHeight: 34, padding: "0 10px", borderRadius: 999, background: "var(--panel-2)", color: "var(--text)", fontSize: 12.5 }}
                >
                  <option value={25}>Every 25 min</option>
                  <option value={45}>Every 45 min</option>
                  <option value={60}>Every 60 min</option>
                  <option value={90}>Every 90 min</option>
                </select>
              </div>
            </section>
          </div>

          {/* Full-width AI Wellness Advisor Card */}
          <section className="surface sos-module-card" style={{ padding: 20, display: "grid", gap: 12 }}>
            <div style={{ display: "grid", gap: 3 }}>
              <div className="section-kicker">STUDENT WELLNESS ADVISOR</div>
              <h3 style={{ margin: 0, fontSize: 17 }}>Ask about study balance, breaks &amp; routines</h3>
              <p style={{ margin: 0, fontSize: 12.5, color: "var(--muted)" }}>
                Powered by the same AI model pool as AI Personal Tutor &amp; AI Summarizer.
              </p>
            </div>
            <form
              className="sos-module-inline-form"
              onSubmit={(e) => void askAdvisor(e)}
              style={{ display: "flex", flexWrap: "wrap", gap: 8 }}
            >
              <input
                value={advisorPrompt}
                onChange={(e) => setAdvisorPrompt(e.target.value)}
                placeholder="e.g. How can I avoid afternoon study fatigue?"
                aria-label="Ask wellness advisor"
                style={{
                  flex: "1 1 260px",
                  minHeight: 40,
                  padding: "0 14px",
                  borderRadius: 999,
                  background: "var(--panel-2)",
                  color: "var(--text)",
                  fontSize: 13,
                }}
              />
              <button type="submit" className="primary-btn" disabled={advisorBusy || !advisorPrompt.trim()} style={{ minHeight: 40, padding: "0 18px" }}>
                {advisorBusy ? "Thinking…" : "Ask"}
              </button>
            </form>
            {advisorError && <div className="inline-error">{advisorError}</div>}
            {advisorReply && (
              <div
                className="sos-ai-reply-box"
                style={{
                  padding: 16,
                  borderRadius: 14,
                  background: "var(--panel-2)",
                  border: "1px solid var(--line-soft)",
                }}
              >
                <AIAnswer content={advisorReply} />
              </div>
            )}
            <div
              className="sos-module-footer-actions"
              style={{
                display: "flex",
                flexWrap: "wrap",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 10,
                paddingTop: 12,
                borderTop: "1px solid var(--line-soft)",
              }}
            >
              <button type="button" className="subtle-button" onClick={exportWellness} style={{ minHeight: 34, padding: "0 13px", fontSize: 12 }}>
                Export JSON
              </button>
              <button type="button" className="danger-button" onClick={clearAllWellnessData} style={{ minHeight: 34, padding: "0 13px", fontSize: 12, borderRadius: 999 }}>
                Delete wellness data
              </button>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
