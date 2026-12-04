// Distribution Builder core. Pure functions only: no DOM access and no randomness.
// Every probability is held as an exact fraction of two BigInts, so six rows of 1/6
// total exactly 1 and 0.1 + 0.2 + 0.7 is exactly 1.

export const MAX_ROWS = 12;
export const START_ROWS = 3;
// The page reserves room for this many table rows and work-table rows from the start, so a
// fixed-height frame does not grow as a student adds rows up to this count.
export const RESERVE_ROWS = 6;
export const MAX_DIGITS = 12;
export const MAX_FRACTION_DENOMINATOR = 9999n;

export const STARTERS = Object.freeze({
  coins: Object.freeze({
    label: "the number of heads in two tosses of a fair coin",
    rows: Object.freeze([
      Object.freeze({ x: "0", p: "1/4" }),
      Object.freeze({ x: "1", p: "1/2" }),
      Object.freeze({ x: "2", p: "1/4" }),
    ]),
  }),
  mistake: Object.freeze({
    label: "the number of heads in two tosses of a fair coin",
    rows: Object.freeze([
      Object.freeze({ x: "0", p: "0.25" }),
      Object.freeze({ x: "1", p: "0.4" }),
      Object.freeze({ x: "2", p: "0.25" }),
    ]),
  }),
});

// ---------- exact rational arithmetic ----------

function bigAbs(value) {
  return value < 0n ? -value : value;
}

function gcd(a, b) {
  let x = bigAbs(a);
  let y = bigAbs(b);
  while (y !== 0n) [x, y] = [y, x % y];
  return x;
}

export function rational(numerator, denominator = 1n) {
  let n = BigInt(numerator);
  let d = BigInt(denominator);
  if (d === 0n) throw new RangeError("A fraction cannot have a zero denominator.");
  if (d < 0n) {
    n = -n;
    d = -d;
  }
  const g = gcd(n, d) || 1n;
  return Object.freeze({ n: n / g, d: d / g });
}

export const ZERO = rational(0n);
export const ONE = rational(1n);

export const add = (a, b) => rational(a.n * b.d + b.n * a.d, a.d * b.d);
export const sub = (a, b) => rational(a.n * b.d - b.n * a.d, a.d * b.d);
export const mul = (a, b) => rational(a.n * b.n, a.d * b.d);
export const compare = (a, b) => {
  const left = a.n * b.d;
  const right = b.n * a.d;
  return left === right ? 0 : left < right ? -1 : 1;
};
export const equals = (a, b) => a.n === b.n && a.d === b.d;
export const sum = (values) => values.reduce((total, value) => add(total, value), ZERO);
// Float value of a fraction. When numerator or denominator is too large for a double, both are
// shifted down by the same number of bits first, which keeps their ratio.
export function toNumber(r) {
  const top = Number(r.n);
  const bottom = Number(r.d);
  if (Number.isFinite(top) && Number.isFinite(bottom)) return top / bottom;
  const bits = Math.max(bigAbs(r.n).toString(2).length, r.d.toString(2).length);
  const shift = BigInt(Math.max(0, bits - 1000));
  const shiftedBottom = r.d >> shift;
  if (shiftedBottom === 0n) return r.n < 0n ? -Infinity : Infinity;
  return Number(r.n / (1n << shift)) / Number(shiftedBottom);
}

// Floor of the square root of a nonnegative BigInt. Small values start from the float root;
// large ones use Newton's method from above, so huge exact denominators never lose precision.
function bigSqrt(value) {
  if (value < 0n) return null;
  if (value < 2n) return value;
  let x;
  if (value < 1n << 52n) {
    x = BigInt(Math.floor(Math.sqrt(Number(value))));
  } else {
    x = 1n << BigInt((value.toString(2).length + 1) >> 1);
    for (let y = (x + value / x) >> 1n; y < x; y = (x + value / x) >> 1n) x = y;
  }
  while (x * x > value) x -= 1n;
  while ((x + 1n) * (x + 1n) <= value) x += 1n;
  return x;
}

// The exact square root when numerator and denominator are both perfect squares.
export function exactSqrt(r) {
  const top = bigSqrt(r.n);
  const bottom = bigSqrt(r.d);
  if (top === null || top * top !== r.n || bottom * bottom !== r.d) return null;
  return rational(top, bottom);
}

// ---------- formatting ----------

function terminatingPlaces(r) {
  let d = r.d;
  let twos = 0;
  let fives = 0;
  while (d % 2n === 0n) { d /= 2n; twos += 1; }
  while (d % 5n === 0n) { d /= 5n; fives += 1; }
  return d === 1n ? Math.max(twos, fives) : Infinity;
}

// Round half away from zero to a fixed number of decimal places, as a string.
function fixedDecimal(r, places, trim) {
  const scale = 10n ** BigInt(places);
  const scaled = bigAbs(r.n) * scale;
  let q = scaled / r.d;
  if ((scaled % r.d) * 2n >= r.d) q += 1n;
  let digits = q.toString().padStart(places + 1, "0");
  let whole = places ? digits.slice(0, -places) : digits;
  let frac = places ? digits.slice(-places) : "";
  if (trim) frac = frac.replace(/0+$/, "");
  const negative = r.n < 0n && q !== 0n;
  return `${negative ? "-" : ""}${whole}${frac ? `.${frac}` : ""}`;
}

export function fractionText(r) {
  return r.d === 1n ? r.n.toString() : `${r.n}/${r.d}`;
}

// A number rounded to 4 places, never shown as "-0.0000".
export function fixed4(value) {
  const text = value.toFixed(4);
  return /^-0\.0000$/.test(text) ? "0.0000" : text;
}

// Exact text for the running total: a decimal when it ends within MAX_DIGITS places (every
// typed decimal does), a fraction otherwise.
export function exactText(r) {
  return terminatingPlaces(r) <= MAX_DIGITS ? fixedDecimal(r, terminatingPlaces(r), true) : fractionText(r);
}

