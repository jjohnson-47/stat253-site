import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as core from "../public/interactive/section-5-5-binomial-normal/core.js";
import * as normal from "../public/interactive/section-5-3-normal-explorer/core.js";

const assetDir = new URL("../public/interactive/section-5-5-binomial-normal/", import.meta.url);
const html = readFileSync(new URL("index.html", assetDir), "utf8");
const coreSource = readFileSync(new URL("core.js", assetDir), "utf8");

const close = (actual, expected, tol, what) => assert.ok(Math.abs(actual - expected) <= tol, `${what}: ${actual} vs ${expected}`);
const build = (n, p, event, a, b = a) => {
  const model = core.solveModel(n, p);
  core.assertModel(model);
  const s = core.solveEvent(model, event, a, b);
  core.assertAnswer(model, s);
  return { model, s };
};

// Real output of /opt/homebrew/bin/Rscript (R 4.6.1), sprintf("%.17g"), generated 2026-09-27.
const R = {
  coin: { approx: 0.028716559816001803, exact: 0.028443966820490434 },       // P(x >= 60), n = 100, p = 0.5
  week6: { approx: 0.73842776398605059, exact: 0.73857301846924983, lo3: 25.303061543300934, hi3: 54.696938456699066, sigma: 4.8989794855663558 },
  skewed: { approx: 0.24207333417683358, exact: 0.35848592240854221, lo3: -1.9240383034426891, hi3: 3.9240383034426891 }, // P(x = 0), n = 20, p = 0.05
  skewedLe1: { approx: 0.69602055391250039, exact: 0.73583952494384985 },
  votersLe10: { approx: 0.24678139485169476, exact: 0.2446627966836071 },   // n = 20, p = 0.6
  coinAt60: 0.022750131948179212,   // pnorm(60, 50, 5, lower.tail = FALSE)
  coinAt605: 0.017864420562816556,  // pnorm(60.5, 50, 5, lower.tail = FALSE)
  dbinom150: 0.038908377503982655,  // dbinom(150, 500, 0.3)
  pbinom140: 0.17716848963141718,   // pbinom(140, 500, 0.3)
  tiny0: 0.36769542477096406,       // dbinom(0, 1000, 0.001), used here at n = 500 below via its own value
};

test("this asset's normal curve is the Normal Area Explorer's, bit for bit", () => {
  for (let z = -40; z <= 40; z += 0.173) {
    assert.equal(core.Phi(z), normal.Phi(z), `Phi(${z})`);
    assert.equal(core.PhiUpper(z), normal.PhiUpper(z), `PhiUpper(${z})`);
  }
});

test("the Week 6 examples: the coin 0.0287 against 0.0284, and 0.7384 against 0.7386", () => {
  const coin = build(100, 0.5, "ge", 60);
  close(coin.s.approx, R.coin.approx, 1e-15, "coin approximation");
  close(coin.s.exact, R.coin.exact, 1e-14, "coin exact");
  assert.deepEqual([core.fmtProb(coin.s.approx), core.fmtProb(coin.s.exact)], ["0.0287", "0.0284"]);
  assert.equal(core.zLines(coin.model, coin.s)[0], "z = (59.5 − 50)/5 = 1.90 for the lower boundary");
  const w6 = build(100, 0.4, "between", 35, 45);
  close(w6.s.approx, R.week6.approx, 1e-14, "Week 6 approximation");
  close(w6.s.exact, R.week6.exact, 1e-13, "Week 6 exact");
  assert.deepEqual([core.fmtProb(w6.s.approx), core.fmtProb(w6.s.exact)], ["0.7384", "0.7386"]);
  assert.equal(core.normalEventText(w6.s), "the normal area from 34.5 to 45.5");
  close(w6.model.sigma, R.week6.sigma, 1e-15, "sigma");
  assert.equal(core.verdict(w6.model).text, "μ − 3σ = 25.30 and μ + 3σ = 54.70. Both lie within 0 to 100, so the book's check says the normal approximation is reasonable.");
  assert.equal(core.comparison(w6.s).words, "The approximation is 0.000145 lower than the exact probability.");
  assert.equal(core.comparison(coin.s).difference, "+0.000273");
});

