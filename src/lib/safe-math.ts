/**
 * Safe recursive-descent math expression evaluator (NO eval / NO new Function).
 * Used to drive AI-generated Interactive Labs strictly from validated JSON specs.
 */

export type CustomLabParam = {
  key: string;
  label: string;
  unit?: string;
  min: number;
  max: number;
  step: number;
  default: number;
};

export type CustomLabSeries = {
  label: string;
  color?: string;
  formula: string;
  dashed?: boolean;
};

export type CustomLabReadout = {
  label: string;
  unit?: string;
  formula: string;
};

export type CustomLabSpec = {
  id: string;
  title: string;
  subject: "Physics" | "Math" | "Chemistry" | "Biology" | "Economics" | "General";
  tagline: string;
  mode: "line-graph" | "bar-compare";
  xLabel: string;
  yLabel: string;
  xMin: number;
  xMax: number;
  params: CustomLabParam[];
  series: CustomLabSeries[];
  readouts: CustomLabReadout[];
  insight?: string;
  createdAt: number;
  prompt?: string;
};

const FUNCTIONS: Record<string, (...args: number[]) => number> = {
  sin: Math.sin,
  cos: Math.cos,
  tan: Math.tan,
  asin: Math.asin,
  acos: Math.acos,
  atan: Math.atan,
  sinh: Math.sinh,
  cosh: Math.cosh,
  tanh: Math.tanh,
  sqrt: Math.sqrt,
  abs: Math.abs,
  exp: Math.exp,
  ln: Math.log,
  log: (v: number) => Math.log10(v),
  log10: Math.log10,
  floor: Math.floor,
  ceil: Math.ceil,
  round: Math.round,
  pow: Math.pow,
  min: Math.min,
  max: Math.max,
};

const CONSTANTS: Record<string, number> = {
  pi: Math.PI,
  e: Math.E,
  tau: Math.PI * 2,
};

type Token =
  | { type: "num"; value: number }
  | { type: "id"; value: string }
  | { type: "op"; value: string }
  | { type: "paren"; value: "(" | ")" }
  | { type: "comma" };

function tokenize(expr: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  const s = expr
    .replace(/×/g, "*")
    .replace(/÷/g, "/")
    .replace(/−/g, "-")
    .replace(/π/g, "pi")
    .replace(/\*\*/g, "^");

  while (i < s.length) {
    const ch = s[i];
    if (/\s/.test(ch)) {
      i += 1;
      continue;
    }
    if (/[0-9.]/.test(ch)) {
      let j = i;
      while (j < s.length && /[0-9.eE]/.test(s[j])) {
        if ((s[j] === "e" || s[j] === "E") && (s[j + 1] === "+" || s[j + 1] === "-")) {
          j += 2;
        } else {
          j += 1;
        }
      }
      const num = Number(s.slice(i, j));
      if (!Number.isFinite(num)) return [];
      tokens.push({ type: "num", value: num });
      i = j;
      continue;
    }
    if (/[a-zA-Z_]/.test(ch)) {
      let j = i;
      while (j < s.length && /[a-zA-Z0-9_]/.test(s[j])) j += 1;
      tokens.push({ type: "id", value: s.slice(i, j) });
      i = j;
      continue;
    }
    if ("+-*/^".includes(ch)) {
      tokens.push({ type: "op", value: ch });
      i += 1;
      continue;
    }
    if (ch === "(" || ch === ")") {
      tokens.push({ type: "paren", value: ch });
      i += 1;
      continue;
    }
    if (ch === ",") {
      tokens.push({ type: "comma" });
      i += 1;
      continue;
    }
    // Skip unknown symbols safely.
    i += 1;
  }
  return tokens;
}

