import assert from "node:assert/strict";
import test from "node:test";

import {
  HOSTS,
  STRATEGIES,
  assertRound,
  assertStats,
  classicVariabilityMessage,
  commitChoice,
  createMulberry32,
  createRound,
  createSimulation,
  createStats,
  formatRate,
  recordVoid,
  runCountedGames,
  theoreticalRates,
} from "../public/interactive/monty-hall-game/monty-core.js";

function observedRate(stats, strategy) {
  return strategy === STRATEGIES.STAY
    ? stats.stayWins / stats.stayGames
    : stats.switchWins / stats.switchGames;
}

function assertNear(actual, expected, tolerance, label) {
  assert.ok(
    Math.abs(actual - expected) <= tolerance,
    `${label}: expected ${expected} ± ${tolerance}, observed ${actual}.`,
  );
}

test("the seeded generator and simulations are reproducible", () => {
  const firstRandom = createMulberry32(25335);
  const secondRandom = createMulberry32(25335);
  assert.deepEqual(
    Array.from({ length: 20 }, () => firstRandom()),
    Array.from({ length: 20 }, () => secondRandom()),
  );

  const first = createSimulation({ seed: 25335 });
  const second = createSimulation({ seed: 25335 });
  runCountedGames(first, STRATEGIES.SWITCH, 1000);
  runCountedGames(second, STRATEGIES.SWITCH, 1000);
  assert.deepEqual(first.stats, second.stats);
});

test("knowing host, 3 doors, always switch converges to two thirds", () => {
  const simulation = createSimulation({ seed: 25335, host: HOSTS.KNOWING, doorCount: 3 });
  runCountedGames(simulation, STRATEGIES.SWITCH, 100_000);
  assertNear(observedRate(simulation.stats, STRATEGIES.SWITCH), 2 / 3, 0.01, "switch rate");
  assert.equal(simulation.stats.switchGames, 100_000);
  assert.equal(simulation.stats.stayGames, 0);
  assertStats(simulation.stats);
});

test("knowing host, 3 doors, always stay converges to one third", () => {
  const simulation = createSimulation({ seed: 25335, host: HOSTS.KNOWING, doorCount: 3 });
  runCountedGames(simulation, STRATEGIES.STAY, 100_000);
  assertNear(observedRate(simulation.stats, STRATEGIES.STAY), 1 / 3, 0.01, "stay rate");
  assert.equal(simulation.stats.stayGames, 100_000);
  assert.equal(simulation.stats.switchGames, 0);
  assert.equal(formatRate(simulation.stats.switchWins, simulation.stats.switchGames), "— (no games yet)");
  assertStats(simulation.stats);
});

test("clueless host, 3 doors, goat-revealed switch rounds converge to one half", () => {
  const simulation = createSimulation({ seed: 25335, host: HOSTS.CLUELESS, doorCount: 3 });
  const run = runCountedGames(simulation, STRATEGIES.SWITCH, 100_000);
  assertNear(observedRate(simulation.stats, STRATEGIES.SWITCH), 1 / 2, 0.01, "conditional switch rate");
  assertNear(simulation.stats.voidGames / run.attempts, 1 / 3, 0.01, "void-round rate");
  assert.equal(simulation.stats.totalGames, 100_000);
  assert.equal(simulation.stats.voidGames, run.attempts - run.counted);
  assertStats(simulation.stats);
});

test("knowing host, 100 doors, always switch converges to 0.99", () => {
  const simulation = createSimulation({ seed: 25335, host: HOSTS.KNOWING, doorCount: 100 });
  runCountedGames(simulation, STRATEGIES.SWITCH, 100_000);
  assertNear(observedRate(simulation.stats, STRATEGIES.SWITCH), 0.99, 0.005, "100-door switch rate");
  assertStats(simulation.stats);
});

test("host selection invariants hold for every door count and host", () => {
  for (const host of Object.values(HOSTS)) {
    for (const doorCount of [3, 10, 100]) {
      const random = createMulberry32(9000 + doorCount);
      for (let attempt = 0; attempt < 10_000; attempt += 1) {
        const round = createRound({ host, doorCount, random });
        assertRound(round);
        assert.equal(round.openedDoors.length, doorCount - 2);
        assert.ok(!round.openedDoors.includes(round.pickedDoor));
        if (host === HOSTS.KNOWING) assert.ok(!round.openedDoors.includes(round.carDoor));
      }
    }
  }
});

test("strategy counts increment at commitment and never borrow denominators", () => {
  const stats = createStats();
  const random = createMulberry32(12);
  let stayCommitted = 0;
  while (stayCommitted < 10) {
    const round = createRound({ host: HOSTS.KNOWING, doorCount: 3, random });
    commitChoice(stats, round, STRATEGIES.STAY);
    stayCommitted += 1;
    assertStats(stats);
  }

  assert.equal(stats.totalGames, 10);
  assert.equal(stats.stayGames, 10);
  assert.equal(stats.switchGames, 0);
  assert.equal(formatRate(stats.switchWins, stats.switchGames), "— (no games yet)");
});

test("void rounds never enter either strategy denominator", () => {
  const stats = createStats();
  recordVoid(stats);
  assert.deepEqual(stats, {
    totalGames: 0,
    stayGames: 0,
    stayWins: 0,
    switchGames: 0,
    switchWins: 0,
    voidGames: 1,
  });
  assertStats(stats);
});

test("the arithmetic invariant detects the original defect class", () => {
  const stats = createStats();
  stats.totalGames = 10;
  stats.stayGames = 9;
  assert.throws(() => assertStats(stats), /stayGames \(9\).*switchGames \(0\).*totalGames \(10\)/);
});

test("theoretical rates and variability guidance match the lesson", () => {
  assert.deepEqual(theoreticalRates(HOSTS.KNOWING, 3), { stay: 1 / 3, switch: 2 / 3 });
  assert.deepEqual(theoreticalRates(HOSTS.KNOWING, 10), { stay: 0.1, switch: 0.9 });
  assert.deepEqual(theoreticalRates(HOSTS.KNOWING, 100), { stay: 0.01, switch: 0.99 });
  assert.deepEqual(theoreticalRates(HOSTS.CLUELESS, 3), { stay: 0.5, switch: 0.5 });
  assert.match(classicVariabilityMessage(10), /37% to 96%/);
  assert.match(classicVariabilityMessage(30), /50% to 84%/);
  assert.match(classicVariabilityMessage(100), /57% to 76%/);
  assert.match(classicVariabilityMessage(500), /63% to 71%/);
});