test("large n is not enough: n = 20 and p = 0.05 fails the book's check at mu - 3 sigma = -1.92", () => {
  const { model, s } = build(20, 0.05, "eq", 0);
  close(model.lo3, R.skewed.lo3, 1e-14, "mu - 3 sigma");
  assert.equal(model.inside, false);
  const v = core.verdict(model);
  assert.equal(v.ok, false);
  assert.equal(v.text, "μ − 3σ = −1.92 and μ + 3σ = 3.92. The interval reaches below 0, so the book's check fails: use the binomial distribution itself.");
  close(s.approx, R.skewed.approx, 1e-15, "skewed approximation");
  close(s.exact, R.skewed.exact, 1e-15, "skewed exact");
  const le1 = build(20, 0.05, "le", 1);
  close(le1.s.approx, R.skewedLe1.approx, 1e-15, "P(x <= 1) approximation");
  close(le1.s.exact, R.skewedLe1.exact, 1e-15, "P(x <= 1) exact");
  assert.match(core.verdict(core.solveModel(30, 0.97)).text, /reaches above 30/);
  assert.match(core.verdict(core.solveModel(4, 0.5)).text, /reaches below 0 and above 4/);
  // Exactly on the boundary counts as inside, even where floating point lands a hair outside it.
  for (const [n, p, lo3, hi3] of [[36, 0.2, "0.00", "14.40"], [36, 0.8, "21.60", "36.00"], [81, 0.1, "0.00", "16.20"]]) {
    const m = core.solveModel(n, p);
    assert.equal(m.inside, true, `n = ${n}, p = ${p}`);
    assert.ok(core.verdict(m).text.startsWith(`μ − 3σ = ${lo3} and μ + 3σ = ${hi3}. Both lie within 0 to ${n}`), core.verdict(m).text);
    assert.equal(core.stripModel(m, 400).outside.length, 0);
  }
  assert.match(core.verdict(core.solveModel(6, 0.4)).text, /μ \+ 3σ = 6\.00\. The interval reaches below 0, so/);
  assert.match(core.verdict(core.solveModel(1, 0.1)).text, /μ \+ 3σ = 1\.00\. The interval reaches below 0, so/);
  assert.equal(core.endText(-0.003, 10), "−0.003");
  assert.equal(core.endText(10.004, 10), "10.004");
});

test("the presets are the pages' examples", () => {
  assert.deepEqual(Object.values(core.PRESETS).map((p) => [p.n, p.p, p.event, p.a]), [[100, 0.5, "ge", 60], [100, 0.4, "between", 35], [20, 0.05, "eq", 0]]);
  assert.equal(core.PRESETS.week6.b, 45);
});

test("the exact binomial is computed in log space and sums to 1 within 1e-9", () => {
  for (const n of [1, 2, 5, 20, 99, 100, 250, 500]) {
    for (const p of [0.001, 0.01, 0.05, 0.3, 0.5, 0.77, 0.99, 0.999]) {
      const m = core.solveModel(n, p);
      assert.ok(core.assertModel(m));
      assert.ok(Math.abs(m.total - 1) <= 1e-9, `n = ${n}, p = ${p}: total ${m.total}`);
    }
  }
  const big = core.solveModel(500, 0.3);
  // The log-factorial table limits a pmf value to about 1e-12 relative at n = 500; see core.js.
  close(big.pmf[150], R.dbinom150, R.dbinom150 * 5e-12, "dbinom(150, 500, 0.3)");
  close(core.solveEvent(big, "le", 140, 140).exact, R.pbinom140, R.pbinom140 * 5e-12, "pbinom(140, 500, 0.3)");
  // A direct product would underflow here; log space does not.
  assert.ok(core.solveModel(500, 0.5).pmf[250] > 0.035);
  assert.throws(() => core.binomialPmf(501, 0.5), RangeError);
  assert.throws(() => core.binomialPmf(10, 1), RangeError);
});

test("continuity correction: the whole bars the event names, and a +/- 0.5 in the right direction", () => {
  assert.deepEqual(core.correctedBounds("le", 10), { lower: null, upper: 10.5 });
  assert.deepEqual(core.correctedBounds("ge", 60), { lower: 59.5, upper: null });
  assert.deepEqual(core.correctedBounds("between", 35, 45), { lower: 34.5, upper: 45.5 });
  assert.deepEqual(core.correctedBounds("eq", 7), { lower: 6.5, upper: 7.5 });
  assert.deepEqual(core.eventBars("ge", 60, 60, 100), [60, 100]);
  assert.deepEqual(core.eventBars("le", 10, 10, 20), [0, 10]);
  const voters = build(20, 0.6, "le", 10);
  close(voters.s.approx, R.votersLe10.approx, 1e-15, "P(x <= 10) approximation");
  close(voters.s.exact, R.votersLe10.exact, 1e-15, "P(x <= 10) exact");
  assert.equal(core.eventText("between", 35, 45), "P(35 ≤ x ≤ 45)");
  assert.deepEqual(core.EVENT_LABELS, { le: "x ≤ a", ge: "x ≥ a", between: "a ≤ x ≤ b", eq: "x = a" });
});

