// מסלול חיים — אשראי חוץ־בנקאי (rules ≥ 5; docs/life-sim/03-ECONOMY.md §21). Pure: state in, state mutated.
// GAME ASSUMPTIONS: synthetic lenders in an Israel-like setting — NOT real products, rates or enforcement law.
// The bank stays the cheap, default route. A lender outside the bank appears ONLY when the bank's own limit is reached:
//   card       a loan from the card company — the bank refused the same sum because of its payment limit, the size of
//              the loan or the number of open loans. Nothing secures it.
//   guarantee  a loan to the owner of a shop, with a personal guarantee — the same condition, and an active shop.
//   second     a second mortgage that completes the own share of a property bought to let — the bank would not finance
//              the purchase (not enough own money for its smallest share, or the payment is above what it allows).
// Every one of them is an ordinary prime-linked loan of the simulation (kind 'nonbank'), paid on bills day like any other —
// at prime plus a WIDE margin, with an opening fee that never comes back. The lender's own limit is looser than the
// bank's (ECON.v5.nonbank.dtiBp of the pay, the rent and what the shop leaves), and that is the risk: a month without a
// tenant, a slow month in the shop or a rise of prime can lift the payments above the income.
// ARREARS: after `callMissed` payments in a row that were not made the lender CALLS the loan — the whole balance is due,
// with collection costs. A second mortgage: the property goes to a forced sale at ECON.v5.nonbank.forcedBp of its value
// (sim/property.js closeSale): the bank's mortgage is paid first, this loan second, and what is left of the loan becomes
// a bill that was not paid — the own money that was put in can be lost whole. A guarantee: the shop is closed, what its
// stock brings goes to the loan, the rest is a bill that was not paid. A card loan: all of it is.
// From there the rules of unpaid bills and of a collapse (sim/credit.js) take over — nothing here writes a debt off.
import { S, pctBp, monthInterest, annuity, fmt } from '../money.js';
import { post } from '../ledger.js';
import { ECON, rulesOf } from '../content/economy.js';
import { PROPERTY } from '../content/property/market.js';
import { note } from './util.js';
import { netPay } from './work.js';
import { loanOffer, loanPayments } from './credit.js';
import { g } from '../lang.js';
import { buyQuote, minDownOf, propOf, forceList, rentCountsOf } from './property.js';
import { closeBusiness, closeQuote, activeBusiness } from './business.js';
import { ownBp } from './partnership.js';
import { incomeFor as scIncome } from './scale.js';      // [ch15]
import { incomeFor as voIncome } from './volatile.js';      // [ch17]
import { incomeFor as qlIncome } from './quality.js';      // [ch18]
import { incomeFor as hdIncome } from './holding.js';      // [ch19]
import { incomeFor as cyIncome } from './cycle.js';      // [ch21]
import { incomeFor as rmIncome } from './remote.js';      // [ch20]
import { incomeFor as frIncome } from './franchise.js';      // [ch14]
import { incomeFor as cmIncome, missedLoan as cmMissed } from './commercial.js';      // [ch16]

const N = ECON.v5.nonbank;
export const SUBS = Object.freeze(['card', 'guarantee', 'second']);
export const LABEL = Object.freeze({ card: 'הלוואה מחברת האשראי', guarantee: 'הלוואה לעסק בערבות אישית', second: 'משכנתה שנייה — השלמת הון עצמי' });
const pc = (bp) => (bp / 100).toFixed(1).replace(/\.0$/, '') + '%';
const BANK_LIMIT = ['dti', 'too-large', 'too-many-loans'];
const BANK_WHY = { dti: 'ההחזר גבוה ממה שהבנק מאשר לפי השכר', 'too-large': 'הסכום גדול ממה שהבנק נותן לפי השכר', 'too-many-loans': 'יש כבר יותר מדי הלוואות פתוחות בבנק', 'no-cash': 'אין מספיק הון עצמי למשכנתה של הבנק' };
export const isNonbank = (l) => !!l && l.kind === 'nonbank';
export const nonbankLoans = (st) => st.loans.filter(isNonbank);

