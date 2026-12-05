// מסלול חיים — UI: "המצב שלי" (brief v2 §23: what is my state, what is my goal, what can I do, what does it cost) and the
// ledger view "למה היתרה השתנתה". Read-only: every number is read from the state or from the engine's own view functions.
import { h, rich, money, num, days, lines, pct } from '../dom.js';
import { L, story } from '../store.js';
import { HOUSING, LIFESTYLE, gg, jobNameOf } from '../text.js';
import { storyNote } from './board.js';
import { kindLabel } from '../../content/ledger_kinds.js';

const LOAN_KIND = { bank: 'בנק', mortgage: 'משכנתה', seller: 'למוכר', nonbank: 'חוץ־בנקאי', family: 'משפחה' };
/** rules ≥ 5 — loans from lenders outside the bank: the terms, how close a call is, what the last call did (sim/nonbank.js nonbankView). */
function nonbankPanel(ctx, v) {
  const nb = v.nonbank; if (!nb) return null;
  const hot = nb.warn.length > 0;
  return h('section', { class: 'ls-panel ls-arr' + (hot ? ' warn' : ''), 'aria-labelledby': 'stNbH', id: 'lsNonbank' },
    h('h2', { id: 'stNbH', tabindex: '-1' }, 'אשראי חוץ־בנקאי'),
    nb.warn.length ? h('ul', { class: 'ls-lines ls-warn', id: 'lsNbWarn' }, nb.warn.map((x) => h('li', null, '⚠ ', rich(x)))) : null,
    nb.last.length ? h('ul', { class: 'ls-lines', id: 'lsNbLast' }, nb.last.map((x) => h('li', null, rich(x)))) : null,
    nb.loans.length ? h('ul', { class: 'ls-lines', id: 'lsNbLoans' }, nb.loans.map((l) => h('li', null, rich(l.text)))) : null,
    h('p', { class: 'note' }, 'החזר שלא שולם מתווסף לחוב. אחרי ', num(L.ECON.v5.nonbank.callMissed), ' תשלומים שלא שולמו, גם לא ברצף, המלווה דורש את כל היתרה. פירעון מוקדם — במסך "תוכנית".'));
}
/** rules ≥ 5 — the enforced arrangement (sim/credit.js enforcedView): the frozen debt, the share of the pay, the way out. */
function enforcedPanel(ctx, v) {
  const e = v.arrangement && v.arrangement.enforced; if (!e) return null;
  const paidBp = e.exitMonths > 0 ? Math.min(10000, Math.floor(e.months * 10000 / e.exitMonths)) : 0;
  return h('section', { class: 'ls-panel ls-arr on', 'aria-labelledby': 'stArrH', id: 'lsRecovery' },
    h('h2', { id: 'stArrH', tabindex: '-1' }, 'הסדר כפוי — ואיך יוצאים ממנו'),
    h('p', { class: 'ls-lead', id: 'lsEnforcedLead' }, 'התקרה של מחיקת חוב לאורך החיים נוצלה, והחוב עדיין גדול ממה שאפשר לשאת. לכן הוא הוקפא, וחלק קבוע מהשכר הולך אליו. ', h('b', null, 'המשחק לא נגמר'), '.'),
    h('div', { class: 'grid' },
      row('חוב קפוא', money(e.balance), 'big-row'),
      row('יורד ביום המשכורת', e.next > 0 ? money(e.next) : 'כלום — אין כרגע שכר'),
      row('מוגן למחיה מכל משכורת', money(e.protect)),
      row('חודשי תשלום שנספרו', [num(e.months), ' מתוך ', num(e.exitMonths)]),
      e.taken ? row('ירד מהשכר עד עכשיו', money(e.taken)) : null,
      e.covered ? row('כוסה כמינימום בלי להוסיף לחוב', money(e.covered)) : null),
    h('div', { class: 'ls-bar', role: 'img', 'aria-label': 'נספרו ' + e.months + ' מתוך ' + e.exitMonths + ' חודשים' }, h('i', { style: 'width:' + (paidBp / 100) + '%' })),
    h('h3', null, 'הכללים'),
    h('ul', { class: 'ls-lines', id: 'lsEnforcedRules' }, e.rules.map((x) => h('li', null, rich(x)))),
    h('h3', null, 'הדרך חזרה'),
    h('ol', { class: 'ls-way', id: 'lsWayBack' },
      h('li', null, h('b', null, 'משכורת.'), ' ', ctx.st.job ? 'יש לך עבודה: כל חודש עם משכורת נספר.' : ['בלי משכורת החודשים לא נספרים. ', h('button', { class: 'ls-link', k: 'arr-plan', act: () => ctx.go('plan', 'plJobH') }, 'להגיש מועמדות ←')]),
      h('li', null, h('b', null, 'לשלם מוקדם כשאפשר.'), ' כל שקל שמשלמים מקטין את החוב הקפוא. ', h('button', { class: 'ls-link', k: 'arr-repay', act: () => ctx.go('plan', 'plDebtH') }, 'פירעון מוקדם ←')),
      h('li', null, h('b', null, 'ואז:'), ' כשהחוב נפרע, או אחרי ', num(e.exitMonths), ' חודשי תשלום, ההסדר נסגר.')));
}
const row = (a, b, cls = '') => h('div', { class: 'row ' + cls }, h('span', null, a), h('b', null, b));

