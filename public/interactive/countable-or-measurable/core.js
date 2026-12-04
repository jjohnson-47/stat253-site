// Countable or Measurable: item data, feedback text, and invariants.
//
// A pure ES module with no DOM access. The twelve items appear in one fixed
// order, so nothing here is random: there is no random-number generator and no
// seed to report.
//
// Definitions used, as in McClave and Sincich:
//   discrete   - can assume a countable number of values (a finite list, or an
//                infinite list such as 0, 1, 2, ...)
//   continuous - can assume any value in one or more intervals

export const TYPES = Object.freeze({
  DISCRETE: "discrete",
  CONTINUOUS: "continuous",
});

export const TYPE_LABELS = Object.freeze({
  discrete: "Discrete",
  continuous: "Continuous",
});

export const BUTTON_LABELS = Object.freeze({
  discrete: Object.freeze({ main: "Discrete", sub: "(count it)" }),
  continuous: Object.freeze({ main: "Continuous", sub: "(measure it)" }),
});

export const ITEM_COUNT = 12;
export const PER_TYPE = 6;
export const WRONG_PREFIX = "Not this one.";
export const PLACEHOLDER = "Choose a type to see the reason.";

// The six quantities the spec requires. Each one is a trap for the idea that
// "infinitely many values" (or "has decimals") means continuous.
export const REQUIRED_TRAP_IDS = Object.freeze([
  "help-line-calls",
  "time-to-first-call",
  "shoe-size",
  "exam-score",
  "storm-rainfall",
  "free-throws-until-make",
]);

// `reason` is the sentence that follows the correct type word, so the full
// feedback always begins with the correct type: "Discrete: ...".
export const ITEMS = Object.freeze(
  [
    {
      id: "coin-heads",
      quantity: "Number of heads in 10 flips of a coin",
      type: TYPES.DISCRETE,
      reason: "the only possible values are 0, 1, 2, and so on up to 10, a short list you can write out.",
    },
    {
      id: "newborn-weight",
      quantity: "Weight of a newborn baby",
      type: TYPES.CONTINUOUS,
      reason: "weight is measured on a scale. Any weight in a range such as 7.1 to 7.2 pounds is possible, so the values fill an interval.",
    },
    {
      // Worded without "Number of" and with the unbounded range stated, so the
      // belief "infinitely many values means continuous" is in play at the choice.
      id: "help-line-calls",
      quantity: "Calls a help line receives in one hour, with no upper limit",
      type: TYPES.DISCRETE,
      reason: "the possible values are 0, 1, 2, 3, and so on. There is no largest value, but the values can still be listed one at a time, so they are countable.",
    },
    {
      id: "time-to-first-call",
      quantity: "Time until the first call of the hour reaches the help line",
      type: TYPES.CONTINUOUS,
      reason: "time is measured, not counted. The wait could be 2 minutes, 2.5 minutes, or any time in between, so the values fill an interval.",
    },
    {
      id: "shoe-size",
      quantity: "Shoe size of the next pair a shoe store sells",
      type: TYPES.DISCRETE,
      reason: "sizes come in half steps (7, 7.5, 8, 8.5, and so on), and a shoe size is a value from that list, not a rounded foot length. The possible values can be listed, and having decimals does not make a variable continuous.",
    },
    {
      id: "exam-score",
      quantity: "A student's exam score, graded as a whole number out of 100",
      type: TYPES.DISCRETE,
      reason: "the possible scores are 0, 1, 2, and so on up to 100. That is a finite list of 101 values, and a long list is still a list.",
    },
    {
      id: "storm-rainfall",
      quantity: "Rainfall, in inches, during a storm",
      type: TYPES.CONTINUOUS,
      reason: "rainfall is measured on a scale. The amount of rain can be any value in an interval, even when the gauge reports it to one decimal place.",
    },
    {
      id: "gallon-distance",
      quantity: "Distance a car travels on one gallon of gas",
      type: TYPES.CONTINUOUS,
      reason: "distance is measured. The car could go 31 miles, 31.4 miles, or any distance in between, so the values fill an interval.",
    },
    {
      id: "free-throws-until-make",
      quantity: "Free throws a player takes until the first one goes in, with no upper limit",
      type: TYPES.DISCRETE,
      reason: "the possible values are 1, 2, 3, and so on. There is no upper limit, but the values can be listed one by one, so they are countable.",
    },
    {
      id: "body-temperature",
      quantity: "Body temperature of a patient at a clinic",
      type: TYPES.CONTINUOUS,
      reason: "temperature is measured on a scale. A reading of 98.6 degrees is rounded; the actual temperature can be any value in an interval.",
    },
    {
      id: "typing-errors",
      quantity: "Number of typing errors on a printed page",
      type: TYPES.DISCRETE,
      reason: "errors are counted one at a time, so the possible values are 0, 1, 2, and so on, a list you can go through one at a time.",
    },
    {
      id: "phone-call-length",
      quantity: "Length of a phone call",
      type: TYPES.CONTINUOUS,
      reason: "time is measured. A call could last 4 minutes, 4.25 minutes, or any length in between, so the values fill an interval.",
    },
  ].map((item) => Object.freeze(item)),
);

