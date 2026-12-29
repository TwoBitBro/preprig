"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { deleteRecord, listRecords, putRecord, type StoredRecord } from "@/lib/storage/storageService";

type MistakeRecord = StoredRecord & {
  kind: "mistake";
  subject: string;
  question: string;
  reason: string;
  correction: string;
  reviewed: boolean;
};

type StatusFilter = "all" | "pending" | "reviewed";

export default function MistakeNotebook() {
  const [mistakes, setMistakes] = useState<MistakeRecord[]>([]);
  const [subject, setSubject] = useState("");
  const [question, setQuestion] = useState("");
  const [reason, setReason] = useState("");
  const [correction, setCorrection] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [subjectFilter, setSubjectFilter] = useState<string>("All");
  const [search, setSearch] = useState("");

  useEffect(() => {
    void listRecords<MistakeRecord>("revisionRecords")
      .then((rows) => setMistakes(rows.filter((r) => r.kind === "mistake")))
      .catch(() => undefined);
  }, []);

  const subjects = useMemo(() => {
    const unique = new Set<string>();
    for (const m of mistakes) {
      if (m.subject?.trim()) unique.add(m.subject.trim());
    }
    return Array.from(unique).sort((a, b) => a.localeCompare(b));
  }, [mistakes]);

  const toReviewCount = useMemo(() => mistakes.filter((m) => !m.reviewed).length, [mistakes]);
  const reviewedCount = mistakes.length - toReviewCount;
  const reviewPct = mistakes.length ? Math.round((reviewedCount / mistakes.length) * 100) : 0;

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return mistakes.filter((m) => {
      if (statusFilter === "pending" && m.reviewed) return false;
      if (statusFilter === "reviewed" && !m.reviewed) return false;
      if (subjectFilter !== "All" && m.subject !== subjectFilter) return false;
      if (!q) return true;
      return (
        m.question.toLowerCase().includes(q) ||
        m.correction.toLowerCase().includes(q) ||
        (m.reason || "").toLowerCase().includes(q) ||
        (m.subject || "").toLowerCase().includes(q)
      );
    });
  }, [mistakes, statusFilter, subjectFilter, search]);

  async function addMistake(event: FormEvent) {
    event.preventDefault();
    if (!question.trim() || !correction.trim()) return;
    const saved = await putRecord<MistakeRecord>("revisionRecords", {
      id: crypto.randomUUID(),
      kind: "mistake",
      subject: subject.trim() || "General",
      question: question.trim(),
      reason: reason.trim(),
      correction: correction.trim(),
      reviewed: false,
      createdAt: new Date().toISOString(),
    });
    setMistakes((current) => [saved, ...current]);
    setQuestion("");
    setReason("");
    setCorrection("");
  }

  async function toggleReviewed(item: MistakeRecord) {
    const saved = await putRecord("revisionRecords", { ...item, reviewed: !item.reviewed });
    setMistakes((current) => current.map((m) => (m.id === saved.id ? saved : m)));
  }

  async function removeMistake(id: string) {
    if (!window.confirm("Remove this entry from your Mistake Notebook?")) return;
    await deleteRecord("revisionRecords", id);
    setMistakes((current) => current.filter((m) => m.id !== id));
  }

  const filterPill = (selected: boolean, tone: "accent" | "amber" | "teal" = "accent"): React.CSSProperties => {
    const color =
      tone === "teal" ? "var(--teal)" : tone === "amber" ? "var(--amber)" : "var(--accent)";
    return {
      display: "inline-flex",
      alignItems: "center",
      gap: 5,
      padding: "5px 11px",
      borderRadius: 999,
      fontSize: 12,
      fontWeight: selected ? 680 : 540,
      border: selected
        ? `1px solid color-mix(in srgb, ${color} 52%, transparent)`
        : "1px solid var(--line-soft)",
      background: selected
        ? `color-mix(in srgb, ${color} 14%, transparent)`
        : "var(--panel-2)",
      color: selected ? color : "var(--muted)",
      cursor: "pointer",
      whiteSpace: "nowrap",
      transition: "background-color 0.15s ease, border-color 0.15s ease, color 0.15s ease",
    };
  };

  return (
    <div className="page-content tool-page">
      <div className="page-heading tool-heading">
        <div>
          <div className="eyebrow">
            <span className="live-dot" /> TURN ERRORS INTO STRENGTHS
          </div>
          <h1 className="editorial-heading">Mistake Notebook</h1>
          <p>Capture every error as Question → Mistake → Rule to Remember so you never miss it twice.</p>
        </div>
        <span
          className="count-pill large-count"
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 6,
            padding: "6px 14px",
            borderRadius: 999,
            fontSize: 12.5,
            fontWeight: 700,
            color: toReviewCount > 0 ? "var(--amber)" : "var(--teal)",
            background:
              toReviewCount > 0
                ? "color-mix(in srgb, var(--amber) 14%, transparent)"
                : "color-mix(in srgb, var(--teal) 14%, transparent)",
            border:
              toReviewCount > 0
                ? "1px solid color-mix(in srgb, var(--amber) 34%, transparent)"
                : "1px solid color-mix(in srgb, var(--teal) 34%, transparent)",
            fontVariantNumeric: "tabular-nums",
          }}
        >
          {toReviewCount} to review
        </span>
      </div>

      {/* Review KPI progress strip */}
      <section
        className="surface"
        style={{
          display: "flex",
          flexDirection: "column",
          gap: 10,
          padding: "14px 18px",
          borderRadius: 16,
          background: "var(--panel)",
          border: "1px solid var(--line)",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 12,
            flexWrap: "wrap",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
            <span
              style={{
                fontSize: 12,
                fontWeight: 700,
                letterSpacing: "0.06em",
                color: "var(--quiet)",
                textTransform: "uppercase",
              }}
            >
              Review Progress
            </span>
            <span
              style={{
                fontSize: 13.5,
                fontWeight: 720,
                color: "var(--text)",
                fontVariantNumeric: "tabular-nums",
              }}
            >
              {reviewedCount} / {mistakes.length} reviewed
            </span>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <span
              style={{
                fontSize: 12,
                fontWeight: 620,
                color: "var(--muted)",
                fontVariantNumeric: "tabular-nums",
              }}
            >
              {subjects.length} {subjects.length === 1 ? "subject" : "subjects"}
            </span>
            <span
              style={{
                fontSize: 12,
                fontWeight: 680,
                padding: "3px 10px",
                borderRadius: 999,
                color: "var(--teal)",
                background: "color-mix(in srgb, var(--teal) 12%, transparent)",
                border: "1px solid color-mix(in srgb, var(--teal) 28%, transparent)",
                fontVariantNumeric: "tabular-nums",
              }}
            >
              {reviewPct}%
            </span>
          </div>
        </div>
        <div
          role="progressbar"
          aria-valuenow={reviewPct}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Mistake review progress"
          style={{
            height: 8,
            width: "100%",
            borderRadius: 999,
            background: "var(--panel-2)",
            border: "1px solid var(--line-soft)",
            overflow: "hidden",
          }}
        >
          <div
            style={{
              height: "100%",
              width: `${reviewPct}%`,
              borderRadius: 999,
              background: "linear-gradient(90deg, var(--amber), var(--teal))",
              transition: "width 0.3s cubic-bezier(0.22, 1, 0.36, 1)",
            }}
          />
        </div>
      </section>

      <div className="planner-layout">
        {/* Left: Log a mistake form */}
        <section
          className="surface task-manager"
          style={{
            padding: 18,
            borderRadius: 18,
            background: "var(--panel)",
            border: "1px solid var(--line)",
          }}
        >
          <div className="section-head">
            <div>
              <div className="section-kicker">LOG A MISTAKE</div>
              <h3>Add mistake entry</h3>
            </div>
          </div>
          <form className="task-form" onSubmit={(e) => void addMistake(e)}>
            <label>
              Subject
              <input
                list="mistake-subject-options"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="e.g. Calculus"
              />
              <datalist id="mistake-subject-options">
                {subjects.map((subj) => (
                  <option key={subj} value={subj} />
                ))}
              </datalist>
            </label>
            <label>
              Question / Problem
              <input
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder="What question tripped you up?"
                required
              />
            </label>
            <label>
              Why did it go wrong?
              <input
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="e.g. Forgot chain rule / sign error"
              />
            </label>
            <label>
              Rule to remember (Correct takeaway)
              <textarea
                className="mod-textarea"
                rows={3}
                value={correction}
                onChange={(e) => setCorrection(e.target.value)}
                placeholder="Write the right method or key insight…"
                required
              />
            </label>
            <button type="submit" className="primary-btn">
              + Save mistake
            </button>
          </form>
        </section>

        {/* Right: Structured review queue */}
        <section
          className="surface all-tasks"
          style={{
            padding: 18,
            borderRadius: 18,
            background: "var(--panel)",
            border: "1px solid var(--line)",
            display: "flex",
            flexDirection: "column",
            gap: 14,
          }}
        >
          <div className="section-head" style={{ flexWrap: "wrap", gap: 10, alignItems: "center" }}>
            <div>
              <div className="section-kicker">REVIEW QUEUE</div>
              <h3>Saved mistakes ({visible.length})</h3>
            </div>
            <input
              type="search"
              className="sujo-search mod-search"
              placeholder="Search mistakes…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              aria-label="Search mistakes"
              style={{
                borderRadius: 999,
                padding: "7px 14px",
                fontSize: 13,
                minWidth: 180,
                background: "var(--panel-2)",
                border: "1px solid var(--line)",
                color: "var(--text)",
              }}
            />
          </div>

          {/* Status & Subject filter pills */}
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }} role="tablist" aria-label="Filter by status">
              <button
                type="button"
                role="tab"
                aria-selected={statusFilter === "all"}
                style={filterPill(statusFilter === "all", "accent")}
                onClick={() => setStatusFilter("all")}
              >
                All ({mistakes.length})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={statusFilter === "pending"}
                style={filterPill(statusFilter === "pending", "amber")}
                onClick={() => setStatusFilter("pending")}
              >
                To review ({toReviewCount})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={statusFilter === "reviewed"}
                style={filterPill(statusFilter === "reviewed", "teal")}
                onClick={() => setStatusFilter("reviewed")}
              >
                Reviewed ({reviewedCount})
              </button>
            </div>

            {subjects.length > 0 && (
              <div style={{ display: "flex", gap: 6, overflowX: "auto", paddingBottom: 2, scrollbarWidth: "none" }}>
                {(["All", ...subjects] as const).map((subj) => (
                  <button
                    key={subj}
                    type="button"
                    onClick={() => setSubjectFilter(subj)}
                    style={{
                      ...filterPill(subjectFilter === subj, "accent"),
                      padding: "3px 10px",
                      fontSize: 11.5,
                    }}
                  >
                    {subj === "All" ? "All subjects" : subj}
                  </button>
                ))}
              </div>
            )}
          </div>

          {visible.length ? (
            <div className="mistake-list" style={{ marginTop: 0, gap: 12 }}>
              {visible.map((m) => (
                <article
                  key={m.id}
                  className={`mistake-card${m.reviewed ? " is-reviewed" : ""}`}
                  style={{
                    padding: "14px 16px",
                    borderRadius: 16,
                    background: "var(--panel-2)",
                    border: m.reviewed
                      ? "1px solid color-mix(in srgb, var(--teal) 32%, var(--line))"
                      : "1px solid var(--line)",
                    display: "flex",
                    flexDirection: "column",
                    gap: 10,
                    opacity: m.reviewed ? 0.88 : 1,
                  }}
                >
                  <div
                    className="mistake-top"
                    style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}
                  >
                    <span
                      className="pill-tag"
                      style={{
                        borderRadius: 999,
                        padding: "3px 10px",
                        fontSize: 11,
                        fontWeight: 660,
                        color: "var(--accent)",
                        background: "color-mix(in srgb, var(--accent) 11%, transparent)",
                        border: "1px solid color-mix(in srgb, var(--accent) 26%, transparent)",
                        marginRight: "auto",
                      }}
                    >
                      {m.subject}
                    </span>
                    <button
                      type="button"
                      onClick={() => void toggleReviewed(m)}
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 4,
                        padding: "4px 11px",
                        borderRadius: 999,
                        fontSize: 11.5,
                        fontWeight: 650,
                        cursor: "pointer",
                        border: m.reviewed
                          ? "1px solid color-mix(in srgb, var(--teal) 45%, transparent)"
                          : "1px solid var(--line)",
                        background: m.reviewed
                          ? "color-mix(in srgb, var(--teal) 14%, transparent)"
                          : "var(--panel)",
                        color: m.reviewed ? "var(--teal)" : "var(--text)",
                      }}
                    >
                      {m.reviewed ? "Reviewed ✓" : "Mark reviewed"}
                    </button>
                    <button
                      type="button"
                      className="icon-btn"
                      onClick={() => void removeMistake(m.id)}
                      aria-label="Delete mistake"
                    >
                      ×
                    </button>
                  </div>

                  {/* Structured Question -> Mistake -> Rule-to-Remember flow */}
                  <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                    {/* Step 1: Question */}
                    <div
                      style={{
                        padding: "10px 12px",
                        borderRadius: 11,
                        background: "var(--panel)",
                        border: "1px solid var(--line-soft)",
                      }}
                    >
                      <div
                        style={{
                          fontSize: 10,
                          fontWeight: 760,
                          letterSpacing: "0.09em",
                          color: "var(--quiet)",
                          textTransform: "uppercase",
                          marginBottom: 4,
                        }}
                      >
                        1 · Question
                      </div>
                      <b style={{ fontSize: 14.5, lineHeight: 1.45, color: "var(--text)", fontWeight: 660 }}>
                        {m.question}
                      </b>
                    </div>

                    {/* Step 2: Mistake / Cause (optional) */}
                    {m.reason && (
                      <div
                        style={{
                          padding: "9px 12px",
                          borderRadius: 11,
                          borderLeft: "3px solid var(--amber)",
                          background: "color-mix(in srgb, var(--amber) 9%, var(--panel))",
                          borderTop: "1px solid color-mix(in srgb, var(--amber) 20%, transparent)",
                          borderRight: "1px solid color-mix(in srgb, var(--amber) 20%, transparent)",
                          borderBottom: "1px solid color-mix(in srgb, var(--amber) 20%, transparent)",
                        }}
                      >
                        <div
                          style={{
                            fontSize: 10,
                            fontWeight: 760,
                            letterSpacing: "0.09em",
                            color: "var(--amber)",
                            textTransform: "uppercase",
                            marginBottom: 3,
                          }}
                        >
                          2 · Mistake / Why
                        </div>
                        <small style={{ fontSize: 13, color: "var(--text)", lineHeight: 1.45 }}>
                          {m.reason}
                        </small>
                      </div>
                    )}

                    {/* Step 3: Rule to Remember */}
                    <div
                      style={{
                        padding: "10px 12px",
                        borderRadius: 11,
                        borderLeft: "3px solid var(--teal)",
                        background: "color-mix(in srgb, var(--teal) 9%, var(--panel))",
                        borderTop: "1px solid color-mix(in srgb, var(--teal) 22%, transparent)",
                        borderRight: "1px solid color-mix(in srgb, var(--teal) 22%, transparent)",
                        borderBottom: "1px solid color-mix(in srgb, var(--teal) 22%, transparent)",
                      }}
                    >
                      <div
                        style={{
                          fontSize: 10,
                          fontWeight: 760,
                          letterSpacing: "0.09em",
                          color: "var(--teal)",
                          textTransform: "uppercase",
                          marginBottom: 3,
                        }}
                      >
                        {m.reason ? "3 · Rule to remember" : "2 · Rule to remember"}
                      </div>
                      <p style={{ margin: 0, fontSize: 13.5, color: "var(--text)", lineHeight: 1.55 }}>
                        {m.correction}
                      </p>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <div
              className="empty-state"
              style={{
                padding: "36px 20px",
                borderRadius: 14,
                border: "1px dashed var(--line)",
                background: "var(--panel-2)",
              }}
            >
              <b>{mistakes.length ? "No mistakes match your filter" : "No mistakes logged yet"}</b>
              <span>
                {mistakes.length
                  ? "Try clearing your search or choosing a different status or subject."
                  : "Recording exam and practice mistakes helps you avoid repeating them."}
              </span>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
