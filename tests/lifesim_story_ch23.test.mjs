// מסלול חיים — the story of chapters 2 and 3, the second parent, the arc turns and the dream thread.
// Run: node tests/lifesim_story_ch23.test.mjs      Pure Node: no browser, no network.
// Sections: A schema and wording of every new event and turn · B every string rendered for 3 forms × 3 backgrounds × both
// forms of every character · C every choice through the real month (ledger balanced, a healthy life stays healthy) ·
// D follow-ups fire in their window, take the other branch when the chance fails, and are dropped when they no longer hold ·
// E the gates: rules number, chapter, dream, background, determinism · F pitches are never a strategy · G the arcs fire
// from memory · H 90 lives × 60 months · I the review of the layer (docs/life-sim/07-STORY-CH2-3.md §10): what the rival
// says after the fund, the home that asked for help, instalments that are instalments, a fee that is gone, a debt that is
// not erased, the pattern behind a parent's silence, follow-ups that answer the choice, stock that has no dominated order.
//
// The later chapters exist only for a life on rules >= LATER_RULES (5). RULES[5] exists and is the rules number of a new
// life, so a test life is simply a new life (section E checks exactly that). An OLDER life is made with
// generateOpening(seed, {rules}) — the opening that rules number really gives — and, in one place (G, a clone made old), by
// lowering the number of a copy to prove that the gate reads it.
import * as L from '../js/lifesim/index.js';
import * as Story from '../js/lifesim/story.js';
import { EVENTS, SIGNAL_EVENTS, LATER_EVENTS } from '../js/lifesim/content/events/index.js';
import { CH2_BASE, CH2_FOLLOWUPS, CH3_BASE, CH3_FOLLOWUPS, DREAM_THREAD } from '../js/lifesim/content/events/later.js';
import { ROLES, TURNS, NAMES } from '../js/lifesim/content/people.js';
import { LATER_RULES, LATER_ROLES, LATER_TURNS } from '../js/lifesim/content/people_later.js';
import { DREAMS, TEMPLATES } from '../js/lifesim/content/openings.js';
import { RULES, ECON } from '../js/lifesim/content/economy.js';
import { pay as creditPay } from '../js/lifesim/sim/credit.js';

let pass = 0, fail = 0;
const ok = (c, msg) => { if (c) pass++; else { fail++; console.log('FAIL ' + msg); } };
const eq = (a, b, msg) => { const x = JSON.stringify(a), y = JSON.stringify(b); ok(x === y, msg + (x === y ? '' : `\n     got      ${x.slice(0, 700)}\n     expected ${y.slice(0, 300)}`)); };
const clone = (x) => JSON.parse(JSON.stringify(x));
const { ledger: LG } = L;
const byId = Object.fromEntries(LATER_EVENTS.map((e) => [e.id, e]));
const BASE2 = CH2_BASE, BASE3 = CH3_BASE, FOL = [...CH2_FOLLOWUPS, ...CH3_FOLLOWUPS, ...DREAM_THREAD.filter((e) => !e.base)];
const BASES = LATER_EVENTS.filter((e) => e.base);
const sick = (st) => [...L.problems(st), ...Story.problems(st)];
const FORMS = ['m', 'f', 'n'], BGS = ['rich', 'middle', 'poor'];
const U = (o = {}) => ({ card: 0.99, followUp: 0, variant: 0.5, delay: 0, ...o });

/** A chapter opened by hand, the way sim/chapters.js openChapter leaves it. */
function openCh(st, n) {
  const w = st.world;
  for (let k = 2; k <= n; k++) { if (w.opened[k] != null) continue; w.chapter = k; w.opened[k] = st.month;
    w.goals[k] = { done: {}, lost: {}, c: { second: 0, abroad: 0, sources: 0, lead: 0, clean: 0, biz: 0, strong: 0 }, base: { nw: L.netWorth(st), m: st.month }, completed: null };
    if (k === 3 && !w.countries.includes('pt')) w.countries.push('pt'); }
  return st;
}
/** A life on the later rules, with the story created and the second parent in the cast. No card is on the table. */
function life(seed, opts = {}, ch = 2) {
  const st = L.generateOpening(seed, opts); openCh(st, ch);
  Story.step(st, { u: U() });
  const S = st.story; S.current = null; S.pending = []; S.opp.started = 0; S.opp.ended = 0; S.opp.outcome = 'lapsed';
  for (const k of Object.keys(S.seen)) { delete S.seen[k]; delete S.count[k]; }
  return st;
}
function force(st, id, variant = null) {
  const S = st.story; S.current = { id, shown: st.month, variant, from: null, choice: null }; S.seen[id] = st.month; S.count[id] = (S.count[id] || 0) + 1;
}
const tokens = (s) => [...String(s).matchAll(/\{([a-z.]+):([^{}]*)\}/g)].map((m) => [m[1], m[2]]);
const memosOf = (ch) => ch.effects.flatMap((e) => Object.values(e).filter(Array.isArray).map((x) => x[2]).filter((x) => typeof x === 'string'));
const textsOf = (ev) => [ev.title, ev.context, ...(ev.variants || []).map((v) => v.context), ...ev.choices.flatMap((c) => [c.label, c.later, ...memosOf(c)])].filter(Boolean);
const follows = (ch) => ch.effects.filter((e) => e.follow).flatMap((e) => [e.follow, e.follow.else].filter(Boolean));
/** The pasts a card's CHOICES ask for (`chose:<card>=<a,b>` in a choice's need) → [[card, a], …], each once. */
const choseNeeds = (ev) => [...new Set(ev.choices.flatMap((c) => (c.need || []).flatMap((n) => n.split('|')).map((n) => /^chose:([a-z0-9_]+)=([a-z0-9_]+)/.exec(n)).filter(Boolean).map((m) => m[1] + '=' + m[2])))].map((x) => x.split('='));
const needsOf = (ev) => [...((ev.when && ev.when.need) || []), ...ev.choices.flatMap((c) => [...(c.need || []), ...c.effects.flatMap((e) => e.if || [])]), ...(ev.variants || []).flatMap((v) => v.need || [])];