/** The chapter: what is counted and what is missing — chapterStatus().rows / tracks / rule / holding (CONTRACT-scene §8.4). */
function chapterPanel(ctx, ch) {
  const st = ctx.st, dream = L.openings.DREAMS.find((d) => d.id === st.person.dream) || { name: st.person.dream, line: '' };
  // ch is the chapter BEING PLAYED (game.js currentChapter). Chapter 1 keeps its own wording ("the chapter opens"); from
  // chapter 2 on the goals open the NEXT chapter, and a completed chapter says so.
  const first = ch.chapter === 1, left = Math.max(0, ch.need - ch.done.length), earlier = (L.game.boardView(st).chapters || []).filter((c) => c.n < ch.chapter);
  const state = first ? (ch.holding ? ['✔ הפרק הושלם: ', num(ch.done.length), ' מתוך ', num(ch.total), ' יעדים מתקיימים עכשיו.']
    : ch.open ? ['הפרק הושלם בעבר, והוא נשאר כזה. כרגע מתקיימים ', num(ch.done.length), ' מתוך ', num(ch.total), '.']
      : ['מתקיימים ', num(ch.done.length), ' מתוך ', num(ch.total), '. הפרק מושלם כשמתקיימים ', num(ch.need), ' — חסרים עוד ', num(left), '.'])
    : ch.open ? ['✔ יעדי הפרק הושלמו. כרגע מתקיימים ', num(ch.done.length), ' מתוך ', num(ch.total), '.', ch.atEnd ? ' הפרק הבא עוד לא נבנה: מה שבנית נשאר שלך, והחיים ממשיכים.' : '']
      : ['מתקיימים ', num(ch.done.length), ' מתוך ', num(ch.total), '. הפרק הבא נפתח כשמתקיימים ', num(ch.need), left ? [' — חסרים עוד ', num(left), '.'] : ' באותו יום חיובים, בלי חשבון שלא שולם ובלי הסדר חוב.',
        ch.capOk === false ? ' מבחן ההון עוד לא מתקיים.' : '', ch.left != null ? [' נשארו ', num(ch.left), ' חודשים בחלון של הפרק.'] : ''];      // rules ≥ 6 (sim/chapters.js capRow)
  return h('section', { class: 'ls-panel ls-chapter', 'aria-labelledby': 'stGoalH', id: 'lsChapter' },
    h('h2', { id: 'stGoalH', tabindex: '-1', 'data-chapter': ch.chapter }, 'פרק ', num(ch.chapter), ch.name ? [' — ', rich(ch.name)] : null, ': מה נספר ומה חסר'),
    earlier.some((c) => c.status !== 'missed') ? h('p', { class: 'note', id: 'lsChEarlier' }, 'פרקים שכבר הושלמו: ', earlier.filter((c) => c.status !== 'missed').map((c, i) => [i ? ' · ' : '', 'פרק ', num(c.n), ' (', rich(c.name), ')']), '. היעדים שלהם נמצאים במסך "גלובוס".') : null,
    earlier.some((c) => c.status === 'missed') ? h('p', { class: 'note', id: 'lsChMissed' }, 'פרקים שהחלון שלהם נסגר לפני שהושלמו: ', earlier.filter((c) => c.status === 'missed').map((c, i) => [i ? ' · ' : '', 'פרק ', num(c.n), ' (', rich(c.name), ')']), '. מה היה חסר — במסך "גלובוס".') : null,
    h('p', { class: ch.open ? 'ls-ok' : 'ls-chstate', id: 'lsChState' }, state),
    h('p', { class: 'note', id: 'lsChRule' }, rich(ch.rule)),
    h('ul', { class: 'ls-tracks', id: 'lsTracks', 'aria-label': 'המסלולים' }, Object.keys(ch.tracks).map((t) => h('li', { 'data-track': t, class: ch.tracks[t].done === ch.tracks[t].total ? 'done' : '' }, h('b', null, ch.tracks[t].name), ' ', num(ch.tracks[t].done), ' מתוך ', num(ch.tracks[t].total)))),
    h('ul', { class: 'ls-goals', id: 'lsGoalRows' }, (ch.capital ? ch.rows.concat([ch.capital]) : ch.rows).map((r) => h('li', { class: r.done ? 'done' : r.lost != null ? 'lost' : '', 'data-goal': r.id },
      h('p', { class: 'ls-goal-t' }, h('span', { 'aria-hidden': 'true' }, r.done ? '✔ ' : '○ '), h('b', null, rich(r.text)), h('span', { class: 'sr' }, r.done ? ' — מתקיים' : ' — עוד לא')),
      h('p', { class: 'ls-goal-p' }, rich(r.progress), ' · ', r.trackNames.join(' / '), ' · ', r.keep === 'held' ? 'נספר כל עוד זה מתקיים' : 'מה שהושג נשאר', r.must ? h('b', { class: 'ls-goal-must' }, ' · בלי היעד הזה הפרק לא מושלם') : null,
        r.lost != null ? h('span', { class: 'ls-warn' }, ' · הפסיק להיספר בחודש ', num(r.lost + 1)) : null),
      h('details', null, h('summary', null, 'מה בדיוק נספר'), h('p', null, rich(r.counts)))))),
    h('p', { class: 'ls-dream' }, h('small', null, 'החלום'), h('b', null, dream.name), ' — ', dream.line));
}

