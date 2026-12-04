// Normal Area Explorer: pure logic. No DOM access, no network, no randomness.
//
// Notation follows the textbook (McClave & Sincich) and the rebuilt Week 6 pages: the variable
// is lower-case x, an event's bounds are a and b, a percentile problem's unknown is x0 with its
// z-score z0. The letters c and d belong to the uniform model's support in Section 5.2 and are
// never used here for event bounds.
//
// Every number the page shows comes from the functions below, and the page calls assertArea or
// assertValue on every repaint, so a broken invariant throws instead of drawing a wrong answer.

// ------------------------------------------------------------------ the standard normal

const SQRT_32 = 5.656854249492380195206754896838;
const ONE_OVER_SQRT_2PI = 0.398942280401432677939946059934;

// W. J. Cody's rational Chebyshev approximations (Math. Comp. 1969; ACM TOMS Algorithm 715),
// in the form R's pnorm uses. Relative error is near machine precision in each range. The tail
// beyond |z| is computed directly and the other side is 1 minus it, so the page's complement
// checks guard the plumbing (signs, tails, region bookkeeping), not Cody's coefficients. The
// coefficients are checked against R and against numerical integration in the unit tests.
const CODY_A = [2.2352520354606839287, 161.02823106855587881, 1067.6894854603709582,
  18154.981253343561249, 0.065682337918207449113];
const CODY_B = [47.20258190468824187, 976.09855173777669322, 10260.932208618978205,
  45507.789335026729956];
const CODY_C = [0.39894151208813466764, 8.8831497943883759412, 93.506656132177855979,
  597.27027639480026226, 2494.5375852903726711, 6848.1904505362823326, 11602.651437647350124,
  9842.7148383839780218, 1.0765576773720192317e-8];
const CODY_D = [22.266688044328115691, 235.38790178262499861, 1519.377599407554805,
  6485.558298266760755, 18615.571640885098091, 34900.952721145977266, 38912.003286093271411,
  19685.429676859990727];
const CODY_P = [0.21589853405795699, 0.1274011611602473639, 0.022235277870649807,
  0.001421619193227893466, 2.9112874951168792e-5, 0.02307344176494017303];
const CODY_Q = [1.28426009614491121, 0.468238212480865118, 0.0659881378689285515,
  0.00378239633202758244, 7.29751555083966205e-5];

// exp(-x^2/2), split so the rounding of x^2 does not cost accuracy in the far tail.
function gaussianTail(x, rational) {
  const xsq = Math.trunc(x * 16) / 16;
  const del = (x - xsq) * (x + xsq);
  return Math.exp(-xsq * xsq * 0.5) * Math.exp(-del * 0.5) * rational;
}

/** Both tails of the standard normal at z: { lower: P(Z <= z), upper: P(Z > z) }. */
export function normalTails(z) {
  if (typeof z !== "number" || Number.isNaN(z)) throw new TypeError("normalTails needs a number.");
  const y = Math.abs(z);
  if (y <= 0.67448975) {
    let num = 0;
    let den = 0;
    if (y > Number.EPSILON * 0.5) {
      const xsq = z * z;
      num = CODY_A[4] * xsq;
      den = xsq;
      for (let i = 0; i < 3; i += 1) {
        num = (num + CODY_A[i]) * xsq;
        den = (den + CODY_B[i]) * xsq;
      }
    }
    const temp = (z * (num + CODY_A[3])) / (den + CODY_B[3]);
    return { lower: 0.5 + temp, upper: 0.5 - temp };
  }
  let tail;
  if (y <= SQRT_32) {
    let num = CODY_C[8] * y;
    let den = y;
    for (let i = 0; i < 7; i += 1) {
      num = (num + CODY_C[i]) * y;
      den = (den + CODY_D[i]) * y;
    }
    tail = gaussianTail(y, (num + CODY_C[7]) / (den + CODY_D[7]));
  } else if (y < 38.4674) {
    const xsq = 1 / (z * z);
    let num = CODY_P[5] * xsq;
    let den = xsq;
    for (let i = 0; i < 4; i += 1) {
      num = (num + CODY_P[i]) * xsq;
      den = (den + CODY_Q[i]) * xsq;
    }
    const temp = (xsq * (num + CODY_P[4])) / (den + CODY_Q[4]);
    tail = gaussianTail(y, (ONE_OVER_SQRT_2PI - temp) / y);
  } else {
    tail = 0;
  }
  // `tail` is the area beyond |z|, computed directly. The other side is 1 minus it.
  return z > 0 ? { lower: 1 - tail, upper: tail } : { lower: tail, upper: 1 - tail };
}

/** Phi(z) = P(Z <= z), the area to the left of z. */
export const Phi = (z) => normalTails(z).lower;
/** P(Z > z), the area to the right of z, computed directly rather than as 1 - Phi(z). */
export const PhiUpper = (z) => normalTails(z).upper;
/** The standard normal density. */
export const dnorm = (z) => ONE_OVER_SQRT_2PI * Math.exp(-0.5 * z * z);

// Peter Acklam's rational approximation to the inverse (relative error about 1.15e-9), then one
// Newton step against Phi on the tail that is small, which is where Phi is accurate.
const ACK_A = [-3.969683028665376e1, 2.209460984245205e2, -2.759285104469687e2,
  1.38357751867269e2, -3.066479806614716e1, 2.506628277459239];
const ACK_B = [-5.447609879822406e1, 1.615858368580409e2, -1.556989798598866e2,
  6.680131188771972e1, -1.328068155288572e1];
const ACK_C = [-7.784894002430293e-3, -3.223964580411365e-1, -2.400758277161838,
  -2.549732539343734, 4.374664141464968, 2.938163982698783];
const ACK_D = [7.784695709041462e-3, 3.224671290700398e-1, 2.445134137142996, 3.754408661907416];
const ACK_LOW = 0.02425;

function acklamTail(q) {
  const r = Math.sqrt(-2 * Math.log(q));
  return (((((ACK_C[0] * r + ACK_C[1]) * r + ACK_C[2]) * r + ACK_C[3]) * r + ACK_C[4]) * r + ACK_C[5])
    / ((((ACK_D[0] * r + ACK_D[1]) * r + ACK_D[2]) * r + ACK_D[3]) * r + 1);
}

