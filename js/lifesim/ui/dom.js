// מסלול חיים — UI: small DOM helpers. No framework. Every screen is rebuilt from the saved state after each action
// (docs/life-sim/CONTRACT-scene.md §1: the view draws and sends actions; it never writes the state).
// Clicks go through ONE delegated listener: a control carries data-act=<id>, the id is looked up in the registry of the
// CURRENT render. A control of an older render is detached and its id is gone, so a second click on it can do nothing.
import { fmt } from '../money.js';

let REG = new Map(), seq = 0;
/** Forget every handler of the previous render. */
export function resetActs() { REG = new Map(); }
const reg = (fn) => { const id = 'a' + (++seq); REG.set(id, fn); return id; };
export const handlerOf = (id) => REG.get(id) || null;

const flat = (kids, out = []) => { for (const k of kids) { if (Array.isArray(k)) flat(k, out); else if (k != null && k !== false && k !== '') out.push(k); } return out; };
/**
 * h('button', {class, k, act, chg, disabledWhy, ...attributes}, ...children)
 *   act: fn          click handler (delegated)            chg: fn   change / input handler (delegated)
 *   k: string        stable key — keyboard focus returns to the control with the same key after a re-render
 *   disabledWhy: s   the control stays focusable (aria-disabled) and says why it is blocked
 */
export function h(tag, attrs, ...kids) {
  const el = document.createElement(tag);
  if (attrs) for (const [key, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (key === 'act') el.dataset.act = reg(v);
    else if (key === 'chg') el.dataset.chg = reg(v);
    else if (key === 'k') el.dataset.k = v;
    else if (key === 'disabledWhy') { el.setAttribute('aria-disabled', 'true'); el.dataset.why = v; }
    else if (key === 'class') el.className = v;
    else if (key === 'style') el.style.cssText = v;
    else if (key === 'value' && 'value' in el) el.value = v;
    else if (key === 'checked') el.checked = !!v;
    else el.setAttribute(key, v === true ? '' : String(v));
  }
  for (const k of flat(kids)) el.append(k instanceof Node ? k : document.createTextNode(String(k)));
  return el;
}

/* Numbers, ₪ and % inside Hebrew text: each run is isolated left-to-right (class .num of css/game.css), so a minus sign,
   a ₪ or a % never jumps to the other side of its number. */
const NUM_RE = /[−+]?[₪€]\d+(?:,\d{3})*(?:\.\d+)?|[−+]?\d+(?:,\d{3})*(?:[.:/]\d+)*%?/g;
/** Text of the engine → nodes with the number runs isolated. */
export function rich(text) {
  const s = String(text == null ? '' : text), out = []; let last = 0;
  for (const m of s.matchAll(NUM_RE)) {
    if (m.index > last) out.push(document.createTextNode(s.slice(last, m.index)));
    out.push(h('span', { class: 'num' }, m[0])); last = m.index + m[0].length;
  }
  if (last < s.length) out.push(document.createTextNode(s.slice(last)));
  return out;
}
/** An amount in agorot → <span class="num">₪1,234</span>; sign:true shows + for income. */
export function money(agorot, { sign = false, cls = '' } = {}) {
  const t = (sign && agorot > 0 ? '+' : '') + fmt(agorot);
  return h('span', { class: 'num' + (cls ? ' ' + cls : '') + (sign ? (agorot > 0 ? ' pos' : agorot < 0 ? ' neg' : '') : '') }, t);
}
export const num = (n) => h('span', { class: 'num' }, String(n));
export const days = (n) => (n === 1 ? 'יום אחד' : n + ' ימים');
export const pct = (bp) => (Math.round(bp / 10) / 10).toString().replace(/\.0$/, '') + '%';
/** ul from lines of engine text. */
export const lines = (arr, cls = 'ls-lines') => h('ul', { class: cls }, (arr || []).map((l) => h('li', null, rich(l))));
