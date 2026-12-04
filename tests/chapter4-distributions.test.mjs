import assert from 'node:assert/strict';
import test from 'node:test';

import {
  binomialCdf,
  binomialMoments,
  binomialPmf,
  binomialProbability,
  binomialR,
  binomialSeries,
  combination,
} from '../public/interactive/section-4-4-overview/core.js';
import {
  poissonCdf,
  poissonMoments,
  poissonPmf,
  poissonProbability,
  poissonR,
  poissonSeries,
  scalePoissonRate,
} from '../public/interactive/section-4-5-overview/core.js';

const closeTo = (actual, expected, tolerance = 1e-12) => {
  assert.ok(
    Math.abs(actual - expected) <= tolerance,
    `${actual} is not within ${tolerance} of ${expected}`,
  );
};

test('binomial exact and cumulative probabilities match known values', () => {
  assert.equal(combination(10, 3), 120);
  closeTo(binomialPmf(10, 0.3, 3), 0.266827932);
  closeTo(binomialCdf(10, 0.3, 3), 0.6496107184);
  closeTo(binomialProbability(10, 0.3, 4, 'at-least'), 0.3503892816);
});

test('binomial boundaries and moments stay exact', () => {
  assert.equal(binomialPmf(8, 0, 0), 1);
  assert.equal(binomialPmf(8, 0, 1), 0);
  assert.equal(binomialPmf(8, 1, 8), 1);
  assert.equal(binomialProbability(8, 0.4, 0, 'at-least'), 1);
  const moments = binomialMoments(10, 0.3);
  assert.equal(moments.mean, 3);
  closeTo(moments.variance, 2.1);
  closeTo(moments.sd, Math.sqrt(2.1));
  closeTo(
    binomialSeries(20, 0.6).reduce((sum, row) => sum + row.probability, 0),
    1,
  );
});

test('binomial R expressions preserve discrete cutoffs', () => {
  assert.equal(binomialR(10, 0.3, 3, 'exact'), 'dbinom(3, size = 10, prob = 0.3)');
  assert.equal(binomialR(10, 0.3, 3, 'at-most'), 'pbinom(3, size = 10, prob = 0.3)');
  assert.equal(
    binomialR(10, 0.3, 4, 'at-least'),
    'pbinom(3, size = 10, prob = 0.3, lower.tail = FALSE)',
  );
  // At least 0 has no cutoff to shift back to, so the command must not say -1.
  assert.equal(binomialR(10, 0.3, 0, 'at-least'), '1  # every outcome has at least 0 successes');
});

test('Poisson exact and cumulative probabilities match known values', () => {
  closeTo(poissonPmf(3, 3), 0.22404180765538775);
  closeTo(poissonCdf(3, 1), 0.19914827347145578);
  closeTo(poissonProbability(3, 2, 'at-least'), 0.8008517265285442);
});

test('Poisson scaling, moments, and series are coherent', () => {
  assert.equal(scalePoissonRate(3, 0.5), 1.5);
  assert.equal(scalePoissonRate(3, 2), 6);
  assert.deepEqual(poissonMoments(3), {
    mean: 3,
    variance: 3,
    sd: Math.sqrt(3),
  });
  closeTo(
    poissonSeries(3, 30).reduce((sum, row) => sum + row.probability, 0),
    1,
  );
});

test('Poisson R expressions preserve discrete cutoffs', () => {
  assert.equal(poissonR(3, 2, 'exact'), 'dpois(2, lambda = 3)');
  assert.equal(poissonR(3, 2, 'at-most'), 'ppois(2, lambda = 3)');
  assert.equal(
    poissonR(3, 2, 'at-least'),
    'ppois(1, lambda = 3, lower.tail = FALSE)',
  );
  // At least 0 has no cutoff to shift back to, so the command must not say -1.
  assert.equal(poissonR(3, 0, 'at-least'), '1  # every interval has at least 0 events');
});