/** The z with area p to its left: PhiInv(0.9) = 1.2815515655... */
export function PhiInv(p) {
  if (typeof p !== "number" || !(p > 0 && p < 1)) {
    throw new RangeError("PhiInv needs a probability strictly between 0 and 1.");
  }
  let z;
  if (p < ACK_LOW) z = acklamTail(p);
  else if (p > 1 - ACK_LOW) z = -acklamTail(1 - p);
  else {
    const q = p - 0.5;
    const r = q * q;
    z = ((((((ACK_A[0] * r + ACK_A[1]) * r + ACK_A[2]) * r + ACK_A[3]) * r + ACK_A[4]) * r + ACK_A[5]) * q)
      / (((((ACK_B[0] * r + ACK_B[1]) * r + ACK_B[2]) * r + ACK_B[3]) * r + ACK_B[4]) * r + 1);
  }
  // One Newton step, on the smaller tail.
  if (p <= 0.5) z -= (Phi(z) - p) / dnorm(z);
  else z += (PhiUpper(z) - (1 - p)) / dnorm(z);
  return z;
}

// ------------------------------------------------------------------ course facts

export const Z_VIEW = 4;          // the chart always spans z = -4 to 4
export const TABLE_MAX_Z = 3.49;  // a printed table's last row

// The Empirical Rule, as the book rounds it and as the normal curve actually has it.
export const EMPIRICAL = Object.freeze({
  1: Object.freeze({ book: 68, exact: Phi(1) - Phi(-1) }),
  2: Object.freeze({ book: 95, exact: Phi(2) - Phi(-2) }),
  3: Object.freeze({ book: 100, exact: Phi(3) - Phi(-3) }),
});

// Each preset loads one area question and one percentile question. The Week 6 numbers are the
// Section 5.3 page's worked example (0.7745) and percentile (60.25); the SAT-style 97.5th
// percentile (about 696) and the standard normal's 0.6827 are the reading guide's checks.
export const PRESETS = Object.freeze({
  week6: Object.freeze({
    id: "week6",
    label: "Week 6 page example",
    what: "a hypothetical measurement",
    unitWord: "",
    mu: 50, sigma: 8,
    region: "between", a: 42, b: 62,
    tail: "left", p: 0.9,
    muRange: [18, 82, 0.5], sigmaRange: [1, 20, 0.5],
  }),
  sat: Object.freeze({
    id: "sat",
    label: "SAT-style scores",
    what: "a test score",
    unitWord: "points",
    mu: 500, sigma: 100,
    region: "between", a: 400, b: 600,
    tail: "left", p: 0.975,
    muRange: [300, 700, 5], sigmaRange: [20, 200, 5],
  }),
  standard: Object.freeze({
    id: "standard",
    label: "Standard normal",
    what: "already a z-score, because μ = 0 and σ = 1",
    unitWord: "",
    mu: 0, sigma: 1,
    region: "between", a: -1, b: 1,
    tail: "left", p: 0.975,
    muRange: [-3, 3, 0.1], sigmaRange: [0.2, 3, 0.1],
  }),
});

export const REGIONS = Object.freeze(["left", "right", "between", "outside"]);
export const REGION_LABELS = Object.freeze({
  left: "Left of a",
  right: "Right of b",
  between: "Between a and b",
  outside: "Outside a and b",
});

// ------------------------------------------------------------------ formatting

const MINUS = "−";

/** A number as a person writes it: minus sign, no trailing zeros, at most `places` decimals. */
export function fmt(value, places = 2) {
  if (!Number.isFinite(value)) throw new RangeError("fmt needs a finite number.");
  let text = value.toFixed(places);
  if (text.includes(".")) text = text.replace(/0+$/, "").replace(/\.$/, "");
  if (/^-0$/.test(text)) text = "0";
  return text.replace(/^-/, MINUS);
}

/**
 * A typed value of x (a bound, mu or sigma): at most four decimals, or four significant figures when
 * the value is small enough that four decimals would print it as 0. The length stays bounded, so
 * no typed number can make the page grow, and 0.00001 never reads as 0.
 */
export function fmtX(v) {
  return v !== 0 && Math.abs(v) < 0.001 ? fmt(Number(v.toPrecision(4)), 12) : fmt(v, 4);
}

/** Fixed decimals with a real minus sign, for z-scores and table entries. */
export function fixed(value, places) {
  let text = value.toFixed(places);
  if (/^-0(\.0+)?$/.test(text)) text = text.slice(1);
  return text.replace(/^-/, MINUS);
}

/** A probability to four decimals, saying so when four decimals would print 0 or 1. */
export function fmtProb(p, short = false) {
  // A region of positive width never has probability exactly 0 or 1; an exact 0 or 1 here is
  // floating-point underflow, so it prints the same way as a tiny or nearly total area.
  if (p < 0.00005) return short ? "< 0.0001" : "less than 0.0001";
  if (p >= 0.99995) return short ? "> 0.9999" : "more than 0.9999";
  return p.toFixed(4);
}

/** Decimals for a value of x: two, or more when sigma is small enough that two would blur it (F7). */
export function placesFor(sigma) {
  return Math.min(6, Math.max(2, Math.ceil(-Math.log10(sigma)) + 1));
}

/** Round z to two decimals the way a person does, not the way binary toFixed does (58.04 -> 1.01). */
export function round2(z) {
  const m = Math.round(Number((Math.abs(z) * 100).toPrecision(12))) / 100;
  return z < 0 ? -m : m;
}

export function fmtPercent(p) {
  const pct = p * 100;
  if (p > 0 && pct < 0.005) return "less than 0.01%";
  if (p < 1 && pct >= 99.995) return "more than 99.99%";
  return `${pct.toFixed(2)}%`;
}