/** The debt arrangement: what it is, what it limits, and the way back (GDD §12). Also the warning before one. */
function recoveryPanel(ctx, v) {
  const st = ctx.st, a = st.arrangement, w = v.collapse, A = L.ECON.arrangement, g = gg(st);
  if (!a) {
    const near = w.arrearsBp > 0 || w.missed > 0, past = st.record && st.record.arrangements > 0;
    if (!near && !past) return null;
    return h('section', { class: 'ls-panel ls-arr' + (near ? ' warn' : ''), 'aria-labelledby': 'stArrH', id: 'lsRecovery' },
      h('h2', { id: 'stArrH', tabindex: '-1' }, near ? 'חובות שלא שולמו' : 'אחרי הסדר החוב'),
      near ? [h('p', { class: 'ls-warn' }, 'חשבונות שלא שולמו: ', money(st.arrears.balance), ' — ', rich(pct(w.arrearsBp)), ' מהסף שמוביל להסדר חוב.', w.missed ? [' תשלומי הלוואה שלא שולמו ברצף: ', num(w.missed), ' מתוך ', num(w.of), '.'] : null),
        h('p', null, 'מה עוצר את זה: לשלם את החשבונות שלא שולמו, לרדת לרמת חיים חסכונית, ולהביא הכנסה. הסדר חוב לא מסיים את המשחק, אבל הוא מגביל אותו לשנתיים.'),
        v.collapseAssets && v.collapseAssets.assetLines.length ? h('ul', { class: 'ls-lines ls-warn', id: 'lsCollapseOwned' }, v.collapseAssets.assetLines.map((x) => h('li', null, rich(x)))) : null] : null,
      past ? h('p', null, 'הסדר חוב אחד כבר נסגר (', num(st.record.arrangements), ' בסך הכול)', st.record.lastEnd != null && st.month - st.record.lastEnd < A.coolMonths ? ['. אשראי חדש יחזור בעוד ', num(A.coolMonths - (st.month - st.record.lastEnd)), ' חודשים.'] : '. האשראי חזר.') : null);
  }
  const paidBp = a.total > 0 ? Math.min(10000, Math.floor(a.paid * 10000 / a.total)) : 0;
  const aa = v.arrangement;                                      // what the collapse did to what is owned, and the rule (sim/credit.js arrangementAssets)
  return h('section', { class: 'ls-panel ls-arr on', 'aria-labelledby': 'stArrH', id: 'lsRecovery' },
    h('h2', { id: 'stArrH', tabindex: '-1' }, 'הסדר חוב — ואיך יוצאים ממנו'),
    h('p', { class: 'ls-lead' }, 'החובות יצאו משליטה, ולכן כולם אוחדו לחוב אחד בתשלום קבוע. ', h('b', null, 'המשחק לא נגמר'), ': זו תקופה מוגבלת, ויש ממנה דרך חזרה.'),
    h('div', { class: 'grid' },
      row('נשאר לשלם', money(a.balance), 'big-row'),
      row('תשלום חודשי קבוע', money(v.arrangement.payment)),
      row('חודשים שנשארו', num(a.monthsLeft)),
      row('שולם עד עכשיו', [money(a.paid), ' (', rich(pct(paidBp)), ')']),
      a.missed ? row('תשלומים שלא שולמו ברצף', num(a.missed)) : null,
      a.written ? row('נמחק מעל התקרה', money(a.written)) : null),
    h('div', { class: 'ls-bar', role: 'img', 'aria-label': 'שולמו ' + pct(paidBp) + ' מההסדר' }, h('i', { style: 'width:' + (paidBp / 100) + '%' })),
    h('h3', null, 'מה מוגבל בזמן ההסדר'),
    h('ul', { class: 'ls-lines' },
      h('li', null, 'אין מינוס ואין הלוואה חדשה — עד שההסדר נגמר, ועוד ', num(A.coolMonths), ' חודשים אחריו.'),
      h('li', null, 'רמת החיים ירדה לחסכונית, ו"נוחה" לא זמינה.'),
      st.household.housing.kind !== 'family' && st.household.housing.kind !== 'own' ? h('li', null, 'מי שגר בשכירות עבר לחדר זול יותר, ואי אפשר לעבור לדירה יקרה יותר.') : null,
      h('li', null, 'פרק לא מושלם כל עוד הסדר חוב פעיל; היעד "חודשים נקיים" חוזר להיספר אחרי שלושה חודשים בלי חשבון שלא שולם.'),
      a.capped ? h('li', null, 'החוב הזה כבר לא יכול לגדול: מה שמעל התקרה נמחק ונרשם.') : h('li', null, 'חודש שלא משלמים בו מוסיף את הריבית שלו לחוב ומאריך את ההסדר בחודש.')),
    aa && (aa.assetRules.length || aa.assetLines.length) ? [h('h3', { id: 'stArrOwnH' }, 'מה קורה למה שבבעלותך'),
      aa.assetLines.length ? h('ul', { class: 'ls-lines', id: 'lsArrOwned' }, aa.assetLines.map((x) => h('li', null, rich(x)))) : null,
      h('details', { id: 'lsArrRules' }, h('summary', null, 'הכללים: קרן, נכס עם משכנתה, ומחיקת חוב'), h('ul', { class: 'ls-lines' }, aa.assetRules.map((x) => h('li', null, rich(x)))))] : null,
    h('h3', null, 'הדרך חזרה'),
    h('ol', { class: 'ls-way', id: 'lsWayBack' },
      h('li', null, h('b', null, 'הכנסה קבועה.'), ' ', st.job ? 'יש לך עבודה — כל חודש ששולם מקרב את הסוף.' : ['אין כרגע עבודה. ', h('button', { class: 'ls-link', k: 'arr-plan', act: () => ctx.go('plan', 'plJobH') }, 'להגיש מועמדות ←')]),
      h('li', null, h('b', null, 'לשלם כל חודש.'), ' התשלום יורד ביום החיובים, מהמזומן בלבד. ', v.netPay + v.support - v.outgo >= 0 ? 'בחודש רגיל ההכנסה שלך מכסה אותו.' : ['בחודש רגיל חסרים לך ', money(v.outgo - v.netPay - v.support), '.']),
      (() => { const b = L.business.activeBusiness(st), q = b ? L.business.closeQuote(st, b.id) : null;      // the second review, S16: a shop that loses money is part of the way back
        return b && b.last && b.last.net < 0 && q ? h('li', { id: 'lsWayShop' }, h('b', null, 'החנות.'), ' ', rich(b.name), ' הפסידה ', money(-b.last.net), ' בחודש האחרון. ', q.net >= 0 ? ['סגירה שלה תכניס ', money(q.net), ' לחשבון ותעצור את ההפסד'] : ['סגירה שלה תעלה ', money(-q.net), ', אבל תעצור הפסד חודשי'], q.loanLeft > 0 ? ['; החוב על קנייתה (', money(q.loanLeft), ') נשאר'] : null, '. סוגרים מהלוח, בכרטיס של החנות.') : null; })(),
      h('li', null, h('b', null, 'להקדים כשאפשר.'), ' כל סכום שמשלמים מראש מקצר את ההסדר. ', h('button', { class: 'ls-link', k: 'arr-repay', act: () => ctx.go('plan', 'plDebtH') }, 'פירעון מוקדם ←')),
      h('li', null, h('b', null, 'ואז:'), ' בתשלום האחרון ההסדר נסגר, המינוס חוזר, ואחרי ', num(A.coolMonths), ' חודשים הבנק שוב מלווה. ', g('אתה חוזר|את חוזרת|חוזרים'), ' למסלול הרגיל, עם מה שנבנה בינתיים.')));
}