// Cell text in the chosen display mode. approx is true only when rounding happened.
// Decimal mode: exact when the decimal ends within 4 places, otherwise rounded to 4 places.
// A nonzero value below 0.001 keeps 4 significant digits so it never shows as 0.0000.
export function formatValue(r, mode) {
  if (mode === "fraction") return { text: fractionText(r), approx: false };
  const ends = terminatingPlaces(r);
  if (ends <= 4) return { text: fixedDecimal(r, 4, true), approx: false };
  let places = 4;
  if (r.n !== 0n && compare(rational(bigAbs(r.n), r.d), rational(1n, 1000n)) < 0) {
    places = Math.min(40, 3 - Math.floor(Math.log10(Math.abs(toNumber(r)))));
  }
  if (ends <= places) return { text: fixedDecimal(r, places, true), approx: false };
  return { text: fixedDecimal(r, places, false), approx: true };
}

// Words for a value inside a sentence: "1.35", "about 0.3333", or with decimal: true,
// "7/6 (about 1.1667)" and "1/2 (0.5)" in fraction mode.
export function valueWords(r, mode, { decimal = true } = {}) {
  const shown = formatValue(r, mode);
  if (shown.approx) return { text: `about ${shown.text}`, approx: true };
  if (decimal && mode === "fraction" && r.d !== 1n) {
    const asDecimal = formatValue(r, "decimal");
    return { text: `${shown.text} (${asDecimal.approx ? "about " : ""}${asDecimal.text})`, approx: false };
  }
  return { text: shown.text, approx: false };
}

// A value of X exactly as the student typed it (tidied: "2.50" is "2.5", "007" is "7"), so a typed
// 2.5 never comes back as 5/2 in the work table, on the chart, or in the chart description.
export function xText(entry) {
  return entry.xSource.rText;
}

function joinWords(items) {
  if (items.length <= 1) return items.join("");
  if (items.length === 2) return `${items[0]} and ${items[1]}`;
  return `${items.slice(0, -1).join(", ")}, and ${items.at(-1)}`;
}

// ---------- parsing ----------

const X_HELP = "Type a number, such as 3, -1, 2.5, or 1/2.";
const P_HELP = "Type a probability as a decimal or a fraction, such as 0.25 or 1/4.";

function significantDigits(text) {
  return text.replace(/^0+/, "").length;
}

export function parseEntry(raw, role = "p") {
  const help = role === "x" ? X_HELP : P_HELP;
  const text = String(raw ?? "").trim();
  if (text === "") return { status: "empty" };
  let match = /^([+-]?)(\d*)(?:\.(\d*))?$/.exec(text);
  if (match && (match[2] !== "" || (match[3] ?? "") !== "")) {
    const whole = match[2] || "0";
    const frac = match[3] ?? "";
    if (significantDigits(whole + frac) > MAX_DIGITS || frac.length > MAX_DIGITS) {
      return { status: "bad", message: `That entry is too long. Use at most ${MAX_DIGITS} digits.` };
    }
    const value = rational(BigInt(`${match[1] === "-" ? "-" : ""}${whole}${frac}`), 10n ** BigInt(frac.length));
    const trimmedFrac = frac.replace(/0+$/, "");
    const wholeText = whole.replace(/^0+(?=\d)/, "");
    const rText = `${value.n < 0n ? "-" : ""}${wholeText}${trimmedFrac ? `.${trimmedFrac}` : ""}`;
    return { status: "ok", value, kind: trimmedFrac ? "decimal" : "integer", rText };
  }
  match = /^([+-]?)(\d+)\s*\/\s*(\d+)$/.exec(text);
  if (match) {
    if (significantDigits(match[2]) > MAX_DIGITS || significantDigits(match[3]) > MAX_DIGITS) {
      return { status: "bad", message: `That entry is too long. Use at most ${MAX_DIGITS} digits.` };
    }
    const top = BigInt(match[2]);
    const bottom = BigInt(match[3]);
    if (bottom === 0n) return { status: "bad", message: "A fraction cannot have 0 as its denominator." };
    const negative = match[1] === "-" && top !== 0n;
    const value = rational(negative ? -top : top, bottom);
    return { status: "ok", value, kind: "fraction", rText: `${negative ? "-" : ""}${top}/${bottom}` };
  }
  if (/^[+-]?\d*\.?$/.test(text)) return { status: "unfinished", message: "Finish typing this number." };
  if (/^[+-]?\d+\s*\/\s*$/.test(text)) return { status: "unfinished", message: "Finish the fraction, for example 1/6." };
  if (/%$/.test(text)) return { status: "bad", message: "Type a percent as a decimal or fraction, such as 0.25 or 1/4." };
  if (/\d,\d/.test(text)) return { status: "bad", message: "Leave out commas, so type 2500 rather than 2,500." };
  return { status: "bad", message: help };
}

// The float R computes from the same source text, used only for the R printout.
export function rFloat(entry) {
  const text = entry.rText;
  const slash = text.indexOf("/");
  if (slash < 0) return Number(text);
  return Number(text.slice(0, slash)) / Number(text.slice(slash + 1));
}

// ---------- validation ----------

function listRows(numbers) {
  if (numbers.length === 1) return `row ${numbers[0]}`;
  return `rows ${numbers.slice(0, -1).join(", ")} and ${numbers.at(-1)}`;
}

export function totalSentence(total, count) {
  if (count === 0) return "Enter probabilities to see what they add to.";
  const gap = sub(total, ONE);
  if (gap.n === 0n) return "These add to exactly 1.";
  const size = gap.n < 0n ? rational(-gap.n, gap.d) : gap;
  return `These add to ${exactText(total)}. You are ${exactText(size)} ${gap.n < 0n ? "short" : "over"}.`;
}

