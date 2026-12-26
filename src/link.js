// Everything that travels is text: the plan in a link, the answer in a short code.

const LETTERS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // without I, O, 0, 1
const toBase64 = (s) => btoa(String.fromCharCode(...new TextEncoder().encode(s)));
const fromBase64 = (s) =>
  new TextDecoder().decode(Uint8Array.from(atob(s), (c) => c.charCodeAt(0)));

/** Plan {title, items, k, seed, codes} -> text for a link. */
export function packPlan({ title, items, k, seed, codes = false }) {
  const raw = toBase64(JSON.stringify([title, items, k, seed, codes ? 1 : 0]));
  return raw.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
export function unpackPlan(text) {
  const [title, items, k, seed, codes] = JSON.parse(
    fromBase64(text.replace(/-/g, "+").replace(/_/g, "/")),
  );
  if (!Array.isArray(items) || items.length < 3 || items.length > 60) throw new Error("bad plan");
  return { title: String(title), items: items.map(String), k: +k, seed: +seed, codes: !!codes };
}

/** Three-digit blind codes, all different, the same for everybody. */
export function blindCodes(v, u) {
  const out = new Set();
  while (out.size < v) out.add(100 + Math.floor(u() * 900));
  return [...out];
}

/** Check letter: finds every wrong letter and every swap of neighbours, up to one rare pair. */
const check = (s) => LETTERS[[...s].reduce((a, c) => (a * 6 + LETTERS.indexOf(c)) % 31, 7)];

/**
 * An answer as a code such as K-7Q-CAB-X: volunteer, ranking of the own samples (A is the first
 * one in the list), check letter. It contains no name and nothing about the person.
 */
export function packAnswer(person, order) {
  let [n, s] = [person, ""];
  do {
    s = LETTERS[n % 32] + s;
    n = Math.floor(n / 32);
  } while (n > 0);
  const r = order.map((i) => "ABCDEFGH"[i]).join("");
  return `K-${s}-${r}-${check(s + r)}`;
}
/** Capital letters, and a simple hyphen for the dashes that phones and mail programs put in. */
const plain = (text) => text.toUpperCase().replace(/\s*[\u2010-\u2015\u2212]\s*/g, "-");
export function unpackAnswer(text) {
  const m = plain(text)
    .trim()
    .match(/^K-([A-HJ-NP-Z2-9]{1,4})-([A-H]{2,8})-([A-HJ-NP-Z2-9])$/);
  if (!m) return null;
  const person = [...m[1]].reduce((a, c) => a * 32 + LETTERS.indexOf(c), 0);
  const order = [...m[2]].map((c) => "ABCDEFGH".indexOf(c));
  if (new Set(order).size !== order.length || Math.max(...order) >= order.length) return null;
  return packAnswer(person, order) === m[0] ? { person, order } : null;
}

/** All codes in a text -> rankings. Repeated answers of a volunteer: the last one counts. */
export function collect(text, sets) {
  const found = plain(text).match(/K-[A-Z0-9]{1,4}-[A-Z]{2,8}-[A-Z0-9]\b/g) ?? [];
  const answers = new Map();
  let bad = 0;
  for (const f of found) {
    const a = unpackAnswer(f);
    if (!a || !sets[a.person] || sets[a.person].length !== a.order.length) bad++;
    else answers.set(a.person, a.order);
  }
  return {
    rankings: [...answers].map(([p, order]) => order.map((i) => sets[p][i])),
    people: answers.size,
    bad,
  };
}
