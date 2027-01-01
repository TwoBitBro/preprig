"use client";

import { useMemo, useState } from "react";
import { evalMathExpr, type CustomLabSpec } from "@/lib/safe-math";

const DEFAULT_COLORS = [
  "var(--craft-accent, #ea580c)",
  "var(--blue, #38bdf8)",
  "#22c55e",
];

function formatNum(value: number): string {
  if (!Number.isFinite(value)) return "—";
  const abs = Math.abs(value);
  if (abs >= 10000 || (abs > 0 && abs < 0.001)) return value.toExponential(2);
  if (abs >= 100) return value.toFixed(1);
  return value.toFixed(2);
}

export default function CustomInteractiveVisual({
  spec,
  onDelete,
}: {
  spec: CustomLabSpec;
  onDelete?: (id: string) => void;
}) {
  const initialValues = useMemo(() => {
    const map: Record<string, number> = {};
    for (const p of spec.params) map[p.key] = p.default;
    return map;
  }, [spec.params]);

  const [values, setValues] = useState<Record<string, number>>(initialValues);

  const resetValues = () => setValues(initialValues);

  // Compute sampled points for line-graph mode
  const W = 560;
  const H = 250;
  const padL = 52;
  const padR = 24;
  const padT = 26;
  const padB = 38;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  const lineData = useMemo(() => {
    const steps = 90;
    const allSeries = spec.series.map((s, idx) => {
      const pts: Array<{ x: number; y: number }> = [];
      for (let i = 0; i <= steps; i += 1) {
        const x = spec.xMin + (i / steps) * (spec.xMax - spec.xMin);
        const y = evalMathExpr(s.formula, { ...values, x });
        if (Number.isFinite(y)) pts.push({ x, y });
      }
      return {
        label: s.label,
        color: s.color || DEFAULT_COLORS[idx % DEFAULT_COLORS.length],
        dashed: s.dashed,
        pts,
      };
    });

    let yMin = Number.POSITIVE_INFINITY;
    let yMax = Number.NEGATIVE_INFINITY;
    for (const s of allSeries) {
      for (const p of s.pts) {
        if (p.y < yMin) yMin = p.y;
        if (p.y > yMax) yMax = p.y;
      }
    }
    if (!Number.isFinite(yMin) || !Number.isFinite(yMax)) {
      yMin = -1;
      yMax = 1;
    } else if (Math.abs(yMax - yMin) < 1e-6) {
      yMin -= 1;
      yMax += 1;
    } else {
      const pad = (yMax - yMin) * 0.12;
      yMin -= pad;
      yMax += pad;
    }

    return { allSeries, yMin, yMax };
  }, [spec, values]);

  const toX = (x: number) => padL + ((x - spec.xMin) / (spec.xMax - spec.xMin)) * plotW;
  const toY = (y: number) => H - padB - ((y - lineData.yMin) / (lineData.yMax - lineData.yMin)) * plotH;

  const barData = useMemo(() => {
    if (spec.mode !== "bar-compare") return null;
    const xVal = spec.xMax;
    const bars = spec.series.map((s, idx) => {
      const val = evalMathExpr(s.formula, { ...values, x: xVal });
      return {
        label: s.label,
        color: s.color || DEFAULT_COLORS[idx % DEFAULT_COLORS.length],
        value: Number.isFinite(val) ? val : 0,
      };
    });
    const maxAbs = Math.max(1, ...bars.map((b) => Math.abs(b.value)));
    return { bars, maxAbs };
  }, [spec, values]);

  const computedReadouts = useMemo(() => {
    const vars = { ...values, x: spec.xMax };
    return spec.readouts.map((r) => ({
      label: r.label,
      unit: r.unit,
      value: evalMathExpr(r.formula, vars),
    }));
  }, [spec, values]);

  const zeroInY = lineData.yMin < 0 && lineData.yMax > 0;
  const zeroInX = spec.xMin < 0 && spec.xMax > 0;

  return (
    <div className="ilab-body">
      <div className="ilab-canvas-wrap">
        {spec.mode === "bar-compare" && barData ? (
          <svg viewBox={`0 0 ${W} ${H}`} className="ilab-svg" role="img" aria-label={spec.title}>
            <line x1={padL} y1={H - padB} x2={W - padR} y2={H - padB} stroke="var(--muted, #94a3b8)" strokeWidth="1.6" />
            {barData.bars.map((b, idx) => {
              const slotW = plotW / Math.max(1, barData.bars.length);
              const barW = Math.min(110, slotW * 0.56);
              const barH = Math.max(4, (Math.abs(b.value) / barData.maxAbs) * (plotH - 22));
              const x = padL + idx * slotW + (slotW - barW) / 2;
              const y = H - padB - barH;
              return (
                <g key={b.label}>
                  <rect x={x} y={y} width={barW} height={barH} rx="10" fill={b.color} opacity="0.88" />
                  <text x={x + barW / 2} y={y - 8} textAnchor="middle" fontSize="12" fill="var(--text, #fff)" fontWeight="700">
                    {formatNum(b.value)}
                  </text>
                  <text x={x + barW / 2} y={H - padB + 18} textAnchor="middle" fontSize="11" fill="var(--muted, #cbd5e1)" fontWeight="600">
                    {b.label}
                  </text>
                </g>
              );
            })}
            <text x={W / 2} y="16" textAnchor="middle" fontSize="11.5" fill="var(--muted, #cbd5e1)" fontWeight="600">
              {spec.yLabel}
            </text>
          </svg>
        ) : (
          <svg viewBox={`0 0 ${W} ${H}`} className="ilab-svg" role="img" aria-label={spec.title}>
            {/* Horizontal grid */}
            {[0, 0.25, 0.5, 0.75, 1].map((f) => {
              const yVal = lineData.yMin + f * (lineData.yMax - lineData.yMin);
              const yPos = toY(yVal);
              return (
                <g key={f}>
                  <line
                    x1={padL}
                    y1={yPos}
                    x2={W - padR}
                    y2={yPos}
                    stroke="var(--line-soft, rgba(255,255,255,0.12))"
                    strokeDasharray="4 4"
                  />
                  <text x={padL - 6} y={yPos + 3.5} textAnchor="end" fontSize="9.5" fill="var(--muted, #94a3b8)">
                    {formatNum(yVal)}
                  </text>
                </g>
              );
            })}
            {/* Axes */}
            <line
              x1={padL}
              y1={zeroInY ? toY(0) : H - padB}
              x2={W - padR}
              y2={zeroInY ? toY(0) : H - padB}
              stroke="var(--muted, #94a3b8)"
              strokeWidth="1.5"
            />
            <line
              x1={zeroInX ? toX(0) : padL}
              y1={padT}
              x2={zeroInX ? toX(0) : padL}
              y2={H - padB}
              stroke="var(--muted, #94a3b8)"
              strokeWidth="1.5"
            />
            {/* Curves */}
            {lineData.allSeries.map((s) => {
              if (s.pts.length < 2) return null;
              const d = s.pts
                .map((p, i) => `${i === 0 ? "M" : "L"} ${toX(p.x).toFixed(1)} ${toY(p.y).toFixed(1)}`)
                .join(" ");
              const last = s.pts[s.pts.length - 1];
              return (
                <g key={s.label}>
                  <path
                    d={d}
                    fill="none"
                    stroke={s.color}
                    strokeWidth="2.8"
                    strokeLinecap="round"
                    strokeDasharray={s.dashed ? "6 5" : undefined}
                  />
                  <circle cx={toX(last.x)} cy={toY(last.y)} r="4.5" fill={s.color} stroke="#fff" strokeWidth="1.5" />
                </g>
              );
            })}
            {/* Axis labels */}
            <text x={W / 2} y={H - 8} textAnchor="middle" fontSize="11" fill="var(--muted, #cbd5e1)" fontWeight="600">
              {spec.xLabel} ({formatNum(spec.xMin)} → {formatNum(spec.xMax)})
            </text>
            <text x={padL + 6} y={16} fontSize="11" fill="var(--muted, #cbd5e1)" fontWeight="600">
              {spec.yLabel}
            </text>
          </svg>
        )}
      </div>

      {/* Legend */}
      <div className="ilab-legend">
        {spec.series.map((s, idx) => (
          <span key={s.label} className="ilab-legend-item">
            <i style={{ background: s.color || DEFAULT_COLORS[idx % DEFAULT_COLORS.length] }} />
            {s.label}
          </span>
        ))}
      </div>

      {computedReadouts.length > 0 && (
        <div className="ilab-readouts">
          {computedReadouts.map((r) => (
            <div key={r.label}>
              <span>{r.label}</span>
              <b>
                {formatNum(r.value)}
                {r.unit ? ` ${r.unit}` : ""}
              </b>
            </div>
          ))}
        </div>
      )}

      <div className={`ilab-controls${spec.params.length === 1 ? " ilab-controls--1" : spec.params.length >= 3 ? " ilab-controls--3" : ""}`}>
        {spec.params.map((p) => (
          <label key={p.key}>
            <span>
              {p.label}{" "}
              <b>
                {values[p.key] ?? p.default}
                {p.unit ? ` ${p.unit}` : ""}
              </b>
            </span>
            <input
              type="range"
              min={p.min}
              max={p.max}
              step={p.step}
              value={values[p.key] ?? p.default}
              onChange={(e) =>
                setValues((prev) => ({
                  ...prev,
                  [p.key]: Number(e.target.value),
                }))
              }
            />
          </label>
        ))}
      </div>

      {spec.insight && (
        <p className="ilab-insight">{spec.insight}</p>
      )}

      <div className="ilab-toolbar">
        <small style={{ opacity: 0.7 }}>
          {spec.prompt ? `Prompt: "${spec.prompt}"` : "AI-generated visual — runs offline after creation"}
        </small>
        <div className="ilab-actions">
          <button type="button" className="subtle-button" onClick={resetValues}>
            Reset sliders
          </button>
          {onDelete && (
            <button type="button" className="subtle-button" onClick={() => onDelete(spec.id)}>
              Delete
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
