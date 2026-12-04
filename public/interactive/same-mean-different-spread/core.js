// Pure core for the Same Mean, Different Spread widget.
//
// No DOM access and no randomness. Every number on the page follows from two
// integer inputs (the probability on 1 and on 5, and the probability on 2 and on
// 4), so there is no random-number generator and no seed.
//
// Probabilities are stored as integer hundredths so that "sums to 1" and "the
// mean is exactly 3" are exact integer checks, never floating-point guesses.

export const VALUES = Object.freeze([1, 2, 3, 4, 5]);
export const MEAN = 3;
export const TOTAL = 100;
export const MAX_EACH = 50;

export const A_LABEL = "Distribution A (fixed)";
export const B_LABEL = "Distribution B";

export const A_HUNDREDTHS = Object.freeze([10, 20, 40, 20, 10]);
export const A_PAIR = Object.freeze({ ends: 10, near: 20 });

export const PRESETS = Object.freeze({
  ends: Object.freeze({ ends: 50, near: 0 }),
  middle: Object.freeze({ ends: 0, near: 0 }),
  matchA: A_PAIR,
});

export const DIRECTIONS = Object.freeze(["up", "same", "down"]);

const PHRASES = Object.freeze({
  up: "go up",
  same: "stay the same",
  down: "go down",
});

// Drawing space shared by both charts, in SVG viewBox units. Both charts use the
// same vertical scale, p(x) from 0 to 1, so a bar of 0.40 is the same height in A
// and in B. The top margin leaves room for bar labels up to 20 units tall, the
// size the page uses when the charts render narrow.
export const CHART = Object.freeze({
  width: 440,
  height: 250,
  left: 44,
  right: 428,
  top: 66,
  bottom: 216,
  barWidth: 46,
  bracketY: 34,
  labelY: 19,
  tickLabelY: 238,
  // Space kept clear above a bar for its value label: baseline gap plus the
  // tallest label, so the mean line stops short of the middle bar's number.
  labelClearance: 25,
});

export function toHundredths(value) {
  if (typeof value !== "string" && typeof value !== "number") {
    throw new Error(`A probability value must be a number or a numeric string, not ${typeof value}.`);
  }
  if (typeof value === "string" && !/^\s*\d*\.?\d+\s*$/.test(value)) {
    throw new Error(`A probability value is not a plain decimal number: "${value}".`);
  }
  const number = Number(value);
  const hundredths = Math.round(number * 100);
  if (!Number.isFinite(number) || !Number.isFinite(hundredths)) {
    throw new Error(`A probability value is not a number: ${value}.`);
  }
  return hundredths;
}

export function formatHundredths(hundredths) {
  if (!Number.isInteger(hundredths) || hundredths < 0) {
    throw new Error(`Cannot format ${hundredths} as a probability in hundredths.`);
  }
  return `${Math.trunc(hundredths / 100)}.${String(hundredths % 100).padStart(2, "0")}`;
}

export function formatSd(sd) {
  if (!Number.isFinite(sd) || sd < 0) {
    throw new Error(`Standard deviation must be a nonnegative number, not ${sd}.`);
  }
  return sd.toFixed(3);
}

export function formatMean(summary) {
  return summary.meanHundredths % 100 === 0
    ? String(summary.meanHundredths / 100)
    : formatHundredths(summary.meanHundredths);
}

function clampInteger(value, low, high, name) {
  if (!Number.isInteger(value)) {
    throw new Error(`${name} must be an integer number of hundredths, not ${value}.`);
  }
  return Math.min(high, Math.max(low, value));
}

// Keep the probability left on 3 from going below 0. The slider the student just
// moved gives way; the other one stays where the student left it.
export function clampPair(pair, moved) {
  if (moved !== "ends" && moved !== "near") {
    throw new Error(`Unknown slider: ${moved}.`);
  }
  let ends = clampInteger(pair.ends, 0, MAX_EACH, "ends");
  let near = clampInteger(pair.near, 0, MAX_EACH, "near");
  let clamped = false;
  if (ends + near > MAX_EACH) {
    clamped = true;
    if (moved === "ends") ends = MAX_EACH - near;
    else near = MAX_EACH - ends;
  }
  return { ends, near, clamped };
}

