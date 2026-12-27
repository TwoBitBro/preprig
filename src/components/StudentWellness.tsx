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

const MOOD_OPTIONS: { id: MoodId; label: string; emoji: string }[] = [
  { id: "energized", label: "Energized", emoji: "⚡" },
  { id: "focused", label: "Focused", emoji: "🎯" },
  { id: "calm", label: "Calm", emoji: "🌿" },
  { id: "tired", label: "Tired", emoji: "😴" },
  { id: "stressed", label: "Stressed", emoji: "🌤" },
];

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

  return (
    <div className="page-content tool-page sos-module-page">
      <div className="page-heading tool-heading">
        <div>
          <div className="eyebrow">PRIVATE · LOCAL ONLY</div>
          <h1>Student Wellness</h1>
          <p>Optional healthy routines, breaks, and gentle reflection. Never shared in Community or Study XP.</p>
        </div>
        <div className="heading-actions">
          <button
            type="button"
            className="subtle-button"
            onClick={() => setStore((curr) => ({ ...curr, enabled: !curr.enabled }))}
          >
            {store.enabled ? "Tracking On" : "Tracking Paused"}
          </button>
        </div>
      </div>

      <section className="surface sos-disclaimer-banner" role="note">
        <b>Not a medical tool:</b> Student Wellness supports everyday study balance only — it does not diagnose, treat, or replace a trusted adult, counselor, or healthcare professional.
      </section>

      {!store.enabled ? (
        <section className="surface module-placeholder">
          <h3>Wellness tracking is paused</h3>
          <p>Your past entries remain stored privately on this device. Resume anytime using &ldquo;Tracking Paused&rdquo; above.</p>
        </section>
      ) : (
        <div className="sos-module-grid">
          <section className="surface sos-module-card">
            <div className="section-kicker">TODAY&apos;S CHECK-IN</div>
            <h3>How are you feeling today?</h3>
            <div className="sos-chip-row" role="group" aria-label="Mood check-in">
              {MOOD_OPTIONS.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  className={`sos-select-chip${todayEntry.mood === m.id ? " active" : ""}`}
                  onClick={() => upsertToday({ mood: todayEntry.mood === m.id ? null : m.id })}
                >
                  <span aria-hidden="true">{m.emoji}</span> {m.label}
                </button>
              ))}
            </div>

            <div className="sos-module-subrow">
              <span>Energy level (optional)</span>
              <div className="sos-chip-row">
                {[1, 2, 3, 4, 5].map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    className={`sos-select-chip${todayEntry.energy === lvl ? " active" : ""}`}
                    onClick={() => upsertToday({ energy: todayEntry.energy === lvl ? null : lvl })}
                  >
                    {lvl}
                  </button>
                ))}
              </div>
            </div>

            <div className="sos-module-subrow">
              <span>Hydration ({todayEntry.waterCups} / {store.dailyWaterGoal} cups)</span>
              <div className="sos-chip-row">
                <button type="button" className="subtle-button" onClick={() => upsertToday({ waterCups: Math.max(0, todayEntry.waterCups - 1) })}>−1 cup</button>
                <button type="button" className="primary-btn" onClick={() => upsertToday({ waterCups: Math.min(24, todayEntry.waterCups + 1) })}>+1 cup</button>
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
            >
              <label>
                Sleep hours {todayEntry.sleepHours ? `(Today: ${todayEntry.sleepHours}h)` : ""}
                <input
                  type="number"
                  step="0.5"
                  min="0.5"
                  max="24"
                  value={sleepInput}
                  onChange={(e) => setSleepInput(e.target.value)}
                  placeholder="e.g. 7.5"
                />
              </label>
              <button type="submit" className="subtle-button">Save</button>
            </form>
            {avgSleep !== null && <p className="muted sos-insight-note">Recent 7-day average: <b>{avgSleep}h</b> (self-reported pattern only).</p>}
          </section>

          <section className="surface sos-module-card">
            <div className="section-kicker">HEALTHY ROUTINE</div>
            <h3>Gentle daily habits</h3>
            <p className="muted">Zero pressure or streak shaming — pick what helps your focus today.</p>
            <div className="sos-habit-list">
              {store.habits.map((h) => {
                const done = h.doneDates.includes(today);
                return (
                  <button
                    key={h.id}
                    type="button"
                    className={`sos-habit-row${done ? " is-done" : ""}`}
                    onClick={() => toggleHabit(h.id)}
                  >
                    <span className="sos-habit-check" aria-hidden="true">{done ? "✓" : ""}</span>
                    <span>{h.label}</span>
                  </button>
                );
              })}
            </div>
            <form className="sos-module-inline-form" onSubmit={addHabit}>
              <input
                value={newHabit}
                onChange={(e) => setNewHabit(e.target.value)}
                placeholder="Add a personal habit…"
                aria-label="Add a personal habit"
              />
              <button type="submit" className="subtle-button" disabled={!newHabit.trim()}>Add</button>
            </form>

            <div className="sos-module-subrow">
              <span>Break reminder preference</span>
              <select
                value={store.breakIntervalMin}
                onChange={(e) => setStore((curr) => ({ ...curr, breakIntervalMin: Number(e.target.value) }))}
                aria-label="Break reminder interval"
              >
                <option value={25}>Every 25 min</option>
                <option value={45}>Every 45 min</option>
                <option value={60}>Every 60 min</option>
                <option value={90}>Every 90 min</option>
              </select>
            </div>
          </section>

          <section className="surface sos-module-card sos-module-span2">
            <div className="section-kicker">STUDENT WELLNESS ADVISOR</div>
            <h3>Ask about study balance, breaks &amp; routines</h3>
            <p className="muted">Powered by the same AI model pool as AI Personal Tutor &amp; AI Summarizer.</p>
            <form className="sos-module-inline-form" onSubmit={(e) => void askAdvisor(e)}>
              <input
                value={advisorPrompt}
                onChange={(e) => setAdvisorPrompt(e.target.value)}
                placeholder="e.g. How can I avoid afternoon study fatigue?"
                aria-label="Ask wellness advisor"
              />
              <button type="submit" className="primary-btn" disabled={advisorBusy || !advisorPrompt.trim()}>
                {advisorBusy ? "Thinking…" : "Ask"}
              </button>
            </form>
            {advisorError && <div className="inline-error">{advisorError}</div>}
            {advisorReply && (
              <div className="sos-ai-reply-box">
                <AIAnswer content={advisorReply} />
              </div>
            )}
            <div className="sos-module-footer-actions">
              <button type="button" className="subtle-button" onClick={exportWellness}>Export JSON</button>
              <button type="button" className="danger-button" onClick={clearAllWellnessData}>Delete wellness data</button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
