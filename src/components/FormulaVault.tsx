"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { makeSafeId } from "@/lib/safe-id";
import { getRecord, putRecord, type StoredRecord } from "@/lib/storage/storageService";

type FormulaSubject = "Physics" | "Math" | "Chemistry";

type FormulaItem = {
  id: string;
  title: string;
  subject: FormulaSubject;
  topic: string;
  formula: string;
  note: string;
  custom?: boolean;
};

type FormulaVaultRecord = StoredRecord & {
  pinnedIds: string[];
  customFormulas: FormulaItem[];
};

const STORAGE_KEY = "preprig-formula-vault-v1";

const BUILT_IN_FORMULAS: FormulaItem[] = [
  // PHYSICS (14)
  { id: "p-v", title: "Final Velocity", subject: "Physics", topic: "Kinematics", formula: "v = u + a·t", note: "u = initial velocity, a = acceleration, t = time" },
  { id: "p-s", title: "Displacement", subject: "Physics", topic: "Kinematics", formula: "s = u·t + ½a·t²", note: "Uniform acceleration over time t" },
  { id: "p-v2", title: "Velocity–Displacement", subject: "Physics", topic: "Kinematics", formula: "v² = u² + 2·a·s", note: "No time variable needed" },
  { id: "p-range", title: "Projectile Range", subject: "Physics", topic: "Projectiles", formula: "R = (v² · sin 2θ) / g", note: "Max range occurs at θ = 45°" },
  { id: "p-hmax", title: "Projectile Max Height", subject: "Physics", topic: "Projectiles", formula: "H = (v² · sin²θ) / (2g)", note: "Vertical apex height above launch level" },
  { id: "p-f", title: "Newton's Second Law", subject: "Physics", topic: "Dynamics", formula: "F = m · a", note: "Net force in Newtons (N)" },
  { id: "p-p", title: "Linear Momentum", subject: "Physics", topic: "Dynamics", formula: "p = m · v", note: "Conserved in closed collisions" },
  { id: "p-ke", title: "Kinetic Energy", subject: "Physics", topic: "Energy", formula: "KE = ½ · m · v²", note: "Energy of motion (Joules)" },
  { id: "p-pe", title: "Gravitational Potential Energy", subject: "Physics", topic: "Energy", formula: "PE = m · g · h", note: "g ≈ 9.8 m/s² on Earth" },
  { id: "p-ohm", title: "Ohm's Law", subject: "Physics", topic: "Electricity", formula: "V = I · R", note: "Voltage (V), Current (A), Resistance (Ω)" },
  { id: "p-pwr", title: "Electrical Power", subject: "Physics", topic: "Electricity", formula: "P = V · I = I²R = V²/R", note: "Power measured in Watts (W)" },
  { id: "p-wave", title: "Wave Speed", subject: "Physics", topic: "Waves", formula: "v = f · λ", note: "f = frequency (Hz), λ = wavelength (m)" },
  { id: "p-pend", title: "Simple Pendulum Period", subject: "Physics", topic: "SHM", formula: "T = 2π √(L / g)", note: "Small-angle approximation; independent of mass" },
  { id: "p-lens", title: "Thin Lens Formula", subject: "Physics", topic: "Optics", formula: "1/f = 1/v − 1/u", note: "Magnification m = v / u" },

  // MATH (12)
  { id: "m-quad", title: "Quadratic Formula", subject: "Math", topic: "Algebra", formula: "x = (−b ± √(b² − 4ac)) / 2a", note: "Solves ax² + bx + c = 0" },
  { id: "m-disc", title: "Discriminant", subject: "Math", topic: "Algebra", formula: "Δ = b² − 4ac", note: "Δ > 0: 2 real · Δ = 0: 1 real · Δ < 0: complex" },
  { id: "m-slope", title: "Slope-Intercept Line", subject: "Math", topic: "Coordinate Geometry", formula: "y = m·x + c", note: "m = (y₂ − y₁) / (x₂ − x₁)" },
  { id: "m-dist", title: "Distance Formula", subject: "Math", topic: "Coordinate Geometry", formula: "d = √((x₂ − x₁)² + (y₂ − y₁)²)", note: "Distance between two points" },
  { id: "m-mid", title: "Midpoint Formula", subject: "Math", topic: "Coordinate Geometry", formula: "M = ((x₁ + x₂)/2, (y₁ + y₂)/2)", note: "Center of line segment AB" },
  { id: "m-pyth", title: "Pythagorean Theorem", subject: "Math", topic: "Geometry", formula: "a² + b² = c²", note: "c is the hypotenuse of a right triangle" },
  { id: "m-circle", title: "Area & Circumference of Circle", subject: "Math", topic: "Geometry", formula: "A = πr²  ·  C = 2πr", note: "r = radius" },
  { id: "m-cos", title: "Law of Cosines", subject: "Math", topic: "Trigonometry", formula: "c² = a² + b² − 2ab·cos(C)", note: "Works for any triangle" },
  { id: "m-sine", title: "Law of Sines", subject: "Math", topic: "Trigonometry", formula: "a/sin A = b/sin B = c/sin C", note: "Side-to-angle ratio" },
  { id: "m-ci", title: "Compound Interest", subject: "Math", topic: "Finance", formula: "A = P · (1 + r/n)^(n·t)", note: "P = principal, r = rate, n = compounds/yr, t = years" },
  { id: "m-ap", title: "Arithmetic Series Sum", subject: "Math", topic: "Sequences", formula: "Sₙ = (n/2) · [2a + (n − 1)d]", note: "d = common difference, n = terms" },
  { id: "m-deriv", title: "Power Rule (Derivative & Integral)", subject: "Math", topic: "Calculus", formula: "d/dx(xⁿ) = n·xⁿ⁻¹  ·  ∫xⁿdx = xⁿ⁺¹/(n+1) + C", note: "Integral rule applies for n ≠ −1" },

  // CHEMISTRY (10)
  { id: "c-gas", title: "Ideal Gas Law", subject: "Chemistry", topic: "Gases", formula: "P · V = n · R · T", note: "R = 0.0821 L·atm/(mol·K), T in Kelvin" },
  { id: "c-boyle", title: "Boyle's Law", subject: "Chemistry", topic: "Gases", formula: "P₁ · V₁ = P₂ · V₂", note: "Constant temperature & moles" },
  { id: "c-mol", title: "Number of Moles", subject: "Chemistry", topic: "Stoichiometry", formula: "n = m / M", note: "m = mass (g), M = molar mass (g/mol)" },
  { id: "c-molar", title: "Molarity", subject: "Chemistry", topic: "Solutions", formula: "M = n / V (L)", note: "Moles of solute per liter of solution" },
  { id: "c-dil", title: "Dilution Equation", subject: "Chemistry", topic: "Solutions", formula: "M₁ · V₁ = M₂ · V₂", note: "Preparing lower-concentration solutions" },
  { id: "c-dens", title: "Density", subject: "Chemistry", topic: "Matter", formula: "ρ = m / V", note: "Mass per unit volume" },
  { id: "c-ph", title: "pH & pOH", subject: "Chemistry", topic: "Acids & Bases", formula: "pH = −log₁₀[H⁺]  ·  pH + pOH = 14", note: "At 25°C in aqueous solution" },
  { id: "c-heat", title: "Heat Energy (Calorimetry)", subject: "Chemistry", topic: "Thermochemistry", formula: "q = m · c · ΔT", note: "c = specific heat capacity" },
  { id: "c-yield", title: "Percent Yield", subject: "Chemistry", topic: "Stoichiometry", formula: "% Yield = (Actual / Theoretical) × 100", note: "Measures reaction efficiency" },
  { id: "c-avo", title: "Avogadro's Relation", subject: "Chemistry", topic: "Stoichiometry", formula: "N = n · Nₐ", note: "Nₐ = 6.022 × 10²³ particles/mol" },
];