// B is balanced around 3 by construction: the same probability on 1 and 5, the
// same on 2 and 4, and whatever is left on 3.
export function hundredthsFromPair(pair) {
  const { ends, near } = pair;
  if (!Number.isInteger(ends) || !Number.isInteger(near) || ends < 0 || near < 0) {
    throw new Error("Probabilities on 1 and 5 and on 2 and 4 must be nonnegative integers of hundredths.");
  }
  const middle = TOTAL - 2 * ends - 2 * near;
  if (middle < 0) {
    throw new Error(`The probability left on 3 would be ${middle} hundredths, below 0.`);
  }
  return [ends, near, middle, near, ends];
}

export function samePair(first, second) {
  return first.ends === second.ends && first.near === second.near;
}

function checkHundredths(hundredths, label) {
  if (!Array.isArray(hundredths) || hundredths.length !== VALUES.length) {
    throw new Error(`${label}: needs exactly ${VALUES.length} probabilities.`);
  }
  hundredths.forEach((value, index) => {
    if (!Number.isInteger(value) || value < 0) {
      throw new Error(`${label}: p(${VALUES[index]}) must be a nonnegative integer of hundredths, not ${value}.`);
    }
  });
  const total = hundredths.reduce((sum, value) => sum + value, 0);
  if (total !== TOTAL) {
    throw new Error(`${label}: probabilities sum to ${total} hundredths, not ${TOTAL}.`);
  }
}

// Every distribution in this widget has mean exactly 3, and the variance below is
// measured about 3, so a distribution with any other mean is refused here rather
// than given a wrong variance.
export function summarize(hundredths) {
  checkHundredths(hundredths, "distribution");
  let meanHundredths = 0;
  let varianceHundredths = 0;
  let secondMomentHundredths = 0;
  VALUES.forEach((x, index) => {
    meanHundredths += x * hundredths[index];
    varianceHundredths += (x - MEAN) ** 2 * hundredths[index];
    secondMomentHundredths += x * x * hundredths[index];
  });
  if (meanHundredths !== MEAN * TOTAL) {
    throw new Error(`distribution: the mean is ${meanHundredths / TOTAL}, not ${MEAN}; this widget only summarizes distributions with mean ${MEAN}.`);
  }
  const variance = varianceHundredths / TOTAL;
  return Object.freeze({
    hundredths: Object.freeze([...hundredths]),
    meanHundredths,
    mean: meanHundredths / TOTAL,
    secondMomentHundredths,
    varianceHundredths,
    variance,
    sd: Math.sqrt(variance),
  });
}

// Recomputes everything from the probabilities alone and throws Error when a
// stored number disagrees. The page calls this on every repaint.
export function assertDistribution(summary, label = "distribution") {
  const hundredths = summary?.hundredths;
  checkHundredths(hundredths, label);

  const meanHundredths = VALUES.reduce((sum, x, index) => sum + x * hundredths[index], 0);
  if (meanHundredths !== MEAN * TOTAL || summary.meanHundredths !== meanHundredths || summary.mean !== MEAN) {
    throw new Error(`${label}: the sum of x times p(x) must be exactly ${MEAN}; found ${meanHundredths / TOTAL} (stored ${summary.mean}).`);
  }

  const freshVarianceHundredths = VALUES.reduce(
    (sum, x, index) => sum + (x - MEAN) ** 2 * hundredths[index],
    0,
  );
  if (summary.varianceHundredths !== freshVarianceHundredths) {
    throw new Error(`${label}: stored variance ${summary.varianceHundredths / TOTAL} does not equal the sum of (x - 3)^2 p(x), ${freshVarianceHundredths / TOTAL}.`);
  }
  if (Math.abs(summary.variance - freshVarianceHundredths / TOTAL) > 1e-12) {
    throw new Error(`${label}: variance ${summary.variance} disagrees with its hundredths ${freshVarianceHundredths}.`);
  }

  const secondMoment = VALUES.reduce((sum, x, index) => sum + x * x * hundredths[index], 0);
  if (secondMoment - MEAN * MEAN * TOTAL !== freshVarianceHundredths) {
    throw new Error(`${label}: E(X^2) - 3^2 does not equal the variance.`);
  }

  if (!Number.isFinite(summary.sd) || summary.sd < 0 || Math.abs(summary.sd ** 2 - summary.variance) > 1e-9) {
    throw new Error(`${label}: standard deviation ${summary.sd} squared does not equal variance ${summary.variance}.`);
  }
  return true;
}

