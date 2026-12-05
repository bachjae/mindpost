// A small, safe reader for the functions the AI writes ("y = 2x^2 - 3", "sin(x)/x", "e^(-x^2)").
// It only knows numbers, x, a few constants and maths functions, so nothing else can run.
// Same idea as function-plot / math.js parsers, kept tiny for the plot view.

type Fn = (x: number) => number;
export type F2 = (x: number, y: number) => number;

const FUNCS: Record<string, (v: number) => number> = {
  sin: Math.sin,
  cos: Math.cos,
  tan: Math.tan,
  sec: (v) => 1 / Math.cos(v),
  csc: (v) => 1 / Math.sin(v),
  cot: (v) => 1 / Math.tan(v),
  asin: Math.asin,
  acos: Math.acos,
  atan: Math.atan,
  arcsin: Math.asin,
  arccos: Math.acos,
  arctan: Math.atan,
  sinh: Math.sinh,
  cosh: Math.cosh,
  tanh: Math.tanh,
  sqrt: Math.sqrt,
  cbrt: Math.cbrt,
  abs: Math.abs,
  ln: Math.log,
  log: Math.log10,
  log2: Math.log2,
  exp: Math.exp,
  floor: Math.floor,
  ceil: Math.ceil,
  round: Math.round,
  sign: Math.sign,
};
const CONSTS: Record<string, number> = { pi: Math.PI, e: Math.E, tau: 2 * Math.PI };

type Tok = { t: "num"; v: number } | { t: "id"; v: string } | { t: "op"; v: string };

function tokens(src: string, two = false): Tok[] {
  const s = src
    .replace(/π/g, "pi")
    .replace(/[×·∙]/g, "*")
    .replace(/÷/g, "/")
    .replace(/[−–]/g, "-")
    .replace(/²/g, "^2")
    .replace(/³/g, "^3")
    .replace(/√/g, "sqrt")
    .replace(/\*\*/g, "^");
  const out: Tok[] = [];
  let i = 0;
  while (i < s.length) {
    const c = s[i];
    if (/\s/.test(c)) {
      i++;
      continue;
    }
    if (/[0-9.]/.test(c)) {
      const m = /^(\d*\.?\d+(?:e[+-]?\d+)?|\d+\.)/i.exec(s.slice(i));
      if (!m) throw new Error("bad number");
      out.push({ t: "num", v: Number(m[0]) });
      i += m[0].length;
      continue;
    }
    if (/[a-z]/i.test(c)) {
      const m = /^[a-z][a-z0-9]*/i.exec(s.slice(i))!;
      let w = m[0].toLowerCase();
      // "2xsin" or "xe": split a run of letters into known names (sin, x, pi...).
      while (w) {
        const name = [...Object.keys(FUNCS), ...Object.keys(CONSTS), "x", ...(two ? ["y"] : [])].filter((n) => w.startsWith(n)).sort((a, b) => b.length - a.length)[0];
        if (!name) throw new Error(`unknown name ${w}`);
        out.push({ t: "id", v: name });
        w = w.slice(name.length);
      }
      i += m[0].length;
      continue;
    }
    if ("+-*/^(),|[]{}".includes(c)) {
      out.push({ t: "op", v: c === "[" || c === "{" ? "(" : c === "]" || c === "}" ? ")" : c });
      i++;
      continue;
    }
    throw new Error(`bad character ${c}`);
  }
  // Implicit multiplication: 2x, 2(x), x(x+1), )(, 2sin(x), pi x.
  const full: Tok[] = [];
  for (const tok of out) {
    const prev = full[full.length - 1];
    const prevEnds = prev && (prev.t === "num" || (prev.t === "id" && !(prev.v in FUNCS)) || (prev.t === "op" && prev.v === ")"));
    const starts = tok.t === "num" || tok.t === "id" || (tok.t === "op" && tok.v === "(");
    // "sin^2 x": the 2 is sin's power, not a factor.
    const fnPower = full.length >= 3 && full[full.length - 2].t === "op" && full[full.length - 2].v === "^" && full[full.length - 3].t === "id" && full[full.length - 3].v in FUNCS;
    if (prevEnds && starts && !fnPower) full.push({ t: "op", v: "*" });
    full.push(tok);
  }
  return full;
}