// "The pattern" reveal. index.html carries these sentences twice (the
// interactive reveal and the noscript fallback); the tests keep both in sync.
export const PATTERN_POINTS = Object.freeze([
  "If you can list the possible values one by one, even if the list goes on forever, the variable is discrete.",
  "If the values fill a whole interval with no gaps, so that any value in that range is possible, the variable is continuous.",
  "\"Infinitely many values\" is not the test. The number of calls in an hour has no largest value and is still discrete.",
  "Decimals are not the test either, and count or measure is only a quick guide. Nobody counts a shoe size, but the sizes a store sells (7, 7.5, 8, and so on) can be listed one by one.",
  "A measurement recorded to one decimal place, such as 1.3 inches of rain, is still continuous, because the variable is the amount of rain, not the number the gauge shows.",
]);

function isType(value) {
  return value === TYPES.DISCRETE || value === TYPES.CONTINUOUS;
}

export function itemById(id, items = ITEMS) {
  const item = items.find((candidate) => candidate.id === id);
  if (!item) throw new Error(`Unknown item id: ${id}.`);
  return item;
}

export function itemNumber(id, items = ITEMS) {
  const index = items.findIndex((candidate) => candidate.id === id);
  if (index < 0) throw new Error(`Unknown item id: ${id}.`);
  return index + 1;
}

// The reason always begins with the correct type. A wrong choice puts
// "Not this one." in front of it. There is no score anywhere.
export function feedbackFor(item, choice) {
  if (!isType(choice)) throw new Error(`Unknown choice: ${choice}.`);
  const reason = `${TYPE_LABELS[item.type]}: ${item.reason}`;
  return choice === item.type ? reason : `${WRONG_PREFIX} ${reason}`;
}

export function createState() {
  return { choices: {} };
}

export function recordChoice(state, id, choice, items = ITEMS) {
  if (!isType(choice)) throw new Error(`Unknown choice: ${choice}.`);
  const item = itemById(id, items);
  state.choices[item.id] = choice;
  return item;
}

export function hasChoice(state, id) {
  return Object.prototype.hasOwnProperty.call(state.choices, id);
}

export function answeredIds(state, items = ITEMS) {
  return items.filter((item) => hasChoice(state, item.id)).map((item) => item.id);
}

export function unansweredNumbers(state, items = ITEMS) {
  return items
    .map((item, index) => (hasChoice(state, item.id) ? null : index + 1))
    .filter((number) => number !== null);
}

export function allAnswered(state, items = ITEMS) {
  return unansweredNumbers(state, items).length === 0;
}

export function lockNote(state, items = ITEMS) {
  const base = "Opens after all twelve items are answered.";
  const left = unansweredNumbers(state, items);
  if (left.length === 0) return "";
  if (left.length === items.length) return base;
  return `${base} Still unanswered: ${left.join(", ")}.`;
}

export const UNLOCK_SENTENCE =
  "All twelve items are answered, so the section called The pattern, below the items, can now be opened.";

// `wasComplete` is whether all twelve were already answered before this choice.
// The unlock sentence is added only on the choice that completes the twelfth
// answer, so later changes do not repeat it.
export function announcementFor(state, id, wasComplete = false, items = ITEMS) {
  const item = itemById(id, items);
  if (!hasChoice(state, id)) throw new Error(`No choice stored for ${id}.`);
  const message = `Item ${itemNumber(id, items)}. ${feedbackFor(item, state.choices[id])}`;
  return !wasComplete && allAnswered(state, items) ? `${message} ${UNLOCK_SENTENCE}` : message;
}

