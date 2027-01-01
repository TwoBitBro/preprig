"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { getRecord, putRecord, type StoredRecord } from "@/lib/storage/storageService";
import { makeSafeId } from "@/lib/safe-id";

const STORAGE_KEY = "student-os-attendance-v1";

type SubjectAttendance = {
  id: string;
  name: string;
  attended: number;
  missed: number;
  targetPct: number;
};

type AttendanceRecord = StoredRecord & {
  subjects: SubjectAttendance[];
};

function calcStatus(attended: number, missed: number, targetPct: number) {
  const total = attended + missed;
  const target = Math.min(99, Math.max(50, targetPct)) / 100;
  if (total === 0) {
    return {
      pct: 0,
      tone: "neutral" as const,
      message: "No classes logged yet — tap Present or Absent to start tracking.",
    };
  }
  const pct = (attended / total) * 100;
  if (pct >= target * 100) {
    const canSkip = Math.floor(attended / target - total);
    return {
      pct,
      tone: "good" as const,
      message:
        canSkip > 0
          ? `Safe! You can skip ${canSkip} ${canSkip === 1 ? "class" : "classes"} and stay at ${Math.round(target * 100)}%.`
          : `Right on track at ${Math.round(target * 100)}% — attend the next class to build a buffer.`,
    };
  }
  const need = Math.ceil((target * total - attended) / (1 - target));
  return {
    pct,
    tone: "warn" as const,
    message: `Attend the next ${need} ${need === 1 ? "class" : "classes"} in a row to reach ${Math.round(target * 100)}%.`,
  };
}

