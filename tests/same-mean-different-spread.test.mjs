import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import {
  A_HUNDREDTHS,
  A_LABEL,
  A_PAIR,
  B_LABEL,
  CHART,
  NO_CHANGE,
  PRESETS,
  allControlNotes,
  allLockNotes,
  assertDistribution,
  assertState,
  chartGeometry,
  clampPair,
  compareSpread,
  controlNote,
  describeDistribution,
  feedbackGhost,
  feedbackPlaceholder,
  formatHundredths,
  formatMean,
  formatSd,
  hundredthsFromPair,
  lockButtonLabel,
  lockNote,
  longest,
  moveAnnouncement,
  predictionFeedback,
  samePair,
  summarize,
  toHundredths,
  varianceWork,
} from "../public/interactive/same-mean-different-spread/core.js";

const DIR = new URL("../public/interactive/same-mean-different-spread/", import.meta.url);
const html = readFileSync(new URL("index.html", DIR), "utf8");
const core = readFileSync(new URL("core.js", DIR), "utf8");
const A = summarize(A_HUNDREDTHS);
const at = (pair) => summarize(hundredthsFromPair(pair));

const withoutScriptsAndStyles = (source) =>
  source.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, "");

test("distribution A has mean exactly 3, variance 1.20, and SD sqrt(1.2)", () => {
  assert.equal(A.meanHundredths, 300);
  assert.equal(A.mean, 3);
  assert.equal(A.varianceHundredths, 120);
  assert.equal(A.variance, 1.2);
  assert.equal(A.sd, Math.sqrt(1.2));
  assert.equal(formatSd(A.sd), "1.095");
  assert.equal(formatMean(A), "3");
  assert.equal(varianceWork(A), "4(0.10) + 1(0.20) + 0(0.40) + 1(0.20) + 4(0.10) = 1.20");
  assert.deepEqual(hundredthsFromPair(A_PAIR), [...A_HUNDREDTHS]);
  assert.equal(assertDistribution(A, "A"), true);
});

test("every reachable B keeps mean 3 and variance (8 ends + 2 near) / 100", () => {
  let checked = 0;
  for (let ends = 0; ends <= 50; ends += 1) {
    for (let near = 0; ends + near <= 50; near += 1) {
      const b = at({ ends, near });
      assert.equal(b.meanHundredths, 300);
      assert.equal(b.varianceHundredths, 8 * ends + 2 * near);
      assert.equal(b.secondMomentHundredths - 900, b.varianceHundredths);
      assertState({ a: A, b, pair: { ends, near } });
      checked += 1;
    }
  }
  assert.equal(checked, 1326);
});

test("edge cases: all on the ends gives SD 2, all on 3 gives SD 0", () => {
  const ends = at(PRESETS.ends);
  assert.deepEqual([...ends.hundredths], [50, 0, 0, 0, 50]);
  assert.equal(ends.variance, 4);
  assert.equal(ends.sd, 2);
  const middle = at(PRESETS.middle);
  assert.deepEqual([...middle.hundredths], [0, 0, 100, 0, 0]);
  assert.equal(middle.variance, 0);
  assert.equal(middle.sd, 0);
  assert.equal(compareSpread(A, ends), "up");
  assert.equal(compareSpread(A, middle), "down");
  assert.equal(compareSpread(A, summarize([15, 0, 70, 0, 15])), "same");
  assert.throws(() => hundredthsFromPair({ ends: 30, near: 21 }), Error);
  assert.throws(() => hundredthsFromPair({ ends: -1, near: 0 }), Error);
  assert.throws(() => hundredthsFromPair({ ends: 0.5, near: 0 }), Error);
  // summarize measures variance about 3, so it refuses any other mean.
  assert.throws(() => summarize([0, 0, 0, 0, 100]), /mean is 5, not 3/);
});

test("the noscript examples and the spec example compute to the numbers on the page", () => {
  const cases = [
    [[30, 10, 20, 10, 30], "2.60", "1.612"],
    [[5, 15, 60, 15, 5], "0.70", "0.837"],
    [[25, 15, 20, 15, 25], "2.30", "1.517"],
  ];
  for (const [hundredths, variance, sd] of cases) {
    const s = summarize(hundredths);
    assertDistribution(s);
    assert.equal(formatHundredths(s.varianceHundredths), variance);
    assert.equal(formatSd(s.sd), sd);
  }
  for (const hundredths of [A_HUNDREDTHS, [30, 10, 20, 10, 30], [5, 15, 60, 15, 5]]) {
    const s = summarize(hundredths);
    const cells = [...hundredths.map(formatHundredths), formatMean(s), formatHundredths(s.varianceHundredths), formatSd(s.sd)]
      .map((cell) => `<td>${cell}</td>`)
      .join("");
    assert.ok(html.includes(cells), `noscript table is missing the row ${cells}`);
  }
  assert.ok(html.includes("4(0.30) + 1(0.10) + 0(0.20) + 1(0.10) + 4(0.30) = 2.60"));
});

