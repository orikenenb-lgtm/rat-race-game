// מסלול חיים — THE WORLD MODEL: what the globe, its markers, its cards and its list alternative show (brief v2 §20).
// Pure: a function of the saved state. No DOM, no three.js — the 3D globe (globe/globe3d.js) and the list (ui/views/globe.js)
// draw THIS object, so the two always carry the same data, and a Node test can check every number against the state.
// Nothing here is written for the screen: every line comes from the state — the ledger (month totals by asset), the
// assets, the loans, the chapter goals (sim/goals.js, sim/chapters.js) and the personal history the engine recorded when
// things happened (state.world.history, a property's events, a business's monthly results).
//   country ≠ chapter ≠ asset: a country lists the assets that stand in it and the chapters that play in it; a chapter
//   lists its goals; an asset names its country. Owning assets of a country is never a condition for a chapter.
import { fmt } from '../money.js';
import { entriesOf } from '../ledger.js';
import { dateText } from '../clock.js';
import { netWorth, netWorthBook, realisable, liabilities } from '../state.js';
import { COUNTRIES, countryById } from '../content/chapters/countries.js';
import { PROPERTY } from '../content/property/market.js';
import { FUND } from '../content/invest/fund.js';
import { TEMPLATES, BACKGROUNDS } from '../content/openings.js';
import { jobById } from '../content/jobs.js';
import { chapterList, goalsOf, atEndOfBuilt, chapterOf } from '../sim/chapters.js';
import * as property from '../sim/property.js';
import * as invest from '../sim/invest.js';
import { studyView } from '../sim/study.js';
import { careerView } from '../sim/career.js';
import { offerOf } from './decisions.js';

