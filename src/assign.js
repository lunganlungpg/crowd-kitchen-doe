// Who tries what. Volunteer number i always gets the same recipes, so no server has to remember it.

export function random(seed) {
  let s = seed | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffled(list, u) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(u() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
const range = (n) => Array.from({ length: n }, (_, i) => i);

/**
 * Sets of k out of v recipes for n volunteers. Every set is chosen so that recipes and pairs of
 * recipes stay as even as possible after each volunteer. So the plan is good at any length: nobody
 * has to know in advance how many people will join. The order inside a set is random.
 */
export function assign(v, k, n, seed = 1) {
  if (!(k >= 2 && k < v))
    throw new Error("each person tries at least 2 recipes, but not all of them");
  const u = random(seed);
  const times = new Array(v).fill(0);
  const met = range(v).map(() => new Array(v).fill(0));
  const out = [];
  for (let i = 0; i < n; i++) {
    let best = null;
    const least = Math.min(...times);
    const start = range(v).filter((a) => times[a] === least);
    for (let t = 0; t < 12; t++) {
      // start with a recipe that was tried least, then add the ones that met the others least
      const set = [start[Math.floor(u() * start.length)]];
      while (set.length < k) {
        let [low, pick] = [Infinity, -1];
        for (let b = 0; b < v; b++) {
          if (set.includes(b)) continue;
          const c =
            set.reduce((s, a) => s + 2 * met[a][b] + 1, 0) + 1.5 * (times[b] - least) + 0.4 * u();
          if (c < low) [low, pick] = [c, b];
        }
        set.push(pick);
      }
      let cost = 0;
      set.forEach((a, x) => {
        cost += 2 * times[a];
        for (let y = 0; y < x; y++) cost += 2 * met[a][set[y]] + 1;
      });
      if (!best || cost < best.cost - 1e-9) best = { cost, set };
    }
    for (const a of best.set) {
      times[a]++;
      for (const b of best.set) if (a !== b) met[a][b]++;
    }
    out.push(shuffled(best.set, u));
  }
  return out;
}

/** The usual shortcut: everybody gets a random set. */
export const assignAtRandom = (v, k, n, seed = 1) => {
  const u = random(seed);
  return range(n).map(() => shuffled(range(v), u).slice(0, k));
};

/** How often each pair of recipes was tried by the same person. */
export function meetings(v, sets) {
  const M = range(v).map(() => new Array(v).fill(0));
  for (const s of sets) for (const a of s) for (const b of s) if (a !== b) M[a][b]++;
  return M;
}

/** Groups of recipes that are linked through common tasters. More than one: no common ranking. */
export function islands(v, sets) {
  const up = range(v);
  const root = (a) => (up[a] === a ? a : (up[a] = root(up[a])));
  for (const s of sets) for (const b of s) up[root(b)] = root(s[0]);
  return new Set(range(v).map(root)).size;
}

/** The people who stay: each one leaves with probability p. */
export const survivors = (sets, p, u) => sets.filter(() => u() >= p);
