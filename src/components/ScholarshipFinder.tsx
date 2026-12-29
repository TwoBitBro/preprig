"use client";

import { type FormEvent, useEffect, useRef, useState } from "react";
import {
  findScholarships,
  getPreviousExamOptions,
  previousExamNeedsBoard,
  type ScholarshipProfile,
} from "@/lib/scholarships";

const classOptions = [
  ...Array.from({ length: 10 }, (_, index) => `Class ${index + 1}`),
  "Class 11",
  "Class 12",
  "Undergraduate (UG)",
  "Postgraduate (PG)",
];

const boardOptions = ["WBBSE", "WBCHSE", "CBSE", "ICSE / ISC", "Other"];
const streamOptions = [
  "Science",
  "Arts / Humanities",
  "Commerce",
  "Vocational",
  "Other",
  "Not applicable",
];

const states = [
  "West Bengal",
  "Andhra Pradesh",
  "Arunachal Pradesh",
  "Assam",
  "Bihar",
  "Chhattisgarh",
  "Goa",
  "Gujarat",
  "Haryana",
  "Himachal Pradesh",
  "Jharkhand",
  "Karnataka",
  "Kerala",
  "Madhya Pradesh",
  "Maharashtra",
  "Manipur",
  "Meghalaya",
  "Mizoram",
  "Nagaland",
  "Odisha",
  "Punjab",
  "Rajasthan",
  "Sikkim",
  "Tamil Nadu",
  "Telangana",
  "Tripura",
  "Uttar Pradesh",
  "Uttarakhand",
  "Andaman and Nicobar Islands",
  "Chandigarh",
  "Dadra and Nagar Haveli and Daman and Diu",
  "Delhi",
  "Jammu and Kashmir",
  "Ladakh",
  "Lakshadweep",
  "Puducherry",
];

const incomeOptions = [
  "Below ₹1 lakh",
  "₹1–2 lakh",
  "₹2–2.5 lakh",
  "₹2.5–5 lakh",
  "₹5–8 lakh",
  "Above ₹8 lakh",
  "Prefer not to say",
];

const initialProfile: ScholarshipProfile = {
  currentLevel: "",
  previousExam: "",
  currentBoard: "",
  previousBoard: "",
  passingYear: "",
  previousMarks: "",
  stream: "",
  gender: "",
  category: "",
  minority: "",
  domicileState: "West Bengal",
  annualIncome: "",
  approximateIncome: "",
};

const statusClass = {
  Eligible: "eligible",
  "Likely Eligible": "likely",
  "More Information Needed": "details",
  "Not Eligible": "ineligible",
} as const;

const statusColor: Record<keyof typeof statusClass, string> = {
  Eligible: "var(--teal)",
  "Likely Eligible": "var(--blue)",
  "More Information Needed": "var(--amber)",
  "Not Eligible": "var(--danger)",
};

const savedKey = "student-os-saved-scholarships";

function streamApplies(level: string): boolean {
  return [
    "Class 11",
    "Class 12",
    "Undergraduate (UG)",
    "Postgraduate (PG)",
  ].includes(level);
}