export function isSymmetric(hundredths) {
  return hundredths[0] === hundredths[4] && hundredths[1] === hundredths[3];
}

export function assertState({ a, b, pair }) {
  assertDistribution(a, "Distribution A");
  if (a.hundredths.some((value, index) => value !== A_HUNDREDTHS[index])) {
    throw new Error("Distribution A changed; it must stay 0.10, 0.20, 0.40, 0.20, 0.10.");
  }
  assertDistribution(b, "Distribution B");
  if (!isSymmetric(b.hundredths)) {
    throw new Error("Distribution B must stay balanced around 3.");
  }
  if (pair) {
    const expected = hundredthsFromPair(pair);
    if (b.hundredths.some((value, index) => value !== expected[index])) {
      throw new Error("Distribution B does not match the slider settings.");
    }
  }
  return true;
}

export function compareSpread(reference, summary) {
  if (summary.varianceHundredths > reference.varianceHundredths) return "up";
  if (summary.varianceHundredths < reference.varianceHundredths) return "down";
  return "same";
}

function concentration(hundredths) {
  const ends = hundredths[0] + hundredths[4];
  const near = hundredths[1] + hundredths[3];
  const middle = hundredths[2];
  if (middle === TOTAL) return "All of the probability sits on 3, so X is always 3.";
  if (ends === TOTAL) return "All of the probability sits at the ends, 1 and 5.";
  if (near === TOTAL) return "All of the probability sits on 2 and 4, so X is always 1 away from 3.";
  if (middle * 2 > TOTAL) return `Most probability sits on the middle value 3 (${formatHundredths(middle)}).`;
  if (ends * 2 > TOTAL) return `Most probability sits at the ends, 1 and 5 (${formatHundredths(ends)} together).`;
  if (near * 2 > TOTAL) return `Most probability sits on 2 and 4 (${formatHundredths(near)} together).`;
  return `The ends, 1 and 5, hold ${formatHundredths(ends)} together; 2 and 4 hold ${formatHundredths(near)}; the middle value 3 holds ${formatHundredths(middle)}.`;
}

// The words a screen reader hears for one chart: the values, the shape, where
// the mean is, and the spread compared with A.
export function describeDistribution(label, summary, reference = null) {
  const hundredths = summary.hundredths;
  const parts = [
    `${label}: probabilities ${hundredths.map(formatHundredths).join(", ")} on values 1 to 5.`,
    isSymmetric(hundredths)
      ? `Symmetric, with the mean at ${formatMean(summary)}.`
      : `The mean is at ${formatMean(summary)}.`,
    concentration(hundredths),
  ];
  let spread = `Standard deviation ${formatSd(summary.sd)}`;
  if (reference) {
    const direction = compareSpread(reference, summary);
    if (direction === "up") spread += `, wider than A's ${formatSd(reference.sd)}`;
    else if (direction === "down") spread += `, narrower than A's ${formatSd(reference.sd)}`;
    else spread += ", the same as A's";
  }
  parts.push(`${spread}.`);
  return parts.join(" ");
}

export function varianceWork(summary) {
  const terms = VALUES.map(
    (x, index) => `${(x - MEAN) ** 2}(${formatHundredths(summary.hundredths[index])})`,
  );
  return `${terms.join(" + ")} = ${formatHundredths(summary.varianceHundredths)}`;
}

