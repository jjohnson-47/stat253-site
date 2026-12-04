import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as core from "../public/interactive/distribution-builder/core.js";

const assetDir = new URL("../public/interactive/distribution-builder/", import.meta.url);
const html = readFileSync(new URL("index.html", assetDir), "utf8");
const coreSource = readFileSync(new URL("core.js", assetDir), "utf8");

const table = (pairs) => pairs.map(([x, p]) => ({ x, p }));
const build = (pairs) => {
  const validation = core.validateTable(table(pairs));
  const result = validation.valid ? core.computeDistribution(validation) : null;
  if (result) core.assertResults(validation, result);
  return { validation, result };
};
const r = (n, d = 1n) => core.rational(BigInt(n), BigInt(d));

// Real output of /opt/homebrew/bin/Rscript (R 4.6.1) running the script that rCode() emits for each table.
const R_TABLES = {
  coins: { rows: [["0", "1/4"], ["1", "1/2"], ["2", "1/4"]], printed: ["[1] 1", "[1] 1", "[1] 0.5", "[1] 0.7071068"] },
  die: { rows: [["1", "1/6"], ["2", "1/6"], ["3", "1/6"], ["4", "1/6"], ["5", "1/6"], ["6", "1/6"]], printed: ["[1] 1", "[1] 3.5", "[1] 2.916667", "[1] 1.707825"] },
  thirdsNegative: { rows: [["-1", "1/3"], ["0", "1/3"], ["2.5", "1/3"]], printed: ["[1] 1", "[1] 0.5", "[1] 2.166667", "[1] 1.47196"] },
  tenths: { rows: [["1", "0.1"], ["2", "0.2"], ["3", "0.7"]], printed: ["[1] 1", "[1] 2.6", "[1] 0.44", "[1] 0.663325"] },
  insurance: { rows: [["290", "0.999"], ["-9710", "0.001"]], printed: ["[1] 1", "[1] 280", "[1] 99900", "[1] 316.0696"] },
  chemo: { rows: [["0", "0.002"], ["1", "0.029"], ["2", "0.132"], ["3", "0.309"], ["4", "0.360"], ["5", "0.168"]], printed: ["[1] 1", "[1] 3.5", "[1] 1.048", "[1] 1.023719"] },
  large: { rows: [["1000000", "1/3"], ["0", "2/3"]], printed: ["[1] 1", "[1] 333333.3", "[1] 222222222222", "[1] 471404.5"] },
  tiny: { rows: [["0.00001", "0.5"], ["0.00002", "0.5"]], printed: ["[1] 1", "[1] 1.5e-05", "[1] 2.5e-11", "[1] 5e-06"] },
  twoPointFive: { rows: [["1", "0.3"], ["2.5", "0.4"], ["4", "0.3"]], printed: ["[1] 1", "[1] 2.5", "[1] 1.35", "[1] 1.161895"] },
  sevenSixths: { rows: [["0", "1/6"], ["1", "1/2"], ["2", "1/3"]], printed: ["[1] 1", "[1] 1.166667", "[1] 0.4722222", "[1] 0.6871843"] },
};

// Real Rscript print() output for single doubles, including the fixed/scientific boundary and ties.
const R_NUMBERS = [
  [0.5, "0.5"], [1 / 3, "0.3333333"], [7 / 6, "1.166667"], [0.1 + 0.2, "0.3"], [1234567.5, "1234568"],
  [1234568.5, "1234568"], [99999.99999, "1e+05"], [9999999.5, "1e+07"], [0.0001234, "0.0001234"],
  [-0.0001234, "-0.0001234"], [0.00001234, "1.234e-05"], [-0.00001234, "-1.234e-05"], [1e15, "1e+15"],
  [100000, "1e+05"], [123456789, "123456789"], [2.5e-11, "2.5e-11"], [0.44000000000000006, "0.44"],
  [0.9999999999999999, "1"], [1e-300, "1e-300"], [123.4565, "123.4565"], [1.05e-7, "1.05e-07"],
  [9.9999995, "10"], [0.6633249580710799, "0.663325"], [0, "0"], [-0.5, "-0.5"],
];

