// מסלול חיים — the decisions about what is owned and where the life goes next, as BOARD DECISIONS of the flow machine
// (game.js BOARD_DECISIONS: propose → the confirmation sheet → apply, exactly once, on a copy — flow.js). Pure.
// The globe screen, the board and the text driver send {type:'propose', kind, args}; nothing here is reachable any other way.
// Every amount comes from the engine (sim/career.js, study.js, property.js, invest.js).
import { fmt, pctBp } from '../money.js';
import { dateText } from '../clock.js';
import { PROPERTY } from '../content/property/market.js';
import { FUND } from '../content/invest/fund.js';
import { chapterOf } from '../content/chapters/index.js';
import * as career from '../sim/career.js';
import * as study from '../sim/study.js';
import * as property from '../sim/property.js';
import * as invest from '../sim/invest.js';
import * as nonbank from '../sim/nonbank.js';
import { remember } from '../sim/history.js';

const pc = (bp) => (bp / 100).toFixed(1).replace(/\.0$/, '') + '%';
const no = (q) => ({ ok: false, reason: q.reason, text: q.text });
/** A decision from a quote and a run. quote(st, args) → {ok, id, instance, label, lines, money} | {ok:false, reason, text}; run(st, args) → {ok, lines, …}. */
const decision = (kind, quote, run) => ({
  propose(st, args) {
    if (!st.world) return { ok: false, reason: 'old-save', text: 'לא זמין בשמירה הזאת.' };
    const q = quote(st, args || {}); if (!q.ok) return no(q);
    return { ok: true, proposal: { id: kind + ':' + q.id, scene: 'board', instance: q.instance || 'world', kind, args: args || {}, label: q.label, lines: q.lines, cost: { money: q.money || 0, days: 0 }, confirm: true, exit: false } };
  },
  apply(st, p) { const r = run(st, p.args || {}); return r.ok ? { ok: true, result: { ...r, kind } } : { ok: false, reason: r.reason, text: r.text }; },
});
const propName = (st, id) => { const p = property.propOf(st, id); return p ? p.name : 'הנכס'; };
/** The offer abroad that is on the table for a kind (fixed by the seed and a running number), or null while its chapter is closed. */
export function offerOf(st, kind) {
  const K = PROPERTY.kinds[kind]; if (!K || !st.world.countries.includes(K.country) || K.country === 'il') return null;
  const opensIn = [1, 2, 3].map(chapterOf).find((c) => c && c.opens.includes(kind)); if (!opensIn || st.world.opened[opensIn.n] == null) return null;
  if (offerWait(st, kind)) return null;
  const n = (st.world.offerN[kind] | 0) + 1, o = property.genOffer(st, kind, n);
  return { ...o, checked: st.world.offerN[kind + ':checked'] === n };
}
/**
 * After an offer was passed the next one is NOT on the table at once: it arrives on the next bills day (no free re-roll
 * until a cheap one shows up). world.offerN['<kind>:until'] = the month whose bills day brings it.
 * → null (an offer is on the table) | {month, text}
 */
export function offerWait(st, kind) {
  const until = st.world.offerN[kind + ':until']; if (until == null) return null;
  if (st.month > until || (st.month === until && !st.cycle)) return null;
  return { month: until, text: 'ויתרת על ההצעה הקודמת. ההצעה הבאה תגיע ביום החיובים הקרוב.' };
}
const priceOf = (o) => (o.checked && o.defect > 0 ? o.price - pctBp(o.defect, 8000) : o.price);

