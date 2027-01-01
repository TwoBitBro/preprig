"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { readAPIResponse } from "@/lib/api-client";
import { apiUrl } from "@/lib/api-url";
import { getRecord, putRecord, type StoredRecord } from "@/lib/storage/storageService";
import { extractCustomLabSpec, type CustomLabSpec } from "@/lib/safe-math";
import CustomInteractiveVisual from "./CustomInteractiveVisual";

export type LabId =
  | "projectile"
  | "ohms-law"
  | "waves"
  | "pendulum"
  | "optics"
  | "quadratic"
  | "unit-circle"
  | "linear-systems"
  | "compound-interest"
  | "ideal-gas";

export type LabSubject = "Physics" | "Math" | "Chemistry";

export type LabMeta = {
  id: LabId;
  title: string;
  subject: LabSubject;
  tagline: string;
};

export const INTERACTIVE_LABS: LabMeta[] = [
  {
    id: "projectile",
    title: "Projectile Motion",
    subject: "Physics",
    tagline: "Change launch angle, speed & gravity to see live trajectory, height & range.",
  },
  {
    id: "ohms-law",
    title: "Ohm's Law Circuit",
    subject: "Physics",
    tagline: "Slide voltage & resistance to see live current, power & bulb brightness.",
  },
  {
    id: "waves",
    title: "Waves & SHM",
    subject: "Physics",
    tagline: "Tune amplitude, frequency & phase to watch wavelength & period update live.",
  },
  {
    id: "pendulum",
    title: "Simple Pendulum",
    subject: "Physics",
    tagline: "Change string length, gravity & release angle to watch the bob swing and period update.",
  },
  {
    id: "optics",
    title: "Thin Lens Optics",
    subject: "Physics",
    tagline: "Move the object and adjust focal length to explore real, virtual & magnified images.",
  },
  {
    id: "ideal-gas",
    title: "Ideal Gas Law",
    subject: "Chemistry",
    tagline: "Heat, compress or add moles of gas to see bouncing particles and live pressure (PV = nRT).",
  },
  {
    id: "quadratic",
    title: "Quadratic Parabola",
    subject: "Math",
    tagline: "Adjust a, b, c to explore vertex, axis of symmetry & real roots live.",
  },
  {
    id: "unit-circle",
    title: "Unit Circle & Trig",
    subject: "Math",
    tagline: "Rotate angle θ to see sin θ, cos θ, tan θ & the synced sine wave live.",
  },
  {
    id: "linear-systems",
    title: "Linear Systems (2×2)",
    subject: "Math",
    tagline: "Slide slopes and intercepts of two lines to watch the intersection point solve live.",
  },
  {
    id: "compound-interest",
    title: "Compound Interest",
    subject: "Math",
    tagline: "Compare compound vs simple growth across principal, rate, years & compounding.",
  },
];

const CUSTOM_LABS_STORAGE_KEY = "student-os:custom-interactive-labs:v1";

type CustomLabsRecord = StoredRecord & {
  labs: CustomLabSpec[];
};

const AI_PROMPT_EXAMPLES = [
  "Damped harmonic oscillation",
  "Logistic population growth curve",
  "Kinetic energy vs velocity",
  "Supply vs demand equilibrium",
];