test("parsing is exact: decimals and simple fractions become BigInt fractions", () => {
  assert.deepEqual(core.parseEntry("0.1").value, r(1, 10));
  assert.deepEqual(core.parseEntry("1/6").value, r(1, 6));
  assert.deepEqual(core.parseEntry("-1/2", "x").value, r(-1, 2));
  assert.deepEqual(core.parseEntry(" 4/2 ").value, r(2));
  assert.equal(core.parseEntry("2.50", "x").rText, "2.5");
  assert.equal(core.parseEntry(".5").rText, "0.5");
  assert.equal(core.parseEntry("007").rText, "7");
  assert.equal(core.parseEntry("-0").rText, "0");
  assert.equal(core.parseEntry("1/6").kind, "fraction");
  assert.equal(core.parseEntry("").status, "empty");
  assert.equal(core.parseEntry("1/").status, "unfinished");
  assert.equal(core.parseEntry("-").status, "unfinished");
  assert.equal(core.parseEntry("1/0").status, "bad");
  assert.equal(core.parseEntry("25%").status, "bad");
  assert.equal(core.parseEntry("abc").status, "bad");
  assert.equal(core.parseEntry("1234567890123").status, "bad");
});

test("six rows of 1/6 and 0.1 + 0.2 + 0.7 both total exactly 1", () => {
  const sixths = core.validateTable(table(Array.from({ length: 6 }, (_, i) => [String(i + 1), "1/6"])));
  assert.ok(core.equals(sixths.total, core.ONE));
  assert.equal(sixths.totalText, "These add to exactly 1.");
  assert.equal(sixths.valid, true);
  const tenths = core.validateTable(table([["1", "0.1"], ["2", "0.2"], ["3", "0.7"]]));
  assert.ok(core.equals(tenths.total, core.ONE));
  assert.equal(tenths.valid, true);
});

test("the total sentence says short, over, or exactly, and flags near misses as rounding", () => {
  const mistake = core.validateTable(core.STARTERS.mistake.rows);
  assert.equal(mistake.totalText, "These add to 0.9. You are 0.1 short.");
  assert.equal(mistake.valid, false);
  assert.equal(mistake.roundingHint, "");
  const over = core.validateTable(table([["0", "0.2"], ["1", "0.5"], ["2", "0.4"]]));
  assert.equal(over.totalText, "These add to 1.1. You are 0.1 over.");
  assert.equal(over.valid, false);
  const thirds = core.validateTable(table([["0", "0.33"], ["1", "0.33"], ["2", "0.33"]]));
  assert.equal(thirds.totalText, "These add to 0.99. You are 0.01 short.");
  assert.equal(thirds.roundingHint, "That looks like rounding. Type exact fractions such as 1/3, or adjust one probability.");
  assert.equal(thirds.valid, false);
  const close = core.validateTable(table([["0", "1/3"], ["1", "1/3"], ["2", "0.3"]]));
  assert.equal(close.totalText, "These add to 29/30. You are 1/30 short.");
  assert.equal(close.roundingHint, "");
  const coins = core.validateTable(core.STARTERS.coins.rows);
  assert.equal(coins.totalText, "These add to exactly 1.");
  assert.equal(coins.valid, true);
});

test("each row is checked in words: negative, over 1, missing, not a number, repeated value", () => {
  const v = core.validateTable(table([["0", "-0.2"], ["1", "1.2"], ["", "0.5"], ["3", "half"], ["", ""]]));
  assert.equal(v.rows[0].pMessage, "A probability cannot be negative.");
  assert.equal(v.rows[1].pMessage, "A probability cannot be more than 1.");
  assert.equal(v.rows[2].xMessage, "Enter the value of X for this row.");
  assert.match(v.rows[3].pMessage, /decimal or a fraction/);
  assert.equal(v.rows[4].blank, true);
  assert.equal(v.requirement1.state, "unmet");
  assert.match(v.requirement1.text, /row 1 is negative/);
  assert.match(v.requirement1.text, /row 2 is more than 1/);
  assert.equal(v.valid, false);

  const repeated = core.validateTable(table([["2", "0.5"], ["4/2", "0.5"]]));
  assert.equal(repeated.total.n, 1n);
  assert.equal(repeated.valid, false);
  assert.equal(repeated.distinct.state, "unmet");
  assert.match(repeated.rows[0].xMessage, /also in row 2\. A distribution lists each value once/);
  assert.match(repeated.rows[1].xMessage, /also in row 1/);

  const empty = core.validateTable(table([["", ""], ["", ""], ["", ""]]));
  assert.equal(empty.valid, false);
  assert.match(empty.problem, /table is empty/);
});

test("the core refuses to compute from an invalid table", () => {
  const over = core.validateTable(table([["0", "0.2"], ["1", "0.5"], ["2", "0.4"]]));
  assert.throws(() => core.computeDistribution(over), /Refusing to compute/);
  const shortBy = core.validateTable(core.STARTERS.mistake.rows);
  assert.throws(() => core.computeDistribution(shortBy), Error);
});