test("clampPair keeps the middle at or above 0 by giving way on the moved slider", () => {
  assert.deepEqual(clampPair({ ends: 40, near: 20 }, "ends"), { ends: 30, near: 20, clamped: true });
  assert.deepEqual(clampPair({ ends: 40, near: 20 }, "near"), { ends: 40, near: 10, clamped: true });
  assert.deepEqual(clampPair({ ends: 25, near: 25 }, "ends"), { ends: 25, near: 25, clamped: false });
  assert.deepEqual(clampPair({ ends: 60, near: 0 }, "ends"), { ends: 50, near: 0, clamped: false });
  assert.throws(() => clampPair({ ends: 1, near: 1 }, "middle"), Error);
  assert.throws(() => clampPair({ ends: 1.5, near: 1 }, "ends"), Error);
  assert.equal(toHundredths("0.29"), 29);
  assert.equal(toHundredths("0.5"), 50);
  assert.equal(toHundredths("0.07"), 7);
  assert.equal(toHundredths(" 0.30 "), 30);
  assert.equal(toHundredths(0.3), 30);
  for (const bad of ["", "abc", null, undefined, true, "0x10", "1e308", "-0.1", {}]) {
    assert.throws(() => toHundredths(bad), Error, `toHundredths(${String(bad)}) should throw`);
  }
});

test("the invariant throws Error on corrupted states, each rule on its own", () => {
  const b = summarize([25, 15, 20, 15, 25]);
  const corrupt = (changes) => ({ ...b, ...changes });
  // Each of these breaks only the rule named, so a different check cannot pass the test for it.
  assert.throws(() => assertDistribution(corrupt({ hundredths: [0, 0, 0, 75, 0] })), /sum to 75 hundredths/, "sum 75 with mean 3");
  assert.throws(() => assertDistribution(corrupt({ hundredths: [-5, 15, 80, 15, -5] })), /nonnegative/, "negative with sum 100 and mean 3");
  assert.throws(() => assertDistribution(corrupt({ hundredths: [30, 15, 10, 15, 30] })), /stored variance/, "sum 100 but stored variance stale");
  assert.throws(() => assertDistribution(corrupt({ hundredths: [10, 10, 10, 10, 60] })), /must be exactly 3/, "mean not 3");
  assert.throws(() => assertDistribution(corrupt({ varianceHundredths: 231 })), /stored variance/, "stale variance");
  assert.throws(() => assertDistribution(corrupt({ variance: 2.31 })), /disagrees with its hundredths/, "variance float drift");
  assert.throws(() => assertDistribution(corrupt({ sd: 1.52 })), /squared does not equal/, "sd squared not variance");
  assert.throws(() => assertDistribution(corrupt({ mean: 3.01 })), /must be exactly 3/, "stored mean wrong");
  assert.throws(() => assertState({ a: b, b }), /Distribution A changed/, "A changed");
  const lopsided = summarize([20, 0, 40, 40, 0]);
  assert.equal(assertDistribution(lopsided), true, "mean 3 but not symmetric");
  assert.throws(() => assertState({ a: A, b: lopsided }), /balanced around 3/, "B asymmetric");
  assert.throws(() => assertState({ a: A, b, pair: { ends: 10, near: 20 } }), /does not match the slider/, "B does not match sliders");
  assert.equal(assertState({ a: A, b, pair: { ends: 25, near: 15 } }), true);
  try {
    assertDistribution(corrupt({ sd: 9 }));
    assert.fail("expected a throw");
  } catch (error) {
    assert.equal(error.constructor, Error);
  }
});

test("chart geometry: shared scale, mean line clear of the middle label, bracket spans one SD each side", () => {
  const plotHeight = CHART.bottom - CHART.top;
  const gA = chartGeometry(A);
  assert.ok(Math.abs(gA.bars[2].height - 0.4 * plotHeight) < 1e-9);
  assert.ok(Math.abs(gA.bars[2].y - (CHART.bottom - 0.4 * plotHeight)) < 1e-9);
  assert.ok(Math.abs(gA.bars[0].height * 4 - gA.bars[2].height) < 1e-9, "A's 0.10 bar is a quarter of its 0.40 bar");
  assert.equal(gA.meanX, gA.bars[2].center);
  const unit = gA.bars[1].center - gA.bars[0].center;
  assert.ok(Math.abs(gA.bracket.x2 - gA.bracket.x1 - 2 * A.sd * unit) < 1e-9);
  const gEnds = chartGeometry(at(PRESETS.ends));
  assert.ok(Math.abs(gEnds.bracket.x1 - gEnds.bars[0].center) < 1e-9);
  assert.ok(Math.abs(gEnds.bracket.x2 - gEnds.bars[4].center) < 1e-9);
  assert.equal(gEnds.bracket.label, "SD 2.000 each side");
  const gMiddle = chartGeometry(at(PRESETS.middle));
  assert.equal(gMiddle.bracket.x1, gMiddle.bracket.x2);
  assert.equal(gMiddle.bars[2].y, CHART.top);
  assert.equal(gMiddle.bracket.label, "SD 0.000");
  for (let ends = 0; ends <= 50; ends += 1) {
    for (let near = 0; ends + near <= 50; near += 1) {
      const g = chartGeometry(at({ ends, near }));
      const middle = g.bars[2];
      // The value label above a bar reaches about 21 units up (6 gap + a 20-unit label's
      // capitals); the dashed mean line must stop above it and never run over a bar.
      assert.equal(g.meanLine.x, middle.center);
      assert.ok(g.meanLine.y2 <= middle.y - 6 - 15, `mean line reaches the middle label at ${ends}/${near}`);
      assert.ok(g.meanLine.y1 === g.bracketY && g.meanLine.y2 >= g.meanLine.y1);
      for (const bar of g.bars) {
        assert.ok(bar.y - 6 - 15 > g.bracketY + 7, "a 20-unit bar label clears the bracket");
        assert.ok(bar.x >= CHART.left && bar.x + bar.width <= CHART.right);
      }
    }
  }
});