test("predicting the boundary: three choices, and feedback that says what a wrong choice costs", () => {
  const coin = build(100, 0.5, "ge", 60);
  const [q] = core.boundaryChoices(coin.s);
  assert.deepEqual(q, { side: "lower", count: 60, choices: [59.5, 60, 60.5], correct: 59.5 });
  assert.equal(core.boundaryFeedback(coin.model, coin.s, { lower: 59.5 }), "Lower boundary 59.5: right. The bar for 60 covers 59.5 to 60.5, and the event includes all of it.");
  assert.equal(core.boundaryFeedback(coin.model, coin.s, { lower: 60 }), "Lower boundary 60: not quite. The bar for 60 covers 59.5 to 60.5, and the event includes all of it. Start at 59.5; 60 leaves out half of that bar and gives 0.0228.");
  assert.equal(core.fmtProb(R.coinAt60), "0.0228");
  assert.match(core.boundaryFeedback(coin.model, coin.s, { lower: 60.5 }), /60\.5 leaves out the whole bar and gives 0\.0179\.$/);
  assert.equal(core.fmtProb(R.coinAt605), "0.0179");
  const w6 = build(100, 0.4, "between", 35, 45);
  assert.deepEqual(core.boundaryChoices(w6.s).map((x) => [x.side, x.correct]), [["lower", 34.5], ["upper", 45.5]]);
  assert.equal(core.boundaryQuestion("upper", 45), "Where should the normal area stop, for the bar at 45?");
  assert.match(core.boundaryFeedback(w6.model, w6.s, null), /^You skipped the prediction\./);
  const eq = build(20, 0.05, "eq", 0);
  assert.equal(core.boundaryChoices(eq.s).length, 2);
  assert.match(core.boundaryFeedback(eq.model, eq.s, { lower: -0.5, upper: 0 }), /^Lower boundary −0\.5: right\. .* Upper boundary 0: not quite\. .* Stop at 0\.5;/);
});