export const ROUNDING_HINT = "That looks like rounding. Type exact fractions such as 1/3, or adjust one probability.";

export function validateTable(rows) {
  const checked = rows.map((row, index) => {
    const x = parseEntry(row.x, "x");
    const p = parseEntry(row.p, "p");
    const blank = x.status === "empty" && p.status === "empty";
    let xMessage = "";
    let pMessage = "";
    let range = "";
    if (!blank) {
      if (x.status === "empty") xMessage = "Enter the value of X for this row.";
      else if (x.status !== "ok") xMessage = x.message;
      if (p.status === "empty") pMessage = "Enter p(x) for this row.";
      else if (p.status !== "ok") pMessage = p.message;
      else if (p.value.n < 0n) { pMessage = "A probability cannot be negative."; range = "negative"; }
      else if (compare(p.value, ONE) > 0) { pMessage = "A probability cannot be more than 1."; range = "over"; }
    }
    return { index, rowNumber: index + 1, x, p, blank, xMessage, pMessage, range };
  });

  const filled = checked.filter((row) => !row.blank);
  const groups = new Map();
  filled.forEach((row) => {
    if (row.x.status !== "ok") return;
    const key = fractionText(row.x.value);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(row);
  });
  const duplicates = [...groups.values()].filter((group) => group.length > 1);
  duplicates.forEach((group) => {
    group.forEach((row) => {
      const others = group.filter((other) => other !== row).map((other) => other.rowNumber);
      row.xMessage = `The value ${row.x.rText} is also in ${listRows(others)}. A distribution lists each value once, so combine them into one row by adding their probabilities.`;
    });
  });

  const probabilities = filled.filter((row) => row.p.status === "ok");
  const total = sum(probabilities.map((row) => row.p.value));
  const gap = sub(total, ONE);
  const nearMiss = probabilities.length > 0 && gap.n !== 0n && compare(rational(bigAbs(gap.n), gap.d), rational(1n, 100n)) <= 0;
  const entryProblem = filled.find((row) => (row.xMessage && !duplicates.some((g) => g.includes(row))) || (row.pMessage && !row.range));
  const rangeRows = filled.filter((row) => row.range);

  let requirement1;
  if (filled.length === 0 || probabilities.length === 0) {
    requirement1 = { state: "waiting", text: "Waiting for probabilities." };
  } else if (rangeRows.length) {
    const negatives = rangeRows.filter((row) => row.range === "negative").map((row) => row.rowNumber);
    const overs = rangeRows.filter((row) => row.range === "over").map((row) => row.rowNumber);
    const parts = [];
    if (negatives.length) parts.push(`${listRows(negatives)} ${negatives.length > 1 ? "are" : "is"} negative`);
    if (overs.length) parts.push(`${listRows(overs)} ${overs.length > 1 ? "are" : "is"} more than 1`);
    requirement1 = { state: "unmet", text: `Not met: ${parts.join(", and ")}.` };
  } else if (probabilities.length < filled.length) {
    requirement1 = { state: "waiting", text: "Waiting for a number in every p(x)." };
  } else {
    requirement1 = { state: "met", text: "Met: every p(x) is at least 0." };
  }

  const requirement2 = probabilities.length === 0
    ? { state: "waiting", text: "Waiting for probabilities." }
    : gap.n === 0n
      ? { state: "met", text: "Met: they add to exactly 1." }
      : { state: "unmet", text: `Not met: the total is ${exactText(total)}, not 1.` };

  let distinct;
  if (duplicates.length) {
    const group = duplicates[0];
    distinct = { state: "unmet", text: `Not met: ${group[0].x.rText} is listed in ${listRows(group.map((row) => row.rowNumber))}.` };
  } else if (filled.length === 0 || filled.some((row) => row.x.status !== "ok")) {
    distinct = { state: "waiting", text: "Waiting for values of X." };
  } else {
    distinct = { state: "met", text: "Met: no value is listed twice." };
  }

  let problem = "";
  if (filled.length === 0) problem = "The table is empty. Enter each value of X and its probability.";
  else if (entryProblem) problem = `Row ${entryProblem.rowNumber}: ${entryProblem.xMessage || entryProblem.pMessage}`;
  else if (rangeRows.length) problem = `Requirement 1 is ${requirement1.text.charAt(0).toLowerCase()}${requirement1.text.slice(1)}`;
  else if (duplicates.length) problem = `A value is listed twice. ${distinct.text.replace(/^Not met: /, "")}`;
  else if (gap.n !== 0n) problem = totalSentence(total, probabilities.length);

  return {
    rows: checked,
    filledCount: filled.length,
    probabilityCount: probabilities.length,
    total,
    totalText: totalSentence(total, probabilities.length),
    roundingHint: nearMiss ? ROUNDING_HINT : "",
    requirement1,
    requirement2,
    distinct,
    hasNegative: rangeRows.some((row) => row.range === "negative"),
    hasOver: rangeRows.some((row) => row.range === "over"),
    hasDuplicate: duplicates.length > 0,
    problem,
    valid: problem === "",
  };
}

// ---------- what the page says around the table (pure, so the tests cover the page's decisions) ----------

const filledRows = (validation) => validation.rows.filter((row) => !row.blank);
const pairKey = (x, p) => `${fractionText(x)}:${fractionText(p)}`;

function sameRows(validation, rows) {
  const filled = filledRows(validation);
  if (filled.length !== rows.length) return false;
  return filled.every((row, i) => {
    const x = parseEntry(rows[i].x, "x");
    const p = parseEntry(rows[i].p, "p");
    return row.x.status === "ok" && row.p.status === "ok" && equals(row.x.value, x.value) && equals(row.p.value, p.value);
  });
}

