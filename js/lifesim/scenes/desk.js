// מסלול חיים — three "desk" decision scenes of the first year (level B, brief v2 §11): the college office (the study
// track), the estate agent (the first property) and the bank's investment desk (the fund). Each follows THE SCENE CONTRACT
// (scenes/contract.js): the logic is here, the 2D decision sheet (ui/views/scene.js) and any later 3D view only draw
// view() and send actions. No money moves outside apply(), and every amount comes from sim/study.js, sim/property.js and
// sim/invest.js — the same functions the board decisions and the balance tools call.
// A desk visit is for TODAY: the instance is created on landing and closed when the player leaves or decides, so it never
// occupies state.scenes.open (the one long-running offer, which belongs to the shop). What a desk offers is fixed by the
// life's seed and a running number, never by the dice and never by the day of landing; a reload shows the same offer.
import { fmt, indexed, S, pctBp } from '../money.js';
import * as nonbank from '../sim/nonbank.js';
import { preview, dateText, cycleNext } from '../clock.js';
import { defineScene } from './contract.js';
import { rulesOf } from '../content/economy.js';
import { COURSES } from '../content/study/courses.js';
import { PROPERTY } from '../content/property/market.js';
import { FUND } from '../content/invest/fund.js';
import * as study from '../sim/study.js';
import * as property from '../sim/property.js';
import * as invest from '../sim/invest.js';
import { planMonth, studyLoad } from '../time.js';
import { note } from '../sim/util.js';

const own = (obj, key) => (typeof key === 'string' && Object.prototype.hasOwnProperty.call(obj, key) ? obj[key] : null);
const instanceOf = (st, id) => own(st.scenes.list, id);
const pc = (bp) => (bp / 100).toFixed(1).replace(/\.0$/, '') + '%';
const CLOSED = 'הביקור הזה כבר הסתיים.';
const says = (who) => (who.g === 'f' ? 'אומרת' : 'אומר');

/**
 * Build a desk scene. def = {
 *   id, title, who:{name, g, role, mood}, intro(st, inst),
 *   none(st) → a Hebrew line when there is nothing to do at this desk today (the landing is then a short square), or null,
 *   make(st, n) → the instance's own data,
 *   facts(st, inst) → [{id, label, value, source}], missing(st, inst) → [{id, label, checkLabel}],
 *   questions: {id: {label, answer(st, inst)}},
 *   numbers(st, inst) → {price, daysLeft, agreed?},
 *   sheet(st, inst) → {keyline: [Hebrew], priceLabel, sections: {offer: label}, offerNote} — the words of THIS desk for the
 *                     decision sheet's header (a desk is not a shop: there is no asking price that expires and no haggling),
 *   acts(st, inst) → [{id, type, label, money, days, confirm, exit, args, block:{reason, text}|null, done, oddsBp}],
 *   lines(st, inst, act) → the Hebrew lines of the confirmation sheet,
 *   run(st, inst, act, env) → {lines, exit?, ...} — the only place the state changes }
 */
