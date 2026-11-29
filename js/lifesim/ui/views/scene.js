// מסלול חיים — UI: a life scene as a decision sheet (CONTRACT-scene §3: `actions` is the complete list of what can be done
// and is the accessible equivalent of the 3D scene). This file draws game.sceneView(state) and sends its actions.
// It computes no money, no odds and no availability: label, cost, state, reason, odds and the insult rule all come from the engine.
// The sheet is cut into five sections — known / check / talk / bargain / decide. A wide screen shows them all; a narrow one
// shows one at a time (the section bar), and the decision bar at the bottom is always within reach.
import { h, rich, money, num, days, lines, pct } from '../dom.js';
import { SOURCE_ICON } from '../text.js';

const costOf = (c) => { const out = []; if (c && c.money) out.push(money(c.money)); if (c && c.days) out.push(rich(days(c.days))); return out.length ? out.map((x, i) => [i ? ' · ' : '', x]) : null; };
export const SECTIONS = [['known', 'ידוע'], ['check', 'לבדוק'], ['talk', 'לדבר'], ['offer', 'להתמקח'], ['decide', 'להחליט']];
/** The section an action lives in (the tests and the keyboard path use the same rule). */
export const sectionOf = (type) => (type === 'talk' ? 'talk' : type === 'inspect' || type === 'consult' ? 'check' : type === 'offer' ? 'offer' : 'decide');

function actionButton(ctx, a, extraClass = '') {
  const blocked = a.state === 'blocked', done = a.state === 'done', cost = costOf(a.cost);
  const go = () => (a.type === 'talk' ? ctx.send({ type: 'talk' }) : a.type === 'leave' ? ctx.leave() : ctx.propose(a.type, a.args));
  return h('li', { class: 'ls-act' + (blocked ? ' blocked' : '') + (done ? ' done' : '') + (a.insult ? ' insult' : '') },
    h('button', { class: (a.type === 'buy' ? 'primary ' : '') + 'ls-actbtn ' + extraClass, k: 'act-' + a.id, 'data-action': a.id, 'data-insult': a.insult ? '1' : null, disabledWhy: blocked ? a.reason : null, act: blocked ? null : go },
      h('span', { class: 'ls-act-label' }, done ? '✓ ' : '', rich(a.label), a.insult && !blocked ? h('span', { class: 'b warn ls-insult-tag' }, 'הצעה מעליבה') : null),
      h('span', { class: 'ls-act-meta' }, blocked ? 'חסום' : done ? 'כבר נעשה — אפשר לראות שוב' : cost ? ['עולה: ', cost] : 'בלי עלות, בלי זמן', a.odds && !blocked ? [' · סיכוי שיסכימו: ', rich(a.odds)] : null, a.confirm && !blocked && !done ? ' · עם חלון אישור' : null)),
    a.insult && !blocked && a.risk ? h('p', { class: 'ls-risk', id: 'risk-' + a.id }, '⚠ ', rich(a.risk)) : null,
    blocked ? h('p', { class: 'ls-why', id: 'why-' + a.id }, '✖ ', rich(a.reason)) : null);
}

function facts(v, who) {
  const by = { checked: [], seen: [], owner: [] }, f = who.g === 'f';
  const SOURCE = { owner: 'מה ש' + who.name + (f ? ' אומרת' : ' אומר'), seen: 'מה שנראה בעיניים', checked: 'נבדק על ידי איש מקצוע' };
  for (const x of v.facts) (by[x.source] || by.owner).push(x);
  return ['checked', 'seen', 'owner'].filter((s) => by[s].length).map((s) => h('div', { class: 'ls-facts src-' + s },
    h('h3', null, h('span', { 'aria-hidden': 'true' }, SOURCE_ICON[s] + ' '), SOURCE[s]),
    h('dl', null, by[s].map((x) => [h('dt', null, rich(x.label)), h('dd', { 'data-fact': x.id }, rich(x.value))]))));
}

