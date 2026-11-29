// מסלול חיים — UI: a life scene as a full decision sheet (CONTRACT-scene §3: `actions` is the complete list of what can
// be done and is the accessible equivalent of the 3D scene). This file draws game.sceneView(state) and sends its actions.
// It computes no money, no odds and no availability: label, cost, state and reason all come from the engine.
import { h, rich, money, num, days, lines } from '../dom.js';
import { SOURCE, SOURCE_ICON } from '../text.js';

const costOf = (c) => { const out = []; if (c && c.money) out.push(money(c.money)); if (c && c.days) out.push(rich(days(c.days))); return out.length ? out.map((x, i) => [i ? ' · ' : '', x]) : null; };

function actionButton(ctx, a, extraClass = '') {
  const blocked = a.state === 'blocked', done = a.state === 'done', cost = costOf(a.cost);
  const go = () => (a.type === 'talk' ? ctx.send({ type: 'talk' }) : a.type === 'leave' ? ctx.leave() : ctx.propose(a.type, a.args));
  return h('li', { class: 'ls-act' + (blocked ? ' blocked' : '') + (done ? ' done' : '') },
    h('button', { class: (a.exit && a.type === 'leave' ? '' : a.type === 'buy' ? 'primary ' : '') + 'ls-actbtn ' + extraClass, k: 'act-' + a.id, 'data-action': a.id, disabledWhy: blocked ? a.reason : null, act: blocked ? null : go },
      h('span', { class: 'ls-act-label' }, done ? '✓ ' : '', rich(a.label)),
      h('span', { class: 'ls-act-meta' }, blocked ? 'חסום' : done ? 'כבר נעשה — אפשר לראות שוב' : cost ? ['עולה: ', cost] : 'בלי עלות, בלי זמן', a.odds && !blocked ? [' · סיכוי שיסכימו: ', rich(a.odds)] : null, a.confirm && !blocked && !done ? ' · תתבקש לאשר' : null)),
    blocked ? h('p', { class: 'ls-why', id: 'why-' + a.id }, '✖ ', rich(a.reason)) : null);
}

function facts(v) {
  const by = { checked: [], seen: [], owner: [] };
  for (const f of v.facts) (by[f.source] || by.owner).push(f);
  return ['checked', 'seen', 'owner'].filter((s) => by[s].length).map((s) => h('div', { class: 'ls-facts src-' + s },
    h('h3', null, h('span', { 'aria-hidden': 'true' }, SOURCE_ICON[s] + ' '), SOURCE[s]),
    h('dl', null, by[s].map((f) => [h('dt', null, rich(f.label)), h('dd', { 'data-fact': f.id }, rich(f.value))]))));
}

function dialogue(ctx, v) {
  const d = v.dialogue, who = v.cast[0];
  return h('section', { class: 'ls-panel ls-dialogue', 'aria-labelledby': 'lsDlgH', id: 'lsDialogue' },
    h('h2', { id: 'lsDlgH', tabindex: '-1' }, 'שיחה עם ', who.name),
    h('p', { class: 'note' }, 'שאלות לא עולות כסף ולא לוקחות זמן. מה שנאמר נרשם ב"מה ידוע".'),
    d.lines.length ? h('ul', { class: 'ls-said', 'aria-label': 'מה נאמר עד עכשיו' }, d.lines.map((l) => h('li', null, h('b', null, l.who, ': '), rich(l.text)))) : null,
    ctx.ui.lastLine ? h('p', { class: 'ls-answer', id: 'lsAnswer' }, h('span', { class: 'ls-q' }, rich(ctx.ui.lastLine.q)), h('b', null, ctx.ui.lastLine.who, ': '), rich(ctx.ui.lastLine.text)) : null,
    h('ul', { class: 'ls-acts' }, d.options.map((o) => h('li', { class: 'ls-act' + (o.state === 'done' ? ' done' : '') },
      h('button', { class: 'ls-actbtn', k: 'ask-' + o.id, 'data-ask': o.id, act: () => ctx.ask(o.id) }, h('span', { class: 'ls-act-label' }, o.state === 'done' ? '✓ ' : '', rich(o.label)), o.state === 'done' ? h('span', { class: 'ls-act-meta' }, 'כבר נשאל — התשובה לא תשתנה') : null)))),
    h('div', { class: 'acts' }, h('button', { class: 'primary', k: 'dlg-close', id: 'lsDlgClose', act: () => ctx.send({ type: 'closeDialogue' }, 'act-talk') }, 'לסיים את השיחה')));
}

const GROUPS = [
  ['talk', 'לדבר', (a) => a.type === 'talk'],
  ['inspect', 'לבדוק', (a) => a.type === 'inspect'],
  ['consult', 'להתייעץ', (a) => a.type === 'consult'],
  ['offer', 'להתמקח', (a) => a.type === 'offer'],
  ['decide', 'להחליט', (a) => a.type === 'buy' || a.type === 'decline'],
];