export function chartGeometry(summary) {
  const plotHeight = CHART.bottom - CHART.top;
  const unit = (CHART.right - CHART.left) / VALUES.length;
  const toX = (value) => CHART.left + (value - 0.5) * unit;
  const bars = VALUES.map((x, index) => {
    const height = (summary.hundredths[index] * plotHeight) / TOTAL;
    const center = toX(x);
    return {
      value: x,
      center,
      x: center - CHART.barWidth / 2,
      y: CHART.bottom - height,
      width: CHART.barWidth,
      height,
      label: formatHundredths(summary.hundredths[index]),
    };
  });
  const gridlines = [0, 25, 50, 75, 100].map((hundredths) => ({
    y: CHART.bottom - (hundredths * plotHeight) / TOTAL,
    label: hundredths === 0 ? "0" : hundredths === TOTAL ? "1" : formatHundredths(hundredths),
  }));
  const meanX = toX(summary.mean);
  // The mean is 3, so the dashed line sits over the middle bar. It runs from the
  // bracket down to just above that bar's value label, so it never crosses the
  // number or splits the bar.
  const middleBar = bars[VALUES.indexOf(MEAN)];
  return {
    ...CHART,
    bars,
    gridlines,
    meanX,
    meanLine: {
      x: meanX,
      y1: CHART.bracketY,
      y2: Math.max(CHART.bracketY, middleBar.y - CHART.labelClearance),
    },
    bracket: {
      x1: toX(summary.mean - summary.sd),
      x2: toX(summary.mean + summary.sd),
      y: CHART.bracketY,
      label: summary.varianceHundredths === 0 ? `SD ${formatSd(0)}` : `SD ${formatSd(summary.sd)} each side`,
    },
  };
}

function checkPrediction(prediction) {
  if (!prediction || !DIRECTIONS.includes(prediction.mean) || !DIRECTIONS.includes(prediction.sd)) {
    throw new Error("A prediction needs a direction for both the mean and the standard deviation.");
  }
}

const LOCKED_VERBS = Object.freeze({
  up: "goes up",
  same: "stays the same",
  down: "goes down",
});

export function lockButtonLabel(locked) {
  return locked ? "Predictions locked" : "Lock in my predictions";
}

// Once locked, the note restates the prediction as the student's, never as a
// statement about B.
export function lockNote(prediction, locked) {
  if (locked) {
    checkPrediction(prediction);
    return `You predicted: mean ${LOCKED_VERBS[prediction.mean]}, standard deviation ${LOCKED_VERBS[prediction.sd]}.`;
  }
  if (DIRECTIONS.includes(prediction?.mean) && DIRECTIONS.includes(prediction?.sd)) {
    return "Ready. Once locked, your predictions stay fixed.";
  }
  return "Answer both questions to turn on Lock in my predictions.";
}

// Every note the lock row and the controls card can show. The page keeps an
// invisible copy of the longest one so those rows never grow.
export function allLockNotes() {
  const notes = [lockNote({ mean: null, sd: null }, false), lockNote({ mean: "up", sd: "up" }, false)];
  DIRECTIONS.forEach((mean) => DIRECTIONS.forEach((sd) => notes.push(lockNote({ mean, sd }, true))));
  return notes;
}

export function allControlNotes() {
  return [controlNote(false, null), controlNote(true, "ends"), controlNote(true, "near"), controlNote(true, null)];
}

export const longest = (strings) => strings.reduce((best, s) => (s.length > best.length ? s : best), "");

export function controlNote(locked, clampedBy) {
  if (!locked) return "These controls turn on after you lock in your predictions.";
  if (clampedBy === "ends") return "Nothing is left on 3. Lower the probability on 2 and 4 before you add more to 1 and 5.";
  if (clampedBy === "near") return "Nothing is left on 3. Lower the probability on 1 and 5 before you add more to 2 and 4.";
  return "B stays balanced around 3. Whatever you do not place on 1, 2, 4, or 5 stays on 3.";
}

export function feedbackPlaceholder(locked) {
  return locked
    ? "Predictions locked. Results appear after your first move in B."
    : "Results appear after you lock in your predictions and make your first move in B.";
}

export const NO_CHANGE = "No change: B already looks like that.";

function sameBars(first, second) {
  return first.hundredths.every((value, index) => value === second.hundredths[index]);
}

