import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import * as core from "../public/interactive/expected-value-lab/core.js";

const {
  BATCH_SIZES,
  BREAK_STRIP,
  CHART,
  CHART_NARROW,
  DEFAULT_SEED,
  MAX_PLAYS,
  PREDICTION_LIMIT,
  RECAP_MIN_PLAYS,
  SCENARIOS,
  SCENARIO_IDS,
  UNLOCK_SENTENCE,
  assertRun,
  attainableValues,
  buildChart,
  createMulberry32,
  createRun,
  describeChart,
  drawOutcome,
  equalsExpectedValue,
  expectedValue,
  expectedValueFraction,
  expectedValueIsAttainable,
  formatAmount,
  formatCount,
  formatDistance,
  formatExpected,
  formatOutcome,
  formatPrediction,
  getScenario,
  narrateBatch,
  narrateGameChange,
  narrateLock,
  narrateSingle,
  normalizeSeed,
  pageGates,
  parsePrediction,
  playMany,
  probabilityOf,
  recapLines,
  standardDeviation,
  summarizeRun,
  valuesList,
  variance,
  xAt,
  xDomainMax,
  yAt,
  yScale,
} = core;

const ASSET = new URL("../public/interactive/expected-value-lab/", import.meta.url);
const html = readFileSync(new URL("index.html", ASSET), "utf8");
const coreSource = readFileSync(new URL("core.js", ASSET), "utf8");
const TERM_PATTERN = /\b(?:Fall|Spring|Summer|Winter)\b|\b20\d{2}\b|\bpoint value\b/i;
const ALLOWED_URLS = new Set(["http://www.w3.org/2000/svg", "http://www.w3.org/1998/Math/MathML"]);
const GEOMETRIES = [CHART, CHART_NARROW];

function runTo(scenarioId, n, seed = DEFAULT_SEED) {
  const run = createRun({ scenarioId, seed });
  playMany(run, n);
  return run;
}

function withoutScriptsAndStyles(source) {
  return source.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, "");
}

function inlineModule(source) {
  const match = source.match(/<script type="module">([\s\S]*?)<\/script>/);
  assert.ok(match, "index.html has no inline module script.");
  return match[1];
}

function pathPoints(path) {
  return [...path.matchAll(/[ML]([\d.]+) ([\d.]+)/g)].map((m) => [Number(m[1]), Number(m[2])]);
}

/** Matches a game's E(X) as a whole token, so "$1,000" does not count as "$1". */
function expectedValuePattern(scenario) {
  const text = formatExpected(scenario).replace(/[$.]/g, "\\$&");
  return new RegExp(`(?<![\\d.$])${text}(?![\\d,]|\\.\\d)`);
}

// ------------------------------------------------------------------ the distributions

test("expected values are exact: die 3.5, ten dollar game $1, insurance $50", () => {
  assert.deepEqual(expectedValueFraction(SCENARIOS.die), { numerator: 21, denominator: 6 });
  assert.equal(expectedValue(SCENARIOS.die), 3.5);
  assert.equal(expectedValue(SCENARIOS.ten), 1);
  assert.equal(expectedValue(SCENARIOS.insurance), 50);
  // E(X) = 100(0.95) + (-900)(0.05) = 95 - 45 = 50
  assert.equal(100 * probabilityOf(SCENARIOS.insurance, 100) + -900 * probabilityOf(SCENARIOS.insurance, -900), 50);
});

test("probabilities match the scenario text and sum to 1", () => {
  for (const value of [1, 2, 3, 4, 5, 6]) assert.equal(probabilityOf(SCENARIOS.die, value), 1 / 6);
  assert.equal(probabilityOf(SCENARIOS.ten, 10), 0.1);
  assert.equal(probabilityOf(SCENARIOS.ten, 0), 0.9);
  assert.equal(probabilityOf(SCENARIOS.insurance, 100), 0.95);
  assert.equal(probabilityOf(SCENARIOS.insurance, -900), 0.05);
  assert.equal(probabilityOf(SCENARIOS.die, 3.5), 0);
  for (const id of SCENARIO_IDS) {
    const scenario = SCENARIOS[id];
    const total = attainableValues(scenario).reduce((sum, value) => sum + probabilityOf(scenario, value), 0);
    assert.ok(Math.abs(total - 1) < 1e-12, `${id} probabilities sum to ${total}`);
    for (const value of attainableValues(scenario)) {
      assert.match(scenario.description, new RegExp(formatOutcome(scenario, value).replace(/[$+]/g, "\\$&")));
    }
  }
  assert.match(SCENARIOS.insurance.description, /\$100 premium/);
  assert.match(SCENARIOS.insurance.description, /\$1,000/);
});

test("variance and standard deviation follow sum of (x - mu)^2 p(x)", () => {
  assert.ok(Math.abs(variance(SCENARIOS.die) - 35 / 12) < 1e-12);
  assert.equal(variance(SCENARIOS.ten), 9);
  assert.equal(standardDeviation(SCENARIOS.ten), 3);
  assert.equal(variance(SCENARIOS.insurance), 47500);
  assert.ok(Math.abs(standardDeviation(SCENARIOS.insurance) - 217.9449) < 1e-4);
});

test("no scenario can produce its own expected value, and the equality test is exact", () => {
  for (const id of SCENARIO_IDS) assert.equal(expectedValueIsAttainable(SCENARIOS[id]), false, id);
  assert.equal(equalsExpectedValue(SCENARIOS.die, 3.5), true);
  assert.equal(equalsExpectedValue(SCENARIOS.die, 3), false);
  assert.equal(equalsExpectedValue(SCENARIOS.ten, 1), true);
  assert.equal(equalsExpectedValue(SCENARIOS.insurance, 50), true);
  assert.equal(equalsExpectedValue(SCENARIOS.insurance, 100), false);
});

