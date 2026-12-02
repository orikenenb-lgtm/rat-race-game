// מסלול חיים — the advisor: the question quota, its milestones, the rule-based answers, and the free help (brief §15). Pure; reads the state, never the random
// streams, never the future. A question is consumed in TWO steps so that a double click, a timeout or a failure can never
// burn one:   request(id) reserves nothing and only records "pending"  →  resolve(id) consumes exactly one  |  fail(id) consumes none.
// The same request id can be sent any number of times: after resolve it returns the stored answer and consumes nothing.
import { fmt, pctBp } from './money.js';
import { netWorth, loansBalance } from './state.js';
import { HELP } from './content/help.js';
import { ECON } from './content/economy.js';
import { promoQuote } from './sim/career.js';

/** The questions the advisor answers from the rules (the shop has its own, inside the scene: scenes/shop.js advice()). */
export const TOPICS = Object.freeze({
  board: { label: 'מה כדאי לעשות עכשיו?', question: 'מה המצב שלי עכשיו על הלוח, ומה כדאי לעשות בתור הקרוב?' },
  loan: { label: 'לקחת הלוואה?', question: 'כדאי לי לקחת הלוואה עכשיו?' },
  job: { label: 'מה עם העבודה?', question: 'מה כדאי לעשות עם העבודה שלי עכשיו?' },
  cushion: { label: 'כמה כרית ביטחון צריך?', question: 'כמה כסף כדאי שיהיה לי בצד?' },
});
/**
 * MILESTONES — each gives more questions, once (grant()). Checked at the end of every month of a life on rules ≥ 3
 * (sim/month.js). `year` repeats: 'year-1', 'year-2', … one question for every year lived.
 */
export const MILESTONES = Object.freeze([
  { id: 'first-income', n: 1, text: 'חודש ראשון עם הכנסה מעבודה או מעסק', when: (st) => st.chapter && st.chapter.earn >= 1 },
  { id: 'first-business', n: 1, text: 'עסק ראשון: חנות, או חלק בשותפות', when: (st) => Array.isArray(st.assets) && st.assets.length > 0 },
  { id: 'chapter-1', n: 1, text: 'הפרק הראשון הושלם', when: (st) => st.goals.completedMonth != null },
]);
export const YEAR_MILESTONE = Object.freeze({ n: 1, text: (k) => `שנה ${k} מאז גיל 18` });
/** Every chapter after the first that was COMPLETED gives a question too ('chapter-2', 'chapter-3', …) — the grant follows
 *  the chapter that is played, not only the first one. */
export const CHAPTER_MILESTONE = Object.freeze({ n: 1, text: (k) => `יעדי פרק ${k} הושלמו` });
const chaptersDone = (st) => (st.world && st.world.goals ? Object.keys(st.world.goals).map(Number).filter((n) => n >= 2 && st.world.goals[n] && st.world.goals[n].completed != null).sort((a, b) => a - b) : []);
/** Grant what was reached and not yet granted. → [{id, n, text}] (usually empty) */
export function milestones(st) {
  const got = [];
  for (const ms of MILESTONES) if (ms.when(st) && grant(st, ms.id, ms.n)) got.push({ id: ms.id, n: ms.n, text: ms.text });
  for (const n of chaptersDone(st)) if (grant(st, 'chapter-' + n, CHAPTER_MILESTONE.n)) got.push({ id: 'chapter-' + n, n: CHAPTER_MILESTONE.n, text: CHAPTER_MILESTONE.text(n) });
  const years = Math.floor(st.month / 12);
  for (let k = 1; k <= years; k++) if (grant(st, 'year-' + k, YEAR_MILESTONE.n)) got.push({ id: 'year-' + k, n: YEAR_MILESTONE.n, text: YEAR_MILESTONE.text(k) });
  return got;
}
/** Every milestone with whether it was reached (for the advisor sheet). */
export const milestoneList = (st) => [...MILESTONES.map((ms) => ({ id: ms.id, n: ms.n, text: ms.text, granted: st.advisor.granted.includes(ms.id) })),
  ...(st.world ? Object.keys(st.world.opened).map(Number).filter((n) => n >= 2).sort((a, b) => a - b).map((n) => ({ id: 'chapter-' + n, n: CHAPTER_MILESTONE.n, text: `השלמת היעדים של פרק ${n}`, granted: st.advisor.granted.includes('chapter-' + n) })) : []),
  { id: 'year', n: YEAR_MILESTONE.n, text: 'כל שנה שעוברת', granted: st.advisor.granted.filter((x) => x.startsWith('year-')).length }];

/**
 * HELP about the interface and the rules: free. It takes no state, so it cannot consume a question, start one or change
 * anything. → {topic, title, lines} | null · helpTopics() → [{id, title}]
 */
