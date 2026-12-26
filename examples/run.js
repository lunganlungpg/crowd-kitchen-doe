// Rebuild results/ and assets/: node examples/run.js [--quick]
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import * as C from "../src/index.js";
import { BLUE, GREEN, GREY, ORANGE, QUICK, ROOT, panel, save, table, text } from "./figs.js";

const range = (n) => Array.from({ length: n }, (_, i) => i);
const mean = (x) => x.reduce((a, b) => a + b, 0) / x.length;
const REP = QUICK ? 10 : 400;
const normal = (u) => Math.sqrt(-2 * Math.log(1 - u())) * Math.cos(2 * Math.PI * u());

/** Kendall's rank correlation. */
function tau(a, b) {
  let s = 0;
  for (let i = 0; i < a.length; i++)
    for (let j = 0; j < i; j++) s += Math.sign((a[i] - a[j]) * (b[i] - b[j]));
  return (2 * s) / (a.length * (a.length - 1));
}

// 1. Even plan or random sets? With people who drop out.
const precision = [];
for (const n of [20, 30, 45, 60, 100, 200, 400])
  for (const leave of [0, 0.4]) {
    const u = C.random(n + 1);
    const out = { even: [], random: [], linkEven: 0, linkRandom: 0 };
    for (let r = 0; r < REP; r++) {
      const A = C.survivors(C.assign(20, 3, n, r + 1), leave, u);
      const B = C.survivors(C.assignAtRandom(20, 3, n, r + 1), leave, u);
      const [a, b] = [C.promisedError(20, A), C.promisedError(20, B)];
      out.linkEven += Number.isFinite(a);
      out.linkRandom += Number.isFinite(b);
      if (Number.isFinite(a)) out.even.push(a);
      if (Number.isFinite(b)) out.random.push(b);
    }
    precision.push({
      people: n,
      leave,
      error_even: out.even.length ? mean(out.even) : NaN,
      error_random: out.random.length ? mean(out.random) : NaN,
      connected_even: out.linkEven / REP,
      connected_random: out.linkRandom / REP,
    });
  }
table("precision", precision, 3);

// 2. How many answers until all recipes can be compared (in 99 of 100 cases)?
table(
  "connected",
  [8, 12, 20, 30, 50].map((v) => {
    const need = (make) => {
      const u = C.random(v);
      const first = range(Math.max(100, REP)).map((r) => {
        const S = C.survivors(make(v, 3, 600, r + 1), 0.4, u);
        let n = 1;
        while (n < S.length && C.islands(v, S.slice(0, n)) > 1) n++;
        return n;
      });
      return first.sort((a, b) => a - b)[Math.ceil(0.99 * first.length) - 1];
    };
    return { recipes: v, answers_even: need(C.assign), answers_random: need(C.assignAtRandom) };
  }),
);

// 3. How good is the leaderboard?
const board = [];
for (const n of [30, 60, 120, 240, 480]) {
  const u = C.random(n);
  const out = range(QUICK ? 5 : 200).map((r) => {
    const truth = range(20).map(() => 0.8 * normal(u));
    const m = C.plackettLuce(
      20,
      C.assign(20, 3, n, r + 1).map((s) => C.rankAtRandom(s, truth, u)),
      { prior: 1.5 },
    );
    const order = range(20).sort((a, b) => m.strength[b] - m.strength[a]);
    const best = truth.indexOf(Math.max(...truth));
    const p = C.chanceToBeBest(m, u, 1000);
    return {
      tau: tau(truth, m.strength),
      first: +(order[0] === best),
      three: +order.slice(0, 3).includes(best),
      said: p[order[0]],
    };
  });
  board.push({
    answers: n,
    rank_correlation: mean(out.map((o) => o.tau)),
    winner_is_best: mean(out.map((o) => o.first)),
    chance_stated: mean(out.map((o) => o.said)),
    best_in_top_three: mean(out.map((o) => o.three)),
  });
}
table("leaderboard", board, 3);

// 4. Ranks or points? People differ in how generous they are, and unhappy people may leave.
{
  const rows = [];
  for (const [name, unhappy] of [
    ["everybody answers", 0],
    ["unhappy people leave", 1],
  ]) {
    const u = C.random(77);
    const out = range(QUICK ? 5 : 300).map((r) => {
      const truth = range(20).map(() => normal(u));
      const raw = range(20).map(() => []);
      const data = [];
      for (const set of C.assign(20, 3, 150, r + 1)) {
        const mild = 1.3 * normal(u);
        const y = set.map((a) =>
          Math.min(9, Math.max(1, Math.round(5.5 + mild + 0.9 * truth[a] + 1.2 * normal(u)))),
        );
        if (unhappy && u() < 1 / (1 + Math.exp(1.5 * (mean(y) - 4.5)))) continue;
        data.push({ set, values: y });
        set.forEach((a, i) => raw[a].push(y[i]));
      }
      const ranks = data.map(({ set, values }) =>
        set
          .map((a, i) => [values[i] + 1e-3 * u(), a])
          .sort((p, q) => q[0] - p[0])
          .map((p) => p[1]),
      );
      return {
        plain: tau(
          truth,
          raw.map((x) => (x.length ? mean(x) : 5)),
        ),
        adjusted: tau(truth, C.compareNumbers(20, data).strength),
        ranks: tau(truth, C.plackettLuce(20, ranks, { prior: 1.5 }).strength),
        left: 1 - data.length / 150,
      };
    });
    rows.push({
      case: name,
      left: mean(out.map((o) => o.left)),
      average_points: mean(out.map((o) => o.plain)),
      points_person_removed: mean(out.map((o) => o.adjusted)),
      ranks: mean(out.map((o) => o.ranks)),
    });
  }
  table("ranks_or_points", rows, 3);
}