/** What the lender counts as income: the net pay, the rent of every let property (in full), what the shop left last month. */
export function income(st) {
  let x = st.job && !st.job.ending ? netPay(st.job.gross) : 0;
  if (st.world) for (const p of st.world.props) if (p.status !== 'sold' && p.lease && p.cur === 'ILS') x += p.rent;
  const b = activeBusiness(st); if (b && b.last && b.last.net > 0) x += b.last.net;
  x += scIncome(st);                                          // [ch15] what the arm in the United States left last month (earned income, like the shop's)
  x += cmIncome(st);                                          // [ch16] the rent of the commercial property that reached the account last month
  x += cyIncome(st);                                          // [ch21] what the line in Australia made last month
  x += hdIncome(st);                                          // [ch19] the dividend the group paid home last month
  x += rmIncome(st);                                          // [ch20] what the remote team's desk left last month after every cost
  x += qlIncome(st);                                          // [ch18] what the trade line from Japan earned last month (a real operating result in the account)
  x += voIncome(st);                                          // [ch17] what the branch in Brazil SENT HOME last month (money stuck over there is not income to a lender)
  x += frIncome(st);                                          // [ch14] what a unit under a brand, or the royalties of the player's concept, left last month
  return x;
}
/** The payment the lender would still accept on top of every loan that is already paid. */
export const room = (st, extraIncome = 0) => pctBp(income(st) + extraIncome, N.dtiBp) - loanPayments(st);
/** Why no lender of any kind would lend now (null: nothing blocks). The same blocks as the bank's — there is no way round them. */
export function blocked(st) {
  if (!rulesOf(st).v5) return 'rules';
  if (st.arrangement) return 'arrangement';
  if (st.record && st.record.lastEnd != null && st.month - st.record.lastEnd < ECON.arrangement.coolMonths) return 'record';
  if (st.arrears.balance > 0 || st.loans.some((l) => l.missed > 0 || l.called != null) || cmMissed(st)) return 'arrears';
  if (nonbankLoans(st).length >= N.maxLoans) return 'too-many';
  return null;
}
const NO_TEXT = { rules: 'לא זמין בחיים האלה.', arrangement: 'בזמן הסדר חוב אף אחד לא נותן אשראי חדש.', record: 'אחרי הסדר חוב צריך לחכות לפני שמישהו נותן אשראי חדש.',
  arrears: 'כשיש חשבון שלא שולם או תשלום הלוואה שלא שולם, אף אחד לא נותן אשראי חדש.', 'too-many': 'יש כבר שתי הלוואות חוץ־בנקאיות פתוחות.', 'no-income': 'בלי עבודה אין הלוואה.',
  'bank-ok': 'הבנק מאשר את הבקשה הזאת, בריבית נמוכה בהרבה. אשראי חוץ־בנקאי מוצע רק כשהבנק הגיע לגבול שלו.', 'bank-no': 'הבנק מסרב מסיבה שגם מלווה אחר לא יתעלם ממנה.',
  amount: 'סכום לא תקין.', months: 'תקופה לא תקינה.', 'too-large': 'הסכום גדול ממה שהמלווה נותן.', dti: 'ההחזר גבוה ממה שגם המלווה הזה מאשר לפי ההכנסה.', 'no-business': 'ההלוואה הזאת ניתנת רק לבעלים של חנות פעילה שפועלת שלושה חודשים לפחות.',
  'no-cash': 'גם עם ההשלמה אין בחשבון מספיק להון העצמי, למס ולעורך הדין.', 'no-mortgage': 'לנכס הזה אין משכנתה.', small: 'ההשלמה קטנה מדי כדי שמלווה ייתן אותה.' };
const no = (reason, extra = {}) => ({ ok: false, reason, text: NO_TEXT[reason] || reason, ...extra });

