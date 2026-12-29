"use client";

import { useMemo, useState } from "react";
import { buildDailyProgress, type DailyProgressHistory } from "@/lib/daily-progress";
import { themes } from "@/lib/themes";

type Props = {
  themeId?: string;
  history: DailyProgressHistory;
  completedCount: number;
  taskCount: number;
  focusTotal: number;
  dueCardsCount: number;
  totalCardsCount: number;
  dailyGoalMinutes?: number;
  isArmyTheme?: boolean;
  onStartFocus: () => void;
  onOpenAnalytics: () => void;
};

type RangeOption = 7 | 14 | 30;
type MetricKey = "all" | "focusMinutes" | "completedTasks" | "flashcardsReviewed";

const IS_DEV = process.env.NODE_ENV !== "production";

function formatMinutes(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return h ? `${h}h ${m}m` : `${m}m`;
}

function clampPct(value: number): number {
  return Math.max(0, Math.min(100, Math.round(value)));
}

function buildSmoothPath(pts: { x: number; y: number }[]): string {
  return pts
    .map((p, i) => {
      if (i === 0) return `M ${p.x.toFixed(1)} ${p.y.toFixed(1)}`;
      const prev = pts[i - 1];
      const cx = ((prev.x + p.x) / 2).toFixed(1);
      return `C ${cx} ${prev.y.toFixed(1)}, ${cx} ${p.y.toFixed(1)}, ${p.x.toFixed(1)} ${p.y.toFixed(1)}`;
    })
    .join(" ");
}

/** Deterministic sample curve for dev-only Preview Mode (never touches localStorage or Supabase). */
function buildSampleSeries<T extends { label: string }>(range: RangeOption, baseSeries: T[]) {
  // Intentionally independent peaks & valleys so all 3 lines breathe and stay easy to read.
  const focusWave = [
    42, 76, 36, 108, 126, 62, 138, 92, 48, 114,
    152, 74, 88, 128, 56, 118, 140, 82, 52, 132,
    146, 86, 68, 124, 158, 78, 98, 134, 90, 94,
  ];
  const taskWave = [
    7, 5, 3, 4, 8, 6, 3, 5, 7, 4,
    3, 6, 8, 5, 7, 4, 3, 6, 8, 5,
    4, 7, 6, 3, 5, 8, 6, 4, 7, 6,
  ];
  const cardWave = [
    26, 18, 48, 30, 20, 56, 42, 24, 62, 34,
    26, 52, 38, 22, 64, 44, 28, 58, 36, 22,
    60, 40, 26, 54, 38, 24, 62, 46, 30, 42,
  ];
  return baseSeries.map((day, i) => {
    const idx = (i + (range === 7 ? 23 : range === 14 ? 16 : 0)) % 30;
    return {
      ...day,
      focusMinutes: focusWave[idx],
      completedTasks: taskWave[idx],
      flashcardsReviewed: cardWave[idx],
    };
  });
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace("#", "").trim();
  const full = clean.length === 3 ? clean.split("").map((c) => c + c).join("") : clean;
  const n = parseInt(full, 16);
  if (!Number.isFinite(n)) return [99, 102, 241];
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function rgbToHex(r: number, g: number, b: number): string {
  const c = (v: number) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0");
  return `#${c(r)}${c(g)}${c(b)}`;
}

function rgbToHsb(r: number, g: number, b: number): [number, number, number] {
  const rn = r / 255, gn = g / 255, bn = b / 255;
  const max = Math.max(rn, gn, bn), min = Math.min(rn, gn, bn), d = max - min;
  let h = 0;
  if (d !== 0) {
    if (max === rn) h = ((gn - bn) / d) % 6;
    else if (max === gn) h = (bn - rn) / d + 2;
    else h = (rn - gn) / d + 4;
    h *= 60;
    if (h < 0) h += 360;
  }
  return [h, max === 0 ? 0 : d / max, max];
}

function hsbToRgb(h: number, s: number, v: number): [number, number, number] {
  const hh = ((h % 360) + 360) % 360;
  const c = v * s;
  const x = c * (1 - Math.abs(((hh / 60) % 2) - 1));
  const m = v - c;
  let r = 0, g = 0, b = 0;
  if (hh < 60) [r, g, b] = [c, x, 0];
  else if (hh < 120) [r, g, b] = [x, c, 0];
  else if (hh < 180) [r, g, b] = [0, c, x];
  else if (hh < 240) [r, g, b] = [0, x, c];
  else if (hh < 300) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];
  return [(r + m) * 255, (g + m) * 255, (b + m) * 255];
}