test("drawOutcome maps uniform draws to outcomes by integer weight, including both edges", () => {
  for (let face = 1; face <= 6; face += 1) {
    assert.equal(drawOutcome(SCENARIOS.die, () => (face - 0.5) / 6), face);
  }
  assert.equal(drawOutcome(SCENARIOS.die, () => 0), 1);
  assert.equal(drawOutcome(SCENARIOS.die, () => 0.9999999999), 6);
  assert.equal(drawOutcome(SCENARIOS.ten, () => 0.0999), 10);
  assert.equal(drawOutcome(SCENARIOS.ten, () => 0.1), 0);
  assert.equal(drawOutcome(SCENARIOS.insurance, () => 0.9499), 100);
  assert.equal(drawOutcome(SCENARIOS.insurance, () => 0.95), -900);
});

test("getScenario accepts only the three games", () => {
  for (const id of SCENARIO_IDS) assert.equal(getScenario(id).id, id);
  for (const bad of ["toString", "__proto__", "constructor", "", null, undefined, 1]) {
    assert.throws(() => getScenario(bad), RangeError, String(bad));
    if (bad !== undefined) assert.throws(() => createRun({ scenarioId: bad }), RangeError, String(bad));
  }
  assert.equal(createRun({ scenarioId: undefined }).scenarioId, "die");
});

// ------------------------------------------------------------------ seeded runs

test("mulberry32 is deterministic for a fixed seed and differs across seeds", () => {
  const first = createMulberry32(DEFAULT_SEED);
  const second = createMulberry32(DEFAULT_SEED);
  const a = Array.from({ length: 50 }, () => first());
  assert.deepEqual(a, Array.from({ length: 50 }, () => second()));
  const other = createMulberry32(DEFAULT_SEED + 1);
  assert.notDeepEqual(a, Array.from({ length: 50 }, () => other()));
  assert.ok(a.every((value) => value >= 0 && value < 1));
  assert.equal(DEFAULT_SEED, 253);
});

test("seeds are validated", () => {
  assert.equal(normalizeSeed("253"), 253);
  assert.equal(normalizeSeed(" 253 "), 253);
  assert.equal(normalizeSeed(0), 0);
  assert.equal(normalizeSeed(-0), 0);
  assert.equal(normalizeSeed(4294967295), 4294967295);
  for (const bad of [-1, 1.5, "", "  ", "abc", "-1", "1.5", "0x10", "1e3", 4294967296, "4294967296", Number.NaN, Infinity, true, null, undefined]) {
    assert.throws(() => normalizeSeed(bad), RangeError, String(bad));
  }
  assert.throws(() => createRun({ seed: null }), RangeError);
});

test("same seed and scenario give the same sequence, however the plays are batched", () => {
  for (const id of SCENARIO_IDS) {
    const batched = createRun({ scenarioId: id, seed: 253 });
    for (const size of [1, 10, 100, 1000]) playMany(batched, size);
    const single = runTo(id, 1111, 253);
    assert.deepEqual(batched.outcomes, single.outcomes, id);
    assert.deepEqual(batched.runningAverages, single.runningAverages, id);
    assert.notDeepEqual(runTo(id, 200, 254).outcomes, runTo(id, 200, 253).outcomes, id);
  }
});

test("a known run: fair die, seed 253 (these are the noscript figures)", () => {
  const run = createRun({ scenarioId: "die", seed: 253 });
  playMany(run, 1);
  assert.equal(run.outcomes[0], 3);
  playMany(run, 9);
  assert.equal(run.sum, 25);
  playMany(run, 90);
  assert.equal(run.sum, 361);
  playMany(run, 900);
  assert.equal(run.sum, 3429);
  assert.equal(summarizeRun(run).average, 3.429);
  assert.equal(run.equalCount, 0);
});

test("plays stop at the cap and partial batches are reported", () => {
  const run = createRun({ scenarioId: "ten" });
  assert.deepEqual(playMany(run, MAX_PLAYS - 1), { added: MAX_PLAYS - 1, capped: false, total: MAX_PLAYS - 1 });
  assert.deepEqual(playMany(run, 1000), { added: 1, capped: true, total: MAX_PLAYS });
  assert.deepEqual(playMany(run, 1), { added: 0, capped: true, total: MAX_PLAYS });
  assert.equal(run.outcomes.length, MAX_PLAYS);
  assert.throws(() => playMany(run, -1), RangeError);
  assert.throws(() => playMany(run, 1.5), RangeError);
  assert.deepEqual([...BATCH_SIZES], [1, 10, 100, 1000]);
});

test("summaries: empty run has no average; running averages are exact prefix means", () => {
  const empty = summarizeRun(createRun());
  assert.deepEqual(empty, { n: 0, last: null, average: null, expectedValue: 3.5, distance: null, equalCount: 0 });
  const run = runTo("insurance", 300);
  let sum = 0;
  run.outcomes.forEach((value, index) => {
    sum += value;
    assert.equal(run.runningAverages[index], sum / (index + 1));
  });
  const shown = summarizeRun(run);
  assert.equal(shown.average, sum / 300);
  assert.equal(shown.distance, sum / 300 - 50);
  assert.equal(shown.last, run.outcomes.at(-1));
});

