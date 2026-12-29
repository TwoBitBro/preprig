"use client";

import { FormEvent, useMemo, useState } from "react";
import AIAnswer from "@/components/AIAnswer";
import { readAPIResponse } from "@/lib/api-client";
import { apiUrl } from "@/lib/api-url";

type CareerPath = {
  id: string;
  title: string;
  stream: string;
  pathways: string[];
  skills: string[];
  subjects: string;
  overview: string;
};

const CAREERS: CareerPath[] = [
  {
    id: "software-eng",
    title: "Software & AI Engineering",
    stream: "Science / STEM",
    subjects: "Math, Computer Science, Physics (flexible via diplomas/bootcamps too)",
    pathways: ["B.Tech / B.Sc CS / BCA", "Self-taught + open-source portfolio", "Polytechnic Diploma → Lateral entry"],
    skills: ["Problem solving", "Programming", "Systems thinking", "Communication"],
    overview: "Design and build apps, websites, cloud systems, and AI tools used across every industry.",
  },
  {
    id: "medicine",
    title: "Medicine & Healthcare",
    stream: "Biology / Health",
    subjects: "Biology, Chemistry, Physics",
    pathways: ["MBBS / BDS / BAMS", "Allied Health (Nursing, Physio, Lab Tech)", "Biotech / Biomedical Research"],
    skills: ["Empathy", "Scientific reasoning", "Attention to detail", "Calm under pressure"],
    overview: "Help people stay healthy through clinical care, diagnostics, nursing, therapy, or medical research.",
  },
  {
    id: "design",
    title: "Product, UI/UX & Graphic Design",
    stream: "Any Stream",
    subjects: "Open to Science, Commerce, and Humanities students",
    pathways: ["B.Des / Visual Communication", "Portfolio-first design programs", "HCI / Digital Media degrees"],
    skills: ["Visual taste", "User empathy", "Typography & layout", "Prototyping"],
    overview: "Shape how digital apps, physical products, brands, and visual stories look and feel.",
  },
  {
    id: "finance",
    title: "Finance, Economics & Commerce",
    stream: "Commerce / Math",
    subjects: "Accountancy, Economics, Business Studies, Math (recommended)",
    pathways: ["B.Com / BA Economics / BBA", "Chartered Accountancy / CFA / CMA", "Data & Financial Analytics"],
    skills: ["Numerical literacy", "Critical thinking", "Integrity", "Communication"],
    overview: "Analyze markets, manage budgets, advise businesses, and study how economies work.",
  },
  {
    id: "law-policy",
    title: "Law, Policy & Civil Services",
    stream: "Any Stream",
    subjects: "Political Science, History, English, Legal Studies (all streams welcome)",
    pathways: ["Integrated BA/BBA LL.B (5 yr)", "Graduation + LL.B (3 yr)", "Public Policy / Civil Services"],
    skills: ["Reading comprehension", "Structured argument", "Research", "Ethics"],
    overview: "Work in courts, public policy, corporate governance, journalism, or government administration.",
  },
  {
    id: "research",
    title: "Pure Science & Climate Research",
    stream: "Science / STEM",
    subjects: "Physics, Chemistry, Biology, Earth Science, Mathematics",
    pathways: ["BS-MS (IISER/NISER)", "B.Sc Honours → M.Sc / Ph.D.", "Environmental Science / Space Tech"],
    skills: ["Curiosity", "Experimental design", "Data analysis", "Patience"],
    overview: "Discover new knowledge in physics, genetics, climate science, astronomy, and sustainable energy.",
  },
];

const SAVED_KEY = "student-os-saved-careers-v1";

function loadSaved(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(SAVED_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((x) => typeof x === "string") : [];
  } catch {
    return [];
  }
}