// Data invariant: twelve items, six of each type, the six required traps
// present, unique ids, and complete text on every item.
export function assertItems(items = ITEMS) {
  if (!Array.isArray(items) || items.length !== ITEM_COUNT) {
    throw new Error(`Invariant failed: expected exactly ${ITEM_COUNT} items, found ${items?.length}.`);
  }
  const ids = new Set();
  let discrete = 0;
  let continuous = 0;
  items.forEach((item) => {
    if (!item || typeof item.id !== "string" || !item.id) {
      throw new Error("Invariant failed: every item needs an id.");
    }
    if (ids.has(item.id)) throw new Error(`Invariant failed: duplicate item id ${item.id}.`);
    ids.add(item.id);
    if (!isType(item.type)) throw new Error(`Invariant failed: item ${item.id} has no valid type.`);
    if (typeof item.quantity !== "string" || !item.quantity.trim()) {
      throw new Error(`Invariant failed: item ${item.id} has no quantity text.`);
    }
    if (typeof item.reason !== "string" || !item.reason.trim()) {
      throw new Error(`Invariant failed: item ${item.id} has no reason.`);
    }
    if (item.type === TYPES.DISCRETE) discrete += 1;
    else continuous += 1;
  });
  if (discrete !== PER_TYPE || continuous !== PER_TYPE) {
    throw new Error(
      `Invariant failed: expected ${PER_TYPE} discrete and ${PER_TYPE} continuous items, found ${discrete} and ${continuous}.`,
    );
  }
  REQUIRED_TRAP_IDS.forEach((id) => {
    if (!ids.has(id)) throw new Error(`Invariant failed: required item ${id} is missing.`);
  });
  return true;
}

// View invariant, checked on every repaint against what the page actually shows.
// `cards` is one entry per rendered card, in page order:
//   { id, shown, text, pressed, answered }
// where `pressed` is the type of the button with aria-pressed="true" (or null)
// and `answered` is whether the card is styled as answered.
// `pattern` is { open }: whether The pattern reveal is available on the page.
export function assertView(state, cards, pattern, items = ITEMS) {
  assertItems(items);
  if (!state || typeof state.choices !== "object" || state.choices === null) {
    throw new Error("Invariant failed: state has no choices record.");
  }
  Object.entries(state.choices).forEach(([id, choice]) => {
    if (!items.some((item) => item.id === id)) {
      throw new Error(`Invariant failed: a choice is stored for unknown item ${id}.`);
    }
    if (!isType(choice)) throw new Error(`Invariant failed: item ${id} stores an invalid choice.`);
  });
  if (!Array.isArray(cards) || cards.length !== items.length) {
    throw new Error(`Invariant failed: expected ${items.length} cards on the page, found ${cards?.length}.`);
  }
  let shownCount = 0;
  cards.forEach((card, index) => {
    const item = items[index];
    if (card.id !== item.id) {
      throw new Error(`Invariant failed: card ${index + 1} is ${card.id}, expected ${item.id}.`);
    }
    if (typeof card.shown !== "boolean" || typeof card.answered !== "boolean") {
      throw new Error(`Invariant failed: card ${item.id} does not report its state as true or false.`);
    }
    const stored = hasChoice(state, item.id) ? state.choices[item.id] : null;
    if (card.pressed !== stored) {
      throw new Error(`Invariant failed: card ${item.id} shows ${card.pressed} pressed but stores ${stored}.`);
    }
    if (card.answered !== (stored !== null)) {
      throw new Error(`Invariant failed: card ${item.id} is styled as ${card.answered ? "answered" : "unanswered"} but stores ${stored}.`);
    }
    if (card.shown) {
      shownCount += 1;
      if (stored === null) {
        throw new Error(`Invariant failed: card ${item.id} shows a reason with no stored choice.`);
      }
      const expected = feedbackFor(item, stored);
      if (card.text !== expected) {
        throw new Error(`Invariant failed: card ${item.id} shows a reason that does not belong to it.`);
      }
    } else {
      if (stored !== null) {
        throw new Error(`Invariant failed: card ${item.id} has a stored choice but shows no reason.`);
      }
      if (card.text !== PLACEHOLDER) {
        throw new Error(`Invariant failed: unanswered card ${item.id} shows text other than the placeholder.`);
      }
    }
  });
  if (!pattern || typeof pattern.open !== "boolean") {
    throw new Error("Invariant failed: the page does not report whether The pattern is available.");
  }
  if (pattern.open !== allAnswered(state, items)) {
    throw new Error(
      `Invariant failed: The pattern is ${pattern.open ? "available" : "locked"} with ${unansweredNumbers(state, items).length} items unanswered.`,
    );
  }
  const storedCount = answeredIds(state, items).length;
  if (shownCount !== storedCount || storedCount !== Object.keys(state.choices).length) {
    throw new Error(
      `Invariant failed: ${shownCount} cards show a reason but ${Object.keys(state.choices).length} items have a stored choice.`,
    );
  }
  return true;
}

assertItems(ITEMS);