const pc = (bp) => (bp / 100).toFixed(1).replace(/\.0$/, '') + '%';
const monthText = (m) => { const y = Math.floor(m / 12) + 1, mo = (m % 12) + 1; return `חודש ${mo}, שנה ${y}`; };
export const KIND_NAME = Object.freeze({ business: 'עסק', stake: 'חלק בשותפות', property: 'נכס מניב', fund: 'יחידות בקרן', study: 'לימודים', job: 'עבודה' });
const WHY_OUT = { unpaid: 'השוכר לא שילם פעמיים ועזב', neglect: 'השוכר עזב אחרי שתיקון חיכה יותר מדי', 'lease-end': 'השוכר לא חידש את החוזה' };
/** One recorded fact → one Hebrew line. Types written by sim/property.js, study.js, career.js, chapters.js, decisions.js. */
export function eventText(e) {
  const d = e.d || {};
  switch (e.t) {
    case 'bought': return `נקנה ב־${fmt(d.price)}: ${fmt(d.down)} מכספך` + (d.owed > 0 ? `, ${fmt(d.owed)} במשכנתה ל־${d.months} חודשים` : ', בלי הלוואה') + `; מסים ושכר טרחה ${fmt(d.costs)}` + (d.checked ? '; אחרי בדיקת מהנדס' : '; בלי בדיקה') + (d.tenant ? '; עם שוכר' : '; ריק');
    case 'repair-asked': return (d.why === 'defect' ? (d.known ? 'הליקוי שנמצא בבדיקה דורש תיקון' : 'התגלה ליקוי שלא נבדק לפני הקנייה') : 'השוכר ביקש תיקון') + `: ${fmt(d.cost)}`;
    case 'repaired': return `התיקון נעשה: ${fmt(d.cost)}` + (d.forced ? ' — אחרי שחיכה עד שאי אפשר היה לדחות, ולכן יקר יותר' : d.waited ? ` — אחרי ${d.waited === 1 ? 'חודש' : d.waited + ' חודשים'} של המתנה` : ' — באותו חודש');
    case 'repair-waits': return `תיקון מחכה כבר ${d.months === 1 ? 'חודש' : d.months + ' חודשים'}` + (d.tired ? ' (לא היה לך כוח לטפל בו)' : '') + `; היחסים עם השוכר ${d.rel} מתוך ${PROPERTY.care.relMax}`;
    case 'rent-missed': return 'השוכר לא שילם החודש' + (d.late >= 2 ? ' — פעם שנייה ברצף' : '');
    case 'tenant-out': return WHY_OUT[d.why] || 'השוכר עזב';
    case 'tenant-in': return `נכנס שוכר חדש: ${fmt(d.rent)} בחודש` + (d.after > 0 ? `, אחרי ${d.after === 1 ? 'חודש ריק אחד' : d.after + ' חודשים ריקים'}` : '');
    case 'lease-renewed': return `השוכר חידש את החוזה לשנה: ${fmt(d.rent)} בחודש`;
    case 'care': return d.care === 'prompt' ? 'החלטת: תיקונים נעשים מיד' : 'החלטת: תיקונים נדחים';
    case 'manage': return d.manage === 'agent' ? 'הנכס עבר לחברת ניהול' : 'הנכס עבר לניהול שלך';
    case 'listed': return d.quick ? 'הוצע למכירה מהירה' : `הוצע למכירה (צפי: ${d.months} חודשים)`;
    case 'unlisted': return 'ירד מהשוק';
    case 'sale-stuck': return `המכירה לא נסגרה: המחיר לא כיסה את המשכנתה, וחסרו ${fmt(d.short)}`;
    case 'sold': return `נמכר ב־${fmt(d.price)}` + (d.loan > 0 ? `; המשכנתה (${fmt(d.loan)}) סולקה` : '') + `; לחשבון נכנסו ${fmt(d.net)}` + (d.gain >= 0 ? `; רווח ${fmt(d.gain)}` : `; הפסד ${fmt(-d.gain)}`);
    case 'study-start': return `נרשמת ללימודי תעודה: ${fmt(d.tuition)}` + (d.offBp ? ` (אחרי מלגה של ${pc(d.offBp)})` : '') + `, מתוכם ${fmt(d.deposit)} דמי הרשמה`;
    case 'study-done': return `סיימת את לימודי התעודה אחרי ${d.months} חודשים; שולמו ${fmt(d.paid)}`;
    case 'study-dropped': return `עזבת את הלימודים; ${fmt(d.paid)} ששולמו לא חזרו`;
    case 'study-lapsed': return `מסלול הלימודים נסגר בלי תעודה; ${fmt(d.paid)} ששולמו לא חזרו`;
    case 'promoted': return `קידום לדרגה ${d.to}: עוד ${fmt(d.raise)} בחודש ברוטו`;
    case 'promo-refused': return `ביקשת קידום לדרגה ${d.to}, ולא היה תקן פנוי`;
    case 'chapter-open': return `נפתח פרק ${d.n}: ${(chapterOf(d.n) || {}).name || ''}`;
    case 'chapter-done': return `יעדי פרק ${d.n} הושלמו`;
    case 'goal-lost': return `יעד של פרק ${d.n} הפסיק להיספר`;
    case 'goal-regained': return `יעד של פרק ${d.n} חזר להיספר`;
    case 'offer-passed': return `ויתרת על הצעה: ${d.name}`;
    default: return null;
  }
}
const timeline = (list) => list.map((e) => ({ m: e.m, when: monthText(e.m), text: eventText(e) })).filter((x) => x.text);

