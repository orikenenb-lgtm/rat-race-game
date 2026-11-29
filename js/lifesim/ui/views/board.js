// מסלול חיים — UI: the board screen (brief v2 §1, §11, §14). Draws game.boardView(state); what is enabled comes from
// boardView().allowed (flow.js). The dice and the pawn are pictures of a turn the engine already drew.
import { h, rich, money, num, days, lines } from '../dom.js';
import { L } from '../store.js';
import { SQUARE_ICON } from '../text.js';
import { renderStoryCard } from './story.js';

const SIDE = 7;
/** Square index → [row, column] on a 7×7 ring; column 1 is the start side (right, in RTL). */
function cell(i) {
  if (i < SIDE) return [1, i + 1];
  if (i < SIDE + 5) return [i - SIDE + 2, SIDE];
  if (i < SIDE * 2 + 5) return [SIDE, SIDE - (i - SIDE - 5)];
  return [SIDE - 1 - (i - SIDE * 2 - 5), 1];
}
const PIPS = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
const die = (n, rolling) => h('span', { class: 'ls-die' + (rolling ? ' rolling' : ''), 'aria-hidden': 'true' }, Array.from({ length: 9 }, (_, i) => h('i', { class: n && PIPS[n].includes(i) ? 'on' : '' })));
const dueText = (due) => (due.length ? due.map((d) => { const dt = L.clock.dateOf(d.day); return d.text + ' (' + dt.dom + '.' + dt.month + ')'; }).join(' · ') : null);

function ring(ctx, bv) {
  const at = ctx.ui.pawnAt == null ? bv.pos : ctx.ui.pawnAt;
  return h('ol', { class: 'ls-ring', 'aria-label': 'הלוח: ' + bv.squares.length + ' משבצות. הכלי שלך על משבצת ' + (at + 1) + ', ' + bv.squares[at].name }, bv.squares.map((sq) => {
    const [r, c] = cell(sq.pos), here = sq.pos === at;
    return h('li', { class: 'ls-sq t-' + sq.type + (here ? ' here' : '') + (sq.level !== 'A' ? ' scene' : ''), style: `grid-row:${r};grid-column:${c}`, 'aria-current': here ? 'location' : null, title: sq.name, 'data-pos': sq.pos },
      h('span', { class: 'ls-sq-ic', 'aria-hidden': 'true' }, SQUARE_ICON[sq.type] || '•'),
      h('span', { class: 'ls-sq-nm' }, sq.name),
      h('span', { class: 'sr' }, ' משבצת ', sq.pos + 1, here ? ' — כאן הכלי שלך' : ''),
      here ? h('span', { class: 'ls-pawn', 'aria-hidden': 'true' }) : null);
  }));
}

function centre(ctx, bv) {
  const st = ctx.st, f = bv.flow, cur = st.flow.cur, lt = ctx.ui.last;
  const dice = cur && cur.dice ? cur.dice : lt && lt.dice ? lt.dice : null, rolling = f === 'rolling';
  const ready = f === 'board-ready' && bv.status === 'active', due = dueText(bv.nextTurn.due);
  const why = bv.status !== 'active' ? 'החיים האלה הסתיימו.' : !ready ? 'התור הנוכחי עוד לא נגמר.' : null;
  return h('div', { class: 'ls-centre' },
    h('div', { class: 'ls-dice', role: 'img', 'aria-label': dice ? `הקוביות: ${dice[0]} ועוד ${dice[1]}, יחד ${dice[0] + dice[1]}` : 'עוד לא זרקת קוביות' }, die(dice && !rolling ? dice[0] : rolling ? 5 : 0, rolling), die(dice && !rolling ? dice[1] : rolling ? 3 : 0, rolling),
      dice && !rolling ? h('span', { class: 'ls-dice-sum num', 'aria-hidden': 'true' }, '= ' + (dice[0] + dice[1])) : null),
    h('button', { class: 'primary ls-roll', id: 'lsRoll', k: 'roll', disabledWhy: why, act: why ? null : () => ctx.roll() }, '🎲 לזרוק קוביות'),
    h('p', { class: 'ls-turncost', id: 'lsTurnCost' }, 'תור לוקח ', rich(days(bv.turnDays)), ', לא משנה מה יצא בקוביות. ', due ? ['בדרך: ', rich(due), '.'] : 'בדרך אין חיוב או תשלום.'),
  );
}

function lastPanel(ctx, bv) {
  const lt = ctx.ui.last;
  if (!lt) {
    const saved = bv.lastTime || [];
    return h('section', { class: 'ls-panel', 'aria-labelledby': 'lsLastH', id: 'lsLast' }, h('h2', { id: 'lsLastH' }, 'מה קרה'),
      bv.turn === 0 && !saved.length ? h('p', null, 'עוד לא קרה כלום. זרוק קוביות: הכלי יזוז, יעברו ', rich(days(bv.turnDays)), ', ותראה כאן מה קרה ולמה היתרה השתנתה.')
        : [h('p', { class: 'note' }, 'המשכת משמירה. מה שעבר לאחרונה:'), saved.length ? lines(saved) : h('p', { class: 'empty' }, 'אין מה להציג.')]);
  }
  return h('section', { class: 'ls-panel ls-last', 'aria-labelledby': 'lsLastH', id: 'lsLast' },
    h('h2', { id: 'lsLastH' }, rich(lt.title)),
    lt.text ? h('p', { class: 'ls-last-text' }, rich(lt.text)) : null,
    lt.amount ? h('p', { class: 'ls-last-amt' }, 'בחשבון: ', money(lt.amount, { sign: true })) : null,
    lt.lines && lt.lines.length ? lines(lt.lines) : null,
    lt.events && lt.events.length ? lines(lt.events, 'ls-lines ls-events') : null,
    lt.time && lt.time.length ? h('details', { class: 'ls-time', open: lt.time.length > 1 ? true : null }, h('summary', null, 'הזמן שעבר'), lines(lt.time)) : null,
  );
}

