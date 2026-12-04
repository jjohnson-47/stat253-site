import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import {
  BUTTON_LABELS,
  ITEMS,
  ITEM_COUNT,
  PATTERN_POINTS,
  PLACEHOLDER,
  REQUIRED_TRAP_IDS,
  TYPES,
  UNLOCK_SENTENCE,
  WRONG_PREFIX,
  allAnswered,
  announcementFor,
  answeredIds,
  assertItems,
  assertView,
  createState,
  feedbackFor,
  itemById,
  lockNote,
  recordChoice,
  unansweredNumbers,
} from "../public/interactive/countable-or-measurable/core.js";

const assetDir = new URL("../public/interactive/countable-or-measurable/", import.meta.url);
const html = readFileSync(new URL("index.html", assetDir), "utf8");
const core = readFileSync(new URL("core.js", assetDir), "utf8");

const { DISCRETE: D, CONTINUOUS: C } = TYPES;
const other = (type) => (type === D ? C : D);
const clone = (items) => items.map((item) => ({ ...item }));

// What the page shows for a given state, built the same way the page builds it.
function viewFor(state, items = ITEMS) {
  return items.map((item) => {
    const shown = Object.prototype.hasOwnProperty.call(state.choices, item.id);
    return {
      id: item.id,
      shown,
      text: shown ? feedbackFor(item, state.choices[item.id]) : PLACEHOLDER,
      pressed: shown ? state.choices[item.id] : null,
      answered: shown,
    };
  });
}

const patternFor = (state) => ({ open: allAnswered(state) });

function answerAll(state, pick = (item) => item.type) {
  ITEMS.forEach((item) => recordChoice(state, item.id, pick(item)));
  return state;
}

test("twelve items in a fixed order, six of each type, traps interleaved", () => {
  assert.equal(ITEMS.length, ITEM_COUNT);
  assert.equal(ITEM_COUNT, 12);
  assert.deepEqual(
    ITEMS.map((item) => item.id),
    [
      "coin-heads",
      "newborn-weight",
      "help-line-calls",
      "time-to-first-call",
      "shoe-size",
      "exam-score",
      "storm-rainfall",
      "gallon-distance",
      "free-throws-until-make",
      "body-temperature",
      "typing-errors",
      "phone-call-length",
    ],
  );
  assert.equal(ITEMS.filter((item) => item.type === D).length, 6);
  assert.equal(ITEMS.filter((item) => item.type === C).length, 6);
  assert.equal(assertItems(), true);
  assert.ok(Object.isFrozen(ITEMS) && ITEMS.every((item) => Object.isFrozen(item)));
});

test("the six required traps carry the textbook classification", () => {
  const expected = {
    "help-line-calls": D,
    "time-to-first-call": C,
    "shoe-size": D,
    "exam-score": D,
    "storm-rainfall": C,
    "free-throws-until-make": D,
  };
  assert.deepEqual([...REQUIRED_TRAP_IDS].sort(), Object.keys(expected).sort());
  for (const [id, type] of Object.entries(expected)) assert.equal(itemById(id).type, type, id);
  const positions = REQUIRED_TRAP_IDS.map((id) => ITEMS.findIndex((item) => item.id === id));
  assert.ok(Math.min(...positions) > 0, "a plain item opens the list");
  assert.ok(Math.max(...positions) < ITEMS.length - 1, "a plain item closes the list");
});

test("the unbounded traps put 'no upper limit' in front of the student, not a 'Number of' cue", () => {
  for (const id of ["help-line-calls", "free-throws-until-make"]) {
    const { quantity } = itemById(id);
    assert.doesNotMatch(quantity, /\bnumber\b/i, id);
    assert.match(quantity, /with no upper limit$/, id);
  }
  // The surface rule "a quantity that says number is discrete" no longer sorts both traps.
  const surface = ITEMS.filter((item) => /\bnumber\b/i.test(item.quantity) === (item.type === D));
  assert.ok(surface.length <= 9, `a wording cue still sorts ${surface.length} of 12`);
});

test("reasons say why, in terms of listing values or filling an interval", () => {
  for (const item of ITEMS) {
    if (item.type === D) assert.match(item.reason, /list|countable/, item.id);
    else assert.match(item.reason, /interval/, item.id);
  }
  assert.match(itemById("help-line-calls").reason, /no largest value/);
  assert.match(itemById("free-throws-until-make").reason, /no upper limit/);
  assert.match(itemById("shoe-size").reason, /7\.5/);
  assert.match(itemById("shoe-size").reason, /not a rounded foot length/);
  assert.match(itemById("shoe-size").reason, /decimals does not make a variable continuous/);
  assert.match(itemById("exam-score").reason, /101 values/);
  assert.match(itemById("storm-rainfall").reason, /amount of rain can be any value in an interval/);
  assert.match(itemById("storm-rainfall").reason, /one decimal place/);
  assert.doesNotMatch(itemById("newborn-weight").reason, /always another/, "betweenness is not the test");
  assert.doesNotMatch(itemById("typing-errors").reason, /write out/, "an open-ended list cannot be written out");
});