// A fingerprint of a valid table: its values and probabilities, in value order. The guess is
// shown back only against the table it was made for.
export function tableKey(validation) {
  if (!validation.valid) return "";
  return filledRows(validation)
    .map((row) => ({ x: row.x.value, key: pairKey(row.x.value, row.p.value) }))
    .sort((a, b) => compare(a.x, b.x))
    .map((item) => item.key)
    .join("|");
}

// False once every filled row has a value of X and those values are no longer the starter's.
// The page then clears the starter's "What does X count?" text, which no longer describes X.
export function starterValuesKept(validation, starterRows) {
  const filled = filledRows(validation);
  if (filled.some((row) => row.x.status !== "ok")) return true;
  const typed = filled.map((row) => fractionText(row.x.value)).sort();
  const starter = starterRows.map((row) => fractionText(parseEntry(row.x, "x").value)).sort();
  return typed.length === starter.length && typed.every((value, i) => value === starter[i]);
}

export const CHECK_NOTES = Object.freeze({
  start: "Why these rules: each observation of X lands on exactly one value in the table, so no p(x) can be negative and together they must add to exactly 1.",
  mistake: "This table is meant for the number of heads in two tosses of a fair coin, and one probability is wrong. List the equally likely outcomes HH, HT, TH, and TT to find it.",
  negative: "Why it matters: a probability is the long-run share of observations that land on a value, so it cannot be below 0.",
  over: "Why it matters: a probability is the long-run share of observations that land on a value, so it cannot be more than 1.",
  both: "Why it matters: a probability is the long-run share of observations that land on a value, so it must be between 0 and 1.",
  duplicate: "Why it matters: each value of X gets one probability, the share of observations that land on it. Combine repeated rows by adding their probabilities.",
  valid: "The requirements hold, so this is a probability distribution. Whether the probabilities fit your variable depends on where they came from.",
  coinsWrong: "The requirements hold, but these are not the probabilities for two fair coins. HH, HT, TH, and TT are equally likely, so p(0) = 1/4, p(1) = 2/4 = 1/2, and p(2) = 1/4.",
});

// The visible line under the requirement checks: why a broken rule matters, or what meeting the
// rules does and does not prove. label is the current "What does X count?" text.
export function checkNote(validation, label = "") {
  const coinLabel = label.trim() === STARTERS.coins.label;
  if (coinLabel && sameRows(validation, STARTERS.mistake.rows)) return CHECK_NOTES.mistake;
  if (validation.filledCount === 0) return CHECK_NOTES.start;
  if (validation.hasNegative && validation.hasOver) return CHECK_NOTES.both;
  if (validation.hasNegative) return CHECK_NOTES.negative;
  if (validation.hasOver) return CHECK_NOTES.over;
  if (validation.hasDuplicate) return CHECK_NOTES.duplicate;
  const gap = sub(validation.total, ONE);
  if (validation.probabilityCount > 0 && gap.n !== 0n) {
    if (validation.roundingHint) return `${ROUNDING_HINT} The total must be exactly 1, because each observation of X lands on exactly one value.`;
    const size = exactText(gap.n < 0n ? rational(-gap.n, gap.d) : gap);
    const lead = "Why it matters: each observation of X lands on exactly one value in the table, so the probabilities must add to 1.";
    return gap.n < 0n
      ? `${lead} A total of ${exactText(validation.total)} leaves ${size} of the observations with no value.`
      : `${lead} A total of ${exactText(validation.total)} counts ${size} more than all of the observations.`;
  }
  if (!validation.valid) return CHECK_NOTES.start;
  if (coinLabel && starterValuesKept(validation, STARTERS.coins.rows)
    && tableKey(validation) !== tableKey(validateTable(STARTERS.coins.rows))) {
    return CHECK_NOTES.coinsWrong;
  }
  return CHECK_NOTES.valid;
}

// What the live region says while the student edits before the first Compute.
export function readinessAnnouncement(validation) {
  if (validation.filledCount === 0) return validation.totalText;
  if (validation.valid) return "These add to exactly 1. All requirements are met.";
  const hint = validation.roundingHint ? ` ${validation.roundingHint}` : "";
  const problem = validation.problem === validation.totalText ? "" : ` ${validation.problem}`;
  return `${validation.totalText}${hint} Not ready yet.${problem}`;
}

export const LOCKED_REASON = "Your guess is locked in. Results update as you edit the table. Choose Make a new guess to predict again.";

// Compute and the guess field. Compute is enabled only for a valid table and a guess that is a number.
export function computeControl(validation, guess, computed) {
  if (computed) {
    return { disabled: true, computeHidden: true, newGuessHidden: false, readOnly: true, guessInvalid: false, reason: LOCKED_REASON };
  }
  const guessReady = guess.status === "ok";
  let reason;
  if (validation.valid && guessReady) reason = "Ready. Press Compute to see how close your guess is.";
  else if (!validation.valid && guess.status === "empty") reason = `Compute is off until the table is valid and you enter a guess. ${validation.problem}`;
  else if (!validation.valid) reason = `Compute is off until the table is valid. ${validation.problem}`;
  else if (guess.status === "empty") reason = "Compute is off until you enter your guess for E(X).";
  else reason = `Compute is off until your guess is a number. ${guess.message}`;
  return {
    disabled: !(validation.valid && guessReady),
    computeHidden: false,
    newGuessHidden: true,
    readOnly: false,
    guessInvalid: guess.status === "bad",
    reason,
  };
}

export const EMPTY_CHART_DESC = "No distribution is drawn yet. After a valid table and a guess, this chart shows a bar for p(x) at each value of X, a dashed line at the balance point E(X), and the one standard deviation interval marked on the axis.";
export const INVALID_CHART_DESC = "No distribution is drawn now, because the table breaks a requirement. The chart returns when the table is valid again.";