test("exact expected values, variances, and standard deviations", () => {
  const coins = build(R_TABLES.coins.rows).result;
  assert.deepEqual(coins.mu, r(1));
  assert.deepEqual(coins.variance, r(1, 2));
  assert.ok(Math.abs(coins.sd - Math.SQRT1_2) < 1e-15);
  assert.equal(coins.sdExact, null);
  assert.equal(coins.mode, "fraction");

  const die = build(R_TABLES.die.rows).result;
  assert.deepEqual(die.mu, r(7, 2));
  assert.deepEqual(die.variance, r(35, 12));

  const thirds = build(R_TABLES.thirdsNegative.rows).result;
  assert.deepEqual(thirds.mu, r(1, 2));
  assert.deepEqual(thirds.variance, r(13, 6));

  const insurance = build(R_TABLES.insurance.rows).result;
  assert.deepEqual(insurance.mu, r(280));
  assert.deepEqual(insurance.variance, r(99900));
  assert.equal(insurance.mode, "decimal");

  const chemo = build(R_TABLES.chemo.rows).result;
  assert.deepEqual(chemo.mu, r(7, 2));
  assert.deepEqual(chemo.variance, r(131, 125));

  const exactSd = build([["0", "1/2"], ["2", "1/2"]]).result;
  assert.deepEqual(exactSd.variance, r(1));
  assert.deepEqual(exactSd.sdExact, r(1));

  const single = build([["5", "1"]]).result;
  assert.deepEqual(single.mu, r(5));
  assert.deepEqual(single.variance, r(0));
  assert.equal(single.sd, 0);
});

test("huge exact denominators stay finite, exact, and fast", () => {
  assert.ok(Math.abs(core.toNumber(core.rational(10n ** 400n + 1n, 3n * 10n ** 400n)) - 1 / 3) < 1e-15);
  assert.deepEqual(core.exactSqrt(core.rational(10n ** 300n, 49n)), core.rational(10n ** 150n, 7n));
  assert.equal(core.exactSqrt(core.rational(2n * 10n ** 300n)), null);
  const rows = Array.from({ length: 12 }, (_, i) => [`1/${999999999999 - 2 * i}`, "1/12"]);
  const started = Date.now();
  const { validation, result } = build(rows);
  assert.ok(validation.valid);
  assert.ok(Number.isFinite(result.sd) && result.sd > 0);
  assert.equal(result.mode, "decimal");
  assert.equal(core.assertResults(validation, result), true);
  assert.ok(core.describeChart(result).length > 40);
  assert.ok(Date.now() - started < 2000);
});

test("display formatting is consistent and says which kind it uses", () => {
  assert.deepEqual(core.formatValue(r(1, 3), "decimal"), { text: "0.3333", approx: true });
  assert.deepEqual(core.formatValue(r(27, 20), "decimal"), { text: "1.35", approx: false });
  assert.deepEqual(core.formatValue(r(35, 12), "fraction"), { text: "35/12", approx: false });
  assert.deepEqual(core.formatValue(r(3, 200000), "decimal"), { text: "0.000015", approx: false });
  assert.equal(core.valueWords(r(7, 6), "fraction").text, "7/6 (about 1.1667)");
  assert.equal(core.valueWords(r(1, 3), "decimal").text, "about 0.3333");
  assert.equal(core.fixed4(-0.00001), "0.0000");
  assert.equal(build(R_TABLES.large.rows).result.mode, "decimal");
  assert.equal(build(R_TABLES.tenths.rows).result.mode, "decimal");
});

test("the E(X) sentences say whether X can equal E(X)", () => {
  const notValue = build([["0", "0.25"], ["1", "0.15"], ["2", "0.6"]]).result;
  assert.equal(core.expectationSentence(notValue), "E(X) = 1.35 is not one of your values, so X can never equal it on a single observation. It is the long-run average.");
  const isValue = build(R_TABLES.coins.rows).result;
  assert.equal(core.expectationSentence(isValue), "E(X) = 1 is one of your values. X can equal it, but it is still a long-run average, not a prediction of the next value.");
  const zeroChance = build([["0", "1/2"], ["1", "0"], ["2", "1/2"]]).result;
  assert.match(core.expectationSentence(zeroChance), /its probability is 0, so X will not equal it/);
  assert.equal(core.guessSentence(core.parseEntry("1.5", "x"), isValue), "Your guess was 1.5. E(X) is 1, so your guess was 1/2 (0.5) above the balance point.");
  assert.equal(core.guessSentence(core.parseEntry("1", "x"), isValue), "Your guess, 1, matches E(X) exactly.");
});