export function evalMathExpr(expr: string, vars: Record<string, number>): number {
  if (!expr || expr.length > 260) return Number.NaN;
  const tokens = tokenize(expr);
  if (tokens.length === 0) return Number.NaN;

  let pos = 0;
  const peek = () => tokens[pos];
  const consume = () => tokens[pos++];

  const parseExpression = (): number => {
    let left = parseTerm();
    while (peek()?.type === "op" && ((peek() as { value: string }).value === "+" || (peek() as { value: string }).value === "-")) {
      const op = (consume() as { value: string }).value;
      const right = parseTerm();
      left = op === "+" ? left + right : left - right;
    }
    return left;
  };

  const parseTerm = (): number => {
    let left = parsePower();
    while (peek()?.type === "op" && ((peek() as { value: string }).value === "*" || (peek() as { value: string }).value === "/")) {
      const op = (consume() as { value: string }).value;
      const right = parsePower();
      left = op === "*" ? left * right : right === 0 ? Number.NaN : left / right;
    }
    return left;
  };

  const parsePower = (): number => {
    const base = parseUnary();
    if (peek()?.type === "op" && (peek() as { value: string }).value === "^") {
      consume();
      const exp = parsePower();
      return Math.pow(base, exp);
    }
    return base;
  };

  const parseUnary = (): number => {
    if (peek()?.type === "op") {
      const op = (consume() as { value: string }).value;
      if (op === "-") return -parseUnary();
      if (op === "+") return parseUnary();
    }
    return parsePrimary();
  };

  const parsePrimary = (): number => {
    const tok = peek();
    if (!tok) return Number.NaN;
    if (tok.type === "num") {
      consume();
      return tok.value;
    }
    if (tok.type === "paren" && tok.value === "(") {
      consume();
      const val = parseExpression();
      if (peek()?.type === "paren" && (peek() as { value: string }).value === ")") consume();
      return val;
    }
    if (tok.type === "id") {
      consume();
      const lower = tok.value.toLowerCase();
      if (peek()?.type === "paren" && (peek() as { value: string }).value === "(") {
        consume();
        const args: number[] = [];
        if (!(peek()?.type === "paren" && (peek() as { value: string }).value === ")")) {
          args.push(parseExpression());
          while (peek()?.type === "comma") {
            consume();
            args.push(parseExpression());
          }
        }
        if (peek()?.type === "paren" && (peek() as { value: string }).value === ")") consume();
        const fn = FUNCTIONS[lower];
        return fn ? fn(...args) : Number.NaN;
      }
      if (Object.prototype.hasOwnProperty.call(vars, tok.value)) return vars[tok.value];
      if (Object.prototype.hasOwnProperty.call(vars, lower)) return vars[lower];
      if (Object.prototype.hasOwnProperty.call(CONSTANTS, lower)) return CONSTANTS[lower];
      return Number.NaN;
    }
    return Number.NaN;
  };

  try {
    const result = parseExpression();
    return Number.isFinite(result) ? result : Number.NaN;
  } catch {
    return Number.NaN;
  }
}

const VALID_SUBJECTS = new Set(["Physics", "Math", "Chemistry", "Biology", "Economics", "General"]);

