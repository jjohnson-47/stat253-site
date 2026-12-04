import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as core from "../public/interactive/section-5-3-normal-explorer/core.js";

const assetDir = new URL("../public/interactive/section-5-3-normal-explorer/", import.meta.url);
const html = readFileSync(new URL("index.html", assetDir), "utf8");
const coreSource = readFileSync(new URL("core.js", assetDir), "utf8");

// Real output of /opt/homebrew/bin/Rscript (R 4.6.1), sprintf("%.17g"), for pnorm(z) and
// pnorm(z, lower.tail = FALSE), then qnorm(p). Generated 2026-09-27 for this test.
const R_PNORM = [
  [-38, 2.8854283510039645e-316, 1],
  [-37.5, 4.6053530095819552e-308, 1],
  [-30, 4.9067139271481872e-198, 1],
  [-20, 2.7536241186062337e-89, 1],
  [-10, 7.6198530241605269e-24, 1],
  [-8.3000000000000007, 5.2055697448902552e-17, 1],
  [-8, 6.2209605742717849e-16, 0.99999999999999933],
  [-6, 9.8658764503769809e-10, 0.9999999990134123],
  [-5.657, 7.7020881721775998e-09, 0.99999999229791181],
  [-5.5999999999999996, 1.071759025831093e-08, 0.99999998928240974],
  [-5, 2.8665157187919391e-07, 0.99999971334842808],
  [-4, 3.1671241833119924e-05, 0.99996832875816688],
  [-3.4900000000000002, 0.00024151027356783601, 0.99975848972643211],
  [-3, 0.0013498980316300946, 0.9986501019683699],
  [-2.5, 0.0062096653257761349, 0.99379033467422384],
  [-2, 0.022750131948179212, 0.97724986805182079],
  [-1.96, 0.024997895148220428, 0.97500210485177963],
  [-1.5, 0.066807201268858071, 0.93319279873114191],
  [-1.28, 0.10027256795444206, 0.89972743204555794],
  [-1, 0.15865525393145705, 0.84134474606854293],
  [-0.67449999999999999, 0.24999674286369922, 0.75000325713630078],
  [-0.67448975, 0.25000000006231027, 0.74999999993768973],
  [-0.5, 0.30853753872598694, 0.69146246127401301],
  [-0.25, 0.4012936743170763, 0.5987063256829237],
  [-0.10000000000000001, 0.46017216272297101, 0.53982783727702899],
  [-1e-10, 0.49999999996010575, 0.5000000000398942],
  [0, 0.5, 0.5],
  [1e-10, 0.5000000000398942, 0.49999999996010575],
  [0.10000000000000001, 0.53982783727702899, 0.46017216272297101],
  [0.25, 0.5987063256829237, 0.4012936743170763],
  [0.5, 0.69146246127401301, 0.30853753872598694],
  [0.67448975, 0.74999999993768973, 0.25000000006231027],
  [0.67449999999999999, 0.75000325713630078, 0.24999674286369922],
  [1, 0.84134474606854293, 0.15865525393145705],
  [1.28, 0.89972743204555794, 0.10027256795444206],
  [1.5, 0.93319279873114191, 0.066807201268858071],
  [1.96, 0.97500210485177963, 0.024997895148220428],
  [2, 0.97724986805182079, 0.022750131948179212],
  [2.5, 0.99379033467422384, 0.0062096653257761349],
  [3, 0.9986501019683699, 0.0013498980316300946],
  [3.4900000000000002, 0.99975848972643211, 0.00024151027356783601],
  [4, 0.99996832875816688, 3.1671241833119924e-05],
  [5, 0.99999971334842808, 2.8665157187919391e-07],
  [5.5999999999999996, 0.99999998928240974, 1.071759025831093e-08],
  [5.657, 0.99999999229791181, 7.7020881721775998e-09],
  [6, 0.9999999990134123, 9.8658764503769809e-10],
  [8, 0.99999999999999933, 6.2209605742717849e-16],
  [8.3000000000000007, 1, 5.2055697448902552e-17],
  [10, 1, 7.6198530241605269e-24],
  [20, 1, 2.7536241186062337e-89],
  [30, 1, 4.9067139271481872e-198],
  [37.5, 1, 4.6053530095819552e-308],
  [38, 1, 2.8854283510039645e-316],
];
const R_QNORM = [
  [9.9999999999999936e-301, -37.047096299361201],
  [9.9999999999999977e-101, -21.273453560965322],
  [9.9999999999999995e-21, -9.262340089798407],
  [1e-10, -6.3613409024040566],
  [1.0000000000000001e-05, -4.2648907939228247],
  [0.001, -3.0902323061678132],
  [0.01, -2.3263478740408408],
  [0.024250000000000001, -1.9729610513118845],
  [0.025000000000000001, -1.9599639845400538],
  [0.050000000000000003, -1.6448536269514722],
  [0.10000000000000001, -1.2815515655446006],
  [0.20000000000000001, -0.84162123357291418],
  [0.29999999999999999, -0.52440051270804078],
  [0.40000000000000002, -0.25334710313579978],
  [0.5, 0],
  [0.59999999999999998, 0.25334710313579978],
  [0.69999999999999996, 0.52440051270804067],
  [0.80000000000000004, 0.84162123357291441],
  [0.90000000000000002, 1.2815515655446006],
  [0.94999999999999996, 1.6448536269514715],
  [0.97499999999999998, 1.9599639845400534],
  [0.97575000000000001, 1.9729610513118849],
  [0.98999999999999999, 2.3263478740408408],
  [0.999, 3.0902323061678132],
  [0.99999000000000005, 4.2648907939238416],
  [0.99999999989999999, 6.3613408896974226],
  [0.99999999999900002, 7.0344869100478356],
];