function desk(def) {
  const who = def.who;
  function enter(st, { turnId }) {
    const sc = st.scenes, mine = Object.keys(sc.list).filter((k) => sc.list[k] && sc.list[k].scene === def.id);
    const open = mine.map((k) => sc.list[k]).find((x) => x.status === 'open');
    if (open) { open.lastTurn = turnId; return { ok: true, instance: open.id, created: false }; }
    const none = def.none(st); if (none) return { ok: false, none: true, text: none };
    for (const k of mine.slice(0, -2)) delete sc.list[k];                 // old, closed visits of this desk are not kept
    const w = st.world, n = (w.offerN[def.id] | 0) + 1; w.offerN[def.id] = n;
    const inst = { id: def.id + '-' + n, scene: def.id, status: 'open', created: st.clock.day, name: def.title, visits: 1, lastTurn: turnId, asked: {}, done: {}, data: def.make(st, n) };
    sc.list[inst.id] = inst;
    note(st, 'desk-' + def.id, n);
    return { ok: true, instance: inst.id, created: true };
  }
  const actsOf = (st, inst) => (inst.status === 'open' ? def.acts(st, inst) : []);
  function view(st, id, { dialogue = false } = {}) {
    const inst = instanceOf(st, id); if (!inst) throw new Error(def.id + ': no instance ' + id);
    const open = inst.status === 'open', actions = [], points = [];
    const add = (a, kind, anchor) => {
      const row = { id: a.id, type: a.type, label: a.label, state: a.done ? 'done' : a.block ? 'blocked' : 'available', reason: a.done || !a.block ? null : a.block.text,
        cost: { money: a.money || 0, days: a.days || 0 }, confirm: !!a.confirm, essential: !!a.essential, exit: !!a.exit, args: a.args || {} };
      if (a.oddsBp != null) { row.oddsBp = a.oddsBp; row.odds = a.oddsBp >= 9750 ? 'כמעט בטוח' : a.oddsBp < 250 ? 'כמעט אין סיכוי' : 'כ־' + Math.round(a.oddsBp / 500) * 5 + '%'; }
      if (a.risk) row.risk = a.risk;                               // a plain-Hebrew risk line printed under the button, before the click
      actions.push(row); if (kind) points.push({ id: 'pt-' + a.id, kind, label: a.label, anchor, action: a.id });
    };
    if (open) {
      add({ id: 'talk-desk', type: 'talk', label: 'לדבר עם ' + who.name, essential: true }, 'talk', 'desk');
      for (const a of actsOf(st, inst)) add(a, a.type === 'inspect' ? 'inspect' : (a.type === 'buy' && a.id !== 'buy-second') || a.type === 'offer' ? 'offer' : null, a.type === 'inspect' ? 'site' : 'papers');      // the second mortgage is in the list only, not a point in the room
      add({ id: 'decline', type: 'decline', label: 'לוותר להיום', confirm: true, essential: true, exit: true });
    }
    add({ id: 'leave', type: 'leave', label: open ? 'לצאת בלי להחליט' : 'לחזור ללוח', essential: true, exit: true }, 'exit', 'door');
    const nums = open ? def.numbers(st, inst) : { price: 0, daysLeft: 0 };
    const sheet = def.sheet ? def.sheet(st, inst, open) : null;
    const out = { scene: def.id, instance: id, level: 'B', title: def.title, status: open ? 'open' : 'closed',
      place: { env: 'desk-' + def.id, entry: 'door', exit: 'door', variant: open ? 'open' : 'closed' },
      cast: [{ id: 'clerk', name: who.name, g: who.g, role: who.role, mood: who.mood }], intro: def.intro(st, inst), visits: inst.visits,
      facts: open ? def.facts(st, inst) : [], missing: open ? def.missing(st, inst) : [],
      numbers: { asked: Object.keys(inst.asked), inspected: Object.keys(inst.data.checked || {}), offers: 0, agreed: false, final: false, ended: false, insult: null, insultBelow: 0, cash: st.household.cash, ...nums },
      changes: [], offers: [], advice: null, result: inst.result || null, actions, points, dialogue: null,
      // additive (CONTRACT-scene §8.6): the desk's own words for the sheet's header line, the price caption and the "offer" section
      ...(sheet ? { sheet: { ...sheet, cash: st.household.cash } } : {}),
      save: { safe: true, note: 'מה שנשאל ונבדק שמור עד שיוצאים. ההצעה כאן היא להיום: יציאה סוגרת את הביקור, בלי עלות.' } };
    if (dialogue && open) out.dialogue = { with: 'clerk', lines: Object.keys(inst.asked).map((q) => ({ who: who.name, text: def.questions[q].answer(st, inst) })),
      options: Object.keys(def.questions).map((q) => ({ id: q, label: def.questions[q].label, state: inst.asked[q] != null ? 'done' : 'available' })) };
    return out;
  }
  function talk(st, id, action) {
    const inst = instanceOf(st, id); if (!inst || inst.status !== 'open') return { ok: false, reason: 'closed', text: CLOSED };
    const Q = own(def.questions, action.q); if (!Q) return { ok: false, reason: 'bad-question', text: 'אין שאלה כזאת.' };
    const repeat = inst.asked[action.q] != null; if (!repeat) inst.asked[action.q] = st.clock.day;
    return { ok: true, repeat, line: { who: who.name, q: Q.label, text: Q.answer(st, inst) } };
  }
  const find = (st, inst, action) => actsOf(st, inst).find((a) => a.type === action.kind && JSON.stringify(a.args || {}) === JSON.stringify(action.args || {})) || null;
  function propose(st, id, action) {
    const inst = instanceOf(st, id); if (!inst || inst.status !== 'open') return { ok: false, reason: 'closed', text: CLOSED };
    if (action.kind === 'decline') return { ok: true, proposal: { id: id + ':decline', scene: def.id, instance: id, kind: 'decline', args: {}, label: 'לוותר להיום', lines: ['לא שילמת דבר. הביקור נסגר.'], cost: { money: 0, days: 0 }, confirm: true, exit: true } };
    const a = find(st, inst, action); if (!a) return { ok: false, reason: 'bad-kind', text: 'פעולה לא מוכרת.' };
    if (a.block) return { ok: false, reason: a.block.reason, text: a.block.text };
    const days = a.days || 0;
    return { ok: true, proposal: { id: id + ':' + a.id + (a.again ? ':' + Object.keys(inst.done).length : ''), scene: def.id, instance: id, kind: a.type, args: a.args || {}, label: a.label, lines: def.lines(st, inst, a),
      cost: { money: a.money || 0, days }, confirm: !!a.confirm, exit: !!a.exit, ...(days > 0 ? { time: preview(st, days) } : {}), ...(a.oddsBp != null ? { oddsBp: a.oddsBp } : {}) } };
  }
  function apply(st, id, q, env) {
    const inst = instanceOf(st, id); if (!inst) return { ok: false, reason: 'closed', text: CLOSED };
    if (inst.done[q.id]) return { ok: true, repeat: true, exit: !!inst.done[q.id].exit, result: inst.done[q.id] };
    if (inst.status !== 'open') return { ok: false, reason: 'closed', text: CLOSED };
    const finish = (res) => { inst.done[q.id] = { ...res, kind: q.kind, day: st.clock.day }; if (res.exit) { inst.status = 'closed'; inst.result = { status: res.status || q.kind, day: st.clock.day }; } return { ok: true, repeat: false, exit: !!res.exit, result: inst.done[q.id] }; };
    if (q.kind === 'decline') return finish({ lines: ['ויתרת להיום. לא שילמת דבר.'], exit: true, status: 'declined' });
    const a = find(st, inst, { kind: q.kind, args: q.args }); if (!a) return { ok: false, reason: 'bad-kind', text: 'פעולה לא מוכרת.' };
    if (a.block) return { ok: false, reason: a.block.reason, text: a.block.text };
    const r = def.run(st, inst, a, env); if (r.ok === false) return { ok: false, reason: r.reason, text: r.text };
    return finish(r);
  }
  function leave(st, id) { const inst = instanceOf(st, id); if (inst && inst.status === 'open') { inst.status = 'closed'; inst.result = { status: 'left', day: st.clock.day }; } }
  return defineScene({ id: def.id, level: 'B', version: 1, enter, view, talk, propose, apply, leave, handlers: {} });
}
const block = (q) => (q.ok ? null : { reason: q.reason, text: q.text });

