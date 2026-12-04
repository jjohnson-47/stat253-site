function assertInputs(lambda, x) {
  if (!Number.isFinite(lambda) || lambda <= 0) {
    throw new RangeError('lambda must be positive');
  }
  if (!Number.isInteger(x)) {
    throw new RangeError('x must be an integer');
  }
}

function factorial(x) {
  let value = 1;
  for (let k = 2; k <= x; k += 1) value *= k;
  return value;
}

export function scalePoissonRate(rate, interval) {
  if (!Number.isFinite(rate) || rate <= 0 || !Number.isFinite(interval) || interval <= 0) {
    throw new RangeError('rate and interval must be positive');
  }
  return rate * interval;
}

export function poissonPmf(lambda, x) {
  assertInputs(lambda, x);
  if (x < 0) return 0;
  return Math.exp(-lambda) * lambda ** x / factorial(x);
}

export function poissonCdf(lambda, x) {
  assertInputs(lambda, x);
  if (x < 0) return 0;
  let term = Math.exp(-lambda);
  let total = term;
  for (let k = 1; k <= x; k += 1) {
    term *= lambda / k;
    total += term;
  }
  return Math.min(1, Math.max(0, total));
}

export function poissonProbability(lambda, x, mode) {
  if (mode === 'exact') return poissonPmf(lambda, x);
  if (mode === 'at-most') return poissonCdf(lambda, x);
  if (mode === 'at-least') return 1 - poissonCdf(lambda, x - 1);
  throw new RangeError(`unknown probability mode: ${mode}`);
}

export function poissonMoments(lambda) {
  assertInputs(lambda, 0);
  return { mean: lambda, variance: lambda, sd: Math.sqrt(lambda) };
}

export function poissonSeries(lambda, minimumMax = 0) {
  assertInputs(lambda, 0);
  const upper = Math.min(
    45,
    Math.max(minimumMax, 12, Math.ceil(lambda + 4 * Math.sqrt(lambda))),
  );
  let term = Math.exp(-lambda);
  const values = [{ x: 0, probability: term }];
  for (let x = 1; x <= upper; x += 1) {
    term *= lambda / x;
    values.push({ x, probability: term });
  }
  return values;
}

export function poissonR(lambda, x, mode) {
  assertInputs(lambda, x);
  if (mode === 'exact') return `dpois(${x}, lambda = ${lambda})`;
  if (mode === 'at-most') return `ppois(${x}, lambda = ${lambda})`;
  if (mode === 'at-least') {
    // At least 0 excludes nothing, so there is no cutoff to shift back to. Emitting
    // ppois(-1, ...) would teach the off-by-one this page warns against.
    if (x <= 0) return '1  # every interval has at least 0 events';
    return `ppois(${x - 1}, lambda = ${lambda}, lower.tail = FALSE)`;
  }
  throw new RangeError(`unknown probability mode: ${mode}`);
}
