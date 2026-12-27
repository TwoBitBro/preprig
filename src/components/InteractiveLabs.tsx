"use client";

import { useEffect, useMemo, useRef, useState } from "react";

export type LabId =
  | "projectile"
  | "ohms-law"
  | "waves"
  | "quadratic"
  | "unit-circle";

export type LabMeta = {
  id: LabId;
  title: string;
  subject: "Physics" | "Math";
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
  if (/\b(quadratic\s+(?:equation|function|formula|parabola)|ax\^?2\s*\+\s*bx|discriminant|vertex.*parabola)\b/.test(q)) {
    return "quadratic";
  }
  if (/\b(unit\s+circle|sin\s*theta|cos\s*theta|trigonometr(?:y|ic)\s+circle|sin\s*\u03b8|cos\s*\u03b8)\b/.test(q)) {
    return "unit-circle";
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
          {/* Grid lines */}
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
          {/* Ground & axis */}
          <line x1={padL} y1={toY(0)} x2={W - padR} y2={toY(0)} stroke="var(--muted, #94a3b8)" strokeWidth="1.8" />
          <line x1={padL} y1={padT} x2={padL} y2={toY(0)} stroke="var(--muted, #94a3b8)" strokeWidth="1.4" />
          {/* Launch vector arrow */}
          <line
            x1={toX(0)}
            y1={toY(0)}
            x2={toX(vx * 0.6)}
            y2={toY(vy * 0.6)}
            stroke="var(--blue, #38bdf8)"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
          {/* Trajectory arc */}
          <path d={pathD} fill="none" stroke="var(--craft-accent, #ea580c)" strokeWidth="3" strokeLinecap="round" />
          {/* Apex guide & dot */}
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
          {/* Range marker */}
          <circle cx={toX(range)} cy={toY(0)} r="4.5" fill="var(--craft-accent, #ea580c)" />
          <text x={toX(range)} y={toY(0) + 18} textAnchor="middle" fontSize="11" fill="var(--muted, #cbd5e1)" fontWeight="600">
            R = {range.toFixed(1)} m
          </text>
          {/* Flying projectile ball */}
          <circle cx={toX(ballX)} cy={toY(ballY)} r="7" fill="var(--craft-accent, #ea580c)" stroke="#ffffff" strokeWidth="2" />
          {/* Angle label */}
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
          {/* Circuit loop */}
          <rect
            x="90"
            y="42"
            width="380"
            height="136"
            rx="16"
            fill="none"
            stroke="var(--muted, #94a3b8)"
            strokeWidth="3.2"
          />
          {/* Animated charge flow */}
          <rect
            x="90"
            y="42"
            width="380"
            height="136"
            rx="16"
            fill="none"
            stroke="var(--craft-accent, #ea580c)"
            strokeWidth="3.2"
            strokeDasharray="10 18"
          >
            <animate attributeName="stroke-dashoffset" from="0" to="-28" dur={`${speedSec.toFixed(2)}s`} repeatCount="indefinite" />
          </rect>
          {/* Battery */}
          <rect x="64" y="84" width="52" height="52" rx="10" fill="var(--panel, #171c28)" stroke="var(--craft-accent, #ea580c)" strokeWidth="2" />
          <text x="90" y="106" textAnchor="middle" fontSize="11" fill="var(--muted, #cbd5e1)" fontWeight="600">V</text>
          <text x="90" y="123" textAnchor="middle" fontSize="13" fill="var(--text, #fff)" fontWeight="700">{voltage}V</text>
          {/* Resistor */}
          <rect x="230" y="156" width="100" height="44" rx="10" fill="var(--panel, #171c28)" stroke="var(--blue, #38bdf8)" strokeWidth="2" />
          <text x="280" y="174" textAnchor="middle" fontSize="10.5" fill="var(--muted, #cbd5e1)" fontWeight="600">RESISTOR</text>
          <text x="280" y="191" textAnchor="middle" fontSize="13" fill="var(--text, #fff)" fontWeight="700">{resistance} Ω</text>
          {/* Bulb */}
          <circle cx="470" cy="110" r={18 + glow * 26} fill="#facc15" opacity={0.08 + glow * 0.34} />
          <circle cx="470" cy="110" r="24" fill="var(--panel, #171c28)" stroke="#facc15" strokeWidth={1.8 + glow * 1.6} />
          <circle cx="470" cy="110" r="10" fill="#facc15" opacity={0.2 + glow * 0.8} />
          <text x="470" y="152" textAnchor="middle" fontSize="11" fill="var(--text, #fff)" fontWeight="600">
            {current.toFixed(2)} A
          </text>
          {/* Formula badge */}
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
          {/* Amplitude guide */}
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

/* ---------------- 4. QUADRATIC PARABOLA ---------------- */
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
          {/* Axis of symmetry */}
          <line x1={toX(hVertex)} y1="0" x2={toX(hVertex)} y2={H} stroke="var(--blue, #38bdf8)" strokeOpacity="0.45" strokeDasharray="4 4" />
          <path d={pathD} fill="none" stroke="var(--craft-accent, #ea580c)" strokeWidth="3" strokeLinecap="round" />
          {/* Roots */}
          {roots?.map((r, i) => (
            <circle key={i} cx={toX(r)} cy={toY(0)} r="5" fill="var(--blue, #38bdf8)" stroke="#fff" strokeWidth="1.5" />
          ))}
          {/* Vertex */}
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

/* ---------------- 5. UNIT CIRCLE & TRIG ---------------- */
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
          {/* Circle axes */}
          <line x1={cx - r - 18} y1={cy} x2={cx + r + 18} y2={cy} stroke="var(--muted, #94a3b8)" strokeWidth="1.2" />
          <line x1={cx} y1={cy - r - 18} x2={cx} y2={cy + r + 18} stroke="var(--muted, #94a3b8)" strokeWidth="1.2" />
          <circle cx={cx} cy={cy} r={r} fill="none" stroke="var(--line, #475569)" strokeWidth="2" />
          {/* cos & sin legs */}
          <line x1={cx} y1={cy} x2={px} y2={cy} stroke="var(--blue, #38bdf8)" strokeWidth="2.8" />
          <line x1={px} y1={cy} x2={px} y2={py} stroke="#22c55e" strokeWidth="2.8" />
          <line x1={cx} y1={cy} x2={px} y2={py} stroke="var(--craft-accent, #ea580c)" strokeWidth="2.6" />
          {/* Projection to sine wave */}
          <line x1={px} y1={py} x2={wx} y2={py} stroke="#22c55e" strokeOpacity="0.45" strokeDasharray="4 4" />
          {/* Wave */}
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
      {labId === "projectile" && <ProjectileLab />}
      {labId === "ohms-law" && <OhmsLawLab />}
      {labId === "waves" && <WavesLab />}
      {labId === "quadratic" && <QuadraticLab />}
      {labId === "unit-circle" && <UnitCircleLab />}
    </section>
  );
}