/** The plain-Hebrew terms of an offer — what the confirmation sheet prints BEFORE the click. */
function terms(st, q) {
  const lines = [
    `${LABEL[q.sub]}: ${fmt(q.amount)} ל־${q.months} חודשים.`,
    `הריבית: ${pc(q.rateBp)} בשנה — פריים ועוד ${pc(q.spreadBp)}. בבנק הלוואה רגילה היא פריים ועוד ${pc(ECON.credit.spreadBp)}.`,
    `ההחזר: ${fmt(q.payment)} בכל יום חיובים, מהחודש הבא. הוא עולה כשהפריים עולה.`,
    `עמלת פתיחה: ${fmt(q.fee)}, יורדת מהסכום ולא חוזרת גם בפירעון מוקדם. לחשבון ${q.sub === 'second' ? 'הולכים' : 'נכנסים'} ${fmt(q.amount - q.fee)}.`,
    `העלות הכוללת בריבית של היום: ${fmt(q.total)} — ${fmt(q.total - q.amount)} מעל הסכום ${g(st, 'שאתה מקבל|שאת מקבלת|שמקבלים')}.`,
    `למה לא הבנק: ${BANK_WHY[q.bankReason] || 'הבנק הגיע לגבול שלו'}.`,
    `הסיכון: אחרי ${N.callMissed} תשלומים שלא שולמו — גם לא ברצף — המלווה דורש את כל היתרה בבת אחת, ועוד ${pc(N.callFeeBp)} הוצאות גבייה.`,
  ];
  if (q.sub === 'second') lines.push(`אז הנכס נמכר במכירה כפויה, ב־${pc(N.forcedBp)} מהשווי. מהתמורה נפרעת קודם המשכנתה של הבנק ואחריה ההלוואה הזאת. ההון העצמי שהושקע בנכס יכול להימחק כולו, ומה שלא כוסה נשאר חוב.`);
  else if (q.sub === 'guarantee') lines.push('אז החנות נסגרת, והמלאי והציוד נמכרים לטובת החוב. מה שלא כוסה נשאר חוב אישי — זו המשמעות של ערבות אישית.');
  else lines.push('אז כל היתרה הופכת לחשבון שלא שולם, עם ריבית פיגורים, ומשם הדרך להסדר חוב קצרה.');
  lines.push('חודש בלי שוכר, חודש חלש בחנות, פיטורים או עלייה בפריים יכולים להעלות את ההחזרים מעל ההכנסה.');
  return lines;
}
const quoteOf = (st, sub, amount, months, bankReason, secures) => {
  const spreadBp = N[sub].spreadBp, rateBp = st.macro.primeBp + spreadBp, payment = annuity(amount, rateBp, months), fee = pctBp(amount, N.feeBp);
  const q = { ok: true, sub, amount, months, spreadBp, rateBp, payment, fee, net: amount - fee, total: payment * months + fee, bankReason, secures: secures || null };
  q.lines = terms(st, q); return q;
};
/**
 * Would a lender outside the bank lend? args = {sub: 'card' | 'guarantee', amount (agorot), months}. Changes nothing.
 * → {ok, sub, amount, months, spreadBp, rateBp, payment, fee, net, total, bankReason, secures, lines[]} | {ok:false, reason, text}
 */