/** 0.9 -> "90th", 0.975 -> "97.5th", 0.01 -> "1st". */
export function percentileWord(p) {
  const pct = Number((p * 100).toFixed(4));
  const text = fmt(pct, 4);
  if (!Number.isInteger(pct)) return `${text}th`;
  const mod100 = pct % 100;
  const mod10 = pct % 10;
  if (mod100 >= 11 && mod100 <= 13) return `${text}th`;
  return `${text}${mod10 === 1 ? "st" : mod10 === 2 ? "nd" : mod10 === 3 ? "rd" : "th"}`;
}

/** A known probability as the course writes it: 0.9 -> "0.90", 0.975 -> "0.975". */
export function fmtP(p) {
  return Number(p.toFixed(2)) === p ? p.toFixed(2) : fmt(p, 6);
}

// A number as R source: ASCII minus, and a probability keeps two places, as the R guide writes 0.90.
function rNum(value) {
  return String(value);
}
function rProb(p) {
  return Number(p.toFixed(2)) === p ? p.toFixed(2) : String(p);
}
function rComment(value) {
  if (value !== 0 && Math.abs(value) < 1e-6) return `# approximately ${value.toExponential(3)}`;
  return `# approximately ${Number(value.toFixed(6))}`;
}

// ------------------------------------------------------------------ input