/* ------------------------------------------------------------------ the college office: the study track */
const C = COURSES[0];
export const college = desk({
  id: 'college', title: 'מזכירות המכללה — ' + C.name, who: { name: C.clerk.name, g: C.clerk.g, role: 'רכזת ההרשמה', mood: 'סבלנית' },
  intro: () => `${C.clerk.name} מניחה על השולחן את דף המסלול. ההרשמה היא להיום; אפשר לשאול הכול לפני שמחליטים.`,
  none: (st) => (!rulesOf(st).time ? 'עברת ליד המכללה. בחיים שמתנהלים לפי הכללים הישנים אין תכנון זמן, ולכן אין הרשמה ללימודים.'
    : st.study ? 'עברת ליד המכללה. הלימודים שלך כבר פעילים — כמה בלוקים בחודש הם מקבלים קובעים במסך "תוכנית".'
      : st.world.certs[C.gives.cert] != null ? 'עברת ליד המכללה. התעודה כבר אצלך.' : null),
  make: () => ({ course: C.id, scholar: false, checked: {} }),
  sheet: (st, inst, open) => { const q = study.enrolQuote(st, C.id, { scholarship: inst.data.scholar }), full = indexed(S(C.tuition), st.macro.cpiPpm);
    return { priceLabel: 'שכר הלימוד כולו', sections: { offer: 'מלגה' }, offerNote: 'המלגה היא כלל, לא משא ומתן: היא ניתנת לפי מה שיש לך ביום ההרשמה — בחשבון, ביחידות בקרן ובכסף ממכירה שעוד בדרך.',
      keyline: [`שכר הלימוד כולו: ${fmt(q.ok ? q.tuition : full)}`, `היום משלמים: ${fmt(q.ok ? q.deposit : indexed(S(C.deposit), st.macro.cpiPpm))} דמי הרשמה`, `בחשבון שלך: ${fmt(st.household.cash)}`, open ? 'ההרשמה פתוחה היום; יציאה סוגרת את הביקור בלי עלות' : 'הביקור הסתיים'] }; },
  numbers: (st, inst) => { const q = study.enrolQuote(st, C.id, { scholarship: inst.data.scholar }); return { price: q.ok ? q.tuition : indexed(S(C.tuition), st.macro.cpiPpm), daysLeft: 0, agreed: inst.data.scholar }; },
  facts(st, inst) {
    const q = study.enrolQuote(st, C.id, { scholarship: inst.data.scholar }), full = indexed(S(C.tuition), st.macro.cpiPpm), p = planMonth(st);
    const tuition = q.ok ? q.tuition : full, deposit = q.ok ? q.deposit : indexed(S(C.deposit), st.macro.cpiPpm), monthly = q.ok ? q.monthly : Math.ceil((full - deposit) / C.payments);
    return [
      { id: 'tuition', label: 'שכר הלימוד כולו', value: fmt(tuition) + (inst.data.scholar ? ` (אחרי מלגה של ${pc(C.scholarshipBp)})` : ''), source: 'owner' },
      { id: 'pay', label: 'איך משלמים', value: `${fmt(deposit)} דמי הרשמה היום (לא חוזרים), ועוד ${C.payments} תשלומים חודשיים של ${fmt(monthly)} ביום החיובים`, source: 'owner' },
      { id: 'load', label: 'כמה זמן זה לוקח', value: `${C.need} בלוקים של לימוד בסך הכול: 3 בלוקים בחודש — ${Math.ceil(C.need / 3)} חודשים, 2 בלוקים — ${Math.ceil(C.need / 2)} חודשים. ` + (rulesOf(st).v4 ? 'חודש שמתחיל באנרגיה 3 ומטה הוא חודש חופש: בלי שכר לימוד ובלי התקדמות' : 'חודש שמתחיל באנרגיה נמוכה לא נספר'), source: 'owner' },
      { id: 'energy', label: 'מה זה עולה באנרגיה, עם העבודה שלך היום', value: studyLoad(st, 2).text, source: 'checked' },
      { id: 'limit', label: 'עד מתי', value: `צריך לסיים בתוך ${C.maxMonths} חודשים. אפשר להפסיק ולחזור, עד ${C.pauseMax} חודשי הפסקה בסך הכול`, source: 'owner' },
      { id: 'gives', label: 'מה מקבלים בסוף', value: 'תעודה מקצועית, והכישור "מחשבים" עולה בדרגה אחת', source: 'owner' },
      { id: 'free', label: 'הזמן שלך עכשיו', value: `בתוכנית החודש שלך יש ${p.blocks.free} בלוקים פנויים מתוך 8, והאנרגיה ${p.energy.before} מתוך 10`, source: 'seen' },
    ];
  },
  missing: () => [],
  questions: {
    job: { label: 'התעודה מבטיחה עבודה?', answer: () => 'לא. היא פותחת דלתות: אפשר להגיש מועמדות למשרות שדורשות אותה, וקידום ראשון מגיע מהר יותר. הסיכוי להתקבל נשאר הסיכוי של המשרה.' },
    stop: { label: 'מה קורה אם אעזוב באמצע?', answer: () => `מה ששולם לא חוזר, והתשלומים נעצרים. הפסקה זמנית אפשרית עד ${C.pauseMax} חודשים; בזמן הפסקה אין תשלום ואין התקדמות.` },
    load: { label: 'אפשר לשלב עם עבודה מלאה?', answer: (st) => { const two = studyLoad(st, 2), full = st.job && (st.job.hours || 'full') === 'full';
      return 'אפשר, וזה קשה. משרה מלאה תופסת 5 בלוקים מתוך 8; עם 2 בלוקים של לימוד נשאר בלוק אחד, ועם 3 לא נשאר כלום ואין מנוחה. ' + (full || !st.job ? 'החישוב במשרה מלאה: עבודה מורידה 2 נקודות אנרגיה בחודש, לימודים עוד אחת, והמנוחה מחזירה 2 — כלומר נקודה אחת פחות בכל חודש. ' : '') + two.text + (rulesOf(st).v4 ? ' במשרה חלקית (3 בלוקים) האנרגיה לא יורדת, והלימודים נגמרים בתוך שנה; המחיר הוא 60% מהשכר.' : '') + ' את המספרים האלה רואים גם במסך "תוכנית", לפני כל חודש.'; } },
    grant: { label: 'יש מלגה?', answer: (st) => `מלגה חלקית של ${pc(C.scholarshipBp)} ניתנת למי שיש לו פחות מ־${fmt(indexed(S(C.scholarshipCash), st.macro.cpiPpm))} ביום ההרשמה. סופרים את הכול יחד: מה שבחשבון, יחידות בקרן לפי מה שמכירה היום הייתה משאירה, וכסף ממכירה שעוד בדרך. זה כלל, לא שיקול דעת.` },
  },
  acts(st, inst) {
    const off = study.scholarship(st, C), q = study.enrolQuote(st, C.id, { scholarship: inst.data.scholar });
    return [
      { id: 'grant', type: 'offer', label: `לבקש מלגה חלקית (${pc(C.scholarshipBp)} הנחה)`, essential: true, done: inst.data.scholar, oddsBp: off ? 10000 : 0,
        block: inst.data.scholar || off ? null : { reason: 'no-scholarship', text: `המלגה ניתנת רק למי שיש לו פחות מ־${fmt(indexed(S(C.scholarshipCash), st.macro.cpiPpm))} ביום ההרשמה — בחשבון, ביחידות בקרן ובכסף ממכירה שעוד בדרך יחד. אצלך יש ${fmt(study.means(st))}.` } },
      { id: 'enrol', type: 'buy', label: q.ok ? `להירשם: ${fmt(q.deposit)} היום ועוד ${C.payments} תשלומים של ${fmt(q.monthly)}` : 'להירשם ללימודים', money: q.ok ? q.deposit : 0, confirm: true, essential: true, exit: true, block: block(q) },
    ];
  },
  lines(st, inst, a) {
    if (a.id === 'grant') return ['הבקשה נבדקת מול מה שיש לך היום: החשבון, יחידות בקרן וכסף ממכירה שעוד בדרך.', 'אם היא מאושרת, שכר הלימוד כולו יורד ב־' + pc(C.scholarshipBp) + '.'];
    const q = study.enrolQuote(st, C.id, { scholarship: inst.data.scholar });
    return [`היום: ${fmt(q.deposit)} דמי הרשמה. הם לא חוזרים.`, `אחר כך: ${fmt(q.monthly)} בכל יום חיובים, ${C.payments} פעמים. בסך הכול ${fmt(q.tuition)}.`,
      'הלימודים מתקדמים רק בחודשים שבהם הקצית להם 2 או 3 בלוקים במסך "תוכנית".', 'מה זה עולה באנרגיה: ' + studyLoad(st, 2).text, 'התעודה לא מבטיחה עבודה.'];
  },
  run(st, inst, a) {
    if (a.id === 'grant') { inst.data.scholar = true; return { lines: [`המלגה אושרה: שכר הלימוד ירד ב־${pc(C.scholarshipBp)}.`], exit: false }; }
    const r = study.enrol(st, C.id, { scholarship: inst.data.scholar }); if (!r.ok) return r;
    return { lines: [`נרשמת. שולמו ${fmt(r.deposit)} דמי הרשמה.`, 'הצעד הבא: להקצות ללימודים 2 או 3 בלוקים במסך "תוכנית". בלי זה הלימודים לא מתקדמים והתשלומים ממשיכים.'], exit: true, status: 'enrolled' };
  },
});