/* ---------------- FULL HUB VIEW (Sidebar → Interactive Labs) ---------------- */
export default function InteractiveLabsHub() {
  const [activeLab, setActiveLab] = useState<LabId>("projectile");
  const current = INTERACTIVE_LABS.find((l) => l.id === activeLab) || INTERACTIVE_LABS[0];

  return (
    <div className="page-content tool-page ilab-hub">
      <div className="page-heading tool-heading">
        <div>
          <div className="eyebrow"><span className="live-dot" /> OFFLINE SIMULATIONS</div>
          <h1>Interactive Labs</h1>
          <p>Slide parameters and watch physics &amp; math concepts update live — works 100% offline.</p>
        </div>
      </div>

      <div className="ilab-tabs" role="tablist" aria-label="Interactive labs">
        {INTERACTIVE_LABS.map((lab) => (
          <button
            key={lab.id}
            type="button"
            role="tab"
            aria-selected={activeLab === lab.id}
            className={activeLab === lab.id ? "active" : ""}
            onClick={() => setActiveLab(lab.id)}
          >
            <span>{lab.title}</span>
            <small>{lab.subject}</small>
          </button>
        ))}
      </div>

      <section className="surface ilab-card">
        <div className="ilab-head">
          <div>
            <span className="ilab-badge">{current.subject.toUpperCase()}</span>
            <h2>{current.title}</h2>
            <p>{current.tagline}</p>
          </div>
        </div>
        {activeLab === "projectile" && <ProjectileLab />}
        {activeLab === "ohms-law" && <OhmsLawLab />}
        {activeLab === "waves" && <WavesLab />}
        {activeLab === "quadratic" && <QuadraticLab />}
        {activeLab === "unit-circle" && <UnitCircleLab />}
      </section>
    </div>
  );
}