/** Reads an expression in x (and y when two is set). */
function build(src: string, two: boolean): F2 | null {
  try {
    let s = src.trim();
    const eq = s.lastIndexOf("=");
    if (eq >= 0) s = s.slice(eq + 1);
    const toks = tokens(s, two);
    let p = 0;
    const peek = () => toks[p];
    const isOp = (v: string) => peek()?.t === "op" && peek()!.v === v;
    const expect = (v: string) => {
      if (!isOp(v)) throw new Error(`expected ${v}`);
      p++;
    };
    // expr := term (('+'|'-') term)*
    const expr = (): F2 => {
      let a = term();
      while (isOp("+") || isOp("-")) {
        const op = toks[p++].v;
        const l = a;
        const r = term();
        a = op === "+" ? (x, y) => l(x, y) + r(x, y) : (x, y) => l(x, y) - r(x, y);
      }
      return a;
    };
    const term = (): F2 => {
      let a = unary();
      while (isOp("*") || isOp("/")) {
        const op = toks[p++].v;
        const l = a;
        const r = unary();
        a = op === "*" ? (x, y) => l(x, y) * r(x, y) : (x, y) => l(x, y) / r(x, y);
      }
      return a;
    };
    const unary = (): F2 => {
      if (isOp("-")) {
        p++;
        const a = unary();
        return (x, y) => -a(x, y);
      }
      if (isOp("+")) {
        p++;
        return unary();
      }
      return power();
    };
    // Right-associative, binds tighter than unary minus on its left: -x^2 = -(x^2).
    const power = (): F2 => {
      const base = atom();
      if (isOp("^")) {
        p++;
        const ex = unary();
        return (x, y) => Math.pow(base(x, y), ex(x, y));
      }
      return base;
    };
    const atom = (): F2 => {
      const tok = toks[p++];
      if (!tok) throw new Error("end");
      if (tok.t === "num") return () => tok.v;
      if (tok.t === "op" && tok.v === "(") {
        const a = expr();
        expect(")");
        return a;
      }
      if (tok.t === "op" && tok.v === "|") {
        const a = expr();
        expect("|");
        return (x, y) => Math.abs(a(x, y));
      }
      if (tok.t === "id") {
        if (tok.v === "x") return (x) => x;
        if (tok.v === "y") return (_x, y) => y;
        if (tok.v in CONSTS) {
          const v = CONSTS[tok.v];
          return () => v;
        }
        const f = FUNCS[tok.v];
        // sin x, sin^2 x and sin(x) all work.
        let pow: F2 | null = null;
        if (isOp("^")) {
          p++;
          pow = atom();
        }
        const arg = isOp("(") ? atom() : power();
        return pow ? (x, y) => Math.pow(f(arg(x, y)), pow!(x, y)) : (x, y) => f(arg(x, y));
      }
      throw new Error("unexpected");
    };
    const f = expr();
    if (p !== toks.length) return null;
    // A function that can't be evaluated anywhere sensible isn't one we can draw.
    const ok = [-2, -1, -0.5, 0.5, 1, 2, 3].some((x) => Number.isFinite(f(x, two ? 0.5 : 0)));
    return ok ? f : null;
  } catch {
    return null;
  }
}

/** Turns "y = x^2 - 2x" (or "f(x) = ...") into a function of x, or null when it can't be read. */
export function compile(src: string): Fn | null {
  const f = build(src, false);
  return f ? (x) => f(x, 0) : null;
}

/** A function of x and y ("dy/dx = x - y" for a slope field), or null when it can't be read. */
export function compile2(src: string): F2 | null {
  return build(src, true);
}

/** Pretty form for a label: x^2 → x², * → ·, sqrt → √. */
export function pretty(src: string): string {
  const sup: Record<string, string> = { "0": "⁰", "1": "¹", "2": "²", "3": "³", "4": "⁴", "5": "⁵", "6": "⁶", "7": "⁷", "8": "⁸", "9": "⁹", "-": "⁻", n: "ⁿ", x: "ˣ" };
  return src
    .replace(/\^\(?(-?[0-9nx])\)?(?![0-9(])/g, (_, d: string) => [...d].map((c) => sup[c] ?? c).join(""))
    .replace(/\*\*/g, "^")
    .replace(/\s*\*\s*/g, "·")
    .replace(/sqrt/g, "√")
    .replace(/\bpi\b/g, "π")
    .replace(/-/g, "−");
}
