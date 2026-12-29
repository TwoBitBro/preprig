"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { deleteRecord, listRecords, putRecord, type StoredRecord } from "@/lib/storage/storageService";

type VocabEntry = StoredRecord & {
  kind: "vocab-entry";
  word: string;
  pronunciation: string;
  pos: string;
  meaningEn: string;
  meaningLocal: string;
  example: string;
  mastered?: boolean;
};

type StatusFilter = "all" | "learning" | "mastered";

const POS_OPTIONS = ["Noun", "Verb", "Adjective", "Adverb", "Term"] as const;

export default function VocabularyBuilder() {
  const [entries, setEntries] = useState<VocabEntry[]>([]);
  const [word, setWord] = useState("");
  const [pronunciation, setPronunciation] = useState("");
  const [pos, setPos] = useState("Noun");
  const [meaningEn, setMeaningEn] = useState("");
  const [meaningLocal, setMeaningLocal] = useState("");
  const [example, setExample] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [posFilter, setPosFilter] = useState<string>("All");
  const [quizIndex, setQuizIndex] = useState<number | null>(null);
  const [revealed, setRevealed] = useState(false);

  useEffect(() => {
    void listRecords<VocabEntry>("aiStudyMaterials")
      .then((rows) => setEntries(rows.filter((r) => r.kind === "vocab-entry")))
      .catch(() => undefined);
  }, []);

  const masteredCount = useMemo(() => entries.filter((e) => Boolean(e.mastered)).length, [entries]);
  const learningCount = entries.length - masteredCount;
  const masteryPct = entries.length ? Math.round((masteredCount / entries.length) * 100) : 0;

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return entries.filter((e) => {
      if (statusFilter === "mastered" && !e.mastered) return false;
      if (statusFilter === "learning" && e.mastered) return false;
      if (posFilter !== "All" && e.pos !== posFilter) return false;
      if (!q) return true;
      return (
        e.word.toLowerCase().includes(q) ||
        e.meaningEn.toLowerCase().includes(q) ||
        e.meaningLocal.toLowerCase().includes(q) ||
        (e.example || "").toLowerCase().includes(q)
      );
    });
  }, [entries, search, statusFilter, posFilter]);

  async function addWord(event: FormEvent) {
    event.preventDefault();
    if (!word.trim() || !meaningEn.trim()) return;
    const saved = await putRecord<VocabEntry>("aiStudyMaterials", {
      id: crypto.randomUUID(),
      kind: "vocab-entry",
      word: word.trim(),
      pronunciation: pronunciation.trim(),
      pos,
      meaningEn: meaningEn.trim(),
      meaningLocal: meaningLocal.trim(),
      example: example.trim(),
      mastered: false,
      createdAt: new Date().toISOString(),
    });
    setEntries((current) => [saved, ...current]);
    setWord("");
    setPronunciation("");
    setMeaningEn("");
    setMeaningLocal("");
    setExample("");
  }

  async function toggleMastered(entry: VocabEntry) {
    const saved = await putRecord<VocabEntry>("aiStudyMaterials", {
      ...entry,
      mastered: !entry.mastered,
    });
    setEntries((current) => current.map((e) => (e.id === saved.id ? saved : e)));
  }

  async function removeWord(id: string) {
    if (!window.confirm("Remove this word from Vocabulary Builder?")) return;
    await deleteRecord("aiStudyMaterials", id);
    setEntries((current) => current.filter((e) => e.id !== id));
  }

  const activeQuiz = quizIndex !== null && entries.length ? entries[quizIndex % entries.length] : null;
  const currentQuizPos = activeQuiz ? ((quizIndex ?? 0) % entries.length) + 1 : 0;

  async function handleQuizMastered(entry: VocabEntry) {
    if (!entry.mastered) {
      await toggleMastered(entry);
    }
    setQuizIndex(((quizIndex ?? 0) + 1) % entries.length);
    setRevealed(false);
  }

  const filterPillStyle = (selected: boolean, tone: "accent" | "teal" | "amber" = "accent"): React.CSSProperties => {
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
            <span className="live-dot" /> ACADEMIC VOCABULARY
          </div>
          <h1 className="editorial-heading">Vocabulary Builder</h1>
          <p>Build lasting word mastery with English &amp; local meanings and fast active-recall quizzes.</p>
        </div>
        {entries.length > 0 && (
          <button
            type="button"
            className="primary-btn"
            onClick={() => {
              setQuizIndex(quizIndex === null ? 0 : null);
              setRevealed(false);
            }}
          >
            {quizIndex === null ? "Start quick quiz" : "Exit quiz"}
          </button>
        )}
      </div>

      {/* Mastery progress strip */}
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
              Mastery Progress
            </span>
            <span
              style={{
                fontSize: 13.5,
                fontWeight: 720,
                color: "var(--text)",
                fontVariantNumeric: "tabular-nums",
              }}
            >
              {masteredCount} / {entries.length} mastered
            </span>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
            <span
              style={{
                fontSize: 12,
                fontWeight: 620,
                padding: "3px 10px",
                borderRadius: 999,
                color: "var(--amber)",
                background: "color-mix(in srgb, var(--amber) 12%, transparent)",
                border: "1px solid color-mix(in srgb, var(--amber) 28%, transparent)",
                fontVariantNumeric: "tabular-nums",
              }}
            >
              {learningCount} to learn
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
              {masteryPct}%
            </span>
          </div>
        </div>
        <div
          role="progressbar"
          aria-valuenow={masteryPct}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Vocabulary mastery progress"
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
              width: `${masteryPct}%`,
              borderRadius: 999,
              background: "linear-gradient(90deg, var(--accent), var(--teal))",
              transition: "width 0.3s cubic-bezier(0.22, 1, 0.36, 1)",
            }}
          />
        </div>
      </section>

      {/* Interactive Anki-style Flip / Reveal Quiz */}
      {activeQuiz && (
        <section
          className="surface vocab-quiz"
          style={{
            display: "flex",
            flexDirection: "column",
            gap: 14,
            padding: "20px clamp(16px, 3vw, 26px)",
            borderRadius: 20,
            border: "1px solid color-mix(in srgb, var(--accent) 34%, var(--line))",
            background: "var(--panel)",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 10,
              flexWrap: "wrap",
            }}
          >
            <div className="section-kicker" style={{ color: "var(--accent)" }}>
              ACTIVE RECALL · CARD {currentQuizPos} OF {entries.length}
            </div>
            <span
              style={{
                fontSize: 11.5,
                fontWeight: 620,
                padding: "3px 10px",
                borderRadius: 999,
                color: activeQuiz.mastered ? "var(--teal)" : "var(--muted)",
                background: activeQuiz.mastered
                  ? "color-mix(in srgb, var(--teal) 13%, transparent)"
                  : "var(--panel-2)",
                border: activeQuiz.mastered
                  ? "1px solid color-mix(in srgb, var(--teal) 32%, transparent)"
                  : "1px solid var(--line)",
              }}
            >
              {activeQuiz.mastered ? "Mastered" : "Learning"}
            </span>
          </div>

          <div
            style={{
              height: 4,
              borderRadius: 999,
              background: "var(--panel-2)",
              overflow: "hidden",
            }}
          >
            <div
              style={{
                height: "100%",
                width: `${Math.round((currentQuizPos / entries.length) * 100)}%`,
                background: "var(--accent)",
                borderRadius: 999,
                transition: "width 0.24s ease",
              }}
            />
          </div>

          <button
            type="button"
            className={`flash-card${revealed ? " revealed" : ""}`}
            onClick={() => setRevealed((r) => !r)}
            aria-label={revealed ? "Hide answer" : "Reveal meaning"}
            style={{
              minHeight: 230,
              margin: 0,
              padding: "28px 22px",
              borderRadius: 18,
              border: revealed
                ? "1px solid color-mix(in srgb, var(--teal) 45%, var(--line))"
                : "1px solid color-mix(in srgb, var(--accent) 32%, var(--line))",
              background: revealed
                ? "color-mix(in srgb, var(--teal) 8%, var(--panel-2))"
                : "color-mix(in srgb, var(--accent) 7%, var(--panel-2))",
              cursor: "pointer",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              gap: 10,
              textAlign: "center",
              transition: "border-color 0.2s ease, background-color 0.2s ease, transform 0.14s ease",
            }}
          >
            <span
              style={{
                fontSize: 10.5,
                fontWeight: 720,
                letterSpacing: "0.1em",
                textTransform: "uppercase",
                padding: "3px 9px",
                borderRadius: 999,
                color: revealed ? "var(--teal)" : "var(--accent)",
                background: "var(--panel)",
                border: "1px solid var(--line-soft)",
              }}
            >
              {revealed ? "ANSWER" : "TERM"}
            </span>
            <strong
              style={{
                fontSize: "clamp(24px, 3.6vw, 32px)",
                fontWeight: 760,
                letterSpacing: "-0.03em",
                color: "var(--text)",
              }}
            >
              {activeQuiz.word}
            </strong>
            <small style={{ color: "var(--muted)", fontSize: 13 }}>
              {activeQuiz.pos}
              {activeQuiz.pronunciation ? ` · /${activeQuiz.pronunciation}/` : ""}
            </small>

            {revealed ? (
              <div
                className="vocab-answer"
                style={{
                  marginTop: 8,
                  paddingTop: 14,
                  width: "100%",
                  maxWidth: 480,
                  borderTop: "1px solid var(--line)",
                  display: "flex",
                  flexDirection: "column",
                  gap: 6,
                }}
              >
                <p style={{ margin: 0, fontSize: 16, fontWeight: 600, color: "var(--text)", lineHeight: 1.5 }}>
                  {activeQuiz.meaningEn}
                </p>
                {activeQuiz.meaningLocal && (
                  <p className="vocab-local" style={{ margin: 0, fontSize: 15, fontWeight: 640 }}>
                    {activeQuiz.meaningLocal}
                  </p>
                )}
                {activeQuiz.example && (
                  <p
                    style={{
                      margin: "6px auto 0",
                      padding: "6px 12px",
                      borderRadius: 10,
                      background: "var(--panel)",
                      border: "1px solid var(--line-soft)",
                      color: "var(--muted)",
                      fontSize: 13,
                      fontStyle: "italic",
                    }}
                  >
                    &ldquo;{activeQuiz.example}&rdquo;
                  </p>
                )}
              </div>
            ) : (
              <small style={{ color: "var(--quiet)", marginTop: 8, fontSize: 12.5 }}>
                Tap card to flip &amp; reveal meaning
              </small>
            )}
          </button>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 10,
              flexWrap: "wrap",
            }}
          >
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <button
                type="button"
                className="subtle-button"
                onClick={() => {
                  setQuizIndex(((quizIndex ?? 0) + 1) % entries.length);
                  setRevealed(false);
                }}
              >
                Still learning
              </button>
              <button
                type="button"
                onClick={() => void handleQuizMastered(activeQuiz)}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 6,
                  padding: "7px 14px",
                  borderRadius: 999,
                  fontSize: 13,
                  fontWeight: 660,
                  cursor: "pointer",
                  color: "var(--teal)",
                  background: "color-mix(in srgb, var(--teal) 14%, transparent)",
                  border: "1px solid color-mix(in srgb, var(--teal) 42%, transparent)",
                }}
              >
                Got it ✓
              </button>
            </div>
            <button
              type="button"
              className="subtle-button"
              onClick={() => {
                setQuizIndex(((quizIndex ?? 0) + 1) % entries.length);
                setRevealed(false);
              }}
            >
              Next word →
            </button>
          </div>
        </section>
      )}

      <div className="planner-layout">
        {/* Left: Add Term Form */}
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
              <div className="section-kicker">ADD TERM</div>
              <h3>New vocabulary word</h3>
            </div>
          </div>
          <form className="task-form vocab-form" onSubmit={(e) => void addWord(e)}>
            <label>
              Word / term
              <input
                value={word}
                onChange={(e) => setWord(e.target.value)}
                placeholder="e.g. Homeostasis"
                required
              />
            </label>
            <div className="task-form-row">
              <label>
                Pronunciation
                <input
                  value={pronunciation}
                  onChange={(e) => setPronunciation(e.target.value)}
                  placeholder="ho-me-o-sta-sis"
                />
              </label>
              <label>
                Part of speech
                <select value={pos} onChange={(e) => setPos(e.target.value)}>
                  {POS_OPTIONS.map((option) => (
                    <option key={option}>{option}</option>
                  ))}
                </select>
              </label>
            </div>
            <label>
              Simple English meaning
              <input
                value={meaningEn}
                onChange={(e) => setMeaningEn(e.target.value)}
                placeholder="Maintaining a stable internal state"
                required
              />
            </label>
            <label>
              Bengali / Hindi / Banglish / Hinglish
              <input
                value={meaningLocal}
                onChange={(e) => setMeaningLocal(e.target.value)}
                placeholder="Optional meaning in your language"
              />
            </label>
            <label>
              Example sentence
              <input
                value={example}
                onChange={(e) => setExample(e.target.value)}
                placeholder="Sweating helps maintain homeostasis."
              />
            </label>
            <button type="submit" className="primary-btn">
              + Save word
            </button>
          </form>
        </section>

        {/* Right: Word Bank */}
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
          <div
            className="section-head"
            style={{ flexWrap: "wrap", gap: 10, alignItems: "center" }}
          >
            <div>
              <div className="section-kicker">WORD BANK</div>
              <h3>Saved terms ({visible.length})</h3>
            </div>
            <input
              type="search"
              className="sujo-search mod-search"
              placeholder="Search words or meanings…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              aria-label="Search vocabulary"
              style={{
                borderRadius: 999,
                padding: "7px 14px",
                fontSize: 13,
                minWidth: 190,
                background: "var(--panel-2)",
                border: "1px solid var(--line)",
                color: "var(--text)",
              }}
            />
          </div>

          {/* Quick filter pills */}
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }} role="tablist" aria-label="Filter by mastery">
              <button
                type="button"
                role="tab"
                aria-selected={statusFilter === "all"}
                style={filterPillStyle(statusFilter === "all", "accent")}
                onClick={() => setStatusFilter("all")}
              >
                All ({entries.length})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={statusFilter === "learning"}
                style={filterPillStyle(statusFilter === "learning", "amber")}
                onClick={() => setStatusFilter("learning")}
              >
                To learn ({learningCount})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={statusFilter === "mastered"}
                style={filterPillStyle(statusFilter === "mastered", "teal")}
                onClick={() => setStatusFilter("mastered")}
              >
                Mastered ({masteredCount})
              </button>
            </div>

            {entries.length > 0 && (
              <div style={{ display: "flex", gap: 6, overflowX: "auto", paddingBottom: 2, scrollbarWidth: "none" }}>
                {(["All", ...POS_OPTIONS] as const).map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setPosFilter(p)}
                    style={{
                      ...filterPillStyle(posFilter === p, "accent"),
                      padding: "3px 10px",
                      fontSize: 11.5,
                    }}
                  >
                    {p}
                  </button>
                ))}
              </div>
            )}
          </div>

          {visible.length ? (
            <div className="mistake-list" style={{ marginTop: 0, gap: 10 }}>
              {visible.map((entry) => {
                const isMastered = Boolean(entry.mastered);
                return (
                  <article
                    key={entry.id}
                    className={`mistake-card${isMastered ? " is-reviewed" : ""}`}
                    style={{
                      padding: "14px 16px",
                      borderRadius: 14,
                      background: "var(--panel-2)",
                      border: isMastered
                        ? "1px solid color-mix(in srgb, var(--teal) 32%, var(--line))"
                        : "1px solid var(--line)",
                      display: "flex",
                      flexDirection: "column",
                      gap: 7,
                      opacity: 1,
                    }}
                  >
                    <div
                      className="mistake-top"
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 8,
                        flexWrap: "wrap",
                      }}
                    >
                      <b
                        style={{
                          fontSize: 16,
                          fontWeight: 720,
                          letterSpacing: "-0.015em",
                          color: "var(--text)",
                          marginRight: 2,
                        }}
                      >
                        {entry.word}
                      </b>
                      <span
                        className="pill-tag"
                        style={{
                          borderRadius: 999,
                          padding: "2px 9px",
                          fontSize: 11,
                          fontWeight: 620,
                          marginRight: "auto",
                        }}
                      >
                        {entry.pos}
                      </span>
                      <button
                        type="button"
                        onClick={() => void toggleMastered(entry)}
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: 4,
                          padding: "4px 10px",
                          borderRadius: 999,
                          fontSize: 11.5,
                          fontWeight: 640,
                          cursor: "pointer",
                          border: isMastered
                            ? "1px solid color-mix(in srgb, var(--teal) 45%, transparent)"
                            : "1px solid var(--line)",
                          background: isMastered
                            ? "color-mix(in srgb, var(--teal) 14%, transparent)"
                            : "var(--panel)",
                          color: isMastered ? "var(--teal)" : "var(--muted)",
                        }}
                      >
                        {isMastered ? "Mastered ✓" : "Mark mastered"}
                      </button>
                      <button
                        type="button"
                        className="icon-btn"
                        onClick={() => void removeWord(entry.id)}
                        aria-label={`Delete ${entry.word}`}
                      >
                        ×
                      </button>
                    </div>

                    {entry.pronunciation && (
                      <small style={{ fontSize: 12.5, color: "var(--quiet)", fontFamily: "ui-monospace, SFMono-Regular, monospace" }}>
                        /{entry.pronunciation}/
                      </small>
                    )}

                    <p style={{ margin: 0, fontSize: 14, color: "var(--text)", lineHeight: 1.55 }}>
                      {entry.meaningEn}
                    </p>

                    {entry.meaningLocal && (
                      <span
                        className="vocab-local"
                        style={{
                          alignSelf: "flex-start",
                          fontSize: 12.5,
                          fontWeight: 620,
                          padding: "3px 10px",
                          borderRadius: 999,
                          background: "color-mix(in srgb, var(--teal) 11%, transparent)",
                          border: "1px solid color-mix(in srgb, var(--teal) 24%, transparent)",
                        }}
                      >
                        {entry.meaningLocal}
                      </span>
                    )}

                    {entry.example && (
                      <small
                        className="vocab-example"
                        style={{
                          display: "block",
                          marginTop: 2,
                          padding: "7px 10px",
                          borderRadius: 9,
                          borderLeft: "2px solid color-mix(in srgb, var(--accent) 45%, transparent)",
                          background: "var(--panel)",
                          color: "var(--muted)",
                          fontSize: 12.5,
                          fontStyle: "italic",
                          lineHeight: 1.48,
                        }}
                      >
                        &ldquo;{entry.example}&rdquo;
                      </small>
                    )}
                  </article>
                );
              })}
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
              <b>{entries.length ? "No matching words" : "No vocabulary words saved yet"}</b>
              <span>
                {entries.length
                  ? "Try clearing your search or switching filters."
                  : "Add challenging terms from textbooks and lectures to revise them here."}
              </span>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