test("feedback starts with the correct type, and a wrong choice starts with Not this one.", () => {
  const calls = itemById("help-line-calls");
  assert.equal(
    feedbackFor(calls, D),
    "Discrete: the possible values are 0, 1, 2, 3, and so on. There is no largest value, but the values can still be listed one at a time, so they are countable.",
  );
  assert.equal(feedbackFor(calls, C), `Not this one. ${feedbackFor(calls, D)}`);
  for (const item of ITEMS) {
    const label = item.type === D ? "Discrete: " : "Continuous: ";
    assert.ok(feedbackFor(item, item.type).startsWith(label), item.id);
    assert.ok(feedbackFor(item, other(item.type)).startsWith(`${WRONG_PREFIX} ${label}`), item.id);
  }
  assert.throws(() => feedbackFor(calls, "both"), Error);
  assert.deepEqual(BUTTON_LABELS.discrete, { main: "Discrete", sub: "(count it)" });
  assert.deepEqual(BUTTON_LABELS.continuous, { main: "Continuous", sub: "(measure it)" });
});

test("choices can change, the reason stays, and nothing is ever scored", () => {
  const state = createState();
  assert.deepEqual(unansweredNumbers(state), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
  assert.equal(lockNote(state), "Opens after all twelve items are answered.");

  recordChoice(state, "shoe-size", C);
  assert.equal(announcementFor(state, "shoe-size"), `Item 5. ${feedbackFor(itemById("shoe-size"), C)}`);
  assert.ok(announcementFor(state, "shoe-size").startsWith("Item 5. Not this one. Discrete:"));
  recordChoice(state, "shoe-size", D);
  assert.equal(announcementFor(state, "shoe-size"), `Item 5. ${feedbackFor(itemById("shoe-size"), D)}`);
  assert.deepEqual(answeredIds(state), ["shoe-size"]);
  assert.equal(lockNote(state), "Opens after all twelve items are answered. Still unanswered: 1, 2, 3, 4, 6, 7, 8, 9, 10, 11, 12.");
  assert.equal(allAnswered(state), false);

  assert.throws(() => recordChoice(state, "shoe-size", "maybe"), Error);
  assert.throws(() => recordChoice(state, "no-such-item", D), Error);

  answerAll(state, other);
  assert.equal(allAnswered(state), true);
  assert.equal(lockNote(state), "");
  const last = announcementFor(state, "phone-call-length", false);
  assert.match(last, /^Item 12\. Not this one\. Continuous:/);
  assert.ok(last.endsWith(` ${UNLOCK_SENTENCE}`));

  // Every message a student can see or hear is a reason, never a tally.
  const messages = [
    lockNote(createState()),
    UNLOCK_SENTENCE,
    ...ITEMS.map((item) => announcementFor(state, item.id)),
    ...ITEMS.flatMap((item) => [feedbackFor(item, D), feedbackFor(item, C)]),
  ];
  for (const message of messages) {
    assert.doesNotMatch(message, /%|\bcorrect\b|\bscore(?:d)? \d|\d+ (?:of|out of) 12\b|right answers?/i, message);
  }
  assert.doesNotMatch(core, /choiceMatches/, "core.js carries a right-or-wrong helper for styling");
});

test("the pattern gate opens on the twelfth answer, not the eleventh, and the unlock sentence is said once", () => {
  const state = createState();
  ITEMS.slice(0, 11).forEach((item) => recordChoice(state, item.id, item.type));
  assert.equal(allAnswered(state), false);
  assert.deepEqual(unansweredNumbers(state), [12]);
  assert.equal(lockNote(state), "Opens after all twelve items are answered. Still unanswered: 12.");
  assert.doesNotMatch(announcementFor(state, "typing-errors", false), /All twelve/);
  assert.throws(() => assertView(state, viewFor(state), { open: true }), /available with 1 items unanswered/);

  const wasComplete = allAnswered(state);
  recordChoice(state, "phone-call-length", C);
  assert.equal(allAnswered(state), true);
  assert.equal(announcementFor(state, "phone-call-length", wasComplete), `Item 12. ${feedbackFor(ITEMS[11], C)} ${UNLOCK_SENTENCE}`);
  assert.equal(assertView(state, viewFor(state), patternFor(state)), true);
  assert.throws(() => assertView(state, viewFor(state), { open: false }), /locked with 0 items unanswered/);

  // A change after completion does not repeat the unlock sentence.
  recordChoice(state, "coin-heads", C);
  const again = announcementFor(state, "coin-heads", true);
  assert.equal(again, `Item 1. ${feedbackFor(ITEMS[0], C)}`);
  assert.doesNotMatch(again, /All twelve/);
});

test("assertItems throws Error on corrupted data", () => {
  assert.throws(() => assertItems(ITEMS.slice(0, 11)), /exactly 12 items/);
  const swapped = clone(ITEMS);
  swapped[0].type = C;
  assert.throws(() => assertItems(swapped), /6 discrete and 6 continuous/);
  const missingTrap = clone(ITEMS);
  missingTrap[4].id = "shoe-width";
  assert.throws(() => assertItems(missingTrap), /required item shoe-size is missing/);
  const duplicate = clone(ITEMS);
  duplicate[1].id = duplicate[0].id;
  assert.throws(() => assertItems(duplicate), /duplicate item id/);
  const blank = clone(ITEMS);
  blank[2].reason = " ";
  assert.throws(() => assertItems(blank), /has no reason/);
  const badType = clone(ITEMS);
  badType[3].type = "ordinal";
  assert.throws(() => assertItems(badType), Error);
});

test("assertView passes a faithful page and throws Error on every mismatch", () => {
  const empty = createState();
  assert.equal(assertView(empty, viewFor(empty), patternFor(empty)), true);

  const state = createState();
  recordChoice(state, "help-line-calls", C);
  recordChoice(state, "storm-rainfall", C);
  assert.equal(assertView(state, viewFor(state), patternFor(state)), true);
  const full = answerAll(createState());
  assert.equal(assertView(full, viewFor(full), patternFor(full)), true);
  const pattern = patternFor(state);

  // A card shows a reason with no stored choice.
  const extraShown = viewFor(state);
  extraShown[0] = { ...extraShown[0], shown: true, text: feedbackFor(ITEMS[0], D) };
  assert.throws(() => assertView(state, extraShown, pattern), /shows a reason with no stored choice/);

  // A stored choice whose card still shows the placeholder.
  const hidden = viewFor(state);
  hidden[2] = { ...hidden[2], shown: false, text: PLACEHOLDER };
  assert.throws(() => assertView(state, hidden, pattern), /stored choice but shows no reason/);

  // A visible reason that belongs to a different item.
  const borrowed = viewFor(state);
  borrowed[2] = { ...borrowed[2], text: feedbackFor(itemById("free-throws-until-make"), C) };
  assert.throws(() => assertView(state, borrowed, pattern), /does not belong to it/);

  // The right reason with the wrong framing (dropped "Not this one.").
  const unframed = viewFor(state);
  unframed[2] = { ...unframed[2], text: feedbackFor(itemById("help-line-calls"), D) };
  assert.throws(() => assertView(state, unframed, pattern), /does not belong to it/);

  // A stale reason left on an unanswered card.
  const stale = viewFor(state);
  stale[0] = { ...stale[0], text: feedbackFor(ITEMS[5], C) };
  assert.throws(() => assertView(state, stale, pattern), /text other than the placeholder/);

  // State reported as strings rather than true or false.
  const stringy = viewFor(state);
  stringy[0] = { ...stringy[0], shown: "false" };
  assert.throws(() => assertView(state, stringy, pattern), /true or false/);

  // The pressed button disagrees with the stored choice.
  const pressedWrong = viewFor(state);
  pressedWrong[2] = { ...pressedWrong[2], pressed: D };
  assert.throws(() => assertView(state, pressedWrong, pattern), /pressed but stores/);
  const pressedGhost = viewFor(state);
  pressedGhost[0] = { ...pressedGhost[0], pressed: D };
  assert.throws(() => assertView(state, pressedGhost, pattern), /pressed but stores null/);

  // A card styled as answered with nothing stored.
  const styled = viewFor(state);
  styled[0] = { ...styled[0], answered: true };
  assert.throws(() => assertView(state, styled, pattern), /styled as answered/);

  // The pattern gate is missing or open early.
  assert.throws(() => assertView(state, viewFor(state)), /whether The pattern is available/);
  assert.throws(() => assertView(state, viewFor(state), { open: true }), /available with 10 items unanswered/);

  // Cards out of order, or missing.
  const reordered = viewFor(state);
  [reordered[0], reordered[1]] = [reordered[1], reordered[0]];
  assert.throws(() => assertView(state, reordered, pattern), /card 1 is/);
  assert.throws(() => assertView(state, viewFor(state).slice(1), pattern), /expected 12 cards/);

  // Stored choices that the data cannot account for.
  const ghost = createState();
  ghost.choices["no-such-item"] = D;
  assert.throws(() => assertView(ghost, viewFor(createState()), pattern), /unknown item/);
  const invalid = createState();
  invalid.choices["coin-heads"] = "both";
  assert.throws(() => assertView(invalid, viewFor(createState()), pattern), /invalid choice/);
  assert.throws(() => assertView({}, viewFor(createState()), pattern), /no choices record/);
});

test("no randomness exists, so there is no generator and no seed", () => {
  for (const [name, source] of [["index.html", html], ["core.js", core]]) {
    assert.doesNotMatch(source, /Math\.random/, `${name} uses Math.random.`);
    assert.doesNotMatch(source, /mulberry|seed-input|type="number"/i, `${name} carries an unneeded RNG or seed control.`);
  }
  assert.match(core, /nothing here is random: there is no random-number generator and no\s+(?:\/\/\s*)?seed/);
  assert.match(html, /No randomness: the twelve items appear in one fixed order, so there is no seed\./);
});

test("noscript is a real predict-reveal carrying the same twelve reasons as core.js", () => {
  const noscript = html.match(/<noscript>([\s\S]*?)<\/noscript>/);
  assert.ok(noscript, "no <noscript> block");
  const entries = [
    ...noscript[1].matchAll(
      /<details class="ns-item"><summary><span class="num">(\d+)\.<\/span> ([^<]+)<\/summary><p>([^<]+)<\/p><\/details>/g,
    ),
  ];
  assert.equal(entries.length, 12);
  entries.forEach(([, number, quantity, body], index) => {
    const item = ITEMS[index];
    assert.equal(Number(number), index + 1);
    assert.equal(quantity, item.quantity);
    assert.equal(body, feedbackFor(item, item.type));
  });
  assert.match(noscript[1], /\.interactive-content \{ display: none !important; \}/);
});

test("the pattern text matches core.js in both copies and stays locked until all twelve are answered", () => {
  for (const point of PATTERN_POINTS) {
    const copies = html.split(`<li>${point}</li>`).length - 1;
    assert.equal(copies, 2, `pattern point not present exactly twice: ${point}`);
  }
  assert.match(
    html,
    /<button type="button" class="pattern-locked" id="pattern-locked" disabled aria-describedby="pattern-note">The pattern<\/button>/,
  );
  assert.match(html, /<p class="pattern-note" id="pattern-note">Opens after all twelve items are answered\.<\/p>/);
  assert.match(html, /<details class="pattern" id="pattern" hidden>\s*<summary id="pattern-summary">The pattern<\/summary>/);
  const joined = PATTERN_POINTS.join(" ");
  assert.match(joined, /"Infinitely many values" is not the test/);
  assert.match(joined, /fill a whole interval with no gaps/);
  assert.match(joined, /count or measure is only a quick guide/);
  assert.match(joined, /recorded to one decimal place, such as 1\.3 inches of rain, is still continuous, because the variable is the amount of rain, not the number the gauge shows\./);
});

test("the page holds its height: space for reasons and The pattern is reserved from load", () => {
  // Lead states the definition the reasons use, not count-or-measure.
  assert.match(html, /<p class="lead">For each quantity, decide whether its possible values can be listed one by one or fill an interval/);
  // No per-width min-height guesses; the script measures instead.
  assert.doesNotMatch(html, /@media \(max-width: (?:860|420)px\)/);
  assert.match(html, /new ResizeObserver\(reserveSpace\)\.observe\(elements\.items\)/);
  assert.match(html, /reason\.style\.minHeight = /);
  assert.match(html, /elements\.patternArea\.style\.minHeight = /);
  // The measuring text is the longest a card can show and is cleared right after.
  assert.match(html, /fillReason\(measurer, item, item\.type === TYPES\.DISCRETE \? TYPES\.CONTINUOUS : TYPES\.DISCRETE\)/);
  assert.match(html, /measurer\.textContent = "";/);
  // The unlock sentence is passed the completion state from before the choice.
  assert.match(html, /const wasComplete = allAnswered\(state\);[\s\S]*?announcementFor\(state, id, wasComplete\)/);
});

test("static source follows the accessibility and self-containment contract", () => {
  for (const [name, source] of [["index.html", html], ["core.js", core]]) {
    assert.doesNotMatch(
      source,
      /(?:src|href)=["']https?:|url\(\s*["']?https?:|fetch\(|XMLHttpRequest|import\(\s*["']https?:|from\s+["']https?:/i,
      `${name} makes a network request.`,
    );
    assert.doesNotMatch(source, /https?:\/\//, `${name} contains a URL.`);
    assert.doesNotMatch(
      source.replace(/https?:\/\/[^\s"'`]+/g, ""),
      /\b(?:Fall|Spring|Summer|Winter)\b|\b20\d{2}\b|\bpoint value\b/i,
      `${name} contains a term, date, year, or point value.`,
    );
    assert.doesNotMatch(source, /fonts\.googleapis\.com|fonts\.gstatic\.com|cdn\.jsdelivr\.net|unpkg|polyfill/i);
    assert.doesNotMatch(source, /[^\x00-\x7f]/, `${name} contains a non-ASCII character (em dash, emoji, or curly quote).`);
    assert.doesNotMatch(source, /tabindex/i, `${name} uses tabindex.`);
    assert.doesNotMatch(source, /role=["']button["']|"role",\s*"button"/, `${name} fakes a button.`);
    assert.doesNotMatch(source, /great job/i);
  }

  assert.doesNotMatch(html, /\son[a-z]+\s*=/i, "inline on* handler attribute");
  assert.doesNotMatch(html, /innerHTML/, "page script writes markup strings");
  assert.equal((html.match(/aria-live=/g) ?? []).length, 1, "exactly one live region");
  assert.match(html, /<p class="screen-reader-only" id="announcer" aria-live="polite"><\/p>/);
  assert.match(html, /<noscript>/);
  assert.match(html, /@media \(prefers-reduced-motion: reduce\)/);
  assert.match(html, /font-variant-numeric:\s*tabular-nums/);
  assert.match(html, /:focus-visible/);
  // A pressed choice keeps the dark edge of the focus ring.
  assert.match(html, /\.choice\[aria-pressed="true"\]:focus-visible \{ box-shadow: inset 0 0 0 2px #ffffff, 0 0 0 1px #202124; \}/);
  // Right and wrong answers share one card style; the words carry the difference.
  assert.doesNotMatch(html, /data-state="(?:match|miss)"|"match"|"miss"|choiceMatches/);
  assert.match(html, /\.item\[data-state="answered"\] \{ border-left-color: #1f3864; \}/);
  assert.match(html, /font-family: Arial, Helvetica, sans-serif/);
  assert.match(html, /createElement\("button"\)/, "choices are not native buttons");
  assert.match(html, /setAttribute\("aria-pressed"/);
  assert.match(html, /addEventListener\("click"/);
  assert.match(html, /assertView\(state, readCards\(\), readPattern\(\)\)/, "the invariant is not checked against the rendered page");
  assert.equal((html.match(/<style>/g) ?? []).length, 2, "one page style block plus the noscript override");
  assert.equal((html.match(/<script\b/g) ?? []).length, 1);
  assert.match(html, /<script type="module">\s*import \{[\s\S]*?\} from "\.\/core\.js";/);
  assert.doesNotMatch(html, /<script[^>]+src=/);
  assert.doesNotMatch(core, /\bdocument\b|\bwindow\b/, "core.js touches the DOM");

  const svgs = html.match(/<svg\b[^>]*>/g) ?? [];
  for (const svg of svgs) {
    assert.match(svg, /role="img"/);
    assert.match(svg, /aria-labelledby="[^"]+"/);
  }

  const headings = [
    ...[...html.matchAll(/<(h[1-6]|title)[^>]*>([\s\S]*?)<\/\1>/g)].map((match) => match[2].replace(/<[^>]+>/g, "")),
    ...ITEMS.map((item, index) => `${index + 1}. ${item.quantity}`),
  ];
  for (const heading of headings) assert.match(heading.trim(), /^[A-Za-z0-9]/, `heading does not start with a word: ${heading}`);
  assert.doesNotMatch(headings.join(" "), /[^\x00-\x7f]/);

  const studentText = [...ITEMS.flatMap((item) => [item.quantity, item.reason]), ...PATTERN_POINTS, UNLOCK_SENTENCE].join(" ");
  assert.doesNotMatch(studentText, /!/);
  assert.doesNotMatch(studentText, /\b(?:Fall|Spring|Summer|Winter)\b|\b20\d{2}\b/i);

  const comment = html.match(/<body>\s*<!--([\s\S]*?)-->/);
  assert.ok(comment, "misconception comment missing at the top of <body>");
  assert.match(comment[1], /"infinitely many values means continuous\."/);
  assert.match(comment[1], /Countably infinite is the trap/);
  assert.match(comment[1], /How the interaction targets it:/);
});