export function renderStatus(ctx) {
  const st = ctx.st, v = L.view(st), hh = st.household, bv = L.game.boardView(st), ch = bv.chapter;
  const job = st.job ? L.jobById(st.job.id) : null, income = v.netPay + v.support, biz = bv.business;
  const pv = L.clock.preview(st, 60), e = L.time.energyOf(st), plan = L.time.planMonth(st, st.plan.plan ? { plan: st.plan.plan } : {});
  const approx = (d) => (d.kind === 'payday' ? (income > 0 ? ['בערך ', money(income, { sign: true })] : 'אין הכנסה קבועה כרגע') : d.kind === 'bills' ? ['בערך ', money(-v.outgo, { sign: true })] : null);
  const debts = st.loans.filter((l) => l.balance > 0), inst = story.obligations ? story.obligations(st) : [], ctr = L.contracts.view(st);
  const people = story.peopleView(st).filter((p) => p.present && p.met);
  const notes = ctx.journal().items.slice().reverse(), hasAssets = bv.assets.length > 0;
  return h('div', { class: 'ls-status' },
    h('h1', { id: 'lsH', tabindex: '-1' }, 'המצב שלי'),
    h('p', { class: 'ls-sub' }, h('button', { class: 'ls-btn', k: 'to-life', id: 'lsToLife', act: () => ctx.go('summary', 'lsH') }, '📖 סיכום החיים עד עכשיו')),
    h('div', { class: 'ls-cols' },
      h('section', { class: 'ls-panel', 'aria-labelledby': 'stNowH' },
        h('h2', { id: 'stNowH' }, 'היום'),
        h('div', { class: 'grid' },
          row('תאריך', rich(bv.dateText)), row('גיל', num(bv.age)),
          row('בחשבון', money(hh.cash), 'big-row'),
          st.overdraft.balance > 0 ? row('מינוס בבנק', money(-st.overdraft.balance)) : null,
          st.arrears.balance > 0 ? row('חשבונות שלא שולמו', money(-st.arrears.balance)) : null,
          row('שווי נקי', h('span', { id: 'lsNetWorth' }, money(bv.netWorth)), 'big-row'),
          row('עבודה', job ? jobNameOf(st, job) + (st.job.hours === 'part' ? ' (חלקית)' : '') : 'בלי עבודה כרגע'),
          row('מגורים', HOUSING[hh.housing.kind] || hh.housing.kind), row('רמת חיים', LIFESTYLE[hh.lifestyle])),
        h('p', { class: 'note', id: 'lsWorthNote' }, 'שווי נקי = מה שיש פחות מה שחייבים. ',
          hasAssets ? ['עסק נספר כאן לפי מה שאפשר לקבל עליו היום אם סוגרים אותו — זה המספר הזהיר. לפי המחיר ששולם ("בספרים") השווי היה ', h('b', { id: 'lsNetWorthBook' }, money(bv.netWorthBook)), '.'] : 'כרגע זה המזומן פחות החובות.'),
        hasAssets ? h('ul', { class: 'ls-lines', id: 'lsAssets' }, bv.assets.map((a) => h('li', null, rich(a.name), ': היום ', money(a.realisable), ' · בספרים ', money(a.book)))) : null),
      bv.xport && bv.xport.rows.some((r) => r.stage !== 'closed' && r.stage !== 'cancelled') ? h('section', { class: 'ls-panel', 'aria-labelledby': 'stOweH', id: 'lsOwed' },      // [ch8] money owed to the player: not cash
        h('h2', { id: 'stOweH' }, 'מה חייבים לך'),
        h('ul', { class: 'ls-lines' }, bv.xport.rows.filter((r) => r.stage !== 'closed' && r.stage !== 'cancelled').map((r) => h('li', null, r.text, r.locked != null ? ' · שער קבוע, שווה ' + money(r.locked) : '', r.dueInDays != null ? ' · לתשלום בעוד ' + num(r.dueInDays) + ' ימים' : ''))),
        h('p', { class: 'note' }, 'כסף שחייבים לך הוא לא כסף בחשבון. בשער של היום הוא שווה ', money(bv.xport.owedNow), ', והשווי זז עם היורו. הוא נכנס לשווי הנקי רק בחלקו, כי לא כל חשבון משולם.')) : null,
      bv.fx && bv.fx.on && (bv.fx.line || bv.fx.acct.gbp > 0 || bv.fx.inv.length) ? h('section', { class: 'ls-panel', 'aria-labelledby': 'stFxH', id: 'lsCurrencyBook' },      // [ch13] the currency book: the net position in each currency, in shekels at today's rate
        h('h2', { id: 'stFxH' }, 'ספר המטבעות'),
        h('ul', { class: 'ls-lines' }, bv.fx.book.map((b) => h('li', { 'data-cur': b.cur }, b.name, ': ', b.net === 0 && b.long === 0 && b.short === 0 ? 'אין חשיפה' : [b.net >= 0 ? 'חשיפה פתוחה ' : 'חוב פתוח ', money(Math.abs(b.net)), b.hedged > 0 ? ' · מוגן ' + money(b.hedged) : '']))),
        h('p', { class: 'note' }, 'חשיפה פתוחה היא כסף במטבע חוץ שעוד לא הומר, בלי הגנה. הוא שווה היום את מה שכתוב כאן, והשווי זז עם השער בשני הכיוונים.')) : null,
      bv.supply && bv.supply.line && (bv.supply.line.stock > 0 || bv.supply.prepaidNow > 0 || bv.supply.owedNow > 0 || bv.supply.rows.some((r) => r.stage === 'sea' || r.stage === 'port' || r.stage === 'prod')) ? h('section', { class: 'ls-panel', 'aria-labelledby': 'stSupH', id: 'lsSupplyHold' },      // [ch10] what the line holds: money tied up in stock, deposits and goods on the way, and what is owed to the supplier
        h('h2', { id: 'stSupH' }, 'מה תקוע בקו מספרד'),
        h('ul', { class: 'ls-lines' }, h('li', null, 'במחסן: ', money(bv.supply.line.stock)), bv.supply.prepaidNow > 0 ? h('li', null, 'מקדמות אצל ספקים: ', money(bv.supply.prepaidNow)) : null, bv.supply.owedNow > 0 ? h('li', null, 'חוב לספקים בשער של היום: ', money(bv.supply.owedNow)) : null),
        h('p', { class: 'note' }, 'כסף במלאי ובמקדמות הוא לא כסף בחשבון. הוא נכנס לשווי הנקי רק בחלקו, כי מה שלא נמכר נשאר, ומקדמה שמבטלים חוזרת רק בחלקה.')) : null,
      h('section', { class: 'ls-panel', 'aria-labelledby': 'stFlowH' },
        h('h2', { id: 'stFlowH' }, 'תזרים חודשי'),
        h('div', { class: 'grid' },
          row('שכר נטו', money(v.netPay, { sign: true })),
          v.support ? row('תמיכה מהמשפחה', money(v.support, { sign: true })) : null,
          row('מגורים', money(-hh.housing.cost, { sign: true })),
          row('מחיה (אוכל, נסיעות, טלפון)', money(-v.living, { sign: true })),
          v.creep && v.creep.now > 0 ? row('מתוכה: בגלל רמת החיים שעולה עם ההכנסה', money(-v.creep.now, { sign: true }), 'sub-row') : null,
          hh.obligation ? row(hh.obligation.label, money(-hh.obligation.amount, { sign: true })) : null,
          v.payments ? row('החזרי הלוואות', money(-v.payments, { sign: true })) : null,
          v.arrangement ? (v.arrangement.enforced ? row('הסדר כפוי — חלק מהשכר', money(-v.arrangement.enforced.next, { sign: true })) : row('הסדר חוב', money(-v.arrangement.payment, { sign: true }))) : null,
          row('נשאר בחודש רגיל', money(income - v.outgo, { sign: true }), 'big-row')),
        v.creep ? h('p', { class: 'note', id: 'lsCreep' }, rich(v.creep.text)) : null,
        biz ? h('p', { class: 'note' }, 'החנות (', rich(biz.name), ') מוסיפה או מורידה לפי התוצאה שלה בכל חודש', biz.last ? [' — בחודש האחרון ', money(biz.last.net, { sign: true }), '.'] : '.') : null,
        income < v.outgo ? h('p', { class: 'ls-warn' }, 'ההוצאות גבוהות מההכנסות. עם מה שיש בחשבון זה מחזיק בערך ', num(v.outgo - income > 0 ? Math.max(0, Math.floor(hh.cash / (v.outgo - income))) : 0), ' חודשים.') : null),
      v.familyFull ? h('section', { class: 'ls-panel', 'aria-labelledby': 'stFamH', id: 'lsFamilyFull' }, h('h2', { id: 'stFamH' }, 'בית ההורים: עד מתי'), h('p', null, rich(v.familyFull.text))) : null,
      enforcedPanel(ctx, v) || recoveryPanel(ctx, v),
      nonbankPanel(ctx, v),
      h('section', { class: 'ls-panel', 'aria-labelledby': 'stDueH' },
        h('h2', { id: 'stDueH' }, 'מה מגיע בקרוב'),
        pv.due.length ? h('ul', { class: 'ls-due', id: 'lsDue' }, pv.due.map((d) => h('li', null, h('span', { class: 'ls-due-when' }, 'בעוד ', rich(days(d.day - pv.from)), ' · ', rich(L.clock.dateText(d.day))), h('b', null, rich(d.text)), approx(d) ? h('span', { class: 'ls-due-amt' }, approx(d)) : null))) : h('p', { class: 'empty' }, 'שום דבר לא מתוכנן לחודשיים הקרובים.'),
        debts.length || inst.length || ctr.rows.length ? [h('h3', { id: 'stOblH' }, 'התחייבויות'), h('ul', { class: 'ls-lines', id: 'lsObligations' },
          debts.map((l) => h('li', null, h('span', { class: 'b' }, LOAN_KIND[l.kind === 'nonbank' ? 'nonbank' : l.kind] || 'הלוואה'), ' ', rich(l.label || 'הלוואה'), ': נשארו ', money(l.balance), ' · ', l.called != null ? 'הועמדה לפירעון מיידי' : [money(l.payment), ' לחודש · עוד ', num(l.monthsLeft), ' חודשים'], l.kind === 'nonbank' ? [' · פריים ועוד ', rich(pct(l.spreadBp))] : null)),
          ctr.rows.map((x) => h('li', { 'data-contract': x.id }, h('span', { class: 'b' }, 'הסכם'), ' ', rich(L.lang.render(x.text, { player: L.lang.formOf(st) })), x.nextDay != null ? [' · התשלום הבא: ', rich(L.clock.dateText(x.nextDay))] : null)),
          inst.map((x) => h('li', null, h('span', { class: 'b' }, 'קנייה בתשלומים'), ' ', rich(x.title), ': ', money(x.amount), ' · ', x.month <= st.month + 1 ? 'ביום המשכורת הקרוב' : ['בעוד ', num(x.month - st.month), ' חודשים'])))] : null,
        h('p', { class: 'note' }, 'יום משכורת: ', num(1), ' בכל חודש. יום חיובים: ', num(10), ' בכל חודש. תור בלוח: ', rich(days(bv.turnDays)), '.')),
      chapterPanel(ctx, ch),
      h('section', { class: 'ls-panel', 'aria-labelledby': 'stEnH' },
        h('h2', { id: 'stEnH' }, 'אנרגיה'),
        h('p', { class: 'ls-energy', id: 'lsEnergy' }, h('span', { class: 'ls-meter', role: 'img', 'aria-label': 'אנרגיה ' + e + ' מתוך 10' }, Array.from({ length: 10 }, (_, i) => h('i', { class: i < e ? 'on' : '' }))), ' ', h('b', null, num(e), ' מתוך ', num(10)), v.lowEnergy ? h('span', { class: 'b warn' }, 'נמוכה') : null),
        h('p', null, 'בחודש הבא, לפי התוכנית הנוכחית: ', num(plan.energy.before), ' ← ', num(plan.energy.after), plan.energy.lines.length ? [' (', plan.energy.lines.map(([k, d]) => L.time.NAMES[k] + ' ' + (d > 0 ? '+' : '−') + Math.abs(d)).map((t, i) => [i ? ', ' : '', rich(t)]), ')'] : null, '.'),
        L.time.timeSummary(st).length ? [h('h3', null, 'החודש שעבר'), lines(L.time.timeSummary(st))] : null,
        h('details', null, h('summary', null, 'איך האנרגיה עובדת'), lines(L.time.rulesText(st)))),
      people.length ? h('section', { class: 'ls-panel', 'aria-labelledby': 'stPplH' },
        h('h2', { id: 'stPplH' }, 'האנשים שלך'),
        h('ul', { class: 'ls-people' }, people.map((p) => h('li', null, h('b', null, p.name), ' · ', p.role, p.title ? [' · ', rich(p.title)] : null, h('br'), h('span', { class: 'note' }, rich(p.helps)))))) : null,
      h('section', { class: 'ls-panel ls-journal', 'aria-labelledby': 'stStoryH', id: 'lsJournal' },
        h('h2', { id: 'stStoryH', tabindex: '-1' }, 'מה קרה בסיפור'),
        notes.length ? [h('div', { class: 'ls-notes' }, notes.slice(0, 6).map((n) => h('div', { class: 'ls-note-wrap' }, h('p', { class: 'ls-note-d' }, rich(n.date)), storyNote(n)))),
          notes.length > 6 ? h('details', null, h('summary', null, 'עוד ', num(notes.length - 6), ' מוקדמים יותר'), h('div', { class: 'ls-notes' }, notes.slice(6).map((n) => h('div', { class: 'ls-note-wrap' }, h('p', { class: 'ls-note-d' }, rich(n.date)), storyNote(n))))) : null]
          : h('p', { class: 'empty' }, 'עוד לא נענה כרטיס ועוד לא קרה משהו עם האנשים שלך. כשזה יקרה, ייכתב כאן מה נבחר ומה זה שינה.'))),
    h('p', { class: 'note c' }, 'קוד החיים האלה: ', num(st.seed), ' · המשחק נשמר במכשיר הזה אחרי כל פעולה.'),
  );
}