test("the chart description carries the values, the tallest bar, the mean, and the spread", () => {
  const coins = build(R_TABLES.coins.rows).result;
  const desc = core.describeChart(coins);
  assert.match(desc, /3 values of X: 0, 1, and 2\./);
  assert.match(desc, /tallest bar is at x = 1, with p\(x\) = 1\/2/);
  assert.match(desc, /mirror image/);
  assert.match(desc, /E\(X\) is 1 and sits exactly at one of the values/);
  assert.match(desc, /standard deviation is about 0\.7071/);
  assert.match(desc, /from about 0\.2929 to about 1\.7071/);
  assert.ok(desc.length >= 40);
  const skewed = core.describeChart(build(R_TABLES.insurance.rows).result);
  assert.match(skewed, /longer tail is to the left/);
  assert.match(skewed, /falls between the values -9710 and 290/);

  const model = core.chartModel(coins, core.parseEntry("50", "x"));
  assert.equal(model.bars.length, 3);
  assert.ok(model.sd.x1 <= model.mean.cx && model.mean.cx <= model.sd.x2);
  model.bars.forEach((bar) => assert.ok(bar.x >= 0 && bar.x + bar.width <= model.width));
  assert.equal(model.guess.off, "right");
  assert.ok(core.chartModel(coins, core.parseEntry("1.5", "x")).guess.cx > model.mean.cx);
});

test("the invariant throws Error on every corrupted state", () => {
  const { validation, result } = build(R_TABLES.die.rows);
  assert.equal(core.assertResults(validation, result), true);
  assert.throws(() => core.assertResults(validation, { ...result, mu: r(3) }), /Invariant failed/);
  assert.throws(() => core.assertResults(validation, { ...result, totalXp: r(3) }), /E\(X\) is not the total/);
  assert.throws(() => core.assertResults(validation, { ...result, variance: r(3) }), /variance is not the total/);
  assert.throws(() => core.assertResults(validation, { ...result, totalDev2p: r(3) }), /variance is not the total/);
  assert.throws(() => core.assertResults(validation, { ...result, sd: 2 }), /standard deviation squared/);
  assert.throws(() => core.assertResults({ ...validation, valid: false }, result), /not valid/);
  const badRow = { ...result, entries: result.entries.map((e, i) => (i === 0 ? { ...e, xp: r(9) } : e)) };
  assert.throws(() => core.assertResults(validation, badRow), /x p\(x\) in row 1/);
  const badTotal = { ...result, entries: result.entries.map((e, i) => (i === 0 ? { ...e, p: r(1, 3) } : e)) };
  assert.throws(() => core.assertResults(validation, badTotal), /do not add to exactly 1/);
  const negative = { ...result, variance: r(-1) };
  assert.throws(() => core.assertResults(validation, negative), Error);

  // Entries that still total 1 but break Requirement 1, or repeat a value, must also throw.
  const coins = build(R_TABLES.coins.rows);
  const outsideSumOne = { ...coins.result, entries: [
    { ...coins.result.entries[0], p: r(3, 2) },
    { ...coins.result.entries[1], p: r(-1, 2) },
  ] };
  assert.ok(core.equals(core.sum(outsideSumOne.entries.map((e) => e.p)), core.ONE));
  assert.throws(() => core.assertResults(coins.validation, outsideSumOne), /outside 0 to 1/);
  const twice = { ...coins.result, entries: coins.result.entries.map((e, i) => (i === 2 ? { ...e, x: coins.result.entries[0].x } : e)) };
  assert.throws(() => core.assertResults(coins.validation, twice), /listed twice/);
});

test("the R code is base R built from the table, with fractions as R expressions", () => {
  const coins = build(R_TABLES.coins.rows).result;
  assert.equal(core.rCode(coins), [
    "x <- c(0, 1, 2)",
    "p <- c(1/4, 1/2, 1/4)",
    "sum(p)",
    "mu <- sum(x * p)",
    "mu",
    "sigma2 <- sum((x - mu)^2 * p)",
    "sigma2",
    "sqrt(sigma2)",
  ].join("\n"));
  assert.match(core.rCode(build(R_TABLES.thirdsNegative.rows).result), /x <- c\(-1, 0, 2\.5\)\np <- c\(1\/3, 1\/3, 1\/3\)/);
});

test("what R prints matches real Rscript output for ten tables", () => {
  for (const [name, { rows, printed }] of Object.entries(R_TABLES)) {
    const { result } = build(rows);
    assert.ok(result, `${name} should be a valid table`);
    assert.deepEqual(core.rPrintedLines(result), printed, name);
  }
});

test("single numbers print the way R prints them at 7 significant digits", () => {
  for (const [value, expected] of R_NUMBERS) {
    assert.equal(core.formatRNumber(value), expected, String(value));
  }
});