/** Last closed month's income and expenses by country and by asset, from the ledger entries of that month. */
function monthFlows(st) {
  const m = st.cycle ? st.month - 1 : st.month, by = {}, country = {}, add = (k) => (by[k] ||= { income: 0, expense: 0 });
  const propCountry = {}; for (const p of st.world.props) propCountry[p.id] = p.country;
  if (m >= 1) for (const e of entriesOf(st, m)) {
    const pm = /:prop:(p\d+):/.exec(e.key), bm = /:biz:([a-z0-9_-]+):/.exec(e.key), fm = /:fund:/.test(e.key);
    const asset = pm ? pm[1] : bm ? bm[1] : fm ? 'fund' : null, c = pm ? propCountry[pm[1]] || 'il' : 'il';
    let inc = 0, exp = 0; for (const [acct, amt] of e.lines) { if (acct.startsWith('I:')) inc -= amt; else if (acct.startsWith('X:')) exp += amt; }
    if (!inc && !exp) continue;
    const cc = (country[c] ||= { income: 0, expense: 0 }); cc.income += inc; cc.expense += exp;
    if (asset) { const a = add(asset); a.income += inc; a.expense += exp; }
  }
  return { m, country, asset: by };
}
const loanOf = (st, id) => (id == null ? null : st.loans.find((l) => l.id === id) || null);