export function renderLedger(ctx) {
  const st = ctx.st, months = [];
  for (let m = st.month; m >= 0 && months.length < 6; m--) months.push(m);
  return h('div', { class: 'ls-ledger' },
    h('h1', { id: 'lsH', tabindex: '-1' }, 'למה היתרה השתנתה'),
    h('p', { class: 'ls-lead' }, 'בחשבון עכשיו: ', h('b', null, money(st.household.cash)), '. כל שינוי ביתרה רשום כאן, מהחדש לישן.'),
    months.map((m) => {
      // the header is the sum of exactly the rows below it: what entered the account, what left it, and the difference
      const cm = L.ledger.cashMonth(st, m), d = L.clock.dateOf(m * L.CAL.monthDays), rows = cm.rows.map((r) => ({ e: r.e, c: r.cash }));
      return h('section', { class: 'ls-panel', 'aria-labelledby': 'lg' + m },
        h('h2', { id: 'lg' + m }, 'חודש ', num(d.month), ', שנה ', num(d.year), m === st.month ? ' (החודש הנוכחי)' : ''),
        h('p', { class: 'ls-lgsum' }, cm.detailed ? ['נכנס לחשבון ', money(cm.in), ' · יצא מהחשבון ', money(cm.out), ' · '] : null, 'שינוי בחשבון ', money(cm.change, { sign: true })),
        rows.length ? h('table', { class: 'ls-table' }, h('thead', null, h('tr', null, h('th', { scope: 'col' }, 'מה'), h('th', { scope: 'col' }, 'סוג'), h('th', { scope: 'col', class: 'ls-amt' }, 'בחשבון'))),
          h('tbody', null, rows.map(({ e, c }) => h('tr', null, h('td', null, rich(e.memo)), h('td', null, kindLabel(e.kind)), h('td', { class: 'ls-amt' }, c ? money(c, { sign: true }) : h('span', { class: 'note' }, 'בלי תנועה במזומן'))))))
          : h('p', { class: 'empty' }, st.ledger.archive && st.ledger.archive[m] ? 'הפירוט של החודש הזה כבר סוכם.' : 'אין תנועות בחודש הזה.'));
    }),
  );
}
