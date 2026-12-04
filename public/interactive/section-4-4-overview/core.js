function assertInputs(n, p, x) {
  if (!Number.isInteger(n) || n < 0) {
    throw new RangeError('n must be a nonnegative integer');
  }
  if (!Number.isFinite(p) || p < 0 || p > 1) {
    throw new RangeError('p must be between 0 and 1');
  }
  if (!Number.isInteger(x)) {
    throw new RangeError('x must be an integer');
  }
}

export function combination(n, x) {
  if (!Number.isInteger(n) || !Number.isInteger(x) || x < 0 || x > n) {
    return 0;
  }
  const k = Math.min(x, n - x);
  let value = 1;
  for (let i = 1; i <= k; i += 1) {
    value = (value * (n - k + i)) / i;
  }
  return value;
}

export function binomialPmf(n, p, x) {
  assertInputs(n, p, x);
  if (x < 0 || x > n) return 0;
  if (p === 0) return x === 0 ? 1 : 0;
  if (p === 1) return x === n ? 1 : 0;
  return combination(n, x) * p ** x * (1 - p) ** (n - x);
}

export function binomialCdf(n, p, x) {
  assertInputs(n, p, x);
  if (x < 0) return 0;
  if (x >= n) return 1;
  let total = 0;
  for (let k = 0; k <= x; k += 1) total += binomialPmf(n, p, k);
  return Math.min(1, Math.max(0, total));
}

export function binomialProbability(n, p, x, mode) {
  if (mode === 'exact') return binomialPmf(n, p, x);
  if (mode === 'at-most') return binomialCdf(n, p, x);
  if (mode === 'at-least') return 1 - binomialCdf(n, p, x - 1);
  throw new RangeError(`unknown probability mode: ${mode}`);
}

export function binomialMoments(n, p) {
  assertInputs(n, p, 0);
  const variance = n * p * (1 - p);
  return { mean: n * p, variance, sd: Math.sqrt(variance) };
}

export function binomialSeries(n, p) {
  assertInputs(n, p, 0);
  return Array.from({ length: n + 1 }, (_, x) => ({
    x,
    probability: binomialPmf(n, p, x),
  }));
}

export function binomialR(n, p, x, mode) {
  assertInputs(n, p, x);
  if (mode === 'exact') return `dbinom(${x}, size = ${n}, prob = ${p})`;
  if (mode === 'at-most') return `pbinom(${x}, size = ${n}, prob = ${p})`;
  if (mode === 'at-least') {
    // At least 0 excludes nothing, so there is no cutoff to shift back to. Emitting
    // pbinom(-1, ...) would teach the off-by-one this page warns against.
    if (x <= 0) return '1  # every outcome has at least 0 successes';
    return `pbinom(${x - 1}, size = ${n}, prob = ${p}, lower.tail = FALSE)`;
  }
  throw new RangeError(`unknown probability mode: ${mode}`);
}
