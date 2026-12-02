// מסלול חיים — UI: the advisor and the help (GDD §9; CONTRACT-scene §8.1, §8.2).
//   • a question from the board: propose {kind:'consult', args:{topic}} → the confirmation sheet → apply. Exactly one
//     question is used, once; an answer that is already stored opens again for free (proposal.question === 0).
//   • milestones that grant more questions: boardView().advisor.milestones.
//   • help about the screen and the rules: game.helpTopics() / game.help(topic). No state goes in, so it can cost nothing.
import { h, rich, num, lines } from '../dom.js';
import { L } from '../store.js';

const answerBody = (a) => h('dl', { class: 'ls-ans' },
  h('dt', null, 'המצב'), h('dd', null, rich(a.snapshot)), h('dt', null, a.upsideLabel || 'היתרון'), h('dd', null, rich(a.upside)), h('dt', null, 'הסיכון'), h('dd', null, rich(a.risk)),
  h('dt', null, 'מה חסר כדי לדעת'), h('dd', null, rich(a.missing)), h('dt', null, 'חלופות'), h('dd', null, lines(a.options)),
  h('dt', null, 'הנחות'), h('dd', { class: 'note' }, a.assumptions.join(' ')));

export function renderAdvisor(ctx) {
  const st = ctx.st, bv = L.game.boardView(st), adv = bv.advisor, ready = bv.flow === 'board-ready' && bv.status === 'active';
  const lock = ready ? null : 'אפשר לשאול כשהלוח מוכן — לא באמצע תור או סצנה. בתוך סצנה יש ליועץ שאלה משלה.';
  const last = ctx.ui.advLast, topicName = Object.fromEntries(adv.topics.map((t) => [t.id, t.label]));
  const answers = adv.answers.slice().reverse(), open = ctx.ui.helpOpen;
  return h('div', { class: 'ls-advisor' },
    h('h1', { id: 'lsH', tabindex: '-1' }, 'היועץ והעזרה'),
    h('div', { class: 'ls-cols' },
      h('section', { class: 'ls-panel', 'aria-labelledby': 'advAskH' },
        h('h2', { id: 'advAskH' }, 'לשאול את היועץ'),
        h('p', { id: 'lsQuota', class: 'ls-quota' }, adv.left === 1 ? ['נשארה ', h('b', null, 'שאלה אחת')] : ['נשארו ', h('b', null, num(adv.left)), ' שאלות'], ' מתוך ', num(adv.quota), '.'),
        h('p', { class: 'note' }, 'שאלה נספרת רק אחרי אישור, ורק כשהתשובה הגיעה. היועץ מסביר את המצב לפי מה שידוע היום; העתיד לא ידוע לו, והוא לא מחליט במקומך.'),
        lock ? h('p', { class: 'ls-warn', id: 'lsAdvLock' }, lock) : null,
        h('ul', { class: 'ls-acts', id: 'lsTopics' }, adv.topics.map((t) => h('li', { class: 'ls-act' },
          h('button', { class: 'ls-actbtn', k: 'adv-' + t.id, 'data-topic': t.id, disabledWhy: lock, act: lock ? null : () => ctx.propose('consult', { topic: t.id }) },
            h('span', { class: 'ls-act-label' }, rich(t.label)), h('span', { class: 'ls-act-meta' }, rich(t.question), ' · עם חלון אישור'))))),
        last ? h('div', { class: 'ls-advice', id: 'lsBoardAnswer' }, h('h3', { id: 'advAnsH', tabindex: '-1' }, 'התשובה: ', rich(topicName[last.topic] || '')),
          h('p', { class: last.consumed ? 'note' : 'ls-ok' }, last.consumed ? ['השתמשת בשאלה אחת. ', adv.left === 1 ? 'נשארה עוד אחת' : ['נשארו ', num(adv.left)], '.'] : 'התשובה הזאת כבר הייתה שמורה — היא לא נספרה כשאלה.'), answerBody(last.answer)) : null),
      h('section', { class: 'ls-panel', 'aria-labelledby': 'advMsH' },
        h('h2', { id: 'advMsH' }, 'איך מקבלים עוד שאלות'),
        h('p', { class: 'note' }, 'כל אבן דרך נותנת שאלה נוספת, פעם אחת.'),
        h('ul', { class: 'ls-goals', id: 'lsMilestones' }, adv.milestones.map((m) => { const got = m.id === 'year' ? m.granted > 0 : !!m.granted;
          return h('li', { class: got ? 'done' : '', 'data-ms': m.id, 'data-granted': String(m.id === 'year' ? m.granted : m.granted ? 1 : 0) }, h('span', { 'aria-hidden': 'true' }, got ? '✔ ' : '○ '), rich(m.text),
            m.id === 'year' ? [' — התקבלו עד עכשיו: ', num(m.granted)] : h('span', { class: 'sr' }, got ? ' — התקבלה' : ' — עוד לא'), ' (+', num(m.n), ')'); })),
        answers.length ? [h('h3', null, 'תשובות שכבר קיבלת'), h('p', { class: 'note' }, 'פתיחה חוזרת של תשובה שמורה לא נספרת כשאלה.'),
          h('div', { id: 'lsAnswers' }, answers.map((a) => h('details', { 'data-answer': a.topic }, h('summary', null, rich(topicName[a.topic] || 'בתוך סצנה'), ' · חודש ', num(a.month + 1)), answerBody(a.answer))))] : null),
      h('section', { class: 'ls-panel', 'aria-labelledby': 'advHelpH', id: 'lsHelp' },
        h('h2', { id: 'advHelpH', tabindex: '-1' }, 'עזרה — תמיד חינם'),
        h('p', { class: 'note' }, 'הסבר על המסך ועל הכללים. לא נספר כשאלה, ולא משנה כלום במשחק.'),
        h('div', { class: 'ls-radio', role: 'group', 'aria-label': 'נושאי עזרה' }, adv.help.map((t) => h('button', { class: 'chip', k: 'help-' + t.id, 'data-help': t.id, 'aria-pressed': String(open === t.id), act: () => { ctx.ui.helpOpen = open === t.id ? null : t.id; ctx.redraw(); } }, t.title))),
        (() => { const hp = open ? L.game.help(open) : null; return hp ? h('div', { class: 'ls-advice', id: 'lsHelpBody', role: 'region', 'aria-label': hp.title }, h('h3', null, hp.title), lines(hp.lines)) : null; })())),
  );
}