// Whether results may show. Never before a Compute, and never for an invalid table.
export function resultsView(validation, computed) {
  if (!computed) return { show: false, status: "Results appear after you press Compute.", desc: EMPTY_CHART_DESC };
  if (!validation.valid) {
    return { show: false, status: `Results are hidden until the table is valid again. ${validation.problem}`, desc: INVALID_CHART_DESC };
  }
  return { show: true, status: "These results update as you edit the table.", desc: "" };
}

// ---------- results ----------

// Fractions are shown only when every one stays short and readable, such as 35/12.
function denominatorsSmall(values) {
  return values.every((r) => r.d <= MAX_FRACTION_DENOMINATOR && fractionText(r).length <= 11);
}

export function computeDistribution(validation) {
  if (!validation.valid) throw new Error(`Refusing to compute from an invalid table. ${validation.problem}`);
  const entries = validation.rows.filter((row) => !row.blank).map((row) => ({
    rowNumber: row.rowNumber,
    x: row.x.value,
    p: row.p.value,
    xSource: row.x,
    pSource: row.p,
  }));
  const mu = sum(entries.map((entry) => mul(entry.x, entry.p)));
  entries.forEach((entry) => {
    entry.xp = mul(entry.x, entry.p);
    const deviation = sub(entry.x, mu);
    entry.dev2p = mul(mul(deviation, deviation), entry.p);
  });
  // The variance comes from a second formula, E(X^2) - mu^2, so the column total is a real check.
  const variance = sub(sum(entries.map((entry) => mul(mul(entry.x, entry.x), entry.p))), mul(mu, mu));
  const sdExact = exactSqrt(variance);
  const sd = sdExact ? toNumber(sdExact) : Math.sqrt(toNumber(variance));
  const totalP = sum(entries.map((entry) => entry.p));
  const totalXp = sum(entries.map((entry) => entry.xp));
  const totalDev2p = sum(entries.map((entry) => entry.dev2p));
  const typedFraction = entries.some((entry) => entry.xSource.kind === "fraction" || entry.pSource.kind === "fraction");
  const shown = [mu, variance, totalXp, totalDev2p, ...entries.flatMap((e) => [e.x, e.p, e.xp, e.dev2p])];
  const mode = typedFraction && denominatorsSmall(shown) && (!sdExact || sdExact.d <= MAX_FRACTION_DENOMINATOR)
    ? "fraction"
    : "decimal";
  return { entries, mu, variance, sd, sdExact, totalP, totalXp, totalDev2p, mode };
}

export function assertResults(validation, result) {
  if (!validation || !validation.valid) throw new Error("Invariant failed: results exist for a table that is not valid.");
  const { entries } = result;
  if (!entries.length) throw new Error("Invariant failed: results have no rows.");
  if (!equals(sum(entries.map((e) => e.p)), ONE)) throw new Error("Invariant failed: the probabilities do not add to exactly 1.");
  entries.forEach((e) => {
    if (compare(e.p, ZERO) < 0 || compare(e.p, ONE) > 0) throw new Error(`Invariant failed: p(x) in row ${e.rowNumber} is outside 0 to 1.`);
  });
  if (new Set(entries.map((e) => fractionText(e.x))).size !== entries.length) throw new Error("Invariant failed: a value of X is listed twice.");
  entries.forEach((e) => {
    if (!equals(e.xp, mul(e.x, e.p))) throw new Error(`Invariant failed: x p(x) in row ${e.rowNumber} is wrong.`);
    const deviation = sub(e.x, result.mu);
    if (!equals(e.dev2p, mul(mul(deviation, deviation), e.p))) throw new Error(`Invariant failed: (x - mu)^2 p(x) in row ${e.rowNumber} is wrong.`);
  });
  const columnXp = sum(entries.map((e) => e.xp));
  if (!equals(result.mu, columnXp) || !equals(result.totalXp, columnXp)) throw new Error("Invariant failed: E(X) is not the total of the x p(x) column.");
  const columnDev = sum(entries.map((e) => e.dev2p));
  if (compare(result.variance, ZERO) < 0) throw new Error("Invariant failed: the variance is negative.");
  if (!equals(result.variance, columnDev) || !equals(result.totalDev2p, columnDev)) throw new Error("Invariant failed: the variance is not the total of the (x - mu)^2 p(x) column.");
  const v = toNumber(result.variance);
  if (!(Math.abs(result.sd * result.sd - v) <= 1e-9 * Math.max(1, v))) throw new Error("Invariant failed: the standard deviation squared is not the variance.");
  if (result.sdExact && !equals(mul(result.sdExact, result.sdExact), result.variance)) throw new Error("Invariant failed: the exact standard deviation squared is not the variance.");
  return true;
}

export function sdWords(result) {
  return result.sdExact ? valueWords(result.sdExact, result.mode).text : `about ${fixed4(result.sd)}`;
}

function leadMean(result) {
  const words = valueWords(result.mu, result.mode);
  return words.approx ? `E(X), ${words.text},` : `E(X) = ${words.text}`;
}

export function expectationSentence(result) {
  if (result.variance.n === 0n) {
    return `${leadMean(result)} is the only value X can take, so every observation equals it and the standard deviation is 0.`;
  }
  const match = result.entries.find((e) => equals(e.x, result.mu));
  if (!match) {
    return `${leadMean(result)} is not one of your values, so X can never equal it on a single observation. It is the long-run average.`;
  }
  if (match.p.n === 0n) {
    return `${leadMean(result)} is listed as a value, but its probability is 0, so X will not equal it. E(X) is the long-run average.`;
  }
  return `${leadMean(result)} is one of your values. X can equal it, but it is still a long-run average, not a prediction of the next value.`;
}

// sameTable is false when the table changed after the guess was locked in: the guess belonged to
// a different table, so it is not measured against this E(X).
export function guessSentence(guess, result, sameTable = true) {
  if (!sameTable) return `You guessed ${guess.rText} for an earlier table. Choose Make a new guess to predict for this one.`;
  const gap = sub(guess.value, result.mu);
  if (gap.n === 0n) return `Your guess, ${guess.rText}, matches E(X) exactly.`;
  const size = valueWords(rational(bigAbs(gap.n), gap.d), result.mode).text;
  const muWords = valueWords(result.mu, result.mode).text;
  return `Your guess was ${guess.rText}. E(X) is ${muWords}, so your guess was ${size} ${gap.n > 0n ? "above" : "below"} the balance point.`;
}