export function quote(st, args = {}) {
  const { sub, amount, months } = args, B = blocked(st); if (B) return no(B);
  if (sub !== 'card' && sub !== 'guarantee') return no('amount');
  const T = N[sub];
  if (!Number.isSafeInteger(amount) || amount < S(1000) || amount % S(100) !== 0) return no('amount');
  if (!Number.isInteger(months) || months < T.minMonths || months > T.maxMonths) return no('months');
  if (!st.job || st.job.ending) return no('no-income');
  const bank = loanOffer(st, amount, Math.min(months, ECON.credit.maxMonths));
  if (bank.ok) return no('bank-ok');                                             // the bank route is open: no lender outside it is offered
  if (!BANK_LIMIT.includes(bank.reason)) return no(bank.reason === 'tenure' ? 'bank-no' : 'bank-no');
  let secures = null;
  if (sub === 'guarantee') {
    const b = activeBusiness(st); if (!b || b.months < T.minBizMonths) return no('no-business');
    const owed = st.loans.filter((l) => isNonbank(l) && l.sub === 'guarantee').reduce((s, l) => s + l.balance, 0);
    const base = pctBp(pctBp(b.price, ownBp(st, b.id)), T.maxPriceBp);           // chapter 4: a partner's share of the shop is not security for anyone else
    if (amount + owed > base) return no('too-large', { max: Math.max(0, base - owed) });
    secures = b.id;
  } else {
    const owed = st.loans.filter((l) => isNonbank(l) && l.sub === 'card').reduce((s, l) => s + l.balance, 0), max = netPay(st.job.gross) * T.maxNetPays;
    if (amount + owed > max) return no('too-large', { max: Math.max(0, max - owed) });
  }
  const q = quoteOf(st, sub, amount, months, bank.reason, secures);
  if (q.payment > room(st)) return no('dti', { maxPayment: Math.max(0, room(st)) });
  return q;
}
function openLoan(st, q, label, key) {
  const id = st.nextLoanId++;
  st.loans.push({ id, kind: 'nonbank', sub: q.sub, secures: q.secures, label, principal: q.amount, balance: q.amount, spreadBp: q.spreadBp, rateBp: q.rateBp, months: q.months, monthsLeft: q.months,
    payment: q.payment, start: st.month, missed: 0, paidPrincipal: 0, paidInterest: 0, fee: q.fee });
  if (key) { post(st, key + id, 'nonbank-new', label, [['A:cash', q.amount - q.fee], ['X:fees', q.fee], ['L:loan:' + id, -q.amount]]); st.household.cash += q.amount - q.fee; }
  note(st, 'nonbank-new', id);
  return id;
}
/** Sign. → {ok, id, …quote} | the refusal of quote(). The money is in the account at once; the first instalment is next month's. */
export function take(st, args = {}) {
  const q = quote(st, args); if (!q.ok) return q;
  const id = openLoan(st, q, LABEL[q.sub], 'm' + st.month + ':nb:new:');
  return { ...q, id };
}

/**
 * THE SECOND MORTGAGE at a purchase: offered only when the bank would not finance this property for this buyer at its
 * smallest own share and longest term (not enough own money, or the payment above the bank's limit). The bank lends what
 * it agrees to; the second lender adds up to N.second.maxShareBp of the price, both together never above N.second.maxLtvBp.
 * opt = {price, checked, manage}. Changes nothing. → {ok, bank: {down, months, owed}, second: quote, own (your money toward
 * the price), cash (everything that leaves the account today), buy (the options property.buy() takes), lines[]} | {ok:false, …}
 */
