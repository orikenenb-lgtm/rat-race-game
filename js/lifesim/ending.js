// מסלול חיים — THE END OF A LIFE: the facts of the summary screen (ui/views/ending.js), read from the saved state and nothing else. Pure; changes nothing.
// A life ends when chapter 22 is complete ('chapter'), at the age cap ('age') or when the player chooses ('choice') — sim/legacy22.js `finish`. Every line here is derived from what the player did: the chapters and the age each opened at, the people and where each relationship stands,
// the dream and what the numbers say about it, the money lessons that the life itself shows, the final net worth in plain terms, and what was given or handed on. No line says what was right, and none is the same for every life.
import { ECON } from './content/economy.js';
import { CHAPTERS, chapterOf } from './content/chapters/index.js';
import { DREAMS } from './content/openings.js';
import { netWorth, liabilities, ageYears } from './state.js';
import { peopleView } from './story.js';
import { unitOf } from './sim/partnership.js';
import { stateOf as lgOf } from './sim/legacy22.js';
import { fmt } from './money.js';
import { STAGE_NAME, KIND_NAME, CAUSE_NAME, MENTEE, pc } from './content/legacy22.js';

const CLOSE = ['עוד רחוק', 'מכרים', 'קשר רגיל', 'קשר טוב', 'קרובים', 'קרובים מאוד'];
const TRUST = ['בלי אמון', 'אמון שברירי', 'אמון קטן', 'אמון טוב', 'אמון חזק', 'אמון מלא'];
const ageAt = (st, month) => Math.floor((ECON.startAgeMonths + month) / 12);
const monthsText = (n) => (n === 1 ? 'חודש אחד' : n === 2 ? 'חודשיים' : n + ' חודשים');
const yearsText = (n) => (n === 1 ? 'שנה אחת' : n === 2 ? 'שנתיים' : n + ' שנים');

