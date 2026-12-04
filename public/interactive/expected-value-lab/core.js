// Expected Value Convergence Lab: pure logic. No DOM access, no network, no unseeded randomness.
//
// Every outcome is an integer and every probability is an integer weight over an integer
// total, so E(X) is an exact fraction, running sums are exact integers, and the invariant
// in assertRun can compare averages with === instead of a tolerance.

const UINT32_MAX = 0xffffffff;
const EN = "en-US";

export const DEFAULT_SEED = 253;
export const MAX_PLAYS = 5000;
export const BATCH_SIZES = Object.freeze([1, 10, 100, 1000]);
export const RECAP_MIN_PLAYS = 100;
export const PREDICTION_LIMIT = 1000000;

function freezeScenario(scenario) {
  scenario.outcomes = Object.freeze(scenario.outcomes.map((outcome) => Object.freeze({ ...outcome })));
  if (scenario.axisWindow) Object.freeze(scenario.axisWindow);
  return Object.freeze(scenario);
}

// Insurance numbers. The Section 4.3 overview example ("Real-World Application: Insurance
// Policy") sells a $10,000 policy for $290 with a 0.001 chance of a claim, so X = +290 with
// probability 0.999 and X = -9,710 with probability 0.001, E(X) = $280. It was read first and
// NOT used: a 1,000-policy run has no claim at all about 37% of the time (0.999^1000 = 0.368),
// so the running average sits flat at $290, and on an axis from -$9,710 to $290 the $10 gap
// to $280 is under one pixel. The average would never visibly settle within 1,000 plays.
// The spec's fallback is used instead: premium $100, payout $1,000 with probability 0.05.
//
// axisWindow. On a plain linear axis the insurance E(X) line sits 12 of 270 chart units from
// the +$100 band, so the running average's whole walk fits in about 10 screen pixels, and the
// ten dollar game's walk fits in the bottom tenth of the plot. For those two games the axis
// is broken: values inside the view range get most of the plot height, and the far outcome
// (-$900, or $10) sits in a short strip past a marked break. The scale stays monotonic, so
// the running-average line is never clamped; it only passes through the compressed strip in
// the first few plays. The windows were chosen by simulation over 4,000 seeds: the insurance
// average dips below -$110 after play 10 in 3.5% of runs (0.2% after play 30), and the ten
// dollar average rises above $3.50 after play 10 in 2% of runs.
export const SCENARIOS = Object.freeze({
  die: freezeScenario({
    id: "die",
    label: "Fair die",
    name: "the fair die",
    description: "Roll one fair die. X is the number rolled: 1, 2, 3, 4, 5, or 6, each with probability 1/6.",
    money: false,
    signed: false,
    outcomes: [1, 2, 3, 4, 5, 6].map((value) => ({ value, weight: 1 })),
    axisWindow: null,
    playNoun: "roll",
    valuesNoun: "rolls",
    unitHint: "(number rolled)",
    attainableSummary: "Every individual roll is a whole number from 1 to 6",
    singleOutcome: (text) => `You rolled a ${text}.`,
    notPossible: "No single roll of a die is 3.5.",
    settle:
      "Die rolls are not very spread out: after 1,000 rolls the average is typically about 0.04 from 3.5. The insurance gain is far more spread out and settles far more slowly, which is why an insurer needs many policies.",
    writePrompt: "Write one sentence saying what 3.5 means to someone who has just rolled a 6.",
  }),
  ten: freezeScenario({
    id: "ten",
    label: "Ten dollar game",
    name: "the ten dollar game",
    description: "One play pays $10 with probability 0.1 and $0 with probability 0.9. X is what you win on one play.",
    money: true,
    signed: false,
    outcomes: [
      { value: 10, weight: 1 },
      { value: 0, weight: 9 },
    ],
    axisWindow: { low: -0.3, high: 3.5 },
    axisBreakNote: "The vertical axis has a break below $10 that shortens an empty stretch",
    playNoun: "play",
    valuesNoun: "winnings",
    unitHint: "(dollars)",
    attainableSummary: "Every individual play wins either $0 or $10",
    singleOutcome: (text) => `You won ${text}.`,
    notPossible: "No play of this game pays $1.",
    settle:
      "This game is more spread out than a die: after 1,000 plays the average is typically about $0.06 from $1. The insurance gain is far more spread out and settles far more slowly, which is why an insurer needs many policies.",
    writePrompt: "Write one sentence saying what $1 means to someone who has just won $10.",
  }),
  insurance: freezeScenario({
    id: "insurance",
    label: "Small insurance policy",
    name: "the small insurance policy",
    description:
      "An insurer sells one policy for a $100 premium and pays $1,000 if there is a claim, which happens with probability 0.05. X is the insurer's gain: +$100 with probability 0.95, or -$900 with probability 0.05.",
    money: true,
    signed: true,
    outcomes: [
      { value: 100, weight: 19 },
      { value: -900, weight: 1 },
    ],
    axisWindow: { low: -110, high: 120 },
    axisBreakNote: "The vertical axis has a break above -$900 that shortens an empty stretch",
    playNoun: "policy",
    valuesNoun: "gains",
    unitHint: "(dollars)",
    attainableSummary: "Every individual policy gives the insurer either +$100 or -$900",
    singleOutcome: (text) => `This policy gave the insurer ${text}.`,
    notPossible: "No policy gains the insurer $50.",
    settle:
      "The insurance gain is very spread out: one claim wipes out nine policies' gains. After 1,000 policies the average is typically about $5 from $50, a big miss on a $50 profit, so an insurer needs many policies.",
    writePrompt: "Write one sentence saying what $50 means to an insurer that just paid a $1,000 claim.",
  }),
});