// Feedback on the last committed move in B, from `from` to `b`.
// The standard deviation sentence reports the direction of THAT move, so a
// student who piles everything on 3 and then moves some toward 1 and 5 is told
// the spread went up. The comparison with the fixed A is its own sentence, and it
// names what the variance measures (the average squared distance from 3) rather
// than claiming where values "typically" land, which the bars can contradict.
export function predictionFeedback(prediction, a, from, b) {
  checkPrediction(prediction);
  assertDistribution(a, "Distribution A");
  assertDistribution(from, "Distribution B before the move");
  assertDistribution(b, "Distribution B");
  const mean = `You predicted the mean would ${PHRASES[prediction.mean]}. It stayed at ${formatMean(b)}: B always gains or loses the same probability on each side of 3.`;

  const move = compareSpread(from, b);
  const moveSentence = move === "same"
    ? `Your last move left it at ${formatSd(b.sd)}.`
    : `Your last move took it from ${formatSd(from.sd)} to ${formatSd(b.sd)}, so it went ${move}.`;
  const briefMove = move === "same"
    ? `Standard deviation still ${formatSd(b.sd)}.`
    : `Standard deviation ${formatSd(b.sd)}, ${move} from ${formatSd(from.sd)}.`;

  const spreadVsA = compareSpread(a, b);
  const bVariance = formatHundredths(b.varianceHundredths);
  const aVariance = formatHundredths(a.varianceHundredths);
  let compare;
  let briefCompare;
  if (b.varianceHundredths === 0) {
    compare = "B is always 3, so no value lands away from the mean.";
    briefCompare = compare;
  } else if (sameBars(a, b)) {
    compare = "B now matches A.";
    briefCompare = compare;
  } else if (spreadVsA === "same") {
    compare = `B's variance (the average squared distance from 3) is ${bVariance}, the same as A's, even though B's bars are not A's.`;
    briefCompare = `Variance ${bVariance}, the same as A's.`;
  } else {
    const relation = spreadVsA === "up" ? "more" : "less";
    compare = `B's variance (the average squared distance from 3) is ${bVariance}, ${relation} than A's ${aVariance}.`;
    briefCompare = `Variance ${bVariance}, ${relation} than A's ${aVariance}.`;
  }

  // A move that lowers the spread while adding probability on 3 pulled
  // probability in toward the middle: the reverse of the move in the question.
  const pulledIn = move === "down" && b.hundredths[2] > from.hundredths[2];
  const opposite = pulledIn
    ? "That move pulled probability in toward 3, the opposite of the move in the question; try Push to the ends."
    : "";

  const sd = [`You predicted the standard deviation would ${PHRASES[prediction.sd]}.`, moveSentence, compare, opposite]
    .filter(Boolean)
    .join(" ");
  const brief = [briefMove, briefCompare, opposite].filter(Boolean).join(" ");
  return Object.freeze({ mean, sd, brief, move, spreadVsA, pulledIn });
}

// The longest feedback the page can show: "stay the same" is the longest
// prediction phrase, "went down" the longest direction, the same-variance-as-A
// sentence the longest comparison, and a pulled-in move adds the last sentence.
// From 0.15/0.01 to 0.15/0.00 the variance falls from 1.22 to 1.20 (A's) while
// the probability on 3 rises, which hits every one of those at once. The page
// keeps an invisible copy so the results card is already as tall as it gets.
export function feedbackGhost() {
  return predictionFeedback(
    { mean: "same", sd: "same" },
    summarize(A_HUNDREDTHS),
    summarize(hundredthsFromPair({ ends: 15, near: 1 })),
    summarize(hundredthsFromPair({ ends: 15, near: 0 })),
  );
}

// The sentence for the single live region after a committed move. The first
// move reads the full comparison with the prediction; later moves read a short
// update, so a run of keyboard steps is not a run of long sentences. A move the
// clamp refused says why.
export function moveAnnouncement(prediction, a, from, b, { first = false, refusedBy = null } = {}) {
  const limit = refusedBy ? controlNote(true, refusedBy) : "";
  if (sameBars(from, b)) return limit || NO_CHANGE;
  const feedback = predictionFeedback(prediction, a, from, b);
  return [limit, first ? `${feedback.mean} ${feedback.sd}` : feedback.brief].filter(Boolean).join(" ");
}
