// מסלול חיים — UI: "המצב שלי" (brief v2 §23: what is my state, what is my goal, what can I do, what does it cost) and the
// ledger view "למה היתרה השתנתה". Read-only: every number is read from the state or from the engine's own view functions.
import { h, rich, money, num, days, lines } from '../dom.js';
import { L, story } from '../store.js';
import { HOUSING, LIFESTYLE } from '../text.js';

const row = (a, b, cls = '') => h('div', { class: 'row ' + cls }, h('span', null, a), h('b', null, b));

export function renderStatus(ctx) {
  const st = ctx.st, v = L.view(st), hh = st.household, bv = L.game.boardView(st), ch = L.chapterStatus(st);
  const job = st.job ? L.jobById(st.job.id) : null, income = v.netPay + v.support, biz = bv.business;
  const dream = L.openings.DREAMS.find((d) => d.id === st.person.dream) || { name: st.person.dream, line: '' };
  const goals = L.CHAPTER1_GOALS, near = goals.find((g) => st.goals.done[g.id] == null);
  const pv = L.clock.preview(st, 60), e = L.time.energyOf(st), plan = L.time.planMonth(st, st.plan.plan ? { plan: st.plan.plan } : {});
  const approx = (d) => (d.kind === 'payday' ? (income > 0 ? ['בערך ', money(income, { sign: true })] : 'אין הכנסה קבועה כרגע') : d.kind === 'bills' ? ['בערך ', money(-v.outgo, { sign: true })] : null);
  const debts = st.loans.filter((l) => l.balance > 0);
  const people = story.peopleView(st).filter((p) => p.present && p.met);
  return h('div', { class: 'ls-status' },
    h('h1', { id: 'lsH', tabindex: '-1' }, 'המצב שלי'),
    h('div', { class: 'ls-cols' },
      h('section', { class: 'ls-panel', 'aria-labelledby': 'stNowH' },
        h('h2', { id: 'stNowH' }, 'היום'),
        h('div', { class: 'grid' },
          row('תאריך', rich(bv.dateText)), row('גיל', num(bv.age)),
          row('בחשבון', money(hh.cash), 'big-row'),
          st.overdraft.balance > 0 ? row('מינוס בבנק', money(-st.overdraft.balance)) : null,
          st.arrears.balance > 0 ? row('חשבונות שלא שולמו', money(-st.arrears.balance)) : null,
          row('שווי נקי (מה שיש פחות מה שחייבים)', money(v.netWorth)),
          row('עבודה', job ? job.name + (st.job.hours === 'part' ? ' (חלקית)' : '') : 'בלי עבודה כרגע'),
          row('מגורים', HOUSING[hh.housing.kind]), row('רמת חיים', LIFESTYLE[hh.lifestyle]))),
      h('section', { class: 'ls-panel', 'aria-labelledby': 'stFlowH' },
        h('h2', { id: 'stFlowH' }, 'תזרים חודשי'),
        h('div', { class: 'grid' },
          row('שכר נטו', money(v.netPay, { sign: true })),
          v.support ? row('תמיכה מהמשפחה', money(v.support, { sign: true })) : null,
          row('מגורים', money(-hh.housing.cost, { sign: true })),
          row('מחיה (אוכל, נסיעות, טלפון)', money(-v.living, { sign: true })),
          hh.obligation ? row(hh.obligation.label, money(-hh.obligation.amount, { sign: true })) : null,
          v.payments ? row('החזרי הלוואות', money(-v.payments, { sign: true })) : null,
          v.arrangement ? row('הסדר חוב', money(-v.arrangement.payment, { sign: true })) : null,
          row('נשאר בחודש רגיל', money(income - v.outgo, { sign: true }), 'big-row')),
        biz ? h('p', { class: 'note' }, 'החנות (', rich(biz.name), ') מוסיפה או מורידה לפי התוצאה שלה בכל חודש', biz.last ? [' — בחודש האחרון ', money(biz.last.net, { sign: true }), '.'] : '.') : null,
        income < v.outgo ? h('p', { class: 'ls-warn' }, 'ההוצאות גבוהות מההכנסות. עם מה שיש בחשבון זה מחזיק בערך ', num(v.outgo - income > 0 ? Math.max(0, Math.floor(hh.cash / (v.outgo - income))) : 0), ' חודשים.') : null),
      h('section', { class: 'ls-panel', 'aria-labelledby': 'stDueH' },
        h('h2', { id: 'stDueH' }, 'מה מגיע בקרוב'),
        pv.due.length ? h('ul', { class: 'ls-due', id: 'lsDue' }, pv.due.map((d) => h('li', null, h('span', { class: 'ls-due-when' }, 'בעוד ', rich(days(d.day - pv.from)), ' · ', rich(L.clock.dateText(d.day))), h('b', null, rich(d.text)), approx(d) ? h('span', { class: 'ls-due-amt' }, approx(d)) : null))) : h('p', { class: 'empty' }, 'שום דבר לא מתוכנן לחודשיים הקרובים.'),
        debts.length ? [h('h3', null, 'הלוואות'), h('ul', { class: 'ls-lines' }, debts.map((l) => h('li', null, rich(l.label || 'הלוואה'), ': נשארו ', money(l.balance), ' · ', money(l.payment), ' לחודש · עוד ', num(l.monthsLeft), ' חודשים')))] : null,
        h('p', { class: 'note' }, 'יום משכורת: ', num(1), ' בכל חודש. יום חיובים: ', num(10), ' בכל חודש. תור בלוח: ', rich(days(bv.turnDays)), '.')),
      h('section', { class: 'ls-panel', 'aria-labelledby': 'stGoalH' },
        h('h2', { id: 'stGoalH' }, 'המטרה והחלום'),
        near ? h('p', { class: 'ls-near', id: 'lsNear' }, h('small', null, 'המטרה הקרובה'), h('b', null, rich(near.text))) : h('p', { class: 'ls-ok' }, '✔ כל מטרות הפרק הושגו.'),
        h('p', null, 'פרק ', num(1), ': הושגו ', num(ch.done.length), ' מתוך ', num(ch.total), '. הפרק הבא נפתח ב־', num(ch.need), '.'),
        h('ul', { class: 'ls-goals' }, goals.map((g) => h('li', { class: st.goals.done[g.id] != null ? 'done' : '' }, h('span', { 'aria-hidden': 'true' }, st.goals.done[g.id] != null ? '✔ ' : '○ '), rich(g.text), h('span', { class: 'sr' }, st.goals.done[g.id] != null ? ' — הושג' : ' — עוד לא')))),
        h('p', { class: 'ls-dream' }, h('small', null, 'החלום'), h('b', null, dream.name), ' — ', dream.line)),
      h('section', { class: 'ls-panel', 'aria-labelledby': 'stEnH' },
        h('h2', { id: 'stEnH' }, 'אנרגיה'),
        h('p', { class: 'ls-energy', id: 'lsEnergy' }, h('span', { class: 'ls-meter', role: 'img', 'aria-label': 'אנרגיה ' + e + ' מתוך 10' }, Array.from({ length: 10 }, (_, i) => h('i', { class: i < e ? 'on' : '' }))), ' ', h('b', null, num(e), ' מתוך ', num(10)), v.lowEnergy ? h('span', { class: 'b warn' }, 'נמוכה') : null),
        h('p', null, 'בחודש הבא, לפי התוכנית הנוכחית: ', num(plan.energy.before), ' ← ', num(plan.energy.after), plan.energy.lines.length ? [' (', plan.energy.lines.map(([k, d]) => L.time.NAMES[k] + ' ' + (d > 0 ? '+' : '−') + Math.abs(d)).map((t, i) => [i ? ', ' : '', rich(t)]), ')'] : null, '.'),
        L.time.timeSummary(st).length ? [h('h3', null, 'החודש שעבר'), lines(L.time.timeSummary(st))] : null,
        h('details', null, h('summary', null, 'איך האנרגיה עובדת'), lines(L.time.RULES_TEXT))),
      people.length ? h('section', { class: 'ls-panel', 'aria-labelledby': 'stPplH' },
        h('h2', { id: 'stPplH' }, 'האנשים שלך'),
        h('ul', { class: 'ls-people' }, people.map((p) => h('li', null, h('b', null, p.name), ' · ', p.role, p.title ? [' · ', rich(p.title)] : null, h('br'), h('span', { class: 'note' }, rich(p.helps)))))) : null,
      h('section', { class: 'ls-panel', 'aria-labelledby': 'stAdvH' },
        h('h2', { id: 'stAdvH' }, 'היועץ'),
        h('p', { id: 'lsQuota' }, 'נשארו ', h('b', null, num(L.advisor.left(st))), ' שאלות מתוך ', num(st.advisor.quota), '.'),
        h('p', { class: 'note' }, 'שאלה נספרת רק אחרי שאישרת אותה וקיבלת תשובה. לחיצה כפולה או תקלה לא צורכות שאלה. היועץ מסביר את המצב שלך; הוא לא יודע את העתיד ולא מבצע עסקה.'))),
    h('p', { class: 'note c' }, 'מספר הזרע של החיים האלה: ', num(st.seed), ' · המשחק נשמר במכשיר הזה אחרי כל פעולה.'),
  );
}