const close = (actual, expected, tol, what) => assert.ok(Math.abs(actual - expected) <= tol, `${what}: ${actual} vs ${expected}`);
const area = (q) => { const s = core.solveArea(q); core.assertArea(s); return s; };
const value = (q) => { const s = core.solveValue(q); core.assertValue(s); return s; };
const WEEK6 = { mu: 50, sigma: 8 };

test("the brief's test vectors: Phi(1), Phi(1.96), PhiInv(0.9)", () => {
  assert.equal(core.Phi(1).toFixed(10), "0.8413447461");
  assert.equal(core.Phi(1.96).toFixed(10), "0.9750021049");
  assert.equal(core.PhiInv(0.9).toFixed(10), "1.2815515655");
});

test("Phi and its upper tail match R's pnorm to machine precision, from z = -38 to 38", () => {
  for (const [z, lower, upper] of R_PNORM) {
    const t = core.normalTails(z);
    close(t.lower, lower, Math.max(1e-300, lower * 4e-16), `lower tail at ${z}`);
    close(t.upper, upper, Math.max(1e-300, upper * 4e-16), `upper tail at ${z}`);
    close(core.Phi(z) + core.Phi(-z), 1, 1e-12, `Phi(z) + Phi(-z) at ${z}`);
  }
});

test("PhiInv matches R's qnorm from 1e-300 to 1 - 1e-12, and round-trips within 1e-9", () => {
  for (const [p, z] of R_QNORM) close(core.PhiInv(p), z, Math.max(1e-14, Math.abs(z) * 1e-15), `qnorm(${p})`);
  for (let z = -37; z <= 8; z += 0.37) assert.ok(core.assertStandardAt(z));
  assert.throws(() => core.PhiInv(0), RangeError);
  assert.throws(() => core.PhiInv(1), RangeError);
});

test("the Week 6 Section 5.3 numbers, to four decimals and to full precision", () => {
  const s = area({ ...WEEK6, region: "between", a: 42, b: 62 });
  close(s.area, 0.77453754479968484, 1e-14, "P(42 < x < 62)");
  assert.equal(core.fmtProb(s.area), "0.7745");
  assert.equal(core.fixed(s.za, 2), "−1.00");
  assert.equal(core.fixed(s.zb, 2), "1.50");
  const v = value({ ...WEEK6, tail: "left", p: 0.9 });
  close(v.x0, 60.252412524356807, 1e-12, "90th percentile");
  assert.equal(core.fmt(v.x0, 2), "60.25");
  assert.equal(core.fixed(v.z0, 4), "1.2816");
  assert.equal(core.workLines(v)[1], "x₀ = μ + z₀σ = 50 + 1.2816(8) ≈ 60.25");
});

test("the reading guide's checks: SAT-style 97.5th percentile about 696, standard normal 0.6827", () => {
  const sat = value({ mu: 500, sigma: 100, tail: "left", p: 0.975 });
  close(sat.x0, 695.99639845400532, 1e-10, "SAT 97.5th");
  assert.equal(core.answerLines(sat, "strict", core.PRESETS.sat).main, "x₀ = 696 points");
  const std = area({ mu: 0, sigma: 1, region: "between", a: -1, b: 1 });
  assert.equal(core.fmtProb(std.area), "0.6827");
});

test("every preset agrees with the pages it quotes", () => {
  const w = core.PRESETS.week6;
  assert.deepEqual([w.mu, w.sigma, w.a, w.b, w.p], [50, 8, 42, 62, 0.9]);
  assert.equal(core.fmtProb(area({ mu: w.mu, sigma: w.sigma, region: w.region, a: w.a, b: w.b }).area), "0.7745");
  assert.equal(core.fmt(value({ mu: w.mu, sigma: w.sigma, tail: w.tail, p: w.p }).x0, 2), "60.25");
  const s = core.PRESETS.sat;
  assert.equal(core.fmt(value({ mu: s.mu, sigma: s.sigma, tail: s.tail, p: s.p }).x0, 0), "696");
});