export const help = (topic) => (typeof topic === 'string' && Object.prototype.hasOwnProperty.call(HELP, topic) ? { topic, title: HELP[topic].title, lines: HELP[topic].lines.slice() } : null);
export const helpTopics = () => Object.keys(HELP).map((id) => ({ id, title: HELP[id].title }));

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

/** Rule-based answer for a topic, from the state the player may see. view = {outgo, netPay, payments} from sim.view(st);
 *  for the topic 'board' also view.board = {turnDays, nextTurn, nextCycle, openScene, card, chapter} (game.js builds it). */
export function ruleAnswer(st, topic, view) {
  const cash = st.household.cash, months = view.outgo > 0 ? Math.floor(cash * 10 / view.outgo) / 10 : null;
  const snapshot = `בחשבון ${fmt(cash)}, ההוצאות החודשיות בערך ${fmt(view.outgo)}, חובות ${fmt(loansBalance(st) + st.overdraft.balance + st.arrears.balance)}, שווי נקי ${fmt(netWorth(st))}.`;
  const base = { topic, snapshot, assumptions: ['החישוב לפי המחירים והריבית של החודש הזה; שניהם יכולים להשתנות.', 'אין לי דרך לדעת מה יקרה בחודשים הבאים.'] };
  if (topic === 'board') {
    // b.chapter is the chapter BEING PLAYED (game.js advisorView → sim/chapters.js goalsOf), never chapter 1 by default
    const b = view.board || {}, ch = b.chapter || null, rows = ch ? ch.rows : [], miss = rows.filter((r) => !r.done), due = b.nextTurn ? b.nextTurn.due : [], options = [];
    const nCh = ch ? ch.chapter : 1, left = ch ? Math.max(0, ch.need - (rows.length - miss.length)) : 0;
    if (b.card) options.push(`לענות לכרטיס שמחכה ("${b.card.title}") לפני יום המשכורת — בלי תשובה הוא ייסגר לפי ברירת המחדל שלו.`);
    if (st.arrears.balance > 0) options.push(`לשלם קודם את החשבונות שלא שולמו (${fmt(st.arrears.balance)}): הם צוברים ריבית ומקרבים הסדר חוב.`);
    if (!st.job && !(Array.isArray(st.assets) && st.assets.some((a) => a.status === 'active'))) options.push(nCh === 1 ? 'להגיש מועמדות לעבודה בתוכנית החודשית: בלי הכנסה מעבודה או מעסק, שני יעדים של הפרק לא מתקדמים.' : 'להגיש מועמדות לעבודה בתוכנית החודשית: בלי הכנסה מעבודה או מעסק קשה לשמור על כרית הביטחון ועל חודשים נקיים.');
    if (miss.length && nCh > 1) options.push(`להתקדם ביעד החסר הקרוב של פרק ${nCh}: ${miss[0].text} (${miss[0].progress}).`);
    if (b.openScene) options.push(`לחזור להצעה הפתוחה (${b.openScene.title}, עוד ${b.openScene.daysLeft} ימים): חזרה עולה יום אחד, ואפשר רק לבדוק בלי לקנות.`);
    if (months != null && months < 1) options.push('לעבור לרמת חיים חסכונית עד שיש בחשבון לפחות חודש של הוצאות.');
    if (options.length < 3) options.push('לעבור על התוכנית החודשית לפני התור: רמת חיים, שעות עבודה ובלוקים של זמן.');
    options.push('לזרוק את הקוביות: התור הבא לוקח ' + (b.turnDays || 5) + ' ימים.');
    const upside = !ch ? 'אין כרגע פרק עם יעדים פתוחים.'
      : miss.length ? `פרק ${nCh} (${ch.name || ''}): מתקיימים עכשיו ${rows.length - miss.length} מתוך ${rows.length} יעדים` + (ch.open ? ', והפרק כבר הושלם.' : left > 0 ? `, וצריך ${ch.need} — חסרים עוד ${left}.` : `, וזה מספיק (צריך ${ch.need}).`) + ` היעד החסר הקרוב: ${miss[0].text} — ${miss[0].progress}.`
        : `כל ${rows.length} היעדים של פרק ${nCh} מתקיימים כרגע.`;
    return { ...base, upside, upsideLabel: 'איפה הפרק עומד',          // the second review, S11: this row holds the chapter's status, and says so
      risk: due.length ? `בתור הקרוב יגיעו: ${due.map((d) => d.text).join(', ')}.` + (cash < view.outgo ? ` בחשבון יש פחות מחודש של הוצאות (${fmt(view.outgo)}).` : '') : 'בתור הקרוב לא צפוי חיוב ולא צפויה הכנסה.',
      missing: 'על איזו משבצת הכלי ינחת. הקוביות קובעות לאן מגיעים, לא אם החלטה מצליחה.', options: options.slice(0, 4) };
  }
  if (topic === 'loan') {
    const safe = pctBp(view.netPay, 2000);
    return { ...base, upside: 'הלוואה נותנת כסף עכשיו ומאפשרת לפרוס הוצאה גדולה.',
      risk: `כל החזר חודשי הוא התחייבות קבועה גם אם ההכנסה נפסקת. היום ההחזרים שלך ${fmt(view.payments)} בחודש.`,
      missing: st.job ? 'כמה יציבה העבודה שלך בשנה הקרובה.' : 'אין לך כרגע הכנסה מעבודה — זה הנתון החשוב ביותר.',
      options: [`לא לקחת, ולבנות קודם כרית ביטחון של חודשיים (${fmt(view.outgo * 2)}).`, `לקחת סכום קטן, כך שכל ההחזרים יחד לא יעברו ${fmt(safe)} בחודש (חמישית מהשכר נטו).`, 'לדחות את ההחלטה בחודש־חודשיים ולבדוק שוב.'] };
  }
  if (topic === 'job') {
    // the second review, S11: the answer reads this life — months in the job, a course, the energy, the economy, a promotion
    const tenure = st.job ? st.month - st.job.since : 0, studying = !!(st.study && !st.study.paused), low = !!view.lowEnergy, slow = st.macro.regime === 'slow';
    const promo = st.job && st.world ? promoQuote(st) : null, tl = ECON.job.tenureForLoan, opts = [];
    if (!st.job) opts.push('להגיש מועמדות בתוכנית החודשית — המשרה עם הסיכוי הגבוה ביותר, או זו עם השכר הגבוה יותר וסיכוי נמוך יותר.');
    if (st.job && tenure < 6) opts.push(`להישאר בינתיים: ${tenure === 1 ? 'חודש אחד' : tenure === 0 ? 'פחות מחודש' : tenure + ' חודשים'} בעבודה הזאת. אחרי ${tl} חודשים הבנק סופר את המשכורת, וכל מעבר מתחיל את הספירה מחדש.`);
    if (promo && promo.ok) opts.push(`לבקש קידום ל${promo.title} במסך "גלובוס" — הבקשה עצמה לא עולה דבר.`);
    else if (promo && promo.missing && promo.missing.length) opts.push(`בשביל הקידום חסר: ${promo.missing.join('; ')}.`);
    if (studying) opts.push('מעבר עבודה בזמן הלימודים משנה את הבלוקים של החודש: כדאי לבדוק בתוכנית שנשאר מקום ללימודים.');
    if (low) opts.push('האנרגיה נמוכה: חודש עם בלוק לאנשים או בלי משמרות נוספות מחזיר אותה, ומוריד את הסיכון לאבד את העבודה.');
    if (st.job && tenure >= 6) opts.push('להגיש מועמדות למשרה ששכרה גבוה יותר בלי לעזוב — אם מתקבלים, עוברים.');
    opts.push('לצמצם הוצאות לחודשיים כדי להגדיל את כרית הביטחון לפני שינוי.');
    return { ...base, upside: st.job ? `${tenure === 1 ? 'חודש אחד' : tenure === 0 ? 'פחות מחודש' : tenure + ' חודשים'} בעבודה הזאת. ותק מביא העלאה שנתית, ואחרי ${tl} חודשים גם אשראי מהבנק.` : 'כל חודש עבודה מוסיף ניסיון, והניסיון מעלה את הסיכוי להתקבל.',
      risk: (slow ? 'המשק בהאטה: קשה יותר להתקבל, ומשרות נגמרות לעיתים קרובות יותר. ' : '') + 'החלפת עבודה יכולה להשאיר חודש בלי משכורת.' + (studying ? ' עם לימודים, חודש עמוס מדי שוחק את האנרגיה.' : ''),
      missing: 'מה יהיה מצב שוק העבודה כשיגיע הזמן לחפש.', options: opts.slice(0, 4) };
  }
  return { ...base, topic: 'cushion', upside: months == null ? 'כרית ביטחון נותנת זמן להחליט בלי לחץ.' : `כרית הביטחון שלך מכסה בערך ${months} חודשים של הוצאות.`,
    risk: 'בלי כרית ביטחון, הוצאה לא צפויה אחת הופכת למינוס עם ריבית.', missing: 'מתי תגיע ההוצאה הלא צפויה הבאה.',
    options: [`להגיע לחודשיים של הוצאות בצד (${fmt(view.outgo * 2)}).`, 'לעבור לחודש־חודשיים לרמת חיים חסכונית.', 'להקדים פירעון חוב רק אחרי שיש כרית ביטחון.'] };
}