export function shapeSentence(result) {
  const { mu } = result;
  // A value with probability 0 draws no bar, so it plays no part in the shape.
  const entries = result.entries.filter((e) => e.p.n !== 0n);
  if (entries.length === 1) return "All of the probability sits at one value.";
  const byValue = new Map(entries.map((e) => [fractionText(e.x), e.p]));
  const mirror = entries.every((e) => {
    const partner = byValue.get(fractionText(sub(mul(rational(2n), mu), e.x)));
    return partner !== undefined && equals(partner, e.p);
  });
  if (mirror) return "The bars are a mirror image around the mean.";
  const third = sum(entries.map((e) => {
    const d = sub(e.x, mu);
    return mul(mul(mul(d, d), d), e.p);
  }));
  if (third.n > 0n) return "The longer tail is to the right, toward larger values.";
  if (third.n < 0n) return "The longer tail is to the left, toward smaller values.";
  return "Neither tail is longer, although the bars are not a mirror image.";
}

export function describeChart(result) {
  const { entries, mu, mode } = result;
  const sorted = [...entries].sort((a, b) => compare(a.x, b.x));
  const positive = sorted.filter((e) => e.p.n !== 0n);
  const word = (r) => valueWords(r, mode, { decimal: false }).text;
  const count = sorted.length;
  let range;
  if (count === 1) range = `one value of X, x = ${xText(sorted[0])}`;
  else if (count <= 8) range = `${count} values of X: ${joinWords(sorted.map(xText))}`;
  else range = `${count} values of X, from ${xText(sorted[0])} to ${xText(sorted.at(-1))}`;
  const largest = sorted.reduce((best, e) => (compare(e.p, best) > 0 ? e.p : best), ZERO);
  const tallest = sorted.filter((e) => equals(e.p, largest));
  let tallText;
  if (count === 1) tallText = `Its bar has p(x) = ${word(largest)}.`;
  else if (tallest.length === 1) tallText = `The tallest bar is at x = ${xText(tallest[0])}, with p(x) = ${word(largest)}.`;
  else if (tallest.length <= 3) tallText = `The tallest bars are at x = ${joinWords(tallest.map(xText))}, each with p(x) = ${word(largest)}.`;
  else tallText = `${tallest.length} values share the largest probability, ${word(largest)}.`;
  const atZero = sorted.find((e) => equals(e.x, mu) && e.p.n === 0n);
  let where;
  if (positive.some((e) => equals(e.x, mu))) where = "sits exactly at one of the values";
  else if (atZero) where = `falls at ${xText(atZero)}, a value listed with probability 0`;
  else {
    const below = positive.filter((e) => compare(e.x, mu) < 0).at(-1);
    const above = positive.find((e) => compare(e.x, mu) > 0);
    where = `falls between the values ${xText(below)} and ${xText(above)}`;
  }
  const muWords = valueWords(mu, mode).text;
  const low = result.sdExact ? word(sub(mu, result.sdExact)) : `about ${fixed4(toNumber(mu) - result.sd)}`;
  const high = result.sdExact ? word(add(mu, result.sdExact)) : `about ${fixed4(toNumber(mu) + result.sd)}`;
  return `Bars show p(x) for ${range}. ${tallText} ${shapeSentence(result)} The balance point E(X) is ${muWords} and ${where}. The standard deviation is ${sdWords(result)}, and the axis marks one standard deviation on each side of the mean, from ${low} to ${high}.`;
}

// The note under the work table: which number format is in use, and a warning when the chart
// cannot label or separate every value.
export function modeNote(result, crowded = false) {
  const typedFraction = result.entries.some((e) => e.xSource.kind === "fraction" || e.pSource.kind === "fraction");
  let text;
  if (result.mode === "fraction") {
    text = "Exact fractions, because you typed fractions. The standard deviation is rounded to 4 places unless it is exact.";
  } else {
    text = `${typedFraction ? "Decimals, because these fractions are too long to read." : "Decimals."} Any that run past 4 places are rounded to 4 (to 4 significant digits below 0.001), so rows may not add exactly to the total.`;
  }
  return crowded ? `${text} Some values are too close to label or draw apart on the chart; the table lists every one.` : text;
}

// ---------- chart geometry (pure numbers for the SVG) ----------

// The page sets the SVG viewBox to the chart's rendered width, so one unit is one CSS pixel and the
// 13px chart text renders at 13px at every width (a fixed 640-unit viewBox shrank it to 6px on phones).
// The height is fixed, so the chart's height never changes with the table or the frame width.
export const CHART = Object.freeze({
  height: 270,
  minWidth: 300,
  side: 24,
  edge: 4,
  font: 13,
  meanLabelY: 16,
  meanLineTop: 20,
  guessLabelY: 34,
  guessLineTop: 38,
  top: 58,
  base: 178,
  valueRows: Object.freeze([208, 223]),
  sdY: 240,
  sdLabelY: 262,
  labelGap: 6,
});

// Advance widths of Arial (and Helvetica, which shares them) for printable ASCII 32 to 126, in
// thousandths of an em. Used only to keep chart labels apart and inside the chart.
const ADVANCE = [
  278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278,
  556, 556, 556, 556, 556, 556, 556, 556, 556, 556,
  278, 278, 584, 584, 584, 556, 1015,
  667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611,
  278, 278, 278, 469, 556, 333,
  556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556, 556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500,
  334, 260, 334, 584,
];