// R lines, and what R printed for them (the list above this file's tests was run in Rscript).
const R_LINES = [
  [{ kind: "area", ...WEEK6, region: "between", a: 42, b: 62 }, "pnorm(62, mean = 50, sd = 8) - pnorm(42, mean = 50, sd = 8)", 0.77453754479968484],
  [{ kind: "area", ...WEEK6, region: "left", a: 42 }, "pnorm(42, mean = 50, sd = 8)", 0.15865525393145705],
  [{ kind: "area", ...WEEK6, region: "right", b: 62 }, "pnorm(62, mean = 50, sd = 8, lower.tail = FALSE)", 0.066807201268858071],
  [{ kind: "area", ...WEEK6, region: "outside", a: 42, b: 62 }, "pnorm(42, mean = 50, sd = 8) + pnorm(62, mean = 50, sd = 8, lower.tail = FALSE)", 0.2254624552003151],
  [{ kind: "value", ...WEEK6, tail: "left", p: 0.9 }, "qnorm(0.90, mean = 50, sd = 8)", 60.252412524356807],
  [{ kind: "value", ...WEEK6, tail: "right", p: 0.1 }, "qnorm(0.10, mean = 50, sd = 8, lower.tail = FALSE)", 60.252412524356807],
  [{ kind: "value", mu: 500, sigma: 100, tail: "left", p: 0.975 }, "qnorm(0.975, mean = 500, sd = 100)", 695.99639845400532],
  [{ kind: "area", mu: 0, sigma: 1, region: "between", a: -1, b: 1 }, "pnorm(1, mean = 0, sd = 1) - pnorm(-1, mean = 0, sd = 1)", 0.68268949213708585],
  [{ kind: "value", mu: 500, sigma: 100, tail: "right", p: 0.05 }, "qnorm(0.05, mean = 500, sd = 100, lower.tail = FALSE)", 664.48536269514727],
];

test("the R line reproduces the answer, in the Week 6 R guide's words", () => {
  for (const [q, line, printed] of R_LINES) {
    const s = q.kind === "area" ? area(q) : value(q);
    const [code, comment] = core.rCode(s).split("\n");
    assert.equal(code, line);
    const answer = q.kind === "area" ? s.area : s.x0;
    close(answer, printed, Math.max(1e-12, Math.abs(printed) * 1e-14), line);
    assert.equal(comment, `# approximately ${Number(printed.toFixed(6))}`);
  }
  for (const line of ["pnorm(62, mean = 50, sd = 8) - pnorm(42, mean = 50, sd = 8)", "qnorm(0.90, mean = 50, sd = 8)",
    "# approximately 0.774538", "# approximately 60.252413"]) {
    assert.ok(R_LINES.some(([q]) => core.rCode(q.kind === "area" ? area(q) : value(q)).includes(line)), line);
  }
});

test("the table line assembles the answer from printed entries, in both conventions", () => {
  const t = core.tableArea(area({ ...WEEK6, region: "between", a: 42, b: 62 }));
  assert.equal(t.left, "Table of area to the left of z: 0.9332 − 0.1587 = 0.7745.");
  assert.equal(t.zero, "Table of area between 0 and z: 0.3413 + 0.4332 = 0.7745.");
  assert.equal(t.differs, false);
  assert.equal(core.tableArea(area({ ...WEEK6, region: "left", a: 42 })).zero, "Table of area between 0 and z: 0.5000 − 0.3413 = 0.1587.");
  assert.equal(core.tableArea(area({ ...WEEK6, region: "right", b: 62 })).left, "Table of area to the left of z: 1 − 0.9332 = 0.0668.");
  assert.equal(core.tableArea(area({ ...WEEK6, region: "between", a: 54, b: 62 })).zero, "Table of area between 0 and z: 0.4332 − 0.1915 = 0.2417.");
  assert.equal(core.tableArea(area({ ...WEEK6, region: "outside", a: 42, b: 62 })).left, "Table of area to the left of z: 0.1587 + (1 − 0.9332) = 0.2255.");
  // z rounded to two decimals can move the fourth decimal, and the page says so.
  const rounded = core.tableArea(area({ ...WEEK6, region: "left", a: 43.37 }));
  assert.equal(rounded.differs, true);
  assert.match(rounded.note, /^A table reads z = −0\.8288 as −0\.83, so it gives 0\.2033; the exact area is 0\.2036\.$/);
  assert.equal(core.tableArea(area({ ...WEEK6, region: "left", a: 10 })).note, "z = −5.00 is past the end of most printed tables, so the lines above treat it as the end of the curve.");
  assert.match(core.tableArea(area({ ...WEEK6, region: "outside", a: 10, b: 90 })).note, /^z = −5\.00 and 5\.00 are past the end .* treat them as/);
  // On-grid z: the gap is the four-decimal entries, and the note says so (the Empirical Rule cases).
  assert.equal(core.tableArea(area({ mu: 0, sigma: 1, region: "between", a: -1, b: 1 })).note,
    "Every z here is on the table, but each entry is rounded to four decimals, so the table gives 0.6826; the exact area is 0.6827.");
  // Off-grid z near the mean: the note gives the real gap, not "the last digit".
  assert.equal(core.tableArea(area({ ...WEEK6, region: "between", a: 49, b: 51 })).note,
    "A table reads z = −0.125 as −0.13 and z = 0.125 as 0.13, so it gives 0.1034; the exact area is 0.0995.");
  // A z a hair from the grid always shows enough digits for the rounding to be visible.
  let named = 0;
  for (let a = 30; a <= 50; a += 0.0137) {
    for (const b of [55.3, 58.31, 61.99]) {
      const note = core.tableArea(area({ ...WEEK6, region: "between", a, b })).note;
      for (const [, shown, asRead] of note.matchAll(/z = ([^ ]+) as ([^ ,]+)/g)) {
        named += 1;
        assert.notEqual(shown, asRead, `${note} (a = ${a}, b = ${b})`);
      }
    }
  }
  assert.ok(named > 100, `the sweep only reached ${named} rounded z values`);
  // Past the table, the value used is labelled as the end of the table, never quoted as an entry.
  assert.equal(core.tableArea(area({ ...WEEK6, region: "left", a: 20 })).left, "Table of area to the left of z: z = −3.75 is past the end of the table, so use 0.0000.");
  assert.match(core.tableArea(area({ ...WEEK6, region: "between", a: 20, b: 62 })).left, /0\.9332 − 0\.0000 \(end of table\) = 0\.9332\.$/);
  // Both conventions agree on the book's table entries at a range of z.
  for (let k = -349; k <= 349; k += 7) {
    const z = k / 100;
    const s = area({ mu: 0, sigma: 1, region: "left", a: z });
    const tt = core.tableArea(s);
    assert.equal(tt.leftUnits, tt.zeroUnits, `left-tail and 0-to-z entries disagree at z = ${z}`);
  }
});