function dialogue(ctx, v) {
  const d = v.dialogue, who = v.cast[0];
  return h('div', { class: 'ls-dialogue', id: 'lsDialogue' },
    h('h3', { id: 'lsDlgH', tabindex: '-1' }, 'שיחה עם ', who.name),
    h('p', { class: 'note' }, 'שאלות לא עולות כסף ולא לוקחות זמן. מה שנאמר נרשם ב"ידוע" — כדבר שנאמר, לא כדבר שנבדק.'),
    d.lines.length ? h('ul', { class: 'ls-said', 'aria-label': 'מה נאמר עד עכשיו' }, d.lines.map((l) => h('li', null, h('b', null, l.who, ': '), rich(l.text)))) : null,
    ctx.ui.lastLine ? h('p', { class: 'ls-answer', id: 'lsAnswer' }, h('span', { class: 'ls-q' }, rich(ctx.ui.lastLine.q)), h('b', null, ctx.ui.lastLine.who, ': '), rich(ctx.ui.lastLine.text)) : null,
    h('ul', { class: 'ls-acts' }, d.options.map((o) => h('li', { class: 'ls-act' + (o.state === 'done' ? ' done' : '') },
      h('button', { class: 'ls-actbtn', k: 'ask-' + o.id, 'data-ask': o.id, act: () => ctx.ask(o.id) }, h('span', { class: 'ls-act-label' }, o.state === 'done' ? '✓ ' : '', rich(o.label)), o.state === 'done' ? h('span', { class: 'ls-act-meta' }, 'כבר נשאל — התשובה לא תשתנה') : null)))),
    h('div', { class: 'acts' }, h('button', { class: 'primary', k: 'dlg-close', id: 'lsDlgClose', act: () => ctx.send({ type: 'closeDialogue' }, 'act-talk') }, 'לסיים את השיחה')));
}

/** What an offer did, in the owner's grammatical form (the engine fixed which owner this is; the view only words it). */
function offerLine(o, who) {
  const f = who.g === 'f';
  if (o.accepted) return 'התקבלה ✔';
  if (o.ended) return ['נדחתה — ', h('b', { class: 'ls-warn' }, who.name + (f ? ' נעלבה והפסיקה' : ' נעלב והפסיק') + ' את המשא ומתן.')];
  const tail = o.hardened ? [' ', h('b', { class: 'ls-warn' }, 'ההצעה פגעה: המחיר הנמוך ביותר ' + (f ? 'שלה' : 'שלו') + ' עלה.')] : null;
  return o.counter ? ['נדחתה. הצעה נגדית: ', money(o.counter), tail] : ['נדחתה.', tail];
}

