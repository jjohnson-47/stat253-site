// Normal Approximation to the Binomial: pure logic. No DOM access, no network, no randomness.
//
// Notation follows the textbook (McClave & Sincich) and the Chapter 5 reading guide: the count is
// lower-case x, events are written P(x <= a), P(x >= a), P(a <= x <= b) and P(x = a), the normal
// model has mu = np and sigma = sqrt(npq) with q = 1 - p, and the book's check is that mu - 3 sigma
// and mu + 3 sigma both lie within 0 to n.
//
// The page calls assertModel and assertAnswer on every repaint, so a broken invariant throws
// instead of drawing a wrong answer.

// ------------------------------------------------------------------ the standard normal
// The same Cody rational approximations as section-5-3-normal-explorer/core.js, copied because
// each asset is published on its own. tests/section-5-5-binomial-normal.test.mjs checks that the
// two copies agree to the last bit.

const SQRT_32 = 5.656854249492380195206754896838;
const ONE_OVER_SQRT_2PI = 0.398942280401432677939946059934;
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
  return z > 0 ? { lower: 1 - tail, upper: tail } : { lower: tail, upper: 1 - tail };
}

export const Phi = (z) => normalTails(z).lower;
export const PhiUpper = (z) => normalTails(z).upper;
export const dnorm = (z) => ONE_OVER_SQRT_2PI * Math.exp(-0.5 * z * z);

// ------------------------------------------------------------------ the binomial, in log space

export const MAX_N = 500;
export const MIN_P = 0.0001;

// log(k!) for k = 0..MAX_N, by summing logs once. The stored values reach about 2,600 at MAX_N,
// where a double's spacing is about 4.5e-13, so a pmf value is good to roughly 1e-12 relative:
// eight orders past the four decimals the page shows, and inside the brief's 1e-9 total check.
const LOG_FACTORIAL = (() => {
  const table = new Float64Array(MAX_N + 1);
  for (let k = 1; k <= MAX_N; k += 1) table[k] = table[k - 1] + Math.log(k);
  return table;
})();

export function logChoose(n, k) {
  return LOG_FACTORIAL[n] - LOG_FACTORIAL[k] - LOG_FACTORIAL[n - k];
}

/** Every p(x) for x = 0..n, each computed as exp(log C(n,x) + x log p + (n - x) log q). */
export function binomialPmf(n, p) {
  if (!Number.isInteger(n) || n < 1 || n > MAX_N) throw new RangeError(`n must be a whole number from 1 to ${MAX_N}.`);
  if (!(p > 0 && p < 1)) throw new RangeError("p must be strictly between 0 and 1.");
  const logP = Math.log(p);
  const logQ = Math.log1p(-p);
  const pmf = new Float64Array(n + 1);
  for (let x = 0; x <= n; x += 1) pmf[x] = Math.exp(logChoose(n, x) + x * logP + (n - x) * logQ);
  return pmf;
}

// ------------------------------------------------------------------ course facts

export const EVENTS = Object.freeze(["le", "ge", "between", "eq"]);
export const EVENT_LABELS = Object.freeze({ le: "x ≤ a", ge: "x ≥ a", between: "a ≤ x ≤ b", eq: "x = a" });

// The two Week 6 examples (reading guide 5.5 and the Section 5.5 page) and the reading guide's
// "can you use the approximation?" check, which must fail.
export const PRESETS = Object.freeze({
  coin: Object.freeze({ id: "coin", label: "Fair coin", what: "heads in 100 tosses of a fair coin", n: 100, p: 0.5, event: "ge", a: 60, b: 60 }),
  week6: Object.freeze({ id: "week6", label: "Week 6 page example", what: "successes in 100 trials with p = 0.4", n: 100, p: 0.4, event: "between", a: 35, b: 45 }),
  skewed: Object.freeze({ id: "skewed", label: "Too skewed", what: "successes in 20 trials with p = 0.05", n: 20, p: 0.05, event: "eq", a: 0, b: 0 }),
});