export default function AttendanceTracker() {
  const [subjects, setSubjects] = useState<SubjectAttendance[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [name, setName] = useState("");
  const [targetPct, setTargetPct] = useState(75);
  const [status, setStatus] = useState("");

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const rec = await getRecord<AttendanceRecord>("metadata", STORAGE_KEY);
        if (active && rec && Array.isArray(rec.subjects)) {
          setSubjects(rec.subjects);
        }
      } catch {
        // Fallback to empty offline state.
      } finally {
        if (active) setLoaded(true);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const persist = (next: SubjectAttendance[]) => {
    setSubjects(next);
    void putRecord("metadata", {
      id: STORAGE_KEY,
      updatedAt: new Date().toISOString(),
      subjects: next,
    } as AttendanceRecord);
  };

  const overall = useMemo(() => {
    const attended = subjects.reduce((s, x) => s + x.attended, 0);
    const missed = subjects.reduce((s, x) => s + x.missed, 0);
    const total = attended + missed;
    return {
      attended,
      missed,
      total,
      pct: total > 0 ? Math.round((attended / total) * 100) : 0,
    };
  }, [subjects]);

  const handleAdd = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    const next: SubjectAttendance[] = [
      ...subjects,
      {
        id: makeSafeId("att"),
        name: trimmed,
        attended: 0,
        missed: 0,
        targetPct: Math.min(99, Math.max(50, Number(targetPct) || 75)),
      },
    ];
    persist(next);
    setName("");
    setStatus(`Added ${trimmed}. Stored privately on this device.`);
  };

  const mark = (id: string, field: "attended" | "missed", delta: number) => {
    const next = subjects.map((s) =>
      s.id === id ? { ...s, [field]: Math.max(0, s[field] + delta) } : s
    );
    persist(next);
  };

  const remove = (id: string) => {
    persist(subjects.filter((s) => s.id !== id));
    setStatus("Subject removed.");
  };

  return (
    <div className="page-content tool-page">
      <div className="section-head" style={{ marginBottom: 18 }}>
        <div>
          <div className="section-kicker">OFFLINE · 75% CALCULATOR</div>
          <h1 style={{ margin: 0 }}>Attendance Tracker</h1>
          <p style={{ margin: "6px 0 0", color: "var(--muted)", fontSize: 13.5 }}>
            Mark classes Present or Absent in one tap. Stored 100% locally on your device — zero server usage.
          </p>
        </div>
      </div>

      <div
        className="surface"
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))",
          gap: 12,
          padding: 16,
          marginBottom: 16,
        }}
      >
        <div>
          <small style={{ color: "var(--muted)", fontSize: 12 }}>Overall</small>
          <div style={{ fontSize: 28, fontWeight: 800, color: overall.pct >= 75 ? "var(--accent)" : "#f59e0b" }}>
            {overall.pct}%
          </div>
        </div>
        <div>
          <small style={{ color: "var(--muted)", fontSize: 12 }}>Attended</small>
          <div style={{ fontSize: 24, fontWeight: 750 }}>{overall.attended}</div>
        </div>
        <div>
          <small style={{ color: "var(--muted)", fontSize: 12 }}>Missed</small>
          <div style={{ fontSize: 24, fontWeight: 750 }}>{overall.missed}</div>
        </div>
        <div>
          <small style={{ color: "var(--muted)", fontSize: 12 }}>Total classes</small>
          <div style={{ fontSize: 24, fontWeight: 750 }}>{overall.total}</div>
        </div>
      </div>

      <form
        onSubmit={handleAdd}
        className="surface"
        style={{
          display: "flex",
          flexWrap: "wrap",
          gap: 10,
          alignItems: "center",
          padding: 14,
          marginBottom: 18,
        }}
      >
        <input
          type="text"
          placeholder="Add subject (e.g. Physics, Maths, DBMS)…"
          value={name}
          onChange={(e) => setName(e.target.value)}
          style={{
            flex: "1 1 200px",
            height: 40,
            borderRadius: 10,
            padding: "0 12px",
            border: "1px solid var(--line)",
            background: "var(--panel-2, var(--panel))",
            color: "var(--text)",
          }}
        />
        <label style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 12.5, color: "var(--muted)" }}>
          Target %
          <input
            type="number"
            min={50}
            max={99}
            value={targetPct}
            onChange={(e) => setTargetPct(Number(e.target.value))}
            style={{
              width: 64,
              height: 40,
              borderRadius: 10,
              padding: "0 8px",
              border: "1px solid var(--line)",
              background: "var(--panel-2, var(--panel))",
              color: "var(--text)",
              textAlign: "center",
            }}
          />
        </label>
        <button type="submit" className="primary-btn" style={{ height: 40 }}>
          + Add Subject
        </button>
      </form>

      {status && (
        <p style={{ fontSize: 12.5, color: "var(--muted)", marginBottom: 12 }}>{status}</p>
      )}

      {loaded && subjects.length === 0 ? (
        <div className="surface" style={{ padding: 28, textAlign: "center", color: "var(--muted)" }}>
          <b style={{ display: "block", fontSize: 15, color: "var(--text)", marginBottom: 6 }}>
            No subjects added yet
          </b>
          <span>Add your first subject above to calculate safe skips and required classes instantly.</span>
        </div>
      ) : (
        <div style={{ display: "grid", gap: 12 }}>
          {subjects.map((subj) => {
            const info = calcStatus(subj.attended, subj.missed, subj.targetPct);
            const barColor =
              info.tone === "good" ? "#10b981" : info.tone === "warn" ? "#f59e0b" : "var(--accent)";
            return (
              <div key={subj.id} className="surface" style={{ padding: 16, display: "grid", gap: 12 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
                  <div style={{ minWidth: 0 }}>
                    <b style={{ fontSize: 16 }}>{subj.name}</b>
                    <div style={{ fontSize: 12.5, color: "var(--muted)", marginTop: 2 }}>
                      {subj.attended}/{subj.attended + subj.missed} classes · Target {subj.targetPct}%
                    </div>
                  </div>
                  <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                    <b style={{ fontSize: 22, color: barColor, fontVariantNumeric: "tabular-nums" }}>
                      {Math.round(info.pct)}%
                    </b>
                    <button
                      type="button"
                      className="subtle-button"
                      aria-label={`Remove ${subj.name}`}
                      onClick={() => remove(subj.id)}
                      style={{ padding: "6px 10px", fontSize: 12 }}
                    >
                      Remove
                    </button>
                  </div>
                </div>

                <div
                  style={{
                    height: 8,
                    borderRadius: 999,
                    background: "color-mix(in srgb, var(--line) 55%, transparent)",
                    overflow: "hidden",
                  }}
                >
                  <div
                    style={{
                      width: `${Math.min(100, info.pct)}%`,
                      height: "100%",
                      borderRadius: 999,
                      background: barColor,
                      transition: "width 0.2s ease",
                    }}
                  />
                </div>

                <div style={{ fontSize: 13, color: info.tone === "warn" ? "#f59e0b" : "var(--muted)" }}>
                  {info.message}
                </div>

                <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                  <button
                    type="button"
                    className="primary-btn"
                    onClick={() => mark(subj.id, "attended", 1)}
                  >
                    + Present
                  </button>
                  <button
                    type="button"
                    className="subtle-button"
                    onClick={() => mark(subj.id, "missed", 1)}
                  >
                    + Absent
                  </button>
                  <button
                    type="button"
                    className="subtle-button"
                    onClick={() => mark(subj.id, "attended", -1)}
                  >
                    −1 Present
                  </button>
                  <button
                    type="button"
                    className="subtle-button"
                    onClick={() => mark(subj.id, "missed", -1)}
                  >
                    −1 Absent
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