test("the R lines follow the Week 6 R guide and print what R prints", () => {
  const w6 = build(100, 0.4, "between", 35, 45);
  assert.equal(core.rCode(w6.model, w6.s), [
    "n <- 100; p <- 0.4; mu <- n * p; sigma <- sqrt(n * p * (1 - p))",
    "pnorm(45.5, mu, sigma) - pnorm(34.5, mu, sigma)",
    "# normal approximation: 0.738428",
    "pbinom(45, size = n, prob = p) - pbinom(34, size = n, prob = p)",
    "# exact probability: 0.738573",
  ].join("\n"));
  const coin = build(100, 0.5, "ge", 60);
  assert.match(core.rCode(coin.model, coin.s), /\npnorm\(59\.5, mu, sigma, lower\.tail = FALSE\)\n# normal approximation: 0\.028717\npbinom\(59, size = n, prob = p, lower\.tail = FALSE\)\n# exact probability: 0\.028444$/);
  const le = build(20, 0.6, "le", 10);
  assert.match(core.rCode(le.model, le.s), /\npnorm\(10\.5, mu, sigma\)\n.*\npbinom\(10, size = n, prob = p\)\n/);
  const eq = build(20, 0.05, "eq", 0);
  assert.match(core.rCode(eq.model, eq.s), /\npnorm\(0\.5, mu, sigma\) - pnorm\(-0\.5, mu, sigma\)\n.*\ndbinom\(0, size = n, prob = p\)\n/);
  const from0 = build(10, 0.5, "between", 0, 3);
  assert.match(core.rCode(from0.model, from0.s), /\npbinom\(3, size = n, prob = p\)\n/);
});

test("the in-page invariants throw on corrupted states", () => {
  const { model, s } = build(100, 0.4, "between", 35, 45);
  assert.throws(() => core.assertModel({ ...model, total: 1 + 2e-9 }), /add to/);
  assert.throws(() => core.assertModel({ ...model, mean: model.mean + 0.01 }), /not np/);
  assert.throws(() => core.assertModel({ ...model, inside: !model.inside }), /verdict disagrees/);
  assert.throws(() => core.assertAnswer(model, { ...s, exact: 1.1 }), /not between 0 and 1/);
  assert.throws(() => core.assertAnswer(model, { ...s, complement: s.complement + 1e-6 }), /do not add to 1/);
  assert.throws(() => core.assertAnswer(model, { ...s, bounds: { lower: 35, upper: 45.5 } }), /a ± 0\.5/);
  assert.throws(() => core.assertAnswer(model, { ...s, difference: 0 }), /approximation minus exact/);
  assert.throws(() => core.solveEvent(model, "gt", 1, 1), RangeError);
});

test("input checks: whole counts from 0 to n, 0 < p < 1, b above a", () => {
  const ok = core.validateQuestion({ event: "ge", n: "100", p: "0.5", a: "60", b: "" });
  assert.equal(ok.valid, true);
  assert.equal(core.validateQuestion({ event: "ge", n: "100.5", p: "0.5", a: "60" }).messages.n, "Use a whole number from 1 to 500.");
  assert.equal(core.validateQuestion({ event: "ge", n: "100", p: "0", a: "60" }).messages.p, "Use a p from 0.0001 to 0.9999.");
  assert.equal(core.validateQuestion({ event: "ge", n: "100", p: "0.00001", a: "60" }).messages.p, "Use a p from 0.0001 to 0.9999.");
  assert.equal(core.validateQuestion({ event: "ge", n: "100", p: "0.5", a: "60.5" }).messages.a, "A count is a whole number.");
  assert.equal(core.validateQuestion({ event: "ge", n: "100", p: "0.5", a: "101" }).messages.a, "Use a count from 0 to 100.");
  assert.equal(core.validateQuestion({ event: "between", n: "100", p: "0.5", a: "45", b: "45" }).messages.b, "b must be greater than a.");
});

test("the description names the bars and says nothing about the answer before the reveal", () => {
  const { model, s } = build(100, 0.5, "ge", 60);
  const before = core.describe(model, s, false);
  assert.match(before, /The event P\(x ≥ 60\) is the bars from 60 to 100\. Those bars are marked\./);
  assert.doesNotMatch(before, /0\.028|59\.5/);
  assert.match(core.describe(model, s, true), /exact probability 0\.0284\. Dashed line: the normal area above 59\.5, 0\.0287\.$/);
  const one = build(20, 0.05, "eq", 0);
  assert.match(core.describe(one.model, one.s, false), /is the bar at 0\. That bar is marked\./);
});

test("chart: the window keeps the middle of the curve, the named bounds, and 0 or n when the check fails", () => {
  const coin = build(100, 0.5, "ge", 60);
  assert.deepEqual(core.chartWindow(coin.model, coin.s), { lo: 30, hi: 70 });
  const low = build(100, 0.5, "le", 10);
  assert.deepEqual(core.chartWindow(low.model, low.s), { lo: 10, hi: 70 });
  const skew = build(20, 0.05, "eq", 0);
  assert.equal(core.chartWindow(skew.model, skew.s).lo, 0);
  const top = build(30, 0.97, "ge", 29);
  assert.equal(core.chartWindow(top.model, top.s).hi, 30);
});

test("chart and strip labels stay inside and never overlap, at every width", () => {
  const cases = [[100, 0.5, "ge", 60], [100, 0.4, "between", 35, 45], [20, 0.05, "eq", 0], [500, 0.37, "ge", 123], [30, 0.97, "ge", 29],
    [7, 0.02, "eq", 0], [500, 0.001, "le", 3], [12, 0.5, "between", 5, 6]];
  for (const [n, p, event, a, b] of cases) {
    const { model, s } = build(n, p, event, a, b ?? a);
    for (let width = 260; width <= 1100; width += 20) {
      for (const revealed of [false, true]) {
        const m = core.chartModel(model, s, revealed, width);
        const boxes = core.labelBoxes(m);
        for (const box of boxes) assert.ok(box.x0 >= 0 && box.x1 <= m.width, `${box.text} leaves the chart at ${width} (n = ${n})`);
        for (let i = 0; i < boxes.length; i += 1) {
          for (let j = i + 1; j < boxes.length; j += 1) {
            const [u, v] = [boxes[i], boxes[j]];
            if (u.y !== v.y) continue;
            assert.ok(u.x1 <= v.x0 || v.x1 <= u.x0, `"${u.text}" and "${v.text}" overlap at ${width} (n = ${n})`);
          }
        }
        assert.ok(m.bars.every((bar) => Number.isFinite(bar.left) && Number.isFinite(bar.top)));
      }
      const st = core.stripModel(model, width);
      const [lo, hi] = st.labels.slice(2);
      assert.ok(lo.x + lo.half + 8 <= hi.x - hi.half, `interval labels overlap at ${width} (n = ${n}, p = ${p})`);
      for (const l of st.labels) assert.ok(l.x - l.half >= 0 && l.x + l.half <= st.width, `${l.text} leaves the strip at ${width}`);
    }
  }
});

test("no em dashes and no emoji in anything a student reads", () => {
  const texts = [];
  for (const [n, p] of [[100, 0.5], [20, 0.05], [30, 0.97], [500, 0.37]]) {
    const model = core.solveModel(n, p);
    texts.push(core.modelLine(model), core.verdict(model).text);
    for (const event of core.EVENTS) {
      const a = Math.floor(n / 3);
      const s = core.solveEvent(model, event, a, Math.min(n, a + 4));
      texts.push(core.describe(model, s, true), core.describe(model, s, false), ...core.zLines(model, s), core.comparison(s).words,
        core.normalEventText(s), core.boundaryFeedback(model, s, null));
      const wrong = {};
      for (const q of core.boundaryChoices(s)) wrong[q.side] = q.count;
      texts.push(core.boundaryFeedback(model, s, wrong));
    }
  }
  assert.doesNotMatch(html, /—/);
  assert.doesNotMatch(html, /[\u{1F300}-\u{1FAFF}]/u);
  for (const t of texts) {
    assert.doesNotMatch(t, /—/, `em dash in: ${t.slice(0, 80)}`);
    assert.doesNotMatch(t, /[\u{1F300}-\u{1FAFF}]/u);
    assert.doesNotMatch(t, /NaN|undefined|Infinity/);
  }
});

test("static source: self-contained, accessible, sized in pixels, and free of banned patterns", () => {
  for (const source of [html, coreSource]) {
    assert.doesNotMatch(source, /desmos|mathjax|polyfill|googleapis|gstatic|jsdelivr|unpkg|cdnjs/i);
    assert.doesNotMatch(source, /<script[^>]+src=["']https?:/i);
    assert.doesNotMatch(source, /(?<=\d)(?:vh|vw|vmin|vmax|svh|lvh|dvh)\b/);
    assert.doesNotMatch(source, /Math\.random/);
  }
  assert.match(html, /<noscript>/);
  assert.match(html, /aria-live="polite"/);
  assert.match(html, /prefers-reduced-motion/);
  assert.match(html, /<svg id="chart"[^>]*role="img"[^>]*aria-labelledby="chart-title chart-desc"/);
  assert.match(html, /<svg id="strip"[^>]*role="img"[^>]*aria-labelledby="strip-title strip-desc"/);
  for (const attr of ["data-event", "data-preset"]) {
    const buttons = html.match(new RegExp(`<button type="button" ${attr}="[^"]+" aria-pressed="(?:true|false)"`, "g")) || [];
    assert.ok(buttons.length >= 3, `${attr} toggles need aria-pressed`);
  }
  for (const id of ["n", "p", "a", "b"]) {
    assert.match(html, new RegExp(`<label for="${id}">`), `${id} needs a label`);
    assert.match(html, new RegExp(`<input id="${id}-range" type="range"[^>]*aria-label="[^"]+"`), `${id} slider needs a name`);
  }
  assert.match(html, /<fieldset id="lower-set"[\s\S]*<legend id="lower-legend">/);
  assert.match(html, /#answer-body\[data-shown="false"\] \{ visibility: hidden; \}/);
  assert.match(html, /\/\* reserve-heights: generated/);
  assert.match(html, /function solve\(q\) \{[\s\S]*assertModel\(model\);[\s\S]*assertAnswer\(model, s\);/);
});

test("the noscript panel uses the numbers core.js computes", () => {
  const noscript = html.slice(html.indexOf("<noscript>"), html.indexOf("</noscript>"));
  const coin = build(100, 0.5, "ge", 60);
  const w6 = build(100, 0.4, "between", 35, 45);
  for (const text of ["z = (59.5 &minus; 50)/5 = 1.90", `the area is ${core.fmtProb(coin.s.approx)}`, `exact binomial probability is ${core.fmtProb(coin.s.exact)}`,
    `which is ${core.fmtProb(w6.s.approx)}`, `exact probability is ${core.fmtProb(w6.s.exact)}`, "&minus;1.92 is below 0"]) {
    assert.ok(noscript.includes(text), `noscript is missing ${text}`);
  }
});

test("the context line, the headline and the chart's text alternative", () => {
  assert.equal(core.contextLine(core.PRESETS.coin, false), "Fair coin: x counts heads in 100 tosses of a fair coin.");
  assert.equal(core.contextLine(core.PRESETS.coin, true), "Your own count: x is binomial with the n and p below.");
  const coin = build(100, 0.5, "ge", 60);
  assert.equal(core.headline(coin.s), "P(x ≥ 60) ≈ the normal area above 59.5 = 0.0287");
  const far = build(100, 0.5, "ge", 90);
  assert.equal(core.headline(far.s), "P(x ≥ 90) ≈ the normal area above 89.5 < 0.0001");
  assert.equal(core.chartDescription(coin.model, coin.s), "Bars for x = 30 to 70, one per count; the tallest is at x = 50, with probability 0.0796. The normal curve peaks at μ = 50.");
});

test("near-certain events never make the page's checks throw, for every n up to 500", () => {
  for (let n = 1; n <= core.MAX_N; n += 1) {
    for (const p of [0.19, 0.2, 0.5, 0.81]) {
      const model = core.solveModel(n, p);
      core.assertModel(model);
      for (const [event, a, b] of [["ge", 0, 0], ["le", n, n], ["between", 0, n], ["between", Math.floor(n * 0.3), Math.ceil(n * 0.7)]]) {
        if (event === "between" && b <= a) continue;
        const s = core.solveEvent(model, event, a, b);
        core.assertAnswer(model, s);
      }
    }
  }
  const all = build(100, 0.5, "ge", 0);
  assert.equal(all.s.exact, 1);
  assert.equal(core.comparison(all.s).difference, "0.000000");
});

test("feedback for two wrong boundaries reports what the pair gives", () => {
  const skew = build(20, 0.05, "eq", 0);
  const both = core.boundaryFeedback(skew.model, skew.s, { lower: 0, upper: 0 });
  assert.match(both, /Together, your boundaries give 0: a single point has no area under a curve\.$/);
  assert.doesNotMatch(both, /gives 0\.1515|gives 0\.0905/);
  const w6 = build(100, 0.4, "between", 35, 45);
  assert.match(core.boundaryFeedback(w6.model, w6.s, { lower: 35.5, upper: 44.5 }), /Together, your boundaries give 0\.6417\.$/);
  assert.match(core.boundaryFeedback(w6.model, w6.s, { lower: 35, upper: 45.5 }), /35 leaves out half of that bar and gives 0\.7155\. Upper boundary 45\.5: right\./);
  assert.match(core.boundaryFeedback(w6.model, w6.s, null), /it is the step students most often get wrong\.$/);
});

test("chart: whole-number ticks, and boundary labels clear of each other, the legend and the y axis", () => {
  const cases = [[3, 0.5, "eq", 0], [20, 0.05, "eq", 0], [100, 0.4, "between", 35, 45], [100, 0.5, "between", 49, 51], [12, 0.5, "between", 5, 6], [500, 0.5, "le", 500]];
  for (const [n, p, event, a, b] of cases) {
    const { model, s } = build(n, p, event, a, b ?? a);
    for (let width = 260; width <= 1100; width += 20) {
      const m = core.chartModel(model, s, true, width);
      assert.ok(m.xTicks.length >= 2, `ticks at ${width} (n = ${n})`);
      assert.ok(m.xTicks.every((t) => /^\d+$/.test(t.label)), `a tick that is not a count at ${width} (n = ${n})`);
      for (const l of m.lines) {
        assert.ok(l.label.y > core.CHART.legendY + 12, "a boundary label sits in the legend's row");
        assert.ok(l.label.y < core.CHART.top - 4, "a boundary label reaches the plot's top gridline");
        assert.ok(l.label.x0 >= 0 && l.label.x1 <= m.width, `${l.label.text} leaves the chart at ${width}`);
      }
      if (m.lines.length === 2 && m.lines[0].label.y === m.lines[1].label.y) {
        assert.ok(m.lines[0].label.x1 + 8 <= m.lines[1].label.x0, `boundary labels touch at ${width} (n = ${n})`);
      }
    }
  }
});