// ------------------------------------------------------------------ formatting

const MINUS = "−";

export function fmt(value, places = 2) {
  if (!Number.isFinite(value)) throw new RangeError("fmt needs a finite number.");
  let text = value.toFixed(places);
  if (text.includes(".")) text = text.replace(/0+$/, "").replace(/\.$/, "");
  if (/^-0$/.test(text)) text = "0";
  return text.replace(/^-/, MINUS);
}

export function fixed(value, places) {
  let text = value.toFixed(places);
  if (/^-0(\.0+)?$/.test(text)) text = text.slice(1);
  return text.replace(/^-/, MINUS);
}

export function fmtProb(p, short = false) {
  if (p > 0 && p < 0.00005) return short ? "< 0.0001" : "less than 0.0001";
  if (p < 1 && p >= 0.99995) return short ? "> 0.9999" : "more than 0.9999";
  return p.toFixed(4);
}

/** A boundary such as 59.5 or 60, with a real minus sign. */
const bnd = (v) => fmt(v, 1);

// ------------------------------------------------------------------ input

export function parseNumber(text) {
  const raw = String(text ?? "").trim().replace(/−/g, "-");
  if (raw === "") return { ok: false, message: "Enter a number." };
  if (!/^[-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?$/i.test(raw)) return { ok: false, message: "That is not a number." };
  const value = Number(raw);
  if (!Number.isFinite(value)) return { ok: false, message: "Too large." };
  return { ok: true, value };
}

/** Check a whole question: n, p, the event and its bounds. */
export function validateQuestion(raw) {
  const messages = {};
  const values = {};
  const n = parseNumber(raw.n);
  if (!n.ok) messages.n = n.message;
  else if (!Number.isInteger(n.value) || n.value < 1 || n.value > MAX_N) messages.n = `Use a whole number from 1 to ${MAX_N}.`;
  else values.n = n.value;
  const p = parseNumber(raw.p);
  if (!p.ok) messages.p = p.message;
  else if (!(p.value >= MIN_P && p.value <= 1 - MIN_P)) messages.p = "Use a p from 0.0001 to 0.9999.";
  else values.p = p.value;
  const bound = (name) => {
    const parsed = parseNumber(raw[name]);
    if (!parsed.ok) { messages[name] = parsed.message; return; }
    if (!Number.isInteger(parsed.value)) { messages[name] = "A count is a whole number."; return; }
    if (values.n !== undefined && (parsed.value < 0 || parsed.value > values.n)) { messages[name] = `Use a count from 0 to ${values.n}.`; return; }
    values[name] = parsed.value;
  };
  bound("a");
  if (raw.event === "between") {
    bound("b");
    if (values.a !== undefined && values.b !== undefined && values.b <= values.a) messages.b = "b must be greater than a.";
  }
  return { valid: Object.keys(messages).length === 0, messages, values };
}

// ------------------------------------------------------------------ solving

/** The binomial model, its normal twin, and the book's three-standard-deviation check. */
export function solveModel(n, p) {
  const pmf = binomialPmf(n, p);
  const mu = n * p;
  const sigma = Math.sqrt(n * p * (1 - p));
  // np = 9q makes mu - 3 sigma exactly 0 (n = 36, p = 0.2); floating point can land a hair below.
  // Snap within 1e-9 so the book's inclusive check does not flip on rounding.
  const tol = 1e-9 * Math.max(1, n);
  let lo3 = mu - 3 * sigma;
  let hi3 = mu + 3 * sigma;
  if (Math.abs(lo3) <= tol) lo3 = 0;
  if (Math.abs(hi3 - n) <= tol) hi3 = n;
  let total = 0;
  let mean = 0;
  let second = 0;
  for (let x = 0; x <= n; x += 1) {
    total += pmf[x];
    mean += x * pmf[x];
    second += x * x * pmf[x];
  }
  return { n, p, pmf, mu, sigma, lo3, hi3, inside: lo3 >= 0 && hi3 <= n, total, mean, variance: second - mean * mean };
}

/** The count bars an event names, as an inclusive range [first, last]. */
export function eventBars(event, a, b, n) {
  if (event === "le") return [0, a];
  if (event === "ge") return [a, n];
  if (event === "between") return [a, b];
  return [a, a];
}

/** The continuity-corrected boundaries: which side of a bar the normal area starts or stops at. */
export function correctedBounds(event, a, b) {
  if (event === "le") return { lower: null, upper: a + 0.5 };
  if (event === "ge") return { lower: a - 0.5, upper: null };
  if (event === "between") return { lower: a - 0.5, upper: b + 0.5 };
  return { lower: a - 0.5, upper: a + 0.5 };
}

/** Normal area between two boundaries (null for an open end), using the tail that keeps precision. */
export function normalArea(lower, upper, mu, sigma) {
  const zl = lower === null ? null : (lower - mu) / sigma;
  const zu = upper === null ? null : (upper - mu) / sigma;
  if (zl === null) return Phi(zu);
  if (zu === null) return PhiUpper(zl);
  return zl >= 0 ? PhiUpper(zl) - PhiUpper(zu) : Phi(zu) - Phi(zl);
}

export function solveEvent(model, event, a, b) {
  if (!EVENTS.includes(event)) throw new RangeError(`Unknown event ${event}.`);
  const [first, last] = eventBars(event, a, b, model.n);
  let exact = 0;
  for (let x = first; x <= last; x += 1) exact += model.pmf[x];
  // The same probability read off the other bars, so the page can check that the two add to 1.
  let complement = 0;
  for (let x = 0; x <= model.n; x += 1) if (x < first || x > last) complement += model.pmf[x];
  // A certain event has probability exactly 1; the summed pmf can miss by ~1e-12 either way.
  if (first === 0 && last === model.n) exact = 1;
  exact = Math.min(1, exact);
  const bounds = correctedBounds(event, a, b);
  const approx = normalArea(bounds.lower, bounds.upper, model.mu, model.sigma);
  const z = {
    lower: bounds.lower === null ? null : (bounds.lower - model.mu) / model.sigma,
    upper: bounds.upper === null ? null : (bounds.upper - model.mu) / model.sigma,
  };
  return { event, a, b, first, last, exact, complement, bounds, z, approx, difference: approx - exact };
}

function check(condition, message) {
  if (!condition) throw new Error(`Invariant failed: ${message}`);
}

/** The pmf sums to 1 within 1e-9, and its mean and variance are np and npq. */
export function assertModel(m) {
  check(Math.abs(m.total - 1) <= 1e-9, `the binomial probabilities add to ${m.total}, not 1.`);
  check(m.pmf.every((v) => v >= 0 && v <= 1), "a binomial probability is outside 0 to 1.");
  check(Math.abs(m.mean - m.mu) <= 1e-9 * Math.max(1, m.mu), `the pmf's mean ${m.mean} is not np = ${m.mu}.`);
  check(Math.abs(m.variance - m.sigma * m.sigma) <= 1e-7 * Math.max(1, m.sigma * m.sigma), "the pmf's variance is not npq.");
  check(m.inside === (m.lo3 >= 0 && m.hi3 <= m.n), "the three-standard-deviation verdict disagrees with its interval.");
  return true;
}

export function assertAnswer(model, s) {
  check(s.exact >= 0 && s.exact <= 1, `the exact probability ${s.exact} is not between 0 and 1.`);
  check(s.approx >= 0 && s.approx <= 1, `the normal approximation ${s.approx} is not between 0 and 1.`);
  check(Math.abs(s.exact + s.complement - 1) <= 1e-9, "the event's bars and the other bars do not add to 1.");
  const expected = correctedBounds(s.event, s.a, s.b);
  check(expected.lower === s.bounds.lower && expected.upper === s.bounds.upper, "the corrected boundaries are not a ± 0.5.");
  if (s.bounds.lower !== null) check(s.bounds.lower === s.first - 0.5, "the lower boundary is not the left edge of the first bar.");
  if (s.bounds.upper !== null) check(s.bounds.upper === s.last + 0.5, "the upper boundary is not the right edge of the last bar.");
  check(Math.abs(s.difference - (s.approx - s.exact)) <= 1e-15, "the difference is not approximation minus exact.");
  return true;
}

// ------------------------------------------------------------------ words

export function eventText(event, a, b) {
  if (event === "le") return `P(x ≤ ${a})`;
  if (event === "ge") return `P(x ≥ ${a})`;
  if (event === "between") return `P(${a} ≤ x ≤ ${b})`;
  return `P(x = ${a})`;
}

/** The normal area that approximates the event, in the reading guide's words. */
export function normalEventText(s) {
  const { lower, upper } = s.bounds;
  if (lower === null) return `the normal area below ${bnd(upper)}`;
  if (upper === null) return `the normal area above ${bnd(lower)}`;
  return `the normal area from ${bnd(lower)} to ${bnd(upper)}`;
}

const eq = (v, places) => (Math.abs(v - Number(v.toFixed(places))) < 1e-12 ? "=" : "≈");

export function modelLine(m) {
  const npq = m.n * m.p * (1 - m.p);
  return `μ = np ${eq(m.mu, 4)} ${fmt(m.mu, 4)} and σ = √(npq) ${eq(npq, 4)} √(${fmt(npq, 4)}) ${eq(m.sigma, 3)} ${fmt(m.sigma, 3)}.`;
}

/** mu - 3 sigma or mu + 3 sigma, with a third decimal when two would print the boundary it crosses. */
export function endText(v, n) {
  if (v < 0 && fixed(v, 2) === "0.00") return fixed(v, 3);
  if (v > n && fixed(v, 2) === `${n}.00`) return fixed(v, 3);
  return fixed(v, 2);
}

/** The book's verdict, with the interval's numbers. */
export function verdict(m) {
  const interval = `μ − 3σ = ${endText(m.lo3, m.n)} and μ + 3σ = ${endText(m.hi3, m.n)}`;
  if (m.inside) return { ok: true, text: `${interval}. Both lie within 0 to ${m.n}, so the book's check says the normal approximation is reasonable.` };
  const where = m.lo3 < 0 && m.hi3 > m.n ? `below 0 and above ${m.n}` : m.lo3 < 0 ? "below 0" : `above ${m.n}`;
  return { ok: false, text: `${interval}. The interval reaches ${where}, so the book's check fails: use the binomial distribution itself.` };
}

/** The three boundary choices a student predicts from, for each boundary the event has. */
export function boundaryChoices(s) {
  const out = [];
  const choicesFor = (count) => [count - 0.5, count, count + 0.5];
  if (s.bounds.lower !== null) out.push({ side: "lower", count: s.first, choices: choicesFor(s.first), correct: s.bounds.lower });
  if (s.bounds.upper !== null) out.push({ side: "upper", count: s.last, choices: choicesFor(s.last), correct: s.bounds.upper });
  return out;
}

export function boundaryQuestion(side, count) {
  return side === "lower"
    ? `Where should the normal area start, for the bar at ${count}?`
    : `Where should the normal area stop, for the bar at ${count}?`;
}

/** Feedback for each predicted boundary, with what a wrong choice would have cost. */
export function boundaryFeedback(model, s, picks) {
  if (!picks) return "You skipped the prediction. Next time, pick the boundary first: it is the step students most often get wrong.";
  const parts = [];
  const asked = boundaryChoices(s);
  // With both boundaries wrong, a one-boundary "gives" figure is not what the student's pair gives.
  const wrongBoth = asked.length === 2 && asked.every((q) => picks[q.side] !== q.correct);
  for (const q of asked) {
    const pick = picks[q.side];
    const name = q.side === "lower" ? "Lower" : "Upper";
    const why = `The bar for ${q.count} covers ${bnd(q.count - 0.5)} to ${bnd(q.count + 0.5)}, and the event includes all of it.`;
    if (pick === q.correct) parts.push(`${name} boundary ${bnd(pick)}: right. ${why}`);
    else {
      // Every wrong choice here sits inside the correct edge, so it cuts part of the event away.
      const wrongBounds = { ...s.bounds, [q.side]: pick };
      const wrong = normalArea(wrongBounds.lower, wrongBounds.upper, model.mu, model.sigma);
      const cost = wrongBoth ? "" : ` and gives ${fmtProb(wrong)}`;
      parts.push(`${name} boundary ${bnd(pick)}: not quite. ${why} ${q.side === "lower" ? "Start" : "Stop"} at ${bnd(q.correct)}; ${bnd(pick)} leaves out ${pick === q.count ? "half of that bar" : "the whole bar"}${cost}.`);
    }
  }
  if (wrongBoth) {
    const lo = picks.lower;
    const hi = picks.upper;
    if (lo === hi) parts.push(`Together, your boundaries give 0: a single point has no area under a curve.`);
    else if (lo > hi) parts.push(`Together, your boundaries run backwards, from ${bnd(lo)} down to ${bnd(hi)}.`);
    else parts.push(`Together, your boundaries give ${fmtProb(normalArea(lo, hi, model.mu, model.sigma))}.`);
  }
  return parts.join(" ");
}

/** Side by side: approximation, exact, and the difference in plain words. */
export function comparison(s) {
  const d = s.difference;
  const size = Math.abs(d);
  const words = size < 5e-7
    ? "The two agree to six decimals here, but the approximation is still an approximation."
    : `The approximation is ${fixed(size, 6)} ${d > 0 ? "higher" : "lower"} than the exact probability.`;
  const t = fixed(size, 6);
  return { approx: fmtProb(s.approx, true), exact: fmtProb(s.exact, true), difference: t === "0.000000" ? t : `${d < 0 ? MINUS : "+"}${t}`, words };
}

export function zLines(model, s) {
  const lines = [];
  const one = (v, name) => `z = (${bnd(v)} ${MINUS} ${fmt(model.mu, 4)})/${fmt(model.sigma, 3)} = ${fixed((v - model.mu) / model.sigma, 2)} for the ${name} boundary`;
  if (s.bounds.lower !== null) lines.push(one(s.bounds.lower, "lower"));
  if (s.bounds.upper !== null) lines.push(one(s.bounds.upper, "upper"));
  return lines;
}

// ------------------------------------------------------------------ R

const rNum = (v) => String(v);
const rComment = (v) => (v !== 0 && Math.abs(v) < 1e-6 ? v.toExponential(3) : String(Number(v.toFixed(6))));

/** The R guide's own shape: set n and p, then the approximation and the exact probability. */
export function rCode(model, s) {
  const setup = `n <- ${rNum(model.n)}; p <- ${rNum(model.p)}; mu <- n * p; sigma <- sqrt(n * p * (1 - p))`;
  const { lower, upper } = s.bounds;
  let approx;
  if (lower === null) approx = `pnorm(${rNum(upper)}, mu, sigma)`;
  else if (upper === null) approx = `pnorm(${rNum(lower)}, mu, sigma, lower.tail = FALSE)`;
  else approx = `pnorm(${rNum(upper)}, mu, sigma) - pnorm(${rNum(lower)}, mu, sigma)`;
  let exact;
  if (s.event === "le") exact = `pbinom(${s.a}, size = n, prob = p)`;
  else if (s.event === "ge") exact = s.a === 0 ? "1" : `pbinom(${s.a - 1}, size = n, prob = p, lower.tail = FALSE)`;
  else if (s.event === "between") exact = s.a === 0 ? `pbinom(${s.b}, size = n, prob = p)` : `pbinom(${s.b}, size = n, prob = p) - pbinom(${s.a - 1}, size = n, prob = p)`;
  else exact = `dbinom(${s.a}, size = n, prob = p)`;
  return `${setup}\n${approx}\n# normal approximation: ${rComment(s.approx)}\n${exact}\n# exact probability: ${rComment(s.exact)}`;
}

// ------------------------------------------------------------------ the live description

export function describe(model, s, revealed) {
  const bars = s.first === s.last ? `the bar at ${s.first}` : `the bars from ${s.first} to ${s.last}`;
  const base = `Binomial bars for n = ${model.n} and p = ${fmt(model.p, 8)}, with the normal curve for μ = ${fmt(model.mu, 4)} and σ = ${fmt(model.sigma, 3)} drawn over them. The event ${eventText(s.event, s.a, s.b)} is ${bars}.`;
  const those = s.first === s.last ? "That bar is" : "Those bars are";
  if (!revealed) return `${base} ${those} marked. Predict where the normal area should start or stop, then reveal it.`;
  return `${base} Shaded: ${s.first === s.last ? "that bar" : "those bars"}, exact probability ${fmtProb(s.exact)}. Dashed line${s.bounds.lower !== null && s.bounds.upper !== null ? "s" : ""}: ${normalEventText(s)}, ${fmtProb(s.approx)}.`;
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

/** The line under the examples: the loaded example, or the student's own count once edited. */
export function contextLine(preset, custom) {
  if (custom) return "Your own count: x is binomial with the n and p below.";
  return `${preset.label}: x counts ${preset.what}.`;
}

/** The headline: the event, the normal area that stands in for it, and its value. */
export function headline(s) {
  const short = fmtProb(s.approx, true);
  return `${eventText(s.event, s.a, s.b)} ≈ ${normalEventText(s)} ${/^[<>]/.test(short) ? short : `= ${short}`}`;
}

/** The strip's text alternative: what is drawn, not a repeat of the verdict printed above it. */
export function stripDescription(m) {
  const where = m.lo3 < 0 && m.hi3 > m.n ? "past both ends" : m.lo3 < 0 ? "past 0" : m.hi3 > m.n ? `past ${m.n}` : null;
  return `A line for the possible counts, 0 to ${m.n}, with a bar from μ − 3σ = ${endText(m.lo3, m.n)} to μ + 3σ = ${endText(m.hi3, m.n)}. ${where ? `The bar runs ${where}; that part is hatched.` : "The bar lies inside the line."}`;
}

/** The chart's text alternative: its structure, which the visible caption does not give. */
export function chartDescription(model, s) {
  const { lo, hi } = chartWindow(model, s);
  let mode = lo;
  for (let x = lo; x <= hi; x += 1) if (model.pmf[x] > model.pmf[mode]) mode = x;
  return `Bars for x = ${lo} to ${hi}, one per count; the tallest is at x = ${mode}, with probability ${fmtProb(model.pmf[mode])}. The normal curve peaks at μ = ${fmt(model.mu, 4)}.`;
}

// ------------------------------------------------------------------ the charts

export const CHART = Object.freeze({ height: 250, left: 44, right: 12, legendY: 15, labelRows: [34, 48], top: 58, base: 214, labelY: 232, charPx: 7.3, gap: 8 });
export const STRIP = Object.freeze({ height: 66, left: 12, right: 12, axisY: 30, labelRows: [16, 56], charPx: 7.3, gap: 8 });

const textWidth = (text) => text.length * CHART.charPx;
const niceStep = (span, target) => {
  const raw = span / Math.max(1, target);
  const mag = 10 ** Math.floor(Math.log10(raw));
  for (const m of [1, 2, 5, 10]) if (m * mag >= raw) return m * mag;
  return 10 * mag;
};

/** Which counts to draw: the middle of the distribution, the event, and 0 or n when the check fails. */
export function chartWindow(model, s) {
  let lo = Math.max(0, Math.floor(model.mu - 4 * model.sigma));
  let hi = Math.min(model.n, Math.ceil(model.mu + 4 * model.sigma));
  if (model.lo3 < 0) lo = 0;
  if (model.hi3 > model.n) hi = model.n;
  // Keep the event's named bounds on the chart. Not its far end: P(x <= a) runs down to 0, and
  // drawing every bar from 0 would squeeze the part of the distribution that matters.
  const named = s.event === "between" ? [s.a, s.b] : [s.a];
  lo = Math.min(lo, ...named);
  hi = Math.max(hi, ...named);
  // Keep at least eleven bars when n allows, so a tiny sigma does not draw one fat bar.
  while (hi - lo < 10 && (lo > 0 || hi < model.n)) {
    if (lo > 0) lo -= 1;
    if (hi - lo < 10 && hi < model.n) hi += 1;
  }
  return { lo, hi };
}

export function chartModel(model, s, revealed, width) {
  const w = Math.max(260, Math.round(width));
  const { lo, hi } = chartWindow(model, s);
  const x0 = lo - 0.5;
  const x1 = hi + 0.5;
  const px = (x) => CHART.left + ((x - x0) / (x1 - x0)) * (w - CHART.left - CHART.right);
  const density = (x) => dnorm((x - model.mu) / model.sigma) / model.sigma;
  let yMax = 0;
  for (let x = lo; x <= hi; x += 1) yMax = Math.max(yMax, model.pmf[x]);
  yMax = Math.max(yMax, density(Math.min(Math.max(model.mu, x0), x1)));
  const yStep = niceStep(yMax, 3);
  const yTop = Math.ceil(yMax / yStep - 1e-9) * yStep;
  const py = (v) => CHART.base - (v / yTop) * (CHART.base - CHART.top);

  const bars = [];
  for (let x = lo; x <= hi; x += 1) {
    bars.push({ x, left: px(x - 0.5), right: px(x + 0.5), top: py(model.pmf[x]), inEvent: x >= s.first && x <= s.last });
  }
  const curve = [];
  const steps = 200;
  for (let i = 0; i <= steps; i += 1) {
    const x = x0 + ((x1 - x0) * i) / steps;
    curve.push([px(x), py(density(x))]);
  }
  let xStep = Math.max(1, niceStep(hi - lo + 1, Math.max(2, Math.floor((w - CHART.left - CHART.right) / 60))));
  const ticksFor = (step) => {
    const out = [];
    for (let x = Math.ceil(lo / step) * step; x <= hi; x += step) out.push({ x: px(x), label: String(x) });
    return out;
  };
  let xTicks = ticksFor(xStep);
  for (const smaller of [10, 5, 2, 1]) {
    if (xTicks.length >= 2 || smaller >= xStep) continue;
    xStep = smaller;
    xTicks = ticksFor(xStep);
  }
  const yTicks = [0, yStep, 2 * yStep, 3 * yStep].filter((v) => v <= yTop + 1e-12).map((v) => ({ y: py(v), label: v === 0 ? "0" : Number(v.toPrecision(3)).toString() }));

  // Boundary labels hang outward from their lines (lower to the left, upper to the right), so the
  // two cannot meet; a label pushed back inside at a chart edge takes the second row if it must.
  const lines = [];
  if (revealed) {
    for (const side of ["lower", "upper"]) {
      const v = s.bounds[side];
      if (v === null) continue;
      const text = bnd(v);
      const wText = textWidth(text);
      const cx = Math.min(Math.max(px(v), CHART.left), w - CHART.right);
      let x0 = side === "lower" ? cx - 4 - wText : cx + 4;
      x0 = Math.min(Math.max(x0, 4), w - 4 - wText);
      lines.push({ side, value: v, x: cx, label: { text, x: x0 + wText / 2, x0, x1: x0 + wText, y: CHART.labelRows[0] } });
    }
    if (lines.length === 2 && lines[1].label.x0 < lines[0].label.x1 + CHART.gap) lines[1].label.y = CHART.labelRows[1];
  }
  const legend = revealed
    ? `Hatched bars: exact ${fmtProb(s.exact, true)}`
    : "Marked: the event's bars";
  // A band behind the event's bars, so a tail with tiny bars is still visible before the reveal.
  const eventBars = bars.filter((b) => b.inEvent);
  const band = eventBars.length ? { x1: Math.min(...eventBars.map((b) => b.left)), x2: Math.max(...eventBars.map((b) => b.right)), top: CHART.top - 4 } : null;
  const outline = [];
  if (bars.length) {
    outline.push([bars[0].left, CHART.base]);
    bars.forEach((b) => { outline.push([b.left, b.top], [b.right, b.top]); });
    outline.push([bars[bars.length - 1].right, CHART.base]);
  }
  return { width: w, height: CHART.height, bars, curve, xTicks, yTicks, lines, band, outline, legend: { text: legend, x: 26, y: CHART.legendY, swatch: revealed ? "hatch" : "dots" }, lo, hi };
}

/** The condition strip: 0 to n on one line, and the mu +/- 3 sigma interval against it. */
export function stripModel(model, width) {
  const w = Math.max(260, Math.round(width));
  const from = Math.min(0, model.lo3);
  const to = Math.max(model.n, model.hi3);
  const pad = (to - from) * 0.06;
  const s0 = from - pad;
  const s1 = to + pad;
  const px = (x) => STRIP.left + ((x - s0) / (s1 - s0)) * (w - STRIP.left - STRIP.right);
  const inside = { x1: px(Math.max(0, model.lo3)), x2: px(Math.min(model.n, model.hi3)) };
  const outside = [];
  if (model.lo3 < 0) outside.push({ x1: px(model.lo3), x2: px(0) });
  if (model.hi3 > model.n) outside.push({ x1: px(model.n), x2: px(model.hi3) });
  const place = (text, x, row) => {
    const half = (text.length * STRIP.charPx) / 2;
    return { text, x: Math.min(w - 4 - half, Math.max(4 + half, x)), y: STRIP.labelRows[row], half };
  };
  // Range ends above the line, interval ends below it, so the two sets never collide.
  const ends = [place("0", px(0), 0), place(String(model.n), px(model.n), 0)];
  // Each interval label hangs outward from its own end of the interval: mu - 3 sigma ends at its
  // point, mu + 3 sigma starts at its point, so they read as labels for those points and cannot meet.
  const lowText = `μ − 3σ = ${endText(model.lo3, model.n)}`;
  const highText = `μ + 3σ = ${endText(model.hi3, model.n)}`;
  const lowW = lowText.length * STRIP.charPx;
  const highW = highText.length * STRIP.charPx;
  let lowEnd = Math.min(Math.max(px(model.lo3), 4 + lowW), w - 4);
  let highStart = Math.max(Math.min(px(model.hi3), w - 4 - highW), 4);
  if (highStart < lowEnd + STRIP.gap) {
    lowEnd = 4 + lowW;
    highStart = w - 4 - highW;
  }
  const low = { text: lowText, x: lowEnd - lowW / 2, y: STRIP.labelRows[1], half: lowW / 2 };
  const high = { text: highText, x: highStart + highW / 2, y: STRIP.labelRows[1], half: highW / 2 };
  return { width: w, height: STRIP.height, axis: { x1: px(0), x2: px(model.n) }, ticks: [px(0), px(model.n)], inside, outside, mu: px(model.mu), labels: [...ends, low, high], ok: model.inside };
}

export function labelBoxes(m) {
  const boxes = [];
  m.xTicks.forEach((t) => boxes.push({ text: t.label, x0: t.x - textWidth(t.label) / 2, x1: t.x + textWidth(t.label) / 2, y: CHART.labelY }));
  m.lines.forEach((l) => boxes.push({ text: l.label.text, x0: l.label.x0, x1: l.label.x1, y: l.label.y }));
  boxes.push({ text: m.legend.text, x0: m.legend.x - 22, x1: m.legend.x + textWidth(m.legend.text), y: m.legend.y });
  return boxes;
}
