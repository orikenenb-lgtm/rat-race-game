// מסלול חיים — UI: the board screen (brief v2 §1, §11, §14). Draws game.boardView(state); what is enabled comes from
// boardView().allowed (flow.js). The dice and the pawn are pictures of a turn the engine already drew.
import { h, rich, money, num, days, lines } from '../dom.js';
import { L } from '../store.js';
import { SQUARE_ICON, gg, jobNameOf } from '../text.js';
import { renderStoryCard } from './story.js';
import { trackName, pct, TRACK_TEXT, MONTHS_NAME } from '../../content/home.js';          // [ch7]
import { eur, PACK_LINE, SHIP_LINE, SHIP_NAME, HEDGE_LINE, LC_LINE } from '../../content/export.js';          // [ch8]
import { gbp, rateText as gbpRate, LIMIT_NAME, KEEP_NAME } from '../../content/fx.js';          // [ch13]
import { PREM as cyPrem, LAB as cyLab } from '../../content/cycle.js';      // [ch21]
import { pc as hdPc, MODE_NAME as HD_MODE, LIMIT_NAME as HD_LIMIT } from '../../content/holding.js';          // [ch19]
import { renderLegacy } from './legacy22.js';      // [ch22]
import { pc as rmPc, inrText as rmInr, inr as rmInrN, MODEL_NAME as RM_MODEL, OV_NAME as RM_OV } from '../../content/remote.js';          // [ch20]
import { pc as qlPc, yenText as qlYen, yen as qlYn, SRC_NAME as QL_SRC } from '../../content/quality.js';          // [ch18]
import { LIMIT_NAME as VO_LIMIT, CT_NAME as VO_CT, pc as voPc, rateText as voRate, brl as voBrl } from '../../content/volatile.js';          // [ch17]
import { FIN_NAME as SC_FIN, LEVEL_NAME as SC_LEVEL, KIND_CLAIM as SC_CLAIM, pc as scPc, rateText as scRate } from '../../content/scale.js';          // [ch15]
import { cad as cmCad, pc as cmPc, TYPE_NAME as CM_TYPE, IDX_NAME as CM_IDX } from '../../content/commercial.js';          // [ch16]
import { SIZE_NAME as FR_SIZE, TERR_NAME as FR_TERR, STD_NAME as FR_STD, pc as frPc, aed as frAed } from '../../content/franchise.js';          // [ch14]
import { SIZE_LINE, TERMS_LINE, SHIP_LINE as SP_SHIP_LINE, HEDGE_LINE as SP_HEDGE_LINE } from '../../content/supply.js';          // [ch10]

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
  const dice = cur && cur.dice ? cur.dice : lt && lt.dice ? lt.dice : null, rolling = f === 'rolling', anim = rolling || f === 'moving';
  const ready = f === 'board-ready' && bv.status === 'active', due = dueText(bv.nextTurn.due);
  const why = bv.status !== 'active' ? 'החיים האלה הסתיימו.' : !ready ? 'התור הנוכחי עוד לא נגמר.' : null;
  return h('div', { class: 'ls-centre' },
    h('div', { class: 'ls-dice', role: 'img', 'aria-label': dice ? `הקוביות: ${dice[0]} ועוד ${dice[1]}, יחד ${dice[0] + dice[1]}` : 'עוד לא נזרקו קוביות' }, die(dice && !rolling ? dice[0] : rolling ? 5 : 0, rolling), die(dice && !rolling ? dice[1] : rolling ? 3 : 0, rolling),
      dice && !rolling ? h('span', { class: 'ls-dice-sum num', 'aria-hidden': 'true' }, '= ' + (dice[0] + dice[1])) : null),
    // while the picture of the turn plays, the same button skips it: the turn itself is already decided and saved
    anim ? h('button', { class: 'ls-roll', id: 'lsRoll', k: 'roll', 'data-skip': '1', act: () => ctx.skip() }, 'לדלג לתוצאה ←')
      : h('button', { class: 'primary ls-roll', id: 'lsRoll', k: 'roll', disabledWhy: why, act: why ? null : () => ctx.roll() }, '🎲 לזרוק קוביות'),
    // rules ≥ 6: offered only while the allowed actions say so (flow.js quietStretch): nothing waits and the next event is at least two turns away
    bv.quiet && bv.quiet.ok && bv.allowed.includes('skipQuiet') ? h('button', { class: 'ls-skipq', id: 'lsSkipQuiet', k: 'skipq', type: 'button', act: () => ctx.skipQuiet(), 'aria-describedby': 'lsSkipQuietWhy' }, bv.quiet.label + ' ⏭') : null,
    bv.quiet && bv.quiet.ok && bv.allowed.includes('skipQuiet') ? h('p', { class: 'ls-skipq-why note', id: 'lsSkipQuietWhy' }, 'עד ', rich(days(bv.quiet.turns * bv.turnDays)), ' בלי יום משכורת, יום חיובים או מועד — התורות השקטים ישוחקו ויסוכמו כאן. עוצר לפני כל החלטה.') : null,
    h('p', { class: 'ls-turncost', id: 'lsTurnCost' }, 'תור לוקח ', rich(days(bv.turnDays)), ', לא משנה מה יצא בקוביות. ', due ? ['בדרך: ', rich(due), '.'] : 'בדרך אין חיוב או תשלום.'),
  );
}

/** One journal entry (a story answer, a character's turn, a milestone): what was chosen and what it changed. */
export const storyNote = (n) => h('div', { class: 'ls-note k-' + n.kind, 'data-note': n.kind },
  h('p', { class: 'ls-note-h' }, h('span', { class: 'ls-note-tag' }, n.kind === 'answer' ? 'הסיפור' : n.kind === 'turn' ? 'האנשים שלך' : n.kind === 'mile' ? 'אבן דרך' : 'הסיפור'), ' ', h('b', null, rich(n.title))),
  lines(n.lines, 'ls-lines ls-note-l'));

function lastPanel(ctx, bv) {
  const lt = ctx.ui.last;
  if (!lt) {
    const saved = bv.lastTime || [];
    return h('section', { class: 'ls-panel', 'aria-labelledby': 'lsLastH', id: 'lsLast' }, h('h2', { id: 'lsLastH' }, 'מה קרה'),
      bv.turn === 0 && !saved.length ? h('p', null, 'עוד לא קרה כלום. זורקים קוביות, הכלי זז, עוברים ', rich(days(bv.turnDays)), ' — וכאן ייכתב מה קרה ולמה היתרה השתנתה.')
        : [h('p', { class: 'note' }, 'ממשיכים משמירה. מה שעבר לאחרונה:'), saved.length ? lines(saved) : h('p', { class: 'empty' }, 'אין מה להציג.')]);
  }
  return h('section', { class: 'ls-panel ls-last', 'aria-labelledby': 'lsLastH', id: 'lsLast' },
    h('p', { class: 'ls-kicker' }, 'מה קרה', lt.restored ? ' · נשמר מלפני הטעינה' : ''),
    h('h2', { id: 'lsLastH' }, rich(lt.title)),
    lt.text ? h('p', { class: 'ls-last-text' }, rich(lt.text)) : null,
    lt.amount ? h('p', { class: 'ls-last-amt' }, 'בחשבון: ', money(lt.amount, { sign: true })) : null,
    lt.lines && lt.lines.length ? lines(lt.lines) : null,
    lt.events && lt.events.length ? lines(lt.events, 'ls-lines ls-events') : null,
    lt.story && lt.story.length ? h('div', { class: 'ls-notes', id: 'lsStoryNotes' }, lt.story.map(storyNote)) : null,
    lt.time && lt.time.length ? h('details', { class: 'ls-time', open: lt.time.length > 1 && !(lt.story && lt.story.length) ? true : null }, h('summary', null, 'הזמן שעבר'), lines(lt.time)) : null,
    ctx.journal().items.length ? h('p', { class: 'ls-more' }, h('button', { class: 'ls-link', k: 'to-summary', id: 'lsToJournal', act: () => ctx.go('status', 'stStoryH') }, 'כל מה שקרה עד עכשיו ←')) : null,
  );
}

/** The chapter in one glance: how many goals hold, the nearest one with its numbers, and the way to the full list. */
function goalPanel(ctx, bv) {
  const st = ctx.st, ch = bv.chapter, near = ch.rows.find((r) => !r.done), dream = L.openings.DREAMS.find((d) => d.id === st.person.dream);
  return h('section', { class: 'ls-panel ls-goal', 'aria-labelledby': 'lsGoalH', id: 'lsGoal' }, h('h2', { id: 'lsGoalH' }, 'לאן הולכים'),
    h('p', { class: 'ls-chline', id: 'lsChLine' }, h('span', { class: 'pips', role: 'img', 'aria-label': ch.done.length + ' מתוך ' + ch.total }, ch.rows.map((r) => h('i', { class: r.done ? 'on' : '' }))),
      // the chapter BEING PLAYED (game.js currentChapter) — its number, its name and its own goals, never chapter 1 by default
      ' פרק ', h('span', { id: 'lsChNum', 'data-chapter': ch.chapter }, num(ch.chapter)), ch.name ? [' (', rich(ch.name), ')'] : null, ': מתקיימים ', h('b', { id: 'lsChDone', 'data-done': ch.done.length, 'data-total': ch.total }, num(ch.done.length), ' מתוך ', num(ch.total)),
      ch.chapter === 1 ? (ch.open ? (ch.holding ? ' — הפרק הושלם ✔' : ' — הפרק הושלם (בעבר)') : [' — הפרק מושלם ב־', num(ch.need)])
        : ch.open ? (ch.atEnd ? ' — הפרק הושלם ✔ הפרק הבא עוד לא נבנה' : ' — הפרק הושלם ✔') : [' — הפרק הבא נפתח ב־', num(ch.need)]),
    near ? h('p', { class: 'ls-near', id: 'lsNear', 'data-goal': near.id }, h('small', null, 'היעד הקרוב'), h('b', null, rich(near.text)), h('span', { class: 'ls-near-p' }, rich(near.progress))) : h('p', { class: 'ls-ok', id: 'lsNear' }, '✔ כל יעדי פרק ', num(ch.chapter), ' מתקיימים.'),
    h('button', { class: 'ls-link', k: 'to-goals', id: 'lsToGoals', act: () => ctx.go('status', 'stGoalH') }, 'מה נספר ומה חסר ←'),
    dream ? h('p', { class: 'ls-dream' }, h('small', null, 'החלום'), h('b', null, dream.name)) : null);
}

