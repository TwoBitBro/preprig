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

function getTypeAccent(type: Exclude<ResourceType, "All">): string {
  switch (type) {
    case "Learning":
      return "var(--blue)";
    case "Free Books":
      return "var(--teal)";
    case "Olympiad":
      return "var(--amber)";
    case "Admissions":
      return "var(--purple)";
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
  const [searchQuery, setSearchQuery] = useState("");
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
    const q = searchQuery.trim().toLowerCase();
    return RESOURCES.filter((r) => {
      if (showSavedOnly && !savedIds.includes(r.id)) return false;
      if (filterType !== "All" && r.type !== filterType) return false;
      if (regionFilter !== "All" && r.region !== regionFilter) return false;
      if (q && ![r.title, r.summary, r.level, r.source, r.type].some((v) => v.toLowerCase().includes(q))) {
        return false;
      }
      return true;
    });
  }, [filterType, regionFilter, savedIds, searchQuery, showSavedOnly]);

  function resetFilters() {
    setFilterType("All");
    setRegionFilter("All");
    setSearchQuery("");
    setShowSavedOnly(false);
  }

  return (
    <div className="page-content tool-page sos-module-page">
      <div className="page-heading tool-heading">
        <div>
          <div className="eyebrow">
            <span className="live-dot" /> CURATED &amp; VERIFIED
          </div>
          <h1>Student Resources Centre</h1>
          <p>Trusted free learning portals, textbooks, Olympiads, and admissions links — saved offline for quick access.</p>
        </div>
        <div className="heading-actions" style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          {onOpenScholarships && (
            <button type="button" className="subtle-button" onClick={onOpenScholarships} style={{ minHeight: 36, padding: "0 13px" }}>
              Scholarships →
            </button>
          )}
          {onOpenCareers && (
            <button type="button" className="primary-btn" onClick={onOpenCareers} style={{ minHeight: 36, padding: "0 15px" }}>
              Career Explorer
            </button>
          )}
        </div>
      </div>

      {/* Compact KPI summary strip */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: 12 }}>
        {[
          { label: "CURATED PORTALS", value: RESOURCES.length, hint: "Official & free" },
          { label: "SAVED OFFLINE", value: savedIds.length, hint: "Quick access" },
          { label: "SHOWING NOW", value: filtered.length, hint: filterType === "All" ? "All categories" : filterType },
        ].map((kpi) => (
          <div key={kpi.label} className="surface" style={{ padding: "12px 14px", borderRadius: 14, display: "grid", gap: 3 }}>
            <small style={{ fontSize: 10, fontWeight: 700, letterSpacing: "0.08em", color: "var(--quiet)" }}>{kpi.label}</small>
            <strong style={{ fontSize: 22, fontWeight: 760, fontVariantNumeric: "tabular-nums" }}>{kpi.value}</strong>
            <span style={{ fontSize: 11.5, color: "var(--muted)" }}>{kpi.hint}</span>
          </div>
        ))}
      </div>

      {/* Search & Filter Pill Strip */}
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
              placeholder="Search portals, textbooks, or subjects…"
              aria-label="Search student resources"
              style={{ flex: 1, minWidth: 0, border: "none", background: "transparent", color: "var(--text)", fontSize: 13, boxShadow: "none", padding: 0 }}
            />
          </div>

          <select
            value={regionFilter}
            onChange={(e) => setRegionFilter(e.target.value)}
            aria-label="Filter by region"
            style={{ minHeight: 36, padding: "0 12px", borderRadius: 999, background: "var(--panel-2)", color: "var(--text)", fontSize: 12.5 }}
          >
            <option value="All">All regions</option>
            <option value="Global">Global</option>
            <option value="India">India</option>
          </select>

          <button
            type="button"
            className="subtle-button"
            aria-pressed={showSavedOnly}
            onClick={() => setShowSavedOnly((v) => !v)}
            style={{
              minHeight: 36,
              padding: "0 13px",
              fontSize: 12.5,
              borderColor: showSavedOnly ? "color-mix(in srgb, var(--accent) 55%, transparent)" : undefined,
              background: showSavedOnly ? "color-mix(in srgb, var(--accent) 14%, var(--panel-2))" : undefined,
              color: showSavedOnly ? "var(--text)" : undefined,
            }}
          >
            Saved ({savedIds.length})
          </button>
        </div>

        <div className="sos-chip-row" style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
          {(["All", "Learning", "Free Books", "Olympiad", "Admissions"] as ResourceType[]).map((t) => {
            const active = filterType === t;
            return (
              <button
                key={t}
                type="button"
                className={`sos-select-chip${active ? " active" : ""}`}
                onClick={() => setFilterType(t)}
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
                {t}
              </button>
            );
          })}
        </div>
      </section>

      {filtered.length > 0 ? (
        <div
          className="sos-resource-grid"
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fill, minmax(290px, 1fr))",
            gap: 14,
          }}
        >
          {filtered.map((item) => {
            const isSaved = savedIds.includes(item.id);
            const accent = getTypeAccent(item.type);
            return (
              <article
                key={item.id}
                className="surface sos-resource-card resource-card"
                style={{
                  padding: 18,
                  borderRadius: 16,
                  display: "grid",
                  gap: 11,
                  alignContent: "space-between",
                }}
              >
                <div style={{ display: "grid", gap: 9 }}>
                  <div className="sos-resource-head" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                    <span
                      className="pill-tag"
                      style={{
                        borderRadius: 999,
                        padding: "3px 10px",
                        fontSize: 10.5,
                        fontWeight: 700,
                        color: accent,
                        background: `color-mix(in srgb, ${accent} 13%, var(--panel-2))`,
                        borderColor: `color-mix(in srgb, ${accent} 30%, transparent)`,
                      }}
                    >
                      {item.type}
                    </span>
                    <small style={{ fontSize: 11, color: "var(--quiet)" }}>Verified {item.lastVerified}</small>
                  </div>
                  <h3 style={{ margin: 0, fontSize: 16.5, fontWeight: 700, letterSpacing: "-0.02em", lineHeight: 1.25 }}>
                    {item.title}
                  </h3>
                  <p style={{ margin: 0, fontSize: 13, lineHeight: 1.55, color: "var(--muted)" }}>{item.summary}</p>
                  <div
                    className="sos-resource-meta"
                    style={{ display: "flex", flexWrap: "wrap", gap: 6, fontSize: 11, color: "var(--muted)" }}
                  >
                    <span style={{ padding: "3px 8px", borderRadius: 999, background: "var(--panel-2)", border: "1px solid var(--line-soft)" }}>
                      {item.level}
                    </span>
                    <span style={{ padding: "3px 8px", borderRadius: 999, background: "var(--panel-2)", border: "1px solid var(--line-soft)" }}>
                      {item.region}
                    </span>
                    <span style={{ padding: "3px 8px", borderRadius: 999, background: "var(--panel-2)", border: "1px solid var(--line-soft)" }}>
                      {item.source}
                    </span>
                  </div>
                </div>
                <div className="sos-resource-actions" style={{ display: "flex", alignItems: "center", gap: 8, paddingTop: 6 }}>
                  <a
                    className="primary-btn"
                    href={item.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{ textDecoration: "none", minHeight: 34, padding: "0 14px", fontSize: 12.5 }}
                  >
                    Open portal ↗
                  </a>
                  <button
                    type="button"
                    className="subtle-button"
                    onClick={() => toggleSave(item.id)}
                    style={{
                      minHeight: 34,
                      padding: "0 13px",
                      fontSize: 12.5,
                      borderColor: isSaved ? "color-mix(in srgb, var(--teal) 50%, transparent)" : undefined,
                      color: isSaved ? "var(--teal)" : undefined,
                    }}
                  >
                    {isSaved ? "Saved ✓" : "Save offline"}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <section className="surface empty-state" style={{ padding: "36px 16px", gap: 8 }}>
          <b>No matching resources</b>
          <span>Try clearing your search or category filters to see all curated portals.</span>
          <button type="button" className="subtle-button" onClick={resetFilters} style={{ marginTop: 4 }}>
            Reset filters
          </button>
        </section>
      )}
    </div>
  );
}