const KIND = { opening: 'פתיחה', salary: 'שכר', support: 'משפחה', bills: 'חשבונות', loan: 'הלוואה', board: 'הלוח', business: 'החנות', story: 'אירוע', scene: 'סצנה', shop: 'חנות', interest: 'ריבית' };
export function renderLedger(ctx) {
  const st = ctx.st, months = [];
  for (let m = st.month; m >= 0 && months.length < 6; m--) months.push(m);
  return h('div', { class: 'ls-ledger' },
    h('h1', { id: 'lsH', tabindex: '-1' }, 'למה היתרה השתנתה'),
    h('p', { class: 'ls-lead' }, 'בחשבון עכשיו: ', h('b', null, money(st.household.cash)), '. כל שינוי ביתרה רשום כאן, מהחדש לישן.'),
    months.map((m) => {
      const es = L.ledger.entriesOf(st, m).slice().reverse(), sum = L.ledger.monthSummary(st, m), d = L.clock.dateOf(m * L.CAL.monthDays);
      const rows = es.map((e) => { const c = e.lines.filter((l) => l[0] === 'A:cash').reduce((s, l) => s + l[1], 0); return { e, c }; });
      return h('section', { class: 'ls-panel', 'aria-labelledby': 'lg' + m },
        h('h2', { id: 'lg' + m }, 'חודש ', num(d.month), ', שנה ', num(d.year), m === st.month ? ' (החודש הנוכחי)' : ''),
        h('p', { class: 'ls-lgsum' }, 'נכנס ', money(sum.income), ' · יצא ', money(sum.expense), ' · שינוי בחשבון ', money(sum.cash, { sign: true })),
        rows.length ? h('table', { class: 'ls-table' }, h('thead', null, h('tr', null, h('th', { scope: 'col' }, 'מה'), h('th', { scope: 'col' }, 'סוג'), h('th', { scope: 'col', class: 'ls-amt' }, 'בחשבון'))),
          h('tbody', null, rows.map(({ e, c }) => h('tr', null, h('td', null, rich(e.memo)), h('td', null, KIND[e.kind] || e.kind), h('td', { class: 'ls-amt' }, c ? money(c, { sign: true }) : h('span', { class: 'note' }, 'בלי תנועה במזומן'))))))
          : h('p', { class: 'empty' }, st.ledger.archive && st.ledger.archive[m] ? 'הפירוט של החודש הזה כבר סוכם.' : 'אין תנועות בחודש הזה.'));
    }),
  );
}