export function topUpQuote(st, offer, opt = {}) {
  const B = blocked(st); if (B) return no(B);
  const K = PROPERTY.kinds[offer.kind]; if (!K || !K.maxMonths) return no('no-mortgage');
  const price = opt.price == null ? offer.price : opt.price, minDown = pctBp(price, minDownOf(st, offer.kind)), months = K.maxMonths;
  const bank = buyQuote(st, offer, { price, down: minDown, months, manage: opt.manage });
  if (bank.ok) return no('bank-ok');
  if (bank.reason !== 'no-cash' && bank.reason !== 'dti') return { ok: false, reason: bank.reason, text: bank.text };
  // what the bank itself agrees to lend: everything above its smallest own share, or less when its payment limit binds
  let owed = price - minDown;
  if (bank.reason === 'dti') {
    const rateBp = st.macro.primeBp + PROPERTY.mortgage.spreadBp, lim = pctBp(netPay(st.job.gross) + pctBp(offer.rent, rentCountsOf(st)), PROPERTY.mortgage.dtiBp) - loanPayments(st);
    let lo = 0, hi = Math.floor(owed / S(1000));
    while (lo < hi) { const mid = Math.ceil((lo + hi) / 2); if (annuity(mid * S(1000), rateBp, months) <= lim) lo = mid; else hi = mid - 1; }
    owed = lo * S(1000);
  }
  const T = N.second, amount = Math.floor(Math.min(pctBp(price, T.maxShareBp), pctBp(price, T.maxLtvBp) - owed) / S(100)) * S(100);
  if (amount < S(5000)) return no('small');
  const sq = quoteOf(st, 'second', amount, Math.min(T.maxMonths, months), bank.reason, null);
  const down = price - owed, buyOpt = { price, down, months: owed > 0 ? months : 0, manage: opt.manage, checked: !!opt.checked, second: { amount, fee: sq.fee, payment: sq.payment, months: sq.months, spreadBp: sq.spreadBp, rateBp: sq.rateBp } };
  const full = buyQuote(st, offer, buyOpt);
  if (!full.ok) return { ok: false, reason: full.reason, text: full.reason === 'no-cash' ? NO_TEXT['no-cash'] : full.text, ...(full.cash ? { cash: full.cash } : {}) };
  if (sq.payment + full.payment > room(st, offer.tenantMonths > 0 ? offer.rent : pctBp(offer.rent, N.second.emptyRentBp))) return no('dti');
  const own = down - amount;
  const lines = [`הבנק מממן ${fmt(owed)} (${pc(Math.floor(owed * 10000 / price))} מהמחיר)${owed > 0 ? `: ${fmt(full.payment)} בחודש ל־${months} חודשים, פריים ועוד ${pc(PROPERTY.mortgage.spreadBp)}` : ''}.`,
    `ההון העצמי: ${fmt(own)} (${pc(Math.floor(own * 10000 / price))} מהמחיר) במקום ${fmt(down)}. את ההפרש משלימה המשכנתה השנייה.`, ...sq.lines,
    `שני ההחזרים יחד: ${fmt(sq.payment + full.payment)} בחודש` + (offer.rent ? `, מול שכר דירה של ${fmt(offer.rent)} — כשיש שוכר.` : '.')];
  return { ok: true, bank: { down, months: buyOpt.months, owed, payment: full.payment }, second: sq, own, cash: full.cash, buy: buyOpt, lines };
}
/** property.buy() calls this for opt.second: the loan is created in the purchase's own ledger entry. → the loan id */
export function openSecond(st, sec, propId, name) {
  return openLoan(st, { sub: 'second', secures: propId, amount: sec.amount, months: sec.months, spreadBp: sec.spreadBp, rateBp: sec.rateBp, payment: sec.payment, fee: sec.fee }, 'משכנתה שנייה — ' + name, null);
}