export function renderScene(ctx) {
  const v = ctx.view, st = ctx.st, flow = st.flow.state;
  if (flow === 'scene-loading') return h('div', { class: 'ls-scene' }, h('div', { class: 'ls-panel ls-load', role: 'status' }, h('h1', { id: 'lsH', tabindex: '-1' }, rich(v.title)), h('p', null, 'נכנסים למקום…'),
    ctx.ui.sceneStuck ? h('div', { class: 'acts' }, h('button', { class: 'primary', k: 'lite', act: () => ctx.send({ type: 'useLite' }) }, 'לפתוח בתצוגה פשוטה'), h('button', { k: 'act-leave', act: () => ctx.leave() }, 'לחזור ללוח (בלי עלות)')) : null));
  const who = v.cast[0], rest = v.actions.filter((a) => !GROUPS.some((g) => g[2](a)) && a.type !== 'leave'), leave = v.actions.find((a) => a.type === 'leave');
  const last = ctx.ui.sceneLast;
  return h('div', { class: 'ls-scene', 'data-scene': v.scene, 'data-instance': v.instance },
    h('header', { class: 'ls-panel ls-scene-head' },
      h('p', { class: 'ls-kicker' }, 'סצנת החלטה · ביקור ', num(v.visits)),
      h('h1', { id: 'lsH', tabindex: '-1' }, rich(v.title)),
      h('p', { class: 'ls-who' }, h('span', { class: 'ls-avatar', 'aria-hidden': 'true' }, '🧑‍💼'), h('span', null, h('b', null, who.name), ' — ', rich(who.role), h('br'), 'מצב רוח: ', h('b', null, who.mood))),
      h('p', null, rich(v.intro)),
      h('p', { class: 'ls-keyline' }, 'המחיר עכשיו: ', h('b', null, money(v.numbers.price)), ' · בחשבון שלך: ', h('b', null, money(v.numbers.cash)), ' · תוקף ההצעה: עוד ', rich(days(Math.max(0, v.numbers.daysLeft)))),
      h('p', { class: 'ls-jump' }, h('a', { class: 'ls-btn', href: '#lsDoH' }, 'למה שאפשר לעשות ↓')),
      leave ? h('button', { class: 'ls-back', k: 'act-leave-top', 'data-action': 'leave-top', act: () => ctx.leave() }, '› ', rich(leave.label)) : null),
    v.changes.length ? h('section', { class: 'ls-panel ls-changes', 'aria-labelledby': 'lsChgH' }, h('h2', { id: 'lsChgH' }, 'מה השתנה מאז הביקור הקודם'), lines(v.changes)) : null,
    last ? h('section', { class: 'ls-panel ls-result', 'aria-labelledby': 'lsResH', id: 'lsResult' }, h('h2', { id: 'lsResH', tabindex: '-1' }, rich(last.title)), lines(last.lines), last.time && last.time.length ? h('details', { class: 'ls-time', open: true }, h('summary', null, 'הזמן שעבר'), lines(last.time)) : null) : null,
    flow === 'dialogue' && v.dialogue ? dialogue(ctx, v) : null,
    h('div', { class: 'ls-scene-cols' },
      h('section', { class: 'ls-panel ls-known', 'aria-labelledby': 'lsKnownH' },
        h('h2', { id: 'lsKnownH' }, 'מה ידוע'),
        facts(v),
        h('h3', null, 'מה עוד לא נבדק'),
        v.missing.length ? h('ul', { class: 'ls-missing', id: 'lsMissing' }, v.missing.map((m) => h('li', { 'data-missing': m.id }, h('b', null, rich(m.label)), ' — הבדיקה: ', rich(m.checkLabel)))) : h('p', { class: 'ls-ok' }, '✔ כל מה שאפשר לבדוק נבדק.'),
        v.offers.length ? [h('h3', null, 'ההצעות שלך עד עכשיו'), h('ol', { class: 'ls-offers', id: 'lsOffers' }, v.offers.map((o) => h('li', null, money(o.amount), ' — ', o.accepted ? 'התקבלה' : o.counter ? ['נדחתה. הצעה נגדית: ', money(o.counter)] : 'נדחתה')))] : null,
        v.advice ? h('div', { class: 'ls-advice', id: 'lsAdvice' }, h('h3', null, 'מה אמר היועץ'),
          h('dl', null, h('dt', null, 'המצב'), h('dd', null, rich(v.advice.snapshot)), h('dt', null, 'היתרון'), h('dd', null, rich(v.advice.upside)), h('dt', null, 'הסיכון'), h('dd', null, rich(v.advice.risk)), h('dt', null, 'מה חסר'), h('dd', null, rich(v.advice.missing)), h('dt', null, 'חלופות'), h('dd', null, lines(v.advice.options))),
          h('p', { class: 'note' }, v.advice.assumptions.join(' '))) : null),
      h('section', { class: 'ls-panel ls-do', 'aria-labelledby': 'lsDoH' },
        h('h2', { id: 'lsDoH', tabindex: '-1' }, 'מה אפשר לעשות'),
        flow === 'dialogue' ? h('p', { class: 'note' }, 'השיחה פתוחה למעלה. סיים אותה כדי לחזור לשאר הפעולות.') : null,
        GROUPS.map(([id, name, pred]) => { const list = v.actions.filter(pred); return list.length ? h('div', { class: 'ls-group g-' + id, inert: flow === 'dialogue' ? true : null }, h('h3', null, name), h('ul', { class: 'ls-acts' }, list.map((a) => actionButton(ctx, a)))) : null; }),
        rest.length ? h('ul', { class: 'ls-acts' }, rest.map((a) => actionButton(ctx, a))) : null,
        leave ? h('div', { class: 'ls-group g-exit' }, h('h3', null, 'לצאת'), h('ul', { class: 'ls-acts' }, actionButton(ctx, leave)), h('p', { class: 'note' }, rich(v.save.note))) : null)),
  );
}
