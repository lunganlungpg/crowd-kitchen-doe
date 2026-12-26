import assert from "node:assert/strict";
import { test } from "node:test";
import * as C from "../src/index.js";

const range = (n) => Array.from({ length: n }, (_, i) => i);
const near = (a, b, tol) => assert.ok(Math.abs(a - b) <= tol, `${a} is not ${b}`);

test("sets: right size, no repeats, the same for everybody who asks", () => {
  for (const [v, k] of [
    [5, 2],
    [20, 3],
    [12, 5],
  ]) {
    const S = C.assign(v, k, 90, 4);
    assert.ok(S.every((s) => s.length === k && new Set(s).size === k && s.every((a) => a < v)));
    assert.deepEqual(C.assign(v, k, 90, 4), S);
    assert.deepEqual(C.assign(v, k, 30, 4), S.slice(0, 30)); // a longer plan starts the same way
  }
  assert.throws(() => C.assign(4, 4, 10));
});

test("the plan is even at every length", () => {
  const S = C.assign(20, 3, 300, 2);
  for (const n of [7, 20, 61, 150, 300]) {
    const times = new Array(20).fill(0);
    S.slice(0, n).forEach((s) => s.forEach((a) => times[a]++));
    assert.ok(Math.max(...times) - Math.min(...times) <= 2, `after ${n}`);
  }
  const M = C.meetings(20, S.slice(0, 200)).flatMap((r, i) => r.filter((_, j) => i !== j));
  assert.ok(Math.max(...M) - Math.min(...M) <= 2);
});

test("islands", () => {
  assert.equal(
    C.islands(4, [
      [0, 1],
      [2, 3],
    ]),
    2,
  );
  assert.equal(
    C.islands(4, [
      [0, 1],
      [2, 3],
      [1, 2],
    ]),
    1,
  );
  assert.equal(C.islands(5, []), 5);
});

test("pairs: Bradley-Terry with a known solution", () => {
  // A beat B in 30 of 40 comparisons: the difference is log(3)
  const R = [...range(30).map(() => [0, 1]), ...range(10).map(() => [1, 0])];
  const m = C.plackettLuce(2, R, { prior: 1000 });
  near(m.strength[0] - m.strength[1], Math.log(3), 1e-4);
  near(C.averageError(m), Math.sqrt(1 / 30 + 1 / 10), 1e-3); // the usual formula for a log odds
});

test("the estimate is at the top of the likelihood", () => {
  const u = C.random(3);
  const truth = range(6).map((i) => (i - 2.5) / 2);
  const R = C.assign(6, 3, 80).map((s) => C.rankAtRandom(s, truth, u));
  const m = C.plackettLuce(6, R);
  const f = (x) =>
    R.reduce((s, r) => {
      let q = s;
      for (let i = 0; i < r.length - 1; i++)
        q += x[r[i]] - Math.log(r.slice(i).reduce((t, a) => t + Math.exp(x[a]), 0));
      return q;
    }, 0) -
    x.reduce((s, a) => s + a * a, 0) / 18;
  const top = f(m.strength);
  for (let i = 0; i < 6; i++)
    for (const d of [0.02, -0.02])
      assert.ok(f(m.strength.map((x, j) => (i === j ? x + d : x))) < top + 1e-9);
});

test("strengths are recovered and the errors are right", () => {
  const u = C.random(8);
  const truth = [1.2, 0.6, 0.2, -0.3, -0.6, -1.1];
  const S = C.assign(6, 3, 150);
  const E = range(300).map(() =>
    C.plackettLuce(
      6,
      S.map((s) => C.rankAtRandom(s, truth, u)),
      { prior: 20 },
    ),
  );
  const d = E.map((m) => m.strength[0] - m.strength[5]);
  const mean = d.reduce((a, b) => a + b, 0) / d.length;
  const sd = Math.sqrt(d.reduce((a, b) => a + (b - mean) ** 2, 0) / d.length);
  near(mean, 2.3, 0.08);
  const said = Math.sqrt(
    E.reduce((a, m) => a + m.cov[0][0] + m.cov[5][5] - 2 * m.cov[0][5], 0) / 300,
  );
  near(said / sd, 1, 0.12);
});

test("the promised error comes true", () => {
  const S = C.assign(8, 3, 200);
  const u = C.random(1);
  const zero = new Array(8).fill(0);
  const got = range(40).map(() =>
    C.averageError(
      C.plackettLuce(
        8,
        S.map((s) => C.rankAtRandom(s, zero, u)),
        { prior: 100 },
      ),
    ),
  );
  near(got.reduce((a, b) => a + b, 0) / 40 / C.promisedError(8, S), 1, 0.03);
  assert.equal(
    C.promisedError(4, [
      [0, 1],
      [2, 3],
    ]),
    Infinity,
  );
});