export function textWidth(text, size = CHART.font, bold = false) {
  let units = 0;
  for (const ch of String(text)) {
    const code = ch.codePointAt(0);
    units += code >= 32 && code <= 126 ? ADVANCE[code - 32] : 600;
  }
  return (units / 1000) * size * (bold ? 1.08 : 1);
}

const clamp = (value, low, high) => Math.min(Math.max(value, low), high);

// A centred label as close to cx as it can sit while staying inside the chart.
function place(text, cx, width, y, bold = false) {
  const w = textWidth(text, CHART.font, bold);
  const half = w / 2;
  const x = w + 2 * CHART.edge >= width ? width / 2 : clamp(cx, CHART.edge + half, width - CHART.edge - half);
  return { x, y, text, left: x - half, right: x + half };
}

function fitText(candidates, width, bold = false) {
  return candidates.find((text) => textWidth(text, CHART.font, bold) + 2 * CHART.edge <= width) ?? candidates.at(-1);
}

export function chartModel(result, guess, width = 640) {
  const W = Math.max(CHART.minWidth, Math.round(Number(width) || 640));
  const xs = result.entries.map((e) => toNumber(e.x));
  const mu = toNumber(result.mu);
  let lo = Math.min(...xs, mu - result.sd);
  let hi = Math.max(...xs, mu + result.sd);
  if (hi - lo === 0) { lo -= 1; hi += 1; }
  const pad = (hi - lo) * 0.08;
  lo -= pad;
  hi += pad;
  const plotRight = W - CHART.side;
  const scale = (value) => CHART.side + ((value - lo) / (hi - lo)) * (plotRight - CHART.side);
  const order = result.entries.map((e, i) => ({ e, cx: scale(xs[i]) })).sort((a, b) => a.cx - b.cx);
  let gap = Infinity;
  for (let i = 1; i < order.length; i += 1) gap = Math.min(gap, order[i].cx - order[i - 1].cx);
  let barWidth = Math.max(2, Math.min(44, gap * 0.6));

  // When E(X) is not a value, no bar may cover its line: narrow the bars until the line clears the
  // nearest bar. When even a 2-unit bar would touch it, the mean label says which side it is on.
  const meanX = scale(mu);
  const positive = order.filter((o) => o.e.p.n !== 0n);
  let nearest = null;
  if (!positive.some((o) => equals(o.e.x, result.mu))) {
    positive.forEach((o) => {
      const d = Math.abs(o.cx - meanX);
      if (!nearest || d < nearest.d) nearest = { d, o };
    });
    if (nearest && nearest.d < barWidth / 2 + 3) barWidth = Math.max(2, Math.min(barWidth, 2 * (nearest.d - 3)));
  }
  const meanNearBar = Boolean(nearest && nearest.d < 4);

  const pMax = Math.max(...result.entries.map((e) => toNumber(e.p)));
  const rowEnds = CHART.valueRows.map(() => -Infinity);
  let lastP = -Infinity;
  let unlabeled = 0;
  const bars = order.map(({ e, cx }) => {
    // A positive probability always gets a visible bar, however small.
    const height = e.p.n === 0n ? 0 : Math.max(3, (toNumber(e.p) / pMax) * (CHART.base - CHART.top));
    const y = CHART.base - height;
    const p = place(formatValue(e.p, result.mode).text, cx, W, y - 6);
    const pLabel = p.left >= lastP + 4 ? p : null;
    if (pLabel) lastP = p.right;
    // Every value gets a label when there is room on one of two staggered rows.
    let xLabel = null;
    for (let row = 0; row < CHART.valueRows.length && !xLabel; row += 1) {
      const candidate = place(xText(e), cx, W, CHART.valueRows[row]);
      if (candidate.left >= rowEnds[row] + CHART.labelGap) {
        xLabel = candidate;
        rowEnds[row] = candidate.right;
      }
    }
    if (!xLabel) unlabeled += 1;
    return { cx, x: cx - barWidth / 2, y, width: barWidth, height, pLabel, xLabel };
  });

  const m = formatValue(result.mu, result.mode).text;
  let meanTexts = [`Balance point E(X) = ${m}`, `E(X) = ${m}`];
  if (meanNearBar) {
    const side = meanX < nearest.o.cx ? "left" : "right";
    const value = xText(nearest.o.e);
    meanTexts = [
      `Balance point E(X) = ${m}, just ${side} of the bar at ${value}`,
      `E(X) = ${m}, just ${side} of the bar at ${value}`,
      `E(X) = ${m}, just ${side} of ${value}`,
      `E(X) = ${m}`,
    ];
  }

  let guessModel = null;
  if (guess) {
    const g = toNumber(guess.value);
    const r = guess.rText;
    if (g >= lo && g <= hi) {
      const cx = scale(g);
      guessModel = {
        cx,
        label: place(fitText([`Your guess, ${r}`, `Guess ${r}`], W), cx, W, CHART.guessLabelY),
        words: `Your guess, ${r}, is marked with a dotted line.`,
      };
    } else {
      const side = g < lo ? "left" : "right";
      const full = `Your guess, ${r}, is off the chart to the ${side}`;
      const text = fitText([full, `Your guess is off the chart to the ${side}`, `Guess off the chart, ${side}`], W);
      guessModel = { off: side, label: place(text, side === "left" ? 0 : W, W, CHART.guessLabelY), words: `${full}.` };
    }
  }

  const sd = sdWords(result);
  return {
    width: W,
    height: CHART.height,
    barWidth,
    bars,
    mean: { cx: meanX, nearBar: meanNearBar, label: place(fitText(meanTexts, W, true), meanX, W, CHART.meanLabelY, true) },
    sd: {
      x1: scale(mu - result.sd),
      x2: scale(mu + result.sd),
      label: place(fitText([
        `One standard deviation on each side of E(X): ${sd}`,
        `One standard deviation each side: ${sd}`,
        `Standard deviation: ${sd}`,
      ], W), W / 2, W, CHART.sdLabelY),
    },
    guess: guessModel,
    crowded: unlabeled > 0 || gap < barWidth,
  };
}