/** The card of one owned thing. Every field is read from the state. */
function businessCard(st, a, flows) {
  const loan = loanOf(st, a.loanId), fl = flows.asset[a.id] || { income: 0, expense: 0 }, stake = a.kind === 'stake';
  const owed0 = loan ? loan.principal : 0;
  return { id: a.id, kind: a.kind, kindName: KIND_NAME[a.kind], name: a.name, country: 'il', status: a.status, since: a.since, sinceText: dateText(a.since),
    financed: stake ? (a.price > 0 ? `שילמת ${fmt(a.price)} מכספך על החלק שלך` : 'החלק שלך ניתן תמורת עבודה, בלי כסף') : loan || a.loanId != null ? `מחיר ${fmt(a.price)}: ${fmt(a.price - owed0)} מכספך` + (loan ? `, והשאר בתשלומים לבעלים הקודם (נשארו ${fmt(loan.balance)})` : ', והתשלומים לבעלים הקודם הסתיימו') : `מחיר ${fmt(a.price)}, שולם כולו מכספך`,
    partners: stake ? 'שותפות: החלק שלך רשום בספרים לפי מה שהשקעת; השותף מנהל את הדוכן איתך' : 'בלי שותפים. עובד אחד בשכר',
    value: realisable(a), book: a.book, debt: loan ? loan.balance : 0, income: fl.income, expense: fl.expense, cashflow: fl.income - fl.expense,
    state: a.status !== 'active' ? 'נסגר' : stake ? (a.season && st.month <= a.season.until ? 'העונה פעילה' : 'בין עונות') : `${a.months} חודשים פעיל`,
    events: stake ? (a.last ? [{ m: a.last.m, when: monthText(a.last.m), text: a.last.writeDown > 0 ? `סוף עונה: החלק ירד בערכו ב־${fmt(a.last.writeDown)}` : `סוף עונה: נכנסו ${fmt(a.last.net)} אחרי מס` }] : [])
      : (a.history || []).slice(-6).map(([k, rev, net]) => ({ m: null, when: 'חודש ' + k + ' בעסק', text: `מחזור ${fmt(rev)}, ${net >= 0 ? 'רווח אחרי מס ' + fmt(net) : 'הפסד ' + fmt(-net)}` })),
    actions: !stake && a.status === 'active' ? [{ kind: 'close-business', args: { id: a.id }, label: 'לסגור את העסק…' }] : [] };
}
function propertyCard(st, p, flows) {
  const loan = loanOf(st, p.loanId), fl = flows.asset[p.id] || { income: 0, expense: 0 }, sold = p.status === 'sold', A = PROPERTY.care, rent = p.cur === 'ILS' ? p.rent : invest.toLocal(p.rent, st.world.market.eurPpm);
  const actions = sold ? [] : [
    p.care === 'prompt' ? { kind: 'prop-care', args: { id: p.id, care: 'minimal' }, label: 'לדחות תיקונים…' } : { kind: 'prop-care', args: { id: p.id, care: 'prompt' }, label: 'לתקן מיד…' },
    PROPERTY.kinds[p.kind].agentOnly ? null : p.manage === 'self' ? { kind: 'prop-manage', args: { id: p.id, manage: 'agent' }, label: 'להעביר לחברת ניהול…' } : { kind: 'prop-manage', args: { id: p.id, manage: 'self' }, label: 'לנהל לבד…' },
    p.status === 'listed' ? { kind: 'prop-unlist', args: { id: p.id }, label: 'להוריד מהשוק…' } : { kind: 'prop-list', args: { id: p.id, quick: false }, label: 'להציע למכירה…' },
    p.status === 'listed' ? null : { kind: 'prop-list', args: { id: p.id, quick: true }, label: 'מכירה מהירה…' }].filter(Boolean);
  return { id: p.id, kind: 'property', kindName: KIND_NAME.property, name: p.name, country: p.country, status: p.status, since: p.since, sinceText: dateText(p.since),
    financed: `מחיר ${fmt(p.paid)}: ${fmt(p.down)} מכספך` + (p.owed0 > 0 ? `, ${fmt(p.owed0)} במשכנתה` + (loan ? ` (נשארו ${fmt(loan.balance)}, ${fmt(loan.payment)} בחודש)` : sold ? ' (סולקה במכירה)' : ' (נפרעה)') : ', בלי הלוואה') + `; מסים, שכר טרחה והמרה ${fmt(p.buyCosts)}`,
    partners: 'בלי שותפים — בבעלותך המלאה' + (sold ? '' : p.manage === 'agent' ? '; מנוהל בידי חברת ניהול' : '; בניהול שלך'),
    value: property.propRealisable(st, p), book: p.book, debt: loan ? loan.balance : 0, income: fl.income, expense: fl.expense, cashflow: fl.income - fl.expense,
    state: sold ? `נמכר ב${monthText(p.sold.m)}` : (p.status === 'listed' ? `מוצע למכירה (צפי: ${monthText(p.listing.due)}) · ` : '') + (p.lease ? `שוכר משלם ${fmt(rent)} בחודש, חוזה עד ${monthText(p.lease.until)}; יחסים ${p.rel} מתוך ${A.relMax}` : `ריק כבר ${p.vacant} חודשים`) + (p.request ? ` · תיקון מחכה (${fmt(p.cur === 'ILS' ? p.request.cost : invest.toLocal(p.request.cost, st.world.market.eurPpm))})` : ''),
    totals: { rent: p.total.rent, costs: p.total.costs, repairs: p.total.repairs, tax: p.total.tax, net: p.total.net, vacant: p.total.vacant, months: p.months },
    events: timeline(p.events.slice(-12)), actions };
}
function fundCard(st, flows) {
  const f = st.world.fund, fl = flows.asset.fund || { income: 0, expense: 0 }, val = invest.fundValue(st), pend = invest.pendingTotal(st);
  const evText = (e) => (e.t === 'buy' ? `קנית יחידות ב־${fmt(e.d.amount)} (עמלה ${fmt(e.d.fee)})` : e.t === 'sell' ? `מכרת יחידות: ${fmt(e.d.net)} אחרי עמלה ומס` + (e.d.gain >= 0 ? `, רווח ${fmt(e.d.gain)}` : `, הפסד ${fmt(-e.d.gain)}`) : `הכסף מהמכירה הגיע לחשבון: ${fmt(e.d.amount)}`);
  return { id: 'fund', kind: 'fund', kindName: KIND_NAME.fund, name: FUND.name, country: 'il', status: 'active', since: null, sinceText: f.since == null ? '—' : monthText(f.since),
    financed: `עלות היחידות שבידך: ${fmt(f.cost)}, כולה מכספך. עמלות עד היום: ${fmt(f.fees)}`, partners: 'בלי שותפים',
    value: invest.fundRealisable(st), book: invest.fundBook(st), debt: 0, income: fl.income, expense: fl.expense, cashflow: fl.income - fl.expense,
    state: (f.units > 0 ? `שווי היום ${fmt(val)} (${val >= f.cost ? 'מעל' : 'מתחת ל'}מה ששולם)` : 'אין יחידות') + (pend ? ` · ${fmt(pend)} בדרך לחשבון` : ''),
    events: f.events.slice(-8).map((e) => ({ m: e.m, when: monthText(e.m), text: evText(e) })),
    actions: f.units > 0 ? [{ kind: 'fund-sell', args: { part: 'half' }, label: 'למכור חצי…' }, { kind: 'fund-sell', args: { part: 'all' }, label: 'למכור הכול…' }] : [] };
}