/* ------------------------------------------------------------------ arrears, the call, the forced sale */
/** A debt that the lender called becomes a bill that was not paid (L:arrears): the rules of unpaid bills take over. */
function toArrears(st, l, K, why) {
  if (l.balance > 0) { post(st, K('nb-arrears:' + l.id), 'nonbank-called', l.label + ' — היתרה הפכה לחשבון שלא שולם', [['L:loan:' + l.id, l.balance], ['L:arrears', -l.balance]]); st.arrears.balance += l.balance; }
  note(st, 'nonbank-to-arrears', l.balance); st.loans = st.loans.filter((x) => x !== l);
  record(st, { t: 'arrears', id: l.id, sub: l.sub, label: l.label, amount: l.balance, why });
}
/** The last things the lenders did, for the screens (kept short; plain JSON). */
function record(st, ev) { const r = st.record; r.nonbank = Array.isArray(r.nonbank) ? r.nonbank : []; r.nonbank.push({ m: st.month, ...ev }); if (r.nonbank.length > 8) r.nonbank.shift(); }
function call(st, l, K) {
  const fee = pctBp(l.balance, N.callFeeBp);
  post(st, K('nb-call:' + l.id), 'nonbank-called', l.label + ' — הועמדה לפירעון מיידי, הוצאות גבייה', [['X:fees', fee], ['L:loan:' + l.id, -fee]]);
  l.balance += fee; l.called = st.month; note(st, 'nonbank-called', l.id);
  record(st, { t: 'called', id: l.id, sub: l.sub, label: l.label, amount: l.balance, fee });
  if (l.sub === 'second') {
    const p = st.world && l.secures ? propOf(st, l.secures) : null;
    if (p && p.status !== 'sold') { forceList(st, p.id, { bp: N.forcedBp, lender: true }); note(st, 'nonbank-forced-sale', p.id); record(st, { t: 'forced', id: l.id, prop: p.id, name: p.name, due: p.listing.due }); return; }
    return toArrears(st, l, K, 'no-security');
  }
  if (l.sub === 'guarantee') {
    const b = st.assets.find((a) => a && a.id === l.secures && a.kind === 'business' && a.status === 'active');
    if (b && closeQuote(st, b.id)) {
      const before = st.household.cash; closeBusiness(st, b.id);
      const part = Math.max(0, Math.min(l.balance, st.household.cash - before, st.household.cash));
      if (part > 0) { post(st, K('nb-seize:' + l.id), 'nonbank-seized', b.name + ' — התמורה מהסגירה הולכת להלוואה שבערבות אישית', [['L:loan:' + l.id, part], ['A:cash', -part]]); st.household.cash -= part; l.balance -= part; l.paidPrincipal += part; }
      record(st, { t: 'shop-closed', id: l.id, name: b.name, paid: part, left: l.balance });
    }
  }
  toArrears(st, l, K, l.sub);
}
/** Bills day, after the loans were paid (sim/credit.js stepBills): a called loan grows by its interest; a loan that was
 *  missed N.callMissed times in a row is called. */
export function stepNonbank(st, K) {
  if (!rulesOf(st).v5) return;
  for (const l of nonbankLoans(st).slice()) if (l.called == null && (l.late || 0) >= N.callMissed) call(st, l, K);
}
/** A called loan is not paid in instalments any more: the month's interest is added to it until its security is sold. */
export function accrueCalled(st, l, K) {
  const i = monthInterest(l.balance, st.macro.primeBp + l.spreadBp); if (i <= 0) return;
  post(st, K('nb-accrue:' + l.id), 'interest', l.label + ' — ריבית על חוב שהועמד לפירעון', [['X:interest', i], ['L:loan:' + l.id, -i]]); l.balance += i;
}
/**
 * A property was sold (sim/property.js closeSale, after the sale was posted and `cash` reached the account): every second
 * mortgage on it is paid from that money, in full or as far as it goes. What a CALLED loan is still owed becomes a bill
 * that was not paid; a loan that was being paid on time simply stays, with nothing securing it. → {paid, left}
 */
export function afterSale(st, p, K, cash, sold) {
  let paid = 0, left = 0;
  for (const l of nonbankLoans(st).filter((x) => x.secures === p.id)) {
    const part = Math.max(0, Math.min(l.balance, cash - paid, st.household.cash));
    if (part > 0) { post(st, K('second:' + l.id), 'nonbank-settle', l.label + ' — נפרעה ממכירת הנכס', [['L:loan:' + l.id, part], ['A:cash', -part]]); st.household.cash -= part; l.balance -= part; l.paidPrincipal += part; paid += part; }
    l.secures = null;
    if (l.balance <= 0) { st.loans = st.loans.filter((x) => x !== l); note(st, 'loan-closed', l.id); }
    else if (l.called != null) { left += l.balance; toArrears(st, l, K, 'short'); }
    else { left += l.balance; l.payment = annuity(l.balance, l.rateBp, Math.max(1, l.monthsLeft)); }
  }
  if (sold && (paid || left || sold.lender)) { sold.second = paid; sold.secondLeft = left; if (p.own != null) sold.lost = Math.max(0, p.own - Math.max(0, cash - paid)); record(st, { t: 'sold', prop: p.id, name: p.name, price: sold.price, paid, left, cash: Math.max(0, cash - paid), lost: sold.lost || 0, lender: !!sold.lender }); }
  return { paid, left };
}