test("the running average walks toward E(X) and no play ever equals it", () => {
  for (let seed = 1; seed <= 20; seed += 1) {
    const die = summarizeRun(runTo("die", MAX_PLAYS, seed));
    assert.ok(Math.abs(die.average - 3.5) < 0.15, `die seed ${seed}: ${die.average}`);
    assert.equal(die.equalCount, 0);
    const ten = summarizeRun(runTo("ten", MAX_PLAYS, seed));
    assert.ok(Math.abs(ten.average - 1) < 0.3, `ten seed ${seed}: ${ten.average}`);
    const insurance = summarizeRun(runTo("insurance", MAX_PLAYS, seed));
    assert.ok(Math.abs(insurance.average - 50) < 20, `insurance seed ${seed}: ${insurance.average}`);
  }
});

// ------------------------------------------------------------------ the invariant

test("assertRun passes on honest state and on the figures the page displays", () => {
  const run = runTo("die", 1234);
  assert.equal(assertRun(run), true);
  assert.equal(assertRun(run, summarizeRun(run)), true);
  assert.equal(assertRun(createRun(), summarizeRun(createRun())), true);
});

test("assertRun throws Error for every kind of corrupted state", () => {
  const cases = [
    ["stored sum drifts", (run) => { run.sum += 1; }, /stored sum/],
    ["running-average series is short", (run) => { run.runningAverages.pop(); }, /series has 99 points but there are 100 plays/],
    ["one running average is wrong", (run) => { run.runningAverages[40] += 1e-9; }, /running average at play 41/],
    ["equal-count is not a recount", (run) => { run.equalCount = 1; }, /recount gives 0/],
    ["an impossible outcome", (run) => {
      run.outcomes[5] = 7;
      run.sum = run.outcomes.reduce((a, b) => a + b, 0);
      let s = 0;
      run.runningAverages = run.outcomes.map((v, i) => (s += v) / (i + 1));
    }, /play 6 is 7, which X cannot take/],
    ["more plays than the limit", (run) => {
      run.outcomes = Array(MAX_PLAYS + 1).fill(1);
    }, /more than the 5000-play limit/],
  ];
  for (const [label, corrupt, message] of cases) {
    const run = runTo("die", 100);
    corrupt(run);
    assert.throws(() => assertRun(run), (error) => error instanceof Error && message.test(error.message), label);
  }
});

test("assertRun throws Error when the displayed figures disagree with a fresh count", () => {
  const run = runTo("insurance", 150);
  const good = summarizeRun(run);
  const displayCases = [
    [{ ...good, average: good.average + 0.01 }, /displayed running average/],
    [{ ...good, n: 149 }, /display shows 149 plays/],
    [{ ...good, equalCount: 2 }, /display shows 2 plays equal to E\(X\)/],
    [{ ...good, last: good.last === 100 ? -900 : 100 }, /displayed last outcome/],
  ];
  for (const [shown, message] of displayCases) {
    assert.throws(() => assertRun(run, shown), (error) => error instanceof Error && message.test(error.message));
  }
  assert.throws(() => assertRun(createRun(), { ...summarizeRun(createRun()), average: 0 }), Error);
});

// ------------------------------------------------------------------ what the page may show

test("pageGates: nothing plays or reveals before the prediction is locked", () => {
  for (const n of [0, 1, 150, MAX_PLAYS]) {
    const gates = pageGates({ locked: false, n, explainEarned: true });
    assert.deepEqual(gates.playDisabled, { 1: true, 10: true, 100: true, 1000: true }, `n=${n}`);
    assert.equal(gates.expectedShown, false);
    assert.equal(gates.recapShown, false);
    assert.equal(gates.explainEarned, false, "a game change clears the prediction, so the explanation is withheld again");
    assert.equal(gates.playReason, "Play buttons unlock after you lock in your prediction.");
  }
  assert.match(html, new RegExp(`<p class="status-line" id="play-reason">${pageGates({ locked: false, n: 0 }).playReason.replace(/\./g, "\\.")}</p>`));
});

test("pageGates: Play 1 first, then the batches, then the cap", () => {
  const start = pageGates({ locked: true, n: 0 });
  assert.deepEqual(start.playDisabled, { 1: false, 10: true, 100: true, 1000: true });
  assert.equal(start.startOverDisabled, true);
  assert.equal(start.expectedShown, true);
  const going = pageGates({ locked: true, n: 1 });
  assert.deepEqual(going.playDisabled, { 1: false, 10: false, 100: false, 1000: false });
  assert.equal(going.startOverDisabled, false);
  const full = pageGates({ locked: true, n: MAX_PLAYS });
  assert.deepEqual(full.playDisabled, { 1: true, 10: true, 100: true, 1000: true });
  assert.equal(full.atLimit, true);
  assert.match(full.playReason, /5,000-play limit/);
});

test("pageGates: the explanation is earned at 100 locked plays and survives Start over, not a game change", () => {
  assert.equal(pageGates({ locked: true, n: RECAP_MIN_PLAYS - 1 }).explainEarned, false);
  assert.equal(pageGates({ locked: true, n: RECAP_MIN_PLAYS - 1 }).recapShown, false);
  assert.equal(pageGates({ locked: true, n: RECAP_MIN_PLAYS }).explainEarned, true);
  assert.equal(pageGates({ locked: true, n: RECAP_MIN_PLAYS }).recapShown, true);
  // Start over or a new seed keeps the lock and empties the run.
  assert.equal(pageGates({ locked: true, n: 0, explainEarned: true }).explainEarned, true);
  // Choosing a game clears the lock.
  assert.equal(pageGates({ locked: false, n: 0, explainEarned: true }).explainEarned, false);
});

