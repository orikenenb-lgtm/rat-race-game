// מסלול חיים — Hebrew grammatical form. Pure; no imports.
// The player chooses how the game speaks to them at the opening (state.person.gender):
//   'm' masculine · 'f' feminine · 'n' neutral — the DEFAULT, and what a life that never chose gets.
// Characters (the shop owner, the mentor, a friend…) have their own form, fixed per life.
//
// Tokens in a text:
//   {g:זכר|נקבה}            the player's form            {g:זכר|נקבה|ניטרלי}   with an explicit neutral wording
//   {g.<who>:זכר|נקבה}      the form of a character (who = owner, mentor, friend…; the caller says which forms it knows)
// Neutral ('n') with no third alternative writes both forms the way inclusive Hebrew does: "מוכן/ה", "את/ה", "יוכל/תוכל".
// Text that reaches a screen WITHOUT passing through render() (content tables a UI reads directly: opening templates,
// dreams, traits, job names, the time rules) must be written without tokens and without a second-person masculine form —
// tests/lifesim_review.test.mjs section H checks both.
export const FORMS = Object.freeze(['m', 'f', 'n']);
export const DEFAULT_FORM = 'n';
/** The form the game uses for the player of this life. */
export const formOf = (st) => (st && st.person && FORMS.includes(st.person.gender) ? st.person.gender : DEFAULT_FORM);

const HE = /[א-ת]/;
/** Both forms in one: "מוכן" + "מוכנה" → "מוכן/ה" · "אתה" + "את" → "את/ה" · otherwise "יוכל/תוכל". */
const FINALS = { 'ך': 'כ', 'ם': 'מ', 'ן': 'נ', 'ף': 'פ', 'ץ': 'צ' };
const open = (w) => (FINALS[w[w.length - 1]] ? w.slice(0, -1) + FINALS[w[w.length - 1]] : w);   // "מוכן" → "מוכנ", to compare with "מוכנה"
export function both(m, f) {
  if (m === f || f == null) return m;
  if (f.startsWith(open(m)) && f.length - m.length <= 2 && f.length > m.length) return m + '/' + f.slice(m.length);
  if (f.startsWith(m) && f.length - m.length <= 2 && HE.test(f.slice(m.length))) return m + '/' + f.slice(m.length);
  if (m.startsWith(f) && m.length - f.length <= 2 && HE.test(m.slice(f.length))) return f + '/' + m.slice(f.length);
  return m + '/' + f;
}
/** One alternative of "זכר|נקבה|ניטרלי" for a form. */
export function pick(body, form) {
  const p = String(body).split('|');
  if (form === 'f') return p.length > 1 ? p[1] : p[0];
  if (form === 'm') return p[0];
  return p.length > 2 ? p[2] : both(p[0], p[1]);
}
/** The player's form of a "זכר|נקבה|ניטרלי" body, for template literals in the code: `${g(st, 'תקבל|תקבלי')}`. */
export const g = (st, body) => pick(body, formOf(st));
/**
 * Resolve the {g:…} / {g.<who>:…} tokens of a text. forms = {player: 'm'|'f'|'n', owner: 'm'|'f', …}.
 * A token for a character the caller did not name is left as it is (another renderer may know it).
 */
export function render(str, forms = {}) {
  return String(str).replace(/\{g(?:\.([a-z]+))?:([^{}]*)\}/g, (whole, who, body) => {
    const form = who ? forms[who] : forms.player == null ? DEFAULT_FORM : forms.player;
    return form == null ? whole : pick(body, form);
  });
}
/** Does a text still carry a form token? (lint and tests) */
export const hasToken = (str) => /\{g(?:\.[a-z]+)?:[^{}]*\}/.test(String(str));