function relLum(hex: string): number {
  const [r, g, b] = hexToRgb(hex).map((v) => {
    const n = v / 255;
    return n <= 0.03928 ? n / 12.92 : Math.pow((n + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrastRatio(a: string, b: string): number {
  const l1 = relLum(a), l2 = relLum(b);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

type ChartPalette = {
  // Phone rings: cohesive single-family tonal scale (user approved)
  ringFocus: string;
  ringTasks: string;
  ringCards: string;
  // PC 3-line graph: crisp, high-contrast distinct hues so crossing lines stay readable
  lineFocus: string;
  lineTasks: string;
  lineCards: string;
  isLightSurface: boolean;
};

function mixHex(a: string, b: string, weightA: number): string {
  const [ar, ag, ab] = hexToRgb(a);
  const [br, bg, bb] = hexToRgb(b);
  const w = Math.max(0, Math.min(1, weightA));
  const c = (v: number) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0");
  return `#${c(ar * w + br * (1 - w))}${c(ag * w + bg * (1 - w))}${c(ab * w + bb * (1 - w))}`;
}

function getHue(hex: string): number {
  const [r, g, b] = hexToRgb(hex).map((v) => v / 255);
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
  if (d === 0) return 0;
  let h = 0;
  if (max === r) h = ((g - b) / d) % 6;
  else if (max === g) h = (b - r) / d + 2;
  else h = (r - g) / d + 4;
  h *= 60;
  return h < 0 ? h + 360 : h;
}

function resolveChartPalette(themeId?: string): ChartPalette {
  const active = themes.find((t) => t.id === themeId) || themes[0];
  const { accent, surface, text } = active.colors;
  const isLight = active.category === "light" || active.category === "neutral" || relLum(surface) > 0.35;

  // Phone rings: keep the clean tonal single-family scale
  const ringFocus = accent;
  const ringTasks = isLight ? mixHex(accent, text, 0.45) : mixHex(accent, text, 0.38);
  const ringCards = isLight ? mixHex(accent, surface, 0.48) : mixHex(accent, surface, 0.56);

  // PC graph: crisp distinct hues that never collide with the theme's accent hue
  const h = getHue(accent);
  const isCoolBlue = h >= 185 && h <= 245;
  const isGreen = h >= 95 && h < 185;
  const isPinkRed = h >= 315 || h < 20;

  const lineFocus = accent;
  const lineTasks = isLight
    ? (isGreen ? "#0284c7" : "#059669")
    : (isGreen ? "#38bdf8" : "#34d399");
  const lineCards = isLight
    ? (isCoolBlue ? "#e11d48" : isPinkRed ? "#0284c7" : "#2563eb")
    : (isCoolBlue ? "#f472b6" : isPinkRed ? "#38bdf8" : "#a78bfa");

  return { ringFocus, ringTasks, ringCards, lineFocus, lineTasks, lineCards, isLightSurface: isLight };
}

export default function DashboardHeroAnalytics({
  themeId,
  history,
  completedCount,
  taskCount,
  focusTotal,
  dueCardsCount,
  totalCardsCount,
  dailyGoalMinutes = 120,
  isArmyTheme = false,
  onStartFocus,
  onOpenAnalytics,
}: Props) {
  const [range, setRange] = useState<RangeOption>(14);
  const [metric, setMetric] = useState<MetricKey>("all");
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const [previewSample, setPreviewSample] = useState(false);
  const [selectedRing, setSelectedRing] = useState<number | null>(null);

  const activePreview = IS_DEV && previewSample;

  const rawSeries = useMemo(() => {
    const all = buildDailyProgress(range === 7 ? 7 : 30, history);
    return range === 14 ? all.slice(-14) : all;
  }, [history, range]);

  const series = useMemo(
    () => (activePreview ? buildSampleSeries(range, rawSeries) : rawSeries),
    [activePreview, range, rawSeries],
  );

  const focusValues = useMemo(() => series.map((d) => d.focusMinutes), [series]);
  const taskValues = useMemo(() => series.map((d) => d.completedTasks), [series]);
  const cardValues = useMemo(() => series.map((d) => d.flashcardsReviewed), [series]);

  const totalFocusInRange = focusValues.reduce((sum, v) => sum + v, 0);
  const totalTasksInRange = taskValues.reduce((sum, v) => sum + v, 0);
  const totalCardsInRange = cardValues.reduce((sum, v) => sum + v, 0);

  const isAllMode = metric === "all";
  const singleValues = metric === "completedTasks" ? taskValues : metric === "flashcardsReviewed" ? cardValues : focusValues;
  const totalInRange = isAllMode
    ? totalFocusInRange + totalTasksInRange + totalCardsInRange
    : singleValues.reduce((sum, v) => sum + v, 0);
  const avgInRange = singleValues.length > 0 ? singleValues.reduce((s, v) => s + v, 0) / singleValues.length : 0;
  const maxVal = Math.max(1, ...singleValues);
  const peakIndex = singleValues.reduce((best, val, idx) => (val >= singleValues[best] ? idx : best), 0);
  const peakValue = singleValues[peakIndex] || 0;
  const peakDay = series[peakIndex];

  const today = series[series.length - 1];
  const todayFocus = activePreview ? 94 : (today?.focusMinutes || 0);
  const displayFocusTotal = activePreview ? focusTotal + 1680 : focusTotal;
  const displayCompletedCount = activePreview ? 6 : completedCount;
  const displayTaskCount = activePreview ? 7 : taskCount;
  const displayCardsDone = activePreview ? 32 : Math.max(0, totalCardsCount - dueCardsCount);
  const displayCardsTotal = activePreview ? 50 : totalCardsCount;

  const todayTasksPct = displayTaskCount > 0 ? clampPct((displayCompletedCount / displayTaskCount) * 100) : 0;
  const todayFocusPct = clampPct((todayFocus / dailyGoalMinutes) * 100);
  const cardsPct = displayCardsTotal > 0 ? clampPct((displayCardsDone / displayCardsTotal) * 100) : 0;

  const cardsReviewedTotal = useMemo(() => {
    if (activePreview) return 412;
    return Object.values(history.flashcardsReviewed).reduce(
      (sum, v) => sum + (Number.isFinite(v) ? Math.max(0, v) : 0),
      0,
    );
  }, [history.flashcardsReviewed, activePreview]);

  const streakDays = useMemo(() => {
    if (activePreview) return 7;
    const all = buildDailyProgress(90, history);
    let streak = 0;
    for (let i = all.length - 1; i >= 0; i -= 1) {
      const active = all[i].focusMinutes > 0 || all[i].completedTasks > 0 || all[i].flashcardsReviewed > 0;
      if (!active) {
        if (i === all.length - 1) continue;
        break;
      }
      streak += 1;
    }
    return streak;
  }, [history, activePreview]);

  // SVG Peak Area Chart coordinates (desktop) — full-bleed wide canvas with tight margins
  const W = 1040;
  const H = 212;
  const padX = 18;
  const padTop = 18;
  const padBottom = 28;
  const chartW = W - padX * 2;
  const chartH = H - padTop - padBottom;

  const makePoints = (vals: number[], localMax: number, hasData: boolean) =>
    vals.map((val, i) => {
      const x = padX + (vals.length === 1 ? chartW / 2 : (i / (vals.length - 1)) * chartW);
      const y = padTop + chartH - (hasData ? (val / Math.max(1, localMax)) * chartH : 0);
      return { x, y, val, label: series[i]?.label || "" };
    });

  // Normalized series for the 3-line "All" view (each scaled relative to its own max so all 3 read clearly together)
  const focusPts = makePoints(focusValues, Math.max(1, ...focusValues), totalFocusInRange > 0);
  const taskPts = makePoints(taskValues, Math.max(1, ...taskValues), totalTasksInRange > 0);
  const cardPts = makePoints(cardValues, Math.max(1, ...cardValues), totalCardsInRange > 0);

  const singlePts = makePoints(singleValues, maxVal, totalInRange > 0);
  const focusLine = buildSmoothPath(focusPts);
  const taskLine = buildSmoothPath(taskPts);
  const cardLine = buildSmoothPath(cardPts);
  const linePath = buildSmoothPath(singlePts);

  const areaPathFor = (pts: { x: number; y: number }[]) =>
    pts.length
      ? `${buildSmoothPath(pts)} L ${pts[pts.length - 1].x.toFixed(1)} ${(padTop + chartH).toFixed(1)} L ${pts[0].x.toFixed(1)} ${(padTop + chartH).toFixed(1)} Z`
      : "";

  const ghostPath = useMemo(() => {
    const wave = [0.22, 0.38, 0.28, 0.56, 0.44, 0.72, 0.52, 0.68, 0.36, 0.62, 0.48, 0.78, 0.58, 0.42];
    const pts = wave.map((w, i) => ({
      x: padX + (i / (wave.length - 1)) * chartW,
      y: padTop + chartH * (1 - w * 0.78),
    }));
    return buildSmoothPath(pts);
  }, [chartH, chartW]);

  // Separate palettes: Phone rings (tonal approved) vs PC 3-line graph (high-contrast distinct hues)
  const palette = useMemo(() => resolveChartPalette(themeId), [themeId]);
  const { ringFocus, ringTasks, ringCards, lineFocus: colorFocus, lineTasks: colorTasks, lineCards: colorCards, isLightSurface } = palette;

  const seriesMeta = [
    { key: "focusMinutes" as const, label: "Focus", color: colorFocus, pts: focusPts, path: focusLine, total: totalFocusInRange, format: formatMinutes },
    { key: "completedTasks" as const, label: "Tasks", color: colorTasks, pts: taskPts, path: taskLine, total: totalTasksInRange, format: (n: number) => `${n} task${n === 1 ? "" : "s"}` },
    { key: "flashcardsReviewed" as const, label: "Cards", color: colorCards, pts: cardPts, path: cardLine, total: totalCardsInRange, format: (n: number) => `${n} card${n === 1 ? "" : "s"}` },
  ];

  const metricMeta = {
    focusMinutes: { label: "Focus Time", color: colorFocus, format: formatMinutes },
    completedTasks: { label: "Tasks Done", color: colorTasks, format: (n: number) => `${n} task${n === 1 ? "" : "s"}` },
    flashcardsReviewed: { label: "Cards Reviewed", color: colorCards, format: (n: number) => `${n} card${n === 1 ? "" : "s"}` },
  }[metric === "all" ? "focusMinutes" : metric];

  const avgY = !isAllMode && totalInRange > 0 ? padTop + chartH - (avgInRange / maxVal) * chartH : null;
  const peakPoint = singlePts[peakIndex];
  const activePoint = hoverIdx !== null ? (isAllMode ? focusPts[hoverIdx] : singlePts[hoverIdx]) : null;
  const activeDelta = !isAllMode && activePoint && avgInRange > 0
    ? Math.round(((activePoint.val - avgInRange) / avgInRange) * 100)
    : null;

  // Concentric circular tracker geometry (mobile / APK) — keeps the approved tonal single-family scale
  const rings = [
    { label: "Focus Goal", short: "FOCUS", pct: todayFocusPct, value: `${formatMinutes(todayFocus)} / ${formatMinutes(dailyGoalMinutes)}`, r: 82, color: ringFocus },
    { label: "Tasks Done", short: "TASKS", pct: todayTasksPct, value: `${displayCompletedCount} / ${displayTaskCount}`, r: 63, color: ringTasks },
    { label: "Cards Ready", short: "CARDS", pct: cardsPct, value: displayCardsTotal ? `${displayCardsDone} / ${displayCardsTotal}` : "0 / 0", r: 44, color: ringCards },
  ];

  const averagePct = Math.round((todayFocusPct + todayTasksPct + cardsPct) / 3);
  const focusedRing = selectedRing !== null ? rings[selectedRing] : null;
  const centerPct = focusedRing ? focusedRing.pct : averagePct;
  const centerLabel = focusedRing ? focusedRing.short : (activePreview ? "PREVIEW" : "TODAY");
  const centerColor = focusedRing ? focusedRing.color : undefined;

  return (
    <section className={`hero-analytics surface${activePreview ? " is-preview" : ""}`} aria-label="Study analytics overview">
      {/* DESKTOP: Interactive 3-Line & Single-Metric Peak Area Analytics Graph */}
      <div className="hero-analytics__desktop">
        <div className="hero-analytics__top">
          <div>
            <div className="eyebrow">
              <span className="live-dot" />
              {activePreview
                ? "SAMPLE PREVIEW · NOT SAVED"
                : isArmyTheme
                  ? "STUDY ANALYTICS · 7 ALWAYS"
                  : "PEAK STUDY ANALYTICS"}
            </div>
            <div className="hero-analytics__headline">
              <strong key={`${metric}-${range}-${activePreview}`} className="hero-analytics__big odometer-digit">
                {isAllMode ? `${averagePct}%` : metricMeta.format(totalInRange)}
              </strong>
              <span className="hero-analytics__sub">
                {isAllMode
                  ? `daily balance · ${formatMinutes(totalFocusInRange)} focus · ${totalTasksInRange} tasks · ${totalCardsInRange} cards`
                  : `in the last ${range} days${totalInRange > 0 && peakDay ? ` · Peak ${metricMeta.format(peakValue)} on ${peakDay.label}` : ""}`}
              </span>
            </div>
          </div>
          <div className="hero-analytics__controls">
            {IS_DEV && (
              <button
                type="button"
                className={`ha-preview-toggle${previewSample ? " active" : ""}`}
                onClick={() => {
                  setPreviewSample((v) => !v);
                  setHoverIdx(null);
                }}
                aria-pressed={previewSample}
                title="Dev-only sample preview (hidden in live website & release APK)"
              >
                <span className="ha-preview-dot" aria-hidden="true" />
                {previewSample ? "Exit preview" : "Preview"}
              </button>
            )}
            <div className="ha-seg" role="group" aria-label="Analytics metric">
              <button type="button" className={metric === "all" ? "active" : ""} onClick={() => setMetric("all")}>All</button>
              <button type="button" className={metric === "focusMinutes" ? "active" : ""} onClick={() => setMetric("focusMinutes")}>Focus</button>
              <button type="button" className={metric === "completedTasks" ? "active" : ""} onClick={() => setMetric("completedTasks")}>Tasks</button>
              <button type="button" className={metric === "flashcardsReviewed" ? "active" : ""} onClick={() => setMetric("flashcardsReviewed")}>Cards</button>
            </div>
            <div className="ha-seg" role="group" aria-label="Time range">
              {([7, 14, 30] as const).map((r) => (
                <button key={r} type="button" className={range === r ? "active" : ""} onClick={() => setRange(r)}>{r}D</button>
              ))}
            </div>
          </div>
        </div>

        {/* Inline clickable legend when showing all 3 curves */}
        {isAllMode && (
          <div className="ha-legend-strip">
            {seriesMeta.map((s) => (
              <button
                key={s.key}
                type="button"
                className="ha-legend-chip"
                onClick={() => setMetric(s.key)}
                title={`Focus only on ${s.label}`}
              >
                <span className="ha-legend-dot" style={{ background: s.color }} />
                <span>{s.label}</span>
                <b>{s.format(s.total)}</b>
              </button>
            ))}
          </div>
        )}

        <div className="hero-analytics__chart-wrap">
          <svg viewBox={`0 0 ${W} ${H}`} className="hero-analytics__svg" role="img" aria-label={`${isAllMode ? "Focus, tasks and cards" : metricMeta.label} peak graph over ${range} days`}>
            <defs>
              <linearGradient id="haPeakFillFocus" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={colorFocus} stopOpacity={isAllMode ? "0.24" : "0.42"} />
                <stop offset="100%" stopColor={colorFocus} stopOpacity="0.01" />
              </linearGradient>
              <linearGradient id="haPeakFillTasks" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={colorTasks} stopOpacity={isAllMode ? "0.10" : "0.42"} />
                <stop offset="100%" stopColor={colorTasks} stopOpacity="0.01" />
              </linearGradient>
              <linearGradient id="haPeakFillCards" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={colorCards} stopOpacity={isAllMode ? "0.10" : "0.42"} />
                <stop offset="100%" stopColor={colorCards} stopOpacity="0.01" />
              </linearGradient>
              <filter id="haGlow" x="-20%" y="-20%" width="140%" height="140%">
                <feGaussianBlur stdDeviation="2.5" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
            </defs>

            {[0, 0.25, 0.5, 0.75, 1].map((t) => {
              const y = padTop + chartH * (1 - t);
              return (
                <line
                  key={t}
                  x1={padX}
                  x2={W - padX}
                  y1={y}
                  y2={y}
                  stroke="var(--line-soft)"
                  strokeDasharray={t === 0 ? "none" : "4 6"}
                  strokeWidth="1"
                />
              );
            })}

            {avgY !== null && avgY > padTop + 8 && avgY < padTop + chartH - 8 && (
              <g className="ha-avg-line">
                <line x1={padX} x2={W - padX} y1={avgY} y2={avgY} stroke={metricMeta.color} strokeOpacity="0.32" strokeDasharray="6 5" strokeWidth="1.2" />
                <text x={W - padX} y={avgY - 5} textAnchor="end" fill="var(--quiet)" fontSize="10" fontWeight="600">
                  avg {metricMeta.format(Math.round(avgInRange))}
                </text>
              </g>
            )}

            {totalInRange === 0 && (
              <path
                d={ghostPath}
                fill="none"
                stroke={metricMeta.color}
                strokeOpacity="0.16"
                strokeWidth="2"
                strokeDasharray="5 6"
                strokeLinecap="round"
              />
            )}

            {isAllMode ? (
              <>
                {totalCardsInRange > 0 && <path d={areaPathFor(cardPts)} fill="url(#haPeakFillCards)" className="ha-area-fade" />}
                {totalTasksInRange > 0 && <path d={areaPathFor(taskPts)} fill="url(#haPeakFillTasks)" className="ha-area-fade" />}
                {totalFocusInRange > 0 && <path d={areaPathFor(focusPts)} fill="url(#haPeakFillFocus)" className="ha-area-fade" />}

                {seriesMeta.map((s) =>
                  s.total > 0 ? (
                    <path
                      key={`all-l-${s.key}-${range}-${activePreview}`}
                      d={s.path}
                      fill="none"
                      stroke={s.color}
                      strokeWidth={s.key === "focusMinutes" ? "2.6" : "2.0"}
                      strokeLinecap="round"
                      strokeDasharray={s.key === "flashcardsReviewed" ? "6 4" : undefined}
                      strokeOpacity={s.key === "focusMinutes" ? 1 : 0.92}
                      filter={s.key === "focusMinutes" && !isLightSurface ? "url(#haGlow)" : undefined}
                    />
                  ) : null,
                )}
              </>
            ) : (
              <>
                {totalInRange > 0 && (
                  <path
                    key={`a-${metric}-${range}-${activePreview}`}
                    d={areaPathFor(singlePts)}
                    fill={metric === "completedTasks" ? "url(#haPeakFillTasks)" : metric === "flashcardsReviewed" ? "url(#haPeakFillCards)" : "url(#haPeakFillFocus)"}
                    className="ha-area-fade"
                  />
                )}
                {linePath && (
                  <path
                    key={`l-${metric}-${range}-${activePreview}`}
                    d={linePath}
                    fill="none"
                    stroke={metricMeta.color}
                    strokeWidth={totalInRange > 0 ? "3" : "1.8"}
                    strokeLinecap="round"
                    strokeOpacity={totalInRange > 0 ? 1 : 0.45}
                    filter={totalInRange > 0 && !isLightSurface ? "url(#haGlow)" : undefined}
                  />
                )}
              </>
            )}

            {/* Hover crosshair & dots */}
            {totalInRange > 0 && hoverIdx !== null && (
              <g>
                <line
                  x1={(isAllMode ? focusPts[hoverIdx] : singlePts[hoverIdx]).x}
                  x2={(isAllMode ? focusPts[hoverIdx] : singlePts[hoverIdx]).x}
                  y1={padTop}
                  y2={padTop + chartH}
                  stroke="var(--text, #fff)"
                  strokeOpacity="0.28"
                  strokeDasharray="3 3"
                />
                {isAllMode ? (
                  seriesMeta.map((s) =>
                    s.total > 0 && s.pts[hoverIdx] ? (
                      <circle
                        key={`hv-${s.key}`}
                        cx={s.pts[hoverIdx].x}
                        cy={s.pts[hoverIdx].y}
                        r="4.5"
                        fill={s.color}
                        stroke="var(--panel)"
                        strokeWidth="2"
                      />
                    ) : null,
                  )
                ) : (
                  singlePts[hoverIdx] && (
                    <>
                      <circle cx={singlePts[hoverIdx].x} cy={singlePts[hoverIdx].y} r="10" fill={metricMeta.color} fillOpacity="0.22" />
                      <circle cx={singlePts[hoverIdx].x} cy={singlePts[hoverIdx].y} r="5" fill={metricMeta.color} stroke="var(--panel)" strokeWidth="2.2" />
                    </>
                  )
                )}
              </g>
            )}

            {/* Peak callout pill (single-metric mode only) */}
            {!isAllMode && totalInRange > 0 && hoverIdx === null && peakPoint && (
              <g>
                <line x1={peakPoint.x} x2={peakPoint.x} y1={peakPoint.y} y2={padTop + chartH} stroke={metricMeta.color} strokeOpacity="0.35" strokeDasharray="3 4" />
                <circle cx={peakPoint.x} cy={peakPoint.y} r="9" fill={metricMeta.color} fillOpacity="0.22" className="ha-peak-pulse" />
                <circle cx={peakPoint.x} cy={peakPoint.y} r="4.5" fill={metricMeta.color} stroke="var(--panel)" strokeWidth="2" />
                <g transform={`translate(${Math.min(W - 76, Math.max(76, peakPoint.x))}, ${Math.max(16, peakPoint.y - 16)})`}>
                  <rect x="-44" y="-10" width="88" height="19" rx="9.5" fill="var(--panel)" stroke={metricMeta.color} strokeOpacity="0.55" strokeWidth="1" />
                  <text y="3" textAnchor="middle" fill={metricMeta.color} fontSize="10" fontWeight="700">
                    Peak · {metricMeta.format(peakValue)}
                  </text>
                </g>
              </g>
            )}

            {/* Hit areas */}
            {series.map((d, i) => {
              const x = (isAllMode ? focusPts[i] : singlePts[i]).x;
              return (
                <rect
                  key={`hit-${i}`}
                  x={x - chartW / Math.max(1, series.length * 2)}
                  y={padTop}
                  width={chartW / Math.max(1, series.length)}
                  height={chartH}
                  fill="transparent"
                  style={{ cursor: totalInRange > 0 ? "crosshair" : "default" }}
                  onMouseEnter={() => setHoverIdx(i)}
                  onMouseLeave={() => setHoverIdx(null)}
                  onFocus={() => setHoverIdx(i)}
                  onBlur={() => setHoverIdx(null)}
                  aria-label={d.label}
                />
              );
            })}

            {series.map((d, i) => {
              const step = range === 30 ? 5 : range === 14 ? 2 : 1;
              if (i % step !== 0 && i !== series.length - 1 && i !== hoverIdx) return null;
              const x = (isAllMode ? focusPts[i] : singlePts[i]).x;
              return (
                <text
                  key={i}
                  x={x}
                  y={H - 8}
                  textAnchor="middle"
                  fill={i === hoverIdx ? "var(--text, #fff)" : "var(--quiet)"}
                  fontSize="11"
                  fontWeight={i === hoverIdx ? "700" : "400"}
                >
                  {d.label}
                </text>
              );
            })}
          </svg>

          {totalInRange > 0 && hoverIdx !== null && activePoint && (
            <div
              className="ha-tooltip ha-tooltip--rich"
              style={{
                left: `${Math.min(82, Math.max(18, (activePoint.x / W) * 100))}%`,
              }}
              role="status"
            >
              <small>{series[hoverIdx]?.label}{activePreview ? " · sample" : ""}</small>
              {isAllMode ? (
                <div className="ha-tooltip-rows">
                  <div><span className="ha-legend-dot" style={{ background: seriesMeta[0].color }} />Focus <b>{formatMinutes(series[hoverIdx].focusMinutes)}</b></div>
                  <div><span className="ha-legend-dot" style={{ background: seriesMeta[1].color }} />Tasks <b>{series[hoverIdx].completedTasks}</b></div>
                  <div><span className="ha-legend-dot" style={{ background: seriesMeta[2].color }} />Cards <b>{series[hoverIdx].flashcardsReviewed}</b></div>
                </div>
              ) : (
                <>
                  <b>{metricMeta.format(activePoint.val)}</b>
                  {activeDelta !== null && (
                    <span className={`ha-tooltip-delta${activeDelta >= 0 ? " is-up" : ""}`}>
                      {activeDelta >= 0 ? `+${activeDelta}%` : `${activeDelta}%`} vs avg
                    </span>
                  )}
                </>
              )}
            </div>
          )}

          {totalInRange === 0 && (
            <div className="hero-analytics__empty-overlay">
              <span>
                {isAllMode
                  ? `No study activity logged in the last ${range} days yet`
                  : metric === "focusMinutes"
                    ? `No focus sessions logged in the last ${range} days yet`
                    : metric === "completedTasks"
                      ? `No completed tasks logged in the last ${range} days yet`
                      : `No flashcard reviews logged in the last ${range} days yet`}
              </span>
              <div className="ha-empty-actions">
                <button type="button" className="subtle-button" onClick={metric === "completedTasks" || metric === "flashcardsReviewed" ? onOpenAnalytics : onStartFocus}>
                  {metric === "completedTasks" || metric === "flashcardsReviewed" ? "Open full analytics →" : "Start a focus session →"}
                </button>
                {IS_DEV && (
                  <button type="button" className="ha-preview-cta" onClick={() => setPreviewSample(true)}>
                    Preview with sample data
                  </button>
                )}
              </div>
            </div>
          )}
        </div>

        <div className="hero-analytics__footer">
          <div className="ha-kpis">
            <div className="ha-kpi-card"><small>Today focus</small><b key={`tf-${todayFocus}`} className="odometer-digit">{formatMinutes(todayFocus)}</b></div>
            <div className="ha-kpi-card"><small>Total focus</small><b key={`tot-${displayFocusTotal}`} className="odometer-digit">{formatMinutes(displayFocusTotal)}</b></div>
            <div className="ha-kpi-card"><small>Active streak</small><b key={`st-${streakDays}`} className="odometer-digit">{streakDays} day{streakDays === 1 ? "" : "s"}</b></div>
            <div className="ha-kpi-card"><small>Cards reviewed</small><b key={`cr-${cardsReviewedTotal}`} className="odometer-digit">{cardsReviewedTotal}</b></div>
          </div>
          <button type="button" className="text-button" onClick={onOpenAnalytics}>Full analytics →</button>
        </div>
      </div>

      {/* MOBILE / APK: Interactive Zero-Lag Circular Activity Tracker */}
      <div className="hero-analytics__mobile">
        <div className="hero-analytics__mobile-head">
          <div>
            <div className="eyebrow">
              <span className="live-dot" /> {activePreview ? "SAMPLE PREVIEW" : "TODAY'S TRACKER"}
            </div>
            <strong>{averagePct}% Daily Progress</strong>
          </div>
          <div className="rt-head-pills">
            {IS_DEV && (
              <button
                type="button"
                className={`ha-preview-toggle ha-preview-toggle--sm${previewSample ? " active" : ""}`}
                onClick={() => setPreviewSample((v) => !v)}
                aria-pressed={previewSample}
              >
                {previewSample ? "Live" : "Preview"}
              </button>
            )}
            <span className="pill-tag">{streakDays}d streak</span>
          </div>
        </div>

        <div className="round-tracker-wrap">
          <svg viewBox="0 0 200 200" className="round-tracker-svg" role="img" aria-label={`Daily progress ${averagePct} percent`}>
            {rings.map((ring, idx) => {
              const circ = 2 * Math.PI * ring.r;
              const clamped = Math.max(0, Math.min(100, ring.pct));
              const offset = circ * (1 - clamped / 100);
              const isDimmed = selectedRing !== null && selectedRing !== idx;
              const isSelected = selectedRing === idx;
              const angle = (-90 + (clamped / 100) * 360) * (Math.PI / 180);
              const tipX = 100 + ring.r * Math.cos(angle);
              const tipY = 100 + ring.r * Math.sin(angle);
              return (
                <g
                  key={ring.label}
                  style={{ opacity: isDimmed ? 0.28 : 1, transition: "opacity 0.22s ease", cursor: "pointer" }}
                  onClick={() => setSelectedRing((curr) => (curr === idx ? null : idx))}
                >
                  <circle
                    cx="100"
                    cy="100"
                    r={ring.r}
                    fill="none"
                    stroke="var(--line)"
                    strokeWidth={isSelected ? "14" : "12"}
                    strokeOpacity="0.38"
                  />
                  <circle
                    cx="100"
                    cy="100"
                    r={ring.r}
                    fill="none"
                    stroke={ring.color}
                    strokeWidth={isSelected ? "14" : "12"}
                    strokeLinecap="round"
                    strokeDasharray={circ}
                    strokeDashoffset={offset}
                    transform="rotate(-90 100 100)"
                    className="round-tracker-arc"
                  />
                  {clamped > 2 && (
                    <circle
                      cx={tipX}
                      cy={tipY}
                      r={isSelected ? "5.2" : "4"}
                      fill="var(--panel, #141820)"
                      stroke={ring.color}
                      strokeWidth="2.4"
                    />
                  )}
                </g>
              );
            })}
            <text
              x="100"
              y="91"
              textAnchor="middle"
              dominantBaseline="central"
              className="round-tracker-pct"
              style={centerColor ? { fill: centerColor } : undefined}
            >
              {centerPct}%
            </text>
            <text
              x="100"
              y="116"
              dx="0.05em"
              textAnchor="middle"
              dominantBaseline="central"
              className="round-tracker-label"
            >
              {centerLabel}
            </text>
          </svg>
        </div>

        <div className="round-tracker-legend">
          {rings.map((ring, idx) => {
            const isSelected = selectedRing === idx;
            return (
              <button
                type="button"
                key={ring.label}
                className={`round-tracker-row round-tracker-row--interactive${isSelected ? " is-selected" : ""}`}
                onClick={() => setSelectedRing((curr) => (curr === idx ? null : idx))}
                aria-pressed={isSelected}
              >
                <span className="rt-dot" style={{ background: ring.color }} />
                <span className="rt-name">{ring.label}</span>
                <b className="rt-val">{ring.value}</b>
                <span className="rt-pct" style={isSelected ? { color: ring.color, fontWeight: 700 } : undefined}>
                  {ring.pct}%
                </span>
              </button>
            );
          })}
        </div>
        <div className="rt-hint">
          {focusedRing ? `Showing ${focusedRing.label} · tap again to reset` : "Tap any ring or row to inspect"}
        </div>
      </div>
    </section>
  );
}