test("parsePrediction accepts ordinary numbers and refuses absurd ones", () => {
  assert.deepEqual(parsePrediction(""), { value: null, problem: null });
  assert.deepEqual(parsePrediction("  "), { value: null, problem: null });
  assert.deepEqual(parsePrediction("3.5"), { value: 3.5, problem: null });
  assert.deepEqual(parsePrediction("-40"), { value: -40, problem: null });
  assert.deepEqual(parsePrediction(String(PREDICTION_LIMIT)), { value: PREDICTION_LIMIT, problem: null });
  for (const bad of ["1e300", "1000001", "-1000001", "Infinity"]) {
    const parsed = parsePrediction(bad);
    assert.equal(parsed.value, null, bad);
    assert.match(parsed.problem, /^Enter a number/, bad);
  }
  assert.match(html, /<input id="prediction-number"[^>]*min="-1000000" max="1000000"/);
});

// ------------------------------------------------------------------ words and numbers

test("formatting: money signs, commas, two-decimal averages, no negative zero", () => {
  assert.equal(formatOutcome(SCENARIOS.insurance, -900), "-$900");
  assert.equal(formatOutcome(SCENARIOS.insurance, 100), "+$100");
  assert.equal(formatOutcome(SCENARIOS.ten, 10), "$10");
  assert.equal(formatOutcome(SCENARIOS.die, 6), "6");
  assert.equal(formatAmount(SCENARIOS.ten, 1.18), "$1.18");
  assert.equal(formatAmount(SCENARIOS.insurance, -12.5), "-$12.50");
  assert.equal(formatAmount(SCENARIOS.insurance, -0.001), "$0.00");
  assert.equal(formatAmount(SCENARIOS.die, -0.001), "0.00");
  assert.equal(formatExpected(SCENARIOS.die), "3.5");
  assert.equal(formatExpected(SCENARIOS.ten), "$1");
  assert.equal(formatExpected(SCENARIOS.insurance), "$50");
  assert.equal(formatDistance(SCENARIOS.die, 3.5), "exactly 0");
  assert.equal(formatDistance(SCENARIOS.insurance, 50), "exactly $0");
  assert.equal(formatDistance(SCENARIOS.die, 3.4996), "less than 0.01");
  assert.equal(formatDistance(SCENARIOS.die, 3.62), "0.12 above");
  assert.equal(formatDistance(SCENARIOS.insurance, 44), "$6.00 below");
  assert.equal(formatPrediction(SCENARIOS.insurance, -20), "-$20");
  assert.equal(formatPrediction(SCENARIOS.die, 3.14159), "3.1416");
  assert.equal(formatCount(5000), "5,000");
  assert.equal(valuesList(SCENARIOS.die), "1, 2, 3, 4, 5, and 6");
  assert.equal(valuesList(SCENARIOS.ten), "$0 and $10");
  assert.equal(valuesList(SCENARIOS.insurance), "-$900 and +$100");
});

test("the displayed average and the displayed distance always add up to E(X)", () => {
  // Die seed 0, play 8: the average is 2.625, shown as 2.63, so the distance must read 0.87.
  const eight = summarizeRun(runTo("die", 8, 0));
  assert.equal(eight.average, 2.625);
  assert.equal(formatAmount(SCENARIOS.die, eight.average), "2.63");
  assert.equal(formatDistance(SCENARIOS.die, eight.average), "0.87 below");
  let checked = 0;
  for (const id of SCENARIO_IDS) {
    const scenario = SCENARIOS[id];
    const mu = expectedValue(scenario);
    for (let seed = 0; seed < 12; seed += 1) {
      const run = runTo(id, 1200, seed);
      run.runningAverages.forEach((average) => {
        const shownAverage = Number(formatAmount(scenario, average).replace(/[$,]/g, ""));
        const distance = formatDistance(scenario, average);
        const match = distance.match(/^\$?([\d,.]+) (above|below)$/);
        if (!match) {
          assert.ok(/^exactly|^less than/.test(distance), distance);
          assert.equal(shownAverage, mu, `${id} seed ${seed}: ${distance} but the average shows ${shownAverage}`);
          return;
        }
        const gap = Number(match[1].replace(/,/g, "")) * (match[2] === "above" ? 1 : -1);
        assert.ok(Math.abs(shownAverage - gap - mu) < 1e-9, `${id} seed ${seed}: ${shownAverage} and ${distance} do not give ${mu}`);
        checked += 1;
      });
    }
  }
  assert.ok(checked > 40000);
});

test("sentences say plainly that no single play equals E(X)", () => {
  const die = runTo("die", 1);
  assert.equal(
    narrateSingle(SCENARIOS.die, summarizeRun(die)),
    "You rolled a 3. The expected value is 3.5, which no single roll can equal.",
  );
  playMany(die, 1);
  assert.equal(narrateSingle(SCENARIOS.die, summarizeRun(die)), "Play 2: you rolled a 3. The running average is 3.00, and E(X) is 3.5.");
  assert.match(narrateSingle(SCENARIOS.ten, summarizeRun(runTo("ten", 1))), /^You won \$0\. The expected value is \$1, which no single play can equal\.$/);
  assert.match(narrateSingle(SCENARIOS.insurance, summarizeRun(runTo("insurance", 1))), /insurer \+\$100\. The expected value is \$50, which no single policy can equal\./);

  const hundred = runTo("die", 100);
  assert.equal(
    narrateBatch(SCENARIOS.die, summarizeRun(hundred), { added: 90, capped: false }),
    "Added 90 plays. After 100 plays the running average is 3.61, 0.11 above E(X) = 3.5. Plays that equaled E(X): 0 of 100.",
  );
  const full = runTo("insurance", MAX_PLAYS);
  assert.equal(
    narrateBatch(SCENARIOS.insurance, summarizeRun(full), { added: 889, capped: true }),
    "Added 889 plays and reached the 5,000-play limit. After 5,000 plays the running average is $50.00, exactly E(X) = $50. Plays that equaled E(X): 0 of 5,000.",
  );
  assert.equal(
    narrateLock(SCENARIOS.die, { number: 3, canEqual: false, locked: true }),
    "Prediction locked. You predicted the average will settle near 3 and that no single play will equal it. Press Play 1.",
  );
  assert.equal(
    narrateGameChange(SCENARIOS.insurance),
    "Game changed to the small insurance policy. The run and your prediction were cleared. Make a new prediction for this game.",
  );
});