export const DECISIONS = Object.freeze({
  // ---- credit outside the bank (rules ≥ 5; sim/nonbank.js): only when the bank's limit is reached; every term and the risk on the sheet before the click
  'nonbank-take': decision('nonbank-take',
    (st, a) => { const q = nonbank.quote(st, { sub: a.sub, amount: a.amount, months: a.months }); if (!q.ok) return q;
      return { ok: true, id: a.sub + ':' + a.amount + ':' + a.months + ':' + st.month, instance: 'credit', label: 'לחתום: ' + nonbank.LABEL[q.sub] + ' של ' + fmt(q.amount), lines: q.lines }; },
    (st, a) => { const r = nonbank.take(st, { sub: a.sub, amount: a.amount, months: a.months }); if (!r.ok) return r;
      return { ok: true, lines: [`נכנסו לחשבון ${fmt(r.net)}. ההחזר הראשון, ${fmt(r.payment)}, ביום החיובים של החודש הבא.`] }; }),
  'promo-ask': decision('promo-ask',
    (st) => { const q = career.promoQuote(st); if (!q.ok) return { ok: false, reason: q.reason, text: q.text + (q.missing && q.missing.length ? ' חסר: ' + q.missing.join('; ') + '.' : '') };
      return { ok: true, id: st.month + ':' + st.job.id, instance: 'job', label: 'לבקש קידום ל' + q.title, lines: [`התפקיד: ${q.title}. ${q.duty}`, `תוספת לשכר ברוטו: ${fmt(q.raise)} בחודש.`,
        `הסיכוי שיש עכשיו משרה פנויה בדרגה הזאת: ${pc(q.chanceBp)} — תלוי במצב המשק, לא בך.`, ...(q.changes || []), `אם אין משרה פנויה, אפשר לבקש שוב בעוד ${6} חודשים. הבקשה עצמה לא עולה דבר.`] }; },
    (st) => { const r = career.askPromotion(st); if (!r.ok) return r; return { ok: true, granted: r.granted, lines: r.granted ? [`קיבלת את הקידום: ${r.title}.`, `השכר ברוטו עלה ב־${fmt(r.raise)} בחודש, מהמשכורת הבאה.`] : ['אין כרגע משרה פנויה בדרגה הזאת. לא קיבלת את הקידום הפעם.', `אפשר לבקש שוב בעוד ${r.wait} חודשים.`] }; }),
  'study-pause': decision('study-pause',
    (st, a) => { const s = study.studyView(st); if (!s) return { ok: false, reason: 'no-study', text: 'אין מסלול לימודים פעיל.' }; const to = !!a.paused; if (to === s.paused) return { ok: false, reason: 'same', text: to ? 'הלימודים כבר בהפסקה.' : 'הלימודים כבר פעילים.' };
      if (to && s.pauseLeft <= 0) return { ok: false, reason: 'pause-used', text: 'כל חודשי ההפסקה כבר נוצלו.' };
      return { ok: true, id: st.month + ':' + to, instance: 'study', label: to ? 'להפסיק את הלימודים לזמן מה' : 'לחזור ללימודים', lines: to ? ['בזמן ההפסקה אין תשלום ואין התקדמות.', `נשארו ${s.pauseLeft} חודשי הפסקה. אחריהם המסלול נסגר ומה ששולם לא חוזר.`] : ['התשלום החודשי חוזר מיום החיובים הבא.', 'כדי להתקדם צריך להקצות ללימודים 2 או 3 בלוקים במסך "תוכנית".'] }; },
    (st, a) => { const r = study.setPaused(st, !!a.paused); return r.ok ? { ok: true, lines: [r.paused ? 'הלימודים בהפסקה.' : 'הלימודים חזרו.'] } : r; }),
  'study-drop': decision('study-drop',
    (st) => { const s = study.studyView(st); if (!s) return { ok: false, reason: 'no-study', text: 'אין מסלול לימודים פעיל.' };
      return { ok: true, id: String(st.month), instance: 'study', label: 'לעזוב את הלימודים', lines: [`עד עכשיו שולמו ${fmt(s.paid)}. הסכום לא חוזר.`, `ההתקדמות (${s.progress} מתוך ${s.need} בלוקים) נמחקת.`, 'התשלומים החודשיים נעצרים. אי אפשר לבטל.'] }; },
    (st) => { const r = study.drop(st); return r.ok ? { ok: true, lines: ['עזבת את הלימודים. התשלומים נעצרו.'] } : r; }),
  'prop-care': decision('prop-care',
    (st, a) => { const p = property.propOf(st, a.id); if (!p || p.status === 'sold') return { ok: false, reason: 'no-property', text: 'אין נכס כזה בבעלותך.' }; if (!['prompt', 'minimal'].includes(a.care) || a.care === p.care) return { ok: false, reason: 'same', text: 'זו כבר הדרך שבה הנכס מטופל.' };
      return { ok: true, id: a.id + ':' + a.care + ':' + st.month, instance: a.id, label: a.care === 'prompt' ? 'לתקן מיד כל מה שהשוכר מבקש' : 'לדחות תיקונים כמה שאפשר',
        lines: a.care === 'prompt' ? ['תיקון משולם בחודש שבו הוא מתבקש.', 'שוכר שמטפלים בו מהר נוטה להישאר בסוף החוזה.'] : [`תיקון יכול לחכות עד ${PROPERTY.care.deferMonths} חודשים. אחר כך אי אפשר לדחות אותו עוד, והוא עולה ${pc(PROPERTY.care.deferMarkBp)} יותר.`, 'כל חודש שתיקון מחכה פוגע ביחסים עם השוכר. שוכר שנפגע מספיק עוזב, והנכס נשאר ריק.'] }; },
    (st, a) => { const r = property.setCare(st, a.id, a.care); return r.ok ? { ok: true, lines: [a.care === 'prompt' ? 'מעכשיו תיקונים נעשים מיד.' : 'מעכשיו תיקונים נדחים.'] } : r; }),
  'prop-manage': decision('prop-manage',
    (st, a) => { const p = property.propOf(st, a.id); if (!p || p.status === 'sold') return { ok: false, reason: 'no-property', text: 'אין נכס כזה בבעלותך.' }; if (!['self', 'agent'].includes(a.manage) || a.manage === p.manage) return { ok: false, reason: 'same', text: 'כך הנכס כבר מנוהל.' };
      if (a.manage === 'self' && PROPERTY.kinds[p.kind].agentOnly) return { ok: false, reason: 'agent-only', text: 'נכס במדינה אחרת מנוהל רק דרך חברת ניהול מקומית.' };
      const A = PROPERTY.agent; return { ok: true, id: a.id + ':' + a.manage + ':' + st.month, instance: a.id, label: a.manage === 'agent' ? 'להעביר את ' + p.name + ' לחברת ניהול' : 'לנהל את ' + p.name + ' לבד',
        lines: a.manage === 'agent' ? [`עלות: ${pc(A.feeBp)} משכר הדירה בכל חודש, וחודש שכירות על כל שוכר חדש.`, `תיקונים דרך החברה עולים ${pc(A.repairMarkBp)} יותר, והשוכרים שהיא מביאה מאחרים בתשלום לעיתים קרובות יותר.`, 'מה שמקבלים: תיקון לא מחכה כשאין לך כוח, ושוכר חדש נמצא מהר יותר.'] : ['בלי דמי ניהול ובלי תוספת על תיקונים.', `כשהאנרגיה שלך ${PROPERTY.self.tiredAt} או פחות, תיקון שהתבקש מחכה חודש — והשוכר זוכר.`] }; },
    (st, a) => { const r = property.setManage(st, a.id, a.manage); return r.ok ? { ok: true, lines: [a.manage === 'agent' ? 'הנכס עבר לחברת ניהול.' : 'הנכס בניהול שלך.'] } : r; }),
  'prop-list': decision('prop-list',
    (st, a) => { const q = property.listQuote(st, a.id, !!a.quick); if (!q.ok) return q; const n = q.now, S = PROPERTY.sale;
      return { ok: true, id: a.id + ':' + (a.quick ? 'q' : 'n') + ':' + st.month, instance: a.id, label: (a.quick ? 'מכירה מהירה של ' : 'להציע למכירה את ') + propName(st, a.id),
        lines: [a.quick ? `מכירה בתוך חודש, ב־${pc(S.quickBp)} מהשווי.` : `מציאת קונה לוקחת ${q.range[0]} עד ${q.range[1]} חודשים במצב המשק הזה. עד אז הנכס ממשיך להכניס ולעלות כסף.`,
          `לפי המחירים של היום: מחיר ${fmt(n.price)}; תיווך ועורך דין ${fmt(n.agent + n.lawyer)}` + (n.fx ? `; המרת מטבע ${fmt(n.fx)}` : '') + (n.tax ? `; מס על הרווח ${fmt(n.tax)}` : '') + (n.loan ? `; סילוק המשכנתה ${fmt(n.loan)}` : '') + '.',
          n.net >= 0 ? `לחשבון ייכנסו בערך ${fmt(n.net)} — לפי המחיר ביום המכירה, לא היום.` : `המחיר לא מכסה את המשכנתה: יחסרו בערך ${fmt(-n.net)}, והמכירה תיסגר רק אם הסכום יהיה בחשבון.`,
          'אחרי המכירה הנכס לא שלך, ושכר הדירה מפסיק. אפשר להוריד את הנכס מהשוק עד שנמצא קונה.'] }; },
    (st, a) => { const r = property.list(st, a.id, !!a.quick); return r.ok ? { ok: true, months: r.months, lines: [`הנכס הוצע למכירה. המכירה צפויה בעוד ${r.months === 1 ? 'חודש' : r.months + ' חודשים'}, ביום החיובים.`] } : r; }),
  'prop-unlist': decision('prop-unlist',
    (st, a) => { const p = property.propOf(st, a.id); if (!p || p.status !== 'listed') return { ok: false, reason: 'not-listed', text: 'הנכס לא מוצע למכירה.' };
      if (p.listing.forced && st.arrangement) return { ok: false, reason: 'forced', text: 'הנכס נמכר כחלק מהסדר החוב: המשכנתה שלו נפרעת מהמכירה, ואי אפשר להוריד אותו מהשוק כל עוד ההסדר פעיל.' };
      return { ok: true, id: a.id + ':' + st.month, instance: a.id, label: 'להוריד את ' + p.name + ' מהשוק', lines: ['המכירה מתבטלת, בלי עלות.', 'הנכס נשאר שלך וממשיך להניב.'] }; },
    (st, a) => { const r = property.unlist(st, a.id); return r.ok ? { ok: true, lines: ['הנכס ירד מהשוק.'] } : r; }),
  'fund-buy': decision('fund-buy',
    (st, a) => { const q = invest.buyQuote(st, a.amount); if (!q.ok) return q;
      return { ok: true, id: st.world.fund.n + ':' + a.amount, instance: 'fund', money: q.amount, label: `לקנות יחידות בקרן ב־${fmt(q.amount)}`, lines: [`עמלת קנייה ${fmt(q.fee)}; ${fmt(q.invested)} קונים יחידות במחיר של היום.`, 'אין תשואה מובטחת: השווי יכול לרדת מתחת למה ששילמת.', `מכירה: עמלה של ${pc(FUND.sellFeeBp)}, מס על רווח, והכסף מגיע אחרי ${FUND.settleDays} ימים.`] }; },
    (st, a) => { const r = invest.buyFund(st, a.amount); return r.ok ? { ok: true, lines: [`נקנו יחידות ב־${fmt(r.invested)} (עמלה ${fmt(r.fee)}).`] } : r; }),
  'fund-sell': decision('fund-sell',
    (st, a) => { const f = st.world.fund, units = a.part === 'half' ? Math.floor(f.units / 2) : f.units, q = invest.sellQuote(st, units); if (!q.ok) return { ok: false, reason: q.reason, text: 'אין יחידות למכור.' };
      return { ok: true, id: f.n + ':' + a.part, instance: 'fund', label: a.part === 'half' ? 'למכור חצי מהיחידות בקרן' : 'למכור את כל היחידות בקרן',
        lines: [`שווי היחידות היום: ${fmt(q.gross)}. עמלת מכירה ${fmt(q.fee)}` + (q.tax > 0 ? `, מס על הרווח ${fmt(q.tax)}.` : '.'), q.gain >= 0 ? `רווח לעומת מה ששילמת: ${fmt(q.gain)}.` : `הפסד לעומת מה ששילמת: ${fmt(-q.gain)}.`, `לחשבון יגיעו ${fmt(q.net)} ב־${dateText(st.clock.day + FUND.settleDays)} — לא היום.`] }; },
    (st, a) => { const f = st.world.fund, r = invest.sellFund(st, a.part === 'half' ? Math.floor(f.units / 2) : f.units); return r.ok ? { ok: true, lines: [`היחידות נמכרו. ${fmt(r.net)} יגיעו לחשבון ב־${dateText(r.due)}.`] } : r; }),
  // ---- the opportunity abroad of a chapter (chapter 3: a flat in Portugal). One offer at a time; passing brings the next one.
  'offer-check': decision('offer-check',
    (st, a) => { const o = offerOf(st, a.kind); if (!o) return { ok: false, reason: 'no-offer', text: 'ההזדמנות הזאת עוד לא נפתחה.' }; if (o.checked) return { ok: false, reason: 'done', text: 'הנכס הזה כבר נבדק.' };
      const fee = property.inspectFee(st, o); if (fee > st.household.cash) return { ok: false, reason: 'no-cash', text: `הבדיקה עולה ${fmt(fee)}, ואין סכום כזה בחשבון.` };
      return { ok: true, id: a.kind + ':' + o.n, instance: o.id, money: fee, label: 'בדיקת מהנדס מקומי — ' + o.name, lines: [`עלות: ${fmt(fee)} (כולל המרת המטבע).`, 'הבדיקה מגלה אם יש ליקוי וכמה יעלה התיקון. ליקוי שנמצא מוריד מהמחיר.'] }; },
    (st, a) => { const o = offerOf(st, a.kind), fee = property.inspectFee(st, o); if (fee > st.household.cash) return { ok: false, reason: 'no-cash', text: 'אין מספיק בחשבון.' };
      property.payInspection(st, o, fee); st.world.offerN[a.kind + ':checked'] = o.n;
      return { ok: true, lines: [o.defect > 0 ? `נמצא ליקוי: התיקון יעלה כ־${fmt(invest.toLocal(o.defect, st.world.market.eurPpm))}. המוכר מוריד מהמחיר.` : 'לא נמצא ליקוי.'] }; }),
  'offer-buy': decision('offer-buy',
    (st, a) => { const o = offerOf(st, a.kind); if (!o) return { ok: false, reason: 'no-offer', text: 'ההזדמנות הזאת עוד לא נפתחה.' };
      const q = property.buyQuote(st, o, { price: priceOf(o) }); if (!q.ok) return q;
      return { ok: true, id: a.kind + ':' + o.n, instance: o.id, money: q.cash, label: 'לקנות את ' + o.name,
        lines: [`המחיר: €${Math.round(q.price / 100).toLocaleString('en-US')} — בשער של היום ${fmt(q.priceLocal)}.`, `מס רכישה ${fmt(q.tax)}, עורך דין ${fmt(q.lawyer)}, המרת מטבע ${fmt(q.fx)}. מהחשבון יוצאים ${fmt(q.cash)}.`,
          'אין משכנתה לקונה מחוץ למדינה, והנכס מנוהל רק דרך חברת ניהול מקומית.', 'שכר הדירה וההוצאות באירו: כל חודש הם מומרים בשער של אותו יום, עם עמלת המרה. אותו שכר דירה שווה כל חודש סכום אחר בשקלים.',
          o.checked ? 'הנכס נבדק.' : 'הנכס לא נבדק. ליקוי שיתגלה אחרי הקנייה יהיה עליך.', 'אי אפשר לבטל את הקנייה.'] }; },
    (st, a) => { const o = offerOf(st, a.kind), r = property.buy(st, o, { price: priceOf(o), checked: o.checked }); if (!r.ok) return r; st.world.offerN[a.kind] = o.n;
      return { ok: true, asset: r.id, lines: [`הנכס שלך: ${o.name}. יצאו מהחשבון ${fmt(r.cash)}.`] }; }),
  'offer-pass': decision('offer-pass',
    (st, a) => { const o = offerOf(st, a.kind); if (!o) return { ok: false, reason: 'no-offer', text: 'ההזדמנות הזאת עוד לא נפתחה.' };
      return { ok: true, id: a.kind + ':' + o.n, instance: o.id, label: 'לוותר על ' + o.name, lines: ['בלי עלות בכסף. ההצעה הבאה — נכס אחר, במחיר אחר — תגיע רק ביום החיובים הקרוב.', 'אי אפשר לחזור להצעה הזאת.'] }; },
    (st, a) => { const o = offerOf(st, a.kind); if (!o) return { ok: false, reason: 'no-offer', text: 'אין כרגע הצעה לוותר עליה.' }; st.world.offerN[a.kind] = o.n; st.world.offerN[a.kind + ':until'] = st.cycle ? st.month : st.month + 1;
      remember(st, o.country, null, 'offer-passed', { name: o.name }); return { ok: true, lines: ['ויתרת. ההצעה הבאה תגיע ביום החיובים הקרוב.'] }; }),
});