test("static source: self-contained, accessible, and free of banned patterns", () => {
  for (const [name, source] of [["index.html", html], ["core.js", coreSource]]) {
    assert.doesNotMatch(source, /Math\.random/, `${name} uses Math.random`);
    assert.doesNotMatch(source, /(?:src|href)=["']https?:|url\(\s*["']?https?:|fetch\(|XMLHttpRequest|import\(\s*["']https?:/i, `${name} makes a remote request`);
    const urls = source.match(/https?:\/\/[^\s"'`<>]+/g) ?? [];
    urls.forEach((url) => assert.ok(["http://www.w3.org/2000/svg"].includes(url), `${name} contains ${url}`));
    assert.doesNotMatch(source.replace(/https?:\/\/[^\s"'`]+/g, ""), /\b(?:Fall|Spring|Summer|Winter)\b|\b20\d{2}\b|\bpoint value\b/i, `${name} has a term, year, or point value`);
    assert.doesNotMatch(source, /—/, `${name} has an em dash`);
    assert.doesNotMatch(source, /fonts\.googleapis\.com|fonts\.gstatic\.com|cdn\.jsdelivr\.net|unpkg|polyfill/i);
  }
  assert.doesNotMatch(html, /<[^>]*\son[a-z]+\s*=/i, "inline on* handler attribute");
  assert.doesNotMatch(html, /tabindex/i);
  assert.doesNotMatch(html, /role=["']button["']/i);
  assert.equal((html.match(/aria-live=/g) ?? []).length, 1, "exactly one live region");
  assert.match(html, /<noscript>[\s\S]*Requirement 1[\s\S]*Requirement 2[\s\S]*<\/noscript>/);
  assert.match(html, /prefers-reduced-motion/);
  assert.match(html, /font-variant-numeric:\s*tabular-nums/);
  assert.match(html, /:focus-visible/);
  assert.match(html, /font-family:\s*Arial, Helvetica, sans-serif/);
  assert.match(html, /<script type="module">[\s\S]*from "\.\/core\.js";/);
  assert.match(html, /addEventListener\("input"/);
  assert.match(html, /<button type="submit" class="primary" id="compute" disabled>Compute<\/button>/);
  assert.match(html, /aria-label="Remove row \$\{n\}"/);
  assert.match(html, /aria-describedby="p-msg-\$\{n\} total-line"/);
  const liveScript = /<script type="module">([\s\S]*?)<\/script>/.exec(html)[1].replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
  // Each line the refusal depends on must be live code, not a comment.
  [
    /^\s*assertResults\(validation, result\);$/m,
    /^\s*const view = resultsView\(validation, state\.computed\);$/m,
    /^\s*if \(!view\.show\) \{\s*clearResults\(view\.desc\);/m,
    /^\s*const control = computeControl\(validation, guess, state\.computed\);$/m,
    /^\s*el\.compute\.disabled = control\.disabled;$/m,
    /^\s*el\.guess\.readOnly = control\.readOnly;$/m,
    /^\s*xInput\.setAttribute\("aria-invalid", String\(Boolean\(row\.xMessage\)\)\);$/m,
    /^\s*pInput\.setAttribute\("aria-invalid", String\(Boolean\(row\.pMessage\)\)\);$/m,
    /^\s*paintResults\(result, tableKey\(validation\) === state\.guessKey\);$/m,
    /^\s*if \(!state\.computed\) text = readinessAnnouncement\(validation\);$/m,
  ].forEach((pattern) => assert.match(liveScript, pattern));
  assert.ok(html.includes(`<desc id="chart-desc">${core.EMPTY_CHART_DESC}</desc>`), "static chart desc matches the empty-state desc");
  assert.ok(html.includes(`<p class="check-note" id="check-note">${core.CHECK_NOTES.start}</p>`), "static check note matches the start note");
  assert.match(html, /Requirement 1: every p\(x\) is at least 0<\/span>/);
  assert.match(html, /#results-body\[hidden\] \{ display: block !important; visibility: hidden; \}/);
  assert.match(html, /<body>\s*<!--[\s\S]*Misconception[\s\S]*"the two requirements are a formality; a probability\s+table is just numbers\."[\s\S]*no randomness[\s\S]*-->/);

  const visible = html.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<!--[\s\S]*?-->|<!doctype[^>]*>/gi, "");
  assert.doesNotMatch(visible.replace(/<[^>]+>/g, " "), /!/, "an exclamation mark in page text");

  const headings = [...html.matchAll(/<(h[1-6]|title)[^>]*>([\s\S]*?)<\/\1>/g)].map((m) => m[2].replace(/<[^>]+>/g, ""));
  assert.ok(headings.length >= 5);
  headings.forEach((text) => assert.doesNotMatch(text, /[^\x20-\x7e]/, `non-ASCII heading: ${text}`));

  const markup = html.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, "");
  const svgs = markup.match(/<svg\b[^>]*>/g) ?? [];
  assert.equal(svgs.length, 1);
  svgs.forEach((tag) => {
    assert.match(tag, /role="img"/);
    const ids = /aria-labelledby="([^"]+)"/.exec(tag)[1].split(/\s+/);
    assert.equal(ids.length, 2);
    const [titleId, descId] = ids;
    assert.match(markup, new RegExp(`<title id="${titleId}">[^<]+</title>`));
    const desc = new RegExp(`<desc id="${descId}">([^<]+)</desc>`).exec(markup);
    assert.ok(desc && desc[1].trim().length >= 40);
  });
});

test("the noscript worked example uses the numbers core.js computes", () => {
  const { validation, result } = build(core.STARTERS.coins.rows.map((row) => [row.x, row.p]));
  assert.ok(validation.valid);
  const noscript = /<noscript>([\s\S]*?)<\/noscript>/.exec(html)[1];
  result.entries.forEach((e) => {
    const cells = [e.x, e.p, e.xp, e.dev2p].map((value) => `<td>${core.fractionText(value)}</td>`).join("");
    assert.ok(noscript.includes(`<tr>${cells}</tr>`), `missing worked row ${cells}`);
  });
  assert.ok(noscript.includes(`<td>${core.fractionText(result.totalP)}</td><td>${core.fractionText(result.totalXp)}</td><td>${core.fractionText(result.totalDev2p)}</td>`));
  assert.ok(noscript.includes(`E(X) = ${core.fractionText(result.mu)}, the variance is ${core.fractionText(result.variance)}`));
  assert.ok(noscript.includes(`about ${core.fixed4(result.sd)}`));
  assert.ok(noscript.includes(`from about ${core.fixed4(1 - result.sd)} to about ${core.fixed4(1 + result.sd)}`));
  assert.ok(noscript.includes(core.expectationSentence(result).replace("your values", "the values")));
});

test("totals typed as decimals stay decimals up to 12 places", () => {
  const v = core.validateTable(table([["0", "0.333333333"], ["1", "0.333333333"], ["2", "0.333333333"]]));
  assert.equal(v.totalText, "These add to 0.999999999. You are 0.000000001 short.");
  assert.equal(core.exactText(r(1, 3)), "1/3");
});

test("the E(X) sentences cover a constant X, and zero-probability values do not bend the shape", () => {
  const constant = build([["5", "1"]]).result;
  assert.equal(core.expectationSentence(constant), "E(X) = 5 is the only value X can take, so every observation equals it and the standard deviation is 0.");
  assert.match(core.expectationSentence(build([["0", "0"], ["7", "1"], ["9", "0"]]).result), /only value X can take/);
  assert.equal(core.shapeSentence(build([["0", "1/2"], ["1", "0"], ["3", "1/2"]]).result), "The bars are a mirror image around the mean.");
  assert.match(core.describeChart(build([["0", "1/2"], ["1", "0"], ["2", "1/2"]]).result), /falls at 1, a value listed with probability 0/);
});

test("values of X are shown as typed, never converted to fractions", () => {
  const thirds = build(R_TABLES.thirdsNegative.rows).result;
  assert.equal(thirds.mode, "fraction");
  assert.deepEqual(thirds.entries.map(core.xText), ["-1", "0", "2.5"]);
  assert.match(core.describeChart(thirds), /3 values of X: -1, 0, and 2\.5\./);
  assert.deepEqual(core.chartModel(thirds, null, 640).bars.map((b) => b.xLabel.text), ["-1", "0", "2.5"]);
});

test("chart: E(X) is never drawn inside a bar, and tiny probabilities stay visible", () => {
  const lineClear = (model) => model.bars.every((b) => b.height === 0 || model.mean.cx <= b.x - 1.25 || model.mean.cx >= b.x + b.width + 1.25);
  const lotteryRows = [["0", "0.9"], ["5", "0.09"], ["100", "0.01"]];
  for (const width of [640, 479, 343, 300]) {
    const insurance = core.chartModel(build(R_TABLES.insurance.rows).result, null, width);
    assert.equal(insurance.mean.nearBar, true);
    assert.match(insurance.mean.label.text, /E\(X\) = 280, just left of the bar at 290$/);
    assert.ok(Math.min(...insurance.bars.map((b) => b.height)) >= 3);
    const raffle = core.chartModel(build([["-5", "0.998"], ["495", "0.002"]]).result, null, width);
    assert.match(raffle.mean.label.text, /just right of the bar at -5$/);
    const lottery = core.chartModel(build(lotteryRows).result, null, width);
    assert.ok(lottery.mean.nearBar || lineClear(lottery), `lottery at ${width}`);
    assert.ok(lottery.bars.every((b) => b.xLabel), `every lottery value labelled at ${width}`);
  }
  const lottery640 = core.chartModel(build(lotteryRows).result, null, 640);
  assert.equal(lottery640.mean.nearBar, false);
  assert.ok(lineClear(lottery640));
  const coins = core.chartModel(build(R_TABLES.coins.rows).result, null, 640);
  assert.equal(coins.bars[1].cx, coins.mean.cx, "E(X) = 1 is a value, so its line runs through that bar");
});

test("chart labels stay inside the chart and never overlap, at every width", () => {
  const tables = [R_TABLES.die.rows, R_TABLES.coins.rows, R_TABLES.insurance.rows, R_TABLES.chemo.rows, R_TABLES.large.rows,
    [["0", "0.9"], ["5", "0.09"], ["100", "0.01"]], Array.from({ length: 12 }, (_, i) => [String(i), "1/12"])];
  for (const rows of tables) for (const width of [640, 479, 343, 300]) for (const g of ["3", "1", "3.5", "200", "40", "-100000"]) {
    const model = core.chartModel(build(rows).result, core.parseEntry(g, "x"), width);
    assert.equal(model.width, width);
    const labels = [...model.bars.flatMap((b) => [b.pLabel, b.xLabel]), model.mean.label, model.guess.label, model.sd.label].filter(Boolean);
    labels.forEach((l) => assert.ok(l.left >= 0 && l.right <= model.width, `${l.text} inside ${width}`));
    for (let i = 0; i < labels.length; i += 1) for (let j = i + 1; j < labels.length; j += 1) {
      const [a, b] = [labels[i], labels[j]];
      const clash = Math.abs(a.y - b.y) < core.CHART.font + 1 && a.left < b.right && b.left < a.right;
      assert.ok(!clash, `${a.text} overlaps ${b.text} at width ${width}, guess ${g}`);
    }
    model.bars.forEach((b) => assert.ok(!b.pLabel || b.pLabel.y - core.CHART.font >= core.CHART.guessLabelY + 4, "p labels sit below the guess label"));
  }
  assert.equal(core.chartModel(build(R_TABLES.die.rows).result, null, 200).width, core.CHART.minWidth);
  const crowded = core.chartModel(build([["0", "0.3"], ["0.01", "0.3"], ["0.02", "0.3"], ["100", "0.1"]]).result, null, 640);
  assert.equal(crowded.crowded, true);
  assert.match(core.modeNote(build(R_TABLES.tenths.rows).result, true), /too close to label or draw apart/);
});

test("page decisions: Compute, results, and the live region follow the table and the guess", () => {
  const valid = core.validateTable(core.STARTERS.coins.rows);
  const invalid = core.validateTable(core.STARTERS.mistake.rows);
  const empty = core.validateTable(table([["", ""], ["", ""], ["", ""]]));
  const guess = core.parseEntry("1", "x");

  assert.equal(core.computeControl(valid, guess, false).disabled, false);
  assert.equal(core.computeControl(invalid, guess, false).disabled, true);
  assert.match(core.computeControl(invalid, guess, false).reason, /^Compute is off until the table is valid\. These add to 0\.9/);
  assert.equal(core.computeControl(valid, core.parseEntry("", "x"), false).disabled, true);
  const badGuess = core.computeControl(valid, core.parseEntry("abc", "x"), false);
  assert.deepEqual([badGuess.disabled, badGuess.guessInvalid], [true, true]);
  const locked = core.computeControl(valid, guess, true);
  assert.deepEqual([locked.disabled, locked.computeHidden, locked.newGuessHidden, locked.readOnly], [true, true, false, true]);

  assert.equal(core.resultsView(valid, false).show, false);
  assert.equal(core.resultsView(invalid, true).show, false);
  assert.match(core.resultsView(invalid, true).status, /hidden until the table is valid again\. These add to 0\.9/);
  assert.equal(core.resultsView(valid, true).show, true);
  assert.equal(core.resultsView(empty, false).desc, core.EMPTY_CHART_DESC);

  assert.equal(core.readinessAnnouncement(valid), "These add to exactly 1. All requirements are met.");
  assert.equal(core.readinessAnnouncement(invalid), "These add to 0.9. You are 0.1 short. Not ready yet.");
  const negative = core.validateTable(table([["0", "0.5"], ["1", "0.7"], ["2", "-0.2"]]));
  assert.equal(negative.totalText, "These add to exactly 1.");
  assert.equal(core.readinessAnnouncement(negative), "These add to exactly 1. Not ready yet. Requirement 1 is not met: row 3 is negative.");
  assert.match(core.readinessAnnouncement(core.validateTable(table([["1", "0.5"], ["1", "0.5"]]))), /Not ready yet\. A value is listed twice/);
  assert.equal(core.readinessAnnouncement(empty), "Enter probabilities to see what they add to.");
});

test("the guess is measured only against the table it was made for", () => {
  const coins = build(R_TABLES.coins.rows);
  const key = core.tableKey(coins.validation);
  assert.equal(core.tableKey(core.validateTable(table([["2", "1/4"], ["0", "0.25"], ["1", "0.5"]]))), key);
  const other = build([["10", "0.5"], ["20", "0.3"], ["50", "0.2"]]);
  assert.notEqual(core.tableKey(other.validation), key);
  assert.equal(core.tableKey(core.validateTable(core.STARTERS.mistake.rows)), "");
  assert.equal(core.guessSentence(core.parseEntry("1", "x"), other.result, false), "You guessed 1 for an earlier table. Choose Make a new guess to predict for this one.");
});

test("the note under the checks says why a rule matters, and what meeting the rules does not prove", () => {
  const label = core.STARTERS.coins.label;
  const shortNote = "Why it matters: each observation of X lands on exactly one value in the table, so the probabilities must add to 1. A total of 0.9 leaves 0.1 of the observations with no value.";
  assert.equal(core.checkNote(core.validateTable(table([["", ""]])), ""), core.CHECK_NOTES.start);
  assert.equal(core.checkNote(core.validateTable(core.STARTERS.mistake.rows), label), core.CHECK_NOTES.mistake);
  assert.equal(core.checkNote(core.validateTable(core.STARTERS.mistake.rows), ""), shortNote);
  assert.match(core.checkNote(core.validateTable(table([["0", "0.2"], ["1", "0.5"], ["2", "0.4"]]))), /A total of 1\.1 counts 0\.1 more than all of the observations\.$/);
  assert.equal(core.checkNote(core.validateTable(table([["0", "-0.2"], ["1", "1.2"]]))), core.CHECK_NOTES.both);
  assert.equal(core.checkNote(core.validateTable(table([["0", "-0.2"], ["1", "0.5"]]))), core.CHECK_NOTES.negative);
  assert.equal(core.checkNote(core.validateTable(table([["0", "1.5"]]))), core.CHECK_NOTES.over);
  assert.equal(core.checkNote(core.validateTable(table([["2", "0.5"], ["4/2", "0.5"]]))), core.CHECK_NOTES.duplicate);
  assert.match(core.checkNote(core.validateTable(table([["0", "0.33"], ["1", "0.33"], ["2", "0.33"]]))), /^That looks like rounding\./);
  // Meeting the requirements is not the same as having the right probabilities.
  const repairedWrong = core.validateTable(table([["0", "0.35"], ["1", "0.4"], ["2", "0.25"]]));
  assert.equal(repairedWrong.valid, true);
  assert.equal(core.checkNote(repairedWrong, label), core.CHECK_NOTES.coinsWrong);
  assert.equal(core.checkNote(repairedWrong, ""), core.CHECK_NOTES.valid);
  assert.equal(core.checkNote(core.validateTable(table([["2", "0.25"], ["1", "0.5"], ["0", "0.25"]])), label), core.CHECK_NOTES.valid);
  // The starter's label stops describing X once the values of X change.
  const coinRows = core.STARTERS.coins.rows;
  assert.equal(core.starterValuesKept(core.validateTable(table([["0", "0.35"], ["1", ""], ["2", "0.25"]])), coinRows), true);
  assert.equal(core.starterValuesKept(core.validateTable(table([["", "0.25"], ["1", "0.5"], ["2", "0.25"]])), coinRows), true);
  assert.equal(core.starterValuesKept(core.validateTable(table([["5", "0.25"], ["1", "0.5"], ["2", "0.25"]])), coinRows), false);
  assert.equal(core.starterValuesKept(core.validateTable(table([["0", "0.25"], ["1", "0.5"], ["2", "0.2"], ["3", ""]])), coinRows), false);
  [...Object.values(core.CHECK_NOTES), shortNote].forEach((note) => assert.ok(note.length <= 180, note));
});
