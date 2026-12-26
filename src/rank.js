// From many small rankings to one: the Plackett-Luce model (Bradley-Terry for pairs).

const range = (n) => Array.from({ length: n }, (_, i) => i);

/** Inverse of a symmetric positive definite matrix, by Gauss-Jordan elimination. */
export function inverse(A) {
  const n = A.length;
  const M = A.map((r, i) => [...r, ...range(n).map((j) => +(i === j))]);
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
    if (Math.abs(M[p][c]) < 1e-12) return null;
    [M[c], M[p]] = [M[p], M[c]];
    const d = M[c][c];
    for (let j = c; j < 2 * n; j++) M[c][j] /= d;
    for (let r = 0; r < n; r++)
      if (r !== c && M[r][c]) {
        const f = M[r][c];
        for (let j = c; j < 2 * n; j++) M[r][j] -= f * M[c][j];
      }
  }
  return M.map((r) => r.slice(n));
}

/**
 * Strength of each recipe on the logit scale, average 0, with covariance matrix.
 * rankings: lists of recipe numbers, best first. A weak prior (normal, sd `prior`) keeps recipes
 * finite that always won or always lost.
 */
export function plackettLuce(v, rankings, { prior = 3, steps = 50 } = {}) {
  const x = new Array(v).fill(0);
  const w = 1 / prior ** 2;
  let H;
  for (let it = 0; it < steps; it++) {
    const g = x.map((a) => -w * a);
    H = range(v).map((i) => range(v).map((j) => (i === j ? w : 0)));
    for (const r of rankings) {
      const e = r.map((a) => Math.exp(x[a]));
      for (let s = 0; s < r.length - 1; s++) {
        let total = 0;
        for (let j = s; j < r.length; j++) total += e[j];
        g[r[s]] += 1;
        for (let j = s; j < r.length; j++) {
          const p = e[j] / total;
          g[r[j]] -= p;
          H[r[j]][r[j]] += p;
          for (let l = s; l < r.length; l++) H[r[j]][r[l]] -= (p * e[l]) / total;
        }
      }
    }
    const V = inverse(H);
    const step = V.map((row) => row.reduce((s, a, j) => s + a * g[j], 0));
    const big = Math.max(...step.map(Math.abs));
    step.forEach((d, i) => (x[i] += big > 2 ? (2 * d) / big : d));
    if (big < 1e-9) break;
  }
  const V = inverse(H);
  // average 0: centre estimates and covariance
  const m = x.reduce((s, a) => s + a, 0) / v;
  const rows = V.map((r) => r.reduce((s, a) => s + a, 0) / v);
  const all = rows.reduce((s, a) => s + a, 0) / v;
  const cov = V.map((r, i) => r.map((a, j) => a - rows[i] - rows[j] + all));
  return { strength: x.map((a) => a - m), cov, se: cov.map((r, i) => Math.sqrt(r[i])) };
}

/** Standard error of the difference of two recipes, averaged over all pairs. */
export function averageError({ cov }) {
  const v = cov.length;
  let s = 0;
  for (let i = 0; i < v; i++)
    for (let j = 0; j < i; j++) s += cov[i][i] + cov[j][j] - 2 * cov[i][j];
  return Math.sqrt((2 * s) / (v * (v - 1)));
}

/**
 * Average error that a plan can promise before anybody has answered, for recipes of about equal
 * strength. Each pair in a set of k brings the same information. Infinity if the plan has islands.
 */
export function promisedError(v, sets) {
  const L = range(v).map(() => new Array(v).fill(1 / v));
  for (const set of sets) {
    const k = set.length;
    let c = 0;
    for (let m = 2; m <= k; m++) c += (m - 1) / (m * k * (k - 1));
    for (const a of set)
      for (const b of set)
        if (a !== b) {
          L[a][a] += c;
          L[a][b] -= c;
        }
  }
  const V = inverse(L);
  if (!V || V.some((r) => r.some((x) => Math.abs(x) > 1e6))) return Infinity;
  return Math.sqrt((2 * (V.reduce((s, r, i) => s + r[i], 0) - 1)) / (v - 1));
}

/**
 * Chance of being the best, by drawing strengths from their approximate normal distribution.
 * Honest companion of every leaderboard.
 */
export function chanceToBeBest({ strength, cov }, u, draws = 4000) {
  const v = strength.length;
  const L = range(v).map(() => new Array(v).fill(0));
  for (let i = 0; i < v; i++)
    for (let j = 0; j <= i; j++) {
      let s = cov[i][j];
      for (let k = 0; k < j; k++) s -= L[i][k] * L[j][k];
      L[i][j] = i === j ? Math.sqrt(Math.max(s, 1e-12)) : s / L[j][j];
    }
  const wins = new Array(v).fill(0);
  for (let d = 0; d < draws; d++) {
    const z = range(v).map(() => Math.sqrt(-2 * Math.log(1 - u())) * Math.cos(2 * Math.PI * u()));
    let [top, best] = [-Infinity, 0];
    for (let i = 0; i < v; i++) {
      let s = strength[i];
      for (let j = 0; j <= i; j++) s += L[i][j] * z[j];
      if (s > top) [top, best] = [s, i];
    }
    wins[best]++;
  }
  return wins.map((x) => x / draws);
}

/** One random ranking of a set under the model. */
export function rankAtRandom(set, strength, u) {
  return set
    .map((a) => [strength[a] - Math.log(-Math.log(1 - u() * (1 - 1e-12) - 1e-13)), a])
    .sort((p, q) => q[0] - p[0])
    .map((p) => p[1]);
}

/**
 * Numbers instead of ranks (points, grams, centimetres): recipe effects after removing the level
 * of each person. This is the mixed model with persons treated as fixed.
 * data: [{ set: [recipes], values: [numbers] }]. A sample that somebody did not score is null, "" or
 * NaN and is left out. A person with a single score says nothing about differences.
 */
export function compareNumbers(v, data) {
  const C = range(v).map(() => new Array(v).fill(1 / v));
  const b = new Array(v).fill(0);
  let [ss, n, people] = [0, 0, 0];
  const given = (y) => y !== null && y !== undefined && y !== "" && Number.isFinite(+y);
  for (const one of data) {
    if (one.set.length !== one.values.length) throw new Error("one value for each recipe, please");
    const keep = one.set.map((_, i) => i).filter((i) => given(one.values[i]));
    if (keep.length < 2) continue;
    const [set, values] = [keep.map((i) => one.set[i]), keep.map((i) => +one.values[i])];
    people++;
    const m = values.reduce((s, y) => s + y, 0) / set.length;
    set.forEach((a, i) => {
      b[a] += values[i] - m;
      ss += (values[i] - m) ** 2;
      n++;
      set.forEach((c) => (C[a][c] -= 1 / set.length));
      C[a][a]++;
    });
  }
  const V = inverse(C);
  if (!V) throw new Error("the recipes fall into groups that nobody compared");
  const effect = V.map((r) => r.reduce((s, x, j) => s + x * b[j], 0));
  const rest = ss - effect.reduce((s, x, i) => s + x * b[i], 0);
  const df = n - people - v + 1;
  const s2 = df > 0 ? rest / df : NaN;
  const cov = V.map((r) => r.map((x) => (x - 1 / v) * s2));
  return { strength: effect, cov, se: cov.map((r, i) => Math.sqrt(r[i])), df };
}