test("chances add up and follow the strengths", () => {
  const u = C.random(2);
  const R = C.assign(5, 3, 60).map((s) => C.rankAtRandom(s, [2, 1, 0, 0, 0], u));
  const p = C.chanceToBeBest(C.plackettLuce(5, R), u);
  near(
    p.reduce((a, b) => a + b, 0),
    1,
    1e-9,
  );
  assert.equal(p.indexOf(Math.max(...p)), 0);
});

test("numbers: habits of persons cancel", () => {
  const S = C.assign(5, 3, 40);
  const effect = [2, 1, 0, -1, -2];
  const data = S.map((set, i) => ({
    set,
    values: set.map((a) => 50 + 7 * Math.sin(i) + effect[a]),
  }));
  C.compareNumbers(5, data).strength.forEach((x, i) => near(x, effect[i], 1e-9));
  assert.throws(() =>
    C.compareNumbers(4, [
      { set: [0, 1], values: [1, 2] },
      { set: [2, 3], values: [1, 2] },
    ]),
  );
});

test("a plan survives the trip through a link", () => {
  const plan = {
    title: "Brot & Brötchen",
    items: ["Rye", "Dinkel – süß", "日本"],
    k: 2,
    seed: 7,
    codes: true,
  };
  const text = C.packPlan(plan);
  assert.match(text, /^[\w-]+$/);
  assert.deepEqual(C.unpackPlan(text), plan);
  assert.throws(() => C.unpackPlan("abc"));
});

test("answer codes: exact round trip, typing errors are found", () => {
  for (const n of [0, 5, 31, 32, 999, 20000])
    for (const o of [
      [0, 1],
      [2, 0, 1],
      [3, 1, 0, 2],
    ])
      assert.deepEqual(C.unpackAnswer(C.packAnswer(n, o)), { person: n, order: o });
  const good = C.packAnswer(137, [2, 0, 1]);
  const all = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let missed = 0;
  let tried = 0;
  for (let i = 2; i < good.length; i++)
    for (const c of all) {
      if (good[i] === "-" || c === good[i]) continue;
      tried++;
      if (C.unpackAnswer(good.slice(0, i) + c + good.slice(i + 1))) missed++;
    }
  assert.ok(missed / tried < 0.01, `${missed} of ${tried}`);
});

test("collecting answers from a chat", () => {
  const S = C.assign(6, 3, 40);
  const [a, b, b2] = [
    C.packAnswer(3, [1, 0, 2]),
    C.packAnswer(9, [0, 1, 2]),
    C.packAnswer(9, [2, 1, 0]),
  ];
  const r = C.collect(
    `Anna: ${a}\nlovely! ${b.toLowerCase()}, sorry, I mean ${b2} and K-ZZ-ABC-A`,
    S,
  );
  assert.equal(r.people, 2);
  assert.equal(r.bad, 1);
  assert.deepEqual(r.rankings[0], [S[3][1], S[3][0], S[3][2]]);
  assert.deepEqual(r.rankings[1], [S[9][2], S[9][1], S[9][0]]);
});

test("blind codes are different", () => {
  const c = C.blindCodes(40, C.random(1));
  assert.equal(new Set(c).size, 40);
  assert.ok(c.every((x) => x >= 100 && x <= 999));
});

test("numbers: a sample without a score is left out", () => {
  const u = C.random(5);
  const sets = C.assign(6, 3, 40, 2);
  const data = sets.map((set) => ({ set, values: set.map((a) => a + 3 * u() + 10 * (u() < 0.5)) }));
  const gaps = structuredClone(data);
  gaps[3].values[1] = null;
  gaps[8].values[0] = "";
  gaps[9].values = [NaN, 4, undefined]; // one score is left: no comparison
  const without = data
    .map((d, i) => ({ d, drop: { 3: [1], 8: [0], 9: [0, 1, 2] }[i] ?? [] }))
    .map(({ d, drop }) => ({
      set: d.set.filter((_, i) => !drop.includes(i)),
      values: d.values.filter((_, i) => !drop.includes(i)),
    }))
    .filter((d) => d.set.length);
  const [a, b] = [C.compareNumbers(6, gaps), C.compareNumbers(6, without)];
  assert.ok(a.strength.every(Number.isFinite) && a.se.every((x) => x > 0));
  assert.deepEqual(a, b);
  assert.throws(() => C.compareNumbers(6, [{ set: [0, 1], values: [1] }]));
});

test("answers survive the dashes of phones", () => {
  const code = C.packAnswer(7, [2, 0, 1]);
  for (const dash of ["\u2013", "\u2014", "\u2011", " \u2013 "]) {
    const sent = code.replaceAll("-", dash);
    assert.deepEqual(C.unpackAnswer(sent), { person: 7, order: [2, 0, 1] });
    assert.equal(C.collect(`mine: ${sent}, thanks!`, C.assign(8, 3, 20)).people, 1);
  }
});