// 5. How many recipes for each person? The same 600 tastings.
table(
  "set_size",
  [2, 3, 4, 5, 6].map((k) => ({
    recipes_each: k,
    people: 600 / k,
    error: mean(range(20).map((r) => C.promisedError(20, C.assign(20, k, 600 / k, r + 1)))),
  })),
  3,
);

// 6. One link for all: everybody draws a number at random
{
  const u = C.random(5);
  const S = C.assign(20, 3, 1000, 1);
  table(
    "one_link",
    [60, 120, 240].map((n) => {
      const all = range(REP).map(() =>
        C.promisedError(
          20,
          range(n).map(() => S[Math.floor(u() * n)]),
        ),
      );
      const good = all.filter(Number.isFinite);
      return {
        answers: n,
        own_numbers: C.promisedError(20, S.slice(0, n)),
        numbers_at_random: mean(good),
        connected: good.length / REP,
      };
    }),
    3,
  );
}

if (!QUICK) {
  // data for the comparison with R
  const u = C.random(12);
  const truth = [1, 0.5, 0.2, 0, -0.2, -0.6, -0.9];
  const R = C.assign(7, 3, 90).map((s) => C.rankAtRandom(s, truth, u));
  const m = C.plackettLuce(7, R);
  mkdirSync(join(ROOT, "r"), { recursive: true });
  writeFileSync(
    join(ROOT, "r", "rankings.csv"),
    "first,second,third\n" + R.map((r) => r.join(",")).join("\n") + "\n",
  );
  writeFileSync(
    join(ROOT, "r", "expected.csv"),
    "recipe,strength,se\n" +
      m.strength.map((x, i) => `${i},${x.toFixed(8)},${m.se[i].toFixed(8)}`).join("\n") +
      "\n",
  );

  // figure: network, precision, leaderboard
  const net = (n, title) => {
    const S = C.assign(20, 3, n, 1);
    const M = C.meetings(20, S);
    const at = (i) => [
      150 + 112 * Math.cos((2 * Math.PI * i) / 20 - 1.57),
      165 + 112 * Math.sin((2 * Math.PI * i) / 20 - 1.57),
    ];
    let svg = text(150, 18, title, { size: 14, anchor: "middle" });
    for (let i = 0; i < 20; i++)
      for (let j = 0; j < i; j++)
        if (M[i][j]) {
          const [a, b] = [at(i), at(j)];
          svg += `<line x1="${a[0].toFixed(1)}" y1="${a[1].toFixed(1)}" x2="${b[0].toFixed(1)}" y2="${b[1].toFixed(1)}" stroke="${BLUE}" stroke-opacity="${Math.min(0.9, 0.35 * M[i][j])}"/>`;
        }
    for (let i = 0; i < 20; i++) {
      const [x, y] = at(i);
      svg +=
        `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="8" fill="${ORANGE}"/>` +
        text(x.toFixed(1), (y + 3.5).toFixed(1), i + 1, {
          size: 9,
          anchor: "middle",
          fill: "#fff",
        });
    }
    return { svg, w: 300, h: 300 };
  };
  const line = (key, leave) =>
    precision
      .filter((r) => r.leave === leave && Number.isFinite(r[key]) && r.people > 20)
      .map((r) => [Math.log2(r.people), r[key]]);
  save("crowd", [
    net(30, "30 people link 20 recipes"),
    panel({
      w: 400,
      title: "Average error of a comparison",
      x: [Math.log2(28), Math.log2(430)],
      y: [0, 1.6],
      xt: [30, 60, 100, 200, 400].map(Math.log2),
      fx: (t) => Math.round(2 ** t),
      xl: "people who were asked",
      yl: "logit scale",
      series: [
        { name: "even plan", color: BLUE, pts: line("error_even", 0), dots: true, line: true },
        { name: "random sets", color: GREY, pts: line("error_random", 0), dots: true, line: true },
        {
          name: "even plan, 40 % leave",
          color: GREEN,
          pts: line("error_even", 0.4),
          dots: true,
          line: true,
        },
      ],
    }),
    panel({
      w: 400,
      title: "Is the winner really the best of 20?",
      x: [Math.log2(26), Math.log2(560)],
      y: [0, 1],
      xt: board.map((r) => Math.log2(r.answers)),
      fx: (t) => Math.round(2 ** t),
      fy: (t) => `${Math.round(100 * t)} %`,
      xl: "answers",
      legend: "br",
      series: [
        {
          name: "best is in the top three",
          color: BLUE,
          pts: board.map((r) => [Math.log2(r.answers), r.best_in_top_three]),
          dots: true,
          line: true,
        },
        {
          name: "best is the winner",
          color: ORANGE,
          pts: board.map((r) => [Math.log2(r.answers), r.winner_is_best]),
          dots: true,
          line: true,
        },
        {
          name: "chance stated",
          color: GREY,
          pts: board.map((r) => [Math.log2(r.answers), r.chance_stated]),
          dash: true,
        },
      ],
    }),
  ]);
}
