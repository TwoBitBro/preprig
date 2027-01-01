"use client";

import { FormEvent, useEffect, useState } from "react";
import { getRecord, putRecord, type StoredRecord } from "@/lib/storage/storageService";
import { makeSafeId } from "@/lib/safe-id";

const STORAGE_KEY = "student-os-exams-v1";

type ExamItem = {
  id: string;
  name: string;
  date: string; // YYYY-MM-DD
  chaptersLeft: number;
};

type ExamRecord = StoredRecord & {
  exams: ExamItem[];
};

function daysUntil(dateStr: string): number {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const target = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(target.getTime())) return 0;
  return Math.ceil((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
}

export default function ExamCountdown() {
  const [exams, setExams] = useState<ExamItem[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [name, setName] = useState("");
  const [date, setDate] = useState("");
  const [chaptersLeft, setChaptersLeft] = useState(5);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const rec = await getRecord<ExamRecord>("metadata", STORAGE_KEY);
        if (active && rec && Array.isArray(rec.exams)) {
          setExams(rec.exams);
        }
      } catch {
        // Empty offline state.
      } finally {
        if (active) setLoaded(true);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const persist = (next: ExamItem[]) => {
    const sorted = [...next].sort((a, b) => a.date.localeCompare(b.date));
    setExams(sorted);
    void putRecord("metadata", {
      id: STORAGE_KEY,
      updatedAt: new Date().toISOString(),
      exams: sorted,
    } as ExamRecord);
  };

  const handleAdd = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !date) return;
    persist([
      ...exams,
      {
        id: makeSafeId("exam"),
        name: name.trim(),
        date,
        chaptersLeft: Math.max(0, Number(chaptersLeft) || 0),
      },
    ]);
    setName("");
    setDate("");
    setChaptersLeft(5);
  };

  const updateChapters = (id: string, delta: number) => {
    persist(
      exams.map((ex) =>
        ex.id === id ? { ...ex, chaptersLeft: Math.max(0, ex.chaptersLeft + delta) } : ex
      )
    );
  };

  const remove = (id: string) => {
    persist(exams.filter((ex) => ex.id !== id));
  };

  return (
    <div className="page-content tool-page">
      <div className="section-head" style={{ marginBottom: 18 }}>
        <div>
          <div className="section-kicker">OFFLINE · DAILY TARGETS</div>
          <h1 style={{ margin: 0 }}>Exam Countdown</h1>
          <p style={{ margin: "6px 0 0", color: "var(--muted)", fontSize: 13.5 }}>
            Pin upcoming exams and automatically see how many chapters per day you need to finish on time.
          </p>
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
          placeholder="Exam name (e.g. Boards, JEE, Finals)…"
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
        <input
          type="date"
          value={date}
          onChange={(e) => setDate(e.target.value)}
          style={{
            height: 40,
            borderRadius: 10,
            padding: "0 10px",
            border: "1px solid var(--line)",
            background: "var(--panel-2, var(--panel))",
            color: "var(--text)",
          }}
        />
        <label style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 12.5, color: "var(--muted)" }}>
          Chapters
          <input
            type="number"
            min={0}
            max={200}
            value={chaptersLeft}
            onChange={(e) => setChaptersLeft(Number(e.target.value))}
            style={{
              width: 68,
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
          + Add Exam
        </button>
      </form>

      {loaded && exams.length === 0 ? (
        <div className="surface" style={{ padding: 28, textAlign: "center", color: "var(--muted)" }}>
          <b style={{ display: "block", fontSize: 15, color: "var(--text)", marginBottom: 6 }}>
            No exams pinned yet
          </b>
          <span>Add an exam date above to calculate your daily study pace automatically.</span>
        </div>
      ) : (
        <div style={{ display: "grid", gap: 12 }}>
          {exams.map((ex) => {
            const days = daysUntil(ex.date);
            const perDay =
              days > 0 && ex.chaptersLeft > 0
                ? (ex.chaptersLeft / days).toFixed(days >= ex.chaptersLeft ? 1 : 1)
                : null;
            const badgeColor =
              days < 0 ? "var(--muted)" : days <= 7 ? "#ef4444" : days <= 21 ? "#f59e0b" : "var(--accent)";
            return (
              <div key={ex.id} className="surface" style={{ padding: 16, display: "grid", gap: 10 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
                  <div style={{ minWidth: 0 }}>
                    <b style={{ fontSize: 16 }}>{ex.name}</b>
                    <div style={{ fontSize: 12.5, color: "var(--muted)", marginTop: 2 }}>
                      {ex.date} · {ex.chaptersLeft} {ex.chaptersLeft === 1 ? "chapter" : "chapters"} left
                    </div>
                  </div>
                  <div style={{ textAlign: "right" }}>
                    <b style={{ fontSize: 24, color: badgeColor, fontVariantNumeric: "tabular-nums" }}>
                      {days < 0 ? "Done" : days === 0 ? "Today" : `${days}d`}
                    </b>
                    <div style={{ fontSize: 11, color: "var(--muted)" }}>
                      {days > 0 ? "remaining" : ""}
                    </div>
                  </div>
                </div>

                <div style={{ fontSize: 13, color: "var(--text)" }}>
                  {ex.chaptersLeft === 0
                    ? "All chapters completed — ready for revision!"
                    : days <= 0
                      ? `${ex.chaptersLeft} chapters remaining — focus on quick revision.`
                      : `Daily target: ${perDay} ${Number(perDay) === 1 ? "chapter" : "chapters"} / day to finish on time.`}
                </div>

                <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                  <button type="button" className="primary-btn" onClick={() => updateChapters(ex.id, -1)}>
                    ✓ Finished 1 chapter
                  </button>
                  <button type="button" className="subtle-button" onClick={() => updateChapters(ex.id, 1)}>
                    +1 chapter
                  </button>
                  <button type="button" className="subtle-button" onClick={() => remove(ex.id)}>
                    Remove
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
