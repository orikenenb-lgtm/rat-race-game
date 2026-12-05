// מסלול חיים — money. Every amount in the simulator is an INTEGER number of agorot (1 ₪ = 100 agorot). No floats are stored.
// Rates are integers too: basis points (1 bp = 0.01 %) and, for the price index, parts per million (1,000,000 = the start level).
// Pure module: no imports, no DOM. docs/life-sim/03-ECONOMY.md §1 documents the rounding rules.

export const AG = 100;
/** ₪ → agorot (the content files are written in whole ₪). */
export const S = (shekels) => Math.round(shekels * AG);
export const isMoney = (n) => Number.isSafeInteger(n);

/** round(a * n / d) for non-negative safe integers, exact (no intermediate above 2^53 for a < 9e13, n,d ≤ 1.2e6). Half rounds up. */
export function mulDiv(a, n, d) {
  if (!Number.isSafeInteger(a) || !Number.isSafeInteger(n) || !Number.isSafeInteger(d) || d <= 0 || n < 0) throw new Error('mulDiv: bad input');
  const neg = a < 0; const x = neg ? -a : a;
  const q = Math.floor(x / d), r = x % d;
  const v = q * n + Math.floor((r * n + Math.floor(d / 2)) / d);
  if (!Number.isSafeInteger(v)) throw new Error('mulDiv: overflow');
  return neg ? -v : v;
}
/** amount × bp / 10,000. */
export const pctBp = (amount, bp) => mulDiv(amount, bp, 10000);
/** One month of interest on a balance at an ANNUAL rate in bp (simple monthly rate = annual / 12). */
export const monthInterest = (balance, annualBp) => mulDiv(balance, annualBp, 120000);
/** amount × index / 1,000,000 (price level). */
export const indexed = (amount, indexPpm) => mulDiv(amount, indexPpm, 1000000);

/**
 * The level payment (לוח שפיצר) that clears `principal` in `months` payments at `annualBp`, rounded UP to a whole agora
 * (so the plan never runs long; the last payment is the smaller one). (1+r)^n is built by repeated IEEE multiplication —
 * no Math.pow / exp / log, whose last bit may differ between JS engines.
 */
export function annuity(principal, annualBp, months) {
  if (months <= 0) throw new Error('annuity: months');
  if (annualBp <= 0) return Math.ceil(principal / months);
  const r = annualBp / 120000;
  let f = 1; for (let i = 0; i < months; i++) f *= (1 + r);
  return Math.ceil(principal * r * f / (f - 1));
}

/** Split `total` by integer weights with the largest-remainder rule: the parts are integers and add up to `total` exactly. */
export function allocate(total, weights) {
  const sum = weights.reduce((s, w) => s + w, 0);
  if (sum <= 0) throw new Error('allocate: weights');
  const parts = weights.map((w) => Math.floor(total * w / sum));
  let left = total - parts.reduce((s, p) => s + p, 0);
  const order = weights.map((w, i) => [(total * w) % sum, i]).sort((a, b) => b[0] - a[0] || a[1] - b[1]);
  for (let k = 0; left > 0; k++, left--) parts[order[k % order.length][1]] += 1;
  return parts;
}

const groups = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
/** Display only: ₪1,234 (or ₪1,234.50 with {agorot:true}); U+2212 for negatives; first-strong isolate for RTL with {iso:true}. */
export function fmt(agorot, { agorot: showAg = false, iso = false } = {}) {
  if (!Number.isFinite(agorot)) return '₪—';
  const neg = agorot < 0; const a = Math.abs(agorot);
  const s = (neg ? '−' : '') + '₪' + (showAg ? groups(Math.floor(a / AG)) + '.' + String(a % AG).padStart(2, '0') : groups(Math.round(a / AG)));
  return iso ? '⁨' + s + '⁩' : s;
}