export default function ScholarshipFinder() {
  const [profile, setProfile] = useState(initialProfile);
  const [results, setResults] = useState<ReturnType<typeof findScholarships> | null>(null);
  const [loading, setLoading] = useState(false);
  const [formError, setFormError] = useState("");
  const [bookmarkError, setBookmarkError] = useState("");
  const [savedIds, setSavedIds] = useState<string[]>([]);
  const resultsRef = useRef<HTMLDivElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const matchTimer = useRef<number | null>(null);
  const currentYear = new Date().getFullYear();
  const passingYears = Array.from({ length: 28 }, (_, index) => currentYear + 1 - index);
  const previousExamOptions = getPreviousExamOptions(profile.currentLevel);
  const showPreviousBoard = previousExamNeedsBoard(profile.previousExam);
  const showStream = streamApplies(profile.currentLevel);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        const saved = JSON.parse(localStorage.getItem(savedKey) || "[]");
        if (Array.isArray(saved)) {
          setSavedIds(saved.filter((id): id is string => typeof id === "string"));
        }
      } catch {
        setBookmarkError("Saved scholarships could not be read in this browser.");
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => () => {
    if (matchTimer.current !== null) window.clearTimeout(matchTimer.current);
  }, []);

  function updateProfile<K extends keyof ScholarshipProfile>(
    key: K,
    value: ScholarshipProfile[K],
  ) {
    setProfile((current) => ({ ...current, [key]: value }));
    setFormError("");
  }

  function updateCurrentLevel(level: string) {
    setProfile((current) => ({
      ...current,
      currentLevel: level,
      previousExam: "",
      previousBoard: "",
      stream: "",
    }));
    setFormError("");
  }

  function updatePreviousExam(exam: string) {
    setProfile((current) => ({
      ...current,
      previousExam: exam,
      previousBoard: "",
    }));
    setFormError("");
  }

  function validateProfile(): string {
    if (!profile.currentLevel) return "Select your current class or education level.";
    if (!profile.previousExam) return "Select your previous qualifying examination.";
    if (!profile.currentBoard) return "Select your current education board.";
    if (showPreviousBoard && !profile.previousBoard) {
      return "Select the board for your previous examination.";
    }

    if (profile.previousMarks) {
      const marks = Number(profile.previousMarks);
      if (!Number.isFinite(marks) || marks < 0 || marks > 100) {
        return "Previous exam percentage must be between 0 and 100.";
      }
    }
    if (profile.approximateIncome) {
      const income = Number(profile.approximateIncome);
      if (!Number.isFinite(income) || income < 0) {
        return "Enter a valid approximate annual family income.";
      }
    }
    if (!profile.domicileState) return "Select your domicile state.";
    return "";
  }

  function findMatches(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const error = validateProfile();
    if (error) {
      setFormError(error);
      return;
    }

    setFormError("");
    setLoading(true);
    setResults(null);
    matchTimer.current = window.setTimeout(() => {
      setResults(findScholarships(profile));
      setLoading(false);
      window.setTimeout(() => {
        resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 0);
    }, 350);
  }

  function toggleSaved(id: string) {
    const next = savedIds.includes(id)
      ? savedIds.filter((savedId) => savedId !== id)
      : [...savedIds, id];
    try {
      localStorage.setItem(savedKey, JSON.stringify(next));
      setSavedIds(next);
      setBookmarkError("");
    } catch {
      setBookmarkError("This browser could not save the scholarship bookmark.");
    }
  }

  function updateMinority(value: string) {
    const next = { ...profile, minority: value };
    setProfile(next);
    setResults(findScholarships(next));
  }

  return (
    <div className="page-content tool-page scholarship-page">
      <div className="page-heading tool-heading">
        <div>
          <div className="eyebrow">
            <span className="live-dot" /> OFFICIAL SCHOLARSHIP MATCHING
          </div>
          <h1>Scholarship Finder</h1>
          <p>Enter the essentials to screen scholarships for your current education level.</p>
        </div>
        {savedIds.length > 0 && (
          <span
            className="pill-tag"
            style={{
              borderRadius: 999,
              padding: "6px 12px",
              fontSize: 12,
              fontWeight: 700,
              color: "var(--teal)",
              background: "color-mix(in srgb, var(--teal) 12%, var(--panel))",
              borderColor: "color-mix(in srgb, var(--teal) 32%, transparent)",
            }}
          >
            {savedIds.length} saved
          </span>
        )}
      </div>

      {/* Private & Local Banner Pill */}
      <section
        className="surface scholarship-privacy"
        aria-label="Privacy information"
        style={{
          padding: "11px 16px",
          borderRadius: 14,
          display: "flex",
          alignItems: "center",
          gap: 10,
          background: "color-mix(in srgb, var(--teal) 8%, var(--panel))",
          borderColor: "color-mix(in srgb, var(--teal) 26%, var(--line))",
        }}
      >
        <span
          className="scholarship-privacy-icon"
          aria-hidden="true"
          style={{
            width: 24,
            height: 24,
            flex: "none",
            borderRadius: "50%",
            display: "grid",
            placeItems: "center",
            fontSize: 12,
            fontWeight: 800,
            color: "var(--teal)",
            background: "color-mix(in srgb, var(--teal) 18%, transparent)",
          }}
        >
          ✓
        </span>
        <p style={{ margin: 0, fontSize: 12.5, color: "var(--muted)" }}>
          <b style={{ color: "var(--text)" }}>Private &amp; local.</b> Matching happens entirely on this device — nothing is sent to AI or external portals.
        </p>
      </section>

      <section className="surface scholarship-form-card" style={{ padding: 20 }}>
        <form ref={formRef} className="scholarship-form" onSubmit={findMatches} style={{ display: "grid", gap: 16 }}>
          <div
            className="scholarship-form-grid"
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
              gap: 12,
            }}
          >
            <label style={{ display: "grid", gap: 5, fontSize: 12, fontWeight: 600, color: "var(--muted)" }}>
              Current class / education level
              <select
                value={profile.currentLevel}
                onChange={(event) => updateCurrentLevel(event.target.value)}
                required
                style={{ minHeight: 38, padding: "0 10px", background: "var(--panel-2)", color: "var(--text)", fontSize: 13 }}
              >
                <option value="">Select current level</option>
                {classOptions.map((option) => <option key={option}>{option}</option>)}
              </select>
            </label>

            <label style={{ display: "grid", gap: 5, fontSize: 12, fontWeight: 600, color: "var(--muted)" }}>
              Previous qualifying examination
              <select
                value={profile.previousExam}
                onChange={(event) => updatePreviousExam(event.target.value)}
                required
                disabled={!profile.currentLevel}
                style={{ minHeight: 38, padding: "0 10px", background: "var(--panel-2)", color: "var(--text)", fontSize: 13 }}
              >
                <option value="">Select previous examination</option>
                {previousExamOptions.map((option) => <option key={option}>{option}</option>)}
              </select>
            </label>

            <label style={{ display: "grid", gap: 5, fontSize: 12, fontWeight: 600, color: "var(--muted)" }}>
              Current education board
              <select
                value={profile.currentBoard}
                onChange={(event) => updateProfile("currentBoard", event.target.value)}
                required
                style={{ minHeight: 38, padding: "0 10px", background: "var(--panel-2)", color: "var(--text)", fontSize: 13 }}
              >
                <option value="">Select current board</option>
                {boardOptions.map((option) => <option key={option}>{option}</option>)}
              </select>
            </label>

            {showPreviousBoard && (
              <label style={{ display: "grid", gap: 5, fontSize: 12, fontWeight: 600, color: "var(--muted)" }}>
                Previous exam board
                <select
                  value={profile.previousBoard}
                  onChange={(event) => updateProfile("previousBoard", event.target.value)}
                  required
                  style={{ minHeight: 38, padding: "0 10px", background: "var(--panel-2)", color: "var(--text)", fontSize: 13 }}
                >
                  <option value="">Select previous board</option>
                  {boardOptions.map((option) => <option key={option}>{option}</option>)}
                </select>
              </label>
            )}

            {profile.previousExam !== "Not applicable / starting level" && (
              <>
                <label style={{ display: "grid", gap: 5, fontSize: 12, fontWeight: 600, color: "var(--muted)" }}>
                  <span>Passing year <span className="scholarship-optional" style={{ fontWeight: 400, color: "var(--quiet)" }}>(optional)</span></span>
                  <select
                    value={profile.passingYear}
                    onChange={(event) => updateProfile("passingYear", event.target.value)}
                    style={{ minHeight: 38, padding: "0 10px", background: "var(--panel-2)", color: "var(--text)", fontSize: 13 }}
                  >
                    <option value="">Select year</option>
                    {passingYears.map((year) => <option key={year} value={year}>{year}</option>)}
                  </select>
                </label>
                <label style={{ display: "grid", gap: 5, fontSize: 12, fontWeight: 600, color: "var(--muted)" }}>
                  <span>Previous exam percentage <span className="scholarship-optional" style={{ fontWeight: 400, color: "var(--quiet)" }}>(optional)</span></span>
                  <span className="scholarship-input-suffix" style={{ display: "flex", alignItems: "center", gap: 6, minHeight: 38, padding: "0 10px", borderRadius: 10, border: "1px solid var(--line)", background: "var(--panel-2)" }}>
                    <input
                      type="number"
                      min="0"
                      max="100"
                      step="0.01"
                      inputMode="decimal"
                      value={profile.previousMarks}
                      onChange={(event) => updateProfile("previousMarks", event.target.value)}
                      placeholder="e.g. 78.5"
                      style={{ flex: 1, minWidth: 0, border: "none", background: "transparent", color: "var(--text)", fontSize: 13, boxShadow: "none", padding: 0 }}
                    />
                    <span style={{ color: "var(--quiet)" }}>%</span>
                  </span>
                </label>
              </>
            )}

            {showStream && (
              <label style={{ display: "grid", gap: 5, fontSize: 12, fontWeight: 600, color: "var(--muted)" }}>
                <span>Current stream <span className="scholarship-optional" style={{ fontWeight: 400, color: "var(--quiet)" }}>(optional)</span></span>
                <select
                  value={profile.stream}
                  onChange={(event) => updateProfile("stream", event.target.value)}
                  style={{ minHeight: 38, padding: "0 10px", background: "var(--panel-2)", color: "var(--text)", fontSize: 13 }}
                >
                  <option value="">Select stream</option>
                  {streamOptions.map((option) => <option key={option}>{option}</option>)}
                </select>
              </label>
            )}

            <label style={{ display: "grid", gap: 5, fontSize: 12, fontWeight: 600, color: "var(--muted)" }}>
              <span>Category / caste <span className="scholarship-optional" style={{ fontWeight: 400, color: "var(--quiet)" }}>(optional)</span></span>
              <select
                value={profile.category}
                onChange={(event) => updateProfile("category", event.target.value)}
                style={{ minHeight: 38, padding: "0 10px", background: "var(--panel-2)", color: "var(--text)", fontSize: 13 }}
              >
                <option value="">Prefer not to select</option>
                {["General", "SC", "ST", "OBC-A", "OBC-B", "Other", "Prefer not to say"].map((option) => <option key={option}>{option}</option>)}
              </select>
            </label>

            <label style={{ display: "grid", gap: 5, fontSize: 12, fontWeight: 600, color: "var(--muted)" }}>
              <span>Gender <span className="scholarship-optional" style={{ fontWeight: 400, color: "var(--quiet)" }}>(optional)</span></span>
              <select
                value={profile.gender}
                onChange={(event) => updateProfile("gender", event.target.value)}
                style={{ minHeight: 38, padding: "0 10px", background: "var(--panel-2)", color: "var(--text)", fontSize: 13 }}
              >
                <option value="">Prefer not to select</option>
                {["Male", "Female", "Other", "Prefer not to say"].map((option) => <option key={option}>{option}</option>)}
              </select>
            </label>

            <label style={{ display: "grid", gap: 5, fontSize: 12, fontWeight: 600, color: "var(--muted)" }}>
              <span>Annual family income <span className="scholarship-optional" style={{ fontWeight: 400, color: "var(--quiet)" }}>(optional)</span></span>
              <select
                value={profile.annualIncome}
                onChange={(event) => updateProfile("annualIncome", event.target.value)}
                style={{ minHeight: 38, padding: "0 10px", background: "var(--panel-2)", color: "var(--text)", fontSize: 13 }}
              >
                <option value="">Select income band</option>
                {incomeOptions.map((option) => <option key={option}>{option}</option>)}
              </select>
            </label>

            <label style={{ display: "grid", gap: 5, fontSize: 12, fontWeight: 600, color: "var(--muted)" }}>
              <span>Approximate income <span className="scholarship-optional" style={{ fontWeight: 400, color: "var(--quiet)" }}>(optional)</span></span>
              <span className="scholarship-input-suffix" style={{ display: "flex", alignItems: "center", gap: 6, minHeight: 38, padding: "0 10px", borderRadius: 10, border: "1px solid var(--line)", background: "var(--panel-2)" }}>
                <span aria-hidden="true" style={{ color: "var(--quiet)" }}>₹</span>
                <input
                  type="number"
                  min="0"
                  step="1000"
                  inputMode="numeric"
                  value={profile.approximateIncome}
                  onChange={(event) => updateProfile("approximateIncome", event.target.value)}
                  placeholder="Approximate amount"
                  style={{ flex: 1, minWidth: 0, border: "none", background: "transparent", color: "var(--text)", fontSize: 13, boxShadow: "none", padding: 0 }}
                />
              </span>
            </label>

            <label style={{ display: "grid", gap: 5, fontSize: 12, fontWeight: 600, color: "var(--muted)" }}>
              Domicile state
              <select
                value={profile.domicileState}
                onChange={(event) => updateProfile("domicileState", event.target.value)}
                required
                style={{ minHeight: 38, padding: "0 10px", background: "var(--panel-2)", color: "var(--text)", fontSize: 13 }}
              >
                {states.map((state) => <option key={state}>{state}</option>)}
              </select>
            </label>
          </div>

          {formError && <p className="inline-error scholarship-form-error" role="alert" style={{ margin: 0 }}>{formError}</p>}
          {bookmarkError && <p className="inline-error scholarship-form-error" role="alert" style={{ margin: 0 }}>{bookmarkError}</p>}
          <div style={{ display: "flex", justifyContent: "flex-start" }}>
            <button type="submit" className="primary-btn scholarship-submit" disabled={loading} style={{ minHeight: 40, padding: "0 20px" }}>
              {loading ? <><span className="spinner" aria-hidden="true" /> Matching…</> : <>Find My Scholarships <span aria-hidden="true">→</span></>}
            </button>
          </div>
        </form>
      </section>

      {loading && (
        <div
          className="surface scholarship-loading"
          role="status"
          style={{
            padding: "18px 20px",
            borderRadius: 14,
            display: "flex",
            alignItems: "center",
            gap: 10,
            fontSize: 13,
            color: "var(--muted)",
          }}
        >
          <span className="spinner" aria-hidden="true" />
          Checking applicable scholarship rules…
        </div>
      )}

      {results && (
        <section className="scholarship-results" ref={resultsRef} aria-labelledby="scholarship-results-title" style={{ display: "grid", gap: 14 }}>
          <div
            className="scholarship-results-heading"
            style={{
              display: "flex",
              flexWrap: "wrap",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 12,
              paddingBottom: 10,
              borderBottom: "1px solid var(--line-soft)",
            }}
          >
            <div style={{ display: "grid", gap: 3 }}>
              <div className="section-kicker">YOUR RESULTS · {results.length} MATCH{results.length === 1 ? "" : "ES"}</div>
              <h2 id="scholarship-results-title" style={{ margin: 0, fontSize: 20, letterSpacing: "-0.025em" }}>Scholarships for your level</h2>
              <p style={{ margin: 0, fontSize: 12.5, color: "var(--muted)" }}>Screening suggestions only — always confirm the latest official notice before applying.</p>
            </div>
            <button
              type="button"
              className="subtle-button"
              onClick={() => formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })}
              style={{ minHeight: 34, padding: "0 13px" }}
            >
              Edit information
            </button>
          </div>

          {results.length === 0 ? (
            <section className="surface empty-state scholarship-empty" style={{ padding: "36px 16px", gap: 8 }}>
              <h3 style={{ margin: 0, fontSize: 16 }}>No suitable scholarship found</h3>
              <p style={{ margin: 0, maxWidth: 420, fontSize: 13, color: "var(--muted)" }}>
                No verified programme in this lightweight finder applies to the selected level. Check the official portals for other programmes.
              </p>
            </section>
          ) : (
            <div className="scholarship-results-list" style={{ display: "grid", gap: 14 }}>
              {results.map((result) => {
                const saved = savedIds.includes(result.id);
                const badgeColor = statusColor[result.status];
                const asksMinority =
                  result.id === "aikyashree" &&
                  result.missingRequirements.includes("Minority status");
                return (
                  <article
                    className="surface scholarship-card"
                    key={result.id}
                    style={{
                      padding: 20,
                      borderRadius: 16,
                      display: "grid",
                      gap: 12,
                    }}
                  >
                    <div className="scholarship-card-top" style={{ display: "flex", flexWrap: "wrap", alignItems: "flex-start", justifyContent: "space-between", gap: 10 }}>
                      <div style={{ display: "grid", gap: 5 }}>
                        <span
                          className="scholarship-government-tag"
                          style={{
                            justifySelf: "start",
                            padding: "3px 9px",
                            borderRadius: 999,
                            fontSize: 10.5,
                            fontWeight: 700,
                            color: "var(--muted)",
                            background: "var(--panel-2)",
                            border: "1px solid var(--line-soft)",
                          }}
                        >
                          {result.provider}
                        </span>
                        <h3 style={{ margin: 0, fontSize: 17.5, fontWeight: 720, letterSpacing: "-0.02em" }}>{result.name}</h3>
                      </div>
                      <span
                        className={`scholarship-status ${statusClass[result.status]}`}
                        style={{
                          padding: "4px 11px",
                          borderRadius: 999,
                          fontSize: 11.5,
                          fontWeight: 700,
                          color: badgeColor,
                          background: `color-mix(in srgb, ${badgeColor} 13%, var(--panel-2))`,
                          border: `1px solid color-mix(in srgb, ${badgeColor} 32%, transparent)`,
                        }}
                      >
                        {result.status}
                      </span>
                    </div>

                    <p className="scholarship-reason" style={{ margin: 0, fontSize: 13.5, lineHeight: 1.55, color: "var(--muted)" }}>
                      {result.reason}
                    </p>

                    {result.missingRequirements.length > 0 && (
                      <div
                        className="scholarship-missing"
                        style={{
                          padding: "11px 14px",
                          borderRadius: 12,
                          background: "color-mix(in srgb, var(--amber) 9%, var(--panel-2))",
                          border: "1px solid color-mix(in srgb, var(--amber) 26%, transparent)",
                          display: "grid",
                          gap: 5,
                        }}
                      >
                        <b style={{ fontSize: 12, color: "var(--amber)" }}>Important missing requirements</b>
                        <ul style={{ margin: 0, paddingLeft: 18, fontSize: 12.5, color: "var(--muted)", lineHeight: 1.5 }}>
                          {result.missingRequirements.map((item) => <li key={item}>{item}</li>)}
                        </ul>
                      </div>
                    )}

                    {asksMinority && (
                      <label className="scholarship-context-field" style={{ display: "grid", gap: 5, maxWidth: 260, fontSize: 12, fontWeight: 600, color: "var(--muted)" }}>
                        Minority status
                        <select
                          value={profile.minority}
                          onChange={(event) => updateMinority(event.target.value)}
                          style={{ minHeight: 36, padding: "0 10px", background: "var(--panel-2)", color: "var(--text)", fontSize: 13 }}
                        >
                          <option value="">Select status</option>
                          <option>Yes</option>
                          <option>No</option>
                          <option>Prefer not to say</option>
                        </select>
                      </label>
                    )}

                    <div
                      className="scholarship-card-facts"
                      style={{ display: "flex", flexWrap: "wrap", gap: 10 }}
                    >
                      <div style={{ padding: "8px 12px", borderRadius: 10, background: "var(--panel-2)", border: "1px solid var(--line-soft)", display: "grid", gap: 2 }}>
                        <span style={{ fontSize: 10.5, color: "var(--quiet)", fontWeight: 600 }}>Application deadline</span>
                        <b style={{ fontSize: 12.5 }}>{result.deadline}</b>
                      </div>
                      <div style={{ padding: "8px 12px", borderRadius: 10, background: "var(--panel-2)", border: "1px solid var(--line-soft)", display: "grid", gap: 2 }}>
                        <span style={{ fontSize: 10.5, color: "var(--quiet)", fontWeight: 600 }}>Information verified</span>
                        <b style={{ fontSize: 12.5 }}>{result.lastVerified}</b>
                      </div>
                    </div>

                    <div
                      className="scholarship-card-footer"
                      style={{
                        display: "flex",
                        flexWrap: "wrap",
                        alignItems: "center",
                        gap: 10,
                        paddingTop: 10,
                        borderTop: "1px solid var(--line-soft)",
                      }}
                    >
                      <a
                        className="subtle-button"
                        href={result.sourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        style={{ textDecoration: "none", minHeight: 34, padding: "0 13px", fontSize: 12.5 }}
                      >
                        Official details ↗
                      </a>
                      <a
                        className="primary-btn scholarship-apply-link"
                        href={result.applicationUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        style={{ textDecoration: "none", minHeight: 34, padding: "0 14px", fontSize: 12.5 }}
                      >
                        Official application ↗
                      </a>
                      <button
                        type="button"
                        className={`subtle-button scholarship-save${saved ? " saved" : ""}`}
                        onClick={() => toggleSaved(result.id)}
                        style={{
                          marginLeft: "auto",
                          minHeight: 34,
                          padding: "0 13px",
                          fontSize: 12.5,
                          borderColor: saved ? "color-mix(in srgb, var(--teal) 50%, transparent)" : undefined,
                          color: saved ? "var(--teal)" : undefined,
                        }}
                      >
                        {saved ? "Saved ✓" : "Save Scholarship"}
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
          <p className="scholarship-results-note" style={{ margin: 0, fontSize: 12, color: "var(--quiet)" }}>
            Official portal rules remain the final authority. A verification requirement is shown when the current guideline cannot be confirmed.
          </p>
        </section>
      )}
    </div>
  );
}