/* ------------------------------------------------------------------ the estate agent: the first property */
const AGENT = { name: 'דנה', g: 'f', role: 'מתווכת', mood: 'עניינית' };
const R = PROPERTY;
const priceNow = (inst) => inst.data.offer.price - inst.data.discount;
const buyOpt = (st, inst, how) => {
  const o = inst.data.offer, K = R.kinds[o.kind], price = priceNow(inst);
  if (how === 'cash') return { price, checked: !!inst.data.checked.eng };
  const months = how === 'long' ? K.maxMonths : Math.min(K.maxMonths, 120), down = how === 'long' ? pctBp(price, property.minDownOf(st, o.kind)) : Math.max(pctBp(price, property.minDownOf(st, o.kind)), pctBp(price, 5000));
  return { price, down, months, checked: !!inst.data.checked.eng };
};
export const realty = desk({
  id: 'realty', title: 'משרד התיווך — נכס להשקעה', who: AGENT,
  intro: (st, inst) => `${AGENT.name} מציגה נכס אחד שמוצע היום: ${inst.data.offer.name}. ההצעה בתוקף להיום בלבד; בביקור הבא יוצע נכס אחר.`,
  none: (st) => (st.arrangement ? 'עברת ליד משרד התיווך. בזמן הסדר חוב אי אפשר לקנות נכס.' : null),
  make: (st, n) => ({ offer: property.genOffer(st, n % 2 ? 'storage' : 'studio', n), discount: 0, checked: {} }),
  sheet: (st, inst, open) => ({ priceLabel: inst.data.discount > 0 ? 'המחיר אחרי ההורדה' : 'המחיר המבוקש', sections: { offer: 'הורדה במחיר' }, offerNote: 'המוכר מוריד מהמחיר רק ליקוי שבדיקת מהנדס מצאה. אין כאן הצעות נגדיות.',
    keyline: [`המחיר המבוקש: ${fmt(priceNow(inst))}`, `בחשבון שלך: ${fmt(st.household.cash)}`, open ? 'הנכס מוצע היום בלבד; בביקור הבא יוצע נכס אחר' : 'הביקור הסתיים'] }),
  numbers: (st, inst) => ({ price: priceNow(inst), daysLeft: 0, agreed: inst.data.discount > 0 }),
  facts(st, inst) {
    const o = inst.data.offer, K = R.kinds[o.kind], price = priceNow(inst), cash = property.buyQuote(st, o, { price }), out = [
      { id: 'price', label: 'המחיר המבוקש', value: fmt(price) + (inst.data.discount ? ` (אחרי הורדה של ${fmt(inst.data.discount)})` : ''), source: 'owner' },
      { id: 'rent', label: 'שכר הדירה', value: `${fmt(o.rent)} בחודש — תשואה שנתית ברוטו של ${pc(o.yieldBp)}, לפני הוצאות ומס`, source: 'owner' },
      { id: 'tenant', label: 'שוכר', value: o.tenantMonths > 0 ? `יש שוכר, והחוזה שלו נמשך עוד ${o.tenantMonths} חודשים` : 'הנכס ריק: עד שיימצא שוכר אין הכנסה ויש הוצאות', source: 'owner' },
      { id: 'costs', label: 'מה משלמים מעבר למחיר', value: `מס רכישה ${pc(R.buy.taxBp)} ועורך דין ${pc(R.buy.lawyerBp)}: ${fmt((cash.tax || 0) + (cash.lawyer || 0) || pctBp(price, R.buy.taxBp + R.buy.lawyerBp))} (הנחה של המשחק, לא חוק המס)`, source: 'checked' },
      { id: 'upkeep', label: 'הוצאות קבועות', value: `ביטוח ${fmt(Math.floor(price * K.insureBp / 120000))} בחודש; מס של ${pc(R.rent.taxBp)} על שכר הדירה; בחודש ריק עוד כ־${fmt(indexed(S(K.vacantCost), st.macro.cpiPpm))}`, source: 'checked' },
    ];
    if (inst.data.checked.eng != null) out.push({ id: 'condition', label: 'מצב הנכס', value: o.defect > 0 ? `נמצא ליקוי: התיקון יעלה כ־${fmt(o.defect)}, בחודשים הקרובים` : 'לא נמצא ליקוי', source: 'checked' });
    else out.push({ id: 'condition', label: 'מצב הנכס', value: 'נראה מסודר, אבל אף אחד לא בדק', source: 'seen' });
    return out;
  },
  missing: (st, inst) => (inst.data.checked.eng == null ? [{ id: 'condition', label: 'מצב הנכס', checkLabel: 'בדיקת מהנדס' }] : []),
  questions: {
    work: { label: 'כמה עבודה זה דורש ממני?', answer: () => `אפשר לטפל לבד — בלי עלות, אבל תיקון מחכה כשאין לך כוח. או לתת לחברת ניהול: ${pc(R.agent.feeBp)} משכר הדירה, חודש שכירות על כל שוכר חדש, ותיקונים ב־${pc(R.agent.repairMarkBp)} יותר.` },
    empty: { label: 'מה קורה כשהשוכר עוזב?', answer: (st, inst) => { const K = R.kinds[inst.data.offer.kind]; return `הנכס ריק עד שנמצא שוכר: בחודש רגיל הסיכוי למצוא הוא ${pc(K.findBp.normal)}, בהאטה ${pc(K.findBp.slow)}. בינתיים ההוצאות ממשיכות, וגם המשכנתה.`; } },
    sell: { label: 'ואם ארצה למכור?', answer: () => { const m = R.sale.months; return `מכירה לוקחת ${m.normal[0]} עד ${m.normal[1]} חודשים בשוק רגיל, ו־${m.slow[0]} עד ${m.slow[1]} בהאטה. יורדים דמי תיווך ${pc(R.sale.agentBp)}, עורך דין ${pc(R.sale.lawyerBp)} ומס של ${pc(R.sale.gainTaxBp)} על רווח. מכירה מהירה בתוך חודש — ב־${pc(R.sale.quickBp)} מהשווי.`; } },
    bank: { label: 'מה הבנק דורש למשכנתה?', answer: (st, inst) => { const K = R.kinds[inst.data.offer.kind]; return `הון עצמי של ${pc(property.minDownOf(st, inst.data.offer.kind))} לפחות, עבודה של ${R.mortgage.minIncomeMonths} חודשים, והחזר שלא עובר ${pc(R.mortgage.dtiBp)} מהשכר נטו ועוד ${pc(property.rentCountsOf(st))} משכר הדירה. הריבית: פריים ועוד ${pc(R.mortgage.spreadBp)}, והיא זזה עם הפריים.`; } },
  },
  acts(st, inst) {
    const o = inst.data.offer, K = R.kinds[o.kind], fee = property.inspectFee(st, o), eng = inst.data.checked.eng != null, cut = pctBp(o.defect, 8000), out = [];
    out.push({ id: 'inspect-eng', type: 'inspect', label: 'בדיקת מהנדס', money: fee, days: 2, confirm: true, essential: true, args: { what: 'eng' }, done: eng,
      block: eng ? null : fee > st.household.cash ? { reason: 'no-cash', text: `הבדיקה עולה ${fmt(fee)}, ואין סכום כזה בחשבון.` } : null });
    out.push({ id: 'ask-cut', type: 'offer', label: o.defect > 0 && eng ? `לבקש שהמוכר יוריד ${fmt(cut)} בגלל הליקוי` : 'לבקש הורדה במחיר', essential: true, args: { cut: true }, done: inst.data.discount > 0, oddsBp: 10000,
      block: inst.data.discount > 0 ? null : !eng ? { reason: 'unchecked', text: 'בלי בדיקה אין על מה לבקש הורדה: המוכר מוריד רק ליקוי שנמצא.' } : o.defect <= 0 ? { reason: 'no-defect', text: 'הבדיקה לא מצאה ליקוי, והמוכר לא מוריד מהמחיר.' } : null });
    const cash = property.buyQuote(st, o, buyOpt(st, inst, 'cash'));
    out.push({ id: 'buy-full', type: 'buy', label: `לקנות במזומן: ${fmt(priceNow(inst))} ועוד מיסים ושכר טרחה`, money: cash.ok ? cash.cash : 0, confirm: true, essential: true, exit: true, args: { how: 'cash' }, block: block(cash) });
    if (K.maxMonths) for (const how of ['half', 'long']) {
      const opt = buyOpt(st, inst, how), q = property.buyQuote(st, o, opt);
      if (how === 'half' && opt.down <= pctBp(opt.price, property.minDownOf(st, o.kind))) continue;
      out.push({ id: 'buy-' + how, type: 'buy', label: `לקנות עם משכנתה: ${fmt(opt.down)} הון עצמי, השאר ב־${opt.months} חודשים`, money: q.ok ? q.cash : 0, confirm: true, essential: true, exit: true, args: { how }, block: block(q) });
    }
    // rules ≥ 5: the bank would not finance this purchase — a lender outside the bank offers a second mortgage for the own share (sim/nonbank.js)
    if (K.maxMonths) { const t = nonbank.topUpQuote(st, o, { price: priceNow(inst), checked: !!inst.data.checked.eng });
      if (t.ok) out.push({ id: 'buy-second', type: 'buy', label: `משכנתה שנייה: ${fmt(t.own)} הון עצמי במקום ${fmt(t.bank.down)}`, money: t.cash, confirm: true, essential: false, exit: true, args: { how: 'second' }, block: t.cash > st.household.cash ? { reason: 'no-cash', text: `צריך ${fmt(t.cash)} בחשבון.` } : null, risk: 'סיכון: אחרי שני תשלומים שלא שולמו הנכס נמכר במכירה כפויה, וההון העצמי יכול להימחק.' }); }
    return out;
  },
  lines(st, inst, a) {
    const o = inst.data.offer;
    if (a.id === 'inspect-eng') return [`עלות: ${fmt(a.money)}, מהחשבון. זמן: 2 ימים — עד ${dateText(st.clock.day + 2)}.`, ...preview(st, 2).due.map((d) => `בזמן הזה: ${d.text} (${dateText(d.day)}).`), 'הבדיקה מגלה אם יש ליקוי וכמה יעלה התיקון. היא לא משנה את הנכס.'];
    if (a.id === 'ask-cut') return [`המוכר מוריד ${pc(8000)} מעלות התיקון שנמצאה: ${fmt(pctBp(o.defect, 8000))}.`, 'הליקוי עצמו נשאר, והתיקון יהיה עליך.'];
    if (a.args.how === 'second') { const t = nonbank.topUpQuote(st, o, { price: priceNow(inst), checked: !!inst.data.checked.eng }); if (!t.ok) return [t.text];
      return [`המחיר: ${fmt(priceNow(inst))}. מהחשבון יוצאים היום ${fmt(t.cash)} (הון עצמי, מס רכישה ועורך דין, אחרי ההשלמה).`, ...t.lines, inst.data.checked.eng == null ? 'הנכס לא נבדק. ליקוי שיתגלה אחרי הקנייה יהיה עליך.' : null, 'אי אפשר לבטל את הקנייה.'].filter(Boolean); }
    const q = property.buyQuote(st, o, buyOpt(st, inst, a.args.how)), lines = [`המחיר: ${fmt(q.priceLocal)}. מס רכישה ${fmt(q.tax)} ועורך דין ${fmt(q.lawyer)}.`, `מהחשבון יוצאים היום ${fmt(q.cash)}.`];
    if (q.owed > 0) lines.push(`משכנתה של ${fmt(q.owed)} ל־${q.months} חודשים, בריבית ${pc(q.rateBp)} (פריים ועוד ${pc(R.mortgage.spreadBp)}): ${fmt(q.payment)} בכל יום חיובים. ההחזר משתנה כשהפריים משתנה.`);
    lines.push(o.tenantMonths > 0 ? `השוכר נשאר, ושכר הדירה (${fmt(o.rent)}) מגיע ביום החיובים.` : 'הנכס ריק: עד שיימצא שוכר אין הכנסה.');
    if (inst.data.checked.eng == null) lines.push('הנכס לא נבדק. ליקוי שיתגלה אחרי הקנייה יהיה עליך.');
    lines.push('מכירה בעתיד לוקחת חודשים ועולה כסף. אי אפשר לבטל את הקנייה.');
    return lines;
  },
  run(st, inst, a, env) {
    const o = inst.data.offer;
    if (a.id === 'inspect-eng') {
      property.payInspection(st, o, a.money);
      inst.data.checked.eng = st.clock.day; const time = env.advance(2);
      return { lines: [o.defect > 0 ? `המהנדס מצא ליקוי. התיקון יעלה כ־${fmt(o.defect)}.` : 'המהנדס לא מצא ליקוי.'], time, exit: false };
    }
    if (a.id === 'ask-cut') { inst.data.discount = pctBp(o.defect, 8000); return { lines: [`המוכר הסכים: המחיר ירד ב־${fmt(inst.data.discount)} ל־${fmt(priceNow(inst))}.`], exit: false }; }
    if (a.args.how === 'second') { const t = nonbank.topUpQuote(st, o, { price: priceNow(inst), checked: !!inst.data.checked.eng }); if (!t.ok) return t;
      const r2 = property.buy(st, o, t.buy); if (!r2.ok) return r2;
      return { lines: [`הנכס שלך: ${o.name}. יצאו מהחשבון ${fmt(r2.cash)}.`, `שתי משכנתאות: ${fmt(t.bank.payment)} לבנק ו־${fmt(t.second.payment)} למלווה החוץ־בנקאי, בכל יום חיובים מהחודש הבא.`, 'את הנכס רואים ומנהלים במסך "גלובוס".'], asset: r2.id, exit: true, status: 'bought' }; }
    const r = property.buy(st, o, buyOpt(st, inst, a.args.how)); if (!r.ok) return r;
    return { lines: [`הנכס שלך: ${o.name}. יצאו מהחשבון ${fmt(r.cash)}.`, r.owed > 0 ? `המשכנתה: ${fmt(r.payment)} בכל יום חיובים.` : 'בלי משכנתה.', 'את הנכס רואים ומנהלים במסך "גלובוס".'], asset: r.id, exit: true, status: 'bought' };
  },
});