/**
 * WHAT THE SCREENS SHOW about the lenders outside the bank: every such loan with its terms, how close a call is, and what
 * the last call did. → null (older rules, or nothing to show) | {loans: [{id, sub, label, balance, payment, rateBp, spreadBp,
 * missed, of, called, secures, name, text}], warn: [Hebrew lines], events: [{m, t, …}], last: [Hebrew lines]}
 */
export function nonbankView(st) {
  if (!rulesOf(st).v5) return null;
  const loans = nonbankLoans(st).map((l) => {
    const p = l.sub === 'second' && st.world && l.secures ? propOf(st, l.secures) : null, b = l.sub === 'guarantee' ? st.assets.find((a) => a && a.id === l.secures) : null, name = p ? p.name : b ? b.name : null;
    return { id: l.id, sub: l.sub, label: l.label, balance: l.balance, payment: l.payment, rateBp: l.rateBp, spreadBp: l.spreadBp, missed: l.missed, late: l.late | 0, of: N.callMissed, called: l.called == null ? null : l.called, secures: l.secures || null, name,
      text: `${l.label}: נשארו ${fmt(l.balance)}, ${fmt(l.payment)} בחודש, פריים ועוד ${pc(l.spreadBp)}.` };
  });
  const warn = [];
  for (const l of loans) {
    if (l.called != null) warn.push(l.sub === 'second' && l.name ? `${l.label}: המלווה דרש את כל היתרה (${fmt(l.balance)}). ${l.name} במכירה כפויה ב־${pc(N.forcedBp)} מהשווי; המשכנתה של הבנק נפרעת קודם, אחריה ההלוואה הזאת.` : `${l.label}: המלווה דרש את כל היתרה (${fmt(l.balance)}).`);
    else if (l.late > 0) warn.push(`${l.label}: ${l.late === 1 ? 'תשלום אחד לא שולם' : l.late + ' תשלומים לא שולמו'}. אם עוד ${N.callMissed - l.late === 1 ? 'תשלום אחד' : (N.callMissed - l.late) + ' תשלומים'} לא ${N.callMissed - l.late === 1 ? 'ישולם' : 'ישולמו'} — גם לא ברצף — המלווה ידרוש את כל היתרה (${fmt(l.balance)}) ועוד ${pc(N.callFeeBp)} הוצאות גבייה` + (l.sub === 'second' && l.name ? `, ו${l.name} יימכר במכירה כפויה ב־${pc(N.forcedBp)} מהשווי.` : l.sub === 'guarantee' && l.name ? `, ו${l.name} תיסגר לטובת החוב.` : '.'));
  }
  const events = Array.isArray(st.record.nonbank) ? st.record.nonbank : [], last = [];
  for (const e of events.filter((x) => st.month - x.m <= 6)) {
    if (e.t === 'sold') last.push(`המכירה${e.lender ? ' הכפויה' : ''} של ${e.name} נסגרה ב־${fmt(e.price)}. למשכנתה השנייה הלכו ${fmt(e.paid)}` + (e.left > 0 ? `, ו־${fmt(e.left)} שלא כוסו נשארו חוב` : '') + `. לחשבון נכנסו ${fmt(e.cash)}` + (e.lost > 0 ? `; מההון העצמי שהושקע אבדו ${fmt(e.lost)}.` : '.'));
    else if (e.t === 'shop-closed') last.push(`${e.name} נסגרה בגלל ההלוואה שבערבות אישית: ${fmt(e.paid)} מהמלאי והציוד הלכו לחוב` + (e.left > 0 ? `, ו־${fmt(e.left)} נשארו חוב אישי.` : '.'));
    else if (e.t === 'arrears' && e.why === 'card') last.push(`${e.label}: ${fmt(e.amount)} הפכו לחשבון שלא שולם, עם ריבית פיגורים.`);
  }
  return loans.length || last.length ? { loans, warn, events, last } : null;
}