/** A typed number, or why it is not one. */
export function parseNumber(text) {
  const raw = String(text ?? "").trim().replace(/−/g, "-");
  if (raw === "") return { ok: false, message: "Enter a number." };
  if (!/^[-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?$/i.test(raw)) return { ok: false, message: "That is not a number." };
  const value = Number(raw);
  if (!Number.isFinite(value)) return { ok: false, message: "Too large." };
  return { ok: true, value };
}

export const MIN_SIGMA = 0.0001;
export const MAX_SIGMA = 1e6;
export const MAX_MU = 1e6;
export const MAX_BOUND = 1e7;
export const MIN_P = 0.000001;

/** Check a whole question. Returns the values when valid, or one message per field that is not. */
export function validateQuestion(raw) {
  const messages = {};
  const values = {};
  const read = (field) => {
    const parsed = parseNumber(raw[field]);
    if (parsed.ok) values[field] = parsed.value;
    else messages[field] = parsed.message;
  };
  read("mu");
  read("sigma");
  if (values.mu !== undefined && Math.abs(values.mu) > MAX_MU) messages.mu = "Use a mean from −1,000,000 to 1,000,000.";
  if (values.sigma !== undefined && !(values.sigma >= MIN_SIGMA)) messages.sigma = "Use a σ of at least 0.0001.";
  if (values.sigma !== undefined && values.sigma > MAX_SIGMA) messages.sigma = "Use a σ of at most 1,000,000.";
  const bound = (name) => {
    read(name);
    if (values[name] !== undefined && Math.abs(values[name]) > MAX_BOUND) messages[name] = "Use a bound between −10,000,000 and 10,000,000.";
  };
  if (raw.mode === "area") {
    if (raw.region !== "right") bound("a");
    if (raw.region !== "left") bound("b");
    if ((raw.region === "between" || raw.region === "outside") && values.a !== undefined && values.b !== undefined
        && !(values.a < values.b)) {
      messages.b = "b must be greater than a.";
    }
  } else {
    read("p");
    if (values.p !== undefined && !(values.p >= MIN_P && values.p <= 1 - MIN_P)) {
      messages.p = "Use an area from 0.000001 to 0.999999.";
    }
  }
  const valid = Object.keys(messages).length === 0;
  return { valid, messages, values };
}

// ------------------------------------------------------------------ solving

const zOf = (x, mu, sigma) => (x - mu) / sigma;

/**
 * Everything the area mode shows. `area` is the region's probability; `between` and `outside`
 * are always both computed, from different tails, so the page can check that they add to 1.
 */
export function solveArea({ mu, sigma, region, a, b }) {
  if (!REGIONS.includes(region)) throw new RangeError(`Unknown region ${region}.`);
  const za = region === "right" ? null : zOf(a, mu, sigma);
  const zb = region === "left" ? null : zOf(b, mu, sigma);
  const lo = za ?? zb;
  const hi = zb ?? za;
  const lowerLo = Phi(lo);
  const upperHi = PhiUpper(hi);
  const between = region === "left" || region === "right" ? null : Phi(hi) - lowerLo;
  const outside = region === "left" || region === "right" ? null : lowerLo + upperHi;
  let area;
  if (region === "left") area = lowerLo;
  else if (region === "right") area = upperHi;
  else if (region === "between") area = between;
  else area = outside;
  return { kind: "area", mu, sigma, region, a, b, za, zb, area, between, outside };
}

/** Everything the value mode shows: z0 first, then x0 = mu + z0 sigma. */
export function solveValue({ mu, sigma, tail, p }) {
  if (tail !== "left" && tail !== "right") throw new RangeError(`Unknown tail ${tail}.`);
  const pLeft = tail === "left" ? p : 1 - p;
  const z0 = tail === "left" ? PhiInv(p) : -PhiInv(p);
  const x0 = mu + z0 * sigma;
  return { kind: "value", mu, sigma, tail, p, pLeft, z0, x0 };
}

const TOL_COMPLEMENT = 1e-12;
const TOL_INVERSE = 1e-9;

function check(condition, message) {
  if (!condition) throw new Error(`Invariant failed: ${message}`);
}

/** The Phi(z) + Phi(-z) = 1 and PhiInv(Phi(z)) = z checks, for one z. */
export function assertStandardAt(z) {
  const left = Phi(z);
  const mirror = Phi(-z);
  check(Math.abs(left + mirror - 1) <= TOL_COMPLEMENT, `Phi(${z}) + Phi(${-z}) is ${left + mirror}, not 1.`);
  // The round trip runs on the small tail, the only place Phi keeps full relative precision.
  const y = -Math.abs(z);
  if (y > -37) {
    const back = PhiInv(Phi(y));
    check(Math.abs(back - y) <= TOL_INVERSE, `PhiInv(Phi(${y})) returned ${back}.`);
  }
  return true;
}

export function assertArea(s) {
  check(Number.isFinite(s.area) && s.area >= 0 && s.area <= 1, `the area ${s.area} is not between 0 and 1.`);
  [s.za, s.zb].forEach((z) => { if (z !== null) assertStandardAt(z); });
  if (s.between !== null) {
    check(s.between >= 0 && s.outside >= 0, "between and outside must both be at least 0.");
    check(Math.abs(s.between + s.outside - 1) <= TOL_COMPLEMENT,
      `between (${s.between}) + outside (${s.outside}) is not 1.`);
  } else {
    const other = s.region === "left" ? PhiUpper(s.za) : Phi(s.zb);
    check(Math.abs(s.area + other - 1) <= TOL_COMPLEMENT, "a tail and its complement do not add to 1.");
  }
  return true;
}

export function assertValue(s) {
  check(s.p > 0 && s.p < 1, `p = ${s.p} is not strictly between 0 and 1.`);
  assertStandardAt(s.z0);
  const recovered = s.tail === "left" ? Phi(s.z0) : PhiUpper(s.z0);
  check(Math.abs(recovered - s.p) <= Math.max(1e-12, s.p * 1e-9), `the area beside z0 is ${recovered}, not ${s.p}.`);
  // x0 = mu + z0 sigma is rounded to double precision; allow that rounding, and no more.
  const slack = TOL_INVERSE * Math.max(1, Math.abs(s.z0)) + (4 * Number.EPSILON * Math.max(Math.abs(s.mu), Math.abs(s.x0))) / s.sigma;
  check(Math.abs((s.x0 - s.mu) / s.sigma - s.z0) <= slack, "x0 and z0 disagree about x0 = mu + z0 sigma.");
  check((s.z0 >= 0) === (s.pLeft >= 0.5), "a left area of at least 0.5 must give z0 of at least 0.");
  return true;
}

// ------------------------------------------------------------------ words

/** The event in the book's notation: P(42 < x < 62). */
export function eventText(region, a, b, endpoint = "strict") {
  const lt = endpoint === "inclusive" ? "≤" : "<";
  const gt = endpoint === "inclusive" ? "≥" : ">";
  if (region === "left") return `P(x ${lt} ${fmtX(a)})`;
  if (region === "right") return `P(x ${gt} ${fmtX(b)})`;
  if (region === "between") return `P(${fmtX(a)} ${lt} x ${lt} ${fmtX(b)})`;
  return `P(x ${lt} ${fmtX(a)} or x ${gt} ${fmtX(b)})`;
}

/** The endpoint note, with the student's own numbers. */
export function endpointNote(region, a, b) {
  const strict = eventText(region, a, b, "strict");
  const inclusive = eventText(region, a, b, "inclusive");
  const points = region === "left" ? fmtX(a) : region === "right" ? fmtX(b) : `${fmtX(a)} and ${fmtX(b)}`;
  const single = region === "left" || region === "right";
  return `For a continuous x, ${inclusive} = ${strict}: ${single ? "the single value" : "the single values"} ${points} ${single ? "has" : "have"} no area.`;
}

function signedTerm(value) {
  return value < 0 ? `(${fmtX(value)})` : fmtX(value);
}

/** z = (42 - 50)/8 = -1.00, with the student's numbers. */
export function zLine(x, mu, sigma, name = "z") {
  const z = zOf(x, mu, sigma);
  return `${name} = (${fmtX(x)} ${MINUS} ${signedTerm(mu)})/${fmtX(sigma)} = ${fixed(round2(z), 2)}`;
}

export function questionKey(q) {
  return q.mode === "area"
    ? ["area", q.mu, q.sigma, q.region, q.region === "right" ? "" : q.a, q.region === "left" ? "" : q.b].join("|")
    : ["value", q.mu, q.sigma, q.tail, q.p].join("|");
}

export function valueQuestionText(tail, p) {
  return tail === "left"
    ? `Find x₀ with P(x < x₀) = ${fmtP(p)}.`
    : `Find x₀ with P(x > x₀) = ${fmtP(p)}.`;
}

/** The headline answer, labelled as a probability or as a measurement. */
export function answerLines(s, endpoint, preset) {
  if (s.kind === "area") {
    const short = fmtProb(s.area, true);
    return {
      main: `${eventText(s.region, s.a, s.b, endpoint)} ${/^[<>]/.test(short) ? short : `= ${short}`}`,
      prob: fmtProb(s.area),
      label: "A probability: the shaded share of the total area. It has no units.",
    };
  }
  const units = preset && preset.unitWord ? ` ${preset.unitWord}` : "";
  const tailWords = s.tail === "left"
    ? `${fmtP(s.p)} of the area to its left`
    : `${fmtP(s.p)} of the area to its right`;
  return {
    main: `x₀ = ${fmt(s.x0, placesFor(s.sigma))}${units}`,
    prob: fmtP(s.p),
    label: `A measurement in the units of x, not a probability. It is the ${percentileWord(s.pLeft)} percentile: ${tailWords}.`,
  };
}

/** The standardizing lines: each bound's z, or z0 first and then x0 = mu + z0 sigma. */
export function workLines(s) {
  if (s.kind === "area") {
    const lines = [];
    if (s.za !== null) lines.push(`${zLine(s.a, s.mu, s.sigma)} for a`);
    if (s.zb !== null) lines.push(`${zLine(s.b, s.mu, s.sigma)} for b`);
    lines.push("A z-score counts standard deviations from the mean. It is not a probability.");
    return lines;
  }
  const side = s.tail === "left" ? "left" : "right";
  return [
    `z₀ = ${fixed(s.z0, 4)}: the z-score with ${fmtP(s.p)} of the area to its ${side}. It counts standard deviations, not probability.`,
    `x₀ = μ + z₀σ = ${fmtX(s.mu)} + ${s.z0 < 0 ? `(${fixed(s.z0, 4)})` : fixed(s.z0, 4)}(${fmtX(s.sigma)}) ≈ ${fmt(s.x0, placesFor(s.sigma))}`,
  ];
}

// ------------------------------------------------------------------ reading a printed table

// A printed table rounds z to two decimals and its entries to four. Work in whole ten-thousandths
// so the assembled answer is exact arithmetic on the printed entries, never a float artefact.
const toTable = (z) => round2(z) || 0;
const entryLeft = (zt) => Math.round(Phi(zt) * 10000);            // area to the left of zt
const entryZero = (zt) => Math.round((Phi(Math.abs(zt)) - 0.5) * 10000); // area between 0 and |zt|
const e4 = (units) => (units / 10000).toFixed(4);

function onTable(z) {
  const zt = toTable(z);
  return { zt, off: Math.abs(zt) > TABLE_MAX_Z };
}

/**
 * The same answer assembled from printed-table entries, in both table conventions. The textbook
 * reference material does not settle which one the course table uses, so both are shown and named.
 */
export function tableArea(s) {
  const bounds = [];
  if (s.za !== null) bounds.push(onTable(s.za));
  if (s.zb !== null) bounds.push(onTable(s.zb));
  const offTable = bounds.filter((b) => b.off).map((b) => fixed(b.zt, 2));
  const rounded = [s.za, s.zb].filter((z) => z !== null && Math.abs(round2(z) - z) > 1e-9);
  const L = (b) => (b.off ? (b.zt > 0 ? 10000 : 0) : entryLeft(b.zt));
  const A = (b) => (b.off ? 5000 : entryZero(b.zt));
  // Past the table there is no entry to quote; the value used is the end of the curve, and says so.
  const eL = (b) => `${e4(L(b))}${b.off ? " (end of table)" : ""}`;
  const eA = (b) => `${e4(A(b))}${b.off ? " (end of table)" : ""}`;
  const zs = (b) => fixed(b.zt, 2);
  let left;
  let zero;
  if (s.region === "left" || s.region === "right") {
    const b = bounds[0];
    if (s.region === "left") {
      left = { text: b.off ? `z = ${zs(b)} is past the end of the table, so use ${e4(L(b))}` : `the entry for z = ${zs(b)} is ${e4(L(b))}`, units: L(b) };
      zero = b.zt < 0
        ? { text: `0.5000 ${MINUS} ${eA(b)} = ${e4(5000 - A(b))}`, units: 5000 - A(b) }
        : { text: `0.5000 + ${eA(b)} = ${e4(5000 + A(b))}`, units: 5000 + A(b) };
    } else {
      left = { text: `1 ${MINUS} ${eL(b)} = ${e4(10000 - L(b))}`, units: 10000 - L(b) };
      zero = b.zt > 0
        ? { text: `0.5000 ${MINUS} ${eA(b)} = ${e4(5000 - A(b))}`, units: 5000 - A(b) }
        : { text: `0.5000 + ${eA(b)} = ${e4(5000 + A(b))}`, units: 5000 + A(b) };
    }
  } else {
    const [lo, hi] = bounds;
    const betweenLeft = L(hi) - L(lo);
    let betweenZero;
    let zeroText;
    if (lo.zt < 0 && hi.zt > 0) {
      betweenZero = A(lo) + A(hi);
      zeroText = `${eA(lo)} + ${eA(hi)}`;
    } else {
      betweenZero = Math.abs(A(hi) - A(lo));
      const [big, small] = A(hi) >= A(lo) ? [hi, lo] : [lo, hi];
      zeroText = `${eA(big)} ${MINUS} ${eA(small)}`;
    }
    if (s.region === "between") {
      left = { text: `${eL(hi)} ${MINUS} ${eL(lo)} = ${e4(betweenLeft)}`, units: betweenLeft };
      zero = { text: `${zeroText} = ${e4(betweenZero)}`, units: betweenZero };
    } else {
      const outLeft = L(lo) + (10000 - L(hi));
      left = { text: `${eL(lo)} + (1 ${MINUS} ${eL(hi)}) = ${e4(outLeft)}`, units: outLeft };
      zero = { text: `1 ${MINUS} (${zeroText}) = ${e4(10000 - betweenZero)}`, units: 10000 - betweenZero };
    }
  }
  const exactUnits = Math.round(s.area * 10000);
  let note;
  if (offTable.length) {
    const many = offTable.length > 1;
    note = `z = ${offTable.join(" and ")} ${many ? "are" : "is"} past the end of most printed tables, so the lines above treat ${many ? "them" : "it"} as the end of the curve.`;
  } else if (left.units === exactUnits && zero.units === exactUnits) {
    note = "Both table forms give the exact answer to four decimals here.";
  } else if (rounded.length) {
    const show = (z) => {
      for (const places of [4, 5, 6, 8]) if (fmt(z, places) !== fixed(round2(z), 2)) return fmt(z, places);
      return fmt(z, 10);
    };
    const reads = rounded.map((z) => `z = ${show(z)} as ${fixed(round2(z), 2)}`).join(" and ");
    note = `A table reads ${reads}, so it gives ${e4(left.units)}; the exact area is ${fmtProb(s.area)}.`;
  } else {
    note = `Every z here is on the table, but each entry is rounded to four decimals, so the table gives ${e4(left.units)}; the exact area is ${fmtProb(s.area)}.`;
  }
  return {
    zsUsed: bounds.map((b) => zs(b)),
    left: `Table of area to the left of z: ${left.text}.`,
    zero: `Table of area between 0 and z: ${zero.text}.`,
    leftUnits: left.units,
    zeroUnits: zero.units,
    differs: left.units !== exactUnits || zero.units !== exactUnits,
    note,
  };
}

// The rows whose printed entry is nearest `want`, keeping a tie between neighbouring rows
// (0.9495 and 0.9505 around 0.9500) instead of silently picking one of them.
function nearestRows(entry, want, from, to, target) {
  let best = [];
  for (let k = from; k <= to; k += 1) {
    const zt = k / 100;
    const d = Math.abs(entry(zt) - want);
    if (!best.length || d < best[0].d) best = [{ zt, d }];
    else if (d === best[0].d) best.push({ zt, d });
  }
  // Far in a tail several rows print the same entry; the table then only places z in a range.
  if (best.length > 2) {
    const zs = best.map((b) => b.zt).sort((u, v) => u - v);
    return { pick: [best[0]], tie: false, range: [zs[0], zs[zs.length - 1]], z: target };
  }
  best.sort((u, v) => Math.abs(u.zt - target) - Math.abs(v.zt - target));
  const pick = best.slice(0, 2).sort((u, v) => u.zt - v.zt);
  const tie = pick.length === 2 && Math.abs(pick[1].zt - pick[0].zt) < 0.015;
  return { pick: tie ? pick : [pick[0]], tie, z: tie ? (pick[0].zt + pick[1].zt) / 2 : pick[0].zt };
}

function nearestWords(entry, found) {
  if (found.range) {
    return `the rows from z = ${fixed(found.range[0], 2)} to ${fixed(found.range[1], 2)} all read ${e4(entry(found.pick[0].zt))}, so the table only places z₀ in that range`;
  }
  if (!found.tie) return `the nearest entry is ${e4(entry(found.pick[0].zt))}, at z = ${fixed(found.pick[0].zt, 2)}`;
  const [u, v] = found.pick;
  return `${e4(entry(u.zt))} (z = ${fixed(u.zt, 2)}) and ${e4(entry(v.zt))} (z = ${fixed(v.zt, 2)}) are equally close; use either, or their average, ${fixed(found.z, 3)}`;
}

/** Reading a table backward: find the entry nearest the known area, then read its z. */
export function tableValue(s) {
  const wantLeft = Math.round(s.pLeft * 10000);
  const wantZero = Math.abs(wantLeft - 5000);
  const upper = wantLeft >= 5000;
  const leftFound = nearestRows(entryLeft, wantLeft, -349, 349, s.z0);
  const zeroFound = nearestRows(entryZero, wantZero, 0, 349, Math.abs(s.z0));
  const conversion = s.tail === "right"
    ? `Area to the left: 1 ${MINUS} ${fmtP(s.p)} = ${fmtP(s.pLeft)}. `
    : "";
  const ztUse = leftFound.z;
  const zeroZ = upper ? zeroFound.z : -zeroFound.z;
  const threeDecimals = (z) => !Number.isInteger(Math.round(z * 1000) / 10);
  const zeroZText = threeDecimals(zeroFound.z) ? fixed(zeroZ, 3) : fixed(zeroZ, 2);
  const offTable = Math.abs(s.z0) > TABLE_MAX_Z;
  const xApprox = s.mu + ztUse * s.sigma;
  const places = Math.max(threeDecimals(ztUse) ? 3 : 2, placesFor(s.sigma));
  let zeroEnd;
  if (offTable || zeroFound.range) zeroEnd = "";
  else if (zeroZText === "0.00") zeroEnd = " So z₀ ≈ 0.00, which puts x₀ near the mean.";
  else zeroEnd = ` So z₀ ≈ ${zeroZText}${upper ? "" : ", negative because x₀ is below the mean"}.`;
  return {
    left: `${conversion}Table of area to the left of z: look for ${e4(wantLeft)} inside the table; ${offTable ? `a table that stops at z = ${fixed(upper ? TABLE_MAX_Z : -TABLE_MAX_Z, 2)} ends at ${e4(entryLeft(upper ? TABLE_MAX_Z : -TABLE_MAX_Z))}, and z₀ lies past it` : nearestWords(entryLeft, leftFound)}.`,
    zero: `Table of area between 0 and z: look for ${upper ? `${e4(wantLeft)} ${MINUS} 0.5000` : `0.5000 ${MINUS} ${e4(wantLeft)}`} = ${e4(wantZero)}; ${offTable ? `a table that stops at z = ${fixed(TABLE_MAX_Z, 2)} ends at ${e4(entryZero(TABLE_MAX_Z))}, and z₀ lies past it` : nearestWords(entryZero, zeroFound)}.${zeroEnd}`,
    ztUsed: ztUse,
    note: offTable
      ? `z₀ = ${fixed(s.z0, 4)} is past the end of most printed tables, so a table cannot give this value; use technology.`
      : leftFound.range
        ? `The table cannot pin z₀ down this far out; technology gives z₀ = ${fixed(s.z0, 4)} and x₀ ≈ ${fmt(s.x0, placesFor(s.sigma))}.`
        : `With the table's z, x₀ ≈ ${fmtX(s.mu)} + ${ztUse < 0 ? `(${fixed(ztUse, threeDecimals(ztUse) ? 3 : 2)})` : fixed(ztUse, threeDecimals(ztUse) ? 3 : 2)}(${fmtX(s.sigma)}) = ${fixed(xApprox, places)}, close to the exact ${fixed(s.x0, places)}.`,
  };
}

// ------------------------------------------------------------------ R

/** The base-R line that reproduces the current answer, in the R guide's style. */
export function rCode(s) {
  const args = `mean = ${rNum(s.mu)}, sd = ${rNum(s.sigma)}`;
  if (s.kind === "value") {
    const line = s.tail === "left"
      ? `qnorm(${rProb(s.p)}, ${args})`
      : `qnorm(${rProb(s.p)}, ${args}, lower.tail = FALSE)`;
    return `${line}\n${rComment(s.x0)}`;
  }
  const at = (x) => `pnorm(${rNum(x)}, ${args})`;
  const above = (x) => `pnorm(${rNum(x)}, ${args}, lower.tail = FALSE)`;
  let line;
  if (s.region === "left") line = at(s.a);
  else if (s.region === "right") line = above(s.b);
  else if (s.region === "between") line = `${at(s.b)} - ${at(s.a)}`;
  else line = `${at(s.a)} + ${above(s.b)}`;
  return `${line}\n${rComment(s.area)}`;
}

// ------------------------------------------------------------------ prediction feedback

export function parsePercentGuess(text) {
  const raw = String(text ?? "").trim().replace(/%$/, "").trim();
  const parsed = parseNumber(raw);
  if (!parsed.ok) return { ok: false, message: "Type a percent from 0 to 100, such as 70." };
  if (parsed.value < 0 || parsed.value > 100) return { ok: false, message: "A percent of the total area is from 0 to 100." };
  return { ok: true, value: parsed.value };
}

export function parseValueGuess(text) {
  const parsed = parseNumber(text);
  if (!parsed.ok) return { ok: false, message: "Type the value of x you expect, such as 60." };
  return parsed;
}

const pts = (d) => {
  const text = fmt(Math.abs(d), 2);
  return `${text} percentage ${text === "1" ? "point" : "points"}`;
};

/** The challenge k, if the region still is exactly mu - k sigma to mu + k sigma; otherwise null. */
export function activeChallenge(s, k) {
  if (!k || s.kind !== "area" || s.region !== "between") return null;
  return Math.abs(s.za + k) < 1e-6 && Math.abs(s.zb - k) < 1e-6 ? k : null;
}

/** Plain words comparing a prediction with the truth. `challenge` is 1, 2, 3 or null. */
export function guessFeedback(s, guess, challenge = null) {
  if (guess === null) return "You skipped the prediction. Predict the next one before you reveal it; a wrong guess teaches more than no guess.";
  if (s.kind === "area") {
    const truth = s.area * 100;
    const diff = truth - guess;
    let text;
    if (Math.abs(diff) < 0.5) text = `You predicted ${fmt(guess, 2)}%. The shaded area is ${fmtPercent(s.area)}: within half a percentage point.`;
    else {
      const lead = Math.abs(diff) <= 5 ? "Close. " : "";
      text = `${lead}You predicted ${fmt(guess, 2)}%. The shaded area is ${fmtPercent(s.area)}, ${pts(diff)} ${diff > 0 ? "more" : "less"} than your prediction.`;
    }
    const k = activeChallenge(s, challenge);
    if (k) {
      const rule = EMPIRICAL[k];
      text += ` The book rounds this to ${rule.book}%; the exact area within ${k} standard deviation${k === 1 ? "" : "s"} is ${fmtPercent(rule.exact)}.`;
    }
    return text;
  }
  const diff = s.x0 - guess;
  const places = placesFor(s.sigma);
  let text = `You predicted ${fmt(guess, places)}. The answer is x₀ = ${fmt(s.x0, places)}`;
  text += Math.abs(diff) < 0.5 * 10 ** -places ? ", the same at this precision." : `, ${fmt(Math.abs(diff), places)} ${diff > 0 ? "more" : "less"} than your prediction.`;
  const guessSide = Math.sign(guess - s.mu);
  const trueSide = Math.sign(s.x0 - s.mu);
  const printsAsMean = fmt(s.x0, places) === fmt(s.mu, places);
  if (!printsAsMean && guessSide !== 0 && trueSide !== 0 && guessSide !== trueSide) {
    text += ` Your prediction is ${guessSide < 0 ? "below" : "above"} the mean, ${fmt(s.mu, 4)}, but ${fmtP(s.pLeft)} of the area to the left of x₀ puts x₀ ${trueSide > 0 ? "above" : "below"} it.`;
  }
  return text;
}

export function staleFeedback(previousEvent) {
  return `Your prediction was for an earlier setting, ${previousEvent}. The answer shown is for the current setting. Press New prediction to predict it first.`;
}

// ------------------------------------------------------------------ the live description

/** "Shaded: the area between x = 42 and x = 62 (z = -1.00 to 1.50), 0.7745 of the total." */
export function describe(s, revealed) {
  if (s.kind === "area") {
    const xa = s.za !== null ? fmtX(s.a) : null;
    const xb = s.zb !== null ? fmtX(s.b) : null;
    let where;
    if (s.region === "left") where = `the area to the left of x = ${xa} (z = ${fixed(round2(s.za), 2)})`;
    else if (s.region === "right") where = `the area to the right of x = ${xb} (z = ${fixed(round2(s.zb), 2)})`;
    else if (s.region === "between") where = `the area between x = ${xa} and x = ${xb} (z = ${fixed(round2(s.za), 2)} to ${fixed(round2(s.zb), 2)})`;
    else where = `the two tails, left of x = ${xa} and right of x = ${xb} (z = ${fixed(round2(s.za), 2)} and ${fixed(round2(s.zb), 2)})`;
    return revealed
      ? `Shaded: ${where}, ${fmtProb(s.area)} of the total.`
      : `Marked, not yet shaded: ${where}. Predict its share of the total area, then reveal it.`;
  }
  const side = s.tail === "left" ? "left" : "right";
  return revealed
    ? `Shaded: the area to the ${side} of x₀ = ${fmt(s.x0, placesFor(s.sigma))} (z₀ = ${fixed(round2(s.z0), 2)}), ${fmtP(s.p)} of the total.`
    : `The area to the ${side} of x₀ is ${fmtP(s.p)}. Where x₀ falls stays hidden until you predict it or skip.`;
}

// ------------------------------------------------------------------ the chart

// Geometry in CSS pixels, so text keeps its size at every width. The curve is always drawn for
// z from -4 to 4: changing mu or sigma relabels the x axis, it never changes the picture.
export const CHART = Object.freeze({
  height: 236,
  left: 30,
  right: 14,
  legendY: 15,
  labelRows: [34, 50],
  peak: 64,
  base: 180,
  xRow: 199,
  zRow: 222,
  charPx: 7.3,
  gap: 8,
});

const textWidth = (text) => text.length * CHART.charPx;

export function chartModel(s, revealed, width) {
  const w = Math.max(260, Math.round(width));
  const plotLeft = CHART.left;
  const plotRight = w - CHART.right;
  const px = (z) => plotLeft + ((z + Z_VIEW) / (2 * Z_VIEW)) * (plotRight - plotLeft);
  const py = (z) => CHART.base - (dnorm(z) / dnorm(0)) * (CHART.base - CHART.peak);
  const clampZ = (z) => Math.max(-Z_VIEW, Math.min(Z_VIEW, z));

  const curvePoints = [];
  for (let i = 0; i <= 160; i += 1) {
    const z = -Z_VIEW + (i * 2 * Z_VIEW) / 160;
    curvePoints.push([px(z), py(z)]);
  }
  const areaPath = (z1, z2) => {
    const lo = clampZ(z1);
    const hi = clampZ(z2);
    if (hi <= lo) return null;
    const pts = [[px(lo), CHART.base]];
    const steps = Math.max(2, Math.ceil((hi - lo) / 0.05));
    for (let i = 0; i <= steps; i += 1) {
      const z = lo + ((hi - lo) * i) / steps;
      pts.push([px(z), py(z)]);
    }
    pts.push([px(hi), CHART.base]);
    return pts;
  };

  // Region(s) in z.
  let spans = [];
  let markers = [];
  if (s.kind === "area") {
    if (s.region === "left") spans = [[-Infinity, s.za]];
    else if (s.region === "right") spans = [[s.zb, Infinity]];
    else if (s.region === "between") spans = [[s.za, s.zb]];
    else spans = [[-Infinity, s.za], [s.zb, Infinity]];
    if (s.za !== null) markers.push({ name: "a", x: s.a, z: s.za, typed: true });
    if (s.zb !== null) markers.push({ name: "b", x: s.b, z: s.zb, typed: true });
  } else if (revealed) {
    spans = s.tail === "left" ? [[-Infinity, s.z0]] : [[s.z0, Infinity]];
    markers.push({ name: "x₀", x: s.x0, z: s.z0 });
  }
  const regions = spans.map(([z1, z2]) => areaPath(z1, z2)).filter(Boolean);

  // Axis ticks at z = -3..3; thin the labels when they would collide.
  const ks = [-3, -2, -1, 0, 1, 2, 3];
  const places = placesFor(s.sigma);
  const label = (k) => fmt(s.mu + k * s.sigma, places);
  const fits = (list) => list.every((k, i) => i === 0
    || px(k) - px(list[i - 1]) >= (Math.max(textWidth(label(k)), textWidth(fixed(k, 0))) + Math.max(textWidth(label(list[i - 1])), textWidth(fixed(list[i - 1], 0)))) / 2 + CHART.gap);
  const shown = fits(ks) ? ks : fits([-3, -1, 1, 3]) ? [-3, -1, 1, 3] : [-2, 0, 2];
  const ticks = ks.map((k) => ({
    k,
    x: px(k),
    xLabel: shown.includes(k) ? label(k) : null,
    zLabel: shown.includes(k) ? fixed(k, 0) : null,
  }));

  // Bound labels above the curve, on a second row when two would touch, kept inside the chart.
  const placed = markers.map((m) => {
    const off = Math.abs(m.z) > Z_VIEW;
    const value = m.typed ? fmtX(m.x) : fmt(m.x, places);
    const room = w - 8;
    const options = off
      ? [`${m.name} = ${value} (z = ${fixed(round2(m.z), 2)}, off the chart)`, `${m.name} = ${value} (off the chart)`, `${m.name} is off the chart`]
      : [`${m.name} = ${value}`, m.name];
    const text = options.find((t) => textWidth(t) <= room && !(off && Math.abs(m.z) >= 100 && t.includes("z ="))) || options[options.length - 1];
    const cx = px(clampZ(m.z));
    const half = textWidth(text) / 2;
    const tx = Math.min(w - 4 - half, Math.max(4 + half, cx));
    return { ...m, off, text, cx, tx, half, row: 0 };
  });
  for (let i = 1; i < placed.length; i += 1) {
    const prev = placed[i - 1];
    const cur = placed[i];
    if (cur.tx - cur.half < prev.tx + prev.half + CHART.gap) cur.row = prev.row === 0 ? 1 : 0;
  }
  const bounds = placed.map((m) => ({
    name: m.name,
    x: m.cx,
    top: CHART.labelRows[m.row] + 5,
    label: { text: m.text, x: m.tx, y: CHART.labelRows[m.row] },
    off: m.off,
  }));

  const legend = s.kind === "area"
    ? (revealed ? `Shaded area: ${fmtProb(s.area, true)}` : "Area hidden until you predict")
    : (revealed ? `Shaded area: ${fmtP(s.p)}` : "x₀ hidden until you predict");
  return {
    width: w,
    height: CHART.height,
    curve: curvePoints,
    regions,
    revealed,
    ticks,
    bounds,
    legend: { text: legend, x: plotLeft + (revealed ? 22 : 0), y: CHART.legendY, swatch: revealed },
    axisNames: [{ text: "x", y: CHART.xRow }, { text: "z", y: CHART.zRow }],
    plotLeft,
    plotRight,
  };
}

/** The chart's text alternative: what the two axes say, which the caption does not repeat. */
export function chartDescription(s) {
  const places = placesFor(s.sigma);
  const xs = [-3, -2, -1, 0, 1, 2, 3].map((k) => fmt(s.mu + k * s.sigma, places)).join(", ");
  return `The curve is drawn from z = ${MINUS}4 to 4. The x axis values ${xs} sit directly over z = ${MINUS}3, ${MINUS}2, ${MINUS}1, 0, 1, 2 and 3.`;
}

/** Text for the live region, with the symbols some screen readers skip spelled out. */
export function spoken(text) {
  return text
    .replace(/ ≤ /g, " less than or equal to ")
    .replace(/ ≥ /g, " greater than or equal to ")
    .replace(/ < /g, " less than ")
    .replace(/ > /g, " greater than ")
    .replace(/ ≈ /g, " approximately ");
}

/** The line under the examples: the loaded example, or the student's own model once they edit it. */
export function contextLine(preset, custom) {
  if (custom) return "Your own model: x is normal with the μ and σ below.";
  return `${preset.label}: x is ${preset.what}${preset.unitWord ? `, in ${preset.unitWord}` : ""}.`;
}

/** Label boxes for the tests: every text item's horizontal extent and row. */
export function labelBoxes(model) {
  const boxes = [];
  model.ticks.forEach((t) => {
    if (t.xLabel) boxes.push({ text: t.xLabel, x0: t.x - textWidth(t.xLabel) / 2, x1: t.x + textWidth(t.xLabel) / 2, y: CHART.xRow });
    if (t.zLabel) boxes.push({ text: t.zLabel, x0: t.x - textWidth(t.zLabel) / 2, x1: t.x + textWidth(t.zLabel) / 2, y: CHART.zRow });
  });
  model.bounds.forEach((b) => boxes.push({ text: b.label.text, x0: b.label.x - textWidth(b.label.text) / 2, x1: b.label.x + textWidth(b.label.text) / 2, y: b.label.y }));
  boxes.push({ text: model.legend.text, x0: model.legend.x, x1: model.legend.x + textWidth(model.legend.text), y: model.legend.y });
  return boxes;
}
