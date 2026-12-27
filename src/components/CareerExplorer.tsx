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

  const visible = useMemo(
    () => CAREERS.filter((c) => stream === "All" || c.stream === stream),
    [stream],
  );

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
          <div className="eyebrow">PATHWAYS &amp; STREAMS</div>
          <h1>Career Explorer</h1>
          <p>Explore multiple paths, subject combinations, and skills — no single path is the only right one.</p>
        </div>
        <div className="heading-actions">
          {onOpenResources && (
            <button type="button" className="subtle-button" onClick={onOpenResources}>Resources Centre</button>
          )}
          {onOpenScholarships && (
            <button type="button" className="primary-btn" onClick={onOpenScholarships}>Scholarship Finder</button>
          )}
        </div>
      </div>

      <section className="surface sos-filter-bar">
        <div className="sos-chip-row">
          {["All", "Science / STEM", "Biology / Health", "Commerce / Math", "Any Stream"].map((s) => (
            <button
              key={s}
              type="button"
              className={`sos-select-chip${stream === s ? " active" : ""}`}
              onClick={() => setStream(s)}
            >
              {s}
            </button>
          ))}
        </div>
        <small className="muted">Saved: {savedIds.length} · Compare: {compareIds.length}/2</small>
      </section>

      {compared.length === 2 && (
        <section className="surface sos-module-card">
          <div className="section-kicker">SIDE-BY-SIDE COMPARISON</div>
          <div className="sos-compare-grid">
            {compared.map((c) => (
              <div key={c.id} className="sos-compare-col">
                <h3>{c.title}</h3>
                <p><b>Stream:</b> {c.stream}</p>
                <p><b>Subjects:</b> {c.subjects}</p>
                <p><b>Key skills:</b> {c.skills.join(", ")}</p>
                <p><b>Pathways:</b> {c.pathways.join(" · ")}</p>
              </div>
            ))}
          </div>
          <button type="button" className="text-button" onClick={() => setCompareIds([])}>Clear comparison</button>
        </section>
      )}

      <div className="sos-resource-grid">
        {visible.map((c) => {
          const isSaved = savedIds.includes(c.id);
          const isComparing = compareIds.includes(c.id);
          return (
            <article key={c.id} className="surface sos-resource-card">
              <div className="sos-resource-head">
                <span className="pill-tag">{c.stream}</span>
              </div>
              <h3>{c.title}</h3>
              <p>{c.overview}</p>
              <div className="sos-resource-meta">
                <span><b>Subjects:</b> {c.subjects}</span>
                <span><b>Pathways:</b> {c.pathways.join(" · ")}</span>
                <span><b>Skills:</b> {c.skills.join(", ")}</span>
              </div>
              <div className="sos-resource-actions">
                <button type="button" className={`subtle-button${isComparing ? " is-active-chip" : ""}`} onClick={() => toggleCompare(c.id)}>
                  {isComparing ? "Comparing ✓" : "Compare"}
                </button>
                <button type="button" className="subtle-button" onClick={() => toggleSave(c.id)}>
                  {isSaved ? "Saved ✓" : "Save"}
                </button>
              </div>
            </article>
          );
        })}
      </div>

      <section className="surface sos-module-card">
        <div className="section-kicker">AI CAREER GUIDANCE</div>
        <h3>Ask about subject choices or education pathways</h3>
        <p className="muted">Uses the same AI model pool as AI Personal Tutor &amp; AI Summarizer. General guidance only — always verify official admissions criteria.</p>
        <form className="sos-module-inline-form" onSubmit={(e) => void askCareerAI(e)}>
          <input
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="e.g. What can I study if I enjoy both Biology and Computer Science?"
            aria-label="Ask career question"
          />
          <button type="submit" className="primary-btn" disabled={aiBusy || !question.trim()}>
            {aiBusy ? "Thinking…" : "Ask"}
          </button>
        </form>
        {aiError && <div className="inline-error">{aiError}</div>}
        {aiReply && (
          <div className="sos-ai-reply-box">
            <AIAnswer content={aiReply} />
          </div>
        )}
      </section>
    </div>
  );
}