test("reading a table backward names the entry, the z, and a tie when there is one", () => {
  const t90 = core.tableValue(value({ ...WEEK6, tail: "left", p: 0.9 }));
  assert.equal(t90.left, "Table of area to the left of z: look for 0.9000 inside the table; the nearest entry is 0.8997, at z = 1.28.");
  assert.equal(t90.zero, "Table of area between 0 and z: look for 0.9000 − 0.5000 = 0.4000; the nearest entry is 0.3997, at z = 1.28. So z₀ ≈ 1.28.");
  assert.match(t90.note, /50 \+ 1\.28\(8\) = 60\.24, close to the exact 60\.25/);
  const t95 = core.tableValue(value({ mu: 0, sigma: 1, tail: "right", p: 0.05 }));
  assert.match(t95.left, /^Area to the left: 1 − 0\.05 = 0\.95\. /);
  assert.match(t95.left, /0\.9495 \(z = 1\.64\) and 0\.9505 \(z = 1\.65\) are equally close; use either, or their average, 1\.645/);
  const low = core.tableValue(value({ ...WEEK6, tail: "left", p: 0.1 }));
  assert.match(low.zero, /0\.5000 − 0\.1000 = 0\.4000; .* So z₀ ≈ −1\.28, negative because x₀ is below the mean\./);
  const off = core.tableValue(value({ ...WEEK6, tail: "left", p: 0.0001 }));
  assert.match(off.note, /past the end of most printed tables, so a table cannot give this value; use technology\.$/);
  assert.match(off.left, /a table that stops at z = −3\.49 ends at 0\.0002, and z₀ lies past it\.$/);
  assert.doesNotMatch(off.zero, /So z₀/);
  assert.match(core.tableValue(value({ ...WEEK6, tail: "left", p: 0.50001 })).zero, /So z₀ ≈ 0\.00, which puts x₀ near the mean\.$/);
  assert.match(core.tableValue(value({ mu: 0, sigma: 1, tail: "left", p: 0.001 })).left, /the rows from z = −3\.10 to −3\.08 all read 0\.0010, so the table only places z₀ in that range/);
});

test("every answer is labelled as a probability or as a measurement", () => {
  const s = area({ ...WEEK6, region: "between", a: 42, b: 62 });
  assert.equal(core.answerLines(s, "strict", core.PRESETS.week6).main, "P(42 < x < 62) = 0.7745");
  assert.match(core.answerLines(s, "strict").label, /^A probability/);
  const v = value({ ...WEEK6, tail: "left", p: 0.9 });
  assert.equal(core.answerLines(v, "strict", core.PRESETS.week6).main, "x₀ = 60.25");
  assert.match(core.answerLines(v, "strict").label, /^A measurement in the units of x, not a probability\. It is the 90th percentile/);
  assert.match(core.workLines(v)[0], /^z₀ = 1\.2816: .* It counts standard deviations, not probability\./);
  assert.match(core.workLines(s).at(-1), /It is not a probability\./);
});