test("the chart description names the average, the gap to E(X), the attainable values, and any axis break", () => {
  assert.equal(
    describeChart(SCENARIOS.die, summarizeRun(runTo("die", 100)), { expectedShown: true }),
    "After 100 plays the running average is 3.61, which is 0.11 above the expected value of 3.5. Every individual roll is a whole number from 1 to 6, and none equals 3.5. The dashed expected value line sits between the possible rolls 3 and 4.",
  );
  assert.match(
    describeChart(SCENARIOS.insurance, summarizeRun(runTo("insurance", MAX_PLAYS)), { expectedShown: true }),
    /exactly the expected value of \$50\. Every individual policy gives the insurer either \+\$100 or -\$900, and none equals \$50\..*break above -\$900/,
  );
  assert.match(describeChart(SCENARIOS.ten, summarizeRun(createRun({ scenarioId: "ten" })), { expectedShown: true }), /^No plays yet\. A dashed line marks the expected value of \$1, between the possible winnings \$0 and \$10\..*break below \$10/);
  for (const id of SCENARIO_IDS) {
    const hidden = describeChart(SCENARIOS[id], summarizeRun(createRun({ scenarioId: id })), { expectedShown: false });
    assert.doesNotMatch(hidden, expectedValuePattern(SCENARIOS[id]), `${id} desc reveals E(X) before the lock`);
    assert.doesNotMatch(hidden, /dashed line sits|marks the expected value/);
  }
});

test("the prediction is shown back only once it is locked and n >= 100, with the reason no play can equal E(X)", () => {
  const prediction = { number: 3, canEqual: false, locked: true };
  assert.match(recapLines(SCENARIOS.die, { ...prediction, locked: false }, summarizeRun(runTo("die", 500)))[0], /^Lock in a prediction/);
  assert.match(recapLines(SCENARIOS.die, prediction, summarizeRun(runTo("die", RECAP_MIN_PLAYS - 1)))[0], /\(99 so far\)/);
  assert.deepEqual(recapLines(SCENARIOS.die, prediction, summarizeRun(runTo("die", 1000))), [
    "You predicted the average would settle near 3. After 1,000 plays it is 3.43, and E(X) is 3.5.",
    "You said a single play could not equal it. Plays that equaled 3.5: 0 of 1,000. None can, because X only takes the values 1, 2, 3, 4, 5, and 6.",
  ]);
  assert.match(recapLines(SCENARIOS.ten, { number: 2, canEqual: true, locked: true }, summarizeRun(runTo("ten", 100)))[1], /could equal it\..*values \$0 and \$10\.$/);
});