type FilterTab = "All" | "Pinned" | FormulaSubject | "Custom";

export default function FormulaVault() {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<FilterTab>("All");
  const [pinnedIds, setPinnedIds] = useState<string[]>([]);
  const [customFormulas, setCustomFormulas] = useState<FormulaItem[]>([]);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [showAdd, setShowAdd] = useState(false);

  const [title, setTitle] = useState("");
  const [subject, setSubject] = useState<FormulaSubject>("Physics");
  const [topic, setTopic] = useState("");
  const [formula, setFormula] = useState("");
  const [note, setNote] = useState("");

  useEffect(() => {
    let active = true;
    getRecord<FormulaVaultRecord>("metadata", STORAGE_KEY)
      .then((saved) => {
        if (!active || !saved) return;
        if (Array.isArray(saved.pinnedIds)) setPinnedIds(saved.pinnedIds);
        if (Array.isArray(saved.customFormulas)) setCustomFormulas(saved.customFormulas);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  const persist = (nextPinned: string[], nextCustom: FormulaItem[]) => {
    setPinnedIds(nextPinned);
    setCustomFormulas(nextCustom);
    void putRecord("metadata", {
      id: STORAGE_KEY,
      pinnedIds: nextPinned,
      customFormulas: nextCustom,
      updatedAt: new Date().toISOString(),
    } as FormulaVaultRecord).catch(() => undefined);
  };

  const togglePin = (id: string) => {
    const nextPinned = pinnedIds.includes(id)
      ? pinnedIds.filter((p) => p !== id)
      : [id, ...pinnedIds];
    persist(nextPinned, customFormulas);
  };

  const handleCopy = (item: FormulaItem) => {
    const text = `${item.title}: ${item.formula}`;
    navigator.clipboard?.writeText(text).catch(() => undefined);
    setCopiedId(item.id);
    window.setTimeout(() => setCopiedId((curr) => (curr === item.id ? null : curr)), 1500);
  };

  const handleAdd = (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !formula.trim()) return;
    const item: FormulaItem = {
      id: makeSafeId("cf"),
      title: title.trim(),
      subject,
      topic: topic.trim() || "Custom",
      formula: formula.trim(),
      note: note.trim(),
      custom: true,
    };
    const nextCustom = [item, ...customFormulas];
    persist([item.id, ...pinnedIds], nextCustom);
    setTitle("");
    setTopic("");
    setFormula("");
    setNote("");
    setShowAdd(false);
    setFilter("All");
  };

  const handleDelete = (id: string) => {
    persist(
      pinnedIds.filter((p) => p !== id),
      customFormulas.filter((c) => c.id !== id),
    );
  };

  const allFormulas = useMemo(() => [...customFormulas, ...BUILT_IN_FORMULAS], [customFormulas]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return allFormulas.filter((item) => {
      if (filter === "Pinned" && !pinnedIds.includes(item.id)) return false;
      if (filter === "Custom" && !item.custom) return false;
      if ((filter === "Physics" || filter === "Math" || filter === "Chemistry") && item.subject !== filter) {
        return false;
      }
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.subject.toLowerCase().includes(q) ||
        item.topic.toLowerCase().includes(q) ||
        item.formula.toLowerCase().includes(q) ||
        item.note.toLowerCase().includes(q)
      );
    });
  }, [allFormulas, filter, pinnedIds, query]);

  const tabs: FilterTab[] = ["All", "Pinned", "Physics", "Math", "Chemistry", "Custom"];

  return (
    <div className="page-content tool-page fv-page">
      <div className="page-heading tool-heading">
        <div>
          <div className="eyebrow"><span className="live-dot" /> EXAM-MORNING REFERENCE · 100% OFFLINE</div>
          <h1>Formula Sheet Vault</h1>
          <p>Search 36 core Physics, Math &amp; Chemistry formulas, pin favorites for revision, or add your own locally.</p>
        </div>
        <button type="button" className="primary-btn" onClick={() => setShowAdd((s) => !s)}>
          {showAdd ? "Close" : "+ Add Formula"}
        </button>
      </div>

      {showAdd && (
        <form className="surface fv-add-form" onSubmit={handleAdd}>
          <div className="fv-add-grid">
            <input
              type="text"
              placeholder="Formula title (e.g. Escape Velocity)"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
            />
            <select value={subject} onChange={(e) => setSubject(e.target.value as FormulaSubject)}>
              <option value="Physics">Physics</option>
              <option value="Math">Math</option>
              <option value="Chemistry">Chemistry</option>
            </select>
            <input
              type="text"
              placeholder="Topic (e.g. Gravitation)"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
            />
          </div>
          <input
            type="text"
            className="fv-formula-input"
            placeholder="Formula (e.g. vₑ = √(2GM / R))"
            value={formula}
            onChange={(e) => setFormula(e.target.value)}
            required
          />
          <input
            type="text"
            placeholder="Short note / variable meanings (optional)"
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
          <div className="fv-add-actions">
            <small>Saved privately on this device · 0 server storage</small>
            <button type="submit" className="primary-btn">Save &amp; Pin</button>
          </div>
        </form>
      )}

      <div className="fv-toolbar">
        <input
          type="search"
          className="fv-search"
          placeholder="Search formulas, topics, or variables (e.g. pendulum, pH, quadratic)..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          aria-label="Search formulas"
        />
        <div className="ilab-filters" role="tablist" aria-label="Filter formulas">
          {tabs.map((tab) => {
            const count =
              tab === "All"
                ? allFormulas.length
                : tab === "Pinned"
                  ? pinnedIds.length
                  : tab === "Custom"
                    ? customFormulas.length
                    : allFormulas.filter((f) => f.subject === tab).length;
            return (
              <button
                key={tab}
                type="button"
                role="tab"
                aria-selected={filter === tab}
                className={filter === tab ? "active" : ""}
                onClick={() => setFilter(tab)}
              >
                {tab} <span>{count}</span>
              </button>
            );
          })}
        </div>
      </div>

      {filtered.length === 0 ? (
        <section className="surface fv-empty">
          <h3>No formulas match this filter</h3>
          <p>{filter === "Pinned" ? "Tap the star on any formula to pin it for quick exam-morning review." : "Try another search keyword or add your own custom formula."}</p>
        </section>
      ) : (
        <div className="fv-grid">
          {filtered.map((item) => {
            const pinned = pinnedIds.includes(item.id);
            return (
              <article key={item.id} className={`surface fv-card${pinned ? " is-pinned" : ""}`}>
                <div className="fv-card-head">
                  <span className="ilab-badge">
                    {item.subject.toUpperCase()} · {item.topic.toUpperCase()}
                    {item.custom ? " · CUSTOM" : ""}
                  </span>
                  <div className="fv-card-actions">
                    <button
                      type="button"
                      className={`fv-icon-btn${pinned ? " active" : ""}`}
                      onClick={() => togglePin(item.id)}
                      aria-label={pinned ? "Unpin formula" : "Pin formula"}
                      title={pinned ? "Unpin" : "Pin for exam morning"}
                    >
                      {pinned ? "★" : "☆"}
                    </button>
                    <button
                      type="button"
                      className="fv-copy-btn"
                      onClick={() => handleCopy(item)}
                    >
                      {copiedId === item.id ? "Copied" : "Copy"}
                    </button>
                    {item.custom && (
                      <button
                        type="button"
                        className="fv-del-btn"
                        onClick={() => handleDelete(item.id)}
                        aria-label="Delete custom formula"
                      >
                        ×
                      </button>
                    )}
                  </div>
                </div>
                <h3>{item.title}</h3>
                <div className="fv-expression">{item.formula}</div>
                {item.note && <p className="fv-note">{item.note}</p>}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