/** The path through the chapters: which were opened, at what age, and which were completed. */
export function pathOf(st) {
  const w = st.world, out = [];
  if (!w) return out;
  out.push({ n: 1, name: 'השנה הראשונה', age: ageAt(st, 0), month: 0, done: st.goals && st.goals.completedMonth != null ? ageAt(st, st.goals.completedMonth) : null });
  for (const n of Object.keys(w.opened || {}).map(Number).filter((x) => x > 1).sort((a, b) => a - b)) {
    const c = chapterOf(n, st.rules), g = w.goals && w.goals[n];
    out.push({ n, name: c ? c.name : 'פרק ' + n, age: ageAt(st, w.opened[n]), month: w.opened[n], done: g && g.completed != null ? ageAt(st, g.completed) : null });
  }
  return out;
}
/** The people met and where each stands. A person who left the story says so; a person who stayed says how close and how trusted. */
export function peopleOf(st) {
  const out = peopleView(st).filter((x) => x.met).map((x) => ({ id: x.id, name: x.name, role: x.role, closeness: x.closeness, trust: x.trust, left: x.left, text: x.left != null ? 'ההיכרות נגמרה בחודש ' + (x.left + 1) : CLOSE[Math.max(0, Math.min(5, x.closeness))] + ' · ' + TRUST[Math.max(0, Math.min(5, x.trust))] }));
  const l = lgOf(st); if (l && l.ment.starts > 0) out.push({ id: 'mentee', name: MENTEE.name, role: 'צעירה שליוויתם', closeness: null, trust: null, left: null, text: STAGE_NAME[l.ment.stage] + ' · ' + monthsText(l.ment.m) + ' של חניכה' });
  return out;
}
const memTags = (st, ids) => { const S = st.story; let n = 0; if (S && S.people) for (const id of ids) { const p = S.people[id]; if (p) n += p.memory.filter((m) => ['helped_money', 'helped_time', 'paid_share', 'lent', 'home_deal', 'showed_up'].includes(m.tag)).length; } return n; };
/** The dream chosen at 18, what the player said of it in the last chapter (if they did), and one fact from the numbers. */
export function dreamOf(st) {
  const d = DREAMS.find((x) => x.id === st.person.dream) || { id: st.person.dream, name: st.person.dream, line: '' }, l = lgOf(st), w = st.world, nw = netWorth(st), outgo = Math.max(1, unitOf(st));
  const own = (w.props || []).some((p) => p && p.home && p.status !== 'sold'), biz = st.assets.filter((a) => a && a.kind === 'business'), years = Math.floor(nw / (outgo * 12));
  const fact = { home: own ? 'יש בית שהוא שלך.' : 'עוד אין בית שהוא שלך.', independence: nw > 0 ? 'השווי הנקי מכסה ' + yearsText(Math.max(0, years)) + ' של הוצאות הבית.' : 'עוד אין שווי נקי שמכסה הוצאות.',
    parents: memTags(st, ['family', 'parentb']) > 0 ? 'עזרת בבית ' + memTags(st, ['family', 'parentb']) + ' פעמים שנשארו בזיכרון.' : 'הבית הסתדר גם בלי הרבה עזרה כספית ממך.',
    family_biz: biz.length ? (biz.some((a) => a.status === 'active') ? 'העסק עוד פעיל.' : 'העסק נסגר או הועבר הלאה.') : 'עוד לא נבנה עסק.', global: (w.countries || []).length > 1 ? 'הדרך עברה ב־' + (w.countries.length) + ' מדינות.' : 'הדרך נשארה במדינה אחת.',
    balance: 'בדרך הכרת ' + peopleView(st).filter((x) => x.met).length + ' אנשים, ו־' + monthsText(st.work.employedMonths) + ' עם משכורת.' }[d.id] || '';
  return { id: d.id, name: d.name, line: d.line, out: l && l.dream ? l.dream.out : null, outText: l && l.dream ? { kept: 'נשאר החלום שלך', moved: 'החלום השתנה בדרך', open: 'החלום עוד בדרך' }[l.dream.out] : null, fact };
}
/** The lessons this life actually lived: each one only when the state shows it. Never more than five; never filler. */
export function lessonsOf(st) {
  const w = st.world, out = [], rec = st.record || {}, done = (id) => Object.keys(w.goals || {}).filter((n) => w.goals[n] && w.goals[n].done && w.goals[n].done[id] != null).length, l = lgOf(st), outgo = Math.max(1, unitOf(st));
  const cushion = Math.floor(st.household.cash / outgo);
  if (done('reserve') > 0) out.push(`כרית ביטחון: ${done('reserve') === 1 ? 'בפרק אחד' : 'ב־' + done('reserve') + ' פרקים'} היא הייתה יעד שהושג, ובסוף בחשבון עומדים ${monthsText(Math.max(0, cushion))} של הוצאות.`);
  else if (cushion >= 3) out.push(`בסוף בחשבון עומדים ${monthsText(cushion)} של הוצאות: כרית שהצטברה בלי יעד.`);
  if (rec.arrangements > 0) out.push(`${rec.arrangements === 1 ? 'הסדר חוב אחד' : rec.arrangements + ' הסדרי חוב'} בדרך — ${st.arrangement ? 'אחד עוד פעיל' : 'כולם נסגרו'}, והחיים המשיכו.`);
  else if (st.shock && st.shock.count > 0 && st.arrears.balance === 0) out.push(`${st.shock.count === 1 ? 'הוצאה לא צפויה אחת' : st.shock.count + ' הוצאות לא צפויות'} בדרך, וכולן נסגרו בלי חשבון שלא שולם.`);
  if ((st.contracts || []).some((c) => c.kind === 'partnership' && c.pt && c.pt.written && c.status !== 'declined' && c.status !== 'proposed')) out.push('שותפות שנכתבה על הנייר מההתחלה: מי נכנס, מה יוצא, ואיך נפרדים.');
  if (done('sources') > 0) out.push('הכנסה שלא עומדת על רגל אחת: ' + (done('sources') === 1 ? 'מקור שני עמד' : 'מקור שני עמד ב־' + done('sources') + ' פרקים') + ' כשהראשון נחלש.');
  if (l && l.heirs) out.push('תכנון להמשכיות: נחתם בחודש ' + (l.heirs.m + 1) + ', לפני שמישהו שאל.');
  if (l && l.daf.dep > 0) out.push(`נתינה כתוכנית: ${fmt(l.daf.dep)} הופרשו לקרן, ${fmt(l.daf.out)} כבר חולקו, והזיכוי הצטמצם ל־${fmt(l.daf.cred)}.`);
  if (l && l.ment.m > 0) out.push(`זמן כמשאב: ${monthsText(l.ment.m)} של חניכה נלקחו מהחודש, ואפשר לראות את התוצאה אצל תמר.`);
  if ((w.props || []).some((p) => p && p.home && p.status !== 'sold')) out.push('בית משלך: המשכנתא, ההון וההחזר החודשי נשארו בתוך מה שהבית יכול לשאת.');
  if (!out.length) out.push(`החיים האלה נמשכו ${monthsText(st.month)}, ו־${monthsText(st.work.employedMonths)} מהם עם משכורת.`);
  return out.slice(0, 5);
}
export function moneyOf(st) {
  const nw = netWorth(st), open = st.goals ? st.goals.openNetWorth : 0, debts = liabilities(st), cash = st.household.cash;
  return { nw, open, delta: nw - open, cash, debts, other: nw - cash + debts, unit: unitOf(st), years: Math.floor(nw / (Math.max(1, unitOf(st)) * 12)) };
}
export function givingOf(st) {
  const l = lgOf(st); if (!l) return null; const d = l.daf, s = l.succ;
  return { dep: d.dep, out: d.out, bal: d.bal, cred: d.cred, plan: d.plan ? { amt: d.plan.amt, causes: CAUSE_NAME[d.plan.causes] } : null, ment: l.ment.m, stage: l.ment.stage, heirs: l.heirs ? { share: l.heirs.share, text: l.heirs.share > 0 ? pc(l.heirs.share) + ' מהרכוש לנושאים' : 'הכול למשפחה' } : null,
    succ: s ? { kind: s.kind, name: s.name, text: KIND_NAME[s.kind], price: s.price, recv: s.recv } : null };
}
/** Everything the end screen shows. kind: how the life ended; `short` is true for a life that did not reach the last chapter's end (age cap or a choice): fewer sections. */
export function endingView(st) {
  const e = (st.world && st.world.end) || { m: st.month, kind: 'choice' }, short = e.kind !== 'chapter';
  return { kind: e.kind, month: e.m, age: ageYears(st), months: st.month, seed: st.seed, short, path: pathOf(st), people: short ? [] : peopleOf(st), dream: dreamOf(st), lessons: short ? [] : lessonsOf(st), money: moneyOf(st), giving: short ? null : givingOf(st),
    chapters: CHAPTERS.filter((c) => c.status === 'built').length };
}