function sidePanels(ctx, bv) {
  const st = ctx.st, out = [], ready = bv.flow === 'board-ready' && bv.status === 'active', g = gg(st);
  const pend = [];
  if (st.plan.apply) pend.push('מועמדות לעבודה: ' + (jobNameOf(st, L.jobById(st.plan.apply)) || st.plan.apply));
  if (st.plan.quit) pend.push('הודעת עזיבה');
  if (st.plan.lifestyle && st.plan.lifestyle !== st.household.lifestyle) pend.push('שינוי רמת חיים');
  if (st.plan.plan) pend.push('תוכנית זמן חדשה');
  if (st.plan.hours) pend.push('שינוי היקף משרה');
  if (st.plan.move) pend.push(st.plan.move === 'room' ? 'מעבר לחדר בדירת שותפים' : 'מעבר לדירה משלך');
  if (st.plan.event) pend.push('תשובה לכרטיס');
  const bills = [];
  if (st.plan.borrow) bills.push('בקשת הלוואה של ' + L.money.fmt(st.plan.borrow.amount));
  if (st.plan.repay) bills.push('פירעון מוקדם של ' + L.money.fmt(st.plan.repay.amount));
  const sc = renderStoryCard(ctx); if (sc) out.push(sc);
  if (st.rules < L.ECON.rules) out.push(h('section', { class: 'ls-panel ls-upgrade', 'aria-labelledby': 'lsUpH', id: 'lsUpgrade' },
    h('h2', { id: 'lsUpH' }, 'החיים האלה התחילו בכללים קודמים'),
    h('p', null, 'המשחק עודכן מאז. אפשר להמשיך כמו עד עכשיו, או לעבור לכללים החדשים — מה שנצבר נשאר.'),
    h('button', { k: 'upgrade', id: 'lsUpgradeBtn', disabledWhy: ready ? null : 'אפשר לעבור כשהלוח מוכן.', act: ready ? () => ctx.askUpgrade() : null }, 'להמשיך לפי הכללים החדשים…')));
  if (st.arrangement) {
    const a = L.view(st).arrangement;
    out.push(h('section', { class: 'ls-panel ls-arr', 'aria-labelledby': 'lsArrH', id: 'lsArr' },
      h('h2', { id: 'lsArrH' }, 'הסדר חוב פעיל'),
      h('p', null, 'נשארו ', money(a.balance), ' · ', money(a.payment), ' בחודש · עוד ', num(a.monthsLeft), ' חודשים. המשחק ממשיך.'),
      h('button', { class: 'ls-link', k: 'to-arr', id: 'lsToArr', act: () => ctx.go('status', 'stArrH') }, 'מה זה אומר, ואיך יוצאים מזה ←')));
  }
  if (bv.nextCycle) out.push(h('section', { class: 'ls-panel ls-next', 'aria-labelledby': 'lsNextH' },
    h('h2', { id: 'lsNextH' }, 'הבא בלוח השנה'),
    h('p', null, bv.nextCycle.kind === 'payday' ? 'יום משכורת' : 'יום חיובים', ' בעוד ', rich(days(bv.nextCycle.inDays)), ' (', rich(bv.nextCycle.text), ').'),
    pend.length ? h('p', { class: 'note', id: 'lsPending' }, 'מחכה ליום המשכורת: ', pend.join(' · '), '.') : null,
    bills.length ? h('p', { class: 'note', id: 'lsPendingBills' }, 'מחכה ליום החיובים: ', rich(bills.join(' · ')), '.') : null,
    ctx.ui.autoNote ? h('p', { class: 'ls-ok' }, rich(ctx.ui.autoNote)) : null));
  out.push(goalPanel(ctx, bv));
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
      h('p', { id: 'lsBizWorth' }, 'אם סוגרים היום היא שווה ', h('b', null, money(b.realisable)), ' (בספרים: ', money(b.book), ', המחיר ששולם).'),
      h('p', { class: 'note' }, 'חנות דורשת זמן: בלוק אחד בחודש לפחות (מסך "תוכנית"), אחרת המחזור יורד.'),
      h('button', { k: 'close-biz', id: 'lsCloseBiz', disabledWhy: ready ? null : 'אפשר לסגור את החנות כשהלוח מוכן.', act: ready ? () => ctx.propose('close-business', { id: b.id }) : null }, 'לסגור את החנות…')));
  }
  if (bv.home) {                                                         // [ch7] chapter 7: the home — a viewing on the table, the three tracks side by side, the written decision, then the mortgage and what can be done with it
    const hv = bv.home, HU = (ctx.ui.home = ctx.ui.home || { months: 240, down: 0 }), why = ready ? null : 'אפשר להחליט כשהלוח מוכן.';
    if (!hv.owner) {
      const o = hv.offer, sel = (k, v) => () => { HU[k] = v; ctx.redraw(); };
      out.push(h('section', { class: 'ls-panel ls-ch7home', 'aria-labelledby': 'lsHomeH', id: 'lsHome' },
        h('h2', { id: 'lsHomeH' }, 'הבית: ', o.name),
        h('p', null, 'מחיר ', h('b', null, money(o.price)), hv.inspected && o.defect > 0 ? ' · נמצא ליקוי בבדיקה, ו־80% מעלות התיקון יורדים מהמחיר' : hv.inspected ? ' · הבדיקה לא מצאה ליקוי' : ' · עוד לא נבדקה', ' · שכר הדירה היום ', money(hv.rentNow), ' · עלויות הבית (ועד בית, ארנונה, ביטוח) ', money(o.run), ' לחודש'),
        hv.decision ? h('p', { class: 'note' }, hv.decision.choice === 'rent' ? 'נרשמה החלטה: להמשיך לשכור. אפשר לחזור לזה בכל חודש.' : 'נרשמה החלטה: קנייה.') : h('p', { class: 'note' }, 'החלטה על בית נרשמת בלוח: לקנות, או להמשיך לשכור. שתיהן החלטות.'),
        h('div', { class: 'acts', role: 'group', 'aria-label': 'תקופת המשכנתה' }, [180, 240, 300].map((m) => h('button', { k: 'home-months-' + m, class: HU.months === m ? 'on' : '', 'aria-pressed': String(HU.months === m), act: sel('months', m) }, MONTHS_NAME[m]))),
        h('ul', { class: 'ls-ch7home-tracks' }, hv.compare.filter((c) => c.months === HU.months).map((c) => h('li', { 'data-track': c.track },
          h('b', null, trackName(c.track, c.spreadBp)), ' — ', c.rateBp ? ['ריבית ', pct(c.rateBp), ', החזר ', money(c.payment), ' בחודש, מראש ', money(c.cash)] : '', c.ok ? '' : [' · ', c.text || ''],
          h('br'), h('span', { class: 'note' }, TRACK_TEXT[c.track]),
          c.ok ? h('div', { class: 'acts' }, h('button', { k: 'home-buy-' + c.track, disabledWhy: why, act: ready ? () => ctx.propose('home-buy', { track: c.track, months: HU.months, downBp: HU.down || null, checked: hv.inspected }) : null }, 'לקנות במסלול הזה…')) : null))),
        h('div', { class: 'acts' },
          hv.inspected ? null : h('button', { k: 'home-inspect', disabledWhy: why, act: ready ? () => ctx.propose('home-inspect', {}) : null }, 'בדיקת מהנדס…'),
          h('button', { k: 'home-rent', disabledWhy: why, act: ready ? () => ctx.propose('home-rent', {}) : null }, 'להמשיך לשכור…'))));
    } else {
      const l = hv.loan;
      out.push(h('section', { class: 'ls-panel ls-ch7home', 'aria-labelledby': 'lsHomeH', id: 'lsHome' },
        h('h2', { id: 'lsHomeH' }, 'הבית: ', hv.name),
        h('p', null, num(hv.months), ' חודשים בבית · הבית עולה ', num(Math.round(hv.share / 100)), '% מההכנסה נטו · עלויות הבית ', money(hv.running), ' לחודש', hv.status === 'listed' ? ' · מוצע למכירה' : ''),
        l ? h('p', null, 'משכנתה — ', trackName(l.track, l.track === 'prime' ? l.rateBp - hv.prime : 0), ': נשאר ', money(l.balance), ', ריבית ', pct(l.rateBp), ', החזר ', money(l.payment), ' בחודש, עוד ', num(l.monthsLeft), ' חודשים',
          l.track === 'prime' && hv.prime >= hv.primeAt + 50 ? ' · הפריים עלה מאז החתימה, וההחזר איתו' : '') : h('p', null, 'בלי משכנתה.'),
        hv.request ? h('p', { class: 'note' }, 'תיקון מחכה בבית: ', money(hv.request.cost)) : null,
        h('div', { class: 'acts' },
          hv.request ? h('button', { k: 'home-repair', disabledWhy: why, act: ready ? () => ctx.propose('home-repair', {}) : null }, 'לתקן עכשיו…') : null,
          l && !hv.refiUsed ? hv.refi.filter((r) => r.ok).map((r) => h('button', { k: 'home-refi-' + r.track, disabledWhy: why, act: ready ? () => ctx.propose('home-refi', { track: r.track }) : null }, 'למחזר ל' + trackName(r.track, r.spreadBp) + '…')) : null,
          hv.status === 'listed' ? h('button', { k: 'home-unlist', disabledWhy: why, act: ready ? () => ctx.propose('home-unlist', {}) : null }, 'להוריד מהשוק…')
            : [h('button', { k: 'home-sell', class: 'ls-link', disabledWhy: why, act: ready ? () => ctx.propose('home-sell', { quick: false }) : null }, 'למכור…'), h('button', { k: 'home-sell-quick', class: 'ls-link', disabledWhy: why, act: ready ? () => ctx.propose('home-sell', { quick: true }) : null }, 'מכירה מהירה…')])));
    }
  }
  if (bv.family && bv.family.on) {                                       // [ch9] chapter 9: the household — what the child costs, the leave, the policy, the child's savings, the family paper, the parents' help. Every button opens a sheet first.
    const fv = bv.family, FU = (ctx.ui.family = ctx.ui.family || { leave: 2 }), why = ready ? null : 'אפשר להחליט כשהלוח מוכן.', go = (kind, args) => (ready ? () => ctx.propose(kind, args) : null), P = fv.parts, yes = (b) => (b ? 'כן' : 'עוד לא');
    out.push(h('section', { class: 'ls-panel ls-family', 'aria-labelledby': 'lsFamH', id: 'lsFamily' },
      h('h2', { id: 'lsFamH' }, 'משק הבית'),
      h('p', null, h('b', null, 'הילד: ', fv.ageText, ' · ', fv.bandName), ' · עולה ', money(fv.cost), ' בחודש · לוקח ', num(fv.blocks), fv.blocks === 1 ? ' בלוק' : ' בלוקים', ' מהחודש · קצבת ילדים ', money(fv.allowance), ' בחודש'),
      h('p', { class: 'note' }, fv.bandLine),
      h('p', null, 'בחשבון ', num(fv.cushionM), ' חודשי הוצאות של הבית (', money(fv.own), ' בחודש) · מסמך הסדרים: ', yes(P.doc), ' · הפקדה לילד החודש: ', yes(P.funded), ' · פוליסה בתוקף: ', yes(P.policy), P.holds ? ' · התוכנית של החודש מתקיימת' : ''),
      fv.gap && fv.gap.now ? h('p', { class: 'note' }, 'התלוש החודש נחתך בהפסקה זמנית.' + (fv.gap.cover ? ' מהפוליסה כבר שולמו ' + money(fv.gap.cover) + '.' : '')) : null,
      h('h3', null, 'חופשת לידה'),
      fv.leave.booked ? h('p', null, 'הוזמנה: ', num(fv.leave.booked.months), ' חודשים, מחודש ', num(fv.leave.booked.from), fv.leave.onNow ? ' · עכשיו התלוש מצומצם' : '')
        : h('div', { class: 'acts', role: 'group', 'aria-label': 'חופשת לידה' }, fv.leave.options.map((n) => h('button', { k: 'fam-leave-' + n, class: FU.leave === n ? 'on' : '', 'aria-pressed': String(FU.leave === n), act: () => { FU.leave = n; ctx.redraw(); } }, n + (n === 1 ? ' חודש' : ' חודשים'))),
          h('button', { k: 'fam-leave', disabledWhy: why || (fv.leave.can ? null : fv.leave.why), act: !why && fv.leave.can ? go('fam-leave', { months: FU.leave }) : null }, 'להזמין חופשה…')),
      h('h3', null, 'הגנה על ההכנסה'),
      h('p', { class: 'note' }, fv.ins.covers),
      fv.ins.active ? h('p', null, fv.ins.active.name, ' · ', money(fv.ins.active.monthly), ' בחודש · ', fv.ins.active.inForce ? 'בתוקף' : 'תקופת המתנה', fv.ins.active.ending ? ' · ההודעה על סיום נמסרה' : '',
          fv.ins.active.ending ? null : h('button', { k: 'fam-end-' + fv.ins.active.id, class: 'ls-link', disabledWhy: why, act: go('fam-end', { id: fv.ins.active.id }) }, 'לסיים…'))
        : h('div', { class: 'acts', role: 'group', 'aria-label': 'פוליסות' }, fv.ins.prods.map((p) => h('button', { k: 'fam-ins-' + p.id, disabledWhy: why || p.why, act: !why && p.canBuy ? go('fam-insure', { prod: p.id }) : null }, p.name + ' · ' + money(p.monthly).textContent.replace(/\s/g, ' ') + '…'))),
      h('h3', null, 'חיסכון לילד'),
      h('p', null, 'בחיסכון ', money(fv.save.balance), fv.save.months ? ' · ' + fv.save.months + ' חודשים של העלות החודשית של הילד' : '', ' · הפקדה: ', fv.save.levels[fv.save.level].name),
      h('div', { class: 'acts', role: 'group', 'aria-label': 'הפקדה חודשית לילד' }, fv.save.levels.map((l) => h('button', { k: 'fam-save-' + l.level, class: fv.save.level === l.level ? 'on' : '', 'aria-pressed': String(fv.save.level === l.level), disabledWhy: why, act: go('fam-save', { level: l.level }) }, l.level ? l.name + ' · ' + money(l.deposit) : l.name)),
        fv.save.canTakeOut ? h('button', { k: 'fam-takeout', class: 'ls-link', disabledWhy: why, act: go('fam-takeout', {}) }, 'למשוך…') : null),
      h('h3', null, 'מסמך הסדרים משפחתי'),
      fv.doc.done ? h('p', null, 'נחתם.') : h('div', { class: 'acts' }, h('button', { k: 'fam-doc', disabledWhy: why || fv.doc.why, act: !why && fv.doc.can ? go('fam-doc', {}) : null }, 'לחתום על המסמך · ' + money(fv.doc.fee) + '…')),
      fv.support.active ? h('div', null, h('h3', null, 'עזרה להורים'), h('p', null, money(fv.support.active.monthly), ' בחודש', fv.support.active.ending ? ' · ההודעה על סיום נמסרה' : '',
        fv.support.active.ending ? null : h('button', { k: 'fam-end-' + fv.support.active.id, class: 'ls-link', disabledWhy: why, act: go('fam-end', { id: fv.support.active.id }) }, 'לסיים…'))) : null));
  }
  if (bv.xport && bv.xport.on) {                                         // [ch8] chapter 8: the client abroad — an offer on the table (terms, freight, letter of credit, rate), the orders and what is owed
    const xv = bv.xport, XU = (ctx.ui.xport = ctx.ui.xport || { pack: 'a', ship: 'sea', lc: 0, hedge: 0 }), why = ready ? null : 'אפשר להחליט כשהלוח מוכן.', o = xv.offer, sel = (k, v) => () => { XU[k] = v; ctx.redraw(); };
    const q = xv.quotes[XU.pack + XU.ship[0] + XU.lc + XU.hedge], tog = (k, v, label) => h('button', { k: 'xp-' + k + '-' + v, class: XU[k] === v ? 'on' : '', 'aria-pressed': String(XU[k] === v), act: sel(k, v) }, label);
    out.push(h('section', { class: 'ls-panel ls-xport', 'aria-labelledby': 'lsXpH', id: 'lsXport' },
      h('h2', { id: 'lsXpH' }, 'הלקוח מיוון: ', o.client),
      h('p', null, o.goods, ' · ', o.askText, ' · שער היום ', xv.rate.text, o.recText ? ' · ' + o.recText : ' · ההיסטוריה שלו עוד לא נבדקה (שיחה בלוח, או הפניות)'),
      h('div', { class: 'acts', role: 'group', 'aria-label': 'תנאי תשלום' }, xv.packs.map((p) => tog('pack', p.id, p.name))),
      h('p', { class: 'note' }, PACK_LINE[XU.pack]),
      h('div', { class: 'acts', role: 'group', 'aria-label': 'שילוח' }, tog('ship', 'sea', 'שילוח בים'), tog('ship', 'air', 'שילוח אווירי')),
      h('p', { class: 'note' }, SHIP_LINE[XU.ship]),
      h('div', { class: 'acts', role: 'group', 'aria-label': 'ביטחון ושער' }, tog('lc', 0, 'בלי מכתב אשראי'), tog('lc', 1, 'מכתב אשראי'), tog('hedge', 0, 'בלי קיבוע שער'), tog('hedge', 1, 'קיבוע שער')),
      h('p', { class: 'note' }, XU.lc ? LC_LINE.on : LC_LINE.off, ' ', XU.hedge ? HEDGE_LINE.on : HEDGE_LINE.off),
      q && q.ok ? h('p', null, h('b', null, eur(q.eur)), ' · סחורה ושילוח ', money(q.G + q.S), ' · יוצא מהחשבון ', money(q.outlay), ' · תרחיש אחד, לא הבטחה: ', money(q.scenario), ' אחרי הכול, לפני מס') : null,
      h('div', { class: 'acts' },
        h('button', { k: 'xp-order', disabledWhy: !ready ? why : q && q.why ? q.why : null, act: ready && q && q.ok && !q.why ? () => ctx.propose('export-order', { pack: XU.pack, ship: XU.ship, lc: !!XU.lc, hedge: !!XU.hedge }) : null }, 'לשלוח את ההזמנה…'),
        h('button', { k: 'xp-skip', disabledWhy: why, act: ready ? () => ctx.propose('export-skip', {}) : null }, 'לדחות את ההצעה…'))));
  }
  if (bv.xport && bv.xport.rows.length) out.push(h('section', { class: 'ls-panel ls-xport', 'aria-labelledby': 'lsXoH', id: 'lsXorders' },        // [ch8]
    h('h2', { id: 'lsXoH' }, 'הזמנות מעבר לים'),
    h('ul', { class: 'ls-lines' }, bv.xport.rows.map((r) => h('li', { 'data-order': r.id }, r.text,
      r.dueInDays != null ? [' · עוד ', num(r.dueInDays), ' ימים', r.stage === 'prod' ? ' למשלוח ולתשלום' : ' לתשלום'] : r.lateInDays != null ? [' · עוד ', num(r.lateInDays), ' ימים'] : null, r.hedged ? ' · שער קבוע' : '', r.lc ? ' · מכתב אשראי' : '',
      r.canHedge ? h('button', { k: 'xp-hedge-' + r.id, class: 'ls-link', disabledWhy: why0(ready), act: ready ? () => ctx.propose('export-hedge', { id: r.id }) : null }, 'לקבע שער…') : null,
      r.canCancel ? h('button', { k: 'xp-cancel-' + r.id, class: 'ls-link', disabledWhy: why0(ready), act: ready ? () => ctx.propose('export-cancel', { id: r.id }) : null }, 'לבטל…') : null)))));
  if (bv.supply && bv.supply.on) {                                       // [ch10] chapter 10: the supplier far away — an offer on the table (size, terms, freight, rate), the line's stock, the orders
    const sv = bv.supply, SU = (ctx.ui.supply = ctx.ui.supply || { size: 'a', terms: 'std', ship: 'sea', hedge: 0 }), why = ready ? null : 'אפשר להחליט כשהלוח מוכן.', o = sv.offer, cheap = o.kind === 'cheap', sel = (k, v) => () => { SU[k] = v; ctx.redraw(); };
    const tk = cheap ? 'p' : SU.terms === 'credit' ? 'c' : 's', q = sv.quotes[SU.size + tk + SU.ship[0] + SU.hedge], tog = (k, v, label) => h('button', { k: 'sp-' + k + '-' + v, class: SU[k] === v ? 'on' : '', 'aria-pressed': String(SU[k] === v), act: sel(k, v) }, label), ln = sv.line;
    out.push(h('section', { class: 'ls-panel ls-supply', 'aria-labelledby': 'lsSpH', id: 'lsSupply' },
      h('h2', { id: 'lsSpH' }, 'הספק מספרד: ', o.sup),
      h('p', null, o.goods, ' · ', o.kindText, ' · שער היום ', sv.rate.text, o.recText ? ' · ' + o.recText : ' · ההיסטוריה שלו עוד לא נבדקה (שיחה בלוח, או הפניות)'),
      ln ? h('p', { class: 'note' }, 'במחסן: ', money(ln.stock), ' (', num(Math.round(ln.coverBp / 100) / 100), ' חודשי מכירות) · בדרך: ', num(ln.inboundM10 / 10), ' חודשי מכירות · רצף בלי מדף ריק: ', num(ln.streak), ' מתוך ', num(ln.need)) : h('p', { class: 'note' }, 'עוד לא נכנסה סחורה. מהרגע שהסחורה מגיעה, הקו מספרד מוכר כל חודש, ומה שלא במחסן לא נמכר.'),
      h('div', { class: 'acts', role: 'group', 'aria-label': 'גודל ההזמנה' }, sv.sizes.map((s) => tog('size', s.id, s.name))),
      h('p', { class: 'note' }, SIZE_LINE[SU.size]),
      cheap ? h('p', { class: 'note' }, TERMS_LINE.prepay) : h('div', { class: 'acts', role: 'group', 'aria-label': 'תנאי תשלום' }, sv.terms.map((t) => tog('terms', t.id, t.name))),
      cheap ? null : h('p', { class: 'note' }, TERMS_LINE[SU.terms]),
      h('div', { class: 'acts', role: 'group', 'aria-label': 'שילוח' }, tog('ship', 'sea', 'שילוח בים'), tog('ship', 'air', 'שילוח אווירי')),
      h('p', { class: 'note' }, SP_SHIP_LINE[SU.ship]),
      h('div', { class: 'acts', role: 'group', 'aria-label': 'שער' }, tog('hedge', 0, 'בלי קיבוע שער'), tog('hedge', 1, 'קיבוע שער')),
      h('p', { class: 'note' }, cheap ? 'הכול משולם מראש, ולכן אין יתרה באירו.' : SU.hedge ? SP_HEDGE_LINE.on : SP_HEDGE_LINE.off),
      q && q.ok ? h('p', null, h('b', null, eur(q.eur)), ' · יוצא מהחשבון עכשיו ', money(q.outlayNow), ' · בהמשך ', money(q.later), ' · הסחורה מגיעה בערך אחרי ', num(q.leadDays), ' ימים · תרחיש אחד, לא הבטחה: ', money(q.scenario), ' אחרי הכול, לפני מס') : null,
      h('div', { class: 'acts' },
        h('button', { k: 'sp-order', disabledWhy: !ready ? why : q && q.why ? q.why : null, act: ready && q && q.ok && !q.why ? () => ctx.propose('supply-order', { size: SU.size, terms: SU.terms, ship: SU.ship, hedge: !!SU.hedge }) : null }, 'לשלוח את ההזמנה…'),
        h('button', { k: 'sp-skip', disabledWhy: why, act: ready ? () => ctx.propose('supply-skip', {}) : null }, 'לדחות את ההצעה…'))));
  } else if (bv.supply && bv.supply.line) out.push(h('section', { class: 'ls-panel ls-supply', 'aria-labelledby': 'lsSpH', id: 'lsSupply' }, h('h2', { id: 'lsSpH' }, 'הקו מספרד'),
    h('p', { class: 'note' }, 'במחסן: ', money(bv.supply.line.stock), ' · רצף בלי מדף ריק: ', num(bv.supply.line.streak), ' מתוך ', num(bv.supply.line.need))));
  if (bv.supply && bv.supply.rows.length) out.push(h('section', { class: 'ls-panel ls-supply', 'aria-labelledby': 'lsSoH', id: 'lsSorders' },        // [ch10]
    h('h2', { id: 'lsSoH' }, 'הזמנות מספרד'),
    h('ul', { class: 'ls-lines' }, bv.supply.rows.map((r) => h('li', { 'data-order': r.id }, r.text,
      r.shipInDays != null ? [' · עוד ', num(r.shipInDays), ' ימים ליציאה'] : r.arriveInDays != null ? [' · עוד ', num(r.arriveInDays), ' ימים להגעה'] : r.dueInDays != null ? [' · עוד ', num(r.dueInDays), ' ימים לתשלום'] : null, r.hedged ? ' · שער קבוע' : null, r.defect > 0 ? [' · פריטים שלא עמדו בבדיקה: ', money(r.defect)] : null,
      r.canHedge ? h('button', { k: 'sp-hedge-' + r.id, class: 'ls-link', disabledWhy: why0(ready), act: ready ? () => ctx.propose('supply-hedge', { id: r.id }) : null }, 'לקבע שער…') : null,
      r.canCancel ? h('button', { k: 'sp-cancel-' + r.id, class: 'ls-link', disabledWhy: why0(ready), act: ready ? () => ctx.propose('supply-cancel', { id: r.id }) : null }, 'לבטל…') : null,
      r.canClaim ? h('button', { k: 'sp-claim-' + r.id, class: 'ls-link', disabledWhy: why0(ready), act: ready ? () => ctx.propose('supply-claim', { id: r.id }) : null }, 'לפנות לספק…') : null)))));
  if (bv.licence && bv.licence.on) {                                     // [ch12] chapter 12: a licence to sell in Germany — the application, the fit-out, the certificate, selling
    const lv = bv.licence, why = why0(ready), ap = lv.app, FIT = { none: 'ההתאמה עוד לא נעשתה', basic: 'התאמה בסיסית', full: 'התאמה מלאה' }, ST = { none: 'עוד לא הוגשה בקשה', wait: 'הבקשה אצל הרשות', failed: 'הביקורת לא עברה', granted: 'יש רישיון' };
    out.push(h('section', { class: 'ls-panel ls-licence', 'aria-labelledby': 'lsLcH', id: 'lsLicence' },
      h('h2', { id: 'lsLcH' }, 'רישיון בגרמניה'),
      h('p', null, ST[lv.stage], ap && ap.stage === 'wait' ? [' · עוד ', num(ap.left), ' חודשים'] : null, lv.licence ? [' · ביקורת שנתית בעוד ', num(lv.licence.auditIn), ' חודשים'] : null, ' · ', FIT[lv.fit], lv.cert.valid ? ' · תעודת מוצר בתוקף' : null),
      lv.pend ? h('p', { class: 'note', id: 'lsLcPend' }, 'קנס שמחכה לתיקון: התאמה מלאה ורישיון בתוך ', num(lv.pend.left), ' חודשים, אחרת הרישיון מושעה.') : null,
      lv.sell.on ? h('p', null, lv.sell.stop > 0 ? 'המכירה בגרמניה מופסקת' : 'מוכרים בגרמניה', lv.sell.riskBp > 0 ? [' · סיכון לבדיקה בכל חודש: ', num(lv.sell.riskBp / 100), '%'] : ' · אין סיכון לבדיקה מתוך הכרטיס', h('button', { k: 'lic-pause', class: 'ls-link', disabledWhy: why, act: ready ? () => ctx.propose('lic-pause', {}) : null }, 'להפסיק…')) : null,
      lv.applyOffers.length ? h('div', null, h('h3', null, 'בקשה לרישיון'), h('p', { class: 'note' }, lv.applyOffers[0].lines[0]),
        h('div', { class: 'acts' }, lv.applyOffers.map((o) => h('button', { k: 'lic-apply-' + (o.cons ? 'cons' : 'solo'), disabledWhy: why || o.why, act: ready && !o.why ? () => ctx.propose('lic-apply', { cons: o.cons }) : null }, (o.cons ? 'עם יועץ מקומי' : 'בלי יועץ') + '…')))) : null,
      ap ? h('div', { class: 'acts' }, ap.reinspect ? h('button', { k: 'lic-reinspect', disabledWhy: why || (ap.reinspect.can ? null : 'אין מספיק כסף לביקורת חוזרת.'), act: ready && ap.reinspect.can ? () => ctx.propose('lic-reinspect', {}) : null }, 'ביקורת חוזרת…') : null,
        h('button', { k: 'lic-withdraw', class: 'ls-link', disabledWhy: why, act: ready ? () => ctx.propose('lic-withdraw', {}) : null }, 'למשוך את הבקשה…')) : null,
      lv.fitOffers.length ? h('div', null, h('h3', null, 'התאמה לתקנים'), h('div', { class: 'acts' }, lv.fitOffers.map((o) => h('button', { k: 'lic-fit-' + o.level, disabledWhy: why || o.why, act: ready && !o.why ? () => ctx.propose('lic-fit', { level: o.level }) : null }, (o.level === 'full' ? 'מלאה' : 'בסיסית') + ' · ' + L.money.fmt(o.cost) + '…')))) : null,
      lv.cert.offer ? h('div', null, h('h3', null, 'תעודת מוצר לאירופה'), h('div', { class: 'acts' }, h('button', { k: 'lic-cert', disabledWhy: why || lv.cert.offer.why, act: ready && !lv.cert.offer.why ? () => ctx.propose('lic-cert', {}) : null }, L.money.fmt(lv.cert.offer.fee) + '…'))) : null,
      !lv.sell.on && lv.sell.offer ? h('div', null, h('h3', null, 'מכירה בגרמניה'), h('div', { class: 'acts' }, h('button', { k: 'lic-start', disabledWhy: why || lv.sell.offer.why, act: ready && !lv.sell.offer.why ? () => ctx.propose('lic-start', {}) : null }, 'להתחיל למכור…'))) : null,
      h('p', { class: 'note' }, 'קנסות: ', num(lv.count.fines), ' · חודשי מכירה ברצף בלי קנס: ', num(lv.count.lm), ' מתוך ', num(lv.count.need), ' · הוצאות רישוי עד עכשיו: ', money(lv.spent))));
  }
  if (bv.fx && bv.fx.on) {                                              // [ch13] chapter 13: the third currency — the line to London, the limit, the hedges on each invoice, the pound account, the currency book
    const fv = bv.fx, why = why0(ready), ex = fv.exposure, ln = fv.line, act = (n, args) => (ready ? () => ctx.propose(n, args) : null);
    const hedgeRow = (r) => h('li', { 'data-ref': r.ref }, gbp(r.gbp), ' (', money(r.now), ' היום) · בעוד ', num(r.due), ' ', r.due === 1 ? 'חודש' : 'חודשים', r.hedge ? ' · ' + (r.hedge.kind === 'f' ? 'שער קבוע ' + gbpRate(r.hedge.rate) : (r.side === 'sell' ? 'רצפה ' : 'תקרה ') + gbpRate(r.hedge.rate)) : '',
      !r.hedge && r.canF ? h('button', { k: 'fx-f-' + r.ref, class: 'ls-link', disabledWhy: why, act: act('fx-hedge', { ref: r.ref, kind: 'f' }) }, ' לקבע שער…') : null,
      !r.hedge && r.canO ? h('button', { k: 'fx-o-' + r.ref, class: 'ls-link', disabledWhy: why, act: act('fx-hedge', { ref: r.ref, kind: 'o' }) }, r.side === 'sell' ? ' לקנות רצפה…' : ' לקנות תקרה…') : null,
      r.hedge && r.hedge.kind === 'f' && r.canU ? h('button', { k: 'fx-u-' + r.ref, class: 'ls-link', disabledWhy: why, act: act('fx-unwind', { ref: r.ref }) }, ' לסגור מוקדם…') : null);
    out.push(h('section', { class: 'ls-panel ls-fx', 'aria-labelledby': 'lsFxH', id: 'lsFx' },
      h('h2', { id: 'lsFxH' }, 'מטבע שלישי'),
      h('p', null, fv.phaseText, ' · הליש"ט ', fv.rateText, ' ₪', fv.moved < 0 ? ' · ירדה לאחרונה' : fv.moved > 0 ? ' · עלתה לאחרונה' : null),
      ln ? h('p', null, h('b', null, 'חשיפה פתוחה'), ': ', num(Math.round(ex.bp / 100)), '% מחשבונית · ', LIMIT_NAME(ln.limit), ex.limit != null ? (ex.within ? ' · בתוך המגבלה' : ' · מחוץ למגבלה') : null,
        ' · ', h('span', null, 'ספירה: ', num(fv.count.streak), ' ברצף, ', num(fv.count.best), ' מתוך ', num(fv.count.need))) : null,
      ln ? h('div', { class: 'acts' }, [null, ...fv.exposure.limits].map((b) => h('button', { k: 'fx-lim-' + (b == null ? 'none' : b), disabledWhy: why, act: ln.limit === b ? null : act('fx-set', { what: 'limit', value: b == null ? 'none' : b }) }, 'מגבלה: ' + LIMIT_NAME(b) + '…'))) : null,
      fv.offers.length ? h('div', null, h('h3', null, 'הקו ללונדון'), h('ul', { class: 'ls-lines' }, fv.offers.map((o) => h('li', null, o.name, o.uk ? ' · עם ספק בבריטניה' : ' · עלות בשקלים', ' · חשבונית של ', money(o.V),
        h('button', { k: 'fx-open-' + o.size + (o.uk ? 'u' : 'n'), class: 'ls-link', disabledWhy: why || o.why, act: ready && !o.why ? () => ctx.propose('fx-open', { size: o.size, uk: o.uk }) : null }, ' לפתוח…'))))) : null,
      ln && ln.on ? h('div', { class: 'acts' },
        h('button', { k: 'fx-keep', disabledWhy: why, act: act('fx-set', { what: 'keep', value: ln.keep === 'keep' ? 'convert' : 'keep' }) }, (ln.keep === 'keep' ? KEEP_NAME.convert : KEEP_NAME.keep) + '…'),
        h('button', { k: 'fx-uk', disabledWhy: why, act: act('fx-set', { what: 'uk', value: !ln.uk }) }, (ln.uk ? 'לקנות בשקלים, בלי ספק מבריטניה' : 'לקנות מספק בבריטניה') + '…'),
        h('button', { k: 'fx-close', class: 'ls-link', disabledWhy: why, act: act('fx-set', { what: 'close' }) }, 'לסגור את הקו…')) : null,
      fv.inv.length ? h('div', null, h('h3', null, 'לירות שעוד יגיעו'), h('ul', { class: 'ls-lines' }, fv.inv.map(hedgeRow))) : null,
      fv.bills.length ? h('div', null, h('h3', null, 'לירות שעוד צריך לשלם'), h('ul', { class: 'ls-lines' }, fv.bills.map(hedgeRow))) : null,
      ln ? h('div', null, h('h3', null, 'חשבון לירות'), h('p', null, fv.acct.gbp > 0 ? [gbp(fv.acct.gbp), ' · ', money(fv.acct.now), ' היום'] : 'אין לירות בחשבון.'),
        h('div', { class: 'acts' }, fv.convert.map((c) => h('button', { k: 'fx-cv-' + c.dir + c.share, disabledWhy: why || c.why, act: ready && !c.why ? () => ctx.propose('fx-convert', { dir: c.dir, share: c.share }) : null }, (c.dir === 'buy' ? 'לקנות ' : 'להמיר ') + (c.share === 'all' ? 'הכול' : c.share === 'a' ? 'חצי חשבונית' : 'חשבונית') + '…')))) : null,
      h('div', null, h('h3', null, 'ספר המטבעות'), h('ul', { class: 'ls-lines' }, fv.book.map((b) => h('li', { 'data-cur': b.cur }, b.name, ': ', b.net === 0 && b.long === 0 && b.short === 0 ? 'אין חשיפה' : [b.net >= 0 ? 'חשיפה פתוחה ' : 'חוב פתוח ', money(Math.abs(b.net)), b.hedged > 0 ? ' · מוגן ' + L.money.fmt(b.hedged) : ''])))),
      fv.count.run > 0 ? h('p', { class: 'note' }, 'עד עכשיו התוצאה של הלירות עצמן, אחרי עמלות והפרמיות: ', money(fv.result), '. עלויות המרה וקיבוע ששולמו: ', money(fv.fees), '.') : null));
  }
  if (bv.sc && bv.sc.on) {                                              // [ch15] chapter 15: a big market — the step and how it is paid for, the bank's loan and its tests, the investor, the distributor, a claim and the legal reserve, the dollar
    const sv = bv.sc, why = why0(ready), act = (n, args) => (ready ? () => ctx.propose(n, args) : null), ln = sv.loan, iv = sv.inv, ds = sv.dist, cl = sv.claim;
    out.push(h('section', { class: 'ls-panel ls-sc', 'aria-labelledby': 'lsScH', id: 'lsSc' },
      h('h2', { id: 'lsScH' }, 'שוק גדול'),
      h('p', null, sv.sold ? 'הפעילות בארה"ב נמכרה' : SC_LEVEL[sv.lv], ' · ', scRate(sv.rate)),
      h('p', { class: 'note' }, 'המכירות והסחורה בדולרים, חלק מהעלויות בשקלים. כשהדולר יורד אותה פעילות משאירה פחות שקלים, וההמרה עולה עמלה.'),
      sv.steps.length ? h('div', null, h('h3', null, sv.lv === 0 ? 'לפתוח פעילות בארה"ב' : 'לעלות לשלב ' + (sv.lv + 1)),
        h('ul', { class: 'ls-lines' }, sv.steps.map((v) => h('li', null, SC_FIN[v.fin], v.can ? ' · מהחשבון עכשיו ' + money(v.down) : null,
          h('button', { k: 'sc-step-' + v.fin, class: 'ls-link', disabledWhy: why || v.why, act: ready && !v.why ? () => ctx.propose('sc-step', { fin: v.fin, L: sv.lv + 1 }) : null }, ' לפרט ולהמשיך…'))))) : null,
      sv.invOffer && !sv.steps.length ? null : (sv.invOffer ? h('div', { class: 'acts' }, h('button', { k: 'sc-skipinv', class: 'ls-link', disabledWhy: why, act: act('sc-set', { what: 'skipinv' }) }, 'לוותר על המשקיע הנוכחי…')) : null),
      ln ? h('div', null, h('h3', null, 'הלוואה מהבנק'), h('p', null, 'נשאר ', money(ln.rem), ' · עוד ', num(ln.left), ' תשלומים · פריים ועוד ', scPc(ln.spr), ln.br > 0 ? ' · אזהרה מהבנק: הבדיקה האחרונה נכשלה' : ln.last && ln.last.ok ? ' · הבדיקה האחרונה עברה' : ' · עוד לא נבדק'),
        h('ul', { class: 'ls-lines' }, ln.lines.map((t) => h('li', null, t))),
        h('div', { class: 'acts' }, h('button', { k: 'sc-repay-part', disabledWhy: why || (ln.repay.canPart ? null : ln.repay.whyAll), act: ready && ln.repay.canPart ? () => ctx.propose('sc-set', { what: 'repay', value: 'part' }) : null }, 'להחזיר רבע מההלוואה…'), h('button', { k: 'sc-repay-all', class: 'ls-link', disabledWhy: why || (ln.repay.canAll ? null : ln.repay.whyAll), act: ready && ln.repay.canAll ? () => ctx.propose('sc-set', { what: 'repay', value: 'all' }) : null }, 'לסגור את ההלוואה…'))) : null,
      iv ? h('div', null, h('h3', null, 'משקיע'), h('p', null, 'מחזיק ', scPc(iv.bp), ' · שילם ', money(iv.put), iv.met == null ? ' · אבן הדרך בעוד ' + iv.m + ' חודשים' : iv.met ? ' · אבן הדרך הושגה' : ' · אבן הדרך הוחמצה'),
        h('ul', { class: 'ls-lines' }, iv.lines.map((t) => h('li', null, t))),
        h('div', { class: 'acts' }, h('button', { k: 'sc-buyback', disabledWhy: why || (iv.canBuy ? null : iv.whyBuy), act: ready && iv.canBuy ? () => ctx.propose('sc-set', { what: 'buyback' }) : null }, 'לקנות את החלק בחזרה…'))) : null,
      ds && ds.offers ? h('div', null, h('h3', null, 'מפיץ בארה"ב'),
        h('div', { class: 'acts' }, ds.offers.map((o) => h('button', { k: 'sc-dist-' + (o.ex ? 'ex' : 'open'), disabledWhy: why || o.why, act: ready && !o.why ? () => ctx.propose('sc-set', { what: 'dist', value: o.ex }) : null }, (o.ex ? 'מפיץ בלעדי' : 'מפיץ רגיל') + '…')))) : null,
      ds && !ds.offers ? h('div', null, h('h3', null, 'מפיץ בארה"ב'), h('p', null, ds.ex ? 'בלעדי' : 'רגיל', ' · עמלה ', scPc(ds.marginBp), ' · מכירות גבוהות ב־', scPc(ds.reachBp), ds.ex && ds.left > 0 ? ' · עוד ' + ds.left + ' חודשים בלעדיות' : null),
        h('div', { class: 'acts' }, h('button', { k: 'sc-dend', class: 'ls-link', disabledWhy: why || (ds.canEnd ? null : 'אין כסף לקנס'), act: ready && ds.canEnd ? () => ctx.propose('sc-set', { what: 'dend' }) : null }, 'לסיים עם המפיץ…'))) : null,
      cl ? h('div', null, h('h3', null, 'דרישה משפטית'), h('p', null, SC_CLAIM[cl.kind], ' · ', money(cl.now), cl.mode ? ' · הפסק בעוד ' + cl.vk + ' חודשים' : ' · נשארו ' + cl.due + ' חודשים לענות'),
        cl.mode ? null : h('div', { class: 'acts' }, h('button', { k: 'sc-claim-settle', disabledWhy: why || (cl.canSettle ? null : 'אין מספיק כסף'), act: ready && cl.canSettle ? () => ctx.propose('sc-set', { what: 'claim', value: 'settle' }) : null }, 'פשרה…'), h('button', { k: 'sc-claim-fight', disabledWhy: why || (cl.canFight ? null : 'אין מספיק כסף'), act: ready && cl.canFight ? () => ctx.propose('sc-set', { what: 'claim', value: 'fight' }) : null }, 'להילחם…'))) : null,
      sv.live ? h('div', null, h('h3', null, 'קרן משפטית'), h('p', null, sv.legal.bp > 0 ? 'מועבר ' + scPc(sv.legal.bp) + ' מהמכירות כל חודש' : 'לא נבנית קרן', ' · בקרן ', money(sv.legal.bal)),
        h('div', { class: 'acts' }, [0, ...sv.legal.levels].map((b) => h('button', { k: 'sc-legal-' + b, disabledWhy: why, act: sv.legal.bp === b ? null : act('sc-set', { what: 'legal', value: b }) }, (b ? scPc(b) : 'בלי קרן') + (sv.legal.bp === b ? ' (עכשיו)' : '') + '…')), sv.legal.bal > 0 ? h('button', { k: 'sc-release', class: 'ls-link', disabledWhy: why, act: act('sc-set', { what: 'release' }) }, 'להחזיר את הקרן לחשבון…') : null)) : null,
      sv.live && sv.exit ? h('div', { class: 'acts' }, h('button', { k: 'sc-exit', class: 'ls-link', disabledWhy: why || sv.exit.why, act: ready && sv.exit.can ? () => ctx.propose('sc-set', { what: 'exit' }) : null }, 'למכור את הפעילות בארה"ב…')) : null,
      sv.count.run > 0 || sv.count.alt > 0 || sv.result !== 0 ? h('p', { class: 'note' }, 'ספירה: ', num(Math.max(sv.count.run, sv.count.alt)), ' מתוך ', num(sv.count.need), ' חודשים ברצף · התוצאה של הפעילות עד עכשיו, אחרי הקמה, ריבית, עמלות, מס ודרישות: ', money(sv.result), '.') : null));
  }
  if (bv.cm && bv.cm.on) {                                              // [ch16] chapter 16: a commercial property with business tenants — the broker's listing, the tenants and their leases, the empty units, the big tenant's request, the cap rate and the value, the mortgage, selling
    const cv = bv.cm, why = why0(ready), pr = cv.prop, of = cv.offer, act = (n, args) => (ready ? () => ctx.propose(n, args) : null);
    out.push(h('section', { class: 'ls-panel ls-cm', 'aria-labelledby': 'lsCmH', id: 'lsCm' },
      h('h2', { id: 'lsCmH' }, 'נכס מסחרי'),
      h('p', null, cv.phaseText, ' · הדולר הקנדי ', cv.rateText, cv.moved < 0 ? ' · ירד לאחרונה מול השקל' : cv.moved > 0 ? ' · עלה לאחרונה מול השקל' : null),
      h('p', { class: 'note' }, 'השכירות והשווי בדולרים קנדיים, והמשכנתה בשקלים. שווי הנכס הוא השכירות נטו בשנה חלקי שיעור ההיוון, ושיעור ההיוון עולה כשהפריים עולה. שינוי בשווי הוא לא כסף שיצא או נכנס.'),
      pr ? h('div', null, h('h3', null, pr.name, ' · ', pr.place), h('p', null, 'חודש ', num(pr.k), ' · שווי ', money(pr.value), ' (', cmCad(pr.valueCad), ') · שיעור היוון ', cmPc(pr.capBp), ' · שכירות נטו בחודש ', money(pr.noi), ' · נקנה ב־', money(pr.cost)),
        h('p', null, 'משכנתה: ', money(pr.loan.bal), ' · ', cmPc(pr.loan.rateBp), ' · ', money(pr.loan.pay), ' בחודש, עוד ', num(pr.loan.left), ' חודשים', pr.loan.missed > 0 ? ' · תשלום שלא שולם' : null, ' · פיקדונות של שוכרים: ', money(pr.dep)),
        h('ul', { class: 'ls-lines' }, pr.tenants.map((t) => h('li', { 'data-tenant': t.id }, t.name, ' (', CM_TYPE[t.type], ') · ', cmPc(t.shareBp), ' מהשכירות · ', cmCad(t.rentCad), ' בחודש · ', t.idx ? 'צמוד' : 'שטוח', ' · עוד ', num(t.left), ' חודשים', t.late > 0 ? ' · מאחר ' + t.late + ' חודשים' : null, t.cut ? ' · בהנחה' : null, t.hint ? ' · ' + t.hint : null))),
        pr.ask ? h('div', null, h('h3', null, pr.ask.name, ' מבקש הנחה'), h('ul', { class: 'ls-lines' }, pr.ask.lines.map((l) => h('li', null, l))), h('div', { class: 'acts' }, h('button', { k: 'cm-cut', disabledWhy: why, act: act('cm-set', { what: 'cut' }) }, 'להסכים להנחה…'), h('button', { k: 'cm-hold', disabledWhy: why, act: act('cm-set', { what: 'hold' }) }, 'לסרב…'))) : null,
        ...pr.voids.map((v) => h('div', { 'data-slot': v.slot }, h('h3', null, 'יחידה ריקה ', num(v.slot + 1)), h('p', null, v.ready ? 'שוכר מבקש את היחידה: ' + v.offer.name + ' (' + CM_TYPE[v.offer.type] + '), חוזה ל־' + num(v.offer.term) + ' חודשים' + (v.offer.hint ? ' · ' + v.offer.hint : '') : 'ריקה כבר ' + num(v.waited) + ' חודשים, ועדיין אף אחד לא ביקש'),
          v.offer ? h('div', { class: 'acts' }, v.offer.variants.map((x) => h('button', { k: 'cm-let-' + v.slot + (x.idx ? 'i' : 'f'), disabledWhy: why || x.why, act: ready && !x.why ? () => ctx.propose('cm-let', { what: 'sign', slot: v.slot, idx: x.idx }) : null }, (x.idx ? 'לחתום בחוזה צמוד' : 'לחתום בחוזה שטוח') + '…')),
            !v.offer.known ? h('button', { k: 'cm-lcheck-' + v.slot, disabledWhy: why || v.offer.checkWhy, act: ready && !v.offer.checkWhy ? () => ctx.propose('cm-let', { what: 'check', slot: v.slot }) : null }, 'לבדוק הפניות…') : null,
            h('button', { k: 'cm-lskip-' + v.slot, class: 'ls-link', disabledWhy: why, act: act('cm-let', { what: 'skip', slot: v.slot }) }, 'לוותר על השוכר…')) : null)),
        h('div', { class: 'acts' }, h('button', { k: 'cm-mgr', disabledWhy: why, act: act('cm-set', { what: 'mgr', on: !pr.mgr }) }, (pr.mgr ? 'לנהל בעצמך' : 'להעסיק חברת ניהול') + '…'),
          pr.sale ? (pr.sale.forced ? h('span', { class: 'note' }, 'במכירה מהירה (חודש אחד)') : h('button', { k: 'cm-unlist', disabledWhy: why, act: act('cm-set', { what: 'unlist' }) }, 'לבטל את המכירה…')) : [h('button', { k: 'cm-sell', class: 'ls-link', disabledWhy: why, act: act('cm-set', { what: 'sell' }) }, 'להציע למכירה…'), h('button', { k: 'cm-quick', class: 'ls-link', disabledWhy: why, act: act('cm-set', { what: 'quick' }) }, 'למכור מהר…')]),
        pr.sale && !pr.sale.forced ? h('p', { class: 'note' }, 'הנכס מוצע למכירה, ונסגר בחודש ', num(pr.sale.due), '.') : null) : null,
      of && !pr ? h('div', null, h('h3', null, 'הצעה: ', of.name, ' · ', of.place), h('ul', { class: 'ls-lines' }, of.tenants.map((t) => h('li', null, t.name, ' (', CM_TYPE[t.type], ') · ', cmPc(t.shareBp), ' מהשכירות · ', t.idx ? 'חוזה צמוד' : 'חוזה שטוח'))),
        h('ul', { class: 'ls-lines' }, of.variants.map((v) => h('li', null, v.mgr ? 'עם חברת ניהול' : 'בניהול עצמי', ' · הון עצמי ', cmPc(v.downBp),
          h('button', { k: 'cm-buy-' + (v.mgr ? 'm' : 'o') + v.downBp, class: 'ls-link', disabledWhy: why || v.why, act: ready && !v.why ? () => ctx.propose('cm-buy', { n: of.n, mgr: v.mgr, down: v.downBp }) : null }, ' לפרט ולחתום…')))),
        h('div', { class: 'acts' }, !of.known ? h('button', { k: 'cm-check', disabledWhy: why || of.checkWhy, act: ready && !of.checkWhy ? () => ctx.propose('cm-set', { what: 'check' }) : null }, 'לבדוק הפניות…') : null, h('button', { k: 'cm-skip', class: 'ls-link', disabledWhy: why, act: act('cm-set', { what: 'skip' }) }, 'לוותר על ההצעה…'))) : null,
      cv.count.run > 0 || cv.count.alt > 0 || cv.result !== 0 ? h('p', { class: 'note' }, 'ספירה: ', num(Math.max(cv.count.run, cv.count.alt)), ' מתוך ', num(cv.count.need), ' חודשים ברצף · התוצאה במזומן של הנכס עד עכשיו: ', money(cv.result), '.') : null));
  }
  if (bv.cy && bv.cy.on) {                                              // [ch21] chapter 21: the cycle — the line in Australia, what it asked for in the months that passed, capacity, the structure of costs, the reserve and the forward sales
    const yv = bv.cy, why = why0(ready), cn = yv.can, last = yv.last, bars = '▁▂▃▄▅▆▇█', spark = yv.past.slice(-24).map((x) => bars[Math.max(0, Math.min(7, Math.round((x.d - 5500) / 1000)))]).join(''), btn = (k, label, ok, spec, wy) => h('button', { k, class: 'ls-link', disabledWhy: why || (ok ? null : wy), act: ready && ok ? () => ctx.propose('cy-set', spec) : null }, label + '…');
    out.push(h('section', { class: 'ls-panel ls-cy', 'aria-labelledby': 'lsCyH', id: 'lsCy' },
      h('h2', { id: 'lsCyH' }, 'מחזור'),
      h('p', null, yv.closed ? 'הקו באוסטרליה נסגר' : yv.live ? 'קו באוסטרליה · ' + cyPrem[yv.prem] + ' · ' + cyLab[yv.lab] + ' · קיבולת ' + num(yv.steps) + ' צעדים (התחלה ' + num(yv.start) + ')' : 'עוד אין קו באוסטרליה'),
      h('p', { class: 'note' }, 'הביקוש בענף עולה ויורד במחזור של כמה שנים. אף אחד לא יודע מראש איפה הוא נמצא, ולכן מוצג רק מה שכבר היה. אין כאן ייעוץ ואין הבטחה לרווח.'),
      !yv.live && !yv.closed ? h('div', null, h('h3', null, 'לפתוח קו'), yv.sheets.open.length ? h('ul', { class: 'ls-lines' }, yv.sheets.open.map((t) => h('li', null, t))) : h('p', null, cn.whyOpen), h('div', { class: 'acts' }, btn('cy-open', 'לפתוח קו באוסטרליה', cn.open, { what: 'open' }, cn.whyOpen), btn('cy-open-var', 'לפתוח קו עם עלויות לפי שימוש', cn.open, { what: 'open', prem: 'use', lab: 'contr' }, cn.whyOpen))) : null,
      yv.live ? h('div', null,
        h('h3', null, 'מה שהיה: הביקוש בחודשים האחרונים'),
        h('p', { class: 'ls-spark', 'aria-label': 'הביקוש בחודשים שעברו, מהישן לחדש' }, spark || 'עוד אין חודש מלא.'),
        last ? h('p', null, 'החודש האחרון — ביקוש ', num(Math.round(last.d / 100)), '% מחודש רגיל · נמכר ', num(Math.round(last.sold / 100)), '% מהקיבולת · הכנסות ', money(last.rev), ' · עלויות ', money(last.cost), ' · תוצאה ', money(last.res), last.missed ? ' · חשבון שלא שולם' : '') : null,
        yv.buys.length ? h('p', { class: 'note' }, 'הרחבות אחרונות: ', yv.buys.map((b) => 'ביקוש כשהורחב ' + num(Math.round(b.d / 100)) + '%' + (b.after != null ? ', שנה אחרי ' + num(Math.round(b.after / 100)) + '%' : '')).join(' · ')) : null,
        h('h3', null, 'קרן הרזרבה'),
        h('p', null, 'שווי בשקלים: ', money(yv.fund.value), ' (נעול ', money(yv.fund.locked), ') · הכלל: ', money(yv.fund.need), yv.fund.ok ? ' · הכלל מתקיים' : ' · הקרן מתחת לכלל'),
        h('div', { class: 'acts' }, btn('cy-dep', 'להפקיד לקרן', cn.deposit, { what: 'deposit', n: 1 }, cn.whyDeposit), btn('cy-dep3', 'להפקיד שלוש מנות', cn.deposit, { what: 'deposit', n: 3 }, cn.whyDeposit), btn('cy-wd', 'למשוך מהקרן', cn.withdraw, { what: 'withdraw', share: 10000 }, cn.whyWithdraw)),
        h('h3', null, 'קיבולת ומבנה עלויות'),
        h('div', { class: 'acts' }, btn('cy-buy', 'להרחיב צעד', cn.buy, { what: 'buy', n: 1 }, cn.whyBuy), btn('cy-sell', 'למכור צעד', cn.sell, { what: 'sell', n: 1 }, cn.whySell), btn('cy-prem', yv.prem === 'lease' ? 'לעבור לשכירות לפי שימוש' : 'לעבור לשכירות קבועה', cn.prem, { what: 'struct', which: 'prem' }, cn.whyPrem), btn('cy-lab', yv.lab === 'staff' ? 'לעבור לקבלני משנה' : 'לעבור לעובדים קבועים', cn.lab, { what: 'struct', which: 'lab' }, cn.whyLab)),
        h('h3', null, 'מכירה עתידית'),
        h('p', null, yv.contract ? 'פתוחה: עוד ' + num(yv.contract.left) + ' חודשים, כמות קבועה במחיר נמוך ב־' + num(Math.round(yv.contract.discBp / 100)) + '%' : 'אין'),
        h('div', { class: 'acts' }, btn('cy-fw6', 'למכור קדימה לחצי שנה', cn.fw6, { what: 'forward', n: 6 }, cn.whyFw), btn('cy-fw12', 'למכור קדימה לשנה', cn.fw12, { what: 'forward', n: 12 }, cn.whyFw), btn('cy-close', 'לסגור את הקו', cn.close, { what: 'close' }, cn.whyClose)),
        yv.phase.phase > 0 || yv.phase.downs > 0 || yv.result !== 0 ? h('p', { class: 'note' }, 'ספירה: ', yv.phase.phase > 0 ? 'שנה רעה בעיצומה, ' + num(yv.phase.phase) + ' חודשים' : 'שנים רעות שעברו: ' + num(yv.phase.downs), ' · התוצאה עד עכשיו, אחרי הפתיחה, העלויות והעמלות: ', money(yv.result), '.') : null) : null));
  }
  if (bv.hd && bv.hd.on) {                                              // [ch19] chapter 19: the centre — the holding company, its entities, the cash between them, the buffer and the treasury
    const hv = bv.hd, why = why0(ready), cn = hv.can, last = hv.last, btn = (k, label, ok, spec, wy) => h('button', { k, class: 'ls-link', disabledWhy: why || (ok ? null : wy), act: ready && ok ? () => ctx.propose('hd-set', spec) : null }, label + '…');
    out.push(h('section', { class: 'ls-panel ls-hd', 'aria-labelledby': 'lsHdH', id: 'lsHd' },
      h('h2', { id: 'lsHdH' }, 'מרכז'),
      h('p', null, hv.closed ? 'חברת האחזקות נסגרה' : hv.live ? 'חברת אחזקות · ' + HD_MODE[hv.mode] + ' · כרית של ' + num(hv.bufM) + ' חודשי עלויות בכל ישות' : 'עוד אין חברת אחזקות'),
      h('p', { class: 'note' }, 'חברה אחת בסינגפור מחזיקה סניפים במדינות אחרות, כל אחד עם חשבון ומטבע משלו. מעבירים כסף בין הישויות רק מסיבה עסקית, ובכל העברה יש עמלה והמרה. אין כאן ייעוץ ואין דרך לעקוף מס.'),
      !hv.live && !hv.closed ? h('div', null, h('h3', null, 'להקים חברה'), hv.sheets.setup.length ? h('ul', { class: 'ls-lines' }, hv.sheets.setup.map((t) => h('li', null, t))) : h('p', null, cn.whySetup), h('div', { class: 'acts' }, btn('hd-setup', 'להקים חברת אחזקות', cn.setup, { what: 'setup' }, cn.whySetup))) : null,
      hv.live ? h('div', null,
        h('h3', null, 'המזומן של הקבוצה'),
        h('p', null, 'בשקלים לפי השער של היום: ', money(hv.total), ' · עלויות של חודש: ', money(hv.cost), ' · עלות קבועה של החברה: ', money(hv.fixed), ' בחודש', hv.limit !== 'normal' ? ' · ' + HD_LIMIT[hv.limit] : '', hv.frozen ? ' · בדיקה של הבנק: העברות מוקפאות' : ''),
        last ? h('p', null, 'החודש האחרון — הכנסות ', money(last.rev), ' · תוצאה ', money(last.op), last.covers ? ' · היה חוסר בישות' : '', last.idleOk ? '' : ' · יש מזומן פנוי רב') : h('p', null, 'עוד אין חודש מלא.'),
        hv.ents.map((e) => h('div', { class: 'ls-hd-ent', key: e.id },
          h('h3', null, e.name, ' · ', e.curName),
          e.open ? h('p', null, 'מזומן ', num(Math.round(e.cash / 100)), ' ', e.cur, ' (שווה ', money(e.ils), ') · כרית ', num(Math.round(e.buf / 100)), ' ', e.cur, e.below ? ' · מתחת לכרית' : '', e.owed > 0 ? ' · חשבון שלא שולם' : '') : h('p', null, 'לא פעיל'),
          e.open ? h('div', { class: 'acts' }, btn('hd-cap-' + e.id, 'להזרים חודש של עלויות', e.can.cap, { what: 'cap', e: e.id, n: 1 }, e.can.whyCap), btn('hd-div-' + e.id, e.id === 'sg' ? 'דיבידנד הביתה' : 'דיבידנד לחברה בסינגפור', e.can.div, { what: 'div', e: e.id, share: 10000 }, e.can.whyDiv), btn('hd-back-' + e.id, 'להחזיר הון', e.can.back, { what: 'back', e: e.id, share: 10000 }, 'אין הון להחזיר'),
            e.id !== 'sg' ? btn('hd-loan-' + e.id, 'הלוואה מהחברה בסינגפור', true, { what: 'loan', e: 'sg', to: e.id, n: 1 }, '') : null) : (e.id !== 'sg' ? h('div', { class: 'acts' }, btn('hd-sub-' + e.id, 'לפתוח את ' + e.name, e.can.sub, { what: 'sub', e: e.id }, e.can.whySub)) : null))),
        hv.loans.length ? h('div', null, h('h3', null, 'הלוואות בין החברות'), hv.loans.map((l) => h('p', { key: l.id }, l.aName, ' ← ', l.bName, ': ', money(l.p), ' ', btn('hd-repay-' + l.id, 'להחזיר', true, { what: 'repay', id: l.id, share: 10000 }, '')))) : null,
        h('div', { class: 'acts' }, btn('hd-mode', hv.mode === 'dep' ? 'לעבור למסגרת אשראי' : 'לחזור לפיקדונות', cn.mode, { what: 'mode' }, cn.whyMode), btn('hd-close', 'לסגור את החברה', cn.close, { what: 'close' }, 'אי אפשר לסגור עכשיו')),
        hv.count.run > 0 || hv.count.alt > 0 || hv.result !== 0 ? h('p', { class: 'note' }, 'ספירה: ', num(Math.max(hv.count.run, hv.count.alt)), ' מתוך ', num(hv.count.need), ' חודשים ברצף · התוצאה עד עכשיו, אחרי הקמה, עמלות ומס: ', money(hv.result), '.') : null) : null));
  }
  if (bv.lg && bv.lg.on) out.push(renderLegacy(ctx, bv.lg, ready));      // [ch22] chapter 22: handing on and giving — mentoring, the fund, continuity, the shop
  if (bv.rm && bv.rm.on) {                                              // [ch20] chapter 20: a remote team — the desk, the agency or direct hires, the handover, the overlap hours, the rupee
    const rv = bv.rm, why = why0(ready), cn = rv.can, last = rv.last, btn = (k, label, ok, what, wy) => h('button', { k, class: 'ls-link', disabledWhy: why || (ok ? null : wy), act: ready && ok ? () => ctx.propose('rm-set', { what }) : null }, label + '…');
    out.push(h('section', { class: 'ls-panel ls-rm', 'aria-labelledby': 'lsRmH', id: 'lsRm' },
      h('h2', { id: 'lsRmH' }, 'צוות רחוק'),
      h('p', null, rv.closed ? 'הצוות הרחוק נסגר' : rv.live ? 'צוות רחוק · ' + RM_MODEL[rv.model] : 'עוד אין צוות רחוק', ' · ', rmInr(rv.rate)),
      h('p', { class: 'note' }, 'עבודה שנעשית באזור זמן אחר. הסוכנות עולה מרווח ופוטרת מחובות מעסיק; העסקה ישירה עולה פחות ודורשת הודעה מראש. מסמך מסירה קונה זמן, והחפיפה קובעת כמה בלוקים הצוות לוקח מהחודש.'),
      !rv.live && !rv.closed ? h('div', null, h('h3', null, 'לפתוח צוות'), rv.sheets.openAg.length ? h('ul', { class: 'ls-lines' }, rv.sheets.openAg.map((t) => h('li', null, t))) : h('p', null, cn.why),
        h('div', { class: 'acts' }, h('button', { k: 'rm-open-ag', disabledWhy: why || (cn.open ? null : cn.why), act: ready && cn.open ? () => ctx.propose('rm-open', { model: 'ag' }) : null }, 'לפתוח דרך סוכנות…'), h('button', { k: 'rm-open-di', disabledWhy: why || (cn.open ? null : cn.why), act: ready && cn.open ? () => ctx.propose('rm-open', { model: 'di' }) : null }, 'לפתוח בהעסקה ישירה…'))) : null,
      rv.live ? h('div', null,
        h('h3', null, 'הצוות'),
        h('p', null, num(rv.n), ' אנשים · ', RM_OV[rv.ov], rv.ovN !== rv.ov ? ' (עובר ל' + RM_OV[rv.ovN] + ' בחודש הבא)' : '', ' · לוקח ', num(rv.blocks), rv.blocks === 1 ? ' בלוק' : ' בלוקים', ' בחודש', rv.given < rv.blocks ? ' · החודש אין מספיק בלוקים פנויים, והחפיפה קצרה מהצריך' : '', rv.lead.dip ? ' · ראש הצוות עזב, והמחליף עוד לא מוכן' : '', rv.owed > 0 ? ' · הודעה מראש שעוד לא שולמה ' + money(rv.owed) : ''),
        last ? h('p', null, 'החודש האחרון — נמכרו ', num(Math.floor(last.sold / 100)), ' יחידות מתוך ', num(Math.floor(last.prod / 100)), ' שנעשו · עבודה חוזרת ', rmPc(last.err), ' · מכירות ', money(last.R), ' · תוצאה ', money(last.op), ' (', rmPc(last.margin), ' מהמכירות)', last.fail ? ' · מפרט שהובן אחרת' : '', last.fest ? ' · שבוע חג' : '') : h('p', null, 'עוד אין חודש מלא.'),
        rv.flt ? h('p', { class: 'note' }, 'כסף שמוחזק ברופי: ', rmInrN(rv.flt.sen), ' (שווה ', money(rv.flt.ils), ')') : null,
        h('div', { class: 'acts' }, btn('rm-hire', 'להוסיף איש צוות', cn.hire, 'hire', cn.whyHire), btn('rm-cut', 'לשחרר איש צוות', cn.cut, 'cut', cn.whyCut)),
        h('h3', null, 'מסירה וחפיפה'),
        h('p', null, rv.doc >= 2 ? 'תהליך מלא בתוקף' : rv.doc === 1 ? 'מסמך מסירה בתוקף' : rv.docs[1] != null ? 'מסמך המסירה נכתב, וההשפעה עוד לא התחילה' : 'אין מסמך מסירה'),
        h('div', { class: 'acts' }, rv.docs[1] == null ? btn('rm-doc1', 'לכתוב מסמך מסירה', cn.doc1, 'doc1', cn.whyDoc1) : null, rv.docs[1] != null && rv.docs[2] == null ? btn('rm-doc2', 'לכתוב תהליך מלא', cn.doc2, 'doc2', cn.whyDoc2) : null, btn('rm-ov', rv.ovN === 'wide' ? 'לעבור לחפיפה קצרה' : 'לעבור לחפיפה רחבה', cn.ov, rv.ovN === 'wide' ? 'narrow' : 'wide', 'כבר ההסדר'), btn('rm-close', 'לסגור את הצוות', cn.close, 'close', 'אין צוות')),
        rv.count.run > 0 || rv.count.alt > 0 || rv.result !== 0 ? h('p', { class: 'note' }, 'ספירה: ', num(Math.max(rv.count.run, rv.count.alt)), ' מתוך ', num(rv.count.need), ' חודשים ברצף · התוצאה עד עכשיו, אחרי הקמה, שכר, עמלות ומס: ', money(rv.result), '.') : null) : null));
  }
  if (bv.ql && bv.ql.on) {                                              // [ch18] chapter 18: quality — the line from Japan, the supplier, the returns, the reputation and the quality-control investment
    const qv = bv.ql, why = why0(ready), cn = qv.can, last = qv.last, btn = (k, label, ok, what, wy) => h('button', { k, class: 'ls-link', disabledWhy: why || (ok ? null : wy), act: ready && ok ? () => ctx.propose('ql-set', { what }) : null }, label + '…');
    out.push(h('section', { class: 'ls-panel ls-ql', 'aria-labelledby': 'lsQlH', id: 'lsQl' },
      h('h2', { id: 'lsQlH' }, 'איכות'),
      h('p', null, qv.closed ? 'הקו היפני נסגר' : qv.live ? 'קו יפני' : 'עוד אין קו יפני', ' · ', qlYen(qv.rate)),
      h('p', { class: 'note' }, 'הסחורה נקנית ביפן ומשולמת במטבע יפני. ספק זול חוסך במחיר וגורם להחזרות; ספק בחוזה ארוך עולה יותר ומחזיר פחות. המוניטין עולה לאט ויורד מהר, והוא משפיע על המחיר ועל הביקוש.'),
      !qv.live && !qv.closed ? h('div', null, h('h3', null, 'לפתוח קו'), qv.sheets.open.length ? h('ul', { class: 'ls-lines' }, qv.sheets.open.map((t) => h('li', null, t))) : h('p', null, cn.why), h('div', { class: 'acts' }, h('button', { k: 'ql-open', disabledWhy: why || (cn.open ? null : cn.why), act: ready && cn.open ? () => ctx.propose('ql-open', {}) : null }, 'לפתוח קו…'))) : null,
      qv.live ? h('div', null,
        h('h3', null, 'מוניטין'),
        h('p', null, num(Math.round(qv.rep / 100)), ' מתוך 100 · מחיר ', qlPc(qv.repPrice), ' מהרגיל · ביקוש ', qlPc(qv.repDemand), ' מהרגיל'),
        last ? h('p', null, 'החודש האחרון — מכירות ', money(last.R), ' · רווח תפעולי ', money(last.op), ' (', qlPc(last.margin), ' מהמכירות) · פגמים שהגיעו ללקוחות ', qlPc(last.d), ' · החזרות ואחריות ', money(last.ret + last.warr - last.cred), last.late ? ' · משלוח התעכב' : '', last.short ? ' · כמות מתחת להתחייבות' : '') : h('p', null, 'עוד אין חודש מלא.'),
        h('h3', null, 'ספק'),
        h('p', null, QL_SRC[qv.src], qv.ct ? ' · עוד ' + num(qv.ct.left) + ' חודשים' + (qv.ct.onboard ? ' · חודשי היכרות' : '') + ' · ערבות ' + qlYn(qv.ct.sen) + ' (שווה ' + money(qv.ct.ils) + ')' : ''),
        h('div', { class: 'acts' }, btn('ql-lt', qv.can.renew ? 'לחדש את החוזה' : 'לחתום חוזה ארוך', cn.lt, 'lt', cn.whyLt), qv.ct ? btn('ql-leave', 'לצאת מהחוזה', cn.leave, 'leave', 'אין חוזה') : null),
        h('h3', null, 'בדיקת איכות'),
        h('p', null, qv.inv ? (qv.inv.matured ? 'פועלת, וההשפעה כבר מורגשת' : 'פועלת · ' + num(qv.inv.run) + ' מתוך ' + num(qv.inv.lag) + ' חודשים עד שההשפעה מורגשת') : 'לא פועלת'),
        h('div', { class: 'acts' }, qv.inv ? btn('ql-invstop', 'להפסיק בדיקת איכות', true, 'invstop') : btn('ql-inv', 'להתחיל בדיקת איכות', cn.inv, 'inv', cn.whyInv), btn('ql-close', 'לסגור את הקו', cn.close, 'close', 'אין קו')),
        qv.count.run > 0 || qv.count.alt > 0 || qv.result !== 0 ? h('p', { class: 'note' }, 'ספירה: ', num(Math.max(qv.count.run, qv.count.alt)), ' מתוך ', num(qv.count.need), ' חודשים ברצף · התוצאה עד עכשיו, אחרי הקמה, עמלות ומס: ', money(qv.result), '.') : null) : null));
  }
  if (bv.vo && bv.vo.on) {                                              // [ch17] chapter 17: a volatile market — the branch, its price list against the index, the local money, the limit on sending it home, the deposit, and the two profits
    const vv = bv.vo, why = why0(ready), cn = vv.can, L0 = vv.limit, last = vv.last, go = (what, value) => (ready ? () => ctx.propose('vo-set', { what, value }) : null), btn = (k, label, ok, what, value, wy) => h('button', { k, class: 'ls-link', disabledWhy: why || (ok ? null : wy), act: ready && ok ? () => ctx.propose('vo-set', { what, value }) : null }, label + '…');
    out.push(h('section', { class: 'ls-panel ls-vo', 'aria-labelledby': 'lsVoH', id: 'lsVo' },
      h('h2', { id: 'lsVoH' }, 'שוק תנודתי'),
      h('p', null, vv.sold ? 'הסניף בברזיל נמכר' : vv.live ? 'סניף בברזיל' : 'עוד אין סניף בברזיל', ' · ', voRate(vv.rate), ' · המחירים עלו החודש ב־', voPc(vv.infl)),
      h('p', { class: 'note' }, 'המכירות והעלויות בריאלים. מחירון שלא מעדכנים נשחק, ריאלים שעומדים קונים פחות מחודש לחודש, וכל העברה לישראל עוברת תקרה, עמלה ומס.'),
      !vv.live && !vv.sold ? h('div', null, h('h3', null, 'לפתוח סניף'), vv.sheets.open ? h('ul', { class: 'ls-lines' }, vv.sheets.open.map((t) => h('li', null, t))) : h('p', null, cn.why), h('div', { class: 'acts' }, h('button', { k: 'vo-open', disabledWhy: why || (cn.open ? null : cn.why), act: ready && cn.open ? () => ctx.propose('vo-open', {}) : null }, 'לפתוח סניף…'))) : null,
      vv.live ? h('div', null,
        h('h3', null, 'שני רווחים'),
        last ? h('p', null, 'החודש האחרון — רווח נקוב ', money(last.nomIls), ' · רווח ריאלי ', money(last.realIls), ' · מרווח ריאלי ', voPc(last.margin), '. הנקוב הוא מה שהספרים אומרים; הריאלי אחרי מה שהאינפלציה לקחה מכסף שעמד.') : h('p', null, 'עוד אין חודש מלא.'),
        vv.trailing.n > 1 ? h('p', { class: 'note' }, 'ב־', num(vv.trailing.n), ' החודשים האחרונים: נקוב ', money(vv.trailing.nom), ' · ריאלי ', money(vv.trailing.real)) : null,
        h('h3', null, 'מחירון'),
        h('p', null, 'המחירון עומד על ', voPc(vv.rp), ' מהמדד (100% = מרווח כמו בפתיחה) · עודכן לפני ', num(vv.plAgo), ' חודשים'),
        h('div', { class: 'acts' }, btn('vo-cpi', 'לעדכן לפי המדד', cn.cpi, 'reprice', 'cpi', cn.whyPrice), btn('vo-plus', 'לעדכן מעל המדד', cn.plus, 'reprice', 'plus', cn.whyPrice)),
        h('h3', null, 'לקוח מקומי'),
        vv.ct ? h('p', null, VO_CT[vv.ct.kind], ' · עוד ', num(vv.ct.left), ' חודשים') : h('div', { class: 'acts' }, btn('vo-fixed', 'חוזה במחיר קבוע', cn.fixed, 'contract', 'fixed', cn.whyCt), btn('vo-linked', 'חוזה צמוד למדד', cn.linked, 'contract', 'linked', cn.whyCt)),
        h('h3', null, 'הכסף בסניף'),
        h('p', null, 'במזומן ', voBrl(vv.cash.brl), ' (שווים ', money(vv.cash.ils), ')', vv.dep ? ' · בהפקדה צמודה ' + voBrl(vv.dep.brl) + ' (שווים ' + money(vv.dep.ils) + ')' + (vv.dep.left > 0 ? ', משיכה בלי קנס בעוד ' + vv.dep.left + ' חודשים' : ', אפשר למשוך בלי קנס') : '', ' · הועבר הביתה עד עכשיו ', money(vv.sent)),
        h('p', null, VO_LIMIT[L0.state], ' · נשאר החודש להעברה ', money(L0.left), ' מתוך ', money(L0.gross), L0.notice ? ' · הודעה לחודש הבא: ' + (L0.notice.kind === 'freeze' ? 'העברות מוקפאות' : 'תקרה מצומצמת') : ''),
        h('div', { class: 'acts' }, btn('vo-rep-a', 'להעביר הביתה רבע', cn.repA, 'rep', 'a', cn.whyRep), btn('vo-rep-b', 'להעביר הביתה חצי', cn.repB, 'rep', 'b', cn.whyRep), btn('vo-rep-all', 'להעביר הביתה הכול', cn.repAll, 'rep', 'all', cn.whyRep)),
        h('div', { class: 'acts' }, btn('vo-dep-a', 'להפקיד רבע', cn.depA, 'dep', 'a', 'אין ריאלים במזומן'), btn('vo-dep-b', 'להפקיד חצי', cn.depB, 'dep', 'b', 'אין ריאלים במזומן'), btn('vo-dep-all', 'להפקיד הכול', cn.depAll, 'dep', 'all', 'אין ריאלים במזומן'), vv.dep ? btn('vo-wdr', 'למשוך מההפקדה', cn.wdr, 'wdr', null, 'אין הפקדה') : null),
        h('div', { class: 'acts' }, btn('vo-inj-a', 'להעביר לסניף חצי חודש', cn.injA, 'inject', 'a', cn.whyInj), btn('vo-inj-b', 'להעביר לסניף חודש', cn.injB, 'inject', 'b', cn.whyInj)),
        h('div', { class: 'acts' }, [0, 2500, 5000].map((b) => h('button', { k: 'vo-sweep-' + b, class: 'ls-link', disabledWhy: why, act: vv.sweep === b ? null : go('sweep', b) }, (b ? 'כל חודש הביתה ' + voPc(b) : 'בלי העברה קבועה') + (vv.sweep === b ? ' (עכשיו)' : '') + '…'))),
        h('div', { class: 'acts' }, btn('vo-usd', vv.usd ? 'לחזור לתשלום לספק בריאלים' : 'תשלום לספק לפי הדולר', true, 'usd', vv.usd ? 0 : 1), btn('vo-parc', vv.parc ? 'להפסיק תשלומים ללקוחות' : 'לאפשר תשלומים ללקוחות', true, 'parc', vv.parc ? 0 : 1)),
        h('div', { class: 'acts' }, btn('vo-exit', 'למכור את הסניף', cn.exit, 'exit', null, 'אין סניף')),
        vv.count.run > 0 || vv.count.alt > 0 || vv.result !== 0 ? h('p', { class: 'note' }, 'ספירה: ', num(Math.max(vv.count.run, vv.count.alt)), ' מתוך ', num(vv.count.need), ' חודשים ברצף של רווח ריאלי חיובי · הועבר בשרשרת ', money(vv.count.rep), ' מתוך ', money(vv.count.repNeed), ' · התוצאה עד עכשיו, אחרי הקמה, עמלות ומס: ', money(vv.result), '.') : null) : null));
  }
  if (bv.fr && bv.fr.on) {                                              // [ch14] chapter 14: a name that is someone else's — the offer, the unit's standards and audits, the renewal, the operator of the player's own concept, the dirham
    const fv = bv.fr, why = why0(ready), un = fv.unit, op = fv.oper, act = (n, args) => (ready ? () => ctx.propose(n, args) : null), of = fv.offer;
    out.push(h('section', { class: 'ls-panel ls-fr', 'aria-labelledby': 'lsFrH', id: 'lsFr' },
      h('h2', { id: 'lsFrH' }, 'זיכיון'),
      h('p', null, fv.phaseText, ' · הדירהם ', fv.rateText, fv.moved < 0 ? ' · ירד לאחרונה מול השקל' : fv.moved > 0 ? ' · עלה לאחרונה מול השקל' : null),
      h('p', { class: 'note' }, 'הדירהם צמוד לדולר: 3.67 דירהם לדולר, תמיד. לכן מחיר בדולרים הוא מספר קבוע של דירהם. מול השקל הוא זז כמו הדולר.'),
      un ? h('div', null, h('h3', null, 'היחידה: ', un.name), h('p', null, FR_SIZE[un.size], ' · ', FR_TERR[un.terr], ' · חודש ', num(un.k), ' מתוך ', num(un.term), ' · תמלוגים ', frPc(un.royBp), ' ומס שיווק ', frPc(un.levyBp), un.hit ? ' · נפתחה יחידה אחרת של המותג קרוב' : null),
        h('p', null, 'ספירה: ', num(fv.count.run), ' מתוך ', num(fv.count.need), ' חודשים ברצף · ביקורות שנעברו ', num(fv.count.pass), ', שנכשלו ', num(fv.count.fail), un.last ? ' · חודש אחרון: ' : null, un.last ? money(un.last.net) : null),
        h('div', { class: 'acts' }, ['full', 'lean'].map((m) => h('button', { k: 'fr-std-' + m, disabledWhy: why, act: un.std === m ? null : act('fr-set', { what: 'std', value: m }) }, FR_STD[m] + (un.std === m ? ' (עכשיו)' : '') + '…'))),
        un.ren ? h('div', { class: 'acts' }, h('button', { k: 'fr-renew', disabledWhy: why, act: act('fr-set', { what: 'renew' }) }, 'לחדש את ההסכם…')) : null,
        h('div', { class: 'acts' }, h('button', { k: 'fr-leave', class: 'ls-link', disabledWhy: why, act: act('fr-set', { what: 'leave' }) }, 'לצאת מההסכם…')),
        un.fin > 0 ? h('p', { class: 'note' }, 'עוד לתשלום לבעל המותג, על דמי הכניסה: ', money(un.fin), '.') : null) : null,
      of && !un ? h('div', null, h('h3', null, 'הצעה: ', of.name), h('p', null, 'סחורה מהספקים של המותג (', of.up, ') · תמלוגים ', frPc(of.royBp), ' · מס שיווק ', frPc(of.levyBp), ' · ', num(of.term), ' חודשים'),
        h('ul', { class: 'ls-lines' }, of.variants.map((v) => h('li', null, FR_SIZE[v.size], ' · ', FR_TERR[v.terr], v.fin ? ' · עם מימון מבעל המותג' : ' · משלמים מראש',
          h('button', { k: 'fr-sign-' + v.size + v.terr[0] + (v.fin ? 'f' : 'n'), class: 'ls-link', disabledWhy: why || v.why, act: ready && !v.why ? () => ctx.propose('fr-sign', { n: of.n, size: v.size, terr: v.terr, fin: v.fin }) : null }, ' לפרט ולחתום…')))),
        h('div', { class: 'acts' }, h('button', { k: 'fr-skip', class: 'ls-link', disabledWhy: why, act: act('fr-set', { what: 'skip' }) }, 'לוותר על ההצעה…'))) : null,
      op ? h('div', null, h('h3', null, 'הרעיון שלך אצל מפעיל'), h('p', null, op.name, ' · חודש ', num(op.k), ' מתוך ', num(op.term), ' · תמלוגים בזמן ברצף: ', num(op.run), op.late > 0 ? ' · איחור: ' + op.late + ' חודשים ברצף' : null, op.hint ? ' · ' + op.hint : ' · על המפעיל עוד לא נבדקו הפניות'),
        h('div', { class: 'acts' }, h('button', { k: 'fr-audit', disabledWhy: why || op.audWhy, act: ready && !op.audWhy ? () => ctx.propose('fr-lic', { what: 'audit' }) : null }, 'ביקורת על המפעיל…'), h('button', { k: 'fr-opend', class: 'ls-link', disabledWhy: why, act: act('fr-lic', { what: 'end' }) }, 'לסיים עם המפעיל…'))) : null,
      fv.op ? h('div', null, h('h3', null, 'מפעיל מבקש את הרעיון'), h('p', null, fv.op.hint ? fv.op.hint : 'על המפעיל לא ידוע כמעט כלום.', !fv.op.hasBiz ? ' · רעיון אפשר לתת רק לעסק שקיים' : null),
        h('div', { class: 'acts' }, !fv.op.checked ? h('button', { k: 'fr-check', disabledWhy: why || fv.op.checkWhy, act: ready && !fv.op.checkWhy ? () => ctx.propose('fr-lic', { what: 'check' }) : null }, 'לבדוק הפניות…') : null,
          ...fv.op.variants.map((v) => h('button', { k: 'fr-lic-' + v.size, disabledWhy: why || v.why, act: ready && !v.why ? () => ctx.propose('fr-lic', { what: 'sign', size: v.size }) : null }, 'לתת ' + (v.size === 'a' ? 'ליחידה קטנה' : 'לסניף מלא') + '…')),
          h('button', { k: 'fr-opskip', class: 'ls-link', disabledWhy: why, act: act('fr-lic', { what: 'skip' }) }, 'לוותר על המפעיל…'))) : null,
      fv.count.run > 0 || fv.count.alt > 0 || fv.result !== 0 ? h('p', { class: 'note' }, 'התוצאה של הזיכיון עד עכשיו, אחרי דמי כניסה, תמלוגים, מס שיווק, קנסות, עמלות ומס: ', money(fv.result), '.') : null));
  }
  if (bv.recession && bv.recession.on) {                                 // [ch11] chapter 11: a hard year — the line before it is needed, a request to wait, the shop's worker, a layoff
    const rv = bv.recession, why = why0(ready), ln = rv.line;
    out.push(h('section', { class: 'ls-panel ls-recession', 'aria-labelledby': 'lsRcH', id: 'lsRecession' },
      h('h2', { id: 'lsRcH' }, 'שנה קשה'),
      h('p', null, rv.phaseText, rv.phase === 'soon' ? [' · עוד ', num(rv.monthsToStart), ' חודשים'] : rv.phase === 'down' ? [' · חודש ', num(rv.monthIn), ' מתוך ', num(rv.len)] : null, rv.tight ? ' · הבנק מצמצם' : null, ' · פריים ', num(Math.round(rv.prime) / 100), '%'),
      rv.lay && rv.lay.hit ? h('p', { class: 'note', id: 'lsRcLay' }, 'התפקיד נסגר בקיצוצים של המקום. פיצויים של ', money(rv.lay.sev), rv.lay.searching ? ' נכנסו, והחיפוש אחר העבודה הבאה נמשך.' : ' נכנסו.') : rv.lay ? h('p', { class: 'note' }, 'היה סבב קיצוצים במקום העבודה, והתפקיד נשאר.') : null,
      ln ? h('p', null, h('b', null, ln.name), ' · משיכה ', money(ln.used), ' מתוך ', money(ln.limit), ln.canCancel ? h('button', { k: 'rec-line-end', class: 'ls-link', disabledWhy: why, act: ready ? () => ctx.propose('rec-line-end', {}) : null }, 'לסגור…') : null) : null,
      rv.lineOffers.length ? h('div', null, h('h3', null, 'מסגרת אשראי מחויבת'), h('p', { class: 'note' }, rv.lineOffers[0].lines[1], ' ', rv.lineOffers[0].lines[2]),
        h('div', { class: 'acts' }, rv.lineOffers.map((o) => h('button', { k: 'rec-line-' + o.size, disabledWhy: why || o.why, act: ready && !o.why ? () => ctx.propose('rec-line', { size: o.size }) : null }, o.name + ' · ' + L.money.fmt(o.limit) + '…')))) : null,
      rv.targets.length ? h('div', null, h('h3', null, 'לבקש להמתין'), h('ul', { class: 'ls-lines' }, rv.targets.map((t) => h('li', { 'data-target': t.id }, t.label, ' · ', money(t.base), ' בחודש',
        t.asked ? ' · ' + ({ no: 'לא הסכימו', half: 'הסכימו לחלק', full: 'הסכימו' })[t.tier] : t.can ? h('button', { k: 'rec-ask-' + t.id, class: 'ls-link', disabledWhy: why, act: ready ? () => ctx.propose('rec-ask', { id: t.id }) : null }, ' לפנות…') : [' · ', t.why])))) : null,
      rv.staff ? h('div', null, h('h3', null, 'העובד בחנות'), rv.staff.have ? h('p', null, rv.staff.have === 'hours' ? 'המשמרות מקוצרות בהסכמה' : 'העבודה של העובד הסתיימה', rv.staff.back ? ' · חזר' : '') : null,
        h('div', { class: 'acts' }, rv.staff.options.map((o) => h('button', { k: 'rec-staff-' + o.mode, disabledWhy: why || o.why, act: ready && !o.why ? () => ctx.propose('rec-staff', { mode: o.mode }) : null }, o.name + '…')))) : null,
      rv.owed > 0 ? h('p', { class: 'note' }, 'דחיות שעוד צריך להחזיר: ', money(rv.owed), ' (בלי התוספת)') : null));
  }
  if (bv.partnership) {                                                  // chapter 4: the partnership — the sheet to sign, the quarter's decision, a dispute, the exit
    const pv = bv.partnership, a = pv.active, MODE = { shop: 'שותפות בחנות', venture: 'מיזם משותף' };
    for (const pr of pv.proposals) out.push(h('section', { class: 'ls-panel ls-ptn', 'aria-labelledby': 'lsPtnH' + pr.id, 'data-ptn': pr.id },
      h('h2', { id: 'lsPtnH' + pr.id }, 'הצעה לחתימה: ', pr.written ? 'הנוסח הכתוב' : 'הנוסח בלחיצת יד'),
      h('ul', { class: 'ls-ptn-lines' }, pr.lines.map((x) => h('li', null, rich(x)))),
      h('div', { class: 'acts' },
        h('button', { k: 'ptn-sign', class: 'ls-ptn-sign', disabledWhy: ready ? null : 'אפשר לחתום כשהלוח מוכן.', act: ready ? () => ctx.propose('partner-sign', { id: pr.id }) : null }, 'לחתום…'))));
    if (a) out.push(h('section', { class: 'ls-panel ls-ptn', 'aria-labelledby': 'lsPtnAH', id: 'lsPtn' },
      h('h2', { id: 'lsPtnAH' }, MODE[a.mode], ': ', rich(a.who)),
      h('p', null, a.written ? 'הסכם כתוב' : 'לחיצת יד, בלי נייר', ' · ', num(a.months), ' חודשים · חלק השותף ', num(Math.round(a.shareBp / 100)), '%',
        a.notice ? ' · הודעה מראש ' + a.notice + ' חודשים' : ''),
      a.ending ? h('p', { class: 'note' }, 'ההודעה מראש נמסרה. השותפות נסגרת בסופה, והחישוב לפי הסעיף.') : null,
      a.dec ? h('div', { class: 'ls-ptn-dec' },
        h('p', null, 'ההחלטה של הרבעון: מה עושים עם הרווח שנשאר?'),
        h('div', { class: 'acts' }, ['distribute', 'reinvest', 'pass'].map((o) => h('button', { k: 'ptn-dec-' + o, disabledWhy: ready ? null : 'אפשר להחליט כשהלוח מוכן.', act: ready ? () => ctx.propose('partner-decide', { id: a.id, option: o }) : null }, { distribute: 'לחלק', reinvest: 'להשקיע בחזרה', pass: 'להשאיר לשותף' }[o] + '…')))) : null,
      a.dispute ? h('div', { class: 'ls-ptn-dis' },
        h('p', null, 'יש מחלוקת פתוחה. כדאי לסגור אותה לפני הרבעון הבא.'),
        h('div', { class: 'acts' }, [a.written ? 'mediate' : null, 'concede'].filter(Boolean).map((o) => h('button', { k: 'ptn-res-' + o, disabledWhy: ready ? null : 'אפשר לסגור כשהלוח מוכן.', act: ready ? () => ctx.propose('partner-resolve', { id: a.id, how: o }) : null }, (o === 'mediate' ? 'לגשר' : 'להסכים לדעת השותף') + '…')))) : null,
      h('div', { class: 'acts' }, h('button', { k: 'ptn-exit', class: 'ls-link', disabledWhy: ready ? null : 'אפשר לצאת כשהלוח מוכן.', act: ready && !a.ending ? () => ctx.propose('partner-exit', { id: a.id }) : null }, 'לצאת מההסכם…'))));
  }
  if (bv.branch) {                                                       // chapter 6: the second branch — the owner's visits, the last month, closing it (labels ≤ 40)
    const b = bv.branch, VIS = ['בלי ביקורים', 'ביקור בחודש', 'שני ביקורים'];
    out.push(h('section', { class: 'ls-panel ls-br', 'aria-labelledby': 'lsBrH', id: 'lsBr', 'data-branch': b.id },
      h('h2', { id: 'lsBrH' }, rich(b.name), ' · ', b.siteName),
      h('p', null, num(b.months), ' חודשים · ', b.manager ? ['מנהל: ', rich(b.manager.name)] : 'בלי מנהל', ' · שכירות ', money(b.rent), ' בחודש', b.ramp ? ' · עוד בהתחלה, המחזור עולה' : ''),
      b.last ? h('p', null, 'החודש האחרון: מחזור ', money(b.last.rev), b.last.net >= 0 ? [', רווח ', money(b.last.net)] : [', הפסד ', money(-b.last.net)]) : null,
      b.rival ? h('p', { class: 'note' }, 'מתחרה חדש ליד הסניף: התשובה בכרטיס של החודש.') : null,
      h('div', { class: 'acts' }, VIS.map((t, n) => h('button', { k: 'br-visit-' + n, class: b.visit === n ? 'on' : '', 'aria-pressed': b.visit === n ? 'true' : 'false', disabledWhy: ready ? null : 'אפשר לשנות כשהלוח מוכן.', act: ready && b.visit !== n ? () => ctx.propose('branch-visit', { n }) : null }, t))),
      h('div', { class: 'acts' }, h('button', { k: 'br-close', class: 'ls-link', disabledWhy: ready ? null : 'אפשר לסגור כשהלוח מוכן.', act: ready ? () => ctx.propose('branch-close', { id: b.id }) : null }, 'לסגור את הסניף…'))));
  }
  for (const a of bv.assets.filter((x) => x.kind !== 'business')) out.push(h('section', { class: 'ls-panel ls-biz', 'data-asset': a.id },
    h('h2', null, g('אתה שותף|את שותפה|יש לך חלק'), ': ', rich(a.name)),
    h('p', null, 'החלק שלך שווה היום ', h('b', null, money(a.realisable)), ' (בספרים: ', money(a.book), ').')));
  out.push(h('section', { class: 'ls-panel ls-advq', 'aria-labelledby': 'lsAdvQH' },
    h('h2', { id: 'lsAdvQH' }, 'לא ברור מה לעשות?'),
    h('div', { class: 'acts' },
      h('button', { k: 'to-advisor', id: 'lsToAdvisor', act: () => ctx.go('advisor', 'lsH') }, '🧭 היועץ (נשארו ', num(bv.advisor.left), ')'),
      h('button', { k: 'to-help', id: 'lsToHelp', act: () => ctx.go('advisor', 'advHelpH') }, '❔ עזרה — חינם'))));
  return out;
}

const why0 = (ready) => (ready ? null : 'אפשר להחליט כשהלוח מוכן.');      // [ch8]
export function renderBoard(ctx) {
  const bv = L.game.boardView(ctx.st);
  return h('div', { class: 'ls-board' },
    h('div', { class: 'ls-board-main' }, h('div', { class: 'ls-ringwrap' }, ring(ctx, bv), centre(ctx, bv)),
      h('ul', { class: 'ls-legend-sq', 'aria-label': 'מקרא המשבצות' }, [...new Map(bv.squares.map((q) => [q.type, q])).values()].map((q) => h('li', null, h('span', { 'aria-hidden': 'true' }, SQUARE_ICON[q.type] + ' '), q.name)))),
    h('div', { class: 'ls-board-side' }, lastPanel(ctx, bv), sidePanels(ctx, bv)));
}
