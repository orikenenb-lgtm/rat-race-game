// מסלול חיים — the advisor's question quota and the rule-based answers (brief §15). Pure; reads the state, never the random
// streams, never the future. A question is consumed in TWO steps so that a double click, a timeout or a failure can never
// burn one:   request(id) reserves nothing and only records "pending"  →  resolve(id) consumes exactly one  |  fail(id) consumes none.
// The same request id can be sent any number of times: after resolve it returns the stored answer and consumes nothing.
import { fmt, pctBp } from './money.js';
import { netWorth, loansBalance } from './state.js';

export const left = (st) => st.advisor.quota - st.advisor.used;

/** Step 1 (the player pressed "לשאול"). → {ok:true, state:'pending'|'answered', answer?} | {ok:false, reason:'no-quota'|'busy'|'bad-id'} */
export function request(st, id, topic) {
  const a = st.advisor;
  if (typeof id !== 'string' || !id) return { ok: false, reason: 'bad-id' };
  if (a.answered[id]) return { ok: true, state: 'answered', answer: a.answered[id].answer, consumed: 0 };
  if (a.pending && a.pending.id === id) return { ok: true, state: 'pending', consumed: 0 };
  if (a.pending) return { ok: false, reason: 'busy' };
  if (left(st) <= 0) return { ok: false, reason: 'no-quota' };
  a.pending = { id, topic, m: st.month };
  return { ok: true, state: 'pending', consumed: 0 };
}
/** Step 2a: the answer arrived. Consumes exactly one question, once. */
export function resolve(st, id, answer) {
  const a = st.advisor;
  if (a.answered[id]) return { ok: true, consumed: 0, answer: a.answered[id].answer };
  if (!a.pending || a.pending.id !== id) return { ok: false, reason: 'not-pending' };
  if (left(st) <= 0) { a.pending = null; return { ok: false, reason: 'no-quota' }; }
  a.used += 1; a.answered[id] = { m: st.month, topic: a.pending.topic, answer }; a.pending = null;
  return { ok: true, consumed: 1, answer };
}
/** Step 2b: failure / timeout / the player closed the sheet. Nothing is consumed. */
export function fail(st, id) { const a = st.advisor; if (a.pending && a.pending.id === id) a.pending = null; return { ok: true, consumed: 0 }; }
/** More questions at a milestone — once per milestone id. */
export function grant(st, milestone, n = 1) {
  const a = st.advisor; if (a.granted.includes(milestone) || n <= 0) return false;
  a.granted.push(milestone); a.quota += n; return true;
}

/** Rule-based answer for a topic, from the state the player may see. view = {outgo, netPay, payments} from sim.view(st). */
export function ruleAnswer(st, topic, view) {
  const cash = st.household.cash, months = view.outgo > 0 ? Math.floor(cash * 10 / view.outgo) / 10 : null;
  const snapshot = `בחשבון ${fmt(cash)}, ההוצאות החודשיות בערך ${fmt(view.outgo)}, חובות ${fmt(loansBalance(st) + st.overdraft.balance + st.arrears.balance)}, שווי נקי ${fmt(netWorth(st))}.`;
  const base = { topic, snapshot, assumptions: ['החישוב לפי המחירים והריבית של החודש הזה; שניהם יכולים להשתנות.', 'אין לי דרך לדעת מה יקרה בחודשים הבאים.'] };
  if (topic === 'loan') {
    const safe = pctBp(view.netPay, 2000);
    return { ...base, upside: 'הלוואה נותנת כסף עכשיו ומאפשרת לפרוס הוצאה גדולה.',
      risk: `כל החזר חודשי הוא התחייבות קבועה גם אם ההכנסה נפסקת. היום ההחזרים שלך ${fmt(view.payments)} בחודש.`,
      missing: st.job ? 'כמה יציבה העבודה שלך בשנה הקרובה.' : 'אין לך כרגע הכנסה מעבודה — זה הנתון החשוב ביותר.',
      options: [`לא לקחת, ולבנות קודם כרית של חודשיים (${fmt(view.outgo * 2)}).`, `לקחת סכום קטן, כך שכל ההחזרים יחד לא יעברו ${fmt(safe)} בחודש (חמישית מהשכר נטו).`, 'לדחות את ההחלטה בחודש־חודשיים ולבדוק שוב.'] };
  }
  if (topic === 'job') {
    return { ...base, upside: st.job ? 'ותק מביא העלאה שנתית וגישה לאשראי זול יותר.' : 'כל חודש עבודה מוסיף ניסיון, והניסיון מעלה את הסיכוי להתקבל.',
      risk: 'החלפת עבודה יכולה להשאיר חודש בלי משכורת.', missing: 'מה יהיה מצב שוק העבודה כשיגיע הזמן לחפש.',
      options: ['להישאר ולצבור ותק.', 'להגיש מועמדות למשרה ששכרה גבוהה יותר, בלי לעזוב את העבודה הנוכחית.', 'לצמצם הוצאות לחודשיים כדי להגדיל את הכרית לפני שינוי.'] };
  }
  return { ...base, topic: 'cushion', upside: months == null ? 'כרית נותנת זמן להחליט בלי לחץ.' : `הכרית שלך מכסה בערך ${months} חודשים של הוצאות.`,
    risk: 'בלי כרית, הוצאה לא צפויה אחת הופכת למינוס עם ריבית.', missing: 'מתי תגיע ההוצאה הלא צפויה הבאה.',
    options: [`להגיע לחודשיים של הוצאות בצד (${fmt(view.outgo * 2)}).`, 'לעבור לחודש־חודשיים לרמת חיים חסכונית.', 'להקדים פירעון חוב רק אחרי שיש כרית.'] };
}
