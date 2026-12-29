"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { deleteRecord, listRecords, putRecord, type StoredRecord } from "@/lib/storage/storageService";

type ChapterStatus = "Not Started" | "In Progress" | "Revised" | "Mastered";
type SyllabusChapter = StoredRecord & {
  subject: string;
  title: string;
  status: ChapterStatus;
  notes?: string;
};

const STATUSES: ChapterStatus[] = ["Not Started", "In Progress", "Revised", "Mastered"];

const STATUS_COLOR: Record<ChapterStatus, string> = {
  "Not Started": "var(--quiet)",
  "In Progress": "var(--blue)",
  Revised: "var(--amber)",
  Mastered: "var(--teal)",
};

const STARTER_TEMPLATES: { label: string; subject: string; topics: string[] }[] = [
  {
    label: "Physics",
    subject: "Physics",
    topics: ["Kinematics", "Laws of Motion", "Work, Energy & Power"],
  },
  {
    label: "Mathematics",
    subject: "Mathematics",
    topics: ["Quadratic Equations", "Limits & Derivatives", "Probability"],
  },
  {
    label: "Computer Science",
    subject: "Computer Science",
    topics: ["Data Structures", "Algorithms & Complexity", "Databases & SQL"],
  },
];

export default function SyllabusTracker() {
  const [chapters, setChapters] = useState<SyllabusChapter[]>([]);
  const [subject, setSubject] = useState("");
  const [title, setTitle] = useState("");
  const [notes, setNotes] = useState("");
  const [filterSubject, setFilterSubject] = useState("all");
  const [filterStatus, setFilterStatus] = useState<ChapterStatus | "all">("all");
  const [query, setQuery] = useState("");
  const [savedMsg, setSavedMsg] = useState("");

  useEffect(() => {
    void listRecords<SyllabusChapter>("syllabus").then((rows) => setChapters(rows)).catch(() => undefined);
  }, []);

  const subjects = useMemo(() => [...new Set(chapters.map((c) => c.subject))].sort(), [chapters]);

  const statusCounts = useMemo(() => {
    const map: Record<ChapterStatus, number> = {
      "Not Started": 0,
      "In Progress": 0,
      Revised: 0,
      Mastered: 0,
    };
    chapters.forEach((c) => { map[c.status] = (map[c.status] || 0) + 1; });
    return map;
  }, [chapters]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return chapters.filter((c) => {
      if (filterSubject !== "all" && c.subject !== filterSubject) return false;
      if (filterStatus !== "all" && c.status !== filterStatus) return false;
      if (q && !c.title.toLowerCase().includes(q) && !c.subject.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [chapters, filterStatus, filterSubject, query]);

  const completedCount = statusCounts.Revised + statusCounts.Mastered;
  const overallPct = chapters.length ? Math.round((completedCount / chapters.length) * 100) : 0;

  function flashSaved(msg: string) {
    setSavedMsg(msg);
    window.setTimeout(() => setSavedMsg(""), 2200);
  }

  async function addChapter(event: FormEvent) {
    event.preventDefault();
    const s = subject.trim();
    const t = title.trim();
    if (!s || !t) return;
    const record: SyllabusChapter = {
      id: crypto.randomUUID(),
      subject: s,
      title: t,
      status: "Not Started",
      ...(notes.trim() ? { notes: notes.trim() } : {}),
      createdAt: new Date().toISOString(),
    };
    const saved = await putRecord("syllabus", record);
    setChapters((current) => [saved, ...current]);
    setTitle("");
    setNotes("");
    flashSaved("Chapter saved on this device.");
  }

  async function loadStarter(template: (typeof STARTER_TEMPLATES)[number]) {
    const created: SyllabusChapter[] = [];
    for (const topic of template.topics) {
      const saved = await putRecord<SyllabusChapter>("syllabus", {
        id: crypto.randomUUID(),
        subject: template.subject,
        title: topic,
        status: "Not Started",
        createdAt: new Date().toISOString(),
      });
      created.push(saved);
    }
    setChapters((current) => [...created, ...current]);
    flashSaved(`Added ${created.length} ${template.subject} chapters.`);
  }

  async function cycleStatus(chapter: SyllabusChapter) {
    const next = STATUSES[(STATUSES.indexOf(chapter.status) + 1) % STATUSES.length];
    const saved = await putRecord("syllabus", { ...chapter, status: next });
    setChapters((current) => current.map((c) => (c.id === saved.id ? saved : c)));
  }

  async function removeChapter(id: string) {
    if (!window.confirm("Remove this chapter from your syllabus?")) return;
    await deleteRecord("syllabus", id);
    setChapters((current) => current.filter((c) => c.id !== id));
  }

  return (
    <div className="page-content tool-page">
      {/* Editorial Header */}
      <div className="page-heading tool-heading" style={{ gap: 16, marginBottom: 18 }}>
        <div>
          <div className="eyebrow"><span className="live-dot" /> SYLLABUS &amp; EXAM PREP</div>
          <h1 className="editorial-heading" style={{ letterSpacing: "-0.03em" }}>
            Syllabus Tracker
          </h1>
          <p style={{ color: "var(--muted)", marginTop: 4 }}>
            Track every chapter from first read to exam-ready mastery, privately on this device.
          </p>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <span
            className="count-pill large-count"
            style={{
              background: "color-mix(in srgb, var(--accent) 14%, var(--panel))",
              color: "var(--accent)",
              border: "1px solid color-mix(in srgb, var(--accent) 30%, transparent)",
              fontVariantNumeric: "tabular-nums",
            }}
          >
            {overallPct}% covered
          </span>
        </div>
      </div>

      {/* Compact KPI Strip + Segmented Completion Bar */}
      <section
        aria-label="Syllabus summary"
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))",
          gap: 10,
          marginBottom: 12,
        }}
      >
        <div
          style={{
            padding: "14px 16px",
            borderRadius: 12,
            border: "1px solid var(--line)",
            background: "var(--panel)",
            display: "flex",
            flexDirection: "column",
            gap: 4,
          }}
        >
          <span style={{ fontSize: 10, fontWeight: 700, letterSpacing: "0.08em", color: "var(--quiet)", textTransform: "uppercase" }}>
            Total Chapters
          </span>
          <b style={{ fontSize: 24, letterSpacing: "-0.03em", color: "var(--text)", fontVariantNumeric: "tabular-nums" }}>
            {chapters.length}
          </b>
          <small style={{ fontSize: 11, color: "var(--muted)" }}>
            Across {subjects.length} subject{subjects.length === 1 ? "" : "s"}
          </small>
        </div>

        <div
          style={{
            padding: "14px 16px",
            borderRadius: 12,
            border: "1px solid var(--line)",
            background: "var(--panel)",
            display: "flex",
            flexDirection: "column",
            gap: 4,
          }}
        >
          <span style={{ fontSize: 10, fontWeight: 700, letterSpacing: "0.08em", color: "var(--blue)", textTransform: "uppercase" }}>
            In Progress
          </span>
          <b style={{ fontSize: 24, letterSpacing: "-0.03em", color: "var(--text)", fontVariantNumeric: "tabular-nums" }}>
            {statusCounts["In Progress"]}
          </b>
          <small style={{ fontSize: 11, color: "var(--muted)" }}>Currently studying</small>
        </div>

        <div
          style={{
            padding: "14px 16px",
            borderRadius: 12,
            border: "1px solid var(--line)",
            background: "var(--panel)",
            display: "flex",
            flexDirection: "column",
            gap: 4,
          }}
        >
          <span style={{ fontSize: 10, fontWeight: 700, letterSpacing: "0.08em", color: "var(--amber)", textTransform: "uppercase" }}>
            Revised
          </span>
          <b style={{ fontSize: 24, letterSpacing: "-0.03em", color: "var(--text)", fontVariantNumeric: "tabular-nums" }}>
            {statusCounts.Revised}
          </b>
          <small style={{ fontSize: 11, color: "var(--muted)" }}>Ready for quick recall</small>
        </div>

        <div
          style={{
            padding: "14px 16px",
            borderRadius: 12,
            border: "1px solid var(--line)",
            background: "var(--panel)",
            display: "flex",
            flexDirection: "column",
            gap: 4,
          }}
        >
          <span style={{ fontSize: 10, fontWeight: 700, letterSpacing: "0.08em", color: "var(--teal)", textTransform: "uppercase" }}>
            Mastered
          </span>
          <b style={{ fontSize: 24, letterSpacing: "-0.03em", color: "var(--text)", fontVariantNumeric: "tabular-nums" }}>
            {statusCounts.Mastered}
          </b>
          <small style={{ fontSize: 11, color: "var(--muted)" }}>Exam ready</small>
        </div>
      </section>

      {/* Overall Segmented Progress Bar */}
      <div
        style={{
          padding: "12px 16px",
          borderRadius: 12,
          border: "1px solid var(--line)",
          background: "var(--panel)",
          marginBottom: 14,
          display: "flex",
          flexDirection: "column",
          gap: 8,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, flexWrap: "wrap" }}>
          <span style={{ fontSize: 11, fontWeight: 650, color: "var(--text)" }}>
            Overall completion
          </span>
          <span style={{ fontSize: 11, color: "var(--muted)", fontVariantNumeric: "tabular-nums" }}>
            {completedCount} of {chapters.length} revised or mastered ({overallPct}%)
          </span>
        </div>
        <div
          style={{
            height: 8,
            borderRadius: 99,
            background: "var(--line-soft)",
            overflow: "hidden",
            display: "flex",
          }}
        >
          {(["Mastered", "Revised", "In Progress"] as const).map((st) => {
            const pct = chapters.length ? (statusCounts[st] / chapters.length) * 100 : 0;
            if (!pct) return null;
            return (
              <div
                key={st}
                title={`${st}: ${statusCounts[st]}`}
                style={{
                  width: `${pct}%`,
                  height: "100%",
                  background: STATUS_COLOR[st],
                  transition: "width 220ms ease",
                }}
              />
            );
          })}
        </div>
      </div>

      {/* Main Two-Column Layout */}
      <div className="planner-layout">
        {/* Composer Card */}
        <section
          className="surface task-manager"
          style={{
            borderRadius: 14,
            border: "1px solid var(--line)",
            background: "var(--panel)",
          }}
        >
          <div className="section-head">
            <div>
              <div className="section-kicker">ADD CHAPTER</div>
              <h3>New syllabus topic</h3>
            </div>
          </div>
          <form className="task-form" onSubmit={(e) => void addChapter(e)}>
            <label>
              Subject
              <input
                list="syllabus-subject-options"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="e.g. Physics"
                required
              />
              <datalist id="syllabus-subject-options">
                {subjects.map((s) => <option key={s} value={s} />)}
              </datalist>
            </label>
            <label>
              Chapter / topic
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Laws of Motion"
                required
              />
            </label>
            <label>
              Quick note (optional)
              <input
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="e.g. Focus on numerical problems"
              />
            </label>
            <button type="submit" className="primary-btn">+ Add chapter</button>
            {savedMsg && <small className="mod-saved">{savedMsg}</small>}
          </form>
        </section>

        {/* Interactive Chapter List Card */}
        <section
          className="surface all-tasks"
          style={{
            borderRadius: 14,
            border: "1px solid var(--line)",
            background: "var(--panel)",
          }}
        >
          <div className="section-head" style={{ flexWrap: "wrap", gap: 10 }}>
            <div>
              <div className="section-kicker">CHAPTER QUEUE</div>
              <h3>Your syllabus</h3>
            </div>
            {chapters.length > 0 && (
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Filter chapters…"
                aria-label="Search syllabus chapters"
                style={{
                  minWidth: 160,
                  maxWidth: 240,
                  padding: "7px 11px",
                  borderRadius: 9,
                  border: "1px solid var(--line)",
                  background: "var(--panel-2)",
                  color: "var(--text)",
                  fontSize: 12,
                }}
              />
            )}
          </div>

          {/* Clean Pill Filters */}
          {chapters.length > 0 && (
            <div style={{ display: "flex", flexDirection: "column", gap: 8, marginBottom: 14 }}>
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }} role="group" aria-label="Filter by status">
                {(["all", ...STATUSES] as const).map((st) => {
                  const isActive = filterStatus === st;
                  const accent = st === "all" ? "var(--accent)" : STATUS_COLOR[st];
                  const count = st === "all" ? chapters.length : statusCounts[st];
                  return (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setFilterStatus(st)}
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 6,
                        padding: "5px 10px",
                        borderRadius: 99,
                        fontSize: 11,
                        fontWeight: isActive ? 650 : 500,
                        border: `1px solid ${isActive ? accent : "var(--line)"}`,
                        background: isActive ? `color-mix(in srgb, ${accent} 14%, var(--panel))` : "var(--panel-2)",
                        color: isActive ? "var(--text)" : "var(--muted)",
                        cursor: "pointer",
                      }}
                    >
                      <span style={{ width: 6, height: 6, borderRadius: 99, background: accent }} />
                      <span>{st === "all" ? "All statuses" : st}</span>
                      <span style={{ fontSize: 10, color: "var(--quiet)", fontVariantNumeric: "tabular-nums" }}>
                        {count}
                      </span>
                    </button>
                  );
                })}
              </div>

              {subjects.length > 1 && (
                <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }} role="group" aria-label="Filter by subject">
                  <button
                    type="button"
                    onClick={() => setFilterSubject("all")}
                    style={{
                      padding: "4px 10px",
                      borderRadius: 99,
                      fontSize: 11,
                      fontWeight: filterSubject === "all" ? 650 : 500,
                      border: `1px solid ${filterSubject === "all" ? "var(--accent)" : "var(--line-soft)"}`,
                      background: filterSubject === "all" ? "color-mix(in srgb, var(--accent) 12%, transparent)" : "transparent",
                      color: filterSubject === "all" ? "var(--text)" : "var(--muted)",
                      cursor: "pointer",
                    }}
                  >
                    All subjects
                  </button>
                  {subjects.map((s) => {
                    const isActive = filterSubject === s;
                    return (
                      <button
                        key={s}
                        type="button"
                        onClick={() => setFilterSubject(s)}
                        style={{
                          padding: "4px 10px",
                          borderRadius: 99,
                          fontSize: 11,
                          fontWeight: isActive ? 650 : 500,
                          border: `1px solid ${isActive ? "var(--accent)" : "var(--line-soft)"}`,
                          background: isActive ? "color-mix(in srgb, var(--accent) 12%, transparent)" : "transparent",
                          color: isActive ? "var(--text)" : "var(--muted)",
                          cursor: "pointer",
                        }}
                      >
                        {s}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {visible.length ? (
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {visible.map((chapter) => {
                const statusColor = STATUS_COLOR[chapter.status];
                return (
                  <div
                    key={chapter.id}
                    className="full-task"
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 12,
                      padding: "12px 14px",
                      borderRadius: 11,
                      border: "1px solid var(--line)",
                      background: "var(--panel-2)",
                      borderLeft: `3px solid ${statusColor}`,
                    }}
                  >
                    <div className="full-task-copy" style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 4 }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                        <b style={{ fontSize: 13.5, color: "var(--text)", letterSpacing: "-0.01em" }}>
                          {chapter.title}
                        </b>
                        <span
                          style={{
                            fontSize: 10,
                            fontWeight: 600,
                            padding: "2px 8px",
                            borderRadius: 99,
                            background: "color-mix(in srgb, var(--text) 7%, transparent)",
                            color: "var(--muted)",
                          }}
                        >
                          {chapter.subject}
                        </span>
                      </div>
                      {chapter.notes && (
                        <small style={{ fontSize: 11.5, color: "var(--quiet)" }}>{chapter.notes}</small>
                      )}
                    </div>
                    <button
                      type="button"
                      className={`status-cycle status-${chapter.status.toLowerCase().replace(/\s+/g, "-")}`}
                      onClick={() => void cycleStatus(chapter)}
                      title="Click to cycle status"
                      style={{
                        borderRadius: 99,
                        padding: "5px 11px",
                        fontSize: 11,
                        fontWeight: 650,
                        border: `1px solid color-mix(in srgb, ${statusColor} 40%, transparent)`,
                        background: `color-mix(in srgb, ${statusColor} 14%, var(--panel))`,
                        color: statusColor,
                        cursor: "pointer",
                        flexShrink: 0,
                      }}
                    >
                      {chapter.status}
                    </button>
                    <button
                      type="button"
                      className="icon-btn task-delete"
                      onClick={() => void removeChapter(chapter.id)}
                      aria-label="Delete chapter"
                    >
                      ×
                    </button>
                  </div>
                );
              })}
            </div>
          ) : chapters.length === 0 ? (
            <div
              className="empty-state"
              style={{
                padding: "28px 18px",
                borderRadius: 12,
                border: "1px dashed var(--line)",
                background: "var(--panel-2)",
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                textAlign: "center",
                gap: 8,
              }}
            >
              <b style={{ fontSize: 15, color: "var(--text)" }}>No syllabus chapters yet</b>
              <span style={{ fontSize: 12, color: "var(--muted)", maxWidth: 380 }}>
                Add a topic on the left, or start in one click with a sample subject pack.
              </span>
              <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: 8, marginTop: 6 }}>
                {STARTER_TEMPLATES.map((tpl) => (
                  <button
                    key={tpl.label}
                    type="button"
                    className="subtle-button"
                    onClick={() => void loadStarter(tpl)}
                  >
                    + {tpl.label} starter
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div
              className="empty-state"
              style={{
                padding: "24px 18px",
                borderRadius: 12,
                border: "1px dashed var(--line)",
                background: "var(--panel-2)",
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                textAlign: "center",
                gap: 8,
              }}
            >
              <b style={{ fontSize: 14, color: "var(--text)" }}>No chapters match these filters</b>
              <span style={{ fontSize: 12, color: "var(--muted)" }}>
                Try switching status or subject pills to see more topics.
              </span>
              <button
                type="button"
                className="subtle-button"
                onClick={() => { setFilterStatus("all"); setFilterSubject("all"); setQuery(""); }}
              >
                Clear filters
              </button>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