/* ------------------------------------------------------------------ A. schema and wording */
{
  const ids = LATER_EVENTS.map((e) => e.id), old = new Set([...EVENTS, ...SIGNAL_EVENTS].map((e) => e.id));
  ok(new Set(ids).size === ids.length && ids.every((id) => !old.has(id)), 'A the new event ids are unique and collide with no existing event');
  ok(!EVENTS.some((e) => byId[e.id]) && LATER_EVENTS.every((e) => !EVENTS.includes(e)), 'A the new events are kept apart from EVENTS (an older life never sees them in its pool)');
  eq([BASE2.length >= 14 && BASE2.length <= 18, BASE3.length >= 14 && BASE3.length <= 18], [true, true], `A 14–18 base events per chapter (chapter 2: ${BASE2.length}, chapter 3: ${BASE3.length})`);
  const withFollow = (list) => list.filter((e) => e.choices.some((c) => follows(c).length)).length;
  ok(withFollow(BASE2) * 3 >= BASE2.length && withFollow(BASE3) * 3 >= BASE3.length, `A at least a third of the base events of each chapter have a delayed follow-up (${withFollow(BASE2)}/${BASE2.length}, ${withFollow(BASE3)}/${BASE3.length})`);
  const roleIds = [...ROLES, ...LATER_ROLES].map((r) => r.id);
  const VOCAB = ['if', 'rel', 'trust', 'mem', 'flag', 'unflag', 'time', 'energy', 'out', 'in', 'lend', 'repay', 'writeoff', 'invest', 'grant', 'payout', 'dividend', 'meet', 'leave', 'back', 'oppEnd', 'follow', 'ptn', 'hom', 'exp', 'fam', 'sup', 'rec', 'lic', 'fx', 'fr', 'sc', 'cm', 'vo', 'ql', 'rm', 'lg'];     // [ch13] fx; [ch11] rec; [life-ch] ptn: chapter 4 asks the partnership module (ctx.partner) — covered by tests/lifesim_ch4.test.mjs
  const USED = new Set();
  const sample = life(11, { bg: 'middle', tpl: 'm2' }, 3);
  sample.job = { id: 'service', gross: 720000, since: 0, raises: 0, ending: false }; sample.story.people.partner.met = true; sample.story.people.employer.present = true;
  sample.story.shop = { instance: 'x', asset: null, state: 'declined', since: 0 };
  const shape = [], cond = [], links = [], gate = [], moneyOnly = [], noFree = [], count = [], vocab = [];
  const scheduled = new Set();
  for (const ev of LATER_EVENTS) {
    if (!ev.title || !ev.context || !['story', 'follow-up'].includes(ev.kind) || !['good', 'neutral', 'hard'].includes(ev.tone) || !ev.feel || !Array.isArray(ev.cast)) shape.push(ev.id + ' fields');
    if (ev.choices.length < 2) count.push(ev.id + ' ' + ev.choices.length);                // what is OFFERED at once is 2–4 (below); a card told per variant may hold more in its data
    for (const v of ev.variants || [null]) {                                  // what a player can actually be offered at once: 2–4
      const shown = ev.choices.filter((c) => !(c.need || []).some((n) => n.startsWith('variant:') && !n.slice(8).split(',').includes(v && v.id)));
      const flagPairs = shown.filter((c) => (c.need || []).some((n) => /^!?flag:/.test(n))).length;      // "raise" / "start": one of the two is offered
      if (shown.length - (flagPairs > 1 ? 1 : 0) < 2 || shown.length - (flagPairs > 1 ? 1 : 0) > 4) count.push(ev.id + '/' + (v && v.id) + ' offers ' + shown.length);
    }
    if (new Set(ev.choices.map((c) => c.id)).size !== ev.choices.length) shape.push(ev.id + ' choice ids');
    if (!ev.default || !ev.choices.some((c) => c.id === ev.default)) shape.push(ev.id + ' default');
    if (ev.kind === 'follow-up' && ev.base) shape.push(ev.id + ' follow-up in the pool');
    if (ev.kind === 'story' && !ev.base) shape.push(ev.id + ' story event outside the pool');
    if (ev.must || ev.opp) shape.push(ev.id + ' must / opp is not for the later chapters');
    for (const pid of [...ev.cast, ...(ev.about || [])]) if (!roleIds.includes(pid)) shape.push(ev.id + ' cast ' + pid);
    const inCast = (pid) => ev.cast.includes(pid) || (ev.about || []).includes(pid);
    const shopOk = needsOf(ev).some((n) => /^shop:/.test(n)) || (ev.assets || []).includes('@shop');
    const check = (strs, extra) => { for (const [k, body] of strs.filter(Boolean).flatMap(tokens)) {
      if (k === 'name' || k === 'title') { if (!inCast(body) && !extra.includes(body)) shape.push(ev.id + ' names ' + body + ' who is not in its cast'); }
      else if (k === 'shop' || k === 'g.owner') { if (!shopOk) shape.push(ev.id + ' speaks of a shop it does not require'); }
      else if (k.startsWith('g.')) { if (!inCast(k.slice(2)) && !extra.includes(k.slice(2))) shape.push(ev.id + ' uses the form of ' + k.slice(2) + ' who is not in its cast'); }
      else if (k === 'amt') { /* resolved in section B, per variant */ }
      else if (k !== 'g') shape.push(ev.id + ' unknown token ' + k);
    } };
    check([ev.title, ev.context, ...(ev.variants || []).map((v) => v.context)], []);
    for (const ch of ev.choices) {
      check([ch.label, ch.later, ...memosOf(ch)], (ch.need || []).filter((n) => n.startsWith('present:')).map((n) => n.slice(8)));
      if (!ch.label || !Array.isArray(ch.effects) || !['money', 'time', 'check', 'postpone', 'decline', 'other'].includes(ch.kind)) shape.push(ev.id + '.' + ch.id + ' label / effects / kind');
      for (const m of memosOf(ch)) if (/\{g[.:]/.test(m)) shape.push(ev.id + '.' + ch.id + ' a ledger memo carries a form token');
      for (const e of ch.effects) { const keys = Object.keys(e); for (const k of keys) { USED.add(k); if (!VOCAB.includes(k)) vocab.push(ev.id + '.' + ch.id + ' ' + k); }
        if (keys.filter((k) => k !== 'if').length !== 1) vocab.push(ev.id + '.' + ch.id + ' an effect does exactly one thing'); }
      for (const t of follows(ch)) {
        if (!byId[t.id]) links.push(ev.id + '.' + ch.id + ' → unknown ' + t.id); else if (byId[t.id].base) links.push(ev.id + ' schedules a pool event ' + t.id);
        if (!(t.after[0] >= 1 && t.after[1] >= t.after[0])) links.push(ev.id + ' after');
        scheduled.add(t.id);
      }
    }
    for (const c of needsOf(ev)) { try { Story.test(c, sample, sample.story, { variant: 'x' }); } catch (e) { cond.push(ev.id + ': ' + c); } if (/^!?bg:/.test(c)) cond.push(ev.id + ' tests bg: ' + c); }
    if (ev.base) { const want = BASE2.includes(ev) ? 2 : BASE3.includes(ev) ? 3 : null, g = ((ev.when && ev.when.need) || []).find((n) => /^chapter>=\d+$/.test(n));
      if (!g || (want && g !== 'chapter>=' + want)) gate.push(ev.id + ' ' + g); }
    // an effect that carries `if: ['variant:…']` counts only in the variants it names
    const live = (e, v) => !e.if || e.if.every((c) => { const m = /^(!?)variant:(.+)$/.exec(c); return !m || (m[2].split(',').includes(v && v.id) !== (m[1] === '!')); });
    const pays = (c, v) => c.effects.some((e) => (e.out || e.lend || e.invest) && live(e, v));
    for (const v of ev.variants || [null]) { const shown = ev.choices.filter((c) => !(c.need || []).some((n) => n.startsWith('variant:') && !n.slice(8).split(',').includes(v && v.id)));
      if (ev.cast.length && shown.some((c) => pays(c, v)) && !shown.some((c) => !pays(c, v))) moneyOnly.push(ev.id + (v ? '/' + v.id : ''));
      if (!shown.some((c) => !pays(c, v)) && !ev.bill) noFree.push(ev.id + (v ? '/' + v.id : '')); }
    if (ev.bill && (ev.cast.length || ev.choices.every((c) => !pays(c, null)))) shape.push(ev.id + ' bill');
  }
  eq(shape, [], 'A every new event: title, context, kind, tone, feel, cast, a valid default, unique choice ids, only people it casts, memos without form tokens');
  eq(count, [], 'A 2–4 choices on every card, in every variant');
  eq(vocab, [], 'A effects use the EXISTING vocabulary only, one thing per effect');
  { const meetOutside = LATER_EVENTS.some((e) => !/^c(?:[4789]|1\d|2[012])_/.test(e.id) && e.choices.some((c) => c.effects.some((x) => x.meet)));      // [life-ch] the partner of chapter 4 is met by c4_partner_intro
  eq(['invest', 'grant', 'payout', 'dividend', 'meet', 'leave', 'oppEnd'].filter((k) => USED.has(k) && (k !== 'meet' || meetOutside)), [], 'A no later card opens a stake, pays a dividend, or makes a person leave'); }
  eq(cond, [], 'A every condition parses, and none looks at the economic background as such');
  eq(links, [], 'A every scheduled follow-up exists, is not a pool event, and has a valid window');
  eq(LATER_EVENTS.filter((e) => !e.base && !scheduled.has(e.id)).map((e) => e.id), [], 'A every follow-up is scheduled by some choice (reachable)');
  eq(gate, [], 'A every base card is gated by its chapter (chapter>=2 in ch2_base, chapter>=3 in ch3_base, one of them in the dream thread)');
  eq(moneyOnly, [], 'A where a person asks for something there is always a choice that is not money');
  eq(noFree, [], 'A every card that is not a bill has, in every variant, a choice that costs no money');
  eq(LATER_EVENTS.filter((e) => e.bill).map((e) => e.id).sort(), ['c2_frame_fee', 'c2_machine_last', 'c2_machine_rest', 'c2_phone_rest'], 'A the bills are exactly the debts a player chose to take: the machine\'s two further payments, the phone\'s three, the fee of a bigger overdraft');
  eq(LATER_EVENTS.filter((e) => e.bill && e.choices.some((c) => !c.effects.some((x) => x.out))).map((e) => e.id), [], 'A no choice of a bill is free: a debt is paid, or sold and the difference paid — never erased');
  eq(LATER_EVENTS.filter((e) => e.bill && (e.choices[0].need || e.choices[0].id !== 'pay')).map((e) => e.id), [], 'A the first choice of every bill is the plain payment, offered in every variant (the engine\'s last resort)');
  const hard = LATER_EVENTS.filter((e) => e.tone === 'hard').length, good = LATER_EVENTS.filter((e) => e.tone === 'good').length;
  ok(hard * 3 <= LATER_EVENTS.length && good >= hard, `A tone budget: ${hard} hard, ${good} good, of ${LATER_EVENTS.length}`);
  ok(BASES.filter((e) => e.tone === 'hard').length <= 3, 'A at most three hard cards can be drawn from the pool');

  // ---- wording (the editor's rules) and sensitive handling
  const all = [...LATER_EVENTS.flatMap(textsOf), ...LATER_TURNS.map((t) => t.text), ...LATER_ROLES.flatMap((r) => [r.wants, r.limit, r.helps, r.remembers])];
  const txt = all.join('\n');
  const bad = (re) => all.filter((t) => re.test(t)).map((t) => t.slice(0, 60));
  eq(bad(/זרע/), [], 'A wording: never "זרע"');
  eq(bad(/צמוד[הת]? לפריים/), [], 'A wording: never "צמודה לפריים"');
  eq(bad(/כרית(?! ה?ביטחון)/), [], 'A wording: the one term is "כרית ביטחון"');
  eq(bad(/חשבונות? פתוח|חוב חשבונות|חשבון בפיגור/), [], 'A wording: an unpaid bill is "חשבון שלא שולם"');
  eq(bad(/תשואה/), [], 'A wording: no card speaks of a yield (interest is the price of debt; a yield is never promised)');
  eq(all.filter((t) => /ריבית/.test(t) && !/במינוס|בלי ריבית|נושא ריבית|ההלוואה הראשונה/.test(t)).map((t) => t.slice(0, 60)), [], 'A wording: "ריבית" appears only as the price of a debt');
  eq([...new Set(LATER_EVENTS.filter((e) => textsOf(e).some((t) => /מובטח/.test(t))).map((e) => e.id))], ['c3_rival_shortcut'], 'A "מובטח" is said only by the one who sells the fund, and answered in the same card');
  ok(!/מחלה|חולה|בית חולים|מוות|נפטר|לוויה|תאונה|סרטן/.test(txt), 'A no illness, death or accident');
  ok(!/(^|[^א-ת])(עני|ענייה|עניים|מסכן|מסכנה|נזקק|נזקקים|קבצן|עלוב)($|[^א-ת])/.test(txt), 'A nothing names a family by its poverty');
  ok(!/(^|[^א-ת])(מזרחי|אשכנזי|רוסי|אתיופי|ערבי|חרדי|תימני|מרוקאי|מזרחית|אשכנזייה|רוסייה|אתיופית|ערבייה|חרדית)[םת]?($|[^א-ת])/.test(txt.replace(/ערבים/g, 'ערֵבים')), 'A no origin is named anywhere ("ערבים" in these cards are guarantors)');
  eq(LATER_EVENTS.flatMap((e) => e.choices.map((c) => c.label)).filter((l) => /הבחירה הנכונה|התשובה הנכונה|הדבר הנכון|\(נכון\)|\(טעות\)|מומלץ|כדאי לך|לא כדאי/.test(l)), [], 'A no choice is labelled right or wrong');
  // background variants: the same choices in every home, and the words of the struggling home ask nothing of pity
  const tplVar = LATER_EVENTS.filter((e) => (e.variants || []).some((v) => (v.need || []).some((n) => /tpl:/.test(n))));
  eq(tplVar.map((e) => e.id).sort(), ['c2_home_share', 'c2_parent_car', 'c3_family_needs_help', 'c3_family_papers'], 'A four cards vary by family background, as data');
  ok(tplVar.every((e) => e.choices.every((c) => !(c.need || []).some((n) => /tpl:|variant:[rmp](,|$)/.test(n)))), 'A a background changes what is said in the home, never which choices are offered');
  for (const ev of tplVar) for (const t of TEMPLATES) {
    const st = life(5, { bg: t.bg, tpl: t.id }, 3); const fit = ev.variants.filter((v) => v.need.every((n) => Story.test(n, st, st.story, {})));
    if (fit.length !== 1) ok(false, `A ${ev.id}: template ${t.id} fits ${fit.length} variants`);
  }
  ok(true, 'A every opening template fits exactly one variant of a background card');
  // the second parent mirrors the first: no trait hangs on which of them is the father
  eq(LATER_ROLES.map((r) => [r.id, r.mirror, r.call]), [['parentb', 'family', 'אבא|אמא']], 'A one new person: the other parent');
  ok(!/(^|[^א-ת])(אבא|אמא|אבי|אמי)($|[^א-ת])/.test(txt), 'A no card names "אבא" or "אמא" itself: the two parents are {name:family} and {name:parentb}, and the seed decides which is which');
}

/* ------------------------------------------------------------------ B. every string, 3 forms × 3 backgrounds × both forms of every character */
{
  const leftover = [], masc = [], fem = [], slash = [], roles = [], plural = []; let strings = 0, cards = 0;
  const labelLen = {};                                      // event.choice → the longest rendering of its label
  // A role word or a verb form that exists only in the masculine and is said OF THE PLAYER must come from a {g:…} token:
  // none of these may reach a player who chose the feminine or the neutral form (and the feminine ones never the masculine).
  const ROLE_M = /(^|[^א-ת])(שר האוצר|איש ה?קשר|ה?לקוח ה?ראשון|כעד|כערב|להישאר ערב|להיות ערב|אחד מאיתנו|בגילו|בן גילו|עבר את זה|להיות מנהל|למנהל|שותף אחר|אתה ראשון|מוזמן|רשאי|זכאי|כעצמאי|יצאת בזמן, אתה)($|[^א-ת])/;
  const ROLE_F = /(^|[^א-ת])(שרת האוצר|אשת ה?קשר|ה?לקוחה ה?ראשונה|כעדה|כערבה|להישאר ערבה|אחת מאיתנו|בגילה|בת גילה|עברה את זה|למנהלת|שותפה אחרת|את ראשונה|מוזמנת|רשאית|זכאית|כעצמאית)($|[^א-ת])/;
  // "you" in the plural has no neutral form in lang.js, and the masculine plural is wrong for two women (the player and a
  // friend, the player and a parent): the cards do not use it at all.
  const PLURAL = /(^|[^א-ת])(ו?ש?(?:אתם|אתן|לכם|לכן|שלכם|שלכן|ביניכם|ביניכן|שניכם|שתיכן|איתכם|אצלכם|[א-ת]{2,}תם|[א-ת]{3,}תן))($|[^א-ת])/g;
  const NOT_PLURAL = new Set(['אותם', 'איתם', 'נחתם', 'שנחתם', 'חותם', 'סתם', 'כתם', 'אותן', 'איתן', 'ניתן', 'שניתן', 'מותן', 'ממתן', 'יינתן', 'נותן', 'חתן', 'מתחתן', 'קטן', ...NAMES]);
  const notPlural = (w) => NOT_PLURAL.has(w) || NOT_PLURAL.has(w.replace(/^(כש|ו|ש|ל|מ|ב)/, '')) || NOT_PLURAL.has(w.replace(/^(וש|ול|ומ|וב|של|שמ)/, ''));
  const seen = { family: new Set(), friend: new Set(), mentor: new Set(), rival: new Set(), employer: new Set(), parentb: new Set() };
  const CAST = Object.keys(seen);
  const lives = [], LONGEST = NAMES.reduce((a, b) => (b.length > a.length ? b : a));
  for (const bg of BGS) for (let seed = 1; seed <= 4; seed++) lives.push(life(seed * 31 + BGS.indexOf(bg), { bg }, 3));
  for (const g of ['m', 'f']) { const st = life(77, { bg: 'middle' }, 3); for (const pid of CAST) st.story.people[pid].g = g; st.story.people.family.name = g === 'm' ? 'אבא' : 'אמא'; st.story.people.parentb.name = g === 'm' ? 'אבא' : 'אמא'; 
    for (const pid of ['friend', 'mentor', 'rival', 'employer']) st.story.people[pid].name = LONGEST;        // the labels are measured with the longest name a life can give
    lives.push(st); }
  for (const st of lives) {
    for (const pid of CAST) seen[pid].add(st.story.people[pid].g);
    st.story.shop = { instance: 'shop-t', asset: null, state: 'declined', since: 0 };
    st.scenes.list['shop-t'] = { name: 'המכולת של השכונה', owner: { name: 'רוני', g: st.story.people.friend.g } };
    st.story.people.employer.present = true; if (!st.job) st.job = { id: 'service', gross: 720000, since: 0, raises: 0, ending: false };
    st.household.cash = 5000000;
    for (const form of FORMS) for (const ev of LATER_EVENTS) for (const v of ev.variants || [null]) {
      force(st, ev.id, v ? v.id : null);
      // every choice is rendered, whatever its conditions: the same life is given what the choice asks for
      const S = st.story, keep = clone(S.flags); for (const n of needsOf(ev)) { const m = /^flag:(.+)$/.exec(n); if (m) S.flags[m[1]] = 0; }
      let c1, c2; const keepChose = clone(S.chose);
      try { c1 = Story.card(st, { form }); for (const n of needsOf(ev)) { const m = /^!flag:(.+)$/.exec(n); if (m) delete S.flags[m[1]]; } c2 = Story.card(st, { form });
        // a choice that is offered only after an earlier choice (`chose:<card>=<choice>`): the life is given that past, one at a time
        for (const [id, val] of choseNeeds(ev)) { S.chose[id] = val; c2 = { ...c2, choices: [...c2.choices, ...Story.card(st, { form }).choices] }; } }
      catch (e) { leftover.push(ev.id + '/' + (v && v.id) + ' ' + e.message); S.flags = keep; S.chose = keepChose; continue; }
      S.flags = keep; S.chose = keepChose; cards++;
      const memos = ev.choices.filter((c) => !(c.need || []).some((n) => n.startsWith('variant:') && !n.slice(8).split(',').includes(v && v.id))).flatMap(memosOf).map((m) => Story.renderText(m, st, ev, v, form));
      for (const s of [c1.title, c1.context, ...[...c1.choices, ...c2.choices].flatMap((c) => [c.label, c.later]), ...memos].filter(Boolean)) {
        strings++;
        if (/[{}|]/.test(s)) leftover.push(ev.id + ': ' + s.slice(0, 70));
        if (form === 'f' && /(^|[\s"(])(אתה|עצמך לבד)([\s,.?!":]|$)/.test(s)) masc.push(ev.id + ': ' + s.slice(0, 60));
        if (form === 'm' && /(^|[\s"(])את (יודעת|חושבת|יכולה|צריכה|רוצה|הראשונה)/.test(s)) fem.push(ev.id + ': ' + s.slice(0, 60));
        if (form !== 'n' && /[א-ת]\/[א-ת]/.test(s)) slash.push(ev.id + ': ' + s.slice(0, 60));
        if (form !== 'm' && ROLE_M.test(s)) roles.push(ev.id + ' (' + form + '): ' + s.slice(0, 60));
        if (form === 'm' && ROLE_F.test(s)) roles.push(ev.id + ' (m): ' + s.slice(0, 60));
        for (const m of s.matchAll(PLURAL)) if (!notPlural(m[2])) plural.push(ev.id + ': ' + m[2]);
      }
      for (const c of [...c1.choices, ...c2.choices]) { const k = ev.id + '.' + c.id; labelLen[k] = Math.max(labelLen[k] || 0, c.label.length); }
      if (c1.choices.length + c2.choices.length === 0) leftover.push(ev.id + ' no choices');
    }
    for (const form of FORMS) for (const t of LATER_TURNS) { const s = Story.turnText(st, t.id, { form }); strings++; if (!s || /[{}|]/.test(s)) leftover.push('turn ' + t.id); if (form !== 'n' && /[א-ת]\/[א-ת]/.test(s)) slash.push('turn ' + t.id);
      if ((form !== 'm' && ROLE_M.test(s)) || (form === 'm' && ROLE_F.test(s))) roles.push('turn ' + t.id + ' (' + form + ')'); for (const m of s.matchAll(PLURAL)) if (!notPlural(m[2])) plural.push('turn ' + t.id + ': ' + m[2]); }
    for (const form of FORMS) for (const p of Story.peopleView(st, { form })) for (const s of [p.role, p.name, p.wants, p.limit, p.helps, p.remembers]) { strings++; if (/[{}|]/.test(s)) leftover.push('people ' + p.id); }
    st.story.current = null;
  }
  eq(leftover, [], `B no unresolved token in ${strings} rendered strings (${cards} cards × forms × lives; every variant, every choice, every ledger memo, every turn)`);
  eq(masc, [], 'B the feminine form never says "אתה"');
  eq(fem, [], 'B the masculine form never carries a feminine second person');
  eq(slash, [], 'B a chosen form (m / f) never shows a double "x/y" form: only the neutral wording does');
  ok(CAST.every((pid) => seen[pid].size === 2), 'B every character was rendered as a man and as a woman');
  eq([...new Set(roles)], [], 'B a role word that exists only in one form (שר, איש קשר, הלקוח הראשון, כעד, אחד מאיתנו …) never reaches a player of the other form or of the neutral form');
  eq([...new Set(plural)], [], 'B no card addresses the player in the plural ("אתם", "שניכם", "חזרתם" …): two women would be addressed as men');
  ok(ROLE_M.test('לקבל את התואר "שר האוצר של הבית"') && ROLE_M.test('לחתום כעד על משהו') && ROLE_M.test('להבטיח להיות הלקוח הראשון') && !ROLE_M.test('שר/ת האוצר') && [...'מאז שהכרתם'.matchAll(PLURAL)].length === 1 && [...'ושניכם רואים'.matchAll(PLURAL)].length === 1, 'B the role-word and plural lints are alive');
  // ---- button length: at most 55 characters in every rendering (3 forms, both forms of every character, every variant)
  { const lens = Object.entries(labelLen), over55 = lens.filter(([, n]) => n > 55), over40 = lens.filter(([, n]) => n > 40);
    eq(over55.map(([k, n]) => k + ' ' + n), [], 'B no choice label is longer than 55 characters in any rendering');
    { const gated = LATER_EVENTS.flatMap((e) => e.choices.map((c) => [e, c])).filter(([e, c]) => /^c(?:[4789]|1\d|2[012])_/.test(e.id) && c.need && !labelLen[e.id + '.' + c.id]).length;      // [life-ch] chapter 4's gated choices (a shop, a written partnership) are measured by tests/lifesim_ch4.test.mjs
    eq(lens.length + gated, LATER_EVENTS.reduce((n, e) => n + e.choices.length, 0), 'B every choice label was measured'); }
    const sorted = lens.map(([, n]) => n).sort((a, b) => a - b);
    console.log(`   choice labels: ${lens.length} · longer than 40 characters: ${over40.length}${over40.length ? ' (' + over40.map(([k, n]) => k + ' ' + n).join(', ') + ')' : ''} · longer than 55: ${over55.length} · longest ${sorted[sorted.length - 1]} · median ${sorted[Math.floor(sorted.length / 2)]}`);
    ok(over40.length <= 5, `B at most a handful of labels pass 40 characters (${over40.length})`); }
  // the price is not repeated in a label that the screen already tags with it (card().now): no "(בלוק זמן)", no "תוספת של"
  eq(LATER_EVENTS.flatMap((e) => e.choices.filter((c) => /בלוק זמן|בלוקי זמן|תוספת של/.test(c.label)).map((c) => e.id + '.' + c.id)), [], 'B no label spells out a time block or a pay rise: the card returns them as `now`');
  eq(LATER_EVENTS.flatMap((e) => e.choices.filter((c) => c.later && /^(ו|של |כולל |בתנאי |לאף )/.test(c.later)).map((c) => e.id + '.' + c.id)), [], 'B a "later" note stands on its own: it never continues the sentence of its label');
  // the source itself: nothing addressed to the player outside a form token
  const VERBS = ['תקבל', 'תוותר', 'תחפש', 'תדאג', 'תוכל', 'תרצה', 'תצטרך', 'תשלם', 'תבחר', 'תחליט', 'תדע', 'תלמד', 'תעבוד', 'תקנה', 'תמכור', 'תשאל', 'תבדוק', 'תנסה', 'תזכור', 'תשכח', 'תחשוב', 'תגיד', 'תבוא', 'תקבע', 'תמצא', 'תיקח', 'תיתן', 'תשים', 'תחכה', 'תתחיל', 'תפסיק', 'תסגור', 'תפתח', 'תחזיר', 'תישאר', 'תצא', 'תלך', 'תעשה', 'תאמר', 'תספר', 'תבקש', 'תענה', 'תשמור', 'תחסוך', 'תרוויח', 'תפסיד', 'תשקיע', 'תחתום', 'תראה', 'תשקול', 'תמשיך', 'תחזירי', 'תגידי', 'תבואי', 'תדעי', 'תרצי', 'תוכלי', 'תחתמי', 'תראי'];
  const FORBID = new RegExp('(^|[^א-ת])(?:כש|וש|ו|ש)?(אתה|את יודעת|את חושבת|מוזמן|מוזמנת|רשאי|זכאי|שים לב|שימי לב|' + VERBS.join('|') + ')($|[^א-ת])');   // also behind a prefix: "שתבוא", "ותגיד"
  const bare = (t) => t.replace(/\{g(?:\.[a-z]+)?:[^{}]*\}/g, ' ');
  const raw = [...LATER_EVENTS.flatMap(textsOf), ...LATER_TURNS.map((t) => t.text)];
  eq(raw.filter((t) => FORBID.test(bare(t))).map((t) => bare(t).slice(0, 70)), [], 'B no second-person form (masculine or feminine) is hard-coded outside a {g:…} token in ' + raw.length + ' source strings');
  ok(FORBID.test(bare('אם תרצה, {g:בוא|בואי}')) && FORBID.test(bare('אתה יודע')) && FORBID.test(bare('יבקש שתבוא להסתכל')) && !FORBID.test(bare('{g:אתה יודע|את יודעת}')), 'B the lint is alive');
  // a character's form token always belongs to a character the card casts; the player's token is never used for a character
  // ---- agreement of the CHARACTERS, automated. The only way a card can agree with a character's form is a {g.<who>:…}
  // token, so a gendered word that stands bare beside a character is a mistake. The lexicon is every word that some token
  // of the game (chapter 1 included) writes differently for a man and a woman, plus the lists below.
  const lex = new Set();
  { const every = [...[...EVENTS, ...SIGNAL_EVENTS, ...LATER_EVENTS].flatMap(textsOf), ...[...TURNS, ...LATER_TURNS].map((t) => t.text), ...[...ROLES, ...LATER_ROLES].flatMap((r) => [r.wants, r.limit, r.helps, r.remembers])];
    const split = (x) => x.split(/[^א-ת]+/).filter(Boolean);
    for (const t of every) for (const [k, body] of tokens(t)) { if (k !== 'g' && !k.startsWith('g.')) continue; const [a, b] = body.split('|'); if (b == null || a === b) continue;
      const wa = split(a), wb = split(b);
      if (wa.length === wb.length) wa.forEach((w, i) => { if (w !== wb[i]) { lex.add(w); lex.add(wb[i]); } }); else { for (const w of wa) if (!wb.includes(w)) lex.add(w); for (const w of wb) if (!wa.includes(w)) lex.add(w); } }
    for (const w of 'אמר אמרה הלך הלכה בא באה ישב ישבה לקח לקחה נתן נתנה ענה ענתה חיכה חיכתה הסכים הסכימה סירב סירבה שילם שילמה החזיר החזירה הגיע הגיעה יצא יצאה נשאר נשארה עזב עזבה התקשר התקשרה שתק שתקה חייך חייכה צחק צחקה כעס כעסה ידע ידעה רצה רצתה יכל יכלה חשב חשבה שמח שמחה עייף עייפה בטוח בטוחה מוכן מוכנה עובד עובדת גר גרה מחכה מרגיש מרגישה מקווה שוכח שוכחת מודה לוקח לוקחת הולך הולכת בא רוצה עונה מסרב מסרבת מסכים מסכימה צוחק צוחקת מחייך מחייכת נשאר נשארת'.split(' ')) lex.add(w);
    for (const w of ['שם', 'ל', 'ה', 'את', 'לית', 'מספר', 'מכר', 'מכרה', 'עבר', 'ישן', 'ישנה', 'שר', 'שרת', 'רץ', 'רצה', 'מוכר', 'מוכרת', 'בא', 'באה', 'מודה', 'מחכה', 'מקווה', 'רוצה', 'עונה']) lex.delete(w); }     // homographs and words that are the same in both forms
  const SKIP = '(?:לא|כן|כבר|עדיין|עוד|שוב|גם|אולי|תמיד|כמעט|רק|בכלל)';
  const mask = (t) => t.replace(/\{g(?:\.[a-z]+)?:[^{}]*\}/g, ' ◦ ').replace(/\{name:[a-z]+\}/g, ' ■ ').replace(/\{[a-z.]+:[^{}]*\}/g, ' ◦ ');
  const AFTER_NAME = new RegExp('■ +(?:' + SKIP + ' +)*([א-ת]+)', 'g'), AFTER_I = new RegExp('(?:^|[^א-ת])ו?ש?אני +(?:' + SKIP + ' +)*([א-ת]+)', 'g'), AFTER_HE = new RegExp('(?:^|[^א-ת])ו?ש?(?:הוא|היא) +(?:' + SKIP + ' +)*([א-ת]+)', 'g');
  const agree = (id, t) => { const s = mask(t), out = [];
    for (const [re, why] of [[AFTER_NAME, 'after a name'], [AFTER_I, 'after "אני"'], [AFTER_HE, 'after "הוא/היא"']]) for (const m of s.matchAll(re)) if (lex.has(m[1])) out.push(id + '::' + m[1] + ' (' + why + ')');
    return out; };
  // REVIEWED, one by one: the speaker or the subject is not a character of the cast and not the player — a landlord, the
  // little sister, the man from the locksmith's, the newcomer at work, or a thing (a page, a workshop, a number, a refund).
  const THIRD = new Set([ 'c12_form::אומר', 'c12_consultant::יכולה', 'c12_consultant::שולחת', 'c12_consultant::מחייכת', 'c12_employee::יודעת', 'c12_employee::אומרת', 'c12_employee::מחייכת', 'c12_employee::מהנהנת', 'c12_competitor_note::כותב', 'c12_competitor_note::בטוח', 'c12_visit::אומר', 'c12_visit::מבקש', 'c12_visit::כותב', 'c12_visit::מוציא', 'c12_visit::יודע', 'c12_fine_after::ממליץ', /* [ch12] one-off people (the accountant, the consultant, a worker, a competitor, the inspector) */ 'c13_news::אומר', 'c13_buyer_pays::יוצאת', 'c13_buyer_pays::שולח', 'c13_fx_desk::מניח', 'c13_fx_desk::אומר', 'c13_pound_drops::מקשיב', 'c13_pound_rises::נשאר', 'c13_employee_pound::נכנסת', 'c13_employee_pound::ביקש', 'c13_accountant_asks::כותבת', 'c13_uk_supplier::שמע', 'c13_uk_supplier::מציע', 'c13_uk_supplier::מבטיח', 'c13_uk_supplier::אמר', 'c13_buyer_again::מבין',      // [ch13] reviewed: an unnamed buyer, the bank's desk, the accountant, a supplier, a worker, or a thing (the rate)
    'c15_after_dist::נשארת', 'c15_demand_letter::יצא', 'c15_demand_letter::משלמת', 'c15_dollar_moves::ימשיך', 'c15_investor_pitch::מבקש', 'c15_investor_pitch::מדבר', 'c15_investor_update::שואל', 'c15_legal_cushion::משלם', 'c15_mentor_covenants::מסתכלת', 'c15_stock_options::אומרת', 'c15_stock_options::מבקשת', 'c15_stock_options::שואלת', 'c15_stock_options::שלה', 'c15_three_ways::הולך',      // [ch14] [ch15] reviewed
    /* [ch21] reviewed: the builder, the hotel buyer and the customer have a fixed gender in the card */ 'c21_after_forward::נותן', 'c21_forward_offer::יודעת', 'c21_mentor_cycles::מבין', 'c21_mentor_cycles::נמצא', 'c21_neighbour_reserve::אומר', 'c21_neighbour_reserve::היה', 'c21_neighbour_reserve::יכול', 'c21_neighbour_reserve::מבקש', 'c21_neighbour_reserve::מהנהן', 'c21_boom_double::אומר','c21_boom_double::יכול','c21_boom_double::מדבר','c21_boom_double::מוכן','c21_boom_double::מתכוון','c21_boom_double::שותק','c21_boom_year::עומד','c21_builder_offer::אומר','c21_builder_offer::יודע','c21_builder_offer::מבטיח','c21_builder_offer::מחפש','c21_forward_offer::אומרת','c21_forward_offer::מסתירה','c21_perth_visit::אומר','c21_perth_visit::היה', /* [ch19] reviewed: the accountant, the auditor, the bank officer, the employee and the branch manager have a fixed gender in the card; cash and an account are things */ 'c19_accountant_hub::אומר','c19_accountant_hub::מבטיח','c19_auditor_questions::מניח','c19_auditor_questions::שואל','c19_bank_source::מחזירה','c19_bank_source::נותן','c19_brazil_stuck::מבקש','c19_employee_abroad::גר','c19_employee_abroad::חושב','c19_employee_abroad::מעדיף','c19_employee_abroad::משלם','c19_idle_cash::יושב','c19_one_pool::אומר', 'c3_team_crisis::מקבל','c11_landlord::חוזר','c19_after_audit::הייתה', /* [ch18] reviewed */ 'c11_landlord::שותק', 'c11_partner_sells::שותק', 'c18_mentor_reputation::זוכר', 'c18_supplier_five_years::אומר', 'c18_supplier_five_years::צריך', 'c18_supplier_five_years::מסכים', 'c18_customer_review::רצתה', 'c18_employee_check::אומר', 'c18_employee_check::מגיע', 'c18_late_delivery::מכירה', 'c18_demand_dip::יכול', 'c18_demand_dip::מקשיב', 'c18_good_name::מגיע', 'c18_good_name::נשאר', 'c18_after_check::מחייך', /* [ch17] reviewed */ 'c17_manager_reprice::מציע', 'c17_customer_contract::מעדיף', 'c17_deposit_clerk::מציירת', 'c17_bank_tightens::יודעת', 'c17_idle_cash::עובד', 'c17_after_reprice::מחייך', 'c17_after_dollars::הייתה', 'c17_after_dollars::ממשיכה', /* [ch15] reviewed */ 'c15_after_dist::נשארת', 'c15_demand_letter::יצא', 'c15_demand_letter::משלמת', 'c15_dollar_moves::ימשיך', 'c15_investor_pitch::מבקש', 'c15_investor_pitch::מדבר', 'c15_investor_update::שואל', 'c15_legal_cushion::משלם', 'c15_mentor_covenants::מסתכלת', 'c15_stock_options::אומרת', 'c15_stock_options::מבקשת', 'c15_stock_options::שואלת', 'c15_stock_options::שלה', 'c15_three_ways::הולך', 'c13_news::אומר', 'c13_buyer_pays::יוצאת', 'c13_buyer_pays::שולח', 'c13_fx_desk::מניח', 'c13_fx_desk::אומר', 'c13_pound_drops::מקשיב', 'c13_pound_rises::נשאר', 'c13_employee_pound::נכנסת', 'c13_employee_pound::ביקש', 'c13_accountant_asks::כותבת', 'c13_uk_supplier::שמע', 'c13_uk_supplier::מציע', 'c13_uk_supplier::מבטיח', 'c13_uk_supplier::אמר', 'c13_buyer_again::מבין',      // [ch13] reviewed: an unnamed buyer, the bank's desk, the accountant, a supplier, a worker, or a thing (the rate)
    /* [ch20] reviewed */ 'c20_bangalore_pitch::מדבר', 'c20_lead_raise::אומר', 'c20_lead_raise::מעדיף', 'c20_lead_raise::מהנהן', 'c20_festival_week::מציע', 'c20_lead_left::הולך', 'c20_client_happy::מבקש', 'c20_visit_there::נותן', 'c20_after_raise::מציע', 'c20_after_raise::מחליט', 'c20_after_left::היה', /* [ch18] reviewed */ 'c11_landlord::שותק', 'c11_partner_sells::שותק', 'c18_mentor_reputation::זוכר', 'c18_supplier_five_years::אומר', 'c18_supplier_five_years::צריך', 'c18_supplier_five_years::מסכים', 'c18_customer_review::רצתה', 'c18_employee_check::אומר', 'c18_employee_check::מגיע', 'c18_late_delivery::מכירה', 'c18_demand_dip::יכול', 'c18_demand_dip::מקשיב', 'c18_good_name::מגיע', 'c18_good_name::נשאר', 'c18_after_check::מחייך', /* [ch17] reviewed */ 'c17_manager_reprice::מציע', 'c17_customer_contract::מעדיף', 'c17_deposit_clerk::מציירת', 'c17_bank_tightens::יודעת', 'c17_idle_cash::עובד', 'c17_after_reprice::מחייך', 'c17_after_dollars::הייתה', /* [ch15] reviewed */ 'c15_after_dist::נשארת', 'c15_demand_letter::יצא', 'c15_demand_letter::משלמת', 'c15_dollar_moves::ימשיך', 'c15_investor_pitch::מבקש', 'c15_investor_pitch::מדבר', 'c15_investor_update::שואל', 'c15_legal_cushion::משלם', 'c15_mentor_covenants::מסתכלת', 'c15_stock_options::אומרת', 'c15_stock_options::מבקשת', 'c15_stock_options::שואלת', 'c15_stock_options::שלה', 'c15_three_ways::הולך', 'c13_news::אומר', 'c13_buyer_pays::יוצאת', 'c13_buyer_pays::שולח', 'c13_fx_desk::מניח', 'c13_fx_desk::אומר', 'c13_pound_drops::מקשיב', 'c13_pound_rises::נשאר', 'c13_employee_pound::נכנסת', 'c13_employee_pound::ביקש', 'c13_accountant_asks::כותבת', 'c13_uk_supplier::שמע', 'c13_uk_supplier::מציע', 'c13_uk_supplier::מבטיח', 'c13_uk_supplier::אמר', 'c13_buyer_again::מבין',      // [ch13] reviewed: an unnamed buyer, the bank's desk, the accountant, a supplier, a worker, or a thing (the rate)
    'c10_dispute_after::בדק', 'c8_video_call::מתכוון', 'c10_cheaper_supplier::אומר', 'c10_container_port::מציע', 'c10_first_call::אומר', 'c10_first_call::מבטיח', 'c10_first_call::עובר', 'c10_first_email::עומד', 'c10_mentor_safety::שהוא', 'c10_port_after::מעריך', 'c10_shelf_empty::אומרת', 'c10_shelf_empty::יודעת', 'c10_shelf_empty::לוקחת', 'c10_shelf_empty::מבינה', 'c10_worker_boxes::יכול', 'c10_worker_boxes::מבקש', 'c10_worker_boxes::מהנהן', 'c2_guarantee_called::מעדיף', 'c2_guarantee_called::מבקש', 'c2_guarantee_after::אמר', 'c3_sister_payslip::מבינה', 'c3_sister_payslip::מניחה', 'c2_mentor_intro::משלם', 'c3_lisbon_offer::מחפש', 'c3_crew_repays::מחזיר',
    'c2_raise_talk::מבטיח', 'c2_guarantor::משלם', 'c2_washing_machine::נשארה', 'c3_hold_result::יצא', 'c2_parent_car::יכולה', 'c3_first_team::נותנת', 'c3_friend_business::יכול', 'c3_tax_letter::מגיע', 'c3_hold_result::מגיע', 'dream_price::צריך',
    'c16_anchor_cut::אומר', 'c16_anchor_cut::יבין', 'c16_anchor_cut::מבין', 'c16_anchor_cut::מדבר', 'c16_broker::מביא', 'c16_broker::מדברת', 'c16_caprate::אומרת', 'c16_caprate::בוחר', 'c16_chain::מציע', 'c16_flat_lease::נשאר', 'c16_mentor_conc::מבקש', 'c16_tenant_gone::לוקחת', 'c16_tenant_gone::נכנס', 'c16_toronto::חותם', 'c16_bank_reval::מעריך', 'c16_after_late::מבקש', 'c16_after_cut::נשאר']);
  const srcById = [...LATER_EVENTS.flatMap((ev) => textsOf(ev).map((t) => [ev.id, t])), ...LATER_TURNS.map((t) => [t.id, t.text]), ...LATER_ROLES.flatMap((r) => [r.wants, r.limit, r.helps, r.remembers].map((t) => [r.id, t]))];
  const found = [...new Set(srcById.flatMap(([id, t]) => agree(id, t)))];
  eq(found.filter((x) => !THIRD.has(x.split(' (')[0])), [], `B no gendered word stands bare after a character's name, after "אני" in a character's mouth or after "הוא / היא" (${lex.size} words that the game writes in two forms; ${srcById.length} source strings)`);
  eq([...THIRD].filter((x) => !found.some((f) => f.split(' (')[0] === x)), [], 'B the reviewed list of third parties has no stale entry');
  eq([agree('x', '{name:friend} חתם על הדירה').length, agree('x', '{name:friend} לא שילמה').length, agree('x', '"אני לא יודע איך לתקן"').length, agree('x', 'ואז היא אומרת').length, agree('x', '{name:friend} {g.friend:חתם|חתמה}, ואני {g.friend:יודע|יודעת}').length], [1, 1, 1, 1, 0], 'B the agreement lint is alive: a bare verb after a name, after "אני" and after "היא" is caught, a token is not');
  const npcWords = raw.flatMap((t) => tokens(t).filter(([k, body]) => k === 'g' && /^(הוא|היא) /.test(body)).map(() => t.slice(0, 50)));
  eq(npcWords, [], 'B "הוא …|היא …" is never written with the player\'s token');
}

/* ------------------------------------------------------------------ C. every choice through the real month */
const HEALTHY = [];
{
  // a healthy life: employed, no loan, nothing unpaid, and four months of its ordinary outgo in the account
  const healthy = (bg, tpl) => {
    for (let seed = 3; seed < 400; seed++) {
      const st = L.generateOpening(seed, { bg, tpl });
      for (let i = 0; i < 8; i++) L.tick(st, L.POLICIES.steady(st), {});
      if (!st.job || st.job.ending || st.loans.length || st.arrears.balance || st.overdraft.balance || st.arrangement || st.month - st.job.since < 2) continue;
      openCh(st, 3); L.tick(st, L.POLICIES.steady(st), { story: Story.hook });
      const S = st.story; S.current = null; S.pending = []; S.opp.started = 0; S.opp.ended = 0; S.opp.outcome = 'lapsed';
      const want = 4 * L.monthlyOutgo(st), d = want - st.household.cash;
      if (d > 0) { LG.post(st, 'm' + st.month + ':test:topup', 'opening', 'בדיקה', [['A:cash', d], ['Q:test', -d]]); st.household.cash += d; }
      if (st.household.cash < want || !st.job || st.job.ending || sick(st).length) continue;
      return st;
    }
    throw new Error('no healthy life for ' + bg);
  };
  const covered = new Set(), bads = []; let clicks = 0, maxShare = 0, maxWho = '', entries = 0;
  for (const [bg, tpl] of [['rich', 'r1'], ['middle', 'm2'], ['poor', 'p1']]) {
    const base = healthy(bg, tpl); HEALTHY.push(base);
    const outgo = L.monthlyOutgo(base);
    for (const ev of LATER_EVENTS) for (const v of ev.variants || [null]) for (const setup of ['plain', 'set', ...choseNeeds(ev)]) {
      const st0 = clone(base), S0 = st0.story;
      if (Array.isArray(setup)) S0.chose[setup[0]] = setup[1];                                   // a choice offered only after an earlier choice
      if (setup === 'set') { for (const n of needsOf(ev)) { const m = /^flag:(.+)$/.exec(n); if (m) S0.flags[m[1]] = st0.month; }
        for (const c of ev.choices) for (const e of c.effects) if (e.repay) S0.lent[e.repay[0]] = 200000; }
      // a card about the player's shop: a shop that is running (an inert stand-in — nothing is scheduled for it, so the month does not touch it)
      if ((ev.assets || []).includes('@shop')) st0.assets.push({ id: 'shop-t', kind: 'business', status: 'active', name: 'חנות', book: 0, months: 3, price: 0, total: { rev: 0, net: 0, oneOff: 0 }, last: null, history: [], model: {}, loanId: null, since: 0 });
      force(st0, ev.id, v ? v.id : null);
      const card = Story.card(st0, { freeBlocks: L.time.planMonth(st0, L.POLICIES.steady(st0)).free });
      for (const ch of card.choices) {
        if (!ch.enabled) { bads.push(`${bg} ${ev.id}.${ch.id}: not affordable for a healthy life (${ch.why})`); continue; }
        const st = clone(st0), cash0 = st.household.cash; let res = null, paid = 0;
        const hook = (s, ctx) => { res = Story.hook(s, { ...ctx, pay: (tag, memo, amount, account) => { if (/[{}|]/.test(memo)) bads.push(ev.id + ' memo ' + memo); paid += amount; return ctx.pay(tag, memo, amount, account); },
          receive: (tag, memo, amount, account) => { if (/[{}|]/.test(memo)) bads.push(ev.id + ' memo ' + memo); return ctx.receive(tag, memo, amount, account); } }); };
        L.tick(st, { ...L.POLICIES.steady(st), event: { id: ev.id, choice: ch.id } }, { story: hook });
        const answered = res && res.events.find((e) => e.type === 'answered' && e.id === ev.id);
        if (!answered) { if (!(res && res.events.some((e) => e.type === 'withdrawn'))) bads.push(`${bg} ${ev.id}.${ch.id}: not answered`); continue; }
        if (answered.choice !== ch.id || answered.auto) bads.push(`${bg} ${ev.id}.${ch.id}: answered ${answered.choice}`);
        covered.add(ev.id + '.' + ch.id); clicks++;
        // the ledger: every story entry of the month is balanced, the books close, the account is what the ledger says
        const mine = LG.entriesOf(st, st.month).filter((e) => e.kind === 'story'); entries += mine.length;
        if (mine.some((e) => e.lines.reduce((s, l) => s + l[1], 0) !== 0)) bads.push(ev.id + '.' + ch.id + ' unbalanced entry');
        if (LG.trialBalance(st) !== 0 || LG.balance(st, 'A:cash') !== st.household.cash) bads.push(ev.id + '.' + ch.id + ' books');
        const p = sick(st); if (p.length) bads.push(ev.id + '.' + ch.id + ' ' + p[0]);
        // one click never breaks a healthy life: at most half of what was in the account, and three ordinary months later nothing is unpaid
        if (paid * 2 > cash0) bads.push(`${bg} ${ev.id}.${ch.id}: one click takes ${paid} of ${cash0}`);
        if (paid / cash0 > maxShare) { maxShare = paid / cash0; maxWho = bg + ' ' + ev.id + '.' + ch.id; }
        for (let i = 0; i < 3 && st.status === 'active'; i++) L.tick(st, L.POLICIES.steady(st), { story: Story.hook });
        if (st.status !== 'active' || st.arrangement || st.arrears.balance > 0 || st.household.cash < outgo) bads.push(`${bg} ${ev.id}.${ch.id}: three months later — arrangement ${!!st.arrangement}, unpaid ${st.arrears.balance}, cash ${st.household.cash} (< one month ${outgo})`);
        const q = sick(st); if (q.length) bads.push(ev.id + '.' + ch.id + ' later: ' + q[0]);
      }
    }
  }
  eq(bads.slice(0, 12), [], `C ${clicks} clicks on three healthy lives (rich, middle, poor): answered, ${entries} balanced ledger entries, the books close, the state stays healthy, nothing unpaid three months later`);
  const allChoices = LATER_EVENTS.filter((e) => !/^c(?:[4789]|1\d|2[012])_/.test(e.id)).flatMap((e) => e.choices.map((c) => e.id + '.' + c.id));
  eq(allChoices.filter((c) => !covered.has(c)), [], `C every choice of every new event was clicked through the real month (${allChoices.length} choices)`);
  ok(maxShare <= 0.5, `C the most one click takes from a healthy life: ${(maxShare * 100).toFixed(1)} % of the account (${maxWho})`);
  console.log(`   healthy lives: outgo ${HEALTHY.map((s) => L.money.fmt(L.monthlyOutgo(s))).join(' / ')} a month · the dearest click ${(maxShare * 100).toFixed(1)} % of four months of outgo (${maxWho})`);
  // a player with an empty account is never pushed into a debt by a card that is not a bill: its default costs nothing
  const broke = clone(HEALTHY[1]); { const d = broke.household.cash; LG.post(broke, 'm' + broke.month + ':test:empty', 'opening', 'בדיקה', [['A:cash', -d], ['Q:test', d]]); broke.household.cash = 0; }
  const forced = [];
  for (const ev of LATER_EVENTS.filter((e) => !e.bill)) for (const v of ev.variants || [null]) {
    const st = clone(broke); force(st, ev.id, v ? v.id : null); st.story.current.shown = st.month - 5; let paid = 0;
    L.tick(st, L.POLICIES.steady(st), { story: (s, ctx) => Story.hook(s, { ...ctx, pay: (t, m, a, acc) => { paid += a; return ctx.pay(t, m, a, acc); } }) });
    if (paid > 0) forced.push(ev.id + '/' + (v && v.id) + ' ' + paid);
  }
  eq(forced, [], 'C an unanswered card never spends money by default (bills apart)');
  const st = clone(broke); force(st, 'c2_phone_rest'); st.story.flags.owes_phone = st.month; st.story.current.shown = st.month - 5;
  L.tick(st, L.POLICIES.steady(st), { story: Story.hook });
  ok(st.story.history.some((h) => h.id === 'c2_phone_rest' && h.auto) && sick(st).length === 0, 'C a bill that is left unanswered is paid by the simulation\'s own rule (account, overdraft, then an unpaid bill), and the state stays consistent');
}

/* ------------------------------------------------------------------ D. follow-ups: fire, branch, expire */
{
  const renter = () => { const st = life(19, { bg: 'middle', tpl: 'm2' }, 3); st.job = { id: 'service', gross: 720000, since: 0, raises: 0, ending: false };
    st.assets.push({ id: 'shop-1', kind: 'business', status: 'active', name: 'חנות', months: 3 }); st.story.shop = { instance: 'x', asset: 'shop-1', state: 'bought', since: 0 }; st.household.cash = 6000000; return st; };
  /** Answer `ch` of `ev`, then let months pass with the given chance draw. → the months after which each card appeared, and what was dropped. */
  function play(ev, ch, uChance, prep) {
    const st = renter(), S = st.story; force(st, ev.id, pickFor(ev, ch));
    for (const n of [...(ch.need || []), ...((ev.when && ev.when.need) || [])]) { const m = /^flag:(.+)$/.exec(n); if (m) S.flags[m[1]] = st.month; }
    for (const e of ch.effects) if (e.repay) S.lent[e.repay[0]] = 200000;
    const m0 = st.month, r = Story.step(st, { u: U({ followUp: uChance }), answer: { id: ev.id, choice: ch.id } });
    if (!r.events.some((e) => e.type === 'answered' && e.choice === ch.id && !e.auto)) return { answered: false };
    if (prep) prep(st);
    const shown = {}, dropped = [], times = {};               // times: a card with `max` > 1 (the phone's payments) comes more than once
    for (let i = 1; i <= 16; i++) { st.month = m0 + i; const x = Story.step(st, { u: U({ followUp: uChance }) });
      for (const e of x.events) { if (e.type === 'card') { shown[e.id] = { at: i, from: e.from, choice: e.choice }; (times[e.id] = times[e.id] || []).push(i); S.current = null; } if (e.type === 'dropped') dropped.push(e.id); } }
    return { answered: true, shown, dropped, times, pending: S.pending.map((p) => p.id), st };
  }
  const pickFor = (ev, ch) => { const n = (ch.need || []).find((x) => x.startsWith('variant:')); return n ? n.slice(8).split(',')[0] : ev.variants ? ev.variants[0].id : null; };
  const bad = []; let fired = 0, alt = 0, none = 0;
  for (const ev of LATER_EVENTS.filter((e) => !/^c(?:[4789]|1\d|2[012])_/.test(e.id))) for (const ch of ev.choices) for (const eff of ch.effects.filter((e) => e.follow)) {      // [life-ch] chapter 4's links: tests/lifesim_ch4.test.mjs
    const f = eff.follow, tag = `${ev.id}.${ch.id} → ${f.id}`;
    if (eff.if && !eff.if.some((c) => c.includes(pickFor(ev, ch)))) continue;                     // scheduled only in another variant: covered by that variant's choice below
    const a = play(ev, ch, 0);
    if (!a.answered) { bad.push(tag + ': the choice could not be answered'); continue; }
    const s = a.shown[f.id];
    if (!s) bad.push(tag + ': never shown (dropped: ' + a.dropped.join(',') + ')');
    else { fired++; if (!a.times[f.id].some((at) => at >= f.after[0] && at <= f.after[1])) bad.push(`${tag}: shown after ${a.times[f.id]} months, window ${f.after}`); if (s.from !== ev.id || s.choice !== ch.id) bad.push(tag + ': does not name the choice that created it'); }
    if (a.pending.includes(f.id)) bad.push(tag + ': still pending after it was shown');
    if (f.chanceBp != null) {
      const b = play(ev, ch, 0.9999);
      if (b.shown[f.id]) bad.push(tag + ': shown although the chance failed');
      if (f.else) { const e = b.shown[f.else.id]; alt++; if (!e) bad.push(tag + ': the other branch ' + f.else.id + ' never came'); else if (e.at < f.else.after[0] || e.at > f.else.after[1] + 1) bad.push(`${tag}: other branch after ${e.at} months, window ${f.else.after}`); }
      else { none++; if (Object.keys(b.shown).some((id) => byId[id] && !byId[id].base) || b.pending.length) bad.push(tag + ': something came although the chance failed and there is no other branch'); }
    }
    // the person of the follow-up left meanwhile: it is dropped and never shown
    const who = (byId[f.id].cast || []).find((p) => p !== 'employer');
    if (who) { const c = play(ev, ch, 0, (st) => { const p = st.story.people[who]; p.present = false; p.left = st.month; });
      if (c.shown[f.id] || !c.dropped.includes(f.id) || c.pending.includes(f.id)) bad.push(tag + ': not dropped when ' + who + ' has left'); }
  }
  eq(bad.slice(0, 12), [], `D ${fired} follow-up links: each fires inside its window and names the event and the choice that created it; ${alt} take the other branch when the chance fails, ${none} leave nothing behind; a follow-up whose person has left is dropped`);
  // a condition that no longer holds: the follow-up waits DROP_GRACE months and is dropped (the debt to the friend was settled another way)
  const c = play(byId.c2_trip_on_card, byId.c2_trip_on_card.choices.find((x) => x.id === 'card'), 0, (st) => { delete st.story.flags.owes_friend; });
  ok(!c.shown.c2_trip_owed && c.dropped.includes('c2_trip_owed') && !c.pending.length, 'D a follow-up whose own condition stopped holding is dropped after the grace months, never shown');
  // the job ended: a follow-up of that employer is dropped
  const d = play(byId.c2_team_trial, byId.c2_team_trial.choices[0], 0, (st) => { st.job = null; });
  ok(!d.shown.c2_trial_result && d.dropped.includes('c2_trial_result'), 'D a follow-up of an employer is dropped when that job has ended');
  // a shop that was closed: its follow-up is dropped
  const e = play(byId.c3_bulk_deal, byId.c3_bulk_deal.choices[0], 0, (st) => { st.assets[st.assets.length - 1].status = 'closed'; });
  ok(!e.shown.c3_bulk_result && e.dropped.includes('c3_bulk_result'), 'D a follow-up about the shop is dropped when the shop was closed');
  // chains end: no follow-up can schedule itself, directly or through others
  const next = (id) => byId[id].choices.flatMap((ch) => follows(ch).map((t) => t.id));
  const loops = []; const walk = (id, path) => { if (path.includes(id)) { loops.push([...path, id].join('>')); return; } for (const n of next(id)) walk(n, [...path, id]); };
  for (const ev of BASES) walk(ev.id, []);
  eq(loops, [], 'D no chain of follow-ups returns to a card it already showed');
  // money that was lent comes back only through a card that exists: every lend key has a repay or a write-off downstream
  const keys = new Set(LATER_EVENTS.flatMap((ev) => ev.choices.flatMap((ch) => ch.effects.filter((x) => x.lend).map((x) => x.lend[0]))));
  const closes = new Set(LATER_EVENTS.flatMap((ev) => ev.choices.flatMap((ch) => ch.effects.flatMap((x) => (x.repay ? [x.repay[0]] : x.writeoff ? [x.writeoff] : [])))));
  eq([...keys].filter((k) => !closes.has(k)), [], 'D every loan a card gives can be repaid or written off by a later card (' + [...keys].join(', ') + ')');
}

/* ------------------------------------------------------------------ E. the gates and determinism */
{
  const lcg = (seed) => { let s = (seed >>> 0) || 1; return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }; };
  const run = (seed, { rules = LATER_RULES, ch = 1, months = 48, bg, gender } = {}) => {
    const st = L.generateOpening(seed, { bg, gender, rules }); if (ch > 1) openCh(st, ch);
    const rnd = lcg(seed * 7919 + 13), cards = [];
    for (let i = 0; i < months && st.status === 'active'; i++) {
      const c = L.POLICIES.steady(st), card = Story.card(st, { freeBlocks: L.time.planMonth(st, c).free });
      if (card && rnd() < 0.85) { const en = card.choices.filter((x) => x.enabled); if (en.length) c.event = { id: card.id, choice: en[Math.floor(rnd() * en.length)].id }; }
      L.tick(st, c, { story: (s, ctx) => { const r = Story.hook(s, ctx); for (const e of r.events) if (e.type === 'card' || e.type === 'turn') cards.push({ id: e.id, type: e.type, ch: s.world.chapter, m: s.month }); } });
    }
    return { st, cards };
  };
  // determinism: the same seed, the same answers → the same life, byte for byte
  for (const seed of [2, 77, 4242]) { const a = run(seed, { ch: 2, months: 60 }), b = run(seed, { ch: 2, months: 60 }); ok(JSON.stringify(a.st) === JSON.stringify(b.st) && JSON.stringify(a.cards) === JSON.stringify(b.cards), `E seed ${seed}: two runs give the same state and the same cards`); }
  ok(JSON.stringify(run(5, { ch: 2 }).cards) !== JSON.stringify(run(6, { ch: 2 }).cards), 'E another seed tells another story');
  // the rules gate: a life on older rules, even in chapter 3, never sees a later card, a later turn or the second parent
  const laterTurn = new Set(LATER_TURNS.map((t) => t.id)); let oldBad = 0, oldCards = 0;
  for (let seed = 1; seed <= 40; seed++) { const r = run(seed, { rules: Math.min(4, LATER_RULES - 1), ch: 3 }); oldCards += r.cards.length;
    if (r.cards.some((c) => byId[c.id] || laterTurn.has(c.id)) || r.st.story.people.parentb || Object.keys(r.st.story.seen).some((id) => byId[id]) || Story.peopleView(r.st).length !== ROLES.length) oldBad++; }
  ok(oldBad === 0 && oldCards > 200, `E 40 lives on rules ${Math.min(4, LATER_RULES - 1)} played in chapter 3: no later card, no later turn, six people (${oldCards} cards and turns, all from the old lists)`);
  ok(Story.laterOn({ rules: LATER_RULES }) && !Story.laterOn({ rules: LATER_RULES - 1 }) && !Story.laterOn({}), 'E the gate is the rules number of the life');
  { const fresh = L.generateOpening(11); eq([!!RULES[LATER_RULES], fresh.rules >= LATER_RULES, Story.laterOn(fresh), L.problems(fresh)], [true, true, true, []], 'E the story is live: RULES[' + LATER_RULES + '] exists, a new life is on it with nothing set by hand, and it is a healthy state'); }
  // the same older life is byte-identical whether the later lists exist or not: its pool is EVENTS, in the same order
  { const a = run(9, { rules: 4, ch: 3 }); const ids = new Set(EVENTS.map((e) => e.id)), sig = new Set(SIGNAL_EVENTS.map((e) => e.id)), turns = new Set(TURNS.map((t) => t.id));
    ok(a.cards.every((c) => ids.has(c.id) || sig.has(c.id) || turns.has(c.id)), 'E every card of an older life comes from EVENTS / SIGNAL_EVENTS / TURNS'); }
  // the chapter gate
  let wrong = 0, n1 = 0, n2 = 0, n3 = 0; const shownIds = new Set();
  const gateOf = (id) => Number(/chapter>=(\d+)/.exec(byId[id].when.need.join(' '))[1]);
  for (let seed = 1; seed <= 36; seed++) {
    const ch = 1 + (seed % 3), r = run(seed, { ch, months: 54, bg: BGS[seed % 3], gender: FORMS[seed % 3] });
    for (const c of r.cards) { if (!byId[c.id]) continue; shownIds.add(c.id); if (byId[c.id].base && c.ch < gateOf(c.id)) wrong++; if (byId[c.id].base) { if (c.ch === 1) n1++; else if (c.ch === 2) n2++; else n3++; } }
  }
  ok(wrong === 0 && n1 === 0 && n2 > 20 && n3 > 20, `E no base card before its chapter: ${n1} in chapter 1, ${n2} in chapter 2, ${n3} in chapter 3 (36 lives × 54 months)`);
  { const st = life(8, {}, 1); const S = st.story;
    ok(BASES.every((ev) => !ev.when.need.every((c) => Story.test(c, st, S, {}))), 'E in chapter 1 no later base card is eligible, whatever else is true');
    openCh(st, 2); ok(BASE3.every((ev) => !Story.test(ev.when.need[0], st, S, {})) && BASE2.every((ev) => Story.test(ev.when.need[0], st, S, {})), 'E chapter 2 opens the chapter-2 cards and none of chapter 3'); }
  console.log(`   later cards met in those lives: ${shownIds.size} of ${LATER_EVENTS.length} different cards`);
  // the dream gate: each beat has exactly one variant for every dream
  const beats = DREAM_THREAD.filter((e) => (e.variants || []).length && e.variants.every((v) => (v.need || []).length === 1 && v.need[0] === 'dream:' + v.id));
  eq([DREAM_THREAD.length, beats.length], [5, 4], 'E the dream thread: five beats, four of them told per dream');
  const miss = [];
  for (const d of DREAMS) { const st = life(4, { dream: d.id }, 3); for (const ev of beats) { const fit = ev.variants.filter((v) => v.need.every((n) => Story.test(n, st, st.story, {}))); if (fit.length !== 1 || fit[0].id !== d.id) miss.push(ev.id + '/' + d.id); } }
  eq(miss, [], 'E every dream has its own variant in every dream beat, and only that one fits');
  // the fifth beat (the first step, half a year later) is told by the cushion the player has: for every dream, with and without it, exactly one variant
  { const one = [];
    for (const d of DREAMS) for (const rich of [true, false]) { const st = life(4, { dream: d.id }, 3); st.household.cash = rich ? 9000000 : 0;
      const fit = byId.dream_first_step.variants.filter((v) => v.need.every((n) => Story.test(n, st, st.story, {}))).map((v) => v.id);
      const want = (d.id === 'home' || d.id === 'parents' ? d.id + '_' : '') + (rich ? 'ahead' : 'behind'); if (fit.length !== 1 || fit[0] !== want) one.push(d.id + '/' + rich + ': ' + fit.join(',')); }
    eq(one, [], 'E dream_first_step: one variant for every dream, with a cushion and without (the home dream and the parents dream have their own words)'); }
  ok(DREAM_THREAD.some((e) => e.when && e.when.need.includes('chapter>=2')) && DREAM_THREAD.some((e) => e.when && e.when.need.includes('chapter>=3')), 'E the dream comes back in chapter 2 and again in chapter 3');
  ok(!DREAM_THREAD.some((e) => e.choices.some((c) => c.effects.some((x) => x.rel && x.rel[1] < 0 || x.trust && x.trust[1] < 0))), 'E keeping a dream or changing it costs nobody\'s trust');
}

/* ------------------------------------------------------------------ F. a pitch is never a strategy */
{
  const pitches = LATER_EVENTS.filter((e) => e.pitch), rows = [];
  eq(pitches.map((e) => e.id).sort(), ['c2_signals_result', 'c3_shortcut_result'], 'F two pitch results: the signals group and the fund');
  const expect = {};
  for (const res of pitches) for (const ev of LATER_EVENTS) for (const ch of ev.choices) {
    if (!follows(ch).some((t) => t.id === res.id)) continue;
    const put = ch.effects.find((e) => e.out && e.out[0] === 'risk'); if (!put) { ok(false, 'F ' + ev.id + '.' + ch.id + ' leads to a pitch result without putting money at risk'); continue; }
    const stake = ch.effects.filter((e) => e.out && e.out[0] === 'risk').reduce((n, e) => n + ev.amounts[e.out[1]], 0);   // a fee AND a deposit both count
    const st = life(3, {}, 3); st.story.chose[ev.id] = ch.id; st.story.flags.in_fund = 0;
    const fit = res.variants.filter((v) => (v.need || []).every((n) => Story.test(n, st, st.story, {})));
    const W = fit.reduce((s, v) => s + (v.w || 1), 0), ev1 = fit.reduce((s, v) => s + (v.w || 1) * v.amounts.back, 0) / W, lose = fit.filter((v) => v.amounts.back < stake).reduce((s, v) => s + (v.w || 1), 0) / W;
    const best = Math.max(...fit.map((v) => v.amounts.back));
    expect[ev.id + '.' + ch.id] = [stake, Math.round(ev1)];
    rows.push(`${ev.id}.${ch.id}: ₪${stake} → expected ₪${Math.round(ev1)} (${Math.round(100 * ev1 / stake)} %), loses in ${Math.round(100 * lose)} % of lives, best ₪${best}`);
    ok(fit.length >= 3 && ev1 <= stake * 0.4 && lose >= 0.8 && best <= stake * 1.3, `F ${ev.id}.${ch.id}: the expected return is at most 40 % of what was put in, at least four lives in five lose, and the best case is small`);
    ok(/להפסיד|להיעלם|מפסידים/.test(ch.later || ''), `F ${ev.id}.${ch.id}: the card says before the click that the money can be lost`);
    ok(fit.some((v) => v.amounts.back === 0), `F ${ev.id}.${ch.id}: losing everything is one of the results`);
  }
  for (const r of rows) console.log('   ' + r);
  eq(expect, { 'c2_rival_signals.join': [1200, 267], 'c3_rival_shortcut.big': [5000, 1410], 'c3_rival_shortcut.small': [1000, 282], 'c3_shortcut_papers.small': [1000, 282] }, 'F the expected values of the four ways into a pitch are what the documentation says');
  // every way in to a pitch has a way to ask first, and a way to say no that costs nothing
  for (const id of ['c2_rival_signals', 'c3_rival_shortcut']) ok(byId[id].choices.some((c) => c.kind === 'check') && byId[id].choices.some((c) => c.kind === 'decline' && !c.effects.some((e) => e.out || e.rel || e.trust)), `F ${id}: a way to check first, and a "no" that costs nothing — not even closeness`);
  ok(!LATER_EVENTS.some((e) => e.choices.some((c) => c.effects.some((x) => x.in && x.in[0] === 'risk') && !e.pitch)), 'F money comes back from a pitch only through its result card');
  ok(byId.c2_signals_again.choices.every((c) => !c.effects.some((e) => e.in)), 'F staying for a second round returns nothing');
}

/* ------------------------------------------------------------------ G. the arcs */
{
  const PEOPLE = ['family', 'parentb', 'friend', 'mentor', 'rival'];
  eq(PEOPLE.map((p) => LATER_TURNS.filter((t) => t.person === p).length), [3, 3, 3, 3, 3], 'G three more developments for each of family, the other parent, friend, mentor, rival');
  const allT = [...TURNS, ...LATER_TURNS];
  ok(new Set(allT.map((t) => t.id)).size === allT.length && LATER_TURNS.every((t) => !byId[t.id]), 'G turn ids are unique and are not event ids');
  const MONEY = ['out', 'in', 'lend', 'repay', 'invest', 'payout', 'dividend', 'writeoff', 'time', 'energy', 'follow', 'leave'];
  ok(LATER_TURNS.every((t) => t.effects.every((e) => !MONEY.some((k) => k in e))), 'G a turn never moves money, time or energy, and nobody leaves');
  ok(LATER_TURNS.every((t) => t.need.some((c) => /(^|\|)!?(mem|memCount|trust|rel):/.test(c))), 'G every turn depends on what the player did with that person');
  const warm = (t) => t.effects.some((e) => (e.rel && e.rel[1] > 0) || (e.trust && e.trust[1] > 0)), cost = (t) => t.effects.some((e) => (e.rel && e.rel[1] < 0) || (e.trust && e.trust[1] < 0)) || /quiet|cold|wary|distant/.test(JSON.stringify(t.effects));
  eq(PEOPLE.map((p) => [LATER_TURNS.some((t) => t.person === p && warm(t)), LATER_TURNS.some((t) => t.person === p && cost(t))]), PEOPLE.map(() => [true, true]), 'G every arc has a warm payoff and a cost');
  // every memory tag a turn waits for is written by some choice (old or new): no beat is unreachable
  const written = new Set([...EVENTS, ...SIGNAL_EVENTS, ...LATER_EVENTS].flatMap((ev) => ev.choices.flatMap((c) => c.effects.filter((e) => e.mem).map((e) => e.mem.join(':')))));
  const waits = LATER_TURNS.flatMap((t) => t.need.flatMap((c) => c.split('|')).map((a) => /^!?(?:mem|memCount):([a-z]+):([a-z_]+)/.exec(a)).filter(Boolean).map((m) => [t.id, m[1] + ':' + m[2]]));
  eq(waits.filter(([, tag]) => !written.has(tag)), [], 'G every memory a turn waits for is written by some choice');
  // each turn fires from its memory, once, and not without it
  const fire = [];
  for (const t of LATER_TURNS) {
    const st = life(21, {}, 3), S = st.story; for (const id of allT.map((x) => x.id)) if (id !== t.id) S.turns[id] = 0;
    const before = Story.step(st, { u: U() }); if (before.events.some((e) => e.type === 'turn')) fire.push(t.id + ' fires with no memory');
    for (const c of t.need) { const a = c.split('|')[0]; let m;
      if ((m = /^mem:([a-z]+):([a-z_]+)$/.exec(a))) S.people[m[1]].memory.push({ m: 0, tag: m[2] });
      else if ((m = /^memCount:([a-z]+):([a-z_]+)>=(\d+)$/.exec(a))) for (let i = 0; i < Number(m[3]); i++) S.people[m[1]].memory.push({ m: 0, tag: m[2] });
      else if ((m = /^(trust|rel):([a-z]+)>=(\d)$/.exec(a))) S.people[m[2]][m[1] === 'rel' ? 'closeness' : 'trust'] = Number(m[3]);
      else if (!/^chapter>=/.test(a)) fire.push(t.id + ' unknown need ' + a); }
    const p = S.people[t.person], t0 = p.trust, c0 = p.closeness; st.month += 1;
    const r = Story.step(st, { u: U() });
    if (!r.events.some((e) => e.type === 'turn' && e.id === t.id)) fire.push(t.id + ' does not fire');
    for (const e of t.effects) { if (e.trust && p.trust !== Math.max(0, Math.min(5, t0 + e.trust[1]))) fire.push(t.id + ' trust'); if (e.rel && p.closeness !== Math.max(0, Math.min(5, c0 + e.rel[1]))) fire.push(t.id + ' closeness'); if (e.flag && S.flags[e.flag] == null) fire.push(t.id + ' flag'); }
    st.month += 1; if (Story.step(st, { u: U() }).events.some((e) => e.type === 'turn' && e.id === t.id)) fire.push(t.id + ' fires twice');
    const old = clone(st); old.rules = LATER_RULES - 1; delete old.story.turns[t.id]; old.month += 1;
    if (Story.step(old, { u: U() }).events.some((e) => e.type === 'turn' && e.id === t.id)) fire.push(t.id + ' fires on older rules');
  }
  eq(fire, [], 'G each of the 15 turns fires once from its own memory, changes what it says it changes, and never on older rules');
  // an arc end to end, through the engine: the loan to the other parent comes back, and the parent tells their own story
  { const st = life(23, {}, 2), S = st.story, steps = [];
    const turn = (answer) => { st.month += 1; const r = Story.step(st, { u: U(), answer }); steps.push(...r.events.map((e) => e.type + ':' + e.id)); return r; };
    force(st, 'c2_parent_car', 'm'); st.household.cash = 3000000; turn({ id: 'c2_parent_car', choice: 'lend' });
    ok(S.lent.parentb === 140000 && S.people.parentb.memory.some((x) => x.tag === 'lent'), 'G arc: the loan to the other parent is remembered as owed');
    for (let i = 0; i < 6 && !S.current; i++) turn();
    ok(S.current && S.current.id === 'c2_parent_repays' && S.current.from === 'c2_parent_car', 'G arc: months later the same parent comes with the envelope');
    const r = turn({ id: 'c2_parent_repays', choice: 'note' });
    ok(r.effects.some((e) => e.type === 'receive' && e.amount === 140000 && e.account === 'I:story:repaid') && S.lent.parentb === 0 && S.flags.kept_note != null, 'G arc: the whole sum returns as a ledger receipt, and nothing is owed');
    for (let i = 0; i < 3; i++) turn();
    ok(steps.includes('turn:parentb_first_loan') && S.flags.parentb_story != null, 'G arc: and then the parent tells, for the first time, about a first loan — the warm payoff of a loan that was given');
    ok(/יום לפני/.test(Story.turnText(st, 'parentb_first_loan')), 'G arc: the turn\'s words answer the note that came a day early'); }
  // the cost side: an unpaid debt to the friend is not money any more, it is trust
  { const st = life(29, {}, 2), S = st.story, t0 = S.people.friend.trust; const turn = (answer) => { st.month += 1; return Story.step(st, { u: U(), answer }); };
    force(st, 'c2_trip_on_card'); turn({ id: 'c2_trip_on_card', choice: 'card' }); while (!S.current) turn();
    turn({ id: 'c2_trip_owed', choice: 'wait' }); while (!S.current) turn(); const r = turn({ id: 'c2_trip_rest', choice: 'cant' });
    let fired = false; for (let i = 0; i < 10; i++) if (turn().events.some((e) => e.id === 'friend_keeps_score')) fired = true;
    ok(r.effects.every((e) => e.type !== 'pay') && fired && S.people.friend.trust <= t0 - 2 && S.flags.owes_friend != null, 'G cost: a trip left unpaid costs no money and three steps of the friend\'s trust — and the friend stops fronting'); }
}

/* ------------------------------------------------------------------ H. 90 lives × 60 months */
{
  const lcg = (seed) => { let s = (seed >>> 0) || 1; return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }; };
  const N = Number(process.env.STORY23_SEEDS) || 90, MONTHS = 60;
  let problems = [], cardsN = 0, laterN = 0, hardN = 0, quiet = 0, months = 0, rngDiff = 0, turnsN = 0; const seen = new Set(), tones = { good: 0, neutral: 0, hard: 0 };
  for (let seed = 1; seed <= N; seed++) {
    const opts = { bg: BGS[seed % 3], gender: FORMS[seed % 3] };
    const st = L.generateOpening(seed, opts); const rnd = lcg(seed * 104729 + 7);
    const twin = seed % 6 === 0 ? (() => { return L.generateOpening(seed, opts); })() : null;
    for (let i = 0; i < MONTHS && st.status === 'active'; i++) {
      if (i === 10 && st.world.chapter < 2) openCh(st, 2); if (i === 30 && st.world.chapter < 3) openCh(st, 3);
      if (twin) { if (i === 10 && twin.world.chapter < 2) openCh(twin, 2); if (i === 30 && twin.world.chapter < 3) openCh(twin, 3); }
      const c = L.POLICIES.steady(st), card = Story.card(st, { freeBlocks: L.time.planMonth(st, c).free });
      if (card && rnd() < 0.85) { const en = card.choices.filter((x) => x.enabled); if (en.length) c.event = { id: card.id, choice: en[Math.floor(rnd() * en.length)].id }; }
      let res = null; L.tick(st, c, { story: (s, ctx) => { res = Story.hook(s, { ...ctx, pay: (t, memo, a, acc) => { if (/[{}|]/.test(memo)) problems.push('memo ' + memo); return ctx.pay(t, memo, a, acc); } }); } });
      months++;
      if (res) { const cd = res.events.find((e) => e.type === 'card'); if (cd) { cardsN++; const ev = Story.eventById(cd.id); tones[ev.tone]++; if (byId[cd.id]) { laterN++; seen.add(cd.id); } } else if (!res.events.some((e) => e.type === 'waiting')) quiet++;
        turnsN += res.events.filter((e) => e.type === 'turn' && LATER_TURNS.some((t) => t.id === e.id)).length; }
      const p = sick(st); if (p.length) { problems.push(seed + '@' + st.month + ' ' + p[0]); break; }
      if (st.story.current) { const k = Story.card(st, { form: opts.gender }); if (/[{}|]/.test(k.context + k.title + k.choices.map((x) => x.label + (x.later || '')).join(''))) problems.push('token ' + k.id); if (opts.gender !== 'n' && /[א-ת]\/[א-ת]/.test(k.context)) problems.push('slash ' + k.id); }
      if (twin) { L.tick(twin, L.POLICIES.steady(twin), {}); }
    }
    if (twin && JSON.stringify(st.rng) !== JSON.stringify(twin.rng) && st.month === twin.month) {
      // the story may change what the player has (and so what the simulation does with it), never the economy's own draws
      for (const k of ['macro', 'story']) if (st.rng[k] !== twin.rng[k]) rngDiff++;
    }
  }
  eq(problems.slice(0, 8), [], `H ${N} lives × ${MONTHS} months on the later rules, three backgrounds, three forms, random answers: healthy every month, every memo and every card rendered`);
  ok(rngDiff === 0, 'H the economy stream and the story stream stand where they stand in the same life without the story');
  ok(laterN > N && seen.size >= LATER_EVENTS.filter((e) => !/^c(?:[4789]|1\d|2[012])_/.test(e.id)).length * 0.75, `H the later cards are met: ${laterN} showings, ${seen.size} of ${LATER_EVENTS.length} different cards (the rest need a shop, low energy or an overdraft)`);
  ok(tones.hard * 3 <= cardsN, `H tone as lived: ${tones.good} good, ${tones.neutral} neutral, ${tones.hard} hard cards`);
  ok(quiet * 100 >= months * 25, `H quiet months: ${Math.round(100 * quiet / months)} % of ${months}`);
  console.log(`   ${cardsN} cards in ${months} months (${laterN} from the later chapters, ${turnsN} later turns) · never met: ${LATER_EVENTS.map((e) => e.id).filter((id) => !seen.has(id)).join(' ') || '—'}`);
}

/* ------------------------------------------------------------------ I. the review of the layer: every finding that can be tested */
{
  const turn = (st, answer, u = {}) => { st.month += 1; return Story.step(st, { u: U(u), answer }); };
  /** Let months pass until the named card is on the table (at most `max` months). → the rendered card, or null. */
  const until = (st, id, u = {}, max = 14) => { for (let i = 0; i < max; i++) { if (st.story.current && st.story.current.id === id) return Story.card(st); if (st.story.current) st.story.current = null; turn(st, null, u); } return st.story.current && st.story.current.id === id ? Story.card(st) : null; };
  const rich = (st) => { st.household.cash = 6000000; return st; };
  const textOf = (ev) => textsOf(ev).join('\n');
  const paid = (r) => r.effects.filter((e) => e.type === 'pay').reduce((n, e) => n + e.amount, 0), got = (r) => r.effects.filter((e) => e.type === 'receive').reduce((n, e) => n + e.amount, 0);

  // ---- 1. what the rival says after the fund is about the FUND, not about the chapter-2 signals group
  { const st = rich(life(41, {}, 2)), S = st.story;
    force(st, 'c2_rival_signals'); turn(st, { id: 'c2_rival_signals', choice: 'join' });
    ok(S.people.rival.memory.some((x) => x.tag === 'joined_signals') && !S.people.rival.memory.some((x) => x.tag === 'joined_fund') && S.flags.was_in_fund == null, 'I rival: the signals group has its own memory, and is not "the fund"');
    S.pending = []; S.current = null; openCh(st, 3);
    force(st, 'c3_rival_shortcut', 'here'); turn(st, { id: 'c3_rival_shortcut', choice: 'no' }, { followUp: 0 });
    const c = until(st, 'c3_rival_after');
    ok(c && c.variant === 'out' && /רק ממך שמעתי שאלות/.test(c.context) && !/הכסף שלך/.test(c.context), 'I rival: joined the signals group in chapter 2, refused the fund in chapter 3 → the rival does NOT say "your money"'); }
  const fund = (choice, uVariant) => { const st = rich(life(43, {}, 3)); force(st, 'c3_rival_shortcut', 'here'); turn(st, { id: 'c3_rival_shortcut', choice });
    const res = until(st, 'c3_shortcut_result', { variant: uVariant }); if (!res) return null; const r = turn(st, { id: 'c3_shortcut_result', choice: 'close' }); return { res, back: got(r), after: until(st, 'c3_rival_after'), st }; };
  { const lost = fund('big', 0), part = fund('small', 0.7), lucky = fund('big', 0.95);
    ok(lost && lost.res.variant === 'frozen_big' && lost.back === 0 && lost.after && lost.after.variant === 'lost' && /את הכסף שלך הכנסתי לשם/.test(lost.after.context), 'I rival: in the fund and lost everything → "I put your money in there too"');
    ok(part && part.res.variant === 'part_small' && part.back === 40000 && part.after && part.after.variant === 'lost', 'I rival: in the fund and got a part back → still the money that was put in');
    ok(lucky && lucky.res.variant === 'lucky_big' && lucky.back === 540000 && lucky.after && lucky.after.variant === 'lucky' && /יצא משם בזמן/.test(lucky.after.context) && !/את הכסף שלך הכנסתי/.test(lucky.after.context), 'I rival: got out with luck → the rival speaks to someone who got out');
    ok(lucky.st.story.flags.was_in_fund != null && lucky.st.story.flags.in_fund == null, 'I rival: "was in the fund" stays for ever; "is in the fund" is cleared by the result');
    const v = byId.c3_rival_after.variants, st = life(3, {}, 3);
    const fits = (flags) => { st.story.flags = flags; return v.filter((x) => x.need.every((n) => Story.test(n, st, st.story, {}))).map((x) => x.id); };
    eq([fits({}), fits({ was_in_fund: 1 }), fits({ was_in_fund: 1, fund_lucky: 1 })], [['out'], ['lost'], ['lucky']], 'I rival: never in / lost / lucky exit — exactly one variant each');
    ok(!JSON.stringify(v).includes('joined') && !needsOf(byId.c3_rival_after).some((n) => /mem:rival/.test(n)), 'I rival: no variant of the call keys on a memory tag that another card could write'); }

  // ---- 2. the home that asked for help: the follow-up's opening line is true in every home
  { const bad = [];
    for (const t of TEMPLATES) for (const v of byId.c3_family_back.variants) { const st = life(5, { bg: t.bg, tpl: t.id }, 3); force(st, 'c3_family_back', v.id); const c = Story.card(st);
      if (/חזר(ה|ו)? לעבוד|חזרה לעבודה|מצא(ה)? עבודה/.test(c.title + ' ' + c.context)) bad.push(t.id + '/' + v.id); }
    eq(bad, [], 'I family: in no home and no variant does c3_family_back say that somebody went back to work (in the established home nobody lost a job)');
    ok(!(byId.c3_family_back.variants || []).some((v) => (v.need || []).some((n) => /tpl:/.test(n))) && /בכוחות עצמו/.test(byId.c3_family_back.context), 'I family: one opening line for all three homes');
    // a loan to the home does not always come back whole on the date
    const st = rich(life(47, { bg: 'middle', tpl: 'm2' }, 3)), S = st.story; force(st, 'c3_family_needs_help', 'm'); turn(st, { id: 'c3_family_needs_help', choice: 'lend' });
    const c = until(st, 'c3_family_back', { variant: 0.9 });
    ok(c && c.variant === 'lent_half' && S.lent.home === 350000, 'I family: two times in five the loan comes back as a half and a new date');
    const r = turn(st, { id: 'c3_family_back', choice: 'wait' }); const rest = until(st, 'c3_family_rest');
    const r2 = rest ? turn(st, { id: 'c3_family_rest', choice: 'ok' }) : null;
    ok(got(r) === 175000 && rest && r2 && got(r2) === 175000 && S.lent.home === 0, 'I family: the second half comes with its own card, three to five months later'); }

  // ---- 3. money: instalments are instalments, a fee is gone, a debt is not erased
  { const wm = byId.c2_washing_machine, pay = wm.choices.find((c) => c.id === 'payments');
    ok(wm.amounts.pay * 3 === wm.amounts.total && wm.amounts.total > wm.amounts.new && /\{amt:total\}/.test(pay.later) && /\{amt:new\}/.test(pay.later) && /\{amt:pay\}/.test(pay.later), 'I machine: three equal payments, their total printed beside the cash price before the click');
    const st = rich(life(51, {}, 2)), S = st.story; let total = 0; force(st, 'c2_washing_machine'); total += paid(turn(st, { id: 'c2_washing_machine', choice: 'payments' }));
    const a = until(st, 'c2_machine_rest', {}, 2), ma = st.month; total += paid(turn(st, { id: 'c2_machine_rest', choice: 'pay' }));
    const b = until(st, 'c2_machine_last', {}, 2); total += paid(turn(st, { id: 'c2_machine_last', choice: 'pay' }));
    ok(a && b && st.month - ma <= 2 && total === wm.amounts.total * 100 && S.flags.owes_machine == null && !S.pending.length, `I machine: the engine collects exactly the stated total (${L.money.fmt(total)}) in three monthly payments, and then nothing is owed`);
    // selling a used machine pays PART of what is owed: the difference still leaves the account
    const st2 = rich(life(51, {}, 2)); force(st2, 'c2_washing_machine'); turn(st2, { id: 'c2_washing_machine', choice: 'payments' }); until(st2, 'c2_machine_rest', {}, 2);
    const r = turn(st2, { id: 'c2_machine_rest', choice: 'sell' }); for (let i = 0; i < 5; i++) turn(st2);
    ok(paid(r) === byId.c2_machine_rest.amounts.loss * 100 && paid(r) > 0 && st2.story.flags.owes_machine == null && st2.story.seen.c2_machine_last == null, 'I machine: selling it costs the difference, and the last payment never comes');
    ok(!LATER_EVENTS.some((e) => /להחזיר את המכונה|להחזיר (אותה|אותו) לחנות/.test(textOf(e))), 'I machine: no card says that a used machine can be returned to the shop'); }
  { const ph = byId.c2_phone_payments, rest = byId.c2_phone_rest, pay = ph.choices.find((c) => c.id === 'pay4');
    ok(ph.amounts.pay * 4 === ph.amounts.total && rest.amounts.pay === ph.amounts.pay && rest.max === 3 && /\{amt:total\}/.test(pay.later) && pay.effects.filter((e) => e.follow && e.follow.id === 'c2_phone_rest').length === 3, 'I phone: four equal payments — one on the card and three bill cards');
    const st = rich(life(53, {}, 2)), S = st.story; let total = paid((force(st, 'c2_phone_payments'), turn(st, { id: 'c2_phone_payments', choice: 'pay4' }))); const seen = [], m0 = st.month;
    for (let i = 0; i < 3; i++) { const c = until(st, 'c2_phone_rest', {}, 2); seen.push(c ? c.variant + '@' + (st.month - m0) : null); total += paid(turn(st, { id: 'c2_phone_rest', choice: 'pay' })); }
    eq(seen, ['p2@1', 'p3@2', 'p4@3'], 'I phone: payments 2, 3 and 4 come one month apart');
    ok(total === ph.amounts.total * 100 && S.flags.owes_phone == null && !S.pending.length && Story.problems(st).length === 0, `I phone: four payments of ${L.money.fmt(ph.amounts.pay * 100)} make ${L.money.fmt(total)}, the price on the sticker, and the debt is closed`);
    const st2 = rich(life(53, {}, 2)); force(st2, 'c2_phone_payments'); turn(st2, { id: 'c2_phone_payments', choice: 'pay4' }); until(st2, 'c2_phone_rest', {}, 2); turn(st2, { id: 'c2_phone_rest', choice: 'pay' });
    const c3 = until(st2, 'c2_phone_rest', {}, 2), r = turn(st2, { id: 'c2_phone_rest', choice: 'sell' }); let more = 0; for (let i = 0; i < 6; i++) more += paid(turn(st2));
    ok(c3.variant === 'p3' && paid(r) === 30000 && more === 0 && st2.story.flags.owes_phone == null && Story.problems(st2).length === 0, 'I phone: sold before the third payment → the difference is paid, and no further payment is charged'); }
  { const chain = ['c2_rival_signals', 'c2_signals_result', 'c2_signals_again'].map((id) => byId[id]), txt = chain.map(textOf).join('\n');
    ok(!/חזרו אליך|למשוך|לעוד סיבוב|סיבוב שני|להשאיר את הכסף|מחזיר את עצמו|דמי כניסה|איתות/.test(txt), 'I signals: nothing says that the fee comes back, can be withdrawn or stays in for another round');
    ok(/דמי המנוי לא חוזרים/.test(byId.c2_rival_signals.choices[0].later) && /שולמו והלכו/.test(byId.c2_signals_result.context), 'I signals: the card says before the click, and again after, that the subscription fee is gone');
    const st = rich(life(57, {}, 2)); force(st, 'c2_rival_signals'); const r = turn(st, { id: 'c2_rival_signals', choice: 'join' });
    ok(paid(r) === 120000 && r.effects.filter((e) => e.type === 'pay').map((e) => e.amount).sort((a, b) => a - b).join() === '40000,80000', 'I signals: two payments leave the account — the fee, and the deposit into the player\'s own trading account');
    const res = until(st, 'c2_signals_result', { variant: 0.99 }), r2 = turn(st, { id: 'c2_signals_result', choice: 'again' });
    ok(res.variant === 'lucky' && got(r2) === 0 && paid(r2) === 40000, 'I signals: staying another month means paying the fee again, and takes nothing out');
    ok(chain.every((e) => e.choices.every((c) => !c.effects.some((x) => x.in && x.in[1] === 'fee'))), 'I signals: no effect ever returns the fee'); }
  { // setting money aside is real: it leaves the account, and half a year later the same sum is back
    const st = rich(life(59, {}, 2)), S = st.story; force(st, 'c2_pay_yourself'); const r = turn(st, { id: 'c2_pay_yourself', choice: 'order' });
    const c = until(st, 'c2_half_year'), r2 = turn(st, { id: 'c2_half_year', choice: 'tell' });
    ok(paid(r) === 60000 && S.flags.pays_self_first != null && c && c.variant === 'kept' && got(r2) === 60000 && S.lent.aside === 0, 'I savings: "set aside" takes ₪600 out now and returns exactly ₪600 with the follow-up');
    const fit = (chose, cash) => { const x = life(59, {}, 2); x.story.chose.c2_pay_yourself = chose; x.household.cash = cash; return byId.c2_half_year.variants.filter((v) => v.need.every((n) => Story.test(n, x, x.story, {}))).map((v) => v.id); };
    eq([fit('order', 0), fit('order', 9000000), fit('later', 9000000), fit('ask', 0)], [['kept'], ['kept'], ['has'], ['not']], 'I savings: the follow-up answers the choice — who set money aside is told so whatever else is in the account'); }
  { const st = life(61, {}, 2); st.overdraft.balance = 50000; force(st, 'c2_overdraft_call'); const c = Story.card(st), d = c.choices.find((x) => x.id === c.default);
    ok(d && d.id === 'ignore' && d.now.cash === 0 && d.now.blocks === 0 && byId.c2_overdraft_call.choices.find((x) => x.id === 'bigger').effects.some((e) => e.follow && e.follow.id === 'c2_frame_fee'), 'I overdraft: not answering is "ignore the message", and a bigger overdraft has a price that comes later'); }

  // ---- 4. the other parent goes quiet after a PATTERN, never after one refusal
  { const fires = (tags) => { const st = life(63, {}, 3), S = st.story; for (const t of [...TURNS, ...LATER_TURNS]) if (t.id !== 'parentb_withdraws') S.turns[t.id] = 0;
      for (const tag of tags) S.people.parentb.memory.push({ m: 0, tag }); let f = false; for (let i = 0; i < 3; i++) if (turn(st).events.some((e) => e.id === 'parentb_withdraws')) f = true; return f; };
    eq([fires(['stepped_back']), fires(['declined', 'stepped_back']), fires(['shrugged']), fires(['stepped_back', 'shrugged']), fires(['stepped_back', 'stepped_back'])], [false, false, false, true, true], 'I parent: one refusal alone, or a shrug alone, changes nothing; a refusal and a shrug, or two refusals, do');
    const st = life(65, {}, 3), S = st.story; force(st, 'c3_parent_pension'); turn(st, { id: 'c3_parent_pension', choice: 'no' }); let f = false; for (let i = 0; i < 6; i++) if (turn(st).events.some((e) => e.id === 'parentb_withdraws')) f = true;
    ok(!f && S.flags.parentb_quiet == null && S.people.parentb.memory.filter((x) => x.tag === 'stepped_back').length === 1, 'I parent: saying no to the pension meeting, once, does not close the parent');
    const writers = LATER_EVENTS.flatMap((e) => e.choices.filter((c) => c.effects.some((x) => x.mem && x.mem[0] === 'parentb' && x.mem[1] === 'stepped_back')).map((c) => e.id + '.' + c.id));
    eq(writers, ['c2_parent_car.stay', 'c3_parent_pension.no'], 'I parent: "stepped back" is written by exactly the two refusals');
    // a month with no free time is not a forced refusal
    const starved = [];
    for (const id of ['c3_parent_pension', 'c2_mentor_books']) { const x = life(67, {}, 3); force(x, id); const c = Story.card(x, { freeBlocks: 0 });
      const open = c.choices.filter((ch) => ch.enabled && ch.kind !== 'decline'), src = (ch) => byId[id].choices.find((y) => y.id === ch.id);
      if (!open.some((ch) => !src(ch).effects.some((e) => e.mem && /declined|stepped_back|passed/.test(e.mem[1])))) starved.push(id); }
    eq(starved, [], 'I time: with no free time block the pension card and the receipts card still offer an answer that is not a refusal');
    const phone = byId.c3_parent_pension.choices.find((c) => c.id === 'phone');
    ok(phone && phone.kind !== 'decline' && phone.kind !== 'postpone' && !phone.effects.some((e) => e.time || e.out) && phone.effects.some((e) => e.follow && e.follow.id === 'c3_parent_thanks'), 'I parent: the pension card has a positive choice that costs no time block and can still lead to the thanks'); }

  // ---- 5. a follow-up answers the choice that was made
  { ok(!LATER_EVENTS.some((e) => (e.variants || []).some((v) => (v.need || []).some((n) => /lent:/.test(n)))), 'I follow-ups: no variant is chosen by a sum in `lent` (another loan to the same person could move it)');
    const keys = LATER_EVENTS.flatMap((e) => e.choices.flatMap((c) => c.effects.filter((x) => x.lend).map((x) => x.lend[0]))).sort();
    eq(keys, ['aside', 'bail', 'cart', 'crew', 'home', 'parentb'], 'I follow-ups: every loan of the later chapters has a key of its own (none is booked on "friend" or "family", where chapter 1 keeps its loans)');
    // the guarantee, with another loan to the same friend still open
    const g = (choice) => { const st = rich(life(69, {}, 2)), S = st.story; S.lent.friend = 50000; S.flags.guarantor = 0; force(st, 'c2_guarantee_called', 'open'); const r = turn(st, { id: 'c2_guarantee_called', choice }); return { st, r, c: until(st, 'c2_guarantee_after') }; };
    const pay = g('pay'), find = g('find'), ask = g('mentor');
    eq([pay.c && pay.c.variant, find.c && find.c.variant, ask.c && ask.c.variant], ['covered', 'open', 'asked'], 'I guarantee: paid → "you paid my debt"; found the friend first → the friend closes it; asked the mentor → the answer is part of what happens next');
    ok(/בכתב/.test(ask.c.context) && /בכתב/.test(byId.c2_guarantee_called.choices.find((c) => c.id === 'mentor').later), 'I guarantee: asking the mentor what a guarantor owes gets an answer (in writing, the sum against what was signed), said as a rule of thumb');
    turn(pay.st, { id: 'c2_guarantee_after', choice: 'plan' }); until(pay.st, 'c2_guarantee_paid'); turn(pay.st, { id: 'c2_guarantee_paid', choice: 'ok' });
    ok(pay.st.story.lent.bail === 0 && pay.st.story.lent.friend === 50000, 'I guarantee: its repayment closes the guarantee and leaves the other loan to the friend as it was');
    // the tax letter
    const tax = (choice) => { const st = life(71, {}, 3); st.story.chose.c3_tax_letter = choice; force(st, 'c3_no_refund'); return Story.card(st).choices.map((c) => c.id); };
    eq([tax('check'), tax('firm')], [['file', 'thanks', 'again'], ['file', 'ask']], 'I tax: "thank the mentor for the hour" is offered only to who sat with the mentor');
    // the newcomers
    const crew = (trained) => { const st = life(73, {}, 3); st.job = { id: 'service', gross: 720000, since: 0, raises: 0, ending: false }; st.story.people.employer.present = true; if (trained) st.story.flags.lead_trained = 0; force(st, 'c3_team_crisis', trained ? 'trained' : 'raw'); return Story.card(st).choices.map((c) => c.id); };
    ok(crew(true).includes('advance') && !crew(false).includes('advance'), 'I team: the workshop (or the hour with the mentor) buys a fourth answer that the untrained do not have');
    // the trial month and the raise
    const tr = (choice) => { const st = life(75, {}, 2); st.story.chose.c2_team_trial = choice; return byId.c2_trial_result.variants.filter((v) => v.need.every((n) => Story.test(n, st, st.story, {}))).map((v) => v.id); };
    eq([tr('take'), tr('terms')], [['grant', 'thanks'], ['terms_ok', 'terms_no']], 'I trial: a full month and a month with conditions end differently');
    ok(/בסוף משמרת/.test(byId.c2_raise_talk.choices.find((c) => c.id === 'ask').label) && /בסוף משמרת/.test(byId.c2_raise_answer.variants.find((v) => v.id === 'ay').context) && !/באמצע משמרת/.test(textOf(byId.c2_raise_answer)), 'I raise: asked at the end of a shift, answered about the end of a shift');
    const chosen = ['c2_trial_result', 'c2_raise_answer', 'c2_guarantee_after', 'c2_half_year', 'c3_counter_answer', 'c3_bulk_result', 'c3_lisbon_pay', 'c3_cart_year', 'c3_family_back', 'c3_refund'];
    eq(chosen.filter((id) => !byId[id].variants.every((v) => (v.need || []).some((n) => /chose:/.test(n)))), [], 'I follow-ups: ten result cards have every variant keyed by the recorded choice'); }

  // ---- 6. the rewritten cards: real trade-offs
  { const stats = (res, from, choice, cost, key) => { const st = life(3, {}, 3); st.story.chose[from] = choice; const fit = res.variants.filter((v) => v.need.every((n) => Story.test(n, st, st.story, {})));
      const W = fit.reduce((n, v) => n + (v.w || 1), 0); return { ev: fit.reduce((n, v) => n + (v.w || 1) * (v.amounts[key] - cost), 0) / W, worst: Math.min(...fit.map((v) => v.amounts[key] - cost)), best: Math.max(...fit.map((v) => v.amounts[key] - cost)), n: fit.length, fit }; };
    const A = byId.c3_bulk_deal.amounts, big = stats(byId.c3_bulk_result, 'c3_bulk_deal', 'big', A.stock, 'back'), half = stats(byId.c3_bulk_result, 'c3_bulk_deal', 'half', A.half, 'back'), no = stats(byId.c3_bulk_result, 'c3_bulk_deal', 'no', 0, 'back');
    console.log(`   stock ahead of the season — expected / worst / best against what was paid: big ₪${Math.round(big.ev)} / ₪${big.worst} / ₪${big.best} (${(100 * big.ev / A.stock).toFixed(1)} %) · half ₪${Math.round(half.ev)} / ₪${half.worst} / ₪${half.best} (${(100 * half.ev / A.half).toFixed(1)} %) · none ₪${Math.round(no.ev)} / ₪${no.worst} / ₪${no.best}`);
    ok(big.ev > half.ev && half.ev > no.ev && no.ev > 0 && big.ev / A.stock > half.ev / A.half, 'I stock: the bigger the order, the bigger the expected gain — in ₪ and in % (the half order no longer beats the full one)');
    ok(big.worst < half.worst && half.worst < no.worst && no.worst === 0 && big.best > half.best && half.best > no.best, 'I stock: and the more there is to lose — no order is better than another on both, and declining can never lose');
    ok(byId.c3_bulk_deal.choices.every((c) => follows(c).some((t) => t.id === 'c3_bulk_result')) && no.fit.some((v) => v.amounts.back > 0) && /קופה/.test(no.fit.find((v) => v.amounts.back > 0).context), 'I stock: declining has an upside that is told — the cash in the till takes a chance that came');
    ok(big.fit.some((v) => v.id === 'squeeze_big' && /מזומן/.test(v.context) && v.amounts.back < A.stock) && /לא יהיה בקופה/.test(byId.c3_bulk_deal.context), 'I stock: the risk the card names (cash that is on a shelf when something breaks) is one of the results');
    // the competitor's offer: three ways to use it, three different answers
    const co = (c) => stats(byId.c3_counter_answer, 'c3_counter_offer', c, 0, 'grant');
    const show = co('show'), number = co('number'), bluff = co('bluff');
    console.log(`   the competitor's offer — expected grant: shown ₪${Math.round(show.ev)} · a number without the paper ₪${Math.round(number.ev)} · a bluff ₪${Math.round(bluff.ev)} (best ₪${bluff.best})`);
    ok(show.n === 2 && number.n === 2 && bluff.n === 2 && show.ev > bluff.ev && bluff.ev > number.ev && bluff.best > show.best, 'I offer: showing it has the best expectation, a bluff the biggest prize and worse odds, a bare number the smallest');
    const lose = (id) => byId.c3_counter_answer.choices[0].effects.some((e) => e.trust && e.trust[1] < 0 && e.if.some((c) => c.split(':')[1].split(',').includes(id)));
    ok(lose('bluff_called') && lose('show_cold') && !lose('number_no') && !lose('number_ok') && byId.c3_counter_offer.choices.find((c) => c.id === 'number').effects.some((e) => e.time), 'I offer: a bluff that is called and an offer that lands cold cost trust; a bare number costs an evening and no trust');
    ok(/שעה וחצי/.test(byId.c3_counter_offer.context) && !byId.c3_counter_offer.choices.some((c) => /לעבור|לקבל את ההצעה/.test(c.label)), 'I offer: the card says why moving is not on the table, instead of hiding the choice');
    // the flat that had to be signed today: cancelling is the player's decision
    ok(!/וביקשת לבטל/.test(byId.c3_hold_result.context) && byId.c3_hold_result.choices.map((c) => c.id).join() === 'cancel,check' && /מתווך|איש מכירות/.test(byId.c3_broker_pressure.context) && !/סוכן נדל"ן/.test(textOf(byId.c3_broker_pressure)) && byId.c3_broker_pressure.when.need.includes('cash>=20000'), 'I flat: the form is read, and then the player decides — cancel, or pay for a proper check');
    { const st = rich(life(77, {}, 3)); force(st, 'c3_broker_pressure'); turn(st, { id: 'c3_broker_pressure', choice: 'hold' }); const c = until(st, 'c3_hold_result', { variant: 0.99 });
      const r = turn(st, { id: 'c3_hold_result', choice: 'check' }); const ap = until(st, 'c3_appraisal', { variant: 0.99 }), r2 = turn(st, { id: 'c3_appraisal', choice: 'file' });
      ok(c.variant === 'kept' && paid(r) === 140000 && ap && ap.variant === 'fair_kept' && got(r2) === 0 && st.story.flags.paid_hold == null, 'I flat: a form that keeps the money keeps it also after a fair report — the check is paid for, and nothing comes back');
      const st2 = rich(life(77, {}, 3)); force(st2, 'c3_broker_pressure'); turn(st2, { id: 'c3_broker_pressure', choice: 'hold' }); until(st2, 'c3_hold_result', { variant: 0.99 }); turn(st2, { id: 'c3_hold_result', choice: 'check' });
      const lo = until(st2, 'c3_appraisal', { variant: 0 }), r3 = turn(st2, { id: 'c3_appraisal', choice: 'file' });
      ok(lo.variant === 'low' && got(r3) === 200000, 'I flat: a report that shows the price was inflated brings the money back');
      ok(!byId.c3_appraisal.variants.some((v) => /ביקשת לבטל/.test(v.context)) && byId.c3_appraisal.choices.every((c) => /^לבטל/.test(c.label)), 'I flat: also after the report, cancelling is something the player does, not something the card did'); }
    // Lisbon: the pay is real, it arrives in euro at the end, and the flight can pay for itself
    const lp = (c) => stats(byId.c3_lisbon_pay, 'c3_lisbon_after', c, 0, 'pay'), take = lp('take'), terms = lp('terms'), one = lp('one'), trip = byId.c3_lisbon_offer.amounts.trip;
    console.log(`   Lisbon — expected pay: taken unseen ₪${Math.round(take.ev)} (worst ₪${take.worst}) · after the flight (₪${trip}) ₪${Math.round(terms.ev)} (worst ₪${terms.worst}) · one client ₪${Math.round(one.ev)}`);
    ok(terms.ev - trip > 0 && terms.worst - trip > take.worst && take.ev > terms.ev - trip && one.ev > 0, 'I Lisbon: the flight costs less than the work pays, and buys a floor the video calls do not have; staying home keeps more money on average');
    ok(['take', 'terms', 'one'].every((c) => lp(c).fit.some((v) => /האירו ירד/.test(v.context)) && lp(c).fit.some((v) => /האירו עלה/.test(v.context))) && !byId.c3_lisbon_after.choices.some((c) => c.effects.some((e) => e.in)), 'I Lisbon: the same work is worth more or less in ₪ by the rate of the day it is paid — as the card promised');
    ok(/מדווחים עליה כאן/.test(byId.c3_lisbon_pay.choices[0].later) && /ככלל/.test(byId.c3_lisbon_pay.choices[0].later), 'I Lisbon: income from abroad is reported here — said as a general rule');
    const la = (saw) => { const st = life(79, {}, 3); if (saw) st.story.flags.saw_lisbon = 0; force(st, 'c3_lisbon_after', saw ? 'saw' : 'calls'); return Story.card(st).choices.map((c) => c.id); };
    eq([la(true), la(false)], [['terms', 'one', 'no'], ['take', 'one', 'no']], 'I Lisbon: who flew can take the work without the flat that does not pay; who did not, cannot');
    // the dream's month: every dream has its own pair, named for what it is; nothing is spent without an answer
    const dt = byId.dream_tradeoff, labels = dt.choices.map((c) => c.label).join('\n');
    ok(!/אילת/.test(textOf(dt)) && !/מקרב|החלום/.test(labels) && !/ההזמנה (הראשונה|השנייה)/.test(labels), 'I dream: no Eilat in the dream\'s month, and no label says which choice "brings the dream closer"');
    const pairs = dt.variants.map((v) => dt.choices.filter((c) => (c.need || []).includes('variant:' + v.id)).map((c) => c.id));
    ok(pairs.every((p) => p.length === 2) && new Set(pairs.flat()).size === 12 && new Set(dt.variants.map((v) => v.context)).size === 6, 'I dream: six dreams, six different trade-offs, two named choices each (and "a little of both")');
    const home = dt.choices.filter((c) => ['deposit', 'fund', 'rest'].includes(c.id));
    ok(home.every((c) => !c.effects.some((e) => e.energy < 0 || e.out || e.time)), 'I dream: staying with the plan, at home, costs no energy, no money and no time');
    const spends = []; for (const d of DREAMS) { const st = life(4, { dream: d.id }, 2); st.household.cash = 5000000; force(st, 'dream_tradeoff', d.id); st.story.current.shown = st.month - 5; const r = turn(st); if (paid(r) > 0 || r.effects.some((e) => e.type === 'time')) spends.push(d.id); }
    eq(spends, [], 'I dream: an unanswered card takes, for every dream, the choice that spends no money and no time block'); }

  // ---- 7. consistency
  { const allEv = LATER_EVENTS, txt = [...allEv.map(textOf), ...LATER_TURNS.map((t) => t.text)].join('\n');
    ok(!/לקוח (צעיר )?שלי|השנה הראשונה בעסק|בעסק (שלו|שלה)|העסק שלי|איך עסק נראה מבפנים/.test(txt) && /שעה בחודש/.test(ROLES.find((r) => r.id === 'mentor').limit), 'I mentor: no card gives the mentor clients or a business — the lines fit a teacher, a lawyer, a neighbour ("שעה בחודש" stands)');
    const napkin = allEv.flatMap((e) => [[e.id, null, [e.title, e.context, ...e.choices.flatMap((c) => [c.label, c.later])].filter(Boolean).join(' ')], ...(e.variants || []).map((v) => [e.id, v.id, v.context])]).filter(([, , t]) => /מפית/.test(t)).map(([id, v]) => id + '/' + v);
    eq(napkin, ['dream_price/home', 'dream_first_step/home_ahead', 'dream_first_step/home_behind'], 'I dream: the napkin exists only where the mentor wrote on one (the "home" dream)');
    ok(!/להסיע|ברכב שלך/.test(textOf(byId.c2_parent_car)) && /לתחנה/.test(byId.c2_parent_car.choices.find((c) => c.id === 'drive').label), 'I car: no choice assumes that the player has a car');
    ok(!/המשכורות שלכם/.test(textOf(byId.c3_friend_gap)) && byId.c3_friend_gap.when.need.includes('cashMonths>=3'), 'I friend: the card about the gap comes only to who has a cushion, and does not claim who earns more');
    ok(!/בשישית|בחמישית|של חמישית|ברבע(?!ון)|רבע ממה/.test(txt) && !/תקן/.test(txt.replace(/תקנ|מתקן|תתקן|לתקן|תיקון|תיקנת|מתוקן|יתוקן/g, '')), 'I register: no fractions in words ("גבוה בשישית") and no "תקן"');
    ok(/ומי מפקח עליהם/.test(byId.c3_shortcut_papers.context) && byId.c3_shortcut_papers.title === 'ארבע שאלות', 'I fund: the mentor\'s questions include who supervises, and where that can be checked'); }
}

/* ------------------------------------------------------------------ K. the integration (work/life-int): what the screen is told */
{
  // K1 — the default of a card always names a choice that is ON the card (a later-rules life); a rules-4 life keeps the declared id
  const HIDDEN = ['c2_machine_self', 'c2_guarantee_after', 'c3_cart_year', 'c3_family_back', 'dream_tradeoff'];
  let checked = 0, fell = 0; const badDefault = [];
  for (const ev of LATER_EVENTS) for (const vr of ev.variants || [null]) {
    const st = life(21, { bg: 'middle' }, 3); st.household.cash += 5000000;
    force(st, ev.id, vr ? vr.id : null); let c; try { c = Story.card(st, { freeBlocks: 8 }); } catch (e) { continue; }
    if (!c.choices.length) continue; checked++;
    if (!ev.default) { if (!c.choices.some((x) => x.id === c.default)) badDefault.push(ev.id + ' (no declared default) names nothing on the card'); continue; }
    if (!c.choices.some((x) => x.id === c.default)) badDefault.push(ev.id + '/' + (vr && vr.id) + ' default ' + c.default + ' is not on the card');
    if (c.default !== ev.default) { fell++; if (c.choices.some((x) => x.id === ev.default)) badDefault.push(ev.id + ' replaced a default that is on the card'); }
  }
  eq(badDefault, [], `K the default of every later card, in every variant, is a choice on the card (${checked} cards, ${fell} of them fall back because the declared default is not offered in that variant)`);
  ok(fell >= 1 && HIDDEN.every((id) => byId[id]), 'K at least one variant hides its declared default — the case the fallback exists for');
  // the fallback is what the engine itself takes when nobody answers
  { const ev = byId.c2_machine_self, vr = (ev.variants || []).find((v) => { const st = life(22, {}, 2); st.household.cash += 5000000; force(st, ev.id, v.id); const c = Story.card(st, { freeBlocks: 8 }); return c.default !== ev.default; });
    if (vr) { const st = life(22, {}, 2); st.household.cash += 5000000; force(st, ev.id, vr.id); const want = Story.card(st, { freeBlocks: 8 }).default; st.month += 9; const r = Story.step(st, { u: U() });
      eq(r.events.filter((e) => e.type === 'answered').map((e) => [e.choice, e.auto]), [[want, true]], 'K an unanswered card takes exactly the choice its screen named as "בלי תשובה"'); }
    else ok(false, 'K c2_machine_self has no variant that hides its default'); }
  // a rules-4 life: the card object is what it always was (declared default, no new field)
  { const st = L.generateOpening(21, { bg: 'middle', rules: 4 }); Story.step(st, { u: U() }); st.story.current = null; force(st, 'friend_pays_part', 'half');
    const ev = Story.eventById('friend_pays_part'), vs = (ev.variants || []).map((v) => v.id); let same = true, n = 0;
    for (const v of vs.length ? vs : [null]) { st.story.current.variant = v; st.story.lent.friend = 50000; let c; try { c = Story.card(st, {}); } catch (e) { continue; } n++; if (c.default !== (ev.default || null) || 'bill' in c || 'unpaid' in c) same = false; }
    ok(same && n > 0, 'K a life on rules 4: card().default is the declared id in every variant, and the card has no new field'); }
  // K2 — a bill with an empty account: nothing can be chosen, the card names what will be charged, and the engine charges it as an unpaid bill
  for (const id of ['c2_machine_rest', 'c2_phone_rest', 'c2_frame_fee']) {
    const ev = byId[id], st = life(23, { bg: 'poor' }, 2); st.household.cash = 0; st.overdraft.limit = 0;
    force(st, id, ev.variants ? ev.variants[0].id : null);
    const c = Story.card(st, { freeBlocks: 8 }), owed = c.choices.find((x) => x.id === c.unpaid);
    eq([c.bill, c.choices.length > 0 && c.choices.every((x) => !x.enabled && x.why === 'cash'), !!owed, owed && owed.now.cash < 0], [true, true, true, true], `K ${id} with an empty account: every choice is closed for lack of money and the card names the choice that will be charged`);
    st.household.cash = 5000000; const c2 = Story.card(st, { freeBlocks: 8 }); eq([c2.bill, c2.unpaid, c2.choices.some((x) => x.enabled)], [true, null, true], `K ${id} with money in the account: the choices are open and nothing is announced`);
    st.household.cash = 0; const want = c.unpaid, before = st.arrears.balance; st.month += (ev.wait == null ? 2 : ev.wait) + 1;
    const paid = []; Story.hook(st, { answer: null, plan: { people: 0 }, rng: { card: 0.99, followUp: 0, extra: () => 0.5 }, freeBlocks: () => 8, spendBlocks: () => true, addEnergy: () => 0, note: () => {},
      pay: (tag, memo, amount, account) => { paid.push(amount); return creditPay(st, 'm' + st.month + ':story:' + tag, 'story', memo, account, amount); }, receive: () => 0 });
    eq([st.story.history[st.story.history.length - 1].choice, st.story.history[st.story.history.length - 1].auto, paid.length >= 1, st.arrears.balance - before === paid.reduce((a, b) => a + b, 0)], [want, true, true, true], `K ${id} left unanswered with an empty account: the named choice is charged and the whole sum becomes "חשבון שלא שולם"`);
  }
  // K3 — the estimate behind cashMonths reads the table bills day charges (a room in a shared flat, rules 5)
  { const a = L.generateOpening(31, { bg: 'middle', tpl: 'm2' }), b = L.generateOpening(31, { bg: 'middle', tpl: 'm2', rules: 4 });
    for (const st of [a, b]) { Story.init(st); st.household.housing.kind = 'room'; st.household.housing.cost = 120000; st.household.lifestyle = 'normal'; st.household.cash = 120000 + 380000; }
    eq([Story.test('cashMonths>=1', a, a.story), Story.test('cashMonths>=1', b, b.story), ECON.v5.roomLiving.normal, ECON.living.room.normal], [true, true, 3800, 2900], 'K a month of a room, normal lifestyle: ₪1,200 + ₪3,800 on rules 5');
    a.household.cash -= 100; b.household.cash -= 100;
    eq([Story.test('cashMonths>=1', a, a.story), Story.test('cashMonths>=1', b, b.story)], [false, true], 'K one agora less: not a month of outgo on rules 5 (the real table), still one on rules 4 (the old estimate, kept)'); }
}

console.log(`rules gate ${LATER_RULES} (a new life is on rules ${ECON.rules}) · ${BASE2.length} + ${BASE3.length} base events, ${FOL.length} follow-ups, ${DREAM_THREAD.length} dream beats, ${LATER_TURNS.length} turns`);
console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