test("descriptions say the shape, the values, the mean, and the spread", () => {
  const b = summarize([25, 15, 20, 15, 25]);
  assert.equal(
    describeDistribution(B_LABEL, b, A),
    "Distribution B: probabilities 0.25, 0.15, 0.20, 0.15, 0.25 on values 1 to 5. Symmetric, with the mean at 3. The ends, 1 and 5, hold 0.50 together; 2 and 4 hold 0.30; the middle value 3 holds 0.20. Standard deviation 1.517, wider than A's 1.095.",
  );
  assert.match(describeDistribution(B_LABEL, summarize([35, 5, 20, 5, 35]), A), /Most probability sits at the ends, 1 and 5 \(0\.70 together\)\..*wider than A's 1\.095\.$/);
  assert.match(describeDistribution(B_LABEL, summarize([0, 0, 100, 0, 0]), A), /X is always 3\. Standard deviation 0\.000, narrower than A's 1\.095\.$/);
  assert.match(describeDistribution(B_LABEL, at({ ends: 0, near: 50 }), A), /All of the probability sits on 2 and 4, so X is always 1 away from 3\./);
  assert.doesNotMatch(describeDistribution(B_LABEL, at({ ends: 0, near: 50 }), A), /Most/);

  // The static <desc> in the HTML is exactly what the first repaint writes.
  const desc = (id) => html.match(new RegExp(`<desc id="${id}">([^<]*)</desc>`))[1];
  assert.equal(desc("chart-a-desc"), describeDistribution(A_LABEL, A));
  assert.equal(desc("chart-b-desc"), describeDistribution(B_LABEL, A, A));
});

test("feedback reports the last move's direction, then compares B with A", () => {
  const up = { mean: "same", sd: "up" };
  const first = predictionFeedback({ mean: "up", sd: "up" }, A, A, summarize([25, 15, 20, 15, 25]));
  assert.equal(first.mean, "You predicted the mean would go up. It stayed at 3: B always gains or loses the same probability on each side of 3.");
  assert.equal(first.sd, "You predicted the standard deviation would go up. Your last move took it from 1.095 to 1.517, so it went up. B's variance (the average squared distance from 3) is 2.30, more than A's 1.20.");

  // Pile in the middle, then 0.05 onto 1 and 5: the move in the question, so the spread went up.
  const fromMiddle = predictionFeedback(up, A, at(PRESETS.middle), at({ ends: 5, near: 0 }));
  assert.match(fromMiddle.sd, /took it from 0\.000 to 0\.632, so it went up\./);
  assert.match(fromMiddle.sd, /is 0\.40, less than A's 1\.20\.$/);
  assert.doesNotMatch(fromMiddle.sd, /opposite|went down/);
  assert.equal(fromMiddle.move, "up");
  assert.equal(fromMiddle.pulledIn, false);

  // Push to the ends, then back to 0.30: probability pulled in toward 3, spread down, still wider than A.
  const fromEnds = predictionFeedback(up, A, at(PRESETS.ends), at({ ends: 30, near: 0 }));
  assert.match(fromEnds.sd, /took it from 2\.000 to 1\.549, so it went down\. B's variance \(the average squared distance from 3\) is 2\.40, more than A's 1\.20\. That move pulled probability in toward 3, the opposite of the move in the question; try Push to the ends\.$/);
  assert.equal(fromEnds.pulledIn, true);

  const zero = predictionFeedback({ mean: "same", sd: "down" }, A, A, at(PRESETS.middle)).sd;
  assert.match(zero, /took it from 1\.095 to 0\.000, so it went down\. B is always 3, so no value lands away from the mean\. That move pulled/);
  assert.match(predictionFeedback(up, A, at({ ends: 30, near: 0 }), A).sd, /B now matches A\./);
  assert.match(predictionFeedback(up, A, A, at({ ends: 15, near: 0 })).sd, /left it at 1\.095\. B's variance .* is 1\.20, the same as A's, even though B's bars are not A's\.$/);
  assert.throws(() => predictionFeedback({ mean: "up", sd: null }, A, A, A), Error);

  // No sentence claims where B's values "typically" land: the bars can contradict it
  // (all on 2 and 4 never lands on 3, yet its SD is below A's).
  let checked = 0;
  for (let ends = 0; ends <= 50; ends += 5) {
    for (let near = 0; ends + near <= 50; near += 5) {
      for (const from of [A, at(PRESETS.middle), at(PRESETS.ends)]) {
        const f = predictionFeedback(up, A, from, at({ ends, near }));
        assert.doesNotMatch(`${f.mean} ${f.sd} ${f.brief}`, /typically|cannot move|—|!/);
        checked += 1;
      }
    }
  }
  assert.ok(checked > 100);
});

test("the results card's invisible copy is the longest feedback any slider or button move can produce", () => {
  const ghost = feedbackGhost();
  const summaries = new Map();
  const cached = (pair) => {
    const key = `${pair.ends},${pair.near}`;
    if (!summaries.has(key)) summaries.set(key, at(pair));
    return summaries.get(key);
  };
  let moves = 0;
  for (let e = 0; e <= 50; e += 1) {
    for (let n = 0; e + n <= 50; n += 1) {
      const from = { ends: e, near: n };
      const targets = [PRESETS.ends, PRESETS.middle, PRESETS.matchA];
      for (let e2 = 0; e2 + n <= 50; e2 += 1) targets.push({ ends: e2, near: n });
      for (let n2 = 0; e + n2 <= 50; n2 += 1) targets.push({ ends: e, near: n2 });
      for (const to of targets) {
        if (samePair(from, to)) continue;
        const f = predictionFeedback({ mean: "same", sd: "same" }, A, cached(from), cached(to));
        assert.ok(f.mean.length <= ghost.mean.length && f.sd.length <= ghost.sd.length, `longer than the reserved copy: ${e}/${n} to ${to.ends}/${to.near}`);
        if (from.ends === to.ends || from.near === to.near) {
          // One slider at a time: pulling in toward 3 is exactly a fall in the spread.
          assert.equal(f.pulledIn, f.move === "down");
        }
        moves += 1;
      }
    }
  }
  assert.ok(moves > 90000);
  const copy = html.match(/<div class="ghost" aria-hidden="true"><p>([^<]*)<\/p><p>([^<]*)<\/p><\/div>/);
  assert.ok(copy, "results card has its invisible copy");
  assert.equal(copy[1], ghost.mean);
  assert.equal(copy[2], ghost.sd);
  assert.ok(html.includes(`<p class="ghost" aria-hidden="true">${longest(allLockNotes())}</p>`), "lock note copy is the longest lock note");
  assert.ok(html.includes(`<p class="ghost" aria-hidden="true">${longest(allControlNotes())}</p>`), "control note copy is the longest control note");
  const fallback = html.match(/<p id="lock-note">([^<]*)<\/p>/)[1];
  assert.ok(fallback.length <= longest(allLockNotes()).length, "the no-module fallback note fits the reserved lock note");
});

test("notes, labels, and announcements", () => {
  assert.match(lockNote({ mean: null, sd: null }, false), /Answer both questions/);
  assert.equal(lockNote({ mean: "up", sd: "down" }, false), "Ready. Once locked, your predictions stay fixed.");
  assert.equal(lockNote({ mean: "same", sd: "up" }, true), "You predicted: mean stays the same, standard deviation goes up.");
  assert.equal(lockButtonLabel(false), "Lock in my predictions");
  assert.equal(lockButtonLabel(true), "Predictions locked");
  assert.match(controlNote(false, null), /turn on after you lock in/);
  assert.match(controlNote(true, "ends"), /Nothing is left on 3/);
  assert.match(feedbackPlaceholder(false), /Results appear after/);

  const pred = { mean: "same", sd: "up" };
  const firstMove = moveAnnouncement(pred, A, A, at({ ends: 25, near: 15 }), { first: true });
  assert.match(firstMove, /^You predicted the mean would stay the same\..*You predicted the standard deviation would go up\./);
  const later = moveAnnouncement(pred, A, at({ ends: 25, near: 15 }), at({ ends: 35, near: 15 }), { refusedBy: "ends" });
  assert.equal(later, "Nothing is left on 3. Lower the probability on 2 and 4 before you add more to 1 and 5. Standard deviation 1.761, up from 1.517. Variance 3.10, more than A's 1.20.");
  assert.equal(moveAnnouncement(pred, A, at({ ends: 30, near: 20 }), at({ ends: 30, near: 20 }), { refusedBy: "ends" }), controlNote(true, "ends"));
  assert.equal(moveAnnouncement(pred, A, A, A), NO_CHANGE);
  assert.ok(moveAnnouncement(pred, A, at(PRESETS.ends), at({ ends: 20, near: 0 })).length < 220, "later announcements stay short");

  const words = [
    describeDistribution(A_LABEL, A), firstMove, later, ...allLockNotes(), ...allControlNotes(),
    feedbackPlaceholder(true), feedbackPlaceholder(false), NO_CHANGE, feedbackGhost().sd,
  ].join(" ");
  assert.doesNotMatch(words, /—|!/);
});

test("static source: self-contained, accessible, and free of terms and dates", () => {
  for (const [name, source] of [["index.html", html], ["core.js", core]]) {
    assert.doesNotMatch(source, /Math\.random/, `${name} uses Math.random`);
    assert.doesNotMatch(source, /\bfetch\s*\(|XMLHttpRequest|WebSocket|EventSource|sendBeacon|import\s*\(/, `${name} makes a request`);
    const urls = source.match(/https?:\/\/[^\s"'`<>)]+/g) ?? [];
    assert.deepEqual(urls.filter((url) => url !== "http://www.w3.org/2000/svg"), [], `${name} names a remote URL`);
    assert.doesNotMatch(source, /(?:src|href)\s*=\s*["']?(?:https?:)?\/\//i, `${name} loads a remote resource`);
    assert.doesNotMatch(source, /fonts\.googleapis\.com|fonts\.gstatic\.com|cdn\.jsdelivr\.net|unpkg|polyfill/i);
    assert.doesNotMatch(
      source.replace(/https?:\/\/[^\s"'`]+/g, ""),
      /\b(?:Fall|Spring|Summer|Winter)\b|\b20\d{2}\b|\bpoint value\b/i,
      `${name} contains a term, date, year, or point value`,
    );
    assert.doesNotMatch(source, /—/, `${name} contains an em dash`);
    assert.doesNotMatch(source, /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u, `${name} contains an emoji or dingbat`);
    assert.doesNotMatch(source, /tabindex/i, `${name} uses tabindex`);
    assert.doesNotMatch(source, /role\s*=\s*["']button["']/i, `${name} fakes a button`);
  }
  assert.doesNotMatch(core, /\b(?:document|window|globalThis)\b/, "core.js touches the DOM");

  const markup = withoutScriptsAndStyles(html);
  assert.doesNotMatch(markup, /<[^>]+\son[a-z]+\s*=/i, "inline on* handler attribute");
  assert.equal((html.match(/aria-live=/g) ?? []).length, 1, "exactly one aria-live region");
  assert.match(html, /<p id="announcer" class="visually-hidden" aria-live="polite"><\/p>/);
  assert.doesNotMatch(markup, /<output\b|role\s*=\s*["'](?:status|alert|log|timer|marquee)["']/i, "implicit extra live region");
  assert.match(html, /<noscript>[\s\S]*<table>[\s\S]*<\/noscript>/);
  assert.match(html, /@media \(prefers-reduced-motion: reduce\)/);
  assert.match(html, /font-variant-numeric:\s*tabular-nums/);
  assert.match(html, /:focus-visible/);
  assert.match(html, /aria-pressed="false"/);
  assert.match(html, /font-family: Arial, Helvetica, sans-serif/);
  assert.match(html, /<script type="module">\s*import \{[\s\S]*?\} from "\.\/core\.js";/);
  assert.equal((html.match(/<script\b/g) ?? []).length, 1);
  assert.equal((html.match(/<style\b/g) ?? []).length, 2, "one page style block plus the noscript switch");
  assert.match(html, /<body>\s*<!--[\s\S]*?"variance is a formula you apply, not information you read\."[\s\S]*?-->/);
  // Pressing a choice must not change its width, or a row can wrap on press.
  assert.doesNotMatch(html, /button\[aria-pressed="true"\]\s*\{[^}]*font-weight/);

  const headings = [...html.matchAll(/<(h[1-6]|title)\b[^>]*>([\s\S]*?)<\/\1>/g)].map((m) => m[2].replace(/<[^>]+>/g, "").trim());
  assert.ok(headings.length >= 8);
  for (const heading of headings) {
    assert.doesNotMatch(heading, /[^\x20-\x7e]/, `heading is not plain ASCII: ${heading}`);
    assert.match(heading, /^[A-Za-z]/, `heading does not start with a word: ${heading}`);
  }

  const svgs = markup.match(/<svg\b[^>]*>/g) ?? [];
  assert.equal(svgs.length, 2);
  for (const tag of svgs) {
    assert.match(tag, /role="img"/);
    const labelledby = tag.match(/aria-labelledby="([^"]+)"/)[1].split(/\s+/);
    assert.equal(labelledby.length, 2);
    assert.match(markup, new RegExp(`<title id="${labelledby[0]}">[^<]+</title>`));
    const desc = markup.match(new RegExp(`<desc id="${labelledby[1]}">([^<]+)</desc>`));
    assert.ok(desc && desc[1].length >= 40);
  }

  for (const id of ["mean-up", "mean-same", "mean-down", "sd-up", "sd-same", "sd-down", "lock-button", "ends-range", "near-range", "preset-ends", "preset-middle", "preset-match", "feedback", "announcer", "reveal-max", "reveal-zero", "reveal-both"]) {
    assert.equal((html.match(new RegExp(`id="${id}"`, "g")) ?? []).length, 1, `id ${id} must exist once`);
  }
  for (const id of ["lock-button", "ends-range", "near-range", "preset-ends", "preset-middle", "preset-match"]) {
    assert.match(html, new RegExp(`id="${id}"[^>]*\\sdisabled>`), `${id} must start disabled`);
  }
  for (const id of ["ends-range", "near-range"]) {
    assert.match(html, new RegExp(`<label for="${id}">[^<]+</label>`));
    assert.match(html, new RegExp(`id="${id}" min="0" max="0.5" step="0.01"`));
  }

  // Six choice buttons, six distinct accessible names, each starting with its visible text.
  const choices = [...html.matchAll(/<button [^>]*data-group="(mean|sd)"[^>]*aria-label="([^"]+)"[^>]*>([^<]+)<\/button>/g)];
  assert.equal(choices.length, 6);
  assert.equal(new Set(choices.map((m) => m[2])).size, 6);
  for (const [, group, label, text] of choices) {
    assert.ok(label.startsWith(text), `${label} starts with ${text}`);
    assert.match(label, group === "mean" ? /for the mean$/ : /for the standard deviation$/);
  }

  assert.equal((html.match(/<details class="reveal"/g) ?? []).length, 3);
  assert.equal((html.match(/class="reveal-answer" hidden>/g) ?? []).length, 3);
  // Each reveal has an invisible open copy that reserves its open height.
  const reveals = [...html.matchAll(/<details class="reveal" id="(reveal-\w+)">\s*<summary id="[^"]+">([^<]+)<\/summary>[\s\S]*?<p class="reveal-answer" hidden>([^<]+)<\/p>\s*<\/div>\s*<\/details>\s*<details class="reveal ghost" open aria-hidden="true" inert>\s*<summary>([^<]+)<\/summary>\s*<div class="reveal-body"><p>([^<]+)<\/p><\/div>\s*<\/details>/g)];
  assert.equal(reveals.length, 3);
  for (const [, id, summary, answer, ghostSummary, ghostAnswer] of reveals) {
    assert.equal(ghostSummary, summary, `${id} copy summary`);
    assert.equal(ghostAnswer, answer, `${id} copy answer`);
  }
  assert.match(html, /\.ghost \{ visibility: hidden; \}/);
  assert.match(html, /Results appear after you lock in your predictions/);
  assert.match(html, /a mean alone does not describe a distribution/);
  assert.doesNotMatch(html, /describe a variable/);
  assert.match(html, /the same amount toward 1 as toward 5/);
  assert.doesNotMatch(html.slice(html.indexOf("<main>"), html.indexOf('<section class="card results"')), /both have mean 3|marks the mean, 3/, "the page does not state B's mean before the prediction");

  // The page script keeps its guards; the harness below checks the behaviour too.
  const script = html.match(/<script type="module">([\s\S]*?)<\/script>/)[1];
  assert.match(script, /function render\(\) \{[\s\S]*?assertState\(/);
  assert.match(script, /function moveSlider[^{]*\{\s*if \(!state\.locked\) return;/);
  assert.match(script, /range\.disabled = !state\.locked/);
  assert.match(script, /chart\.desc\.textContent = describeDistribution/);
});

// A small fake DOM, enough to run the page's own inline module against core.js.
class FakeNode {
  constructor(document, tagName, attributes = {}) {
    this.ownerDocument = document;
    this.tagName = tagName;
    this.attributes = { ...attributes };
    this.listeners = {};
    this.children = [];
    this.text = "";
    this.hidden = "hidden" in attributes;
    this.disabled = "disabled" in attributes;
    this.value = attributes.value ?? "";
    this.dataset = {};
    for (const [name, value] of Object.entries(attributes)) {
      if (name.startsWith("data-")) this.dataset[name.slice(5)] = value;
    }
  }
  get textContent() { return this.text; }
  set textContent(value) { this.text = String(value); this.children = []; }
  setAttribute(name, value) { this.attributes[name] = String(value); }
  getAttribute(name) { return this.attributes[name] ?? null; }
  addEventListener(type, listener) { (this.listeners[type] ??= []).push(listener); }
  replaceChildren(...nodes) { this.children = nodes; this.text = ""; }
  focus() { this.ownerDocument.activeElement = this; }
  // A browser does not deliver clicks to a disabled button; `force` simulates a script-made event.
  fire(type, { force = false } = {}) {
    if (type === "click" && this.disabled && !force) return;
    for (const listener of this.listeners[type] ?? []) listener({ type, target: this });
  }
}

function fakeDocument() {
  const document = { activeElement: null };
  const body = html.slice(html.indexOf("<main>"), html.indexOf('<script type="module">'));
  const nodes = [...body.matchAll(/<([a-z][a-z0-9]*)\b([^>]*)>/g)].map(([, tag, rest]) => {
    const attributes = {};
    for (const [, name, value] of rest.matchAll(/([\w:-]+)(?:="([^"]*)")?/g)) attributes[name] = value ?? "";
    return new FakeNode(document, tag, attributes);
  });
  const byId = new Map(nodes.filter((node) => node.attributes.id).map((node) => [node.attributes.id, node]));
  document.getElementById = (id) => byId.get(id) ?? null;
  document.querySelectorAll = (selector) => {
    let match = selector.match(/^([a-z]+)\[([\w-]+)\]$/);
    if (match) return nodes.filter((node) => node.tagName === match[1] && match[2] in node.attributes);
    match = selector.match(/^\.([\w-]+)$/);
    if (match) return nodes.filter((node) => (node.attributes.class ?? "").split(/\s+/).includes(match[1]));
    throw new Error(`fake DOM does not support ${selector}`);
  };
  document.createElementNS = (namespace, tag) => new FakeNode(document, tag);
  return document;
}

let pageCount = 0;
async function loadPage(t) {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const document = fakeDocument();
  globalThis.document = document;
  const coreUrl = new URL("core.js", DIR).href;
  const source = html.match(/<script type="module">([\s\S]*?)<\/script>/)[1].replace('from "./core.js"', `from ${JSON.stringify(coreUrl)}`);
  pageCount += 1;
  await import(`data:text/javascript,${encodeURIComponent(`${source}\n// page ${pageCount}`)}`);
  const $ = (id) => document.getElementById(id);
  const text = (id) => $(id).textContent;
  const slide = (id, value, { commit = true, force = false } = {}) => {
    const range = $(id);
    if (range.disabled && !force) throw new Error(`${id} is disabled`);
    range.value = value;
    range.fire("input");
    if (commit) range.fire("change");
  };
  const lock = (mean = "same", sd = "up") => {
    $(`mean-${mean}`).fire("click");
    $(`sd-${sd}`).fire("click");
    $("lock-button").fire("click");
    t.mock.timers.tick(ANNOUNCE_WAIT);
  };
  return { document, $, text, slide, lock, tick: (ms) => t.mock.timers.tick(ms) };
}
const ANNOUNCE_WAIT = 700;

test("page script: nothing responds before the predictions are locked", async (t) => {
  const { document, $, text, slide } = await loadPage(t);
  for (const id of ["ends-range", "near-range", "preset-ends", "preset-middle", "preset-match", "lock-button"]) {
    assert.equal($(id).disabled, true, `${id} starts disabled`);
  }
  assert.equal(text("lock-button"), "Lock in my predictions");
  assert.equal(text("lock-note"), "Answer both questions to turn on Lock in my predictions.");
  assert.equal(text("control-note"), controlNote(false, null));
  assert.ok(document.querySelectorAll(".reveal-answer").every((node) => node.hidden));
  assert.ok(document.querySelectorAll(".reveal-wait").every((node) => !node.hidden));

  // Events forced onto disabled controls change nothing.
  slide("ends-range", "0.40", { force: true });
  $("preset-ends").fire("click", { force: true });
  $("lock-button").fire("click", { force: true });
  assert.equal(text("b-sd"), "1.095");
  assert.equal(text("ends-value"), "0.10");
  assert.equal(text("feedback-mean"), feedbackPlaceholder(false));
  assert.equal($("ends-range").disabled, true);

  $("mean-same").fire("click");
  assert.equal($("mean-same").getAttribute("aria-pressed"), "true");
  assert.equal($("mean-up").getAttribute("aria-pressed"), "false");
  assert.equal($("lock-button").disabled, true, "one answer is not enough");
  $("sd-up").fire("click");
  assert.equal($("lock-button").disabled, false);
  assert.match(text("lock-note"), /^Ready\./);

  $("lock-button").fire("click");
  assert.equal(text("lock-button"), "Predictions locked");
  assert.equal($("lock-button").disabled, true);
  assert.equal(text("lock-note"), "You predicted: mean stays the same, standard deviation goes up.");
  assert.ok(document.querySelectorAll("button[data-group]").every((button) => button.disabled));
  for (const id of ["ends-range", "near-range", "preset-ends", "preset-middle", "preset-match"]) {
    assert.equal($(id).disabled, false, `${id} turns on after locking`);
  }
  assert.equal(document.activeElement, $("ends-range"));
  assert.ok(document.querySelectorAll(".reveal-answer").every((node) => !node.hidden));
  assert.ok(document.querySelectorAll(".reveal-wait").every((node) => node.hidden));
  assert.equal(text("announcer"), "");
  t.mock.timers.tick(150);
  assert.equal(text("announcer"), feedbackPlaceholder(true));
});

test("page script: results follow the last committed move, and the chart follows the sliders", async (t) => {
  const { $, text, slide, lock, tick } = await loadPage(t);
  lock("same", "up");

  $("preset-middle").fire("click");
  tick(150);
  assert.match(text("announcer"), /^You predicted the mean would stay the same\./, "the first move reads the full comparison");
  assert.match(text("feedback-sd"), /took it from 1\.095 to 0\.000, so it went down\..*pulled probability in toward 3/);

  slide("ends-range", "0.05");
  assert.match(text("feedback-sd"), /took it from 0\.000 to 0\.632, so it went up\./);
  assert.doesNotMatch(text("feedback-sd"), /opposite/);
  assert.equal(text("b-sd"), "0.632");
  assert.equal(text("middle-value"), "0.90");
  assert.equal(text("chart-b-desc"), describeDistribution(B_LABEL, summarize([5, 0, 90, 0, 5]), A));
  assert.equal($("ends-range").getAttribute("aria-valuetext"), "0.05 on 1 and on 5, 0.90 left on 3");
  tick(ANNOUNCE_WAIT);
  assert.equal(text("announcer"), "Standard deviation 0.632, up from 0.000. Variance 0.40, less than A's 1.20.");

  // A drag in progress repaints B but leaves the results alone until release.
  const settled = text("feedback-sd");
  slide("ends-range", "0.20", { commit: false });
  assert.equal(text("b-sd"), "1.265");
  assert.equal(text("feedback-sd"), settled);
  $("ends-range").fire("change");
  assert.match(text("feedback-sd"), /took it from 0\.632 to 1\.265, so it went up\./);

  $("preset-ends").fire("click");
  slide("ends-range", "0.30");
  assert.match(text("feedback-sd"), /took it from 2\.000 to 1\.549, so it went down\. B's variance \(the average squared distance from 3\) is 2\.40, more than A's 1\.20\. That move pulled/);

  // The dashed mean line stops above the middle bar's label and never crosses a bar.
  const shapes = $("chart-b-plot").children;
  const meanLines = shapes.filter((node) => node.attributes.class === "mean-line");
  const middleBar = shapes.filter((node) => node.tagName === "rect")[2];
  assert.equal(meanLines.length, 1);
  assert.ok(Number(meanLines[0].attributes.y2) <= Number(middleBar.attributes.y) - 21);
  assert.equal(shapes.filter((node) => node.attributes.class === "mean-halo").length, 0);

  // Pressing a preset B already matches is announced as no change.
  $("preset-ends").fire("click");
  $("preset-ends").fire("click");
  tick(150);
  assert.equal(text("announcer"), NO_CHANGE);
});

test("page script: a refused move is announced every time, and a run of keyboard steps is announced once", async (t) => {
  const { $, text, slide, lock, tick } = await loadPage(t);
  lock("same", "up");
  slide("ends-range", "0.25");
  slide("near-range", "0.15");
  tick(ANNOUNCE_WAIT);

  // A pointer click past the limit is cut back, and the announcement says why.
  slide("ends-range", "0.45");
  assert.equal($("ends-range").value, "0.35");
  assert.equal(text("middle-value"), "0.00");
  assert.equal(text("control-note"), controlNote(true, "ends"));
  tick(ANNOUNCE_WAIT);
  assert.equal(text("announcer"), `${controlNote(true, "ends")} Standard deviation 1.761, up from 1.517. Variance 3.10, more than A's 1.20.`);

  // An arrow key at the limit: nothing moves, and the refusal is spoken again each time.
  const settled = text("feedback-sd");
  for (let press = 0; press < 2; press += 1) {
    slide("ends-range", "0.36");
    assert.equal($("ends-range").value, "0.35");
    assert.equal(text("feedback-sd"), settled);
    assert.equal(text("announcer"), "", "cleared so a repeat is announced");
    tick(ANNOUNCE_WAIT - 1);
    assert.equal(text("announcer"), "");
    tick(1);
    assert.equal(text("announcer"), controlNote(true, "ends"));
  }

  // Ten arrow-key steps down, each committed, produce one short announcement after the pause.
  for (let step = 34; step >= 25; step -= 1) {
    slide("ends-range", `0.${step}`);
    tick(100);
    assert.equal(text("announcer"), "");
  }
  tick(ANNOUNCE_WAIT);
  // The last step went from 0.26/0.15 (variance 2.38) to 0.25/0.15 (variance 2.30).
  assert.equal(text("announcer"), "Standard deviation 1.517, down from 1.543. Variance 2.30, more than A's 1.20. That move pulled probability in toward 3, the opposite of the move in the question; try Push to the ends.");
  assert.equal(text("control-note"), controlNote(true, null));
});