function opportunities(st, c) {
  const out = [], w = st.world;
  if (c.id === 'il') {
    const cv = careerView(st), sv = studyView(st);
    if (cv && cv.next) out.push({ id: 'promo', title: 'קידום בעבודה: ' + cv.next.title, lines: cv.next.can ? [`תוספת של ${cv.next.raiseText} בחודש ברוטו. הסיכוי שיש תקן פנוי עכשיו: ${pc(cv.next.chanceBp)}.`] : ['עוד חסר: ' + cv.next.missing.join('; ') + '.'],
      actions: cv.next.can ? [{ kind: 'promo-ask', args: {}, label: 'לבקש קידום…' }] : [] });
    else if (!st.job) out.push({ id: 'job', title: 'עבודה', lines: ['אין כרגע עבודה. מועמדות מגישים במסך "תוכנית".'], actions: [] });
    if (sv) out.push({ id: 'study', title: 'הלימודים שלך: ' + sv.name, lines: [`${sv.progress} מתוך ${sv.need} בלוקים. ${sv.paused ? 'בהפסקה' : 'פעיל'}. נשאר לשלם ${fmt(sv.left)}; נשארו ${sv.monthsLeft} חודשים לסיים.`],
      actions: [sv.paused ? { kind: 'study-pause', args: { paused: false }, label: 'לחזור ללימודים…' } : { kind: 'study-pause', args: { paused: true }, label: 'להפסיק לזמן מה…' }, { kind: 'study-drop', args: {}, label: 'לעזוב את הלימודים…' }] });
    else if (!Object.keys(w.certs).length) out.push({ id: 'study', title: 'לימודי תעודה', lines: ['ההרשמה במכללה: משבצת 🎓 בלוח.'], actions: [] });
    out.push({ id: 'realty', title: 'נכס להשקעה', lines: ['משרד התיווך: משבצת 🏢 בלוח. כל ביקור מציג נכס אחד.'], actions: [] });
    out.push({ id: 'fund', title: FUND.name, lines: ['קונים ומוכרים בבנק: משבצת 🏦 בלוח. מכירה אפשרית גם מכאן, מכרטיס הקרן.'], actions: [] });
  }
  for (const kind of Object.keys(PROPERTY.kinds)) {
    const K = PROPERTY.kinds[kind]; if (K.country !== c.id || K.country === 'il') continue;
    const o = offerOf(st, kind); if (!o) continue;
    const rate = w.market.eurPpm, eur = (x) => '€' + Math.round(x / 100).toLocaleString('en-US'), q = property.buyQuote(st, o, { price: o.checked && o.defect > 0 ? o.price - Math.floor(o.defect * 0.8) : o.price });
    out.push({ id: 'offer-' + kind, title: o.name, lines: [`מחיר ${eur(o.price)} — היום ${fmt(invest.payCost(o.price, rate).base)}. שכר דירה ${eur(o.rent)} בחודש (${pc(o.yieldBp)} בשנה, לפני הוצאות ומס).`,
      o.tenantMonths > 0 ? `יש שוכר, חוזה לעוד ${o.tenantMonths} חודשים.` : 'הנכס ריק.', o.checked ? (o.defect > 0 ? `נבדק: נמצא ליקוי (${eur(o.defect)}), והמחיר ירד בהתאם.` : 'נבדק: לא נמצא ליקוי.') : 'לא נבדק.',
      `שער היום: €1 = ${fmt(Math.round(rate / 10000))}. כל המרה עולה ${pc(100)}.`, q.ok ? `כדי לקנות צריך ${fmt(q.cash)} בחשבון.` : q.text],
      actions: [o.checked ? null : { kind: 'offer-check', args: { kind }, label: 'בדיקת מהנדס…' }, { kind: 'offer-buy', args: { kind }, label: 'לקנות…' }, { kind: 'offer-pass', args: { kind }, label: 'לוותר — הצעה אחרת…' }].filter(Boolean) });
  }
  return out;
}