/* ------------------------------------------------------------------ the bank's investment desk: the fund */
const BK = FUND.banker;
const unitPrice = (st) => invest.floorMulDiv(10000, st.world.market.fundPpm, 1000000);      // the price of a ₪100 unit of the opening day
function yearOf(st) { const h = st.world.market.hist, now = st.world.market.fundPpm, back = h.length >= 12 ? h[h.length - 12][1] : h.length ? h[0][1] : now; let worst = 0; for (let i = 1; i < h.length; i++) worst = Math.min(worst, Math.round((h[i][1] - h[i - 1][1]) * 10000 / h[i - 1][1])); return { months: Math.min(12, h.length), bp: Math.round((now - back) * 10000 / back), worstBp: worst }; }
const sgn = (bp) => (bp >= 0 ? '+' : '−') + pc(Math.abs(bp));
export const bank = desk({
  id: 'bank', title: 'דלפק ההשקעות בבנק — ' + FUND.name, who: { name: BK.name, g: BK.g, role: 'יועץ ההשקעות של הבנק', mood: 'זהיר' },
  intro: () => `${BK.name} פותח את דף הקרן. המחיר של היום נכון עד יום החיובים הבא, ואז הוא מתעדכן — למעלה או למטה.`,
  none: (st) => (st.arrangement && st.world.fund.units === 0 ? 'עברת ליד הבנק. בזמן הסדר חוב אי אפשר לקנות יחידות בקרן.' : null),
  make: () => ({ checked: {} }),
  sheet: (st, inst, open) => { const n = cycleNext(st), d = n ? Math.max(0, n.due - st.clock.day) : 0;
    return { priceLabel: 'מחיר יחידה היום', sections: { offer: 'קנייה ומכירה' }, offerNote: 'אין כאן משא ומתן: המחיר הוא מחיר השוק של היום, והעמלות קבועות.',
      keyline: [`מחיר יחידה היום: ${fmt(unitPrice(st))}`, `בחשבון שלך: ${fmt(st.household.cash)}`, open ? (d > 0 ? `המחיר מתעדכן ביום החיובים, בעוד ${d === 1 ? 'יום אחד' : d + ' ימים'}` : 'המחיר מתעדכן היום, ביום החיובים') : 'הביקור הסתיים'] }; },
  numbers: (st) => { const n = cycleNext(st); return { price: unitPrice(st), daysLeft: n ? Math.max(0, n.due - st.clock.day) : 0 }; },
  facts(st) {
    const f = st.world.fund, y = yearOf(st), val = invest.fundValue(st);
    const out = [
      { id: 'price', label: 'מחיר יחידה היום', value: fmt(unitPrice(st)) + ' (יחידה שעלתה ₪100 ביום שהתחלת)', source: 'seen' },
      { id: 'past', label: 'מה קרה עד עכשיו', value: y.months >= 2 ? `ב־${y.months} החודשים האחרונים: ${sgn(y.bp)}. החודש הגרוע ביותר: ${sgn(y.worstBp)}. העבר לא אומר מה יקרה` : y.months === 1 ? `יש רק חודש אחד של היסטוריה: ${sgn(y.bp)}. זה מעט מדי כדי ללמוד ממנו משהו` : 'עוד אין היסטוריה של מחירים', source: 'seen' },
      { id: 'promise', label: 'תשואה מובטחת', value: 'אין. המחיר עולה ויורד עם המשק, ובהאטה המחיר יורד בממוצע', source: 'owner' },
      { id: 'fees', label: 'עמלות', value: `${pc(FUND.buyFeeBp)} בקנייה, ${pc(FUND.sellFeeBp)} במכירה, ודמי ניהול של ${pc(FUND.mgmtBp)} בשנה שיורדים מהיחידות כל חודש`, source: 'owner' },
      { id: 'liquid', label: 'נזילות ומס', value: `כסף ממכירה מגיע לחשבון אחרי ${FUND.settleDays} ימים. על רווח משלמים מס של ${pc(FUND.taxBp)} (הנחה של המשחק)`, source: 'owner' },
    ];
    if (f.units > 0) { const q = invest.sellQuote(st); out.push({ id: 'mine', label: 'מה יש לך בקרן', value: `שווי היום ${fmt(val)}; שילמת עליהן ${fmt(f.cost)}; מכירה של הכול היום תשאיר בחשבון ${fmt(q.net)}`, source: 'seen' }); }
    return out;
  },
  missing: () => [],
  questions: {
    lose: { label: 'אפשר להפסיד כסף?', answer: (st) => { const y = yearOf(st); return 'כן. ' + (y.months ? `בחודש הגרוע ביותר של השנה האחרונה המחיר זז ${sgn(y.worstBp)}.` : '') + ' מי שצריך את הכסף דווקא בחודש רע מוכר בהפסד.'; } },
    when: { label: 'מתי אפשר להוציא את הכסף?', answer: () => `בכל יום. המחיר נקבע ביום המכירה, והכסף מגיע אחרי ${FUND.settleDays} ימים — לא באותו רגע.` },
    cushion: { label: 'כמה כדאי לשים?', answer: () => 'את זה אני לא אומר. רק זה: כסף שצריך לחשבונות של החודשים הקרובים לא שמים במקום שיכול לרדת.' },
  },
  acts(st) {
    const f = st.world.fund, out = [];
    for (const s of FUND.steps) { const amount = indexed(S(s), 1000000), q = invest.buyQuote(st, amount); out.push({ id: 'buy-' + s, type: 'buy', label: `לקנות יחידות ב־${fmt(amount)}`, money: amount, confirm: true, essential: s === FUND.steps[0], args: { amount }, block: block(q), again: true }); }
    if (f.units > 0) {
      const half = Math.floor(f.units / 2), qa = invest.sellQuote(st);
      if (half > 0) { const qh = invest.sellQuote(st, half); out.push({ id: 'sell-half', type: 'sell', label: `למכור חצי: יגיעו ${fmt(qh.net)} בעוד ${FUND.settleDays} ימים`, confirm: true, essential: true, args: { part: 'half' }, again: true }); }
      out.push({ id: 'sell-all', type: 'sell', label: `למכור הכול: יגיעו ${fmt(qa.net)} בעוד ${FUND.settleDays} ימים`, confirm: true, essential: true, args: { part: 'all' }, again: true });
    }
    return out;
  },
  lines(st, inst, a) {
    if (a.type === 'buy') { const q = invest.buyQuote(st, a.args.amount); return [`מהחשבון יוצאים ${fmt(q.amount)}: עמלת קנייה ${fmt(q.fee)}, והשאר (${fmt(q.invested)}) קונה יחידות במחיר של היום.`, 'אין תשואה מובטחת: השווי יכול לרדת מתחת למה ששילמת.', `מכירה: עמלה של ${pc(FUND.sellFeeBp)}, מס על רווח, והכסף מגיע אחרי ${FUND.settleDays} ימים.`]; }
    const f = st.world.fund, q = invest.sellQuote(st, a.args.part === 'all' ? f.units : Math.floor(f.units / 2));
    return [`שווי היחידות היום: ${fmt(q.gross)}. עמלת מכירה ${fmt(q.fee)}` + (q.tax > 0 ? `, מס על הרווח ${fmt(q.tax)}.` : '.'), q.gain >= 0 ? `רווח לעומת מה ששילמת: ${fmt(q.gain)}.` : `הפסד לעומת מה ששילמת: ${fmt(-q.gain)}.`, `לחשבון יגיעו ${fmt(q.net)} ב־${dateText(st.clock.day + FUND.settleDays)}.`];
  },
  run(st, inst, a) {
    if (a.type === 'buy') { const r = invest.buyFund(st, a.args.amount); if (!r.ok) return r; return { lines: [`נקנו יחידות ב־${fmt(r.invested)} (עמלה ${fmt(r.fee)}).`, 'השווי מתעדכן בכל יום חיובים. רואים אותו במסך "גלובוס".'], exit: false }; }
    const f = st.world.fund, r = invest.sellFund(st, a.args.part === 'all' ? f.units : Math.floor(f.units / 2)); if (!r.ok) return r;
    return { lines: [`היחידות נמכרו. ${fmt(r.net)} יגיעו לחשבון ב־${dateText(r.due)}.`, r.gain >= 0 ? `רווח: ${fmt(r.gain)}, מס: ${fmt(r.tax)}.` : `הפסד: ${fmt(-r.gain)}.`], exit: false };
  },
});
export const DESKS = Object.freeze({ college, realty, bank });
