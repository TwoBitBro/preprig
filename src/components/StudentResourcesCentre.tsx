"use client";

import { useMemo, useState } from "react";

type ResourceType = "All" | "Learning" | "Olympiad" | "Admissions" | "Free Books";

type StudentResource = {
  id: string;
  title: string;
  type: Exclude<ResourceType, "All">;
  level: string;
  region: string;
  source: string;
  url: string;
  summary: string;
  lastVerified: string;
};

const RESOURCES: StudentResource[] = [
  {
    id: "khan-academy",
    title: "Khan Academy",
    type: "Learning",
    level: "School & Early College",
    region: "Global",
    source: "khanacademy.org",
    url: "https://www.khanacademy.org",
    summary: "Free structured video lessons and practice exercises across Math, Science, Computing, and Humanities.",
    lastVerified: "2026-12",
  },
  {
    id: "mit-ocw",
    title: "MIT OpenCourseWare",
    type: "Learning",
    level: "High School / University",
    region: "Global",
    source: "ocw.mit.edu",
    url: "https://ocw.mit.edu",
    summary: "Free university-level lecture notes, problem sets, and exams published directly by MIT.",
    lastVerified: "2026-12",
  },
  {
    id: "ncert-books",
    title: "NCERT Official Textbooks (ePathshala)",
    type: "Free Books",
    level: "Classes 1–12",
    region: "India",
    source: "ncert.nic.in",
    url: "https://ncert.nic.in/textbook.php",
    summary: "Official free digital textbooks and syllabus PDFs across all core Indian school subjects.",
    lastVerified: "2026-12",
  },
  {
    id: "openstax",
    title: "OpenStax Free Textbooks",
    type: "Free Books",
    level: "High School & College",
    region: "Global",
    source: "openstax.org",
    url: "https://openstax.org/subjects",
    summary: "Peer-reviewed, openly licensed textbooks for Physics, Biology, Calculus, Economics, and more.",
    lastVerified: "2026-12",
  },
  {
    id: "hbcse-olympiads",
    title: "HBCSE Science & Math Olympiads",
    type: "Olympiad",
    level: "Secondary / Senior Secondary",
    region: "India",
    source: "olympiads.hbcse.tifr.res.in",
    url: "https://olympiads.hbcse.tifr.res.in",
    summary: "Official portal for Indian National Olympiads in Astronomy, Biology, Chemistry, Physics, and Math. Check portal for current dates.",
    lastVerified: "2026-12",
  },
  {
    id: "nsp-india",
    title: "National Scholarship Portal (NSP)",
    type: "Admissions",
    level: "School & College",
    region: "India",
    source: "scholarships.gov.in",
    url: "https://scholarships.gov.in",
    summary: "Official government scholarship portal. Always verify eligibility and deadlines directly on the portal.",
    lastVerified: "2026-12",
  },
];

const SAVED_KEY = "student-os-saved-resources-v1";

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

export default function StudentResourcesCentre({
  onOpenScholarships,
  onOpenCareers,
}: {
  onOpenScholarships?: () => void;
  onOpenCareers?: () => void;
}) {
  const [filterType, setFilterType] = useState<ResourceType>("All");
  const [regionFilter, setRegionFilter] = useState("All");
  const [savedIds, setSavedIds] = useState<string[]>(() => loadSaved());
  const [showSavedOnly, setShowSavedOnly] = useState(false);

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

  const filtered = useMemo(() => {
    return RESOURCES.filter((r) => {
      if (showSavedOnly && !savedIds.includes(r.id)) return false;
      if (filterType !== "All" && r.type !== filterType) return false;
      if (regionFilter !== "All" && r.region !== regionFilter) return false;
      return true;
    });
  }, [filterType, regionFilter, savedIds, showSavedOnly]);

  return (
    <div className="page-content tool-page sos-module-page">
      <div className="page-heading tool-heading">
        <div>
          <div className="eyebrow">CURATED &amp; VERIFIED</div>
          <h1>Student Resources Centre</h1>
          <p>Trusted free learning portals, textbooks, Olympiads, and admissions links — saved offline for quick access.</p>
        </div>
        <div className="heading-actions">
          {onOpenScholarships && (
            <button type="button" className="subtle-button" onClick={onOpenScholarships}>Open Scholarship Finder →</button>
          )}
          {onOpenCareers && (
            <button type="button" className="primary-btn" onClick={onOpenCareers}>Career Explorer</button>
          )}
        </div>
      </div>

      <section className="surface sos-filter-bar">
        <div className="sos-chip-row">
          {(["All", "Learning", "Free Books", "Olympiad", "Admissions"] as ResourceType[]).map((t) => (
            <button
              key={t}
              type="button"
              className={`sos-select-chip${filterType === t ? " active" : ""}`}
              onClick={() => setFilterType(t)}
            >
              {t}
            </button>
          ))}
        </div>
        <div className="sos-chip-row">
          <select value={regionFilter} onChange={(e) => setRegionFilter(e.target.value)} aria-label="Filter by region">
            <option value="All">All regions</option>
            <option value="Global">Global</option>
            <option value="India">India</option>
          </select>
          <button
            type="button"
            className={`sos-select-chip${showSavedOnly ? " active" : ""}`}
            onClick={() => setShowSavedOnly((v) => !v)}
          >
            Saved ({savedIds.length})
          </button>
        </div>
      </section>

      <div className="sos-resource-grid">
        {filtered.map((item) => {
          const isSaved = savedIds.includes(item.id);
          return (
            <article key={item.id} className="surface sos-resource-card">
              <div className="sos-resource-head">
                <span className="pill-tag">{item.type}</span>
                <small className="muted">Verified {item.lastVerified}</small>
              </div>
              <h3>{item.title}</h3>
              <p>{item.summary}</p>
              <div className="sos-resource-meta">
                <span><b>Level:</b> {item.level}</span>
                <span><b>Region:</b> {item.region}</span>
                <span><b>Source:</b> {item.source}</span>
              </div>
              <div className="sos-resource-actions">
                <a className="primary-btn" href={item.url} target="_blank" rel="noopener noreferrer">Open portal</a>
                <button type="button" className="subtle-button" onClick={() => toggleSave(item.id)}>
                  {isSaved ? "Saved ✓" : "Save offline"}
                </button>
              </div>
            </article>
          );
        })}
      </div>

      {filtered.length === 0 && (
        <section className="surface module-placeholder">
          <b>No matching resources</b>
          <p>Try clearing filters or save resources while browsing.</p>
        </section>
      )}
    </div>
  );
}