function clampNumber(value: unknown, fallback: number): number {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

export function extractCustomLabSpec(raw: string, prompt: string): CustomLabSpec | null {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : trimmed;
  const start = candidate.indexOf("{");
  const end = candidate.lastIndexOf("}");
  if (start === -1 || end <= start) return null;

  let parsed: Record<string, unknown>;
  try {
    parsed = JSON.parse(candidate.slice(start, end + 1)) as Record<string, unknown>;
  } catch {
    return null;
  }

  const title = typeof parsed.title === "string" && parsed.title.trim() ? parsed.title.trim().slice(0, 64) : "Custom Visual";
  const subjectRaw = typeof parsed.subject === "string" ? parsed.subject.trim() : "General";
  const subject = (VALID_SUBJECTS.has(subjectRaw) ? subjectRaw : "General") as CustomLabSpec["subject"];
  const tagline = typeof parsed.tagline === "string" ? parsed.tagline.trim().slice(0, 140) : "Adjust the sliders to see how the visual updates live.";
  const mode: CustomLabSpec["mode"] = parsed.mode === "bar-compare" ? "bar-compare" : "line-graph";
  const xLabel = typeof parsed.xLabel === "string" ? parsed.xLabel.trim().slice(0, 32) : "x";
  const yLabel = typeof parsed.yLabel === "string" ? parsed.yLabel.trim().slice(0, 32) : "y";
  const xMin = clampNumber(parsed.xMin, 0);
  let xMax = clampNumber(parsed.xMax, 10);
  if (xMax <= xMin) xMax = xMin + 10;

  const rawParams = Array.isArray(parsed.params) ? parsed.params : [];
  const params: CustomLabParam[] = rawParams
    .slice(0, 4)
    .map((item, idx) => {
      const p = (item || {}) as Record<string, unknown>;
      const rawKey = typeof p.key === "string" ? p.key.replace(/[^a-zA-Z0-9_]/g, "") : `p${idx + 1}`;
      const key = rawKey && rawKey !== "x" ? rawKey : `p${idx + 1}`;
      const min = clampNumber(p.min, 0);
      let max = clampNumber(p.max, min + 10);
      if (max <= min) max = min + 10;
      const step = Math.max(0.01, clampNumber(p.step, (max - min) / 20));
      const def = Math.min(max, Math.max(min, clampNumber(p.default, (min + max) / 2)));
      return {
        key,
        label: typeof p.label === "string" && p.label.trim() ? p.label.trim().slice(0, 36) : key,
        unit: typeof p.unit === "string" ? p.unit.trim().slice(0, 12) : undefined,
        min,
        max,
        step,
        default: def,
      };
    });

  if (params.length === 0) {
    params.push({ key: "a", label: "Scale factor", min: 0.5, max: 5, step: 0.5, default: 1 });
  }

  const rawSeries = Array.isArray(parsed.series) ? parsed.series : [];
  const series: CustomLabSeries[] = rawSeries
    .slice(0, 3)
    .map((item, idx) => {
      const s = (item || {}) as Record<string, unknown>;
      const formula = typeof s.formula === "string" ? s.formula.trim() : "";
      if (!formula) return null;
      return {
        label: typeof s.label === "string" && s.label.trim() ? s.label.trim().slice(0, 32) : `Curve ${idx + 1}`,
        color: typeof s.color === "string" && /^#[0-9a-fA-F]{3,8}$/.test(s.color.trim()) ? s.color.trim() : undefined,
        formula,
        dashed: Boolean(s.dashed),
      };
    })
    .filter(Boolean) as CustomLabSeries[];

  if (series.length === 0) return null;

  // Verify at least one series produces finite values.
  const testVars: Record<string, number> = { x: (xMin + xMax) / 2 };
  for (const p of params) testVars[p.key] = p.default;
  const anyFinite = series.some((s) => Number.isFinite(evalMathExpr(s.formula, testVars)));
  if (!anyFinite) return null;

  const rawReadouts = Array.isArray(parsed.readouts) ? parsed.readouts : [];
  const readouts: CustomLabReadout[] = rawReadouts
    .slice(0, 4)
    .map((item) => {
      const r = (item || {}) as Record<string, unknown>;
      const formula = typeof r.formula === "string" ? r.formula.trim() : "";
      if (!formula) return null;
      return {
        label: typeof r.label === "string" && r.label.trim() ? r.label.trim().slice(0, 32) : "Value",
        unit: typeof r.unit === "string" ? r.unit.trim().slice(0, 12) : undefined,
        formula,
      };
    })
    .filter(Boolean) as CustomLabReadout[];

  const insight = typeof parsed.insight === "string" && parsed.insight.trim() ? parsed.insight.trim().slice(0, 220) : undefined;

  return {
    id: `ai-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    title,
    subject,
    tagline,
    mode,
    xLabel,
    yLabel,
    xMin,
    xMax,
    params,
    series,
    readouts,
    insight,
    createdAt: Date.now(),
    prompt: prompt.trim().slice(0, 200),
  };
}