export function detectInteractiveLab(text: string): LabId | null {
  const q = text.toLowerCase();
  if (/\b(projectile\s*motion|trajectory|parabolic\s+path|range\s+of\s+(?:a\s+)?projectile|launch\s+angle|max(?:imum)?\s+height.*projectile)\b/.test(q)) {
    return "projectile";
  }
  if (/\b(ohm'?s?\s*law|v\s*=\s*i\s*r|voltage.*resistance|resistance.*current|electric\s+circuit.*current)\b/.test(q)) {
    return "ohms-law";
  }
  if (/\b(simple\s+harmonic|sine\s+wave|wave\s+motion|wavelength.*frequency|amplitude.*frequency|\bshm\b|transverse\s+wave)\b/.test(q)) {
    return "waves";
  }
  if (/\b(simple\s+pendulum|pendulum\s+period|period\s+of\s+(?:a\s+)?pendulum|length\s+of\s+pendulum)\b/.test(q)) {
    return "pendulum";
  }
  if (/\b(thin\s+lens|convex\s+lens|concave\s+lens|focal\s+length|lens\s+formula|ray\s+diagram|magnification.*lens)\b/.test(q)) {
    return "optics";
  }
  if (/\b(ideal\s+gas|pv\s*=\s*nrt|boyle'?s?\s*law|charles'?\s*law|gas\s+pressure.*temperature)\b/.test(q)) {
    return "ideal-gas";
  }
  if (/\b(quadratic\s+(?:equation|function|formula|parabola)|ax\^?2\s*\+\s*bx|discriminant|vertex.*parabola)\b/.test(q)) {
    return "quadratic";
  }
  if (/\b(unit\s+circle|sin\s*theta|cos\s*theta|trigonometr(?:y|ic)\s+circle|sin\s*\u03b8|cos\s*\u03b8)\b/.test(q)) {
    return "unit-circle";
  }
  if (/\b(linear\s+system|system\s+of\s+equations|simultaneous\s+equations|intersecting\s+lines)\b/.test(q)) {
    return "linear-systems";
  }
  if (/\b(compound\s+interest|simple\s+vs\s+compound|exponential\s+growth.*interest)\b/.test(q)) {
    return "compound-interest";
  }
  return null;
}

/* ---------------- 1. PROJECTILE MOTION ---------------- */
function ProjectileLab() {
  const [angle, setAngle] = useState(45);
  const [speed, setSpeed] = useState(28);
  const [gravity, setGravity] = useState(9.8);
  const [playing, setPlaying] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const rafRef = useRef<number | null>(null);
  const lastRef = useRef<number | null>(null);

  const rad = (angle * Math.PI) / 180;
  const vx = speed * Math.cos(rad);
  const vy = speed * Math.sin(rad);
  const timeOfFlight = (2 * vy) / gravity;
  const maxHeight = (vy * vy) / (2 * gravity);
  const range = (speed * speed * Math.sin(2 * rad)) / gravity;

  useEffect(() => {
    setElapsed(0);
    setPlaying(false);
  }, [angle, speed, gravity]);

  useEffect(() => {
    if (!playing) {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      lastRef.current = null;
      return;
    }
    const step = (ts: number) => {
      if (lastRef.current === null) lastRef.current = ts;
      const dt = (ts - lastRef.current) / 1000;
      lastRef.current = ts;
      setElapsed((prev) => {
        const next = prev + dt * 1.4;
        if (next >= timeOfFlight) {
          setPlaying(false);
          return timeOfFlight;
        }
        return next;
      });
      rafRef.current = requestAnimationFrame(step);
    };
    rafRef.current = requestAnimationFrame(step);
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, [playing, timeOfFlight]);

  const W = 560;
  const H = 250;
  const padL = 42;
  const padB = 34;
  const padT = 22;
  const padR = 24;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  const scaleX = Math.max(range, 100) * 1.08;
  const scaleY = Math.max(maxHeight, 35) * 1.2;

  const toX = (x: number) => padL + (x / scaleX) * plotW;
  const toY = (y: number) => H - padB - (y / scaleY) * plotH;

  const pathD = useMemo(() => {
    const pts: string[] = [];
    const steps = 60;
    for (let i = 0; i <= steps; i += 1) {
      const t = (i / steps) * timeOfFlight;
      const x = vx * t;
      const y = vy * t - 0.5 * gravity * t * t;
      pts.push(`${i === 0 ? "M" : "L"} ${toX(x).toFixed(1)} ${toY(Math.max(0, y)).toFixed(1)}`);
    }
    return pts.join(" ");
  }, [vx, vy, gravity, timeOfFlight, scaleX, scaleY]);

  const ballX = vx * elapsed;
  const ballY = Math.max(0, vy * elapsed - 0.5 * gravity * elapsed * elapsed);
  const apexX = range / 2;
  const apexY = maxHeight;

  return (
    <div className="ilab-body">
      <div className="ilab-canvas-wrap">
        <svg viewBox={`0 0 ${W} ${H}`} className="ilab-svg" role="img" aria-label="Projectile motion trajectory">
          {[0.25, 0.5, 0.75, 1].map((f) => (
            <line
              key={f}
              x1={padL}
              y1={toY(scaleY * f)}
              x2={W - padR}
              y2={toY(scaleY * f)}
              stroke="var(--line-soft, rgba(255,255,255,0.12))"
              strokeDasharray="4 4"
            />
          ))}
          <line x1={padL} y1={toY(0)} x2={W - padR} y2={toY(0)} stroke="var(--muted, #94a3b8)" strokeWidth="1.8" />
          <line x1={padL} y1={padT} x2={padL} y2={toY(0)} stroke="var(--muted, #94a3b8)" strokeWidth="1.4" />
          <line
            x1={toX(0)}
            y1={toY(0)}
            x2={toX(vx * 0.6)}
            y2={toY(vy * 0.6)}
            stroke="var(--blue, #38bdf8)"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
          <path d={pathD} fill="none" stroke="var(--craft-accent, #ea580c)" strokeWidth="3" strokeLinecap="round" />
          <line
            x1={toX(apexX)}
            y1={toY(0)}
            x2={toX(apexX)}
            y2={toY(apexY)}
            stroke="var(--craft-accent, #ea580c)"
            strokeOpacity="0.45"
            strokeDasharray="3 4"
          />
          <circle cx={toX(apexX)} cy={toY(apexY)} r="4.5" fill="var(--panel, #111)" stroke="var(--craft-accent, #ea580c)" strokeWidth="2.2" />
          <text x={toX(apexX)} y={toY(apexY) - 10} textAnchor="middle" fontSize="11" fill="var(--text, #fff)" fontWeight="600">
            H = {maxHeight.toFixed(1)} m
          </text>
          <circle cx={toX(range)} cy={toY(0)} r="4.5" fill="var(--craft-accent, #ea580c)" />
          <text x={toX(range)} y={toY(0) + 18} textAnchor="middle" fontSize="11" fill="var(--muted, #cbd5e1)" fontWeight="600">
            R = {range.toFixed(1)} m
          </text>
          <circle cx={toX(ballX)} cy={toY(ballY)} r="7" fill="var(--craft-accent, #ea580c)" stroke="#ffffff" strokeWidth="2" />
          <text x={padL + 10} y={toY(0) - 8} fontSize="10.5" fill="var(--blue, #38bdf8)" fontWeight="600">
            θ = {angle}°
          </text>
        </svg>
      </div>

      <div className="ilab-readouts">
        <div><span>Max Height</span><b>{maxHeight.toFixed(2)} m</b></div>
        <div><span>Flight Time</span><b>{timeOfFlight.toFixed(2)} s</b></div>
        <div><span>Range</span><b>{range.toFixed(2)} m</b></div>
        <div><span>vₓ / vᵧ</span><b>{vx.toFixed(1)} / {vy.toFixed(1)}</b></div>
      </div>

      <div className="ilab-controls">
        <label>
          <span>Launch angle <b>{angle}°</b></span>
          <input type="range" min={5} max={85} value={angle} onChange={(e) => setAngle(Number(e.target.value))} />
        </label>
        <label>
          <span>Initial speed <b>{speed} m/s</b></span>
          <input type="range" min={5} max={50} value={speed} onChange={(e) => setSpeed(Number(e.target.value))} />
        </label>
      </div>

      <div className="ilab-toolbar">
        <div className="ilab-pills" role="group" aria-label="Gravity preset">
          {[
            { label: "Earth 9.8", g: 9.8 },
            { label: "Mars 3.7", g: 3.7 },
            { label: "Moon 1.6", g: 1.6 },
          ].map((opt) => (
            <button
              key={opt.label}
              type="button"
              className={gravity === opt.g ? "active" : ""}
              onClick={() => setGravity(opt.g)}
            >
              {opt.label}
            </button>
          ))}
        </div>
        <div className="ilab-actions">
          <button
            type="button"
            className="primary-btn"
            onClick={() => {
              if (elapsed >= timeOfFlight) setElapsed(0);
              setPlaying((p) => !p);
            }}
          >
            {playing ? "Pause" : elapsed >= timeOfFlight ? "Replay" : "Launch"}
          </button>
          <button
            type="button"
            className="subtle-button"
            onClick={() => {
              setPlaying(false);
              setElapsed(0);
            }}
          >
            Reset
          </button>
        </div>
      </div>
    </div>
  );
}

/* ---------------- 2. OHM'S LAW CIRCUIT ---------------- */
function OhmsLawLab() {
  const [voltage, setVoltage] = useState(12);
  const [resistance, setResistance] = useState(6);

  const current = voltage / resistance;
  const power = voltage * current;
  const glow = Math.min(1, current / 4);
  const speedSec = Math.max(0.45, Math.min(4, 2.2 / Math.max(0.25, current)));

  return (
    <div className="ilab-body">
      <div className="ilab-canvas-wrap">
        <svg viewBox="0 0 560 220" className="ilab-svg" role="img" aria-label="Ohm's law circuit">
          <rect x="90" y="42" width="380" height="136" rx="16" fill="none" stroke="var(--muted, #94a3b8)" strokeWidth="3.2" />
          <rect x="90" y="42" width="380" height="136" rx="16" fill="none" stroke="var(--craft-accent, #ea580c)" strokeWidth="3.2" strokeDasharray="10 18">
            <animate attributeName="stroke-dashoffset" from="0" to="-28" dur={`${speedSec.toFixed(2)}s`} repeatCount="indefinite" />
          </rect>
          <rect x="64" y="84" width="52" height="52" rx="10" fill="var(--panel, #171c28)" stroke="var(--craft-accent, #ea580c)" strokeWidth="2" />
          <text x="90" y="106" textAnchor="middle" fontSize="11" fill="var(--muted, #cbd5e1)" fontWeight="600">V</text>
          <text x="90" y="123" textAnchor="middle" fontSize="13" fill="var(--text, #fff)" fontWeight="700">{voltage}V</text>
          <rect x="230" y="156" width="100" height="44" rx="10" fill="var(--panel, #171c28)" stroke="var(--blue, #38bdf8)" strokeWidth="2" />
          <text x="280" y="174" textAnchor="middle" fontSize="10.5" fill="var(--muted, #cbd5e1)" fontWeight="600">RESISTOR</text>
          <text x="280" y="191" textAnchor="middle" fontSize="13" fill="var(--text, #fff)" fontWeight="700">{resistance} Ω</text>
          <circle cx="470" cy="110" r={18 + glow * 26} fill="#facc15" opacity={0.08 + glow * 0.34} />
          <circle cx="470" cy="110" r="24" fill="var(--panel, #171c28)" stroke="#facc15" strokeWidth={1.8 + glow * 1.6} />
          <circle cx="470" cy="110" r="10" fill="#facc15" opacity={0.2 + glow * 0.8} />
          <text x="470" y="152" textAnchor="middle" fontSize="11" fill="var(--text, #fff)" fontWeight="600">
            {current.toFixed(2)} A
          </text>
          <text x="280" y="30" textAnchor="middle" fontSize="12.5" fill="var(--text, #fff)" fontWeight="700">
            I = V / R = {voltage} / {resistance} = {current.toFixed(2)} A
          </text>
        </svg>
      </div>

      <div className="ilab-readouts">
        <div><span>Voltage (V)</span><b>{voltage} V</b></div>
        <div><span>Resistance (R)</span><b>{resistance} Ω</b></div>
        <div><span>Current (I)</span><b>{current.toFixed(2)} A</b></div>
        <div><span>Power (P)</span><b>{power.toFixed(1)} W</b></div>
      </div>

      <div className="ilab-controls">
        <label>
          <span>Voltage (V) <b>{voltage} V</b></span>
          <input type="range" min={1} max={24} value={voltage} onChange={(e) => setVoltage(Number(e.target.value))} />
        </label>
        <label>
          <span>Resistance (R) <b>{resistance} Ω</b></span>
          <input type="range" min={1} max={24} value={resistance} onChange={(e) => setResistance(Number(e.target.value))} />
        </label>
      </div>
    </div>
  );
}

/* ---------------- 3. WAVES & SHM ---------------- */
function WavesLab() {
  const [amplitude, setAmplitude] = useState(48);
  const [frequency, setFrequency] = useState(2);
  const [phase, setPhase] = useState(0);

  const W = 560;
  const H = 220;
  const midY = H / 2;
  const padX = 28;
  const plotW = W - padX * 2;

  const pathD = useMemo(() => {
    const pts: string[] = [];
    const steps = 120;
    const phaseRad = (phase * Math.PI) / 180;
    for (let i = 0; i <= steps; i += 1) {
      const u = i / steps;
      const x = padX + u * plotW;
      const y = midY - Math.sin(u * Math.PI * 2 * frequency + phaseRad) * amplitude;
      pts.push(`${i === 0 ? "M" : "L"} ${x.toFixed(1)} ${y.toFixed(1)}`);
    }
    return pts.join(" ");
  }, [amplitude, frequency, phase]);

  const period = 1 / frequency;
  const omega = 2 * Math.PI * frequency;

  return (
    <div className="ilab-body">
      <div className="ilab-canvas-wrap">
        <svg viewBox={`0 0 ${W} ${H}`} className="ilab-svg" role="img" aria-label="Sine wave">
          <line x1={padX} y1={midY} x2={W - padX} y2={midY} stroke="var(--muted, #94a3b8)" strokeWidth="1.4" strokeDasharray="4 4" />
          <line x1={padX} y1={24} x2={padX} y2={H - 24} stroke="var(--muted, #94a3b8)" strokeWidth="1.2" />
          <line x1={padX} y1={midY - amplitude} x2={W - padX} y2={midY - amplitude} stroke="var(--blue, #38bdf8)" strokeOpacity="0.35" strokeDasharray="3 4" />
          <line x1={padX} y1={midY + amplitude} x2={W - padX} y2={midY + amplitude} stroke="var(--blue, #38bdf8)" strokeOpacity="0.35" strokeDasharray="3 4" />
          <path d={pathD} fill="none" stroke="var(--craft-accent, #ea580c)" strokeWidth="3" strokeLinecap="round" />
          <text x={padX + 8} y={midY - amplitude - 6} fontSize="10.5" fill="var(--blue, #38bdf8)" fontWeight="600">
            +A ({amplitude} px)
          </text>
          <text x={padX + 8} y={midY + amplitude + 14} fontSize="10.5" fill="var(--blue, #38bdf8)" fontWeight="600">
            −A
          </text>
        </svg>
      </div>

      <div className="ilab-readouts">
        <div><span>Amplitude</span><b>{amplitude}</b></div>
        <div><span>Frequency (f)</span><b>{frequency.toFixed(1)} Hz</b></div>
        <div><span>Period (T = 1/f)</span><b>{period.toFixed(2)} s</b></div>
        <div><span>ω = 2πf</span><b>{omega.toFixed(1)} rad/s</b></div>
      </div>

      <div className="ilab-controls ilab-controls--3">
        <label>
          <span>Amplitude <b>{amplitude}</b></span>
          <input type="range" min={12} max={78} value={amplitude} onChange={(e) => setAmplitude(Number(e.target.value))} />
        </label>
        <label>
          <span>Frequency <b>{frequency.toFixed(1)} Hz</b></span>
          <input type="range" min={0.5} max={5} step={0.5} value={frequency} onChange={(e) => setFrequency(Number(e.target.value))} />
        </label>
        <label>
          <span>Phase φ <b>{phase}°</b></span>
          <input type="range" min={0} max={360} step={15} value={phase} onChange={(e) => setPhase(Number(e.target.value))} />
        </label>
      </div>
    </div>
  );
}

/* ---------------- 4. SIMPLE PENDULUM (NEW) ---------------- */
function PendulumLab() {
  const [length, setLength] = useState(1.6);
  const [gravity, setGravity] = useState(9.8);
  const [maxAngleDeg, setMaxAngleDeg] = useState(30);
  const [playing, setPlaying] = useState(true);
  const [t, setT] = useState(0);

  const period = 2 * Math.PI * Math.sqrt(length / gravity);
  const omega = (2 * Math.PI) / period;
  const maxRad = (maxAngleDeg * Math.PI) / 180;

  useEffect(() => {
    if (!playing) return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      setT((prev) => prev + dt);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing]);

  const theta = maxRad * Math.cos(omega * t);
  const pivotX = 280;
  const pivotY = 28;
  const rodPx = 58 + length * 52;
  const bobX = pivotX + Math.sin(theta) * rodPx;
  const bobY = pivotY + Math.cos(theta) * rodPx;
  const maxSpeed = Math.sqrt(2 * gravity * length * (1 - Math.cos(maxRad)));
  const currentPE = 1 - Math.cos(theta);
  const totalE = Math.max(1e-6, 1 - Math.cos(maxRad));
  const pePct = Math.round((currentPE / totalE) * 100);
  const kePct = Math.max(0, 100 - pePct);

  return (
    <div className="ilab-body">
      <div className="ilab-canvas-wrap">
        <svg viewBox="0 0 560 250" className="ilab-svg" role="img" aria-label="Simple pendulum">
          <line x1="170" y1={pivotY} x2="390" y2={pivotY} stroke="var(--muted, #94a3b8)" strokeWidth="4" strokeLinecap="round" />
          <line x1={pivotX} y1={pivotY} x2={pivotX} y2={pivotY + rodPx + 24} stroke="var(--line-soft, rgba(255,255,255,0.16))" strokeDasharray="4 4" />
          {/* Arc envelope */}
          <path
            d={`M ${(pivotX - Math.sin(maxRad) * rodPx).toFixed(1)} ${(pivotY + Math.cos(maxRad) * rodPx).toFixed(1)} A ${rodPx} ${rodPx} 0 0 0 ${(pivotX + Math.sin(maxRad) * rodPx).toFixed(1)} ${(pivotY + Math.cos(maxRad) * rodPx).toFixed(1)}`}
            fill="none"
            stroke="var(--blue, #38bdf8)"
            strokeOpacity="0.35"
            strokeWidth="1.8"
            strokeDasharray="4 5"
          />
          <line x1={pivotX} y1={pivotY} x2={bobX} y2={bobY} stroke="var(--text, #fff)" strokeWidth="2.4" />
          <circle cx={pivotX} cy={pivotY} r="5" fill="var(--blue, #38bdf8)" />
          <circle cx={bobX} cy={bobY} r="16" fill="var(--craft-accent, #ea580c)" stroke="#fff" strokeWidth="2" />
          {/* Energy mini bars */}
          <rect x="28" y="64" width="16" height="120" rx="6" fill="var(--line-soft, rgba(255,255,255,0.1))" />
          <rect x="28" y={64 + 120 * (1 - pePct / 100)} width="16" height={120 * (pePct / 100)} rx="6" fill="var(--blue, #38bdf8)" />
          <text x="36" y="198" textAnchor="middle" fontSize="10" fill="var(--muted, #cbd5e1)" fontWeight="600">PE {pePct}%</text>
          <rect x="516" y="64" width="16" height="120" rx="6" fill="var(--line-soft, rgba(255,255,255,0.1))" />
          <rect x="516" y={64 + 120 * (1 - kePct / 100)} width="16" height={120 * (kePct / 100)} rx="6" fill="var(--craft-accent, #ea580c)" />
          <text x="524" y="198" textAnchor="middle" fontSize="10" fill="var(--muted, #cbd5e1)" fontWeight="600">KE {kePct}%</text>
        </svg>
      </div>

      <div className="ilab-readouts">
        <div><span>Period (T)</span><b>{period.toFixed(2)} s</b></div>
        <div><span>Frequency (f)</span><b>{(1 / period).toFixed(2)} Hz</b></div>
        <div><span>Max Speed</span><b>{maxSpeed.toFixed(2)} m/s</b></div>
        <div><span>Angle θ</span><b>{((theta * 180) / Math.PI).toFixed(1)}°</b></div>
      </div>

      <div className="ilab-controls ilab-controls--3">
        <label>
          <span>Length (L) <b>{length.toFixed(1)} m</b></span>
          <input type="range" min={0.4} max={2.8} step={0.1} value={length} onChange={(e) => setLength(Number(e.target.value))} />
        </label>
        <label>
          <span>Release angle <b>{maxAngleDeg}°</b></span>
          <input type="range" min={5} max={60} step={1} value={maxAngleDeg} onChange={(e) => setMaxAngleDeg(Number(e.target.value))} />
        </label>
        <label>
          <span>Gravity (g) <b>{gravity.toFixed(1)} m/s²</b></span>
          <input type="range" min={1.6} max={20} step={0.2} value={gravity} onChange={(e) => setGravity(Number(e.target.value))} />
        </label>
      </div>

      <div className="ilab-toolbar">
        <div className="ilab-pills">
          {[{ label: "Earth 9.8", g: 9.8 }, { label: "Moon 1.6", g: 1.6 }, { label: "Jupiter 20", g: 20 }].map((opt) => (
            <button key={opt.label} type="button" className={Math.abs(gravity - opt.g) < 0.1 ? "active" : ""} onClick={() => setGravity(opt.g)}>
              {opt.label}
            </button>
          ))}
        </div>
        <div className="ilab-actions">
          <button type="button" className="primary-btn" onClick={() => setPlaying((p) => !p)}>
            {playing ? "Pause" : "Swing"}
          </button>
          <button type="button" className="subtle-button" onClick={() => setT(0)}>Reset</button>
        </div>
      </div>
    </div>
  );
}

/* ---------------- 5. THIN LENS OPTICS (NEW) ---------------- */
function OpticsLab() {
  const [lensType, setLensType] = useState<"convex" | "concave">("convex");
  const [focalMag, setFocalMag] = useState(8);
  const [objDist, setObjDist] = useState(16);

  const f = lensType === "convex" ? focalMag : -focalMag;
  const u = -objDist;
  const denom = 1 / f + 1 / u;
  const atFocus = Math.abs(denom) < 0.004;
  const v = atFocus ? Number.POSITIVE_INFINITY : 1 / denom;
  const mag = atFocus ? Number.POSITIVE_INFINITY : v / u;
  const isReal = !atFocus && v > 0;

  const W = 560;
  const H = 230;
  const cx = W / 2;
  const cy = H / 2 + 8;
  const scale = 8.5; // px per cm
  const ox = Math.max(24, Math.min(cx - 18, cx - objDist * scale));
  const oh = 44;
  const ixRaw = atFocus ? cx + 240 : cx + v * scale;
  const ix = Math.max(20, Math.min(W - 20, ixRaw));
  const ihRaw = atFocus ? 0 : Math.max(-86, Math.min(86, mag * oh));

  return (
    <div className="ilab-body">
      <div className="ilab-canvas-wrap">
        <svg viewBox={`0 0 ${W} ${H}`} className="ilab-svg" role="img" aria-label="Thin lens ray diagram">
          {/* Principal axis */}
          <line x1="16" y1={cy} x2={W - 16} y2={cy} stroke="var(--muted, #94a3b8)" strokeWidth="1.4" />
          {/* Lens */}
          {lensType === "convex" ? (
            <ellipse cx={cx} cy={cy} rx="9" ry="78" fill="var(--blue, #38bdf8)" fillOpacity="0.18" stroke="var(--blue, #38bdf8)" strokeWidth="2.2" />
          ) : (
            <path d={`M ${cx - 8} ${cy - 78} Q ${cx - 1} ${cy} ${cx - 8} ${cy + 78} L ${cx + 8} ${cy + 78} Q ${cx + 1} ${cy} ${cx + 8} ${cy - 78} Z`} fill="var(--blue, #38bdf8)" fillOpacity="0.18" stroke="var(--blue, #38bdf8)" strokeWidth="2.2" />
          )}
          {/* Focal points */}
          {[-focalMag, focalMag].map((fp) => (
            <g key={fp}>
              <circle cx={cx + fp * scale} cy={cy} r="3.5" fill="var(--craft-accent, #ea580c)" />
              <text x={cx + fp * scale} y={cy + 16} textAnchor="middle" fontSize="10" fill="var(--muted, #cbd5e1)" fontWeight="600">
                {fp < 0 ? "F" : "F′"}
              </text>
            </g>
          ))}
          {/* Object arrow */}
          <line x1={ox} y1={cy} x2={ox} y2={cy - oh} stroke="#22c55e" strokeWidth="3.2" strokeLinecap="round" />
          <polygon points={`${ox},${cy - oh - 7} ${ox - 5},${cy - oh + 3} ${ox + 5},${cy - oh + 3}`} fill="#22c55e" />
          <text x={ox} y={cy + 16} textAnchor="middle" fontSize="10" fill="#22c55e" fontWeight="700">Object</text>
          {/* Principal rays */}
          <line x1={ox} y1={cy - oh} x2={cx} y2={cy - oh} stroke="var(--craft-accent, #ea580c)" strokeWidth="1.7" />
          {!atFocus && (
            <>
              <line x1={cx} y1={cy - oh} x2={ix} y2={cy - ihRaw} stroke="var(--craft-accent, #ea580c)" strokeWidth="1.7" strokeDasharray={isReal ? undefined : "4 4"} />
              <line x1={ox} y1={cy - oh} x2={ix} y2={cy - ihRaw} stroke="var(--blue, #38bdf8)" strokeWidth="1.5" strokeDasharray="4 3" opacity="0.8" />
              {/* Image arrow */}
              <line x1={ix} y1={cy} x2={ix} y2={cy - ihRaw} stroke={isReal ? "var(--craft-accent, #ea580c)" : "#a855f7"} strokeWidth="3" strokeDasharray={isReal ? undefined : "4 3"} />
              <text x={ix} y={cy - ihRaw + (ihRaw >= 0 ? -10 : 16)} textAnchor="middle" fontSize="10" fill={isReal ? "var(--craft-accent, #ea580c)" : "#a855f7"} fontWeight="700">
                {isReal ? "Real" : "Virtual"}
              </text>
            </>
          )}
          <text x={W / 2} y="18" textAnchor="middle" fontSize="11.5" fill="var(--text, #fff)" fontWeight="600">
            1/f = 1/v − 1/u · {lensType === "convex" ? "Converging (Convex)" : "Diverging (Concave)"}
          </text>
        </svg>
      </div>

      <div className="ilab-readouts">
        <div><span>Focal Length (f)</span><b>{f > 0 ? `+${f}` : f} cm</b></div>
        <div><span>Image Distance (v)</span><b>{atFocus ? "∞ (Parallel)" : `${v.toFixed(1)} cm`}</b></div>
        <div><span>Magnification (m)</span><b>{atFocus ? "∞" : `${mag.toFixed(2)}×`}</b></div>
        <div><span>Image Type</span><b>{atFocus ? "At infinity" : `${isReal ? "Real" : "Virtual"} · ${mag < 0 ? "Inverted" : "Upright"}`}</b></div>
      </div>

      <div className="ilab-controls">
        <label>
          <span>Object distance |u| <b>{objDist} cm</b></span>
          <input type="range" min={3} max={28} value={objDist} onChange={(e) => setObjDist(Number(e.target.value))} />
        </label>
        <label>
          <span>Focal length |f| <b>{focalMag} cm</b></span>
          <input type="range" min={4} max={14} value={focalMag} onChange={(e) => setFocalMag(Number(e.target.value))} />
        </label>
      </div>

      <div className="ilab-toolbar">
        <div className="ilab-pills">
          <button type="button" className={lensType === "convex" ? "active" : ""} onClick={() => setLensType("convex")}>Convex (+f)</button>
          <button type="button" className={lensType === "concave" ? "active" : ""} onClick={() => setLensType("concave")}>Concave (−f)</button>
        </div>
      </div>
    </div>
  );
}

/* ---------------- 6. IDEAL GAS LAW (CHEMISTRY - NEW) ---------------- */
function IdealGasLab() {
  const [tempK, setTempK] = useState(300);
  const [volumeL, setVolumeL] = useState(12);
  const [moles, setMoles] = useState(1.2);
  const [tick, setTick] = useState(0);

  const R = 0.0821;
  const pressureAtm = (moles * R * tempK) / volumeL;

  const particles = useMemo(() => {
    const count = Math.max(6, Math.min(28, Math.round(moles * 10)));
    return Array.from({ length: count }, (_, i) => ({
      id: i,
      seedX: ((i * 73) % 100) / 100,
      seedY: ((i * 41) % 100) / 100,
      vx: ((i % 2 === 0 ? 1 : -1) * (0.6 + ((i * 19) % 10) / 10)),
      vy: ((i % 3 === 0 ? 1 : -1) * (0.5 + ((i * 29) % 10) / 10)),
    }));
  }, [moles]);

  useEffect(() => {
    const id = window.setInterval(() => setTick((t) => t + 1), 40);
    return () => window.clearInterval(id);
  }, []);

  const boxLeft = 60;
  const boxTop = 44;
  const boxH = 148;
  const boxW = Math.max(110, Math.min(440, 80 + volumeL * 15));
  const speedScale = 0.6 + (tempK / 300) * 1.4;
  const heatColor = tempK > 450 ? "#ef4444" : tempK > 340 ? "#f97316" : "var(--blue, #38bdf8)";

  return (
    <div className="ilab-body">
      <div className="ilab-canvas-wrap">
        <svg viewBox="0 0 560 220" className="ilab-svg" role="img" aria-label="Ideal gas chamber">
          {/* Chamber */}
          <rect x={boxLeft} y={boxTop} width={boxW} height={boxH} rx="12" fill={heatColor} fillOpacity="0.08" stroke={heatColor} strokeWidth="2.5" />
          {/* Movable piston */}
          <rect x={boxLeft + boxW - 4} y={boxTop + 4} width="12" height={boxH - 8} rx="4" fill="var(--muted, #94a3b8)" />
          <line x1={boxLeft + boxW + 8} y1={boxTop + boxH / 2} x2={boxLeft + boxW + 46} y2={boxTop + boxH / 2} stroke="var(--muted, #94a3b8)" strokeWidth="6" strokeLinecap="round" />
          {/* Bouncing particles */}
          {particles.map((p) => {
            const innerW = boxW - 22;
            const innerH = boxH - 22;
            const rawX = Math.abs(((p.seedX * innerW + tick * p.vx * speedScale * 2.2) % (innerW * 2) + innerW * 2) % (innerW * 2));
            const rawY = Math.abs(((p.seedY * innerH + tick * p.vy * speedScale * 2.2) % (innerH * 2) + innerH * 2) % (innerH * 2));
            const px = boxLeft + 11 + (rawX > innerW ? innerW * 2 - rawX : rawX);
            const py = boxTop + 11 + (rawY > innerH ? innerH * 2 - rawY : rawY);
            return <circle key={p.id} cx={px} cy={py} r="4.5" fill={heatColor} opacity="0.9" />;
          })}
          <text x="280" y="24" textAnchor="middle" fontSize="12.5" fill="var(--text, #fff)" fontWeight="700">
            PV = nRT → P = {pressureAtm.toFixed(2)} atm
          </text>
          <text x={boxLeft + boxW / 2} y={boxTop + boxH + 18} textAnchor="middle" fontSize="11" fill="var(--muted, #cbd5e1)" fontWeight="600">
            Volume = {volumeL} L · {particles.length} gas particles shown
          </text>
        </svg>
      </div>

      <div className="ilab-readouts">
        <div><span>Pressure (P)</span><b>{pressureAtm.toFixed(2)} atm</b></div>
        <div><span>Volume (V)</span><b>{volumeL} L</b></div>
        <div><span>Temperature (T)</span><b>{tempK} K ({tempK - 273}°C)</b></div>
        <div><span>Moles (n)</span><b>{moles.toFixed(1)} mol</b></div>
      </div>

      <div className="ilab-controls ilab-controls--3">
        <label>
          <span>Temp (T) <b>{tempK} K</b></span>
          <input type="range" min={150} max={600} step={10} value={tempK} onChange={(e) => setTempK(Number(e.target.value))} />
        </label>
        <label>
          <span>Volume (V) <b>{volumeL} L</b></span>
          <input type="range" min={4} max={24} step={1} value={volumeL} onChange={(e) => setVolumeL(Number(e.target.value))} />
        </label>
        <label>
          <span>Moles (n) <b>{moles.toFixed(1)} mol</b></span>
          <input type="range" min={0.4} max={2.8} step={0.2} value={moles} onChange={(e) => setMoles(Number(e.target.value))} />
        </label>
      </div>
    </div>
  );
}

/* ---------------- 7. QUADRATIC PARABOLA ---------------- */
function QuadraticLab() {
  const [a, setA] = useState(1);
  const [b, setB] = useState(-2);
  const [c, setC] = useState(-3);

  const safeA = a === 0 ? 0.25 : a;
  const disc = b * b - 4 * safeA * c;
  const hVertex = -b / (2 * safeA);
  const kVertex = safeA * hVertex * hVertex + b * hVertex + c;
  const roots =
    disc >= 0
      ? [(-b - Math.sqrt(disc)) / (2 * safeA), (-b + Math.sqrt(disc)) / (2 * safeA)]
      : null;

  const W = 560;
  const H = 240;
  const xMin = -8;
  const xMax = 8;
  const yMin = -10;
  const yMax = 10;
  const toX = (x: number) => ((x - xMin) / (xMax - xMin)) * W;
  const toY = (y: number) => H - ((y - yMin) / (yMax - yMin)) * H;

  const pathD = useMemo(() => {
    const pts: string[] = [];
    const steps = 120;
    for (let i = 0; i <= steps; i += 1) {
      const x = xMin + (i / steps) * (xMax - xMin);
      const y = safeA * x * x + b * x + c;
      const clampedY = Math.max(yMin - 4, Math.min(yMax + 4, y));
      pts.push(`${i === 0 ? "M" : "L"} ${toX(x).toFixed(1)} ${toY(clampedY).toFixed(1)}`);
    }
    return pts.join(" ");
  }, [safeA, b, c]);

  const fmtSign = (n: number) => (n >= 0 ? `+ ${n}` : `− ${Math.abs(n)}`);

  return (
    <div className="ilab-body">
      <div className="ilab-canvas-wrap">
        <svg viewBox={`0 0 ${W} ${H}`} className="ilab-svg" role="img" aria-label="Quadratic parabola">
          <line x1="0" y1={toY(0)} x2={W} y2={toY(0)} stroke="var(--muted, #94a3b8)" strokeWidth="1.4" />
          <line x1={toX(0)} y1="0" x2={toX(0)} y2={H} stroke="var(--muted, #94a3b8)" strokeWidth="1.4" />
          <line x1={toX(hVertex)} y1="0" x2={toX(hVertex)} y2={H} stroke="var(--blue, #38bdf8)" strokeOpacity="0.45" strokeDasharray="4 4" />
          <path d={pathD} fill="none" stroke="var(--craft-accent, #ea580c)" strokeWidth="3" strokeLinecap="round" />
          {roots?.map((r, i) => (
            <circle key={i} cx={toX(r)} cy={toY(0)} r="5" fill="var(--blue, #38bdf8)" stroke="#fff" strokeWidth="1.5" />
          ))}
          <circle cx={toX(hVertex)} cy={toY(kVertex)} r="5.5" fill="var(--craft-accent, #ea580c)" stroke="#fff" strokeWidth="1.8" />
          <text x={W / 2} y="18" textAnchor="middle" fontSize="12.5" fill="var(--text, #fff)" fontWeight="700">
            y = {safeA}x² {fmtSign(b)}x {fmtSign(c)}
          </text>
        </svg>
      </div>

      <div className="ilab-readouts">
        <div><span>Vertex (h, k)</span><b>({hVertex.toFixed(2)}, {kVertex.toFixed(2)})</b></div>
        <div><span>Discriminant Δ</span><b>{disc.toFixed(1)}</b></div>
        <div><span>Real Roots</span><b>{roots ? `${roots[0].toFixed(2)}, ${roots[1].toFixed(2)}` : "Complex"}</b></div>
      </div>

      <div className="ilab-controls ilab-controls--3">
        <label>
          <span>a = <b>{safeA}</b></span>
          <input type="range" min={-3} max={3} step={0.25} value={a} onChange={(e) => setA(Number(e.target.value))} />
        </label>
        <label>
          <span>b = <b>{b}</b></span>
          <input type="range" min={-6} max={6} step={0.5} value={b} onChange={(e) => setB(Number(e.target.value))} />
        </label>
        <label>
          <span>c = <b>{c}</b></span>
          <input type="range" min={-6} max={6} step={0.5} value={c} onChange={(e) => setC(Number(e.target.value))} />
        </label>
      </div>
    </div>
  );
}

/* ---------------- 8. UNIT CIRCLE & TRIG ---------------- */
function UnitCircleLab() {
  const [deg, setDeg] = useState(45);
  const rad = (deg * Math.PI) / 180;
  const sinV = Math.sin(rad);
  const cosV = Math.cos(rad);
  const tanV = Math.abs(cosV) < 0.01 ? "∞" : (sinV / cosV).toFixed(2);

  const cx = 135;
  const cy = 120;
  const r = 82;
  const px = cx + cosV * r;
  const py = cy - sinV * r;

  const waveStart = 265;
  const waveW = 260;
  const wavePath = useMemo(() => {
    const pts: string[] = [];
    for (let i = 0; i <= 72; i += 1) {
      const a = (i / 72) * Math.PI * 2;
      const x = waveStart + (i / 72) * waveW;
      const y = cy - Math.sin(a) * r;
      pts.push(`${i === 0 ? "M" : "L"} ${x.toFixed(1)} ${y.toFixed(1)}`);
    }
    return pts.join(" ");
  }, []);
  const wx = waveStart + (deg / 360) * waveW;

  return (
    <div className="ilab-body">
      <div className="ilab-canvas-wrap">
        <svg viewBox="0 0 560 240" className="ilab-svg" role="img" aria-label="Unit circle and sine wave">
          <line x1={cx - r - 18} y1={cy} x2={cx + r + 18} y2={cy} stroke="var(--muted, #94a3b8)" strokeWidth="1.2" />
          <line x1={cx} y1={cy - r - 18} x2={cx} y2={cy + r + 18} stroke="var(--muted, #94a3b8)" strokeWidth="1.2" />
          <circle cx={cx} cy={cy} r={r} fill="none" stroke="var(--line, #475569)" strokeWidth="2" />
          <line x1={cx} y1={cy} x2={px} y2={cy} stroke="var(--blue, #38bdf8)" strokeWidth="2.8" />
          <line x1={px} y1={cy} x2={px} y2={py} stroke="#22c55e" strokeWidth="2.8" />
          <line x1={cx} y1={cy} x2={px} y2={py} stroke="var(--craft-accent, #ea580c)" strokeWidth="2.6" />
          <line x1={px} y1={py} x2={wx} y2={py} stroke="#22c55e" strokeOpacity="0.45" strokeDasharray="4 4" />
          <line x1={waveStart} y1={cy} x2={waveStart + waveW} y2={cy} stroke="var(--muted, #94a3b8)" strokeWidth="1.2" />
          <path d={wavePath} fill="none" stroke="#22c55e" strokeWidth="2.4" strokeOpacity="0.85" />
          <circle cx={wx} cy={py} r="5.5" fill="#22c55e" stroke="#fff" strokeWidth="1.5" />
          <circle cx={px} cy={py} r="6" fill="var(--craft-accent, #ea580c)" stroke="#fff" strokeWidth="1.8" />
          <text x={waveStart + waveW / 2} y="24" textAnchor="middle" fontSize="11.5" fill="var(--muted, #cbd5e1)" fontWeight="600">
            y = sin(θ)
          </text>
        </svg>
      </div>

      <div className="ilab-readouts">
        <div><span>Angle θ</span><b>{deg}° ({rad.toFixed(2)} rad)</b></div>
        <div><span>sin θ</span><b>{sinV.toFixed(3)}</b></div>
        <div><span>cos θ</span><b>{cosV.toFixed(3)}</b></div>
        <div><span>tan θ</span><b>{tanV}</b></div>
      </div>

      <div className="ilab-controls ilab-controls--1">
        <label>
          <span>Angle θ <b>{deg}°</b></span>
          <input type="range" min={0} max={360} value={deg} onChange={(e) => setDeg(Number(e.target.value))} />
        </label>
      </div>
    </div>
  );
}

/* ---------------- 9. LINEAR SYSTEMS 2x2 (NEW) ---------------- */
function LinearSystemsLab() {
  const [m1, setM1] = useState(1);
  const [c1, setC1] = useState(1);
  const [m2, setM2] = useState(-1);
  const [c2, setC2] = useState(3);

  const parallel = Math.abs(m1 - m2) < 0.001;
  const coincident = parallel && Math.abs(c1 - c2) < 0.001;
  const ix = parallel ? null : (c2 - c1) / (m1 - m2);
  const iy = ix === null ? null : m1 * ix + c1;

  const W = 560;
  const H = 240;
  const xMin = -8;
  const xMax = 8;
  const yMin = -8;
  const yMax = 8;
  const toX = (x: number) => ((x - xMin) / (xMax - xMin)) * W;
  const toY = (y: number) => H - ((y - yMin) / (yMax - yMin)) * H;

  return (
    <div className="ilab-body">
      <div className="ilab-canvas-wrap">
        <svg viewBox={`0 0 ${W} ${H}`} className="ilab-svg" role="img" aria-label="Linear systems graph">
          <line x1="0" y1={toY(0)} x2={W} y2={toY(0)} stroke="var(--muted, #94a3b8)" strokeWidth="1.4" />
          <line x1={toX(0)} y1="0" x2={toX(0)} y2={H} stroke="var(--muted, #94a3b8)" strokeWidth="1.4" />
          <line x1={toX(xMin)} y1={toY(m1 * xMin + c1)} x2={toX(xMax)} y2={toY(m1 * xMax + c1)} stroke="var(--craft-accent, #ea580c)" strokeWidth="2.8" />
          <line x1={toX(xMin)} y1={toY(m2 * xMin + c2)} x2={toX(xMax)} y2={toY(m2 * xMax + c2)} stroke="var(--blue, #38bdf8)" strokeWidth="2.8" strokeDasharray={coincident ? "6 5" : undefined} />
          {ix !== null && iy !== null && (
            <g>
              <circle cx={toX(ix)} cy={toY(iy)} r="6.5" fill="#22c55e" stroke="#fff" strokeWidth="2" />
              <text x={toX(ix)} y={toY(iy) - 12} textAnchor="middle" fontSize="11" fill="var(--text, #fff)" fontWeight="700">
                ({ix.toFixed(1)}, {iy.toFixed(1)})
              </text>
            </g>
          )}
        </svg>
      </div>

      <div className="ilab-readouts">
        <div><span>Line 1</span><b>y = {m1}x {c1 >= 0 ? `+ ${c1}` : `− ${Math.abs(c1)}`}</b></div>
        <div><span>Line 2</span><b>y = {m2}x {c2 >= 0 ? `+ ${c2}` : `− ${Math.abs(c2)}`}</b></div>
        <div><span>Solution</span><b>{coincident ? "Infinite (same line)" : parallel ? "None (parallel)" : `(${ix!.toFixed(2)}, ${iy!.toFixed(2)})`}</b></div>
      </div>

      <div className="ilab-controls">
        <label><span>Slope m₁ <b>{m1}</b></span><input type="range" min={-3} max={3} step={0.5} value={m1} onChange={(e) => setM1(Number(e.target.value))} /></label>
        <label><span>Intercept c₁ <b>{c1}</b></span><input type="range" min={-6} max={6} step={0.5} value={c1} onChange={(e) => setC1(Number(e.target.value))} /></label>
        <label><span>Slope m₂ <b>{m2}</b></span><input type="range" min={-3} max={3} step={0.5} value={m2} onChange={(e) => setM2(Number(e.target.value))} /></label>
        <label><span>Intercept c₂ <b>{c2}</b></span><input type="range" min={-6} max={6} step={0.5} value={c2} onChange={(e) => setC2(Number(e.target.value))} /></label>
      </div>
    </div>
  );
}

/* ---------------- 10. COMPOUND INTEREST (NEW) ---------------- */
function CompoundInterestLab() {
  const [principal, setPrincipal] = useState(1000);
  const [rate, setRate] = useState(8);
  const [years, setYears] = useState(15);
  const [freq, setFreq] = useState(12);

  const W = 560;
  const H = 240;
  const padL = 56;
  const padR = 24;
  const padT = 24;
  const padB = 34;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  const finalCompound = principal * Math.pow(1 + rate / 100 / freq, freq * years);
  const finalSimple = principal * (1 + (rate / 100) * years);
  const maxVal = Math.max(finalCompound, finalSimple) * 1.12;
  const toX = (yr: number) => padL + (yr / years) * plotW;
  const toY = (val: number) => H - padB - (val / maxVal) * plotH;

  const { compoundPath, simplePath } = useMemo(() => {
    const cPts: string[] = [];
    const sPts: string[] = [];
    for (let i = 0; i <= years; i += 1) {
      const cVal = principal * Math.pow(1 + rate / 100 / freq, freq * i);
      const sVal = principal * (1 + (rate / 100) * i);
      cPts.push(`${i === 0 ? "M" : "L"} ${toX(i).toFixed(1)} ${toY(cVal).toFixed(1)}`);
      sPts.push(`${i === 0 ? "M" : "L"} ${toX(i).toFixed(1)} ${toY(sVal).toFixed(1)}`);
    }
    return { compoundPath: cPts.join(" "), simplePath: sPts.join(" ") };
  }, [principal, rate, years, freq, maxVal]);

  const rule72 = rate > 0 ? 72 / rate : 0;

  return (
    <div className="ilab-body">
      <div className="ilab-canvas-wrap">
        <svg viewBox={`0 0 ${W} ${H}`} className="ilab-svg" role="img" aria-label="Compound vs simple interest">
          <line x1={padL} y1={H - padB} x2={W - padR} y2={H - padB} stroke="var(--muted, #94a3b8)" strokeWidth="1.5" />
          <line x1={padL} y1={padT} x2={padL} y2={H - padB} stroke="var(--muted, #94a3b8)" strokeWidth="1.5" />
          <path d={simplePath} fill="none" stroke="var(--blue, #38bdf8)" strokeWidth="2.4" strokeDasharray="5 5" />
          <path d={compoundPath} fill="none" stroke="var(--craft-accent, #ea580c)" strokeWidth="3" strokeLinecap="round" />
          <circle cx={toX(years)} cy={toY(finalCompound)} r="5" fill="var(--craft-accent, #ea580c)" stroke="#fff" strokeWidth="1.5" />
          <circle cx={toX(years)} cy={toY(finalSimple)} r="4.5" fill="var(--blue, #38bdf8)" stroke="#fff" strokeWidth="1.5" />
          <text x={padL + 8} y="18" fontSize="11" fill="var(--craft-accent, #ea580c)" fontWeight="700">● Compound</text>
          <text x={padL + 88} y="18" fontSize="11" fill="var(--blue, #38bdf8)" fontWeight="700">--- Simple</text>
          <text x={W / 2} y={H - 10} textAnchor="middle" fontSize="11" fill="var(--muted, #cbd5e1)" fontWeight="600">0 → {years} years</text>
        </svg>
      </div>

      <div className="ilab-readouts">
        <div><span>Compound Total</span><b>{finalCompound.toFixed(0)}</b></div>
        <div><span>Simple Total</span><b>{finalSimple.toFixed(0)}</b></div>
        <div><span>Extra Gain</span><b>+{(finalCompound - finalSimple).toFixed(0)}</b></div>
        <div><span>Rule of 72</span><b>~{rule72.toFixed(1)} yrs</b></div>
      </div>

      <div className="ilab-controls ilab-controls--3">
        <label><span>Principal <b>{principal}</b></span><input type="range" min={100} max={10000} step={100} value={principal} onChange={(e) => setPrincipal(Number(e.target.value))} /></label>
        <label><span>Rate <b>{rate}%</b></span><input type="range" min={1} max={20} step={0.5} value={rate} onChange={(e) => setRate(Number(e.target.value))} /></label>
        <label><span>Years <b>{years}</b></span><input type="range" min={2} max={40} step={1} value={years} onChange={(e) => setYears(Number(e.target.value))} /></label>
      </div>

      <div className="ilab-toolbar">
        <div className="ilab-pills">
          {[{ label: "Yearly (1×)", n: 1 }, { label: "Quarterly (4×)", n: 4 }, { label: "Monthly (12×)", n: 12 }, { label: "Daily (365×)", n: 365 }].map((o) => (
            <button key={o.label} type="button" className={freq === o.n ? "active" : ""} onClick={() => setFreq(o.n)}>{o.label}</button>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ---------------- INLINE RENDERER HELPER ---------------- */
function renderBuiltInLab(labId: LabId) {
  switch (labId) {
    case "projectile":
      return <ProjectileLab />;
    case "ohms-law":
      return <OhmsLawLab />;
    case "waves":
      return <WavesLab />;
    case "pendulum":
      return <PendulumLab />;
    case "optics":
      return <OpticsLab />;
    case "ideal-gas":
      return <IdealGasLab />;
    case "quadratic":
      return <QuadraticLab />;
    case "unit-circle":
      return <UnitCircleLab />;
    case "linear-systems":
      return <LinearSystemsLab />;
    case "compound-interest":
      return <CompoundInterestLab />;
    default:
      return null;
  }
}

/* ---------------- INLINE EMBED (AI Tutor & Sujo) ---------------- */
export function InlineInteractiveLab({ labId }: { labId: LabId }) {
  const meta = INTERACTIVE_LABS.find((l) => l.id === labId);
  if (!meta) return null;
  return (
    <section className="surface ilab-card" aria-label={`${meta.title} interactive lab`}>
      <div className="ilab-head">
        <div>
          <span className="ilab-badge">INTERACTIVE LAB · {meta.subject.toUpperCase()}</span>
          <h3>{meta.title}</h3>
        </div>
        <small>Drag sliders — runs offline at 60fps</small>
      </div>
      {renderBuiltInLab(labId)}
    </section>
  );
}

/* ---------------- FULL HUB VIEW (Sidebar → Interactive Labs) ---------------- */
export default function InteractiveLabsHub() {
  const [filter, setFilter] = useState<"All" | LabSubject | "Custom">("All");
  const [activeKey, setActiveKey] = useState<string>("projectile");
  const [customLabs, setCustomLabs] = useState<CustomLabSpec[]>([]);
  const [prompt, setPrompt] = useState("");
  const [generating, setGenerating] = useState(false);
  const [genError, setGenError] = useState("");

  // Load saved AI-generated labs from local IndexedDB (0 server storage).
  useEffect(() => {
    let active = true;
    getRecord<CustomLabsRecord>("metadata", CUSTOM_LABS_STORAGE_KEY)
      .then((saved) => {
        if (active && saved && Array.isArray(saved.labs)) setCustomLabs(saved.labs);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  const persistCustomLabs = (next: CustomLabSpec[]) => {
    setCustomLabs(next);
    void putRecord("metadata", {
      id: CUSTOM_LABS_STORAGE_KEY,
      labs: next,
      updatedAt: new Date().toISOString(),
    } as CustomLabsRecord).catch(() => undefined);
  };

  const handleGenerate = async (overridePrompt?: string) => {
    const query = (overridePrompt ?? prompt).trim();
    if (!query || generating) return;
    setGenError("");

    // Instant offline match if a student describes a built-in preset while offline.
    const matchedBuiltIn = detectInteractiveLab(query);
    if (matchedBuiltIn && typeof navigator !== "undefined" && !navigator.onLine) {
      setFilter("All");
      setActiveKey(matchedBuiltIn);
      setPrompt("");
      return;
    }

    setGenerating(true);
    try {
      const form = new FormData();
      form.set("feature", "tutor");
      form.set(
        "prompt",
        [
          "You are building an interactive student simulation visual as STRICT JSON only (no prose, no markdown explanation).",
          "Return ONE JSON object with this exact shape:",
          `{"title":"Short Title","subject":"Physics|Math|Chemistry|Biology|Economics|General","tagline":"1 short sentence","mode":"line-graph|bar-compare","xLabel":"Time (s)","yLabel":"Position (m)","xMin":0,"xMax":10,"params":[{"key":"a","label":"Amplitude","unit":"m","min":1,"max":10,"step":0.5,"default":5}],"series":[{"label":"Main curve","formula":"a*sin(x)","dashed":false}],"readouts":[{"label":"Peak","unit":"m","formula":"a"}],"insight":"1 crisp student takeaway"}`,
          "Rules:",
          "- Max 4 params, max 3 series, max 4 readouts.",
          "- Param keys must be short alphanumeric identifiers and NEVER named 'x'.",
          "- Formulas must ONLY use: +, -, *, /, ^, parentheses, x, param keys, pi, e, and functions sin, cos, tan, sqrt, abs, exp, ln, log, min, max.",
          "- Use realistic educational ranges so curves look clear and informative.",
          `Student request: ${query}`,
        ].join("\n"),
      );

      const res = await fetch(apiUrl("/api/ai"), { method: "POST", body: form });
      const data = await readAPIResponse<{ answer: string }>(res);
      if (!data.ok) {
        if (matchedBuiltIn) {
          setFilter("All");
          setActiveKey(matchedBuiltIn);
          setGenError(`AI unavailable right now — opened the built-in ${INTERACTIVE_LABS.find((l) => l.id === matchedBuiltIn)?.title} lab instead.`);
        } else {
          setGenError(data.error || "Could not generate an interactive visual right now.");
        }
        return;
      }

      const spec = extractCustomLabSpec(data.data.answer, query);
      if (!spec) {
        if (matchedBuiltIn) {
          setFilter("All");
          setActiveKey(matchedBuiltIn);
          setGenError("Switched to the matching built-in lab for that concept.");
        } else {
          setGenError("The AI reply wasn't a valid graph spec — try being a bit more specific (e.g. 'damped sine wave' or 'kinetic energy vs speed').");
        }
        return;
      }

      const next = [spec, ...customLabs].slice(0, 20);
      persistCustomLabs(next);
      setActiveKey(spec.id);
      setPrompt("");
    } catch {
      if (matchedBuiltIn) {
        setFilter("All");
        setActiveKey(matchedBuiltIn);
        setGenError("You're offline — opened the matching built-in lab instead.");
      } else {
        setGenError("Couldn't reach the AI right now. Check your connection or try one of the 10 offline presets below.");
      }
    } finally {
      setGenerating(false);
    }
  };

  const handleDeleteCustom = (id: string) => {
    const next = customLabs.filter((l) => l.id !== id);
    persistCustomLabs(next);
    if (activeKey === id) {
      setActiveKey(next[0]?.id || "projectile");
    }
  };

  const visibleBuiltIns = filter === "Custom"
    ? []
    : filter === "All"
      ? INTERACTIVE_LABS
      : INTERACTIVE_LABS.filter((l) => l.subject === filter);

  const visibleCustoms = filter === "All" || filter === "Custom" ? customLabs : [];

  const activeCustom = customLabs.find((l) => l.id === activeKey) || null;
  const activeBuiltIn = INTERACTIVE_LABS.find((l) => l.id === activeKey) || INTERACTIVE_LABS[0];

  return (
    <div className="page-content tool-page ilab-hub">
      <div className="page-heading tool-heading">
        <div>
          <div className="eyebrow"><span className="live-dot" /> OFFLINE SIMULATIONS + AI CREATOR</div>
          <h1>Interactive Labs</h1>
          <p>Explore 10 offline simulations or describe any concept to generate a custom interactive visual with live sliders.</p>
        </div>
      </div>

      {/* AI Interactive Visual Generator */}
      <section className="surface ilab-ai-card" aria-label="Generate custom interactive visual with AI">
        <div className="ilab-ai-head">
          <div>
            <span className="ilab-badge">AI VISUAL GENERATOR</span>
            <h3>Describe a visual to build it live</h3>
          </div>
          {customLabs.length > 0 && <small>{customLabs.length} saved on this device</small>}
        </div>
        <form
          className="ilab-ai-form"
          onSubmit={(e) => {
            e.preventDefault();
            void handleGenerate();
          }}
        >
          <input
            type="text"
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="e.g. Damped oscillation, kinetic energy vs speed, compound growth..."
            aria-label="Describe the interactive visual to generate"
          />
          <button type="submit" className="primary-btn" disabled={generating || !prompt.trim()}>
            {generating ? "Generating…" : "Generate"}
          </button>
        </form>
        <div className="ilab-ai-examples">
          {AI_PROMPT_EXAMPLES.map((ex) => (
            <button
              key={ex}
              type="button"
              disabled={generating}
              onClick={() => {
                setPrompt(ex);
                void handleGenerate(ex);
              }}
            >
              {ex}
            </button>
          ))}
        </div>
        {genError && <p className="ilab-ai-error">{genError}</p>}
      </section>

      {/* Subject filter pills */}
      <div className="ilab-filters" role="group" aria-label="Filter labs by subject">
        {(["All", "Physics", "Math", "Chemistry", "Custom"] as const).map((cat) => {
          const count =
            cat === "All"
              ? INTERACTIVE_LABS.length + customLabs.length
              : cat === "Custom"
                ? customLabs.length
                : INTERACTIVE_LABS.filter((l) => l.subject === cat).length;
          return (
            <button
              key={cat}
              type="button"
              className={filter === cat ? "active" : ""}
              onClick={() => setFilter(cat)}
            >
              {cat === "Custom" ? "My AI Labs" : cat} <span>{count}</span>
            </button>
          );
        })}
      </div>

      {/* Presets + saved AI labs strip */}
      <div className="ilab-tabs" role="tablist" aria-label="Interactive labs">
        {visibleCustoms.map((lab) => (
          <button
            key={lab.id}
            type="button"
            role="tab"
            aria-selected={activeKey === lab.id}
            className={`ilab-tab-custom${activeKey === lab.id ? " active" : ""}`}
            onClick={() => setActiveKey(lab.id)}
          >
            <span>{lab.title}</span>
            <small>AI · {lab.subject}</small>
          </button>
        ))}
        {visibleBuiltIns.map((lab) => (
          <button
            key={lab.id}
            type="button"
            role="tab"
            aria-selected={activeKey === lab.id}
            className={activeKey === lab.id ? "active" : ""}
            onClick={() => setActiveKey(lab.id)}
          >
            <span>{lab.title}</span>
            <small>{lab.subject}</small>
          </button>
        ))}
      </div>

      {/* Active visual stage */}
      <section className="surface ilab-card">
        {activeCustom ? (
          <>
            <div className="ilab-head">
              <div>
                <span className="ilab-badge">AI GENERATED · {activeCustom.subject.toUpperCase()}</span>
                <h2>{activeCustom.title}</h2>
                <p>{activeCustom.tagline}</p>
              </div>
            </div>
            <CustomInteractiveVisual spec={activeCustom} onDelete={handleDeleteCustom} />
          </>
        ) : (
          <>
            <div className="ilab-head">
              <div>
                <span className="ilab-badge">{activeBuiltIn.subject.toUpperCase()}</span>
                <h2>{activeBuiltIn.title}</h2>
                <p>{activeBuiltIn.tagline}</p>
              </div>
            </div>
            {renderBuiltInLab(activeBuiltIn.id)}
          </>
        )}
      </section>
    </div>
  );
}