export function renderScene(ctx) {
  const v = ctx.view, st = ctx.st, flow = st.flow.state, ui = ctx.ui;
  if (flow === 'scene-loading') return h('div', { class: 'ls-scene' }, h('div', { class: 'ls-panel ls-load', role: 'status' }, h('h1', { id: 'lsH', tabindex: '-1' }, rich(v.title)), h('p', null, 'נכנסים למקום…'),
    ui.sceneStuck ? h('div', { class: 'acts' }, h('button', { class: 'primary', k: 'lite', act: () => ctx.send({ type: 'useLite' }) }, 'לפתוח בתצוגה פשוטה'), h('button', { k: 'bar-leave', act: () => ctx.leave() }, 'לחזור ללוח (בלי עלות)')) : null));
  const who = v.cast[0], n = v.numbers, f = who.g === 'f', talking = flow === 'dialogue';
  const of = (type) => v.actions.filter((a) => sectionOf(a.type) === type && a.type !== 'leave');
  const leave = v.actions.find((a) => a.type === 'leave'), last = ui.sceneLast;
  const sec = talking ? 'talk' : SECTIONS.some((s) => s[0] === ui.sceneTab) ? ui.sceneTab : 'known';
  const buys = v.actions.filter((a) => a.type === 'buy'), canBuy = buys.some((a) => a.state !== 'blocked');
  const badge = { check: v.missing.length ? v.missing.length + ' חסרים' : '✓', offer: n.ended ? 'נגמר' : v.offers.length ? String(v.offers.length) : null, decide: canBuy ? 'אפשר' : null };
  const tab = ([id, name]) => h('button', { class: 'ls-sectab', k: 'sec-' + id, 'data-sec': id, 'aria-pressed': String(sec === id), disabledWhy: talking && id !== 'talk' ? 'השיחה פתוחה. מסיימים אותה כדי לעבור.' : null, act: talking && id !== 'talk' ? null : () => ctx.sceneTab(id) },
    name, badge[id] ? h('small', null, rich(badge[id])) : null);
  const section = (id, title, ...kids) => h('section', { class: 'ls-panel ls-sec s-' + id + (sec === id ? ' on' : ''), 'aria-labelledby': 'lsSec-' + id, 'data-section': id, inert: talking && id !== 'talk' && id !== 'known' ? true : null },
    h('h2', { id: 'lsSec-' + id, tabindex: '-1' }, title), kids);
  const acts = (list) => (list.length ? h('ul', { class: 'ls-acts' }, list.map((a) => actionButton(ctx, a))) : null);
  const insultPrice = n.insultBelow, rule = n.insult;
  return h('div', { class: 'ls-scene', 'data-scene': v.scene, 'data-instance': v.instance, 'data-sec': sec },
    h('header', { class: 'ls-panel ls-scene-head' },
      h('p', { class: 'ls-kicker' }, 'סצנת החלטה · ביקור ', num(v.visits)),
      h('h1', { id: 'lsH', tabindex: '-1' }, rich(v.title)),
      h('p', { class: 'ls-who' }, h('span', { class: 'ls-avatar', 'aria-hidden': 'true' }, f ? '👩‍💼' : '👨‍💼'), h('span', null, h('b', null, who.name), ' — ', rich(who.role), h('br'), 'מצב רוח: ', h('b', { id: 'lsMood', class: n.ended ? 'ls-warn' : '' }, rich(who.mood)))),
      h('p', null, rich(v.intro)),
      h('p', { class: 'ls-keyline' }, 'המחיר עכשיו: ', h('b', null, money(n.price)), ' · בחשבון שלך: ', h('b', null, money(n.cash)), ' · תוקף ההצעה: עוד ', rich(days(Math.max(0, n.daysLeft))))),
    v.changes.length ? h('section', { class: 'ls-panel ls-changes', 'aria-labelledby': 'lsChgH' }, h('h2', { id: 'lsChgH' }, 'מה השתנה מאז הביקור הקודם'), lines(v.changes)) : null,
    last ? h('section', { class: 'ls-panel ls-result', 'aria-labelledby': 'lsResH', id: 'lsResult' }, h('h2', { id: 'lsResH', tabindex: '-1' }, rich(last.title)), lines(last.lines), last.time && last.time.length ? h('details', { class: 'ls-time', open: true }, h('summary', null, 'הזמן שעבר'), lines(last.time)) : null) : null,
    h('nav', { class: 'ls-secbar', 'aria-label': 'חלקי דף ההחלטה', id: 'lsSecBar' }, SECTIONS.map(tab)),
    h('div', { class: 'ls-scene-cols' },
      section('known', 'מה ידוע',
        h('div', { class: 'ls-known' }, facts(v, who)),
        v.advice ? h('div', { class: 'ls-advice', id: 'lsAdvice' }, h('h3', null, 'מה אמר היועץ'),
          h('dl', null, h('dt', null, 'המצב'), h('dd', null, rich(v.advice.snapshot)), h('dt', null, 'היתרון'), h('dd', null, rich(v.advice.upside)), h('dt', null, 'הסיכון'), h('dd', null, rich(v.advice.risk)), h('dt', null, 'מה חסר'), h('dd', null, rich(v.advice.missing)), h('dt', null, 'חלופות'), h('dd', null, lines(v.advice.options))),
          h('p', { class: 'note' }, v.advice.assumptions.join(' '))) : null),
      section('check', 'לבדוק ולהתייעץ',
        h('h3', null, 'מה עוד לא נבדק'),
        v.missing.length ? h('ul', { class: 'ls-missing', id: 'lsMissing' }, v.missing.map((m) => h('li', { 'data-missing': m.id }, h('b', null, rich(m.label)), ' — הבדיקה: ', rich(m.checkLabel)))) : h('p', { class: 'ls-ok' }, '✔ כל מה שאפשר לבדוק נבדק.'),
        h('h3', null, 'בדיקות'), acts(of('check').filter((a) => a.type === 'inspect')),
        h('h3', null, 'להתייעץ'), acts(of('check').filter((a) => a.type === 'consult'))),
      section('talk', 'לדבר',
        talking && v.dialogue ? dialogue(ctx, v) : [h('p', { class: 'note' }, 'תשובה של ', who.name, ' היא לא בדיקה. היא נרשמת כמו שנאמרה.'), acts(of('talk'))]),
      section('offer', 'להתמקח',
        n.ended ? h('p', { class: 'ls-ended', id: 'lsTalksEnded', role: 'status' }, h('b', null, 'המשא ומתן על המחיר נגמר.'), ' ', who.name, f ? ' נעלבה' : ' נעלב', ', והמחיר נשאר ', money(n.price), '. עדיין אפשר לקנות במחיר הזה, להמשיך לבדוק, או לוותר.') : null,
        v.offers.length ? [h('h3', null, 'ההצעות שלך עד עכשיו'), h('ol', { class: 'ls-offers', id: 'lsOffers' }, v.offers.map((o) => h('li', { class: o.ended ? 'ended' : o.hardened ? 'hardened' : '', 'data-ended': o.ended ? '1' : null, 'data-hardened': o.hardened ? '1' : null }, money(o.amount), ' — ', offerLine(o, who))))] : null,
        !n.ended && rule ? h('div', { class: 'ls-rule', id: 'lsInsultRule' }, h('h3', null, 'הכלל של הצעה מעליבה'),
          h('p', null, 'הצעה מתחת ל־', h('b', null, money(insultPrice)), ' נחשבת עלבון. מה שעלול לקרות אז: ', h('b', null, rich(pct(rule.endBp))), ' שהמשא ומתן נגמר במקום, ', h('b', null, rich(pct(rule.hardenBp))), ' שהמחיר הנמוך ביותר של הבעלים עולה (ב־', rich(pct(rule.shiftBp)), ' מהמחיר המבוקש). הצעה מעליבה אף פעם לא מביאה הצעה נגדית טובה יותר מהצעה מנומסת.')) : null,
        n.ended ? null : h('p', { class: 'note' }, 'הסיכוי שליד כל הצעה הוא הסיכוי האמיתי שהיא תתקבל, לפי מה שכבר ידוע. סירוב מביא הצעה נגדית.'),
        acts(of('offer'))),
      section('decide', 'להחליט',
        acts(of('decide')),
        leave ? [h('h3', null, 'לצאת בלי להחליט'), h('ul', { class: 'ls-acts' }, actionButton(ctx, leave)), h('p', { class: 'note' }, rich(v.save.note))] : null)),
    h('div', { class: 'ls-decbar', id: 'lsDecBar', role: 'group', 'aria-label': 'ההחלטה' },
      h('p', { class: 'ls-decbar-p' }, h('small', null, n.agreed ? 'המחיר שסוכם' : n.ended || n.final ? 'המחיר — סופי' : 'המחיר עכשיו'), h('b', null, money(n.price))),
      h('button', { class: canBuy ? 'primary' : '', k: 'bar-decide', id: 'lsBarDecide', disabledWhy: talking ? 'השיחה פתוחה. מסיימים אותה כדי להחליט.' : null, act: talking ? null : () => ctx.sceneTab('decide', true) }, canBuy ? 'להחליט ←' : 'להחליט'),
      leave ? h('button', { k: 'bar-leave', id: 'lsBarLeave', 'data-action': 'leave-top', act: () => ctx.leave() }, '› לצאת') : null),
  );
}