test("the explanation for one game never names another game's E(X), and its spread claims match simulation", () => {
  for (const id of SCENARIO_IDS) {
    const scenario = SCENARIOS[id];
    const texts = [scenario.notPossible, scenario.settle, scenario.writePrompt];
    assert.match(scenario.notPossible, expectedValuePattern(scenario));
    for (const other of SCENARIO_IDS.filter((item) => item !== id)) {
      for (const text of texts) assert.doesNotMatch(text, expectedValuePattern(SCENARIOS[other]), `${id}: "${text}" names ${other}'s E(X)`);
    }
    assert.match(scenario.settle, /insurer needs many policies/);
  }
  const explainSection = html.match(/<section class="explain[\s\S]*?<\/section>/)[0];
  const staticText = explainSection.replace(/<span id="(?:explain-not-possible|explain-settle|write-prompt)">[^<]*<\/span>/g, "");
  for (const id of SCENARIO_IDS) assert.doesNotMatch(staticText, expectedValuePattern(SCENARIOS[id]), `static explanation names ${id}'s E(X)`);
  assert.ok(explainSection.includes(`<span id="explain-not-possible">${SCENARIOS.die.notPossible}</span>`));
  assert.ok(explainSection.includes(`<span id="explain-settle">${SCENARIOS.die.settle}</span>`));
  assert.ok(explainSection.includes(`<span id="write-prompt">${SCENARIOS.die.writePrompt}</span>`));

  // "Typically about 0.04 / $0.06 / $5 from E(X) after 1,000 plays" is the median gap over seeds.
  const claims = { die: [0.03, 0.05, /about 0\.04 from 3\.5/], ten: [0.04, 0.08, /about \$0\.06 from \$1/], insurance: [4, 6, /about \$5 from \$50/] };
  for (const id of SCENARIO_IDS) {
    const [low, high, wording] = claims[id];
    const gaps = [];
    for (let seed = 0; seed < 401; seed += 1) {
      gaps.push(Math.abs(summarizeRun(runTo(id, 1000, seed)).distance));
    }
    gaps.sort((a, b) => a - b);
    const median = gaps[200];
    assert.ok(median >= low && median <= high, `${id} median gap at 1,000 plays is ${median}`);
    assert.match(SCENARIOS[id].settle, wording);
  }
});

test("every generated sentence is free of em dashes, exclamation marks, and term or year patterns", () => {
  const prediction = { number: 2.5, canEqual: true, locked: true };
  for (const id of SCENARIO_IDS) {
    const scenario = SCENARIOS[id];
    for (const n of [0, 1, 2, 10, 100, 1000, MAX_PLAYS]) {
      const run = runTo(id, n);
      const shown = summarizeRun(run);
      const texts = [
        describeChart(scenario, shown, { expectedShown: true }),
        describeChart(scenario, shown, { expectedShown: false }),
        ...recapLines(scenario, prediction, shown),
        narrateLock(scenario, prediction),
        narrateGameChange(scenario),
        pageGates({ locked: true, n }).playReason,
        scenario.description,
        scenario.writePrompt,
        scenario.notPossible,
        scenario.settle,
        UNLOCK_SENTENCE,
      ];
      if (n > 0) texts.push(narrateSingle(scenario, shown), narrateBatch(scenario, shown, { added: n, capped: false }));
      for (const text of texts) {
        assert.doesNotMatch(text, /[‒-―!]/, text);
        assert.doesNotMatch(text, TERM_PATTERN, text);
        assert.doesNotMatch(text, /^image of/i, text);
        assert.doesNotMatch(text, /equalled/, text);
      }
      const description = describeChart(scenario, shown, { expectedShown: true });
      assert.ok(description.length >= 40, description);
    }
    assert.match(scenario.writePrompt, new RegExp(formatExpected(scenario).replace("$", "\\$")));
  }
});

// ------------------------------------------------------------------ chart geometry

test("the play axis is log spaced and auto-extends in both drawings", () => {
  assert.equal(xDomainMax(0), 10);
  assert.equal(xDomainMax(10), 10);
  assert.equal(xDomainMax(11), 100);
  assert.equal(xDomainMax(1000), 1000);
  assert.equal(xDomainMax(1001), MAX_PLAYS);
  for (const geometry of GEOMETRIES) {
    for (const max of [10, 100, 1000, MAX_PLAYS]) {
      assert.equal(xAt(1, max, geometry), geometry.left);
      assert.ok(Math.abs(xAt(max, max, geometry) - geometry.right) < 1e-9);
    }
    assert.ok(Math.abs(xAt(10, 1000, geometry) - (geometry.left + (geometry.right - geometry.left) / 3)) < 1e-9);
  }
});

test("both drawings leave room for their labels inside the viewBox", () => {
  for (const geometry of GEOMETRIES) {
    assert.ok(geometry.left >= 60 && geometry.right + 56 <= geometry.width, geometry.name);
    assert.ok(geometry.top > 0 && geometry.xTitleBaseline <= geometry.height - 6, geometry.name);
    assert.ok(geometry.bottom + geometry.xLabelBaseline < geometry.xTitleBaseline - 12, geometry.name);
  }
  assert.ok(CHART_NARROW.width < CHART.width, "the narrow drawing uses fewer user units across");
  assert.match(html, /\.chart\[data-geometry="narrow"\] \.tick-label,\s*\.chart\[data-geometry="narrow"\] \.ev-label,\s*\.chart\[data-geometry="narrow"\] \.axis-title \{ font-size: 16px; \}/);
  assert.match(html, /matchMedia\("\(max-width: 560px\)"\)/);
});

test("the value axis is monotonic, and only the ten dollar game and the insurance policy are broken", () => {
  for (const geometry of GEOMETRIES) {
    for (const id of SCENARIO_IDS) {
      const scenario = SCENARIOS[id];
      const values = attainableValues(scenario);
      let previous = Infinity;
      for (let step = 0; step <= 2000; step += 1) {
        const value = values[0] + ((values.at(-1) - values[0]) * step) / 2000;
        const y = yAt(scenario, value, geometry);
        assert.ok(y <= previous + 1e-9, `${id} ${geometry.name} is not monotonic at ${value}`);
        assert.ok(y >= geometry.top && y <= geometry.bottom, `${id} ${geometry.name} leaves the plot at ${value}`);
        previous = y;
      }
    }
    const height = geometry.bottom - geometry.top;
    assert.deepEqual(yScale(SCENARIOS.die, geometry).breaks, []);
    const [tenBreak] = yScale(SCENARIOS.ten, geometry).breaks;
    assert.ok(Math.abs(tenBreak - (geometry.top + BREAK_STRIP * height)) < 1e-9);
    assert.ok(yAt(SCENARIOS.ten, 10, geometry) < tenBreak && yAt(SCENARIOS.ten, 1, geometry) > tenBreak);
    const [insuranceBreak] = yScale(SCENARIOS.insurance, geometry).breaks;
    assert.ok(Math.abs(insuranceBreak - (geometry.bottom - BREAK_STRIP * height)) < 1e-9);
    assert.ok(yAt(SCENARIOS.insurance, -900, geometry) > insuranceBreak && yAt(SCENARIOS.insurance, 50, geometry) < insuranceBreak);
  }
});

test("dots sit only on attainable values; the E(X) line sits clearly in the gap between them", () => {
  const minimumGap = { die: 20, ten: 45, insurance: 40 };
  for (const geometry of GEOMETRIES) {
    for (const id of SCENARIO_IDS) {
      const scenario = SCENARIOS[id];
      const run = runTo(id, MAX_PLAYS);
      const chart = buildChart(scenario, run, geometry);
      const allowedY = new Set(attainableValues(scenario).map((value) => Math.round(yAt(scenario, value, geometry) * 10) / 10));
      const dotYs = [...chart.dotPath.matchAll(/M([\d.]+) ([\d.]+)h0/g)].map((match) => Number(match[2]));
      assert.equal(dotYs.length, chart.dotCount);
      assert.ok(dotYs.length > 0);
      assert.ok(dotYs.every((y) => allowedY.has(y)), `${id} has a dot off an attainable value`);
      assert.ok(!allowedY.has(chart.expectedY), `${id} E(X) line coincides with an attainable value`);
      const gap = Math.min(...chart.yTicks.map((tick) => Math.abs(tick.y - chart.expectedY)));
      assert.ok(gap >= minimumGap[id] * ((geometry.bottom - geometry.top) / (CHART.bottom - CHART.top)), `${id} ${geometry.name}: E(X) is only ${gap} units from a band`);

      const points = pathPoints(chart.averagePath);
      const last = points.at(-1);
      assert.equal(last[0], Math.round(geometry.right * 10) / 10);
      assert.equal(last[1], Math.round(yAt(scenario, summarizeRun(run).average, geometry) * 10) / 10);
      assert.ok(points.every(([x, y]) => x >= geometry.left && x <= geometry.right && y >= geometry.top && y <= geometry.bottom));
      assert.ok(chart.averagePointCount <= 1200, `${id} draws ${chart.averagePointCount} average points`);
      assert.ok(chart.dotCount <= (geometry.right - geometry.left + 2) * attainableValues(scenario).length);
    }
  }
  const one = buildChart(SCENARIOS.die, runTo("die", 1));
  assert.match(one.averagePath, /^M66 174\.3h0$/);
  assert.deepEqual(buildChart(SCENARIOS.die, createRun()).dotPath, "");
});

test("the running average's walk onto E(X) uses a visible share of the plot in every game", () => {
  for (const geometry of GEOMETRIES) {
    const height = geometry.bottom - geometry.top;
    for (const id of SCENARIO_IDS) {
      const scenario = SCENARIOS[id];
      const run = runTo(id, MAX_PLAYS);
      const ys = run.runningAverages.slice(9).map((average) => yAt(scenario, average, geometry));
      const span = Math.max(...ys) - Math.min(...ys);
      assert.ok(span / height >= 0.18, `${id} ${geometry.name}: the walk from play 10 on spans ${span.toFixed(1)} of ${height}`);
    }
    // The insurance average after 100 plays is visibly off the line (seed 253: $70 against $50).
    const insurance = runTo("insurance", 100);
    const off = Math.abs(yAt(SCENARIOS.insurance, insurance.runningAverages[99], geometry) - yAt(SCENARIOS.insurance, 50, geometry));
    assert.ok(off >= 15, `insurance at 100 plays sits ${off} units from E(X)`);
  }
});

// ------------------------------------------------------------------ static source rules

test("source: no unseeded randomness, no remote requests, no term or year text", () => {
  for (const [name, source] of [["index.html", html], ["core.js", coreSource]]) {
    assert.doesNotMatch(source, /Math\.random\s*\(/, `${name} uses Math.random().`);
    assert.doesNotMatch(source, /(?:src|href)=["']https?:|url\(\s*["']?https?:|fetch\(|XMLHttpRequest|import\(\s*["']https?:/i, `${name} makes a request.`);
    for (const url of source.match(/https?:\/\/[^\s"'<>`]+/g) ?? []) {
      assert.ok(ALLOWED_URLS.has(url), `${name} contains ${url}`);
    }
    assert.doesNotMatch(source.replace(/https?:\/\/[^\s"'`]+/g, ""), TERM_PATTERN, `${name} contains a term, date, year, or point value.`);
    assert.doesNotMatch(source, /fonts\.googleapis\.com|fonts\.gstatic\.com|cdn\.jsdelivr\.net|unpkg|polyfill/i);
    assert.doesNotMatch(source, /—/, `${name} contains an em dash.`);
    assert.doesNotMatch(source, /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u, `${name} contains an emoji.`);
    assert.doesNotMatch(source, /equalled/, `${name} uses British "equalled".`);
  }
  assert.doesNotMatch(coreSource, /\bdocument\b|\bwindow\b/, "core.js touches the DOM.");
});

test("source: accessibility structure matches the house model", () => {
  const markup = withoutScriptsAndStyles(html);
  assert.doesNotMatch(markup, /<[^>]+\son[a-z]+\s*=/i, "an on* attribute is present.");
  assert.doesNotMatch(html, /tabindex/i);
  assert.doesNotMatch(html, /role=["']button["']/i);
  assert.equal((html.match(/aria-live=/g) ?? []).length, 1, "exactly one aria-live region");
  assert.match(html, /<p class="narration" id="narration" aria-live="polite">/);
  assert.match(html, /<noscript>[\s\S]*<table>[\s\S]*<\/noscript>/);
  assert.match(html, /prefers-reduced-motion/);
  assert.match(html, /font-variant-numeric:\s*tabular-nums/);
  assert.match(html, /:focus-visible/);
  assert.match(html, /button\[aria-pressed="true"\]:focus-visible \{ box-shadow: inset 0 -4px 0 #f2c94c, 0 0 0 1px #202124; \}/);
  assert.match(html, /font-family: Arial, Helvetica, sans-serif/);
  assert.match(html, /aria-pressed/);
  assert.match(html, /<div class="choice-row" role="group" aria-labelledby="scenario-title">/);
  // Withheld explanation: invisible but laid out, so its space is reserved from load.
  assert.match(html, /<section class="explain is-waiting" id="explain-box" aria-label="Explanation">\s*<p class="explain-wait" id="explain-wait">The explanation appears here after you lock in a prediction and play at least 100 times\.<\/p>\s*<details class="explain-details" id="explain" open>\s*<summary id="explain-summary">What is the expected value telling you\?<\/summary>/);
  assert.match(html, /\.explain\.is-waiting \.explain-details \{ visibility: hidden; \}/);
  assert.match(html, /<textarea id="write-sentence" rows="3"><\/textarea>/);
  assert.match(html, /textarea \{[^}]*resize: none;/);
  assert.match(html, /<label for="prediction-number">What will the average of many plays settle near\?<\/label>/);
  assert.match(html, /<legend>Will any single play ever equal that long-run average\?<\/legend>/);
  for (const id of ["play-1", "play-10", "play-100", "play-1000", "lock-prediction"]) {
    assert.match(html, new RegExp(`<button[^>]*id="${id}"[^>]*\\sdisabled`), `${id} is not disabled at load`);
  }
  assert.match(html, />Play 1,000<\/button>/);
  assert.match(html, /Results appear after your first play\./);
  assert.match(html, /a surprising run can be reproduced by reporting its seed/);
  assert.match(html, /value="253"/);
  // Button and input borders reach 3:1 against white.
  assert.doesNotMatch(html, /#8a96a8/);
  assert.match(html, /border: 1px solid #7d8a9c;/);

  const headingText = [...html.matchAll(/<(h[1-6]|title)\b[^>]*>([\s\S]*?)<\/\1>/g)].map((m) => m[2].replace(/<[^>]+>/g, ""));
  assert.ok(headingText.length >= 5);
  for (const text of headingText) {
    assert.doesNotMatch(text, /[^\x20-\x7e]/, `heading "${text}" is not plain ASCII`);
    assert.match(text.trim(), /^[A-Za-z]/, `heading "${text}" does not start with a word`);
  }
  assert.match(html, /<body>\s*<!--\s*Misconception targeted: "the expected value predicts the next outcome\."[\s\S]*?How the interaction targets it:[\s\S]*?-->/);
});

test("source: the scenario box reserves the longest description at every width", () => {
  const sizers = [...html.matchAll(/<p class="scenario-sizer" aria-hidden="true">([^<]+)<\/p>/g)].map((m) => m[1]);
  assert.deepEqual(sizers, SCENARIO_IDS.map((id) => SCENARIOS[id].description));
  assert.match(html, /\.scenario-sizer \{ visibility: hidden; \}/);
});

test("source: every inline svg is a described figure whose initial desc matches the first repaint", () => {
  const markup = withoutScriptsAndStyles(html);
  const svgs = [...markup.matchAll(/<svg\b[^>]*>/g)].map((m) => m[0]);
  assert.equal(svgs.length, 1);
  for (const tag of svgs) {
    assert.match(tag, /role="img"/);
    const labels = tag.match(/aria-labelledby="([^"]+)"/)[1].split(/\s+/);
    assert.equal(labels.length, 2);
    const title = markup.match(new RegExp(`<title id="${labels[0]}">([^<]+)</title>`));
    const desc = markup.match(new RegExp(`<desc id="${labels[1]}">([^<]+)</desc>`));
    assert.ok(title && title[1].trim(), "svg title missing");
    assert.ok(desc && desc[1].trim().length >= 40, "svg desc missing or short");
    assert.equal(desc[1], describeChart(SCENARIOS.die, summarizeRun(createRun()), { expectedShown: false }));
    assert.match(tag, new RegExp(`viewBox="0 0 ${CHART.width} ${CHART.height}"`));
  }
  assert.doesNotMatch(inlineModule(html), /<svg/, "script builds an svg element from markup");
});

test("source: the inline module imports only real exports, only ids that exist, and routes gating through pageGates", () => {
  const script = inlineModule(html);
  const importMatch = script.match(/import\s*\{([\s\S]*?)\}\s*from\s*"\.\/core\.js";/);
  assert.ok(importMatch, "module does not import ./core.js");
  const names = importMatch[1].split(",").map((name) => name.trim()).filter(Boolean);
  for (const name of names) assert.ok(name in core, `core.js does not export ${name}`);
  assert.equal((script.match(/\bimport\b/g) ?? []).length, 1);
  assert.match(script, /addEventListener/);
  assert.match(script, /function renderStats[\s\S]*?assertRun\(state\.run, shown\)/);
  assert.match(script, /function repaint\(\)[\s\S]*?pageGates\(\{[\s\S]*?renderStats\(/);
  assert.match(script, /function renderPlayControls\(gates\)[\s\S]*?gates\.playDisabled/);
  assert.match(script, /function renderExplain\(scenario, gates\)[\s\S]*?state\.explainEarned = gates\.explainEarned;/);
  assert.match(script, /function chooseScenario\(id\)[\s\S]*?state\.prediction = freshPrediction\(\);[\s\S]*?resetSeedBox\(\);/);
  assert.match(script, /function startOver\(\)[\s\S]*?resetSeedBox\(\);/);
  assert.match(script, /!earnedBefore && state\.explainEarned \? `\$\{message\} \$\{UNLOCK_SENTENCE\}`/);

  const markupIds = new Set([...withoutScriptsAndStyles(html).matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]));
  for (const [, id] of script.matchAll(/byId\("([^"]+)"\)/g)) {
    assert.ok(markupIds.has(id), `script looks up missing id #${id}`);
  }
  for (const [, attribute] of script.matchAll(/querySelectorAll\("\[(data-[a-z]+)\]"\)/g)) {
    assert.match(html, new RegExp(`${attribute}="`), `no element carries ${attribute}`);
  }
  for (const id of SCENARIO_IDS) assert.match(html, new RegExp(`data-scenario="${id}"`));
});

test("source: the noscript table is a real core.js run, not invented numbers", () => {
  const scenario = SCENARIOS.die;
  const run = createRun({ scenarioId: "die", seed: 253 });
  let played = 0;
  for (const checkpoint of [1, 10, 100, 1000]) {
    playMany(run, checkpoint - played);
    played = checkpoint;
    const shown = summarizeRun(run);
    const row = `<tr><th scope="row">${formatCount(shown.n)}</th><td>${formatOutcome(scenario, shown.last)}</td><td>${formatAmount(scenario, shown.average)}</td><td>${formatDistance(scenario, shown.average)}</td><td>${shown.equalCount} of ${formatCount(shown.n)}</td></tr>`;
    assert.ok(html.includes(row), `noscript is missing the row ${row}`);
  }
  assert.match(html, /seed 253/);
});