/**
 * THE WORLD — everything the globe screen shows.
 * → { chapter, chapters:[{n, name, country, status, …}], goals (of the chapter being played), atEnd, totals,
 *     countries:[{id, name, cur, curName, at, home, open, chapters:[n], status, assets:[card], sold:[card], counts:{kind: n},
 *                 kindsText, income, expense, cashflow, debts, value, book, goals:[goalsOf], opportunities, history}],
 *     markers:[{id, country, kind, name, at:[lon, lat], status}] }
 */
export function worldView(st) {
  const w = st.world, flows = monthFlows(st), chapters = chapterList(st), tplOf = TEMPLATES.find((t) => t.id === st.person.tpl), bgOf = BACKGROUNDS.find((b) => b.id === st.person.bg);
  const cards = [];
  for (const a of st.assets) cards.push(businessCard(st, a, flows));
  for (const p of w.props) cards.push(propertyCard(st, p, flows));
  if (w.fund.units > 0 || w.fund.pending.length || w.fund.events.length) cards.push(fundCard(st, flows));
  const countries = COUNTRIES.map((c) => {
    const open = w.countries.includes(c.id), mine = cards.filter((a) => a.country === c.id), live = mine.filter((a) => (a.kind === 'property' ? a.status !== 'sold' : a.kind === 'fund' ? st.world.fund.units > 0 || st.world.fund.pending.length > 0 : a.status === 'active'));
    const counts = {}; for (const a of live) counts[a.kind] = (counts[a.kind] || 0) + 1;
    const fl = flows.country[c.id] || { income: 0, expense: 0 }, chs = chapters.filter((x) => x.country === c.id);
    const debts = c.id === 'il' ? liabilities(st) - live.filter((a) => a.country !== 'il').reduce((s, a) => s + a.debt, 0) : live.reduce((s, a) => s + a.debt, 0);
    const history = open ? timeline(w.history.filter((e) => e.c === c.id && e.a == null || (e.c === c.id && typeof e.a === 'string' && (e.a.startsWith('study:') || e.a.startsWith('job:'))))) : [];
    if (c.id === 'il') history.unshift({ m: 0, when: monthText(0), text: `גיל 18: התחלת כאן. ${bgOf ? bgOf.name : ''}${tplOf ? ' — ' + tplOf.name : ''}.` });
    return { id: c.id, name: c.name, cur: c.cur, curName: c.curName, at: c.at.slice(), home: !!c.home, open, chapters: chs.map((x) => x.n),
      status: open ? 'open' : chs.some((x) => x.built) ? 'locked' : 'planned',
      statusText: open ? 'פתוחה' : chs.some((x) => x.built) ? `תיפתח בפרק ${chs.find((x) => x.built).n}` : chs.length ? `מתוכננת לפרק ${chs[0].n} — עוד לא נבנה` : 'לא בתוכנית',
      assets: live, sold: mine.filter((a) => !live.includes(a)), counts, kindsText: Object.keys(counts).length ? Object.keys(counts).map((k) => `${counts[k]} ${KIND_NAME[k]}`).join(' · ') : 'אין נכסים',
      income: fl.income, expense: fl.expense, cashflow: fl.income - fl.expense, flowMonth: flows.m, debts, value: live.reduce((s, a) => s + a.value, 0), book: live.reduce((s, a) => s + a.book, 0),
      job: c.id === 'il' && st.job ? { name: (jobById(st.job.id) || {}).name || st.job.id, level: st.job.level || 1 } : null,
      goals: open ? chs.filter((x) => x.built && x.opened != null).map((x) => goalsOf(st, x.n)).filter(Boolean) : [],
      opportunities: open ? opportunities(st, c) : [], history };
  });
  // markers: one per live asset, spread a little around the country's point so that they can be told apart when zoomed in
  const markers = [];
  for (const c of countries) c.assets.forEach((a, i) => { const ang = i * 2.399963, r = c.assets.length > 1 ? 0.9 + 0.35 * i : 0; markers.push({ id: a.id, country: c.id, kind: a.kind, name: a.name, at: [c.at[0] + r * Math.cos(ang), c.at[1] + r * Math.sin(ang)], status: a.status }); });
  return { chapter: w.chapter, chapters, goals: goalsOf(st, w.chapter), atEnd: atEndOfBuilt(st), countries, markers,
    totals: { cash: st.household.cash, netWorth: netWorth(st), netWorthBook: netWorthBook(st), debts: liabilities(st), assets: cards.length, countriesOpen: w.countries.length, flowMonth: flows.m, flowText: flows.m >= 1 ? monthText(flows.m) : 'עוד לא עבר חודש' },
    market: { fundPpm: w.market.fundPpm, propPpm: w.market.propPpm, eurPpm: w.market.eurPpm, eurText: fmt(Math.round(w.market.eurPpm / 10000)) } };
}
export const countryCard = (st, id) => worldView(st).countries.find((c) => c.id === id) || null;
export const assetCard = (st, id) => { for (const c of worldView(st).countries) { const a = c.assets.concat(c.sold).find((x) => x.id === id); if (a) return a; } return null; };
export { COUNTRIES, countryById };