function sidePanels(ctx, bv) {
  const st = ctx.st, out = [], ready = bv.flow === 'board-ready' && bv.status === 'active';
  const pend = [];
  if (st.plan.apply) pend.push('מועמדות לעבודה: ' + ((L.jobById(st.plan.apply) || {}).name || st.plan.apply));
  if (st.plan.quit) pend.push('הודעת עזיבה');
  if (st.plan.lifestyle && st.plan.lifestyle !== st.household.lifestyle) pend.push('שינוי רמת חיים');
  if (st.plan.plan) pend.push('תוכנית זמן חדשה');
  if (st.plan.hours) pend.push('שינוי היקף משרה');
  if (bv.nextCycle) out.push(h('section', { class: 'ls-panel ls-next', 'aria-labelledby': 'lsNextH' },
    h('h2', { id: 'lsNextH' }, 'הבא בלוח השנה'),
    h('p', null, bv.nextCycle.kind === 'payday' ? 'יום משכורת' : 'יום חיובים', ' בעוד ', rich(days(bv.nextCycle.inDays)), ' (', rich(bv.nextCycle.text), ').'),
    pend.length ? h('p', { class: 'note', id: 'lsPending' }, 'מחכה ליום המשכורת: ', pend.join(' · '), '.') : null,
    ctx.ui.autoNote ? h('p', { class: 'ls-ok' }, rich(ctx.ui.autoNote)) : null));
  const sc = renderStoryCard(ctx); if (sc) out.push(sc);
  const near = L.CHAPTER1_GOALS.find((g) => st.goals.done[g.id] == null), dream = L.openings.DREAMS.find((d) => d.id === st.person.dream);
  out.push(h('section', { class: 'ls-panel ls-goal', 'aria-labelledby': 'lsGoalH' }, h('h2', { id: 'lsGoalH' }, 'לאן הולכים'),
    h('p', { class: 'ls-near' }, h('small', null, 'המטרה הקרובה'), h('b', null, near ? rich(near.text) : 'כל מטרות הפרק הושגו')),
    dream ? h('p', { class: 'ls-dream' }, h('small', null, 'החלום'), h('b', null, dream.name)) : null));
  if (bv.openScene) {
    const o = bv.openScene;
    out.push(h('section', { class: 'ls-panel ls-offer', 'aria-labelledby': 'lsOfferH' },
      h('h2', { id: 'lsOfferH' }, 'הצעה פתוחה'),
      h('p', null, rich(o.title), ' — ', money(o.price), '. נשארו ', rich(days(Math.max(0, o.daysLeft))), '.'),
      h('button', { k: 'revisit', id: 'lsRevisit', disabledWhy: ready ? null : 'אפשר לחזור להצעה כשהלוח מוכן.', act: ready ? () => ctx.askRevisit() : null }, 'לחזור להצעה (', rich(days(o.visitDays)), ', בלי לזרוק קוביות)')));
  }
  if (bv.business) {
    const b = bv.business;
    out.push(h('section', { class: 'ls-panel ls-biz', 'aria-labelledby': 'lsBizH' },
      h('h2', { id: 'lsBizH' }, 'החנות שלך: ', rich(b.name)),
      b.last ? h('p', null, 'חודש ', num(b.months), ': ', b.last.net >= 0 ? 'רווח ' : 'הפסד ', money(Math.abs(b.last.net)), '.') : h('p', null, 'עוד אין תוצאות. הן מגיעות חודש אחרי הקנייה.'),
      h('p', { class: 'note' }, 'חנות דורשת זמן: בלוק אחד בחודש לפחות (לשונית "תוכנית החודש"), אחרת המחזור יורד.'),
      h('button', { k: 'close-biz', id: 'lsCloseBiz', disabledWhy: ready ? null : 'אפשר לסגור את החנות כשהלוח מוכן.', act: ready ? () => ctx.propose('close-business', { id: b.id }) : null }, 'לסגור את החנות…')));
  }
  return out;
}

export function renderBoard(ctx) {
  const bv = L.game.boardView(ctx.st);
  return h('div', { class: 'ls-board' },
    h('div', { class: 'ls-board-main' }, h('div', { class: 'ls-ringwrap' }, ring(ctx, bv), centre(ctx, bv)),
      h('ul', { class: 'ls-legend-sq', 'aria-label': 'מקרא המשבצות' }, [...new Map(bv.squares.map((q) => [q.type, q])).values()].map((q) => h('li', null, h('span', { 'aria-hidden': 'true' }, SQUARE_ICON[q.type] + ' '), q.name)))),
    h('div', { class: 'ls-board-side' }, lastPanel(ctx, bv), sidePanels(ctx, bv)));
}