export const SCENARIO_IDS = Object.freeze(Object.keys(SCENARIOS));

export function getScenario(id) {
  if (typeof id !== "string" || !Object.hasOwn(SCENARIOS, id)) throw new RangeError(`Unknown scenario: ${String(id)}.`);
  return SCENARIOS[id];
}

// ---------------------------------------------------------------- seeded randomness

export function normalizeSeed(value) {
  const message = `Seed must be a whole number from 0 through ${UINT32_MAX}.`;
  let seed;
  if (typeof value === "number") {
    seed = value;
  } else if (typeof value === "string" && /^\d+$/.test(value.trim())) {
    seed = Number(value.trim());
  } else {
    throw new RangeError(message);
  }
  if (!Number.isInteger(seed) || seed < 0 || seed > UINT32_MAX) {
    throw new RangeError(message);
  }
  return seed >>> 0;
}

export function createMulberry32(seedValue) {
  let seed = normalizeSeed(seedValue);
  return function random() {
    seed = (seed + 0x6d2b79f5) >>> 0;
    let value = seed;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------------------------------------------------------------- the distribution

export function weightTotal(scenario) {
  return scenario.outcomes.reduce((total, outcome) => total + outcome.weight, 0);
}

export function probabilityOf(scenario, value) {
  const outcome = scenario.outcomes.find((item) => item.value === value);
  return outcome ? outcome.weight / weightTotal(scenario) : 0;
}

/** E(X) = sum of x p(x), kept as an exact integer fraction. */
export function expectedValueFraction(scenario) {
  return {
    numerator: scenario.outcomes.reduce((total, outcome) => total + outcome.value * outcome.weight, 0),
    denominator: weightTotal(scenario),
  };
}

export function expectedValue(scenario) {
  const { numerator, denominator } = expectedValueFraction(scenario);
  return numerator / denominator;
}

/** Variance = sum of (x - mu)^2 p(x). */
export function variance(scenario) {
  const mu = expectedValue(scenario);
  const total = weightTotal(scenario);
  return scenario.outcomes.reduce((sum, outcome) => sum + (outcome.value - mu) ** 2 * outcome.weight, 0) / total;
}

export function standardDeviation(scenario) {
  return Math.sqrt(variance(scenario));
}

/** Exact test: value equals E(X) exactly when value * denominator === numerator. */
export function equalsExpectedValue(scenario, value) {
  const { numerator, denominator } = expectedValueFraction(scenario);
  return value * denominator === numerator;
}

export function expectedValueIsAttainable(scenario) {
  return scenario.outcomes.some((outcome) => equalsExpectedValue(scenario, outcome.value));
}

export function attainableValues(scenario) {
  return scenario.outcomes.map((outcome) => outcome.value).sort((a, b) => a - b);
}

export function drawOutcome(scenario, random) {
  const total = weightTotal(scenario);
  const pick = Math.floor(random() * total);
  let cumulative = 0;
  for (const outcome of scenario.outcomes) {
    cumulative += outcome.weight;
    if (pick < cumulative) return outcome.value;
  }
  return scenario.outcomes[scenario.outcomes.length - 1].value;
}

// ---------------------------------------------------------------- a run of plays

export function createRun({ scenarioId = "die", seed = DEFAULT_SEED } = {}) {
  getScenario(scenarioId);
  const normalized = normalizeSeed(seed);
  return {
    scenarioId,
    seed: normalized,
    random: createMulberry32(normalized),
    outcomes: [],
    runningAverages: [],
    sum: 0,
    equalCount: 0,
  };
}

/** Adds up to `count` plays without passing MAX_PLAYS. Returns how many were added. */
export function playMany(run, count) {
  if (!Number.isInteger(count) || count < 0) {
    throw new RangeError("Play count must be a nonnegative whole number.");
  }
  const scenario = getScenario(run.scenarioId);
  const room = MAX_PLAYS - run.outcomes.length;
  const added = Math.max(0, Math.min(count, room));
  for (let index = 0; index < added; index += 1) {
    const value = drawOutcome(scenario, run.random);
    run.outcomes.push(value);
    run.sum += value;
    run.runningAverages.push(run.sum / run.outcomes.length);
    if (equalsExpectedValue(scenario, value)) run.equalCount += 1;
  }
  assertRun(run);
  return { added, capped: added < count, total: run.outcomes.length };
}

/** The figures the page writes to the screen. */
export function summarizeRun(run) {
  const scenario = getScenario(run.scenarioId);
  const n = run.outcomes.length;
  const mu = expectedValue(scenario);
  const average = n === 0 ? null : run.sum / n;
  return {
    n,
    last: n === 0 ? null : run.outcomes[n - 1],
    average,
    expectedValue: mu,
    distance: average === null ? null : average - mu,
    equalCount: run.equalCount,
  };
}

/**
 * The arithmetic invariant, recomputed from the stored outcomes on every call.
 * Throws Error when the stored or displayed figures disagree with a fresh count.
 * Pass `shown` (the object whose numbers are on screen) to check the display too.
 */
export function assertRun(run, shown) {
  const scenario = getScenario(run.scenarioId);
  const allowed = new Set(attainableValues(scenario));
  const n = run.outcomes.length;

  if (n > MAX_PLAYS) {
    throw new Error(`Invariant failed: ${n} plays is more than the ${MAX_PLAYS}-play limit.`);
  }
  if (run.runningAverages.length !== n) {
    throw new Error(
      `Invariant failed: the running-average series has ${run.runningAverages.length} points but there are ${n} plays.`,
    );
  }

  let freshSum = 0;
  let freshEqual = 0;
  for (let index = 0; index < n; index += 1) {
    const value = run.outcomes[index];
    if (!allowed.has(value)) {
      throw new Error(`Invariant failed: play ${index + 1} is ${value}, which X cannot take.`);
    }
    freshSum += value;
    if (equalsExpectedValue(scenario, value)) freshEqual += 1;
    if (run.runningAverages[index] !== freshSum / (index + 1)) {
      throw new Error(
        `Invariant failed: running average at play ${index + 1} is ${run.runningAverages[index]}, but the outcomes give ${freshSum / (index + 1)}.`,
      );
    }
  }
  if (run.sum !== freshSum) {
    throw new Error(`Invariant failed: stored sum ${run.sum} does not equal the fresh sum ${freshSum}.`);
  }
  if (run.equalCount !== freshEqual) {
    throw new Error(
      `Invariant failed: stored count of plays equal to E(X) is ${run.equalCount}, but a recount gives ${freshEqual}.`,
    );
  }

  if (shown) {
    const freshAverage = n === 0 ? null : freshSum / n;
    if (shown.n !== n) {
      throw new Error(`Invariant failed: the display shows ${shown.n} plays, but ${n} are stored.`);
    }
    if (shown.average !== freshAverage) {
      throw new Error(
        `Invariant failed: the displayed running average ${shown.average} does not equal the sum of outcomes divided by n, ${freshAverage}.`,
      );
    }
    if (shown.equalCount !== freshEqual) {
      throw new Error(
        `Invariant failed: the display shows ${shown.equalCount} plays equal to E(X), but a recount gives ${freshEqual}.`,
      );
    }
    if (shown.last !== (n === 0 ? null : run.outcomes[n - 1])) {
      throw new Error("Invariant failed: the displayed last outcome is not the last stored play.");
    }
  }
  return true;
}

// ---------------------------------------------------------------- what the page may show

/** Reads the typed prediction. A blank box is not a problem yet; a huge number is. */
export function parsePrediction(raw) {
  const text = String(raw ?? "").trim();
  if (text === "") return { value: null, problem: null };
  const value = Number(text);
  if (!Number.isFinite(value)) return { value: null, problem: "Enter a number for where the average will settle." };
  if (Math.abs(value) > PREDICTION_LIMIT) {
    return { value: null, problem: `Enter a number from -${formatCount(PREDICTION_LIMIT)} to ${formatCount(PREDICTION_LIMIT)}.` };
  }
  return { value, problem: null };
}

/**
 * Every gate the page applies, as one pure decision. The explanation is earned only while
 * the current game's prediction is locked, so choosing another game (which clears the
 * prediction) withholds it again until that game is predicted and played 100 times.
 */
export function pageGates({ locked, n, explainEarned = false }) {
  const atLimit = n >= MAX_PLAYS;
  const earned = Boolean(locked) && (Boolean(explainEarned) || n >= RECAP_MIN_PLAYS);
  const playDisabled = {};
  for (const size of BATCH_SIZES) playDisabled[size] = !locked || atLimit || (size > 1 && n === 0);
  let playReason;
  if (!locked) playReason = "Play buttons unlock after you lock in your prediction.";
  else if (atLimit) playReason = `This run reached the ${formatCount(MAX_PLAYS)}-play limit. Start over to play again.`;
  else if (n === 0) playReason = "Start with a single play. The other play buttons unlock after it.";
  else playReason = `Each button adds that many plays to the same run, up to ${formatCount(MAX_PLAYS)} in total.`;
  return {
    playDisabled,
    startOverDisabled: n === 0,
    expectedShown: Boolean(locked),
    recapShown: Boolean(locked) && n >= RECAP_MIN_PLAYS,
    explainEarned: earned,
    atLimit,
    playReason,
  };
}

// ---------------------------------------------------------------- formatting

function fixed(value, digits) {
  const rounded = Number(value.toFixed(digits));
  return (Object.is(rounded, -0) ? 0 : rounded).toLocaleString(EN, {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

function trimmed(value, maxDigits) {
  const rounded = Number(value.toFixed(maxDigits));
  return (Object.is(rounded, -0) ? 0 : rounded).toLocaleString(EN, { maximumFractionDigits: maxDigits });
}

export function formatCount(n) {
  return n.toLocaleString(EN);
}

function money(text, negative, signed) {
  if (negative) return `-$${text}`;
  return signed ? `+$${text}` : `$${text}`;
}

/** One outcome of X, as a student would read it. */
export function formatOutcome(scenario, value) {
  if (!scenario.money) return String(value);
  return money(trimmed(Math.abs(value), 2), value < 0, scenario.signed && value > 0);
}

/** An average or a distance, always two decimals. */
export function formatAmount(scenario, value, digits = 2) {
  if (!scenario.money) return fixed(value, digits);
  const text = fixed(Math.abs(value), digits);
  const negative = value < 0 && text !== fixed(0, digits);
  return money(text, negative, false);
}

export function formatExpected(scenario) {
  const mu = expectedValue(scenario);
  if (!scenario.money) return trimmed(mu, 4);
  return money(trimmed(Math.abs(mu), 4), mu < 0, false);
}

/** Echo a student's typed prediction without inventing precision. */
export function formatPrediction(scenario, value) {
  if (!scenario.money) return trimmed(value, 4);
  return money(trimmed(Math.abs(value), 4), value < 0 && trimmed(Math.abs(value), 4) !== "0", false);
}

/** "1, 2, 3, 4, 5, and 6" or "-$900 and +$100". */
export function valuesList(scenario) {
  const parts = attainableValues(scenario).map((value) => formatOutcome(scenario, value));
  if (parts.length === 2) return `${parts[0]} and ${parts[1]}`;
  return `${parts.slice(0, -1).join(", ")}, and ${parts.at(-1)}`;
}

// The distance is taken from the average as displayed (two decimals), so the shown average
// and the shown distance always add up to E(X). E(X) has at most two decimals in every game.
function distanceParts(scenario, average) {
  const mu = expectedValue(scenario);
  if (average === mu) return { kind: "exact" };
  const difference = Number((Number(average.toFixed(2)) - mu).toFixed(2));
  if (difference === 0) return { kind: "tiny", text: scenario.money ? "$0.01" : "0.01" };
  return {
    kind: "gap",
    text: formatAmount(scenario, Math.abs(difference)),
    direction: difference > 0 ? "above" : "below",
  };
}

/** For the numbers panel: "0.12 above", "less than 0.01", or "exactly 0". */
export function formatDistance(scenario, average) {
  const parts = distanceParts(scenario, average);
  if (parts.kind === "exact") return scenario.money ? "exactly $0" : "exactly 0";
  return parts.kind === "tiny" ? `less than ${parts.text}` : `${parts.text} ${parts.direction}`;
}

/** In a sentence: "0.12 above <target>", "less than 0.01 from <target>", or "exactly <target>". */
export function distancePhrase(scenario, average, target) {
  const parts = distanceParts(scenario, average);
  if (parts.kind === "exact") return `exactly ${target}`;
  return parts.kind === "tiny" ? `less than ${parts.text} from ${target}` : `${parts.text} ${parts.direction} ${target}`;
}

function playsWord(n) {
  return n === 1 ? "play" : "plays";
}

/** The attainable values just below and just above E(X). */
export function neighbours(scenario) {
  const mu = expectedValue(scenario);
  const values = attainableValues(scenario);
  const below = values.filter((value) => value < mu).pop();
  const above = values.find((value) => value > mu);
  return { below, above };
}

// ---------------------------------------------------------------- sentences

export function narrateLock(scenario, prediction) {
  const where = formatPrediction(scenario, prediction.number);
  const single = prediction.canEqual
    ? "a single play could equal it"
    : "no single play will equal it";
  return `Prediction locked. You predicted the average will settle near ${where} and that ${single}. Press Play 1.`;
}

export function narrateSingle(scenario, summary) {
  const outcome = scenario.singleOutcome(formatOutcome(scenario, summary.last));
  const ev = formatExpected(scenario);
  const attainable = expectedValueIsAttainable(scenario);
  if (summary.n === 1) {
    return attainable
      ? `${outcome} The expected value is ${ev}, which a single ${scenario.playNoun} can equal.`
      : `${outcome} The expected value is ${ev}, which no single ${scenario.playNoun} can equal.`;
  }
  return `Play ${formatCount(summary.n)}: ${outcome.charAt(0).toLowerCase()}${outcome.slice(1, -1)}. The running average is ${formatAmount(scenario, summary.average)}, and E(X) is ${ev}.`;
}

export function narrateBatch(scenario, summary, result) {
  const added = `Added ${formatCount(result.added)} ${playsWord(result.added)}`;
  const limit = result.capped ? ` and reached the ${formatCount(MAX_PLAYS)}-play limit` : "";
  const distance = distancePhrase(scenario, summary.average, `E(X) = ${formatExpected(scenario)}`);
  return `${added}${limit}. After ${formatCount(summary.n)} ${playsWord(summary.n)} the running average is ${formatAmount(scenario, summary.average)}, ${distance}. Plays that equaled E(X): ${formatCount(summary.equalCount)} of ${formatCount(summary.n)}.`;
}

/** Appended once, on the play that first reveals the comparison and the explanation. */
export const UNLOCK_SENTENCE = "Your prediction is now compared with the results, and the explanation is ready.";

export function narrateGameChange(scenario) {
  return `Game changed to ${scenario.name}. The run and your prediction were cleared. Make a new prediction for this game.`;
}

/** The SVG <desc>, rewritten on every repaint. */
export function describeChart(scenario, summary, { expectedShown }) {
  const ev = formatExpected(scenario);
  const { below, above } = neighbours(scenario);
  const between = `between the possible ${scenario.valuesNoun} ${formatOutcome(scenario, below)} and ${formatOutcome(scenario, above)}`;
  if (!expectedShown) {
    const axis = scenario.axisBreakNote ? ` ${scenario.axisBreakNote}.` : "";
    return `An empty chart for ${scenario.name}. The vertical axis shows the values X can take and the horizontal axis counts plays.${axis} The expected value line and the plays appear after you lock in a prediction.`;
  }
  const axis = scenario.axisBreakNote
    ? ` ${scenario.axisBreakNote}, so the gap between the dashed line and the nearest possible value is easy to see.`
    : "";
  if (summary.n === 0) {
    return `No plays yet. A dashed line marks the expected value of ${ev}, ${between}. ${scenario.attainableSummary}, so no single ${scenario.playNoun} can land on the line.${axis}`;
  }
  const gap = `which is ${distancePhrase(scenario, summary.average, `the expected value of ${ev}`)}`;
  const equal = summary.equalCount === 0
    ? `none equals ${ev}`
    : `${formatCount(summary.equalCount)} of them equal ${ev}`;
  return `After ${formatCount(summary.n)} ${playsWord(summary.n)} the running average is ${formatAmount(scenario, summary.average)}, ${gap}. ${scenario.attainableSummary}, and ${equal}. The dashed expected value line sits ${between}.${axis}`;
}

/** Prediction shown back against the result, once n >= RECAP_MIN_PLAYS. */
export function recapLines(scenario, prediction, summary) {
  if (!prediction || !prediction.locked) {
    return [`Lock in a prediction, then play at least ${RECAP_MIN_PLAYS} times to see it compared with the results.`];
  }
  if (summary.n < RECAP_MIN_PLAYS) {
    return [`Your prediction is compared with the results once you reach ${RECAP_MIN_PLAYS} plays (${formatCount(summary.n)} so far).`];
  }
  const n = formatCount(summary.n);
  const ev = formatExpected(scenario);
  return [
    `You predicted the average would settle near ${formatPrediction(scenario, prediction.number)}. After ${n} plays it is ${formatAmount(scenario, summary.average)}, and E(X) is ${ev}.`,
    `You said a single play ${prediction.canEqual ? "could" : "could not"} equal it. Plays that equaled ${ev}: ${formatCount(summary.equalCount)} of ${n}. None can, because X only takes the values ${valuesList(scenario)}.`,
  ];
}

// ---------------------------------------------------------------- the chart geometry

// Two drawings of the same chart. The wide one is used above 560px of viewport width. Below
// that the wide viewBox would shrink its labels to 6 or 7 screen pixels, so the narrow one
// uses fewer user units across; the page sets larger label sizes for it in CSS.
export const CHART = Object.freeze({
  name: "wide",
  width: 640,
  height: 340,
  left: 66,
  right: 566,
  top: 16,
  bottom: 286,
  tickGap: 8,
  tickLabelDrop: 5,
  xLabelBaseline: 21,
  xTitleBaseline: 332,
  yTitleX: 14,
  evNameRise: 4,
  evValueDrop: 12,
  xTitle: "Play number (log scale, so plays 1 to 10 stay visible)",
});

export const CHART_NARROW = Object.freeze({
  name: "narrow",
  width: 400,
  height: 312,
  left: 74,
  right: 344,
  top: 14,
  bottom: 252,
  tickGap: 7,
  tickLabelDrop: 6,
  xLabelBaseline: 23,
  xTitleBaseline: 302,
  yTitleX: 17,
  evNameRise: 5,
  evValueDrop: 14,
  xTitle: "Play number (log scale)",
});

export const CHART_GEOMETRIES = Object.freeze({ wide: CHART, narrow: CHART_NARROW });

/** Share of the plot height given to the far outcome past an axis break. */
export const BREAK_STRIP = 0.15;

const X_TICKS = Object.freeze({
  10: [1, 2, 5, 10],
  100: [1, 10, 100],
  1000: [1, 10, 100, 1000],
  [MAX_PLAYS]: [1, 10, 100, 1000, MAX_PLAYS],
});

export function xDomainMax(n) {
  return [10, 100, 1000, MAX_PLAYS].find((max) => n <= max) ?? MAX_PLAYS;
}

/** Log-spaced play axis: play 1 at the left edge, play xmax at the right. */
export function xAt(play, xmax, geometry = CHART) {
  return geometry.left + ((geometry.right - geometry.left) * Math.log10(play)) / Math.log10(xmax);
}

/**
 * A monotonic, piecewise-linear value axis. Without an axisWindow it is one linear segment
 * over the attainable range plus 8% padding. With one, the view range takes the plot height
 * less a BREAK_STRIP share for each side that holds an outcome outside the view range, and that
 * strip maps linearly from the view edge out to the outcome plus 25% padding.
 */
export function yScale(scenario, geometry = CHART) {
  const { top, bottom } = geometry;
  const values = attainableValues(scenario);
  const min = values[0];
  const max = values[values.length - 1];
  const view = scenario.axisWindow;
  const segments = [];
  const breaks = [];
  if (!view) {
    const pad = (max - min) * 0.08;
    segments.push({ low: min - pad, high: max + pad, yLow: bottom, yHigh: top });
  } else {
    const height = bottom - top;
    const below = min < view.low;
    const above = max > view.high;
    const mainBottom = below ? bottom - BREAK_STRIP * height : bottom;
    const mainTop = above ? top + BREAK_STRIP * height : top;
    if (below) {
      segments.push({ low: min - (view.low - min) * 0.25, high: view.low, yLow: bottom, yHigh: mainBottom });
      breaks.push(mainBottom);
    }
    segments.push({ low: view.low, high: view.high, yLow: mainBottom, yHigh: mainTop });
    if (above) {
      segments.push({ low: view.high, high: max + (max - view.high) * 0.25, yLow: mainTop, yHigh: top });
      breaks.push(mainTop);
    }
  }
  const last = segments.length - 1;
  function at(value) {
    let index = 0;
    while (index < last && value > segments[index].high) index += 1;
    const s = segments[index];
    return s.yLow + ((s.yHigh - s.yLow) * (value - s.low)) / (s.high - s.low);
  }
  return { at, breaks, segments };
}

export function yAt(scenario, value, geometry = CHART) {
  return yScale(scenario, geometry).at(value);
}

const round1 = (value) => Math.round(value * 10) / 10;

/**
 * Drawing instructions for the current run. The math uses every play; the drawing is
 * thinned so that at most one dot per attainable value per viewBox unit is emitted and a
 * running-average point is skipped only when it moves less than 0.75 across and 1.5 up.
 */
export function buildChart(scenario, run, geometry = CHART) {
  const n = run.outcomes.length;
  const xmax = xDomainMax(n);
  const scale = yScale(scenario, geometry);
  const xTicks = X_TICKS[xmax].map((play) => ({ play, x: round1(xAt(play, xmax, geometry)), label: formatCount(play) }));
  const yTicks = attainableValues(scenario).map((value) => ({
    value,
    y: round1(scale.at(value)),
    label: formatOutcome(scenario, value),
  }));

  const dotKeys = new Set();
  const dotParts = [];
  const averageParts = [];
  let lastX = -Infinity;
  let lastY = -Infinity;
  for (let index = 0; index < n; index += 1) {
    const play = index + 1;
    const x = xAt(play, xmax, geometry);
    const value = run.outcomes[index];
    const dotKey = `${Math.round(x)}|${value}`;
    if (!dotKeys.has(dotKey)) {
      dotKeys.add(dotKey);
      dotParts.push(`M${round1(x)} ${round1(scale.at(value))}h0`);
    }
    const y = scale.at(run.runningAverages[index]);
    if (play === 1 || play === n || x - lastX >= 0.75 || Math.abs(y - lastY) >= 1.5) {
      averageParts.push(`${averageParts.length === 0 ? "M" : "L"}${round1(x)} ${round1(y)}`);
      lastX = x;
      lastY = y;
    }
  }
  if (averageParts.length === 1) averageParts.push("h0");

  return {
    geometry,
    xmax,
    xTicks,
    yTicks,
    breaks: scale.breaks.map(round1),
    expectedY: round1(scale.at(expectedValue(scenario))),
    dotPath: dotParts.join(""),
    averagePath: averageParts.join(""),
    dotCount: dotParts.length,
    averagePointCount: averageParts.filter((part) => part !== "h0").length,
  };
}