/** Group markers that would overlap at this zoom: `deg` is how many degrees of the globe a marker covers. → [{at, ids, kinds, country, count}] */
export function clusterMarkers(markers, deg) {
  const out = [];
  for (const m of markers) {
    const g = out.find((c) => Math.hypot(c.at[0] - m.at[0], c.at[1] - m.at[1]) < deg);
    if (g) { g.ids.push(m.id); g.kinds.push(m.kind); g.count += 1; g.at = [(g.at[0] * (g.count - 1) + m.at[0]) / g.count, (g.at[1] * (g.count - 1) + m.at[1]) / g.count]; }
    else out.push({ at: m.at.slice(), ids: [m.id], kinds: [m.kind], country: m.country, count: 1 });
  }
  return out;
}
/** Is the point [lon, lat] inside a polygon of [lon, lat] pairs? (ray casting; the hand-authored shapes never cross the date line) */
export function inShape(pt, shape) {
  let inside = false;
  for (let i = 0, j = shape.length - 1; i < shape.length; j = i++) {
    const [xi, yi] = shape[i], [xj, yj] = shape[j];
    if ((yi > pt[1]) !== (yj > pt[1]) && pt[0] < (xj - xi) * (pt[1] - yi) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
/** The country a click at [lon, lat] means: the one whose outline holds the point (the smallest first, so a small country
 *  inside a big neighbour's rough outline wins), else the nearest marker point within `near` degrees. → id | null */
export function pickCountry(pt, near = 4) {
  const hit = COUNTRIES.filter((c) => inShape(pt, c.shape)).sort((a, b) => area(a.shape) - area(b.shape))[0];
  if (hit) return hit.id;
  let best = null, bd = near;
  for (const c of COUNTRIES) { const d = Math.hypot((c.at[0] - pt[0]) * Math.cos(pt[1] * Math.PI / 180), c.at[1] - pt[1]); if (d < bd) { bd = d; best = c.id; } }
  return best;
}
const area = (s) => { let a = 0; for (let i = 0, j = s.length - 1; i < s.length; j = i++) a += (s[j][0] + s[i][0]) * (s[j][1] - s[i][1]); return Math.abs(a / 2); };