// ---------- base R ----------

export function rCode(result) {
  const xs = result.entries.map((e) => e.xSource.rText).join(", ");
  const ps = result.entries.map((e) => e.pSource.rText).join(", ");
  return [
    `x <- c(${xs})`,
    `p <- c(${ps})`,
    "sum(p)",
    "mu <- sum(x * p)",
    "mu",
    "sigma2 <- sum((x - mu)^2 * p)",
    "sigma2",
    "sqrt(sigma2)",
  ].join("\n");
}

// Exact rational value of a finite double.
function exactDouble(value) {
  const view = new DataView(new ArrayBuffer(8));
  view.setFloat64(0, value);
  const high = view.getUint32(0);
  const low = view.getUint32(4);
  const negative = high >>> 31 === 1;
  const exponent = (high >>> 20) & 0x7ff;
  let mantissa = (BigInt(high & 0xfffff) << 32n) | BigInt(low);
  let power;
  if (exponent === 0) power = -1074;
  else { mantissa |= 1n << 52n; power = exponent - 1075; }
  if (negative) mantissa = -mantissa;
  return power >= 0 ? rational(mantissa << BigInt(power)) : rational(mantissa, 1n << BigInt(-power));
}

// Integer nearest |r| * 10^places, ties to even (C printf on the exact binary value).
function roundScaledHalfEven(r, places) {
  let top = bigAbs(r.n);
  let bottom = r.d;
  if (places >= 0) top *= 10n ** BigInt(places);
  else bottom *= 10n ** BigInt(-places);
  let q = top / bottom;
  const twice = (top % bottom) * 2n;
  if (twice > bottom || (twice === bottom && q % 2n === 1n)) q += 1n;
  return q;
}

function printfFixed(value, places) {
  const q = roundScaledHalfEven(exactDouble(value), places);
  const digits = q.toString().padStart(places + 1, "0");
  const body = places ? `${digits.slice(0, -places)}.${digits.slice(-places)}` : digits;
  return `${value < 0 ? "-" : ""}${body}`;
}

function printfExponent(value, places) {
  const exact = exactDouble(value);
  let exponent = Math.floor(Math.log10(Math.abs(value)));
  let q = roundScaledHalfEven(exact, places - exponent);
  const limit = 10n ** BigInt(places + 1);
  if (q >= limit) { exponent += 1; q = roundScaledHalfEven(exact, places - exponent); }
  if (q < limit / 10n) { exponent -= 1; q = roundScaledHalfEven(exact, places - exponent); }
  const digits = q.toString();
  const mantissa = places ? `${digits[0]}.${digits.slice(1)}` : digits;
  const sign = exponent < 0 ? "-" : "+";
  return `${value < 0 ? "-" : ""}${mantissa}e${sign}${String(Math.abs(exponent)).padStart(2, "0")}`;
}

const POWERS = Array.from({ length: 23 }, (_, k) => Number(`1e${k}`));

// How R prints one double at the default digits = 7, following formatReal() and scientific().
export function formatRNumber(value) {
  if (Number.isNaN(value)) return "NaN";
  if (!Number.isFinite(value)) return value > 0 ? "Inf" : "-Inf";
  if (value === 0) return "0";
  const digits = 7;
  const neg = value < 0 ? 1 : 0;
  const r = Math.abs(value);
  let kp = Math.floor(Math.log10(r)) - digits + 1;
  let rPrec = r;
  if (Math.abs(kp) < 10) {
    if (kp > 0) rPrec = r / POWERS[kp];
    else if (kp < 0) rPrec = r * POWERS[-kp];
  } else {
    rPrec = r / Number(`1e${kp}`);
  }
  if (rPrec < POWERS[digits - 1]) { rPrec *= 10; kp -= 1; }
  const floor = Math.floor(rPrec);
  const diff = rPrec - floor;
  let alpha = diff > 0.5 || (diff === 0.5 && floor % 2 === 1) ? floor + 1 : floor;
  let nsig = digits;
  for (let j = 1; j <= digits; j += 1) {
    alpha /= 10;
    if (alpha === Math.floor(alpha)) nsig -= 1;
    else break;
  }
  if (nsig === 0) { nsig = 1; kp += 1; }
  const kpower = kp + digits - 1;
  const rgtWiden = Math.min(22, Math.max(0, digits - kpower));
  const fuzz = 0.5 / POWERS[rgtWiden];
  const roundingWidens = kpower > 0 && kpower <= 22 && r < POWERS[kpower] - fuzz;
  let left = kpower + 1;
  if (roundingWidens) left -= 1;
  const sleft = neg + (left <= 0 ? 1 : left);
  const rgt = Math.max(0, nsig - left);
  const widthFixed = sleft + rgt + (rgt ? 1 : 0);
  const e = kpower >= 100 || kpower <= -99 ? 2 : 1;
  const d = nsig - 1;
  const widthSci = neg + (d > 0 ? 1 : 0) + d + 4 + e;
  return widthFixed <= widthSci ? printfFixed(value, rgt) : printfExponent(value, d);
}

// The four lines R prints for sum(p), mu, sigma2 and sqrt(sigma2), computed with R's float steps.
export function rPrintedLines(result) {
  const x = result.entries.map((e) => rFloat(e.xSource));
  const p = result.entries.map((e) => rFloat(e.pSource));
  let total = 0;
  p.forEach((value) => { total += value; });
  let mu = 0;
  x.forEach((value, i) => { mu += value * p[i]; });
  let sigma2 = 0;
  x.forEach((value, i) => { const d = value - mu; sigma2 += d * d * p[i]; });
  return [total, mu, sigma2, Math.sqrt(sigma2)].map((value) => `[1] ${formatRNumber(value)}`);
}