test("the book's letters: lower-case x, bounds a and b, never c and d", () => {
  assert.equal(core.eventText("between", 42, 62), "P(42 < x < 62)");
  assert.equal(core.eventText("between", 42, 62, "inclusive"), "P(42 ≤ x ≤ 62)");
  assert.equal(core.eventText("outside", 42, 62), "P(x < 42 or x > 62)");
  assert.equal(core.eventText("left", -3.5, null), "P(x < −3.5)");
  assert.equal(core.endpointNote("left", 42, null), "For a continuous x, P(x ≤ 42) = P(x < 42): the single value 42 has no area.");
  assert.deepEqual(core.REGION_LABELS, { left: "Left of a", right: "Right of b", between: "Between a and b", outside: "Outside a and b" });
  assert.doesNotMatch(html, /Bound c|Bound d|\bc and d\b|P\(c|x < d\b/);
  assert.match(html, /<label for="a">Bound a<\/label>/);
  assert.match(html, /<label for="b">Bound b<\/label>/);
});

test("the live description reads the region, both axes, and the share of the total", () => {
  const s = area({ ...WEEK6, region: "between", a: 42, b: 62 });
  assert.equal(core.describe(s, true), "Shaded: the area between x = 42 and x = 62 (z = −1.00 to 1.50), 0.7745 of the total.");
  assert.match(core.describe(s, false), /^Marked, not yet shaded: .* Predict its share/);
  assert.doesNotMatch(core.describe(s, false), /0\.7745/);
  const v = value({ ...WEEK6, tail: "left", p: 0.9 });
  assert.doesNotMatch(core.describe(v, false), /60\.25/);
  assert.equal(core.describe(v, true), "Shaded: the area to the left of x₀ = 60.25 (z₀ = 1.28), 0.90 of the total.");
});

test("prediction feedback compares guess and truth in plain words", () => {
  const s = area({ ...WEEK6, region: "between", a: 42, b: 62 });
  assert.equal(core.guessFeedback(s, 70), "You predicted 70%. The shaded area is 77.45%, 7.45 percentage points more than your prediction.");
  assert.match(core.guessFeedback(s, 77.3), /^You predicted 77\.3%\. The shaded area is 77\.45%: within half a percentage point\.$/);
  assert.match(core.guessFeedback(s, 80), /^Close\. /);
  const two = area({ ...WEEK6, region: "between", a: 34, b: 66 });
  assert.match(core.guessFeedback(two, 95, 2), /The book rounds this to 95%; the exact area within 2 standard deviations is 95\.45%\.$/);
  assert.equal(core.EMPIRICAL[1].exact.toFixed(4), "0.6827");
  assert.equal(core.EMPIRICAL[2].exact.toFixed(4), "0.9545");
  assert.equal(core.EMPIRICAL[3].exact.toFixed(4), "0.9973");
  const v = value({ ...WEEK6, tail: "left", p: 0.9 });
  assert.match(core.guessFeedback(v, 40), /Your prediction is below the mean, 50, but 0\.90 of the area to the left of x₀ puts x₀ above it\./);
  assert.match(core.guessFeedback(s, null), /^You skipped the prediction\./);
  assert.match(core.parsePercentGuess("77.5%").value.toString(), /77\.5/);
  assert.equal(core.parsePercentGuess("120").ok, false);
});

test("input checks: sigma > 0, a < b, 0 < p < 1", () => {
  const ok = core.validateQuestion({ mode: "area", region: "between", mu: "50", sigma: "8", a: "42", b: "62" });
  assert.equal(ok.valid, true);
  assert.equal(core.validateQuestion({ mode: "area", region: "between", mu: "50", sigma: "0", a: "42", b: "62" }).messages.sigma, "Use a σ of at least 0.0001.");
  assert.equal(core.validateQuestion({ mode: "area", region: "between", mu: "50", sigma: "8", a: "62", b: "42" }).messages.b, "b must be greater than a.");
  assert.equal(core.validateQuestion({ mode: "area", region: "left", mu: "50", sigma: "8", a: "42", b: "" }).valid, true);
  assert.equal(core.validateQuestion({ mode: "value", tail: "left", mu: "50", sigma: "8", p: "1" }).valid, false);
  assert.equal(core.validateQuestion({ mode: "value", tail: "left", mu: "−5", sigma: "8", p: "0.5" }).values.mu, -5);
});

test("the in-page invariants throw on corrupted answers", () => {
  const good = area({ ...WEEK6, region: "between", a: 42, b: 62 });
  assert.throws(() => core.assertArea({ ...good, area: 1.2 }), /not between 0 and 1/);
  assert.throws(() => core.assertArea({ ...good, area: -0.01 }), /not between 0 and 1/);
  assert.throws(() => core.assertArea({ ...good, outside: good.outside + 1e-9 }), /between .* \+ outside .* is not 1/);
  const left = area({ ...WEEK6, region: "left", a: 42 });
  assert.throws(() => core.assertArea({ ...left, area: left.area + 1e-9 }), /complement do not add to 1/);
  const v = value({ ...WEEK6, tail: "left", p: 0.9 });
  assert.throws(() => core.assertValue({ ...v, x0: v.x0 + 0.01 }), /x0 and z0 disagree/);
  assert.throws(() => core.assertValue({ ...v, z0: -v.z0, x0: v.mu - v.z0 * v.sigma }), /area beside z0/);
  assert.throws(() => core.assertValue({ ...v, p: 1 }), /strictly between 0 and 1/);
  assert.throws(() => core.solveArea({ ...WEEK6, region: "above", a: 1, b: 2 }), RangeError);
});

test("chart: the picture never changes with mu and sigma, only the x labels do", () => {
  const a = core.chartModel(area({ mu: 50, sigma: 8, region: "between", a: 42, b: 62 }), true, 560);
  const b = core.chartModel(area({ mu: 500, sigma: 100, region: "between", a: 400, b: 675 }), true, 560);
  assert.deepEqual(a.curve, b.curve);
  assert.deepEqual(a.ticks.map((t) => t.x), b.ticks.map((t) => t.x));
  assert.deepEqual(a.ticks.map((t) => t.zLabel), b.ticks.map((t) => t.zLabel));
  assert.notDeepEqual(a.ticks.map((t) => t.xLabel), b.ticks.map((t) => t.xLabel));
  assert.deepEqual(a.ticks.map((t) => t.xLabel), ["26", "34", "42", "50", "58", "66", "74"]);
  // Nothing is shaded before the reveal in value mode, because where x0 falls is the answer.
  const hidden = core.chartModel(value({ ...WEEK6, tail: "left", p: 0.9 }), false, 560);
  assert.equal(hidden.regions.length, 0);
  assert.equal(hidden.bounds.length, 0);
});

test("chart labels stay inside the chart and never overlap, at every width", () => {
  const cases = [
    area({ ...WEEK6, region: "between", a: 42, b: 62 }),
    area({ ...WEEK6, region: "between", a: 49.5, b: 50.5 }),
    area({ ...WEEK6, region: "outside", a: 20, b: 90 }),
    area({ mu: 1234.5678, sigma: 12.345, region: "between", a: 1200.25, b: 1260.75 }),
    area({ mu: -250000, sigma: 12000, region: "left", a: -262000 }),
    value({ mu: 500, sigma: 100, tail: "right", p: 0.975 }),
  ];
  for (const s of cases) {
    for (let width = 260; width <= 1100; width += 20) for (const revealed of [true, false]) {
      const m = core.chartModel(s, revealed, width);
      const boxes = core.labelBoxes(m);
      for (const box of boxes) {
        assert.ok(box.x0 >= 0 && box.x1 <= m.width, `${box.text} leaves the chart at width ${width}`);
      }
      for (let i = 0; i < boxes.length; i += 1) {
        for (let j = i + 1; j < boxes.length; j += 1) {
          const [p, q] = [boxes[i], boxes[j]];
          if (p.y !== q.y) continue;
          assert.ok(p.x1 <= q.x0 || q.x1 <= p.x0, `"${p.text}" and "${q.text}" overlap at width ${width}`);
        }
      }
    }
  }
});

test("no em dashes and no emoji in anything a student reads", () => {
  const texts = [];
  for (const region of core.REGIONS) {
    for (const [a, b] of [[42, 62], [-1, 1], [1200.25, 1260.75]]) {
      const s = area({ mu: 50, sigma: 8, region, a, b });
      texts.push(core.describe(s, true), core.describe(s, false), ...core.workLines(s), core.tableArea(s).left,
        core.tableArea(s).zero, core.tableArea(s).note, core.answerLines(s, "strict").main, core.answerLines(s, "strict").label,
        core.endpointNote(region, a, b), core.guessFeedback(s, 50), core.guessFeedback(s, 50, 1));
    }
  }
  for (const [tail, p] of [["left", 0.9], ["right", 0.05], ["left", 0.0001]]) {
    const v = value({ ...WEEK6, tail, p });
    texts.push(core.describe(v, true), ...core.workLines(v), core.tableValue(v).left, core.tableValue(v).zero, core.tableValue(v).note,
      core.answerLines(v, "strict").label, core.guessFeedback(v, 12));
  }
  for (const t of [...texts, html]) {
    assert.doesNotMatch(t, /—/, `em dash in: ${t.slice(0, 80)}`);
    assert.doesNotMatch(t, /[\u{1F300}-\u{1FAFF}]/u);
  }
});

test("static source: self-contained, accessible, sized in pixels, and free of banned patterns", () => {
  for (const source of [html, coreSource]) {
    assert.doesNotMatch(source, /desmos|mathjax|polyfill|googleapis|gstatic|jsdelivr|unpkg|cdnjs/i);
    assert.doesNotMatch(source, /<script[^>]+src=["']https?:/i);
    assert.doesNotMatch(source, /(?<=\d)(?:vh|vw|vmin|vmax|svh|lvh|dvh)\b/);
    assert.doesNotMatch(source, /Math\.random/);
  }
  assert.doesNotMatch(html, /@font-face|<link[^>]+stylesheet/i);
  assert.match(html, /<script type="module">\nimport \{[\s\S]+\} from "\.\/core\.js";/);
  assert.match(html, /<noscript>/);
  assert.match(html, /aria-live="polite"/);
  assert.match(html, /prefers-reduced-motion/);
  assert.match(html, /font-variant-numeric: tabular-nums/);
  assert.match(html, /<svg id="chart"[^>]*role="img"[^>]*aria-labelledby="chart-title chart-desc"/);
  assert.match(html, /<title id="chart-title">[^<]+<\/title>/);
  // Real toggle buttons, and a label for every number input and slider.
  for (const attr of ["data-mode", "data-region", "data-endpoint", "data-tail", "data-preset"]) {
    const buttons = html.match(new RegExp(`<button type="button" ${attr}="[^"]+" aria-pressed="(?:true|false)"`, "g")) || [];
    assert.ok(buttons.length >= 2, `${attr} toggles need aria-pressed`);
  }
  for (const id of ["mu", "sigma", "a", "b", "p"]) {
    assert.match(html, new RegExp(`<label for="${id}">`), `${id} needs a label`);
    assert.match(html, new RegExp(`<input id="${id}-range" type="range"[^>]*aria-label="[^"]+"`), `${id} slider needs a name`);
  }
  // Fixed-height frame: the reveal lays out hidden content instead of inserting it.
  assert.match(html, /#answer-body\[data-shown="false"\] \{ visibility: hidden; \}/);
  assert.match(html, /\.panel\[data-active="false"\] \{ visibility: hidden; \}/);
  assert.match(html, /\/\* reserve-heights: generated/);
  // Every repaint re-solves and re-asserts.
  assert.match(html, /function solve\(q\) \{[\s\S]*assertArea\(s\);[\s\S]*assertValue\(s\);/);
  assert.match(html, /function repaint\([^)]*\) \{[\s\S]*s = solve\(q\);[\s\S]*: null;/);
});

test("the noscript worked example uses the numbers core.js computes", () => {
  const noscript = html.slice(html.indexOf("<noscript>"), html.indexOf("</noscript>"));
  const s = area({ ...WEEK6, region: "between", a: 42, b: 62 });
  const t = core.tableArea(s);
  for (const text of [t.left.split(": ")[1].replace(/\.$/, "").replace("−", "&minus;"), t.zero.split(": ")[1].replace(/\.$/, ""),
    "z = 1.2816", "50 + 1.2816(8) &asymp; 60.25", "68.27%, 95.45% and 99.73%", "pnorm(62, mean = 50, sd = 8) - pnorm(42, mean = 50, sd = 8)",
    "qnorm(0.90, mean = 50, sd = 8)"]) {
    assert.ok(noscript.includes(text), `noscript is missing ${text}`);
  }
});

test("an Empirical Rule challenge applies only while the region really is mu +/- k sigma", () => {
  const onRule = area({ ...WEEK6, region: "between", a: 42, b: 58 });
  assert.equal(core.activeChallenge(onRule, 1), 1);
  assert.match(core.guessFeedback(onRule, 68, 1), /The book rounds this to 68%/);
  const moved = area({ mu: 56, sigma: 8, region: "between", a: 42, b: 58 });
  assert.equal(core.activeChallenge(moved, 1), null);
  assert.doesNotMatch(core.guessFeedback(moved, 68, 1), /book rounds/);
  // mu and sigma change, the bounds follow: the area within k sigma is the same for every normal.
  for (const [mu, sigma] of [[0, 1], [500, 100], [-3.5, 0.2], [1e5, 250]]) {
    for (const k of [1, 2, 3]) {
      const s = area({ mu, sigma, region: "between", a: Number((mu - k * sigma).toPrecision(12)), b: Number((mu + k * sigma).toPrecision(12)) });
      assert.equal(core.activeChallenge(s, k), k);
      close(s.area, core.EMPIRICAL[k].exact, 1e-9, `within ${k} sigma of ${mu}`);
    }
  }
});

test("Phi agrees with an independent numerical integral of the density, which the in-page checks cannot test", () => {
  // Composite Simpson's rule on the density from 0 to z, with a step small enough for 1e-12.
  const integral = (z) => {
    const n = 4000;
    const h = z / n;
    let sum = core.dnorm(0) + core.dnorm(z);
    for (let i = 1; i < n; i += 1) sum += (i % 2 ? 4 : 2) * core.dnorm(i * h);
    return (sum * h) / 3;
  };
  for (const z of [-3.7, -2.5, -1.96, -1, -0.3, 0.1, 0.6744, 0.675, 1, 1.5, 2.33, 3.2, 4.5, 5.6, 5.7]) {
    close(core.Phi(z), 0.5 + integral(z), 1e-12, `Phi(${z}) against the integral`);
  }
});

test("valid inputs never make the in-page checks throw, even at extreme scales", () => {
  for (const [mu, sigma] of [[3e7, 1], [-1e6, 0.0001], [1e6, 0.0001], [0, 1e6], [123.456, 0.0003]]) {
    for (const tail of ["left", "right"]) {
      for (const p of [0.000001, 0.01, 0.5, 0.7, 0.999999]) value({ mu, sigma, tail, p });
    }
    for (const region of core.REGIONS) area({ mu, sigma, region, a: mu - 2 * sigma, b: mu + sigma });
  }
});

test("human rounding for z, and decimals that follow sigma", () => {
  assert.equal(core.zLine(58.04, 50, 8), "z = (58.04 − 50)/8 = 1.01");
  assert.equal(core.zLine(41.96, 50, 8), "z = (41.96 − 50)/8 = −1.01");
  assert.equal(core.round2(-0.125), -0.13);
  assert.deepEqual([1e-4, 0.002, 0.01, 0.1, 1, 8, 100].map(core.placesFor), [5, 4, 3, 2, 2, 2, 2]);
  const small = value({ mu: 0.5, sigma: 0.002, tail: "left", p: 0.9 });
  assert.equal(core.answerLines(small, "strict").main, "x₀ = 0.5026");
  assert.equal(core.fmtProb(0), "less than 0.0001");
  assert.equal(core.fmtProb(1), "more than 0.9999");
  assert.equal(core.answerLines(area({ ...WEEK6, region: "left", a: 10 }), "strict").main, "P(x < 10) < 0.0001");
});

test("input bounds: sigma floor, sane magnitudes, and p away from 0 and 1", () => {
  const v = (over) => core.validateQuestion({ mode: "area", region: "between", mu: "50", sigma: "8", a: "42", b: "62", ...over });
  assert.equal(v({ sigma: "0.00005" }).messages.sigma, "Use a σ of at least 0.0001.");
  assert.equal(v({ mu: "2000000" }).messages.mu, "Use a mean from −1,000,000 to 1,000,000.");
  assert.equal(v({ a: "-1e8" }).messages.a, "Use a bound between −10,000,000 and 10,000,000.");
  // The event keeps the digits the student typed.
  assert.equal(core.eventText("between", 0.00001, 0.00004), "P(0.00001 < x < 0.00004)");
  const p = (text) => core.validateQuestion({ mode: "value", tail: "left", mu: "50", sigma: "8", p: text });
  assert.equal(p("0.0000001").messages.p, "Use an area from 0.000001 to 0.999999.");
  assert.equal(p("0.000001").valid, true);
});

test("the context line and the chart's text alternative", () => {
  assert.equal(core.contextLine(core.PRESETS.week6, false), "Week 6 page example: x is a hypothetical measurement.");
  assert.equal(core.contextLine(core.PRESETS.sat, false), "SAT-style scores: x is a test score, in points.");
  assert.equal(core.contextLine(core.PRESETS.standard, false), "Standard normal: x is already a z-score, because μ = 0 and σ = 1.");
  assert.equal(core.contextLine(core.PRESETS.sat, true), "Your own model: x is normal with the μ and σ below.");
  assert.equal(core.chartDescription(area({ ...WEEK6, region: "between", a: 42, b: 62 })),
    "The curve is drawn from z = −4 to 4. The x axis values 26, 34, 42, 50, 58, 66, 74 sit directly over z = −3, −2, −1, 0, 1, 2 and 3.");
});

test("the live region spells out the symbols a screen reader may skip", () => {
  assert.equal(core.spoken("P(42 < x < 62) = 0.7745"), "P(42 less than x less than 62) = 0.7745");
  assert.equal(core.spoken("P(x ≤ 42 or x ≥ 62)"), "P(x less than or equal to 42 or x greater than or equal to 62)");
});

test("typed values keep bounded length: four decimals, or four significant figures when tiny", () => {
  assert.equal(core.fmtX(42.123456), "42.1235");
  assert.equal(core.fmtX(0.0000123456), "0.00001235");
  assert.equal(core.fmtX(-9999999.123456), "−9999999.1235");
  const s = core.solveArea({ mu: -999999.5, sigma: 0.0001, region: "left", a: -999999.50999 });
  for (let width = 260; width <= 1100; width += 20) {
    const m = core.chartModel(s, true, width);
    for (const box of core.labelBoxes(m)) assert.ok(box.x0 >= 0 && box.x1 <= m.width, `${box.text} at ${width}`);
  }
});