export default function CareerExplorer({
  onOpenResources,
  onOpenScholarships,
}: {
  onOpenResources?: () => void;
  onOpenScholarships?: () => void;
}) {
  const [stream, setStream] = useState("All");
  const [searchQuery, setSearchQuery] = useState("");
  const [savedIds, setSavedIds] = useState<string[]>(() => loadSaved());
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [question, setQuestion] = useState("");
  const [aiReply, setAiReply] = useState("");
  const [aiBusy, setAiBusy] = useState(false);
  const [aiError, setAiError] = useState("");

  function toggleSave(id: string) {
    setSavedIds((curr) => {
      const next = curr.includes(id) ? curr.filter((x) => x !== id) : [...curr, id];
      try {
        localStorage.setItem(SAVED_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage errors.
      }
      return next;
    });
  }

  function toggleCompare(id: string) {
    setCompareIds((curr) =>
      curr.includes(id) ? curr.filter((x) => x !== id) : [...curr, id].slice(-2),
    );
  }

  const visible = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return CAREERS.filter((c) => {
      if (stream !== "All" && c.stream !== stream) return false;
      if (
        q &&
        ![c.title, c.stream, c.overview, c.subjects, ...c.skills, ...c.pathways].some((v) =>
          v.toLowerCase().includes(q),
        )
      ) {
        return false;
      }
      return true;
    });
  }, [stream, searchQuery]);

  const compared = useMemo(
    () => CAREERS.filter((c) => compareIds.includes(c.id)),
    [compareIds],
  );

  async function askCareerAI(e: FormEvent) {
    e.preventDefault();
    const q = question.trim();
    if (!q || aiBusy) return;
    setAiBusy(true);
    setAiError("");
    try {
      const form = new FormData();
      form.set("feature", "tutor");
      form.set(
        "prompt",
        `Neutral, age-appropriate Career Explorer guidance for a student. Present multiple valid pathways, never guarantee admission, employment, or salary, and clearly separate verified general facts from suggestions. Question: ${q}`,
      );
      const res = await fetch(apiUrl("/api/ai"), { method: "POST", body: form });
      const data = await readAPIResponse<{ answer: string }>(res);
      if (!data.ok) {
        setAiError(data.error);
        return;
      }
      setAiReply(data.data.answer);
    } catch {
      setAiError("Could not reach the AI career advisor right now. Check your internet connection.");
    } finally {
      setAiBusy(false);
    }
  }

  return (
    <div className="page-content tool-page sos-module-page">
      <div className="page-heading tool-heading">
        <div>
          <div className="eyebrow">
            <span className="live-dot" /> PATHWAYS &amp; STREAMS
          </div>
          <h1>Career Explorer</h1>
          <p>Explore multiple paths, subject combinations, and skills — no single path is the only right one.</p>
        </div>
        <div className="heading-actions" style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          {onOpenResources && (
            <button type="button" className="subtle-button" onClick={onOpenResources} style={{ minHeight: 36, padding: "0 13px" }}>
              Resources Centre
            </button>
          )}
          {onOpenScholarships && (
            <button type="button" className="primary-btn" onClick={onOpenScholarships} style={{ minHeight: 36, padding: "0 15px" }}>
              Scholarship Finder
            </button>
          )}
        </div>
      </div>

      {/* Search & Stream Filter Pill Strip */}
      <section className="surface sos-filter-bar" style={{ padding: 14, display: "grid", gap: 10 }}>
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8 }}>
          <div
            style={{
              flex: "1 1 220px",
              display: "flex",
              alignItems: "center",
              gap: 8,
              minHeight: 36,
              padding: "0 12px",
              borderRadius: 999,
              border: "1px solid var(--line)",
              background: "var(--panel-2)",
            }}
          >
            <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="var(--quiet)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <circle cx="11" cy="11" r="8" />
              <path d="m21 21-4.3-4.3" />
            </svg>
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search careers, skills, or degrees…"
              aria-label="Search careers"
              style={{ flex: 1, minWidth: 0, border: "none", background: "transparent", color: "var(--text)", fontSize: 13, boxShadow: "none", padding: 0 }}
            />
          </div>
          <span style={{ fontSize: 12, color: "var(--muted)", padding: "5px 11px", borderRadius: 999, background: "var(--panel-2)", border: "1px solid var(--line-soft)", fontVariantNumeric: "tabular-nums" }}>
            Saved: <b style={{ color: "var(--text)" }}>{savedIds.length}</b> · Compare: <b style={{ color: "var(--text)" }}>{compareIds.length}/2</b>
          </span>
        </div>

        <div className="sos-chip-row" style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
          {["All", "Science / STEM", "Biology / Health", "Commerce / Math", "Any Stream"].map((s) => {
            const active = stream === s;
            return (
              <button
                key={s}
                type="button"
                className={`sos-select-chip${active ? " active" : ""}`}
                onClick={() => setStream(s)}
                style={{
                  minHeight: 30,
                  padding: "0 12px",
                  borderRadius: 999,
                  fontSize: 12,
                  fontWeight: active ? 700 : 500,
                  border: active
                    ? "1px solid color-mix(in srgb, var(--accent) 55%, transparent)"
                    : "1px solid var(--line)",
                  background: active ? "color-mix(in srgb, var(--accent) 15%, var(--panel-2))" : "var(--panel-2)",
                  color: active ? "var(--text)" : "var(--muted)",
                }}
              >
                {s}
              </button>
            );
          })}
        </div>
      </section>

      {compared.length === 2 && (
        <section
          className="surface sos-module-card"
          style={{
            padding: 18,
            display: "grid",
            gap: 14,
            borderColor: "color-mix(in srgb, var(--accent) 36%, var(--line))",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
            <div className="section-kicker">SIDE-BY-SIDE COMPARISON</div>
            <button type="button" className="subtle-button" onClick={() => setCompareIds([])} style={{ minHeight: 30, padding: "0 11px", fontSize: 11.5 }}>
              Clear comparison
            </button>
          </div>
          <div className="sos-compare-grid" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(230px, 1fr))", gap: 12 }}>
            {compared.map((c) => (
              <div
                key={c.id}
                className="sos-compare-col"
                style={{
                  padding: 14,
                  borderRadius: 12,
                  background: "var(--panel-2)",
                  border: "1px solid var(--line-soft)",
                  display: "grid",
                  gap: 6,
                }}
              >
                <h3 style={{ margin: 0, fontSize: 15.5 }}>{c.title}</h3>
                <p style={{ margin: 0, fontSize: 12.5, color: "var(--muted)" }}><b style={{ color: "var(--text)" }}>Stream:</b> {c.stream}</p>
                <p style={{ margin: 0, fontSize: 12.5, color: "var(--muted)" }}><b style={{ color: "var(--text)" }}>Subjects:</b> {c.subjects}</p>
                <p style={{ margin: 0, fontSize: 12.5, color: "var(--muted)" }}><b style={{ color: "var(--text)" }}>Key skills:</b> {c.skills.join(", ")}</p>
                <p style={{ margin: 0, fontSize: 12.5, color: "var(--muted)" }}><b style={{ color: "var(--text)" }}>Pathways:</b> {c.pathways.join(" · ")}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      {visible.length > 0 ? (
        <div
          className="sos-resource-grid"
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fill, minmax(290px, 1fr))",
            gap: 14,
          }}
        >
          {visible.map((c) => {
            const isSaved = savedIds.includes(c.id);
            const isComparing = compareIds.includes(c.id);
            return (
              <article
                key={c.id}
                className="surface sos-resource-card career-card"
                style={{
                  padding: 18,
                  borderRadius: 16,
                  display: "grid",
                  gap: 11,
                  alignContent: "space-between",
                  borderColor: isComparing ? "color-mix(in srgb, var(--accent) 45%, var(--line))" : undefined,
                }}
              >
                <div style={{ display: "grid", gap: 9 }}>
                  <div className="sos-resource-head" style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                    <span
                      className="pill-tag"
                      style={{
                        borderRadius: 999,
                        padding: "3px 10px",
                        fontSize: 10.5,
                        fontWeight: 700,
                        color: "var(--accent)",
                        background: "color-mix(in srgb, var(--accent) 12%, var(--panel-2))",
                        borderColor: "color-mix(in srgb, var(--accent) 30%, transparent)",
                      }}
                    >
                      {c.stream}
                    </span>
                  </div>
                  <h3 style={{ margin: 0, fontSize: 16.5, fontWeight: 700, letterSpacing: "-0.02em", lineHeight: 1.25 }}>
                    {c.title}
                  </h3>
                  <p style={{ margin: 0, fontSize: 13, lineHeight: 1.55, color: "var(--muted)" }}>{c.overview}</p>
                  <div style={{ display: "grid", gap: 6, fontSize: 12, color: "var(--muted)" }}>
                    <span><b style={{ color: "var(--text)" }}>Subjects:</b> {c.subjects}</span>
                    <span><b style={{ color: "var(--text)" }}>Pathways:</b> {c.pathways.join(" · ")}</span>
                  </div>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 5 }}>
                    {c.skills.map((skill) => (
                      <span
                        key={skill}
                        style={{
                          padding: "3px 8px",
                          borderRadius: 999,
                          fontSize: 10.5,
                          color: "var(--muted)",
                          background: "var(--panel-2)",
                          border: "1px solid var(--line-soft)",
                        }}
                      >
                        {skill}
                      </span>
                    ))}
                  </div>
                </div>
                <div className="sos-resource-actions" style={{ display: "flex", gap: 8, paddingTop: 6 }}>
                  <button
                    type="button"
                    className={`subtle-button${isComparing ? " is-active-chip" : ""}`}
                    onClick={() => toggleCompare(c.id)}
                    style={{
                      minHeight: 33,
                      padding: "0 13px",
                      fontSize: 12,
                      borderColor: isComparing ? "color-mix(in srgb, var(--accent) 55%, transparent)" : undefined,
                      background: isComparing ? "color-mix(in srgb, var(--accent) 14%, var(--panel-2))" : undefined,
                      color: isComparing ? "var(--text)" : undefined,
                    }}
                  >
                    {isComparing ? "Comparing ✓" : "Compare"}
                  </button>
                  <button
                    type="button"
                    className="subtle-button"
                    onClick={() => toggleSave(c.id)}
                    style={{
                      minHeight: 33,
                      padding: "0 13px",
                      fontSize: 12,
                      borderColor: isSaved ? "color-mix(in srgb, var(--teal) 50%, transparent)" : undefined,
                      color: isSaved ? "var(--teal)" : undefined,
                    }}
                  >
                    {isSaved ? "Saved ✓" : "Save"}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <section className="surface empty-state" style={{ padding: "32px 16px", gap: 8 }}>
          <b>No matching career pathways</b>
          <span>Try clearing your search or stream filter.</span>
          <button
            type="button"
            className="subtle-button"
            onClick={() => {
              setStream("All");
              setSearchQuery("");
            }}
            style={{ marginTop: 4 }}
          >
            Reset filters
          </button>
        </section>
      )}

      {/* AI Career Guidance Card */}
      <section className="surface sos-module-card" style={{ padding: 20, display: "grid", gap: 12 }}>
        <div className="section-kicker">AI CAREER GUIDANCE</div>
        <h3 style={{ margin: 0, fontSize: 17 }}>Ask about subject choices or education pathways</h3>
        <p style={{ margin: 0, fontSize: 12.5, color: "var(--muted)", lineHeight: 1.55 }}>
          Uses the same AI model pool as AI Personal Tutor &amp; AI Summarizer. General guidance only — always verify official admissions criteria.
        </p>
        <form
          className="sos-module-inline-form"
          onSubmit={(e) => void askCareerAI(e)}
          style={{ display: "flex", flexWrap: "wrap", gap: 8 }}
        >
          <input
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="e.g. What can I study if I enjoy both Biology and Computer Science?"
            aria-label="Ask career question"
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
          <button
            type="submit"
            className="primary-btn"
            disabled={aiBusy || !question.trim()}
            style={{ minHeight: 40, padding: "0 18px" }}
          >
            {aiBusy ? "Thinking…" : "Ask"}
          </button>
        </form>
        {aiError && <div className="inline-error">{aiError}</div>}
        {aiReply && (
          <div
            className="sos-ai-reply-box"
            style={{
              padding: 16,
              borderRadius: 14,
              background: "var(--panel-2)",
              border: "1px solid var(--line-soft)",
            }}
          >
            <AIAnswer content={aiReply} />
          </div>
        )}
      </section>
    </div>
  );
}
