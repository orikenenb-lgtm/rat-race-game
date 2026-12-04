// מסלול חיים — the board game assembled: the flow machine with the built scenes, every clock handler, and the board-level
// decisions. This is what a UI, the 3D layer and the text driver (tools/lifesim-play.mjs) talk to:
//   dispatch(state, action, {hooks})   one action through the state machine (flow.js) — the only way the game moves;
//                                      the story hook is installed by default (HOOKS below)
//   allowed(state)                     the action types the current state accepts
//   resume(state)                      after a load
//   boardView(state) / sceneView(state)   what to draw — pure functions of the saved state
//   advance(state, days, {hooks})      the clock with every handler installed (tools and tests; the game itself uses dispatch)
import { makeFlow } from './flow.js';
import * as clock from './clock.js';
import * as board from './board.js';
import { fmt } from './money.js';
import { netWorth, netWorthBook, realisable, ageYears } from './state.js';
import { CAL } from './content/calendar.js';
import { ECON, rulesOf } from './content/economy.js';
import { shop } from './scenes/shop.js';
import * as business from './sim/business.js';
import { view as simView } from './sim/month.js';
import * as story from './story.js';
import * as advisor from './advisor.js';
import { hashStr } from './rng.js';
import { chapterStatus } from './sim/goals.js';
import { goalsOf, chapterList, atEndOfBuilt } from './sim/chapters.js';
import { DESKS } from './scenes/desk.js';
import * as invest from './sim/invest.js';
import * as contracts from './sim/contracts.js';
import * as partnership from './sim/partnership.js';
import * as home from './sim/home.js';                                              // [ch7]
import * as xp from './sim/export.js';                                              // [ch8]
import * as sp from './sim/supply.js';                                              // [ch10]
import * as rec from './sim/recession.js';                                         // [ch11]
import * as lic from './sim/licence.js';                                           // [ch12]
import * as fx from './sim/fx.js';                                                 // [ch13]
import * as fr from './sim/franchise.js';                                       // [ch14]
import * as vo from './sim/volatile.js';                                    // [ch17]
import * as hd from './sim/holding.js';                                     // [ch19]
import * as cy from './sim/cycle.js';                                       // [ch21]
import * as ql from './sim/quality.js';                                     // [ch18]
import * as rm from './sim/remote.js';                                      // [ch20]
import * as lg from './sim/legacy22.js';                                    // [ch22]
import * as sc from './sim/scale.js';                                         // [ch15]
import * as cm from './sim/commercial.js';                                       // [ch16]
import * as fam from './sim/family.js';                                             // [ch9]
import * as FT from './content/family.js';                                          // [ch9]
import { OPTION_NAME, OPTION_LINE } from './content/partnership.js';
import * as staff from './sim/staff.js';                 // [ch5]
import * as branch from './sim/branch.js';               // [ch6]
import { DECISIONS as WORLD_DECISIONS } from './globe/decisions.js';
import { worldView } from './globe/model.js';

export const SCENES = Object.freeze({ shop, ...DESKS });                       // + the three desks of the first year (scenes/desk.js)
export const HANDLERS = Object.freeze({ ...shop.handlers, ...business.handlers, ...invest.handlers, ...contracts.handlers, ...partnership.handlers, ...staff.handlers, ...branch.handlers, ...xp.handlers, ...sp.handlers, ...fam.handlers, ...rec.handlers, ...lic.handlers, ...fx.handlers, ...fr.handlers, ...sc.handlers, ...cm.handlers, ...vo.handlers, ...ql.handlers, ...hd.handlers, ...cy.handlers, ...rm.handlers, ...lg.handlers });      // [ch8] [ch9] [ch10] [ch11] [ch12] [ch13] [ch14] [ch15] [ch16] [ch17] [ch18] [ch19] [ch21] [ch22]

/** Board-level decisions that need a confirmation (the same confirm → applying path as a scene decision). */
const BOARD_DECISIONS = {
  'close-business': {
    propose(st, args) {
      const q = business.closeQuote(st, args.id), a = business.businessOf(st, args.id);
      if (!q) return { ok: false, reason: 'no-business', text: 'אין עסק פעיל כזה.' };
      const lines = [`מכירת המלאי והציוד: ${fmt(q.proceeds)} לחשבון.`, `סיום חוזה השכירות: ${fmt(q.lease)}.`,
        q.writeOff > 0 ? `מהמחיר ששילמת (${fmt(a.price)}) יירשם הפסד של ${fmt(q.writeOff)}.` : 'בלי הפסד על ההשקעה.'];
      if (q.loanLeft > 0) lines.push(`החוב על קניית החנות (${fmt(q.loanLeft)}) נשאר וממשיכים לשלם אותו.`);
      lines.push(q.net >= 0 ? `בסך הכול ייכנסו ${fmt(q.net)} — זה השווי שהחנות נספרת בו היום בשווי הנקי שלך.` : `בסך הכול הסגירה תעלה ${fmt(-q.net)}: סיום החוזה יקר ממה שהמלאי והציוד שווים.`);
      lines.push('אי אפשר לבטל סגירה.');
      return { ok: true, proposal: { id: 'close:' + a.id, scene: 'board', instance: a.id, kind: 'close-business', args: { id: a.id }, label: 'לסגור את ' + a.name, lines, cost: { money: 0, days: 0 }, confirm: true, exit: false } };
    },
    apply(st, p) { const r = business.closeBusiness(st, p.args.id); return r.ok ? { ok: true, result: r } : { ok: false, reason: r.reason, text: 'העסק כבר לא פעיל.' }; },
  },
};

/** Chapter 4 (sim/partnership.js): the partnership's decisions — each one propose → confirm → apply, deterministic ids, a repeat returns the stored result. */
const PTN_OK = (st, args) => { const c = args && typeof args.id === 'string' ? contracts.contractOf(st, args.id) : null; return c && c.kind === 'partnership' && c.pt ? c : null; };
const ptnProposal = (id, kind, args, label, lines) => ({ ok: true, proposal: { id, scene: 'board', instance: args.id, kind, args, label, lines, cost: { money: 0, days: 0 }, confirm: true, exit: false } });
BOARD_DECISIONS['partner-sign'] = {
  propose(st, args) { const c = PTN_OK(st, args); if (!c || c.status !== 'proposed') return { ok: false, reason: 'no-proposal', text: 'אין הצעת שותפות פתוחה.' };
    return ptnProposal('psign:' + c.id, 'partner-sign', { id: c.id }, 'לחתום על ההסכם', [...partnership.sheet(st, c).lines, 'החתימה היא על ההסכם כמו שהוא כתוב כאן.']); },
  apply(st, p) { const r = partnership.confirm(st, p.args.id); return r.ok ? { ok: true, result: r } : { ok: false, reason: r.reason, text: r.reason === 'cannot-afford' ? 'אין בחשבון מספיק כסף להון שלך במיזם.' : r.reason === 'arrangement' ? 'בזמן הסדר חוב לא חותמים על התחייבות חדשה.' : 'אי אפשר לחתום על ההסכם עכשיו.' }; },
};
BOARD_DECISIONS['partner-decide'] = {
  propose(st, args) { const c = PTN_OK(st, args), o = args && args.option; if (!c || c.status !== 'active' || !c.pt.dec || c.pt.dec.answered || !['distribute', 'reinvest', 'pass'].includes(o)) return { ok: false, reason: 'no-decision', text: 'אין החלטה פתוחה.' };
    const lines = [OPTION_LINE[o], c.pt.decide === 'joint' ? 'ההחלטה משותפת: אם השותף העדיף משהו אחר, זו מחלוקת, ויש דרך לסגור אותה.' : 'ההחלטה שלך.'];
    return ptnProposal('pdec:' + c.id + ':' + c.pt.dec.q + ':' + o, 'partner-decide', { id: c.id, option: o }, OPTION_NAME[o], lines); },
  apply(st, p) { const r = partnership.decide(st, p.args.id, p.args.option); return r.ok ? { ok: true, result: r } : { ok: false, reason: r.reason, text: 'ההחלטה כבר לא פתוחה.' }; },
};
BOARD_DECISIONS['partner-resolve'] = {
  propose(st, args) { const c = PTN_OK(st, args), h = args && args.how; if (!c || c.status !== 'active' || !c.pt.dispute || !['mediate', 'concede'].includes(h)) return { ok: false, reason: 'no-dispute', text: 'אין מחלוקת פתוחה.' };
    if (h === 'mediate' && !c.pt.written) return { ok: false, reason: 'no-clause', text: 'בלי הסכם כתוב אין גישור.' };
    return ptnProposal('pres:' + c.id + ':' + c.pt.dispute.option + ':' + h, 'partner-resolve', { id: c.id, how: h }, h === 'mediate' ? 'לגשר' : 'להסכים לדעת השותף', h === 'mediate' ? ['גישור בעלות קבועה: ' + fmt(partnership.feeOf(st)) + '. ההחלטה שלך נשארת.'] : ['בלי עלות. ההחלטה של הרבעון תהיה מה שהשותף העדיף.']); },
  apply(st, p) { const r = partnership.resolve(st, p.args.id, p.args.how); return r.ok ? { ok: true, result: r } : { ok: false, reason: r.reason, text: 'המחלוקת כבר נסגרה.' }; },
};
BOARD_DECISIONS['partner-exit'] = {
  propose(st, args) { const c = PTN_OK(st, args); if (!c || c.status !== 'active') return { ok: false, reason: 'not-active', text: 'אין שותפות פעילה.' };
    const q = partnership.quote(st, c, 'player'), lines = c.ending ? ['ההודעה מראש כבר נמסרה.'] : c.pt.written
      ? [`הודעה מראש של ${c.terms.noticeMonths} חודשים, ואז היציאה לפי הסעיף.`, q.payer === 'partner' ? `מחיר היציאה לפי הנוסחה: ${fmt(q.price)} (ההון שלך: ${fmt(q.cap)}).` : `מחיר היציאה לפי הנוסחה: ${fmt(q.price)} (ההון של השותף: ${fmt(q.cap)}).`]
      : ['אין סעיף: היציאה מיידית, המחיר "יסתדר" ויעלה ' + (ECON.v6.partner.handshakePremiumBp / 100) + '% יותר למי ששילם, והיא נספרת כמחלוקת.'];
    return ptnProposal('pexit:' + c.id, 'partner-exit', { id: c.id }, 'לצאת מההסכם', lines); },
  apply(st, p) { const r = partnership.exit(st, p.args.id); return r.ok ? { ok: true, result: r } : { ok: false, reason: r.reason, text: 'ההסכם כבר לא פעיל.' }; },
};

/** Chapter 6 (sim/branch.js): the owner's visits and the closing of the second branch from the board — propose → confirm → apply, a repeat returns the stored result. */
const brProposal = (id, kind, args, label, lines) => ({ ok: true, proposal: { id, scene: 'board', instance: args.id, kind, args, label, lines, cost: { money: 0, days: 0 }, confirm: true, exit: false } });
BOARD_DECISIONS['branch-visit'] = {
  propose(st, args) { const a = branch.branchOf(st), n = args && args.n; if (!a || ![0, 1, 2].includes(n)) return { ok: false, reason: 'no-branch', text: 'אין סניף פעיל.' };
    return brProposal('brvis:' + a.id + ':' + st.month + ':' + n, 'branch-visit', { id: a.id, n }, ['בלי ביקורים', 'ביקור אחד בחודש', 'שני ביקורים בחודש'][n],
      [n === 0 ? 'בלי ביקורים: הסניף נשען על המנהל לבד.' : `${n === 1 ? 'ביקור' : 'שני ביקורים'} בחודש לוקח מהבלוקים של "עבודה מהצד" (ועוד בלוק נסיעה לסניף רחוק).`, 'אפשר לשנות שוב בכל חודש.']); },
  apply(st, p) { const r = branch.setVisit(st, p.args.n); return r.ok ? { ok: true, result: r } : { ok: false, reason: r.reason, text: 'אין סניף פעיל.' }; },
};
BOARD_DECISIONS['branch-close'] = {
  propose(st, args) { const a = branch.branchOf(st), q = a && branch.closeQuote(st); if (!a) return { ok: false, reason: 'no-branch', text: 'אין סניף פעיל.' };
    return brProposal('brclose:' + a.id, 'branch-close', { id: a.id }, 'לסגור את הסניף', [`המלאי והציוד נמכרים בחלק מהמחיר והפיקדון חוזר: ${fmt(q.proceeds)} לחשבון.`, q.penalty > 0 ? `יציאה מיידית מהשכירות עולה ${fmt(q.penalty)}.` : 'בלי קנס על השכירות.',
      q.net >= 0 ? `בסך הכול ייכנסו ${fmt(q.net)}.` : `בסך הכול הסגירה תעלה ${fmt(-q.net)}.`, 'אי אפשר לבטל סגירה.']); },
  apply(st, p) { const r = branch.closeBranch(st, 'player'); return r.ok ? { ok: true, result: r } : { ok: false, reason: r.reason, text: 'אין סניף פעיל.' }; },
};

/**
 * THE CHAPTER BEING PLAYED, with its goals — what every chapter-aware screen and the advisor read (review M2: the board,
 * the status screen, the summary, the journal and the advisor used to show chapter 1 for ever).
 * The same shape as chapterStatus() (rows, tracks, rule, total, need, done, missing, holding, open, completedMonth) plus
 * `chapter` (its number), `name`, and `nextBuilt` (false when the next chapter is only a plan). For a save without
 * state.world this is chapter 1.
 */
export function currentChapter(st) {
  if (!st.world) return { ...chapterStatus(st), name: 'השנה הראשונה', nextBuilt: true, atEnd: false };
  const n = st.world.chapter, g = goalsOf(st, n) || { ...chapterStatus(st), name: 'השנה הראשונה' }, list = chapterList(st), next = list.find((c) => c.n === n + 1);
  return { ...g, nextBuilt: !!(next && next.built), atEnd: atEndOfBuilt(st) };
}
/** Every chapter that was opened, with its goals (the summary of a life lists all of them, not only the current one). */
export const playedChapters = (st) => (st.world ? Object.keys(st.world.opened).map(Number).sort((a, b) => a - b).map((n) => goalsOf(st, n)).filter(Boolean) : [{ ...chapterStatus(st), name: 'השנה הראשונה' }]);
/** What the advisor may look at for a board question — the same numbers the board screen shows. */
function advisorView(st) {
  const open = st.scenes.open ? st.scenes.list[st.scenes.open] : null;
  return { ...simView(st), board: { turnDays: board.turnDaysOf(st), nextTurn: clock.preview(st, board.turnDaysOf(st)), nextCycle: clock.cycleNext(st), chapter: currentChapter(st), card: storyCard(st),
    openScene: open ? { title: open.name, daysLeft: open.deadline - st.clock.day } : null } };
}
const answerLines = (a) => [a.snapshot, a.upside, a.risk, 'מה חסר כדי לדעת: ' + a.missing, ...a.options.map((o) => '• ' + o), ...a.assumptions];
/**
 * A QUESTION TO THE ADVISOR from the board (review 7): {type:'propose', kind:'consult', args:{topic: 'board'|'loan'|'job'|'cushion'}}
 * → the confirmation sheet shows the exact question and what it costs → confirm → apply: exactly one question is consumed,
 * once, and the answer is kept in state.advisor.answered. The id of the question is the topic and the situation it is asked
 * in: asking again while nothing changed opens the stored answer and costs nothing; cancelling costs nothing.
 */
/** Chapter 8 (sim/export.js) [ch8]: the client abroad — an order (terms, freight, letter of credit, rate), a forward on an open balance, a cancellation before the goods arrive. Each one propose → confirm → apply once. */
const XA = (a) => ({ pack: ['a', 'b', 'c'].includes(a && a.pack) ? a.pack : 'a', ship: a && a.ship === 'air' ? 'air' : 'sea', lc: !!(a && a.lc), hedge: !!(a && a.hedge) });
const xProposal = (id, kind, args, label, lines) => ({ ok: true, proposal: { id, scene: 'board', instance: 'export', kind, args, label, lines, cost: { money: 0, days: 0 }, confirm: true, exit: false } });
BOARD_DECISIONS['export-order'] = {
  propose(st, args) { const a = XA(args), o = xp.currentOffer(st), q = xp.quote(st, o, a); if (!q.ok) return { ok: false, reason: q.reason, text: q.text }; const bad = xp.canOrder(st, q); if (bad) return { ok: false, reason: bad.reason, text: bad.text };
    return xProposal('xord:' + o.n + ':' + a.pack + a.ship[0] + (q.lc ? 'l' : 'n') + (q.hedge ? 'h' : 'n'), 'export-order', { ...a, n: o.n }, 'לשלוח את ההזמנה', xp.sheet(st, o, q)); },
  apply(st, p) { const o = xp.currentOffer(st), had = st.contracts.find((c) => c.ex && c.ex.n === p.args.n); if (!had && o.n !== p.args.n) return { ok: false, reason: 'stale', text: 'ההצעה שעל השולחן כבר לא אותה הצעה.' }; const r = xp.order(st, had ? xp.offerOf(st, p.args.n) : o, p.args); return r.ok ? { ok: true, result: r } : { ok: false, reason: r.reason, text: r.text }; },
};
BOARD_DECISIONS['export-skip'] = {
  propose(st) { const o = xp.currentOffer(st); if (!xp.opened(st)) return { ok: false, reason: 'closed', text: 'אין הצעה.' }; return xProposal('xskip:' + o.n, 'export-skip', { n: o.n }, 'לדחות את ההצעה', ['ההצעה הזאת נשארת בלי תשובה, ואחריה תגיע הצעה אחרת מהלקוח. לא נרשם שום חיוב.']); },
  apply(st, p) { const r = xp.skip(st, p.args.n); return { ok: true, result: r }; },
};
BOARD_DECISIONS['export-hedge'] = {
  propose(st, args) { const c = args && typeof args.id === 'string' ? contracts.contractOf(st, args.id) : null, lines = c && c.kind === 'export' ? xp.hedgeSheet(st, c) : null; if (!lines) { const q = c ? xp.hedgeQuote(st, c) : { reason: 'no-order', text: 'אין הזמנה כזאת.' }; return { ok: false, reason: q.reason, text: q.text }; }
    return xProposal('xhedge:' + c.id, 'export-hedge', { id: c.id }, 'לקבע שער', lines); },
  apply(st, p) { const r = xp.hedge(st, p.args.id); return r.ok ? { ok: true, result: r } : { ok: false, reason: r.reason, text: r.text }; },
};
BOARD_DECISIONS['export-cancel'] = {
  propose(st, args) { const c = args && typeof args.id === 'string' ? contracts.contractOf(st, args.id) : null, lines = c && c.kind === 'export' ? xp.cancelSheet(st, c) : null; if (!lines) return { ok: false, reason: 'late', text: 'אפשר לבטל רק לפני שהמשלוח מגיע ללקוח.' };
    return xProposal('xcancel:' + c.id, 'export-cancel', { id: c.id }, 'לבטל את ההזמנה', lines); },
  apply(st, p) { const r = xp.cancel(st, p.args.id); return r.ok ? { ok: true, result: r } : { ok: false, reason: r.reason, text: r.text }; },
};
/** Chapter 10 (sim/supply.js) [ch10]: the supplier far away — an order (size, terms, freight, rate), a forward on the balance in euro, a cancellation before the goods ship, a dispute over the unsellable part. Each one propose → confirm → apply once. */
const SA = (a) => ({ size: ['a', 'b', 'c'].includes(a && a.size) ? a.size : 'a', terms: a && a.terms === 'credit' ? 'credit' : 'std', ship: a && a.ship === 'air' ? 'air' : 'sea', hedge: !!(a && a.hedge) });
const sProposal = (id, kind, args, label, lines) => ({ ok: true, proposal: { id, scene: 'board', instance: 'supply', kind, args, label, lines, cost: { money: 0, days: 0 }, confirm: true, exit: false } });
BOARD_DECISIONS['supply-order'] = {
  propose(st, args) { const a = SA(args), o = sp.currentOffer(st), q = sp.quote(st, o, a); if (!q.ok) return { ok: false, reason: q.reason, text: q.text }; const bad = sp.canOrder(st, q); if (bad) return { ok: false, reason: bad.reason, text: bad.text };
    return sProposal('sord:' + o.n + ':' + a.size + q.terms[0] + a.ship[0] + (q.hedge ? 'h' : 'n'), 'supply-order', { ...a, n: o.n }, 'לשלוח את ההזמנה', sp.sheet(st, o, q)); },
  apply(st, p) { const o = sp.currentOffer(st), had = st.contracts.find((c) => c.po && c.po.n === p.args.n); if (!had && o.n !== p.args.n) return { ok: false, reason: 'stale', text: 'ההצעה שעל השולחן כבר לא אותה הצעה.' }; const r = sp.order(st, had ? sp.offerOf(st, p.args.n) : o, p.args); return r.ok ? { ok: true, result: r } : { ok: false, reason: r.reason, text: r.text }; },
};
BOARD_DECISIONS['supply-skip'] = {
  propose(st) { const o = sp.currentOffer(st); if (!sp.opened(st)) return { ok: false, reason: 'closed', text: 'אין הצעה.' }; return sProposal('sskip:' + o.n, 'supply-skip', { n: o.n }, 'לדחות את ההצעה', ['ההצעה הזאת נשארת בלי תשובה, ואחריה תגיע הצעה אחרת מספק. לא נרשם שום חיוב.']); },
  apply(st, p) { const r = sp.skip(st, p.args.n); return { ok: true, result: r }; },
};
for (const [k, fn, label] of [['hedge', 'hedgeSheet', 'לקבע שער'], ['cancel', 'cancelSheet', 'לבטל את ההזמנה'], ['claim', 'claimSheet', 'לפנות לספק על הפריטים']]) {
  BOARD_DECISIONS['supply-' + k] = {
    propose(st, args) { const c = args && typeof args.id === 'string' ? contracts.contractOf(st, args.id) : null, lines = c && c.kind === 'import' ? sp[fn](st, c) : null; if (!lines) return { ok: false, reason: 'late', text: 'אי אפשר לעשות את זה בהזמנה הזאת עכשיו.' };
      return sProposal('s' + k + ':' + c.id, 'supply-' + k, { id: c.id }, label, lines); },
    apply(st, p) { const r = sp[k](st, p.args.id); return r.ok ? { ok: true, result: r } : { ok: false, reason: r.reason, text: r.text }; },
  };
}
/** Chapter 11 (sim/recession.js) [ch11]: the hard year's decisions — a committed credit line (before the downturn), closing it, asking a landlord or a supplier to wait, the shop's worker. Each one propose → confirm → apply once. */
const rProposal = (id, kind, args, label, lines) => ({ ok: true, proposal: { id, scene: 'board', instance: 'recession', kind, args, label, lines, cost: { money: 0, days: 0 }, confirm: true, exit: false } });
const rRes = (r) => (r.ok ? { ok: true, result: r } : { ok: false, reason: r.reason, text: r.text });
BOARD_DECISIONS['rec-line'] = { propose(st, args) { const size = args && args.size === 'b' ? 'b' : 'a', q = rec.lineQuote(st, size); if (!q.ok) return rRes(q); const bad = rec.canLine(st, q); if (bad) return rRes({ ok: false, ...bad }); return rProposal('rline:' + size, 'rec-line', { size }, 'לפתוח את המסגרת', rec.lineSheet(st, q)); }, apply(st, p) { return rRes(rec.openLine(st, p.args.size)); } };
BOARD_DECISIONS['rec-line-end'] = { propose(st) { const lines = rec.cancelSheet(st); return lines ? rProposal('rlend:' + rec.lineLimit(st), 'rec-line-end', {}, 'לסגור את המסגרת', lines) : rRes({ ok: false, reason: 'in-use', text: 'אי אפשר לסגור את המסגרת עכשיו.' }); }, apply(st) { return rRes(rec.cancelLine(st)); } };
BOARD_DECISIONS['rec-ask'] = { propose(st, args) { const id = args && typeof args.id === 'string' ? args.id : '', q = rec.askQuote(st, id); return q.ok ? rProposal('rask:' + id, 'rec-ask', { id }, 'לפנות ולבקש', rec.askSheet(st, q)) : rRes(q); }, apply(st, p) { return rRes(rec.ask(st, p.args.id)); } };
BOARD_DECISIONS['rec-staff'] = { propose(st, args) { const mode = args && ['hours', 'release', 'restore'].includes(args.mode) ? args.mode : '', lines = rec.staffSheet(st, mode); return lines ? rProposal('rstaff:' + mode, 'rec-staff', { mode }, mode === 'restore' ? 'להחזיר הכול' : mode === 'hours' ? 'לקצר משמרות בהסכמה' : 'לסיים את העבודה של העובד', lines) : rRes({ ok: false, reason: 'late', text: 'אין החלטה כזאת עכשיו.' }); }, apply(st, p) { return rRes(rec.staff(st, p.args.mode)); } };
/** Chapter 12 (sim/licence.js) [ch12]: the licence to sell in Germany — the application (alone or with a local consultant), withdrawing it, a second inspection, the fit-out, the product certificate, selling and pausing. Each one propose → confirm → apply once. */
const lProposal = (id, kind, args, label, lines) => ({ ok: true, proposal: { id, scene: 'board', instance: 'licence', kind, args, label, lines, cost: { money: 0, days: 0 }, confirm: true, exit: false } });
const lGate = (q, st, cents) => (q.ok ? (lic.canSpend(st, cents) ? { ok: false, ...lic.canSpend(st, cents) } : null) : q);
BOARD_DECISIONS['lic-apply'] = { propose(st, args) { const cons = !!(args && args.cons), q = lic.applyQuote(st, cons); if (!q.ok) return rRes(q); const bad = lic.canApply(st, q); if (bad) return rRes({ ok: false, ...bad }); return lProposal('lapp:' + (cons ? 'c' : 's'), 'lic-apply', { cons }, cons ? 'להגיש עם יועץ מקומי' : 'להגיש בלי יועץ', lic.applySheet(st, q)); }, apply(st, p) { return rRes(lic.apply(st, !!p.args.cons)); } };
BOARD_DECISIONS['lic-withdraw'] = { propose(st) { const lines = lic.withdrawSheet(st); return lines ? lProposal('lwd:' + st.world.lic.apps, 'lic-withdraw', {}, 'למשוך את הבקשה', lines) : rRes({ ok: false, reason: 'none', text: 'אין בקשה פתוחה.' }); }, apply(st) { return rRes(lic.withdraw(st)); } };
BOARD_DECISIONS['lic-reinspect'] = { propose(st) { const lines = lic.reinspectSheet(st); return lines ? lProposal('lre:' + st.world.lic.tries, 'lic-reinspect', {}, 'לבקש ביקורת חוזרת', lines) : rRes({ ok: false, reason: 'none', text: 'אין ביקורת שנכשלה.' }); }, apply(st) { return rRes(lic.reinspect(st)); } };
BOARD_DECISIONS['lic-fit'] = { propose(st, args) { const level = args && args.level === 'full' ? 'full' : 'basic', q = lic.fitQuote(st, level), bad = lGate(q, st, q.cost); if (bad) return rRes(bad); return lProposal('lfit:' + level, 'lic-fit', { level }, level === 'full' ? 'להתאים במלואו' : 'להתאים בסיסית', lic.fitSheet(st, q)); }, apply(st, p) { return rRes(lic.fit(st, p.args.level)); } };
BOARD_DECISIONS['lic-cert'] = { propose(st) { const q = lic.certQuote(st), bad = lGate(q, st, q.fee); if (bad) return rRes(bad); return lProposal('lcert:' + st.month, 'lic-cert', {}, 'להוציא תעודת מוצר', lic.certSheet(st, q)); }, apply(st) { return rRes(lic.cert(st)); } };
BOARD_DECISIONS['lic-start'] = { propose(st) { const q = lic.startQuote(st), bad = lGate(q, st, q.reg); if (bad) return rRes(bad); return lProposal('lstart:' + st.month, 'lic-start', {}, 'להתחיל למכור בגרמניה', lic.startSheet(st, q)); }, apply(st) { return rRes(lic.begin(st)); } };
BOARD_DECISIONS['lic-pause'] = { propose(st) { const r = lic.stateOf(st); return r && r.op ? lProposal('lpause:' + st.month, 'lic-pause', {}, 'להפסיק למכור בגרמניה', ['הפסקת המכירה בגרמניה. מכירות לא נכנסות ועלויות המכירה לא יוצאות, ואפשר להתחיל שוב בכל חודש.']) : rRes({ ok: false, reason: 'none', text: 'לא מוכרים עכשיו בגרמניה.' }); }, apply(st) { return rRes(lic.pause(st)); } };
/** Chapter 13 (sim/fx.js) [ch13]: the third currency's decisions — the line to London, its limit and settings, a forward / floor / ceiling on one invoice, closing a forward early, a conversion into or out of the pound account. Each one propose → confirm → apply once. */
const fxProposal = (id, kind, args, label, lines) => ({ ok: true, proposal: { id, scene: 'board', instance: 'fx', kind, args, label, lines, cost: { money: 0, days: 0 }, confirm: true, exit: false } });
const fxRes = (r) => (r.ok ? { ok: true, result: r } : { ok: false, reason: r.reason, text: r.text });
const fxN = (st) => (fx.stateOf(st) ? fx.stateOf(st).hn : 0);
BOARD_DECISIONS['fx-open'] = { propose(st, args) { const size = args && args.size === 'b' ? 'b' : 'a', uk = !!(args && args.uk), lines = fx.openSheet(st, size, uk); if (!lines) return fxRes(fx.openQuote(st, size, uk)); return fxProposal('fxo:' + size + (uk ? 'u' : 'n') + ':' + fxN(st), 'fx-open', { size, uk }, 'לפתוח את הקו ללונדון', lines); }, apply(st, p) { return fxRes(fx.open(st, p.args.size, p.args.uk)); } };
BOARD_DECISIONS['fx-set'] = { propose(st, args) { const what = args && ['limit', 'keep', 'uk', 'close'].includes(args.what) ? args.what : '', v = args ? args.value : null; if (!what || !fx.stateOf(st) || !fx.stateOf(st).line) return fxRes({ ok: false, reason: 'no-line', text: 'אין קו פתוח.' });
    const label = { limit: 'לקבוע מגבלה', keep: 'לשנות מה קורה בקבלת הכסף', uk: 'לשנות מאיפה קונים', close: 'לסגור את הקו' }[what], lines = what === 'close' ? fx.closeSheet(st) : what === 'limit' ? ['המגבלה היא על החשיפה הפתוחה בסוף כל חודש: לירות שעוד יגיעו וכאלה שמוחזקות, פחות לירות שעוד צריך לשלם, בלי מה שקבעת עליו שער או רצפה.', 'חודש מחוץ למגבלה מאפס את הרצף, וגם שינוי שלה. המגבלה לא מונעת שום פעולה: היא רק מה שנספר.'] : what === 'keep' ? ['מה שישתנה: חשבוניות חדשות שישולמו אחרי האישור. המרה לשקלים עולה עמלה בכל חשבונית. השארה בחשבון הלירות לא עולה עמלה עכשיו, אבל הלירות נשארות חשופות לשער.'] : ['מה שישתנה: חשבוניות חדשות שיצאו אחרי האישור. ספק בבריטניה משלם בלירות ומאפשר לכסות לירות ביוצאות, והסחורה יקרה קצת יותר.'];
    return fxProposal('fxs:' + what + ':' + String(v) + ':' + fxN(st), 'fx-set', { what, value: v }, label, lines); },
  apply(st, p) { const { what, value } = p.args; return fxRes(what === 'limit' ? fx.setLimit(st, value === null || value === 'none' ? null : Number(value)) : what === 'keep' ? fx.setKeep(st, value) : what === 'uk' ? fx.setUk(st, !!value) : fx.closeLine(st)); } };
BOARD_DECISIONS['fx-hedge'] = { propose(st, args) { const ref = args && typeof args.ref === 'string' ? args.ref : '', kind = args && args.kind === 'o' ? 'o' : 'f', lines = fx.hedgeSheet(st, ref, kind); if (!lines) return fxRes(fx.hedgeQuote(st, ref, kind)); return fxProposal('fxh:' + ref + kind + ':' + fxN(st), 'fx-hedge', { ref, kind }, kind === 'f' ? 'לקבע שער' : ref[0] === 'i' ? 'לקנות רצפת שער' : 'לקנות תקרת שער', lines); }, apply(st, p) { return fxRes(fx.hedge(st, p.args.ref, p.args.kind)); } };
BOARD_DECISIONS['fx-unwind'] = { propose(st, args) { const ref = args && typeof args.ref === 'string' ? args.ref : '', lines = fx.unwindSheet(st, ref); if (!lines) return fxRes(fx.unwindQuote(st, ref)); return fxProposal('fxu:' + ref + ':' + fxN(st), 'fx-unwind', { ref }, 'לסגור את הקיבוע מוקדם', lines); }, apply(st, p) { return fxRes(fx.unwind(st, p.args.ref)); } };
BOARD_DECISIONS['fx-convert'] = { propose(st, args) { const dir = args && args.dir === 'sell' ? 'sell' : 'buy', share = args && ['a', 'b', 'all'].includes(args.share) ? args.share : 'a', lines = fx.convertSheet(st, dir, share); if (!lines) return fxRes(fx.convertQuote(st, dir, share)); const w = fx.stateOf(st); return fxProposal('fxc:' + dir + share + ':' + w.n + ':' + w.acct.gbp, 'fx-convert', { dir, share }, dir === 'buy' ? 'לקנות לירות לחשבון' : 'להמיר לירות לשקלים', lines); }, apply(st, p) { return fxRes(fx.convert(st, p.args.dir, p.args.share)); } };
/** Chapter 15 (sim/scale.js) [ch15]: a big market — a step up (paid from the account, by a bank loan or by an investor), repaying the loan early, buying the investor back, a distributor (open or exclusive), the legal reserve, a claim (settle or fight), selling the arm. Each one propose → confirm → apply once. */
const scProposal = (id, kind, args, label, lines) => ({ ok: true, proposal: { id, scene: 'board', instance: 'scale', kind, args, label, lines, cost: { money: 0, days: 0 }, confirm: true, exit: false } });
const scRes = (r) => (r.ok ? { ok: true, result: r } : { ok: false, reason: r.reason, text: r.text });
const scN = (st) => (sc.stateOf(st) ? sc.stateOf(st).hn : 0);
BOARD_DECISIONS['sc-step'] = { propose(st, args) { const fin = args && ['own', 'debt', 'equity'].includes(args.fin) ? args.fin : 'own', L = args && Number.isInteger(args.L) ? args.L : 0, lines = sc.stepSheet(st, fin, L); if (!lines) return scRes(sc.stepQuote(st, fin, L)); return scProposal('scs:' + fin + L + ':' + scN(st), 'sc-step', { fin, L }, 'לעלות שלב בשוק הגדול', lines); }, apply(st, p) { return scRes(sc.step(st, p.args.fin, p.args.L)); } };
BOARD_DECISIONS['sc-set'] = { propose(st, args) { const what = args && ['repay', 'buyback', 'dist', 'dend', 'legal', 'release', 'claim', 'exit', 'skipinv'].includes(args.what) ? args.what : '', v = args ? args.value : null; if (!what || !sc.stateOf(st)) return scRes({ ok: false, reason: 'no-op', text: 'אין החלטה כזאת עכשיו.' });
    const lines = what === 'repay' ? sc.repaySheet(st, v === 'all' ? 'all' : 'part') : what === 'buyback' ? sc.buySheet(st) : what === 'dist' ? sc.distSheet(st, !!v) : what === 'dend' ? sc.distEndSheet(st) : what === 'claim' ? sc.claimSheet(st, v === 'fight' ? 'fight' : 'settle') : what === 'exit' ? sc.exitSheet(st)
      : what === 'legal' ? [v ? 'מעבירים ' + (v / 100) + '% מהמכירות של כל חודש לקרן משפטית. הכסף נשאר שלך, משלם קודם דרישות משפטיות, ואפשר להחזיר אותו לחשבון בכל רגע. הוא לא נספר כמזומן בבדיקה של הבנק.' : 'מפסיקים להעביר כסף לקרן המשפטית. מה שנצבר נשאר בה עד שמחזירים אותו.'] : what === 'release' ? ['מחזירים את כל הקרן המשפטית לחשבון. בלי עלות, אבל דרישה משפטית תיפול אז על החשבון.'] : ['לוותר על המשקיע הזה: לא משלמים כלום, ומשקיע אחר יפנה בעוד חודשיים.'];
    if (!lines) return scRes(what === 'repay' ? sc.repayQuote(st, v === 'all' ? 'all' : 'part') : what === 'buyback' ? sc.buyQuote(st) : what === 'dist' ? sc.distQuote(st, !!v) : what === 'dend' ? sc.distEndQuote(st) : what === 'claim' ? sc.claimQuote(st, v === 'fight' ? 'fight' : 'settle') : sc.exitQuote(st));
    return scProposal('scx:' + what + ':' + String(v) + ':' + scN(st), 'sc-set', { what, value: v }, { repay: 'להחזיר מהלוואה מוקדם', buyback: 'לקנות בחזרה את החלק של המשקיע', dist: 'לחתום עם מפיץ', dend: 'לסיים עם המפיץ', legal: 'לקבוע קרן משפטית', release: 'להחזיר את הקרן לחשבון', claim: 'לענות לדרישה המשפטית', exit: 'למכור את הפעילות בארה"ב', skipinv: 'לוותר על המשקיע' }[what], lines); },
  apply(st, p) { const { what, value } = p.args; return scRes(what === 'repay' ? sc.repay(st, value === 'all' ? 'all' : 'part') : what === 'buyback' ? sc.buyBack(st) : what === 'dist' ? sc.distSign(st, !!value) : what === 'dend' ? sc.distEnd(st) : what === 'legal' ? sc.legalSet(st, Number(value) | 0) : what === 'release' ? sc.legalRelease(st) : what === 'claim' ? sc.claimAnswer(st, value === 'fight' ? 'fight' : 'settle') : what === 'exit' ? sc.exit(st) : sc.skipInv(st)); } };
/** Chapter 16 (sim/commercial.js) [ch16]: a commercial property with business tenants — signing a listing (manager or not, the own share), a tenant for an empty unit (indexed or flat), the references, the manager, the big tenant's request, selling. Each one propose → confirm → apply once. */
const cmProposal = (id, kind, args, label, lines) => ({ ok: true, proposal: { id, scene: 'board', instance: 'commercial', kind, args, label, lines, cost: { money: 0, days: 0 }, confirm: true, exit: false } });
const cmRes = (r) => (r.ok ? { ok: true, result: r } : { ok: false, reason: r.reason, text: r.text });
const cmN = (st) => (cm.stateOf(st) ? cm.stateOf(st).hn : 0);
BOARD_DECISIONS['cm-buy'] = { propose(st, args) { const n = args && Number.isInteger(args.n) ? args.n : 0, mgr = !!(args && args.mgr), down = args && Number.isInteger(args.down) ? args.down : 0, lines = cm.buySheet(st, n, mgr, down); if (!lines) return cmRes(cm.buyQuote(st, n, mgr, down)); return cmProposal('cmb:' + n + ':' + (mgr ? 'm' : 'o') + down, 'cm-buy', { n, mgr, down }, 'לקנות נכס מסחרי', lines); },
  apply(st, p) { const { n, mgr, down } = p.args; return cmRes(cm.buy(st, n, mgr, down)); } };
BOARD_DECISIONS['cm-let'] = { propose(st, args) { const what = args && ['sign', 'skip', 'check'].includes(args.what) ? args.what : '', i = args && Number.isInteger(args.slot) ? args.slot : -1, idx = !!(args && args.idx); if (!what || !cm.propOf(st)) return cmRes({ ok: false, reason: 'no-prop', text: 'אין נכס מסחרי.' });
    const lines = what === 'sign' ? cm.letSheet(st, i, idx) : what === 'check' ? cm.checkSheet(st, i) : ['לוותר על השוכר הזה: לא משלמים כלום, והשוכר הבא ייתכן שיבקש בעוד חודשיים בערך. היחידה נשארת ריקה, ויחידה ריקה עולה כסף כל חודש.'];
    if (!lines) return cmRes(what === 'sign' ? cm.letQuote(st, i, idx) : cm.checkQuote(st, i));
    return cmProposal('cml:' + what + i + (idx ? 'i' : 'f') + ':' + cmN(st), 'cm-let', { what, slot: i, idx }, { sign: 'לחתום עם השוכר', skip: 'לוותר על השוכר', check: 'לבדוק הפניות' }[what], lines); },
  apply(st, p) { const { what, slot, idx } = p.args; return cmRes(what === 'sign' ? cm.let_(st, slot, idx) : what === 'check' ? cm.check(st, slot) : cm.letSkip(st, slot)); } };
BOARD_DECISIONS['cm-set'] = { propose(st, args) { const what = args && ['mgr', 'check', 'cut', 'hold', 'sell', 'quick', 'unlist', 'skip'].includes(args.what) ? args.what : ''; if (!what || !cm.stateOf(st)) return cmRes({ ok: false, reason: 'no-prop', text: 'אין נכס מסחרי.' });
    const on = !!(args && args.on), lines = what === 'mgr' ? cm.mgrSheet(st, on) : what === 'check' ? cm.checkSheet(st, null) : what === 'cut' || what === 'hold' ? cm.cutSheet(st) : what === 'sell' || what === 'quick' ? cm.sellSheet(st, what === 'quick') : what === 'unlist' ? ['לבטל את המכירה: הנכס נשאר שלך, בלי עלות.'] : ['לוותר על ההצעה הזאת: לא משלמים כלום, וההצעה הבאה של המתווך מגיעה בעוד חודשיים בערך.'];
    if (!lines) return cmRes(what === 'check' ? cm.checkQuote(st, null) : what === 'cut' || what === 'hold' ? cm.cutQuote(st) : { ok: false, reason: 'no-prop', text: 'אין נכס מסחרי.' });
    return cmProposal('cms:' + what + (on ? '1' : '0') + ':' + cmN(st), 'cm-set', { what, on }, { mgr: on ? 'להעסיק חברת ניהול' : 'לנהל בעצמך', check: 'לבדוק הפניות', cut: 'להסכים להנחה', hold: 'לסרב להנחה', sell: 'להציע למכירה', quick: 'למכור מהר', unlist: 'לבטל את המכירה', skip: 'לוותר על ההצעה' }[what], lines); },
  apply(st, p) { const { what, on } = p.args; return cmRes(what === 'mgr' ? cm.setMgr(st, on) : what === 'check' ? cm.check(st, null) : what === 'cut' ? cm.answer(st, 'cut') : what === 'hold' ? cm.answer(st, 'hold') : what === 'sell' ? cm.sell(st, false) : what === 'quick' ? cm.sell(st, true) : what === 'unlist' ? cm.cancelSale(st) : cm.skip(st, cm.stateOf(st).n)); } };
/** Chapter 21 (sim/cycle.js) [ch21]: the line in Australia — opening it, capacity bought or sold, the reserve (deposit, withdraw), the structure of costs, a forward sale, closing. Each one propose → confirm → apply once. */
const cyProposal = (id, kind, args, label, lines) => ({ ok: true, proposal: { id, scene: 'board', instance: 'cycle', kind, args, label, lines, cost: { money: 0, days: 0 }, confirm: true, exit: false } });
const cyRes = (r) => (r.ok ? { ok: true, result: r } : { ok: false, reason: r.reason, text: r.text });
const cyN = (st) => (cy.stateOf(st) ? cy.stateOf(st).cn : 0);
const CY_WHAT = ['open', 'buy', 'sell', 'deposit', 'withdraw', 'struct', 'forward', 'close'], CY_LABEL = { open: 'לפתוח קו באוסטרליה', buy: 'להרחיב קיבולת', sell: 'למכור קיבולת', deposit: 'להפקיד בקרן הרזרבה', withdraw: 'למשוך מהקרן', struct: 'לשנות את מבנה העלויות', forward: 'למכור קדימה', close: 'לסגור את הקו' };
const cySpec = (a) => ({ what: a && a.what, n: a && a.n, share: a && a.share, which: a && a.which, prem: a && a.prem, lab: a && a.lab });
BOARD_DECISIONS['cy-set'] = { propose(st, args) {
    const s = cySpec(args); if (!cy.stateOf(st) || !CY_WHAT.includes(s.what)) return cyRes({ ok: false, reason: 'no-op', text: 'אין החלטה כזאת עכשיו.' });
    const lines = cy.sheet(st, s); if (!lines) return cyRes(cy.quote(st, s));
    return cyProposal('cyx:' + [s.what, s.n || '', s.share || '', s.which || '', s.prem || '', s.lab || ''].join(':') + ':' + cyN(st), 'cy-set', s, CY_LABEL[s.what], lines); },
  apply(st, p) { return cyRes(cy.decide(st, cySpec(p.args))); } };
/** Chapter 19 (sim/holding.js) [ch19]: the holding company and the group's cash — setting it up, a branch, capital in or back, a dividend, an intercompany loan and its repayment, the treasury (deposits or a credit line), closing. Each one propose → confirm → apply once. */
const hdProposal = (id, kind, args, label, lines) => ({ ok: true, proposal: { id, scene: 'board', instance: 'holding', kind, args, label, lines, cost: { money: 0, days: 0 }, confirm: true, exit: false } });
const hdRes = (r) => (r.ok ? { ok: true, result: r } : { ok: false, reason: r.reason, text: r.text });
const hdN = (st) => (hd.stateOf(st) ? hd.stateOf(st).hn : 0);
const HD_WHAT = ['setup', 'sub', 'cap', 'back', 'div', 'loan', 'repay', 'mode', 'close'], HD_LABEL = { setup: 'להקים חברת אחזקות', sub: 'לפתוח סניף', cap: 'להזרים הון', back: 'להחזיר הון', div: 'לחלק דיבידנד', loan: 'להלוות בין החברות', repay: 'להחזיר הלוואה', mode: 'לשנות את ניהול המזומן', close: 'לסגור את חברת האחזקות' };
const hdSpec = (a) => ({ what: a && a.what, e: a && a.e, to: a && a.to, n: a && a.n, share: a && a.share, id: a && a.id });
BOARD_DECISIONS['hd-set'] = { propose(st, args) {
    const s = hdSpec(args); if (!hd.stateOf(st) || !HD_WHAT.includes(s.what)) return hdRes({ ok: false, reason: 'no-op', text: 'אין החלטה כזאת עכשיו.' });
    const lines = hd.sheet(st, s); if (!lines) return hdRes(hd.quote(st, s));
    return hdProposal('hdx:' + [s.what, s.e || '', s.to || '', s.n || '', s.share || '', s.id || ''].join(':') + ':' + hdN(st), 'hd-set', s, HD_LABEL[s.what], lines); },
  apply(st, p) { return hdRes(hd.decide(st, hdSpec(p.args))); } };
/** Chapter 22 (sim/legacy22.js) [ch22]: handing on and giving — mentoring (start, stop), a deposit into the fund, the monthly grant plan, the plan for continuity, handing on the shop, and the end of a life by choice. Each one propose → confirm → apply once. */
const lgProposal = (id, kind, args, label, lines) => ({ ok: true, proposal: { id, scene: 'board', instance: 'legacy', kind, args, label, lines, cost: { money: 0, days: 0 }, confirm: true, exit: false } });
const lgRes = (r) => (r.ok ? { ok: true, result: r } : { ok: false, reason: r.reason, text: r.text });
const lgN = (st) => (lg.stateOf(st) ? lg.stateOf(st).n : 0);
const LG_SET = ['ment-on', 'ment-off', 'dep', 'plan', 'heirs', 'succ', 'end'], LG_LABEL = { 'ment-on': 'להתחיל חניכה', 'ment-off': 'להפסיק את החניכה', dep: 'להפריש לקרן נתינה', plan: 'לקבוע תוכנית חלוקה', heirs: 'לחתום על תכנון להמשכיות', succ: 'להעביר את העסק', end: 'לסיים את החיים האלה' };
BOARD_DECISIONS['lg-set'] = { propose(st, args) {
    const what = args && LG_SET.includes(args.what) ? args.what : '', v = args && Number.isInteger(args.v) ? args.v : 0, c = args && ['edu', 'com', 'mix'].includes(args.c) ? args.c : 'mix', k = args && ['sell', 'hand', 'trans'].includes(args.k) ? args.k : 'sell';
    if (!what || (what !== 'end' && !lg.stateOf(st))) return lgRes({ ok: false, reason: 'no-op', text: 'אין החלטה כזאת עכשיו.' });
    const sheet = { 'ment-on': () => lg.mentSheet(st, true), 'ment-off': () => lg.mentSheet(st, false), dep: () => lg.depSheet(st, v), plan: () => lg.planSheet(st, v, c), heirs: () => lg.heirsSheet(st, v), succ: () => lg.succSheet(st, k), end: () => lg.endSheet(st) },
      quote = { 'ment-on': () => lg.mentQuote(st, true), 'ment-off': () => lg.mentQuote(st, false), dep: () => lg.depQuote(st, v), plan: () => lg.planQuote(st, v, c), heirs: () => lg.heirsQuote(st, v), succ: () => lg.succQuote(st, k), end: () => lg.endQuote(st) };
    const lines = sheet[what](); if (!lines) return lgRes(quote[what]());
    return lgProposal('lgx:' + what + ':' + v + ':' + c + ':' + k + ':' + lgN(st) + ':' + st.month, 'lg-set', { what, v, c, k }, LG_LABEL[what], lines); },
  apply(st, p) { const { what, v, c, k } = p.args; return lgRes(what === 'ment-on' ? lg.mentSet(st, true) : what === 'ment-off' ? lg.mentSet(st, false) : what === 'dep' ? lg.dep(st, v) : what === 'plan' ? lg.planSet(st, v, c) : what === 'heirs' ? lg.heirsSign(st, v) : what === 'succ' ? lg.succDo(st, k) : lg.endLife(st)); } };
/** Chapter 20 (sim/remote.js) [ch20]: a remote team — opening the desk (an agency or direct), hiring, releasing, the handover document or process, the overlap hours, closing. Each one propose → confirm → apply once. */
const rmProposal = (id, kind, args, label, lines) => ({ ok: true, proposal: { id, scene: 'board', instance: 'remote', kind, args, label, lines, cost: { money: 0, days: 0 }, confirm: true, exit: false } });
const rmRes = (r) => (r.ok ? { ok: true, result: r } : { ok: false, reason: r.reason, text: r.text });
const rmN = (st) => (rm.stateOf(st) ? rm.stateOf(st).hn : 0);
const RM_SET = ['hire', 'cut', 'doc1', 'doc2', 'narrow', 'wide', 'close'];
BOARD_DECISIONS['rm-open'] = { propose(st, args) { const model = args && args.model === 'di' ? 'di' : 'ag', lines = rm.openSheet(st, model); if (!lines) return rmRes(rm.openQuote(st, model)); return rmProposal('rmo:' + model + ':' + rmN(st), 'rm-open', { model }, model === 'di' ? 'לפתוח צוות רחוק בהעסקה ישירה' : 'לפתוח צוות רחוק דרך סוכנות', lines); }, apply(st, p) { return rmRes(rm.open(st, p.args.model)); } };
BOARD_DECISIONS['rm-set'] = { propose(st, args) {
    const what = args && RM_SET.includes(args.what) ? args.what : ''; if (!what || !rm.stateOf(st)) return rmRes({ ok: false, reason: 'no-op', text: 'אין החלטה כזאת עכשיו.' });
    const sheet = { hire: () => rm.hireSheet(st), cut: () => rm.cutSheet(st), doc1: () => rm.docSheet(st, 1), doc2: () => rm.docSheet(st, 2), narrow: () => rm.ovSheet(st, 'narrow'), wide: () => rm.ovSheet(st, 'wide'), close: () => rm.closeSheet(st) }, quote = { hire: () => rm.hireQuote(st), cut: () => rm.cutQuote(st), doc1: () => rm.docQuote(st, 1), doc2: () => rm.docQuote(st, 2), narrow: () => rm.ovQuote(st, 'narrow'), wide: () => rm.ovQuote(st, 'wide'), close: () => rm.closeQuote(st) };
    const lines = sheet[what](); if (!lines) return rmRes(quote[what]());
    const label = { hire: 'להוסיף איש צוות', cut: 'לשחרר איש צוות', doc1: 'לכתוב מסמך מסירה', doc2: 'לכתוב תהליך מלא', narrow: 'לעבור לחפיפה קצרה', wide: 'לעבור לחפיפה רחבה', close: 'לסגור את הצוות הרחוק' }[what];
    return rmProposal('rmx:' + what + ':' + rmN(st), 'rm-set', { what }, label, lines); },
  apply(st, p) { const { what } = p.args; return rmRes(what === 'hire' ? rm.hire(st) : what === 'cut' ? rm.cut(st) : what === 'doc1' ? rm.docWrite(st, 1) : what === 'doc2' ? rm.docWrite(st, 2) : what === 'narrow' ? rm.setOv(st, 'narrow') : what === 'wide' ? rm.setOv(st, 'wide') : rm.close(st)); } };
/** Chapter 18 (sim/quality.js) [ch18]: quality — opening the line from Japan, a long-term contract (or its renewal), leaving it early, the quality-control investment (start, stop), closing the line. Each one propose → confirm → apply once. */
const qlProposal = (id, kind, args, label, lines) => ({ ok: true, proposal: { id, scene: 'board', instance: 'quality', kind, args, label, lines, cost: { money: 0, days: 0 }, confirm: true, exit: false } });
const qlRes = (r) => (r.ok ? { ok: true, result: r } : { ok: false, reason: r.reason, text: r.text });
const qlN = (st) => (ql.stateOf(st) ? ql.stateOf(st).hn : 0);
const QL_SET = ['lt', 'leave', 'inv', 'invstop', 'close'];
BOARD_DECISIONS['ql-open'] = { propose(st) { const lines = ql.openSheet(st); if (!lines) return qlRes(ql.openQuote(st)); return qlProposal('qlo:' + qlN(st), 'ql-open', {}, 'לפתוח קו יפני', lines); }, apply(st) { return qlRes(ql.open(st)); } };
BOARD_DECISIONS['ql-set'] = { propose(st, args) {
    const what = args && QL_SET.includes(args.what) ? args.what : ''; if (!what || !ql.stateOf(st)) return qlRes({ ok: false, reason: 'no-op', text: 'אין החלטה כזאת עכשיו.' });
    const sheet = { lt: () => ql.ltSheet(st), leave: () => ql.leaveSheet(st), inv: () => ql.invSheet(st), invstop: () => ql.invStopSheet(st), close: () => ql.closeSheet(st) }, quote = { lt: () => ql.ltQuote(st), leave: () => ql.leaveQuote(st), inv: () => ql.invQuote(st), invstop: () => ({ ok: false, reason: 'none', text: 'אין בדיקת איכות פעילה.' }), close: () => ql.closeQuote(st) };
    const lines = sheet[what](); if (!lines) return qlRes(quote[what]());
    const w = ql.stateOf(st), label = { lt: w && w.ct ? 'לחדש את החוזה עם הספק' : 'לחתום חוזה ארוך עם ספק', leave: 'לצאת מהחוזה לפני הזמן', inv: 'להתחיל בדיקת איכות', invstop: 'להפסיק את בדיקת האיכות', close: 'לסגור את הקו היפני' }[what];
    return qlProposal('qlx:' + what + ':' + qlN(st), 'ql-set', { what }, label, lines); },
  apply(st, p) { const { what } = p.args; return qlRes(what === 'lt' ? ql.lt(st) : what === 'leave' ? ql.leave(st) : what === 'inv' ? ql.inv(st) : what === 'invstop' ? ql.invStop(st) : ql.close(st)); } };
/** Chapter 17 (sim/volatile.js) [ch17]: a volatile market — opening the branch, a new price list, a contract with a local customer (fixed or linked), sending money home, putting money in, a deposit tied to the index, the standing share sent home, the supplier in dollars, instalments, selling the branch. Each one propose → confirm → apply once. */
const voProposal = (id, kind, args, label, lines) => ({ ok: true, proposal: { id, scene: 'board', instance: 'volatile', kind, args, label, lines, cost: { money: 0, days: 0 }, confirm: true, exit: false } });
const voRes = (r) => (r.ok ? { ok: true, result: r } : { ok: false, reason: r.reason, text: r.text });
const voN = (st) => (vo.stateOf(st) ? vo.stateOf(st).hn : 0);
const VO_SET = ['reprice', 'contract', 'rep', 'inject', 'dep', 'wdr', 'sweep', 'usd', 'parc', 'exit'];
BOARD_DECISIONS['vo-open'] = { propose(st) { const lines = vo.openSheet(st); if (!lines) return voRes(vo.openQuote(st)); return voProposal('voo:' + voN(st), 'vo-open', {}, 'לפתוח סניף בברזיל', lines); }, apply(st) { return voRes(vo.open(st)); } };
BOARD_DECISIONS['vo-set'] = { propose(st, args) {
    const what = args && VO_SET.includes(args.what) ? args.what : '', v = args ? args.value : null; if (!what || !vo.stateOf(st)) return voRes({ ok: false, reason: 'no-op', text: 'אין החלטה כזאת עכשיו.' });
    const flag = (x) => (x ? 'כן' : 'לא'), sheet = { reprice: () => vo.repriceSheet(st, v === 'plus' ? 'plus' : 'cpi'), contract: () => vo.contractSheet(st, v === 'linked' ? 'linked' : 'fixed'), rep: () => vo.repSheet(st, v), inject: () => vo.injectSheet(st, v), dep: () => vo.depSheet(st, v), wdr: () => vo.wdrSheet(st), exit: () => vo.exitSheet(st),
      sweep: () => (vo.sweepSet === null ? null : [Number(v) ? 'כל חודש מועבר הביתה ' + (Number(v) / 100) + '% מהריאלים שבסניף, בתוך התקרה ואחרי העמלה והמס. בחודש מוקפא לא מועבר כלום. אפשר לשנות בכל רגע.' : 'מפסיקים את ההעברה החודשית הקבועה. הריאלים נשארים בסניף עד שמעבירים אותם.']),
      usd: () => [Number(v) ? 'הספק יקבל תשלום שצמוד לדולר: מחיר הסחורה בריאלים ינוע עם השער ולא עם המחירים בברזיל. מתי זה עולה יותר ומתי פחות תלוי במה שיקרה.' : 'חוזרים לתשלום לספק לפי המחירים בברזיל.'], parc: () => [Number(v) ? 'לקוחות יוכלו לשלם בשלושה תשלומים שווים, בלי ריבית: מוכרים קצת יותר, אבל חלק מהמכירות מגיע בעוד חודש וחודשיים, כשהריאלים כבר שווים פחות.' : 'מפסיקים לתת תשלומים. תשלומים שכבר נקבעו עדיין יגיעו.'] };
    const lines = sheet[what](); if (!lines) return voRes(what === 'reprice' ? vo.repriceQuote(st, v === 'plus' ? 'plus' : 'cpi') : what === 'contract' ? vo.contractQuote(st, v === 'linked' ? 'linked' : 'fixed') : what === 'rep' ? vo.repQuote(st, v) : what === 'inject' ? vo.injectQuote(st, v) : what === 'dep' ? vo.depQuote(st, v) : what === 'wdr' ? vo.wdrQuote(st) : vo.exitQuote(st));
    return voProposal('vox:' + what + ':' + String(v) + ':' + voN(st), 'vo-set', { what, value: v }, { reprice: 'לעדכן את המחירון', contract: 'לחתום על חוזה עם לקוח מקומי', rep: 'להעביר כסף לישראל', inject: 'להעביר כסף לסניף', dep: 'להפקיד בהפקדה צמודה', wdr: 'למשוך מההפקדה', sweep: 'להעביר הביתה כל חודש', usd: 'תשלום לספק לפי הדולר', parc: 'תשלומים ללקוחות', exit: 'למכור את הסניף בברזיל' }[what], lines); },
  apply(st, p) { const { what, value } = p.args; return voRes(what === 'reprice' ? vo.reprice(st, value === 'plus' ? 'plus' : 'cpi') : what === 'contract' ? vo.contract(st, value === 'linked' ? 'linked' : 'fixed') : what === 'rep' ? vo.repatriate(st, value) : what === 'inject' ? vo.inject(st, value) : what === 'dep' ? vo.deposit(st, value) : what === 'wdr' ? vo.withdraw(st) : what === 'sweep' ? vo.sweepSet(st, Number(value) | 0) : what === 'usd' || what === 'parc' ? vo.setFlag(st, what, Number(value) ? 1 : 0) : vo.exit(st)); } };
/** Chapter 14 (sim/franchise.js) [ch14]: a name that is someone else's — signing a franchise (size, territory clause, the owner's financing), the standard the unit is kept to, renewing or leaving, and the other side: an operator for the player's own concept (a check of references, signing, an audit, ending it). Each one propose → confirm → apply once. */
const frProposal = (id, kind, args, label, lines) => ({ ok: true, proposal: { id, scene: 'board', instance: 'franchise', kind, args, label, lines, cost: { money: 0, days: 0 }, confirm: true, exit: false } });
const frRes = (r) => (r.ok ? { ok: true, result: r } : { ok: false, reason: r.reason, text: r.text });
const frN = (st) => (fr.stateOf(st) ? fr.stateOf(st).hn : 0);
BOARD_DECISIONS['fr-sign'] = { propose(st, args) { const n = args && Number.isInteger(args.n) ? args.n : 0, size = args && args.size === 'b' ? 'b' : 'a', terr = args && args.terr === 'prot' ? 'prot' : 'open', fin = !!(args && args.fin), lines = fr.signSheet(st, n, size, terr, fin); if (!lines) return frRes(fr.quote(st, n, size, terr, fin)); return frProposal('frs:' + n + size + terr[0] + (fin ? 'f' : 'n') + ':' + frN(st), 'fr-sign', { n, size, terr, fin }, 'לחתום על הזיכיון', lines); }, apply(st, p) { return frRes(fr.sign(st, p.args.n, p.args.size, p.args.terr, p.args.fin)); } };
BOARD_DECISIONS['fr-set'] = { propose(st, args) { const what = args && ['std', 'renew', 'leave', 'skip'].includes(args.what) ? args.what : '', v = args ? args.value : null; if (!what || !fr.stateOf(st)) return frRes({ ok: false, reason: 'no-unit', text: 'אין החלטה כזאת עכשיו.' });
    const lines = what === 'std' ? fr.stdSheet(st, v === 'lean' ? 'lean' : 'full') : what === 'renew' ? fr.renewSheet(st) : what === 'leave' ? fr.leaveSheet(st) : ['לוותר על ההצעה הזאת: לא משלמים כלום, וההצעה הבאה של בעל מותג מגיעה בעוד חודשיים.'];
    if (!lines) return frRes(what === 'renew' ? fr.renewQuote(st) : { ok: false, reason: 'no-unit', text: 'אין יחידה פעילה.' });
    return frProposal('frx:' + what + ':' + String(v) + ':' + frN(st), 'fr-set', { what, value: v }, { std: 'לשנות את הסטנדרט', renew: 'לחדש את ההסכם', leave: 'לצאת מההסכם', skip: 'לוותר על ההצעה' }[what], lines); },
  apply(st, p) { const { what, value } = p.args; return frRes(what === 'std' ? fr.setStd(st, value === 'lean' ? 'lean' : 'full') : what === 'renew' ? fr.renew(st) : what === 'leave' ? fr.leave(st) : fr.skip(st, fr.stateOf(st).n)); } };
BOARD_DECISIONS['fr-lic'] = { propose(st, args) { const what = args && ['check', 'sign', 'audit', 'end', 'skip'].includes(args.what) ? args.what : '', size = args && args.size === 'b' ? 'b' : 'a'; if (!what || !fr.stateOf(st)) return frRes({ ok: false, reason: 'no-op', text: 'אין החלטה כזאת עכשיו.' });
    const lines = what === 'check' ? fr.licCheckSheet(st) : what === 'sign' ? fr.licSheet(st, size) : what === 'audit' ? fr.licAuditSheet(st) : what === 'end' ? fr.licEndSheet(st) : ['לוותר על המפעיל הזה: לא משלמים כלום, ומפעיל אחר יפנה בעוד חודשיים.'];
    if (!lines) return frRes(what === 'check' ? fr.licCheckQuote(st) : what === 'sign' ? fr.licQuote(st, size) : what === 'audit' ? fr.licAuditQuote(st) : fr.licEndQuote(st));
    return frProposal('frl:' + what + size + ':' + frN(st), 'fr-lic', { what, size }, { check: 'לבדוק הפניות על המפעיל', sign: 'לתת את הרעיון למפעיל', audit: 'לבצע ביקורת על המפעיל', end: 'לסיים עם המפעיל', skip: 'לוותר על המפעיל' }[what], lines); },
  apply(st, p) { const { what, size } = p.args; return frRes(what === 'check' ? fr.licCheck(st) : what === 'sign' ? fr.licSign(st, size) : what === 'audit' ? fr.licAudit(st) : what === 'end' ? fr.licEnd(st) : fr.licSkip(st)); } };
/** Chapter 9 (sim/family.js) [ch9]: the household's decisions — a leave, a policy, the child's monthly deposit and taking it out, the family paper, ending a policy or the parents' help. Each one propose → confirm → apply once. */
const fProposal = (id, kind, args, label, lines) => ({ ok: true, proposal: { id, scene: 'board', instance: 'family', kind, args, label, lines, cost: { money: 0, days: 0 }, confirm: true, exit: false } });
const fRes = (r) => (r.ok ? { ok: true, result: r } : { ok: false, reason: r.reason, text: r.text });
BOARD_DECISIONS['fam-leave'] = { propose(st, args) { const n = (args && args.months) | 0, q = fam.leaveQuote(st, n); return q.ok ? fProposal('fleave:' + n, 'fam-leave', { months: n }, 'להזמין חופשת לידה', FT.leaveSheet(q)) : fRes(q); }, apply(st, p) { return fRes(fam.leave(st, p.args.months)); } };
BOARD_DECISIONS['fam-insure'] = { propose(st, args) { const prod = args && typeof args.prod === 'string' ? args.prod : '', q = fam.insQuote(st, prod); return q.ok ? fProposal('fins:' + prod, 'fam-insure', { prod }, 'לחתום על ' + FT.PROD[prod].name, FT.insSheet(q)) : fRes(q); }, apply(st, p) { return fRes(fam.insure(st, p.args.prod)); } };
BOARD_DECISIONS['fam-save'] = { propose(st, args) { const l = (args && args.level) | 0, q = fam.saveQuote(st, l); return q.ok ? fProposal('fsave:' + l, 'fam-save', { level: l }, l ? 'לקבוע הפקדה חודשית לילד' : 'לעצור את ההפקדה לילד', FT.saveSheet(q)) : fRes(q); }, apply(st, p) { return fRes(fam.setSave(st, p.args.level)); } };
BOARD_DECISIONS['fam-takeout'] = { propose(st) { const q = fam.takeOutQuote(st); return q.ok ? fProposal('fout:' + q.balance, 'fam-takeout', {}, 'למשוך את החיסכון של הילד', FT.takeOutSheet(q)) : fRes(q); }, apply(st) { return fRes(fam.takeOut(st)); } };
BOARD_DECISIONS['fam-doc'] = { propose(st) { const q = fam.docQuote(st); return q.ok ? fProposal('fdoc', 'fam-doc', {}, 'לחתום על מסמך הסדרים משפחתי', FT.docSheet(q)) : fRes(q); }, apply(st) { return fRes(fam.signDoc(st)); } };
BOARD_DECISIONS['fam-end'] = { propose(st, args) { const id = args && typeof args.id === 'string' ? args.id : '', lines = fam.endSheet(st, id); return lines ? fProposal('fend:' + id, 'fam-end', { id }, 'לסיים את ההתחייבות', lines) : { ok: false, reason: 'no-contract', text: 'אין התחייבות פעילה כזאת.' }; }, apply(st, p) { return fRes(fam.endOne(st, p.args.id)); } };
/** Chapter 7 (sim/home.js) [ch7]: the home's decisions — a purchase, the written decision to keep renting, an inspection, a refinancing, a sale, a repair. Each one propose → confirm → apply once. */
const HOM_ARGS = (a) => ({ track: ['prime', 'fixed', 'cpi'].includes(a && a.track) ? a.track : 'prime', months: [180, 240, 300].includes(a && a.months) ? a.months : 240, downBp: Number.isSafeInteger(a && a.downBp) ? a.downBp : null, checked: !!(a && a.checked) });
const homProposal = (id, kind, args, label, lines) => ({ ok: true, proposal: { id, scene: 'board', instance: 'home', kind, args, label, lines, cost: { money: 0, days: 0 }, confirm: true, exit: false } });
BOARD_DECISIONS['home-buy'] = {
  propose(st, args) { const a = HOM_ARGS(args), o = home.currentOffer(st), q = home.quote(st, o, a); if (!q.ok) return { ok: false, reason: q.reason, text: q.text };
    return homProposal('hbuy:' + o.n + ':' + a.track + ':' + a.months + ':' + q.downBp + ':' + (a.checked ? 1 : 0), 'home-buy', { ...a, n: o.n }, 'לקנות את הדירה', home.sheet.buy(q)); },
  apply(st, p) { const o = home.currentOffer(st); if (o.n !== p.args.n) return { ok: false, reason: 'stale', text: 'הדירה שעל השולחן כבר לא אותה דירה.' }; const r = home.buy(st, o, p.args); return r.ok ? { ok: true, result: r } : { ok: false, reason: r.reason, text: r.text }; },
};
BOARD_DECISIONS['home-rent'] = {
  propose(st) { const o = home.currentOffer(st), q = home.quote(st, o, {}); if (!q.offer) return { ok: false, reason: q.reason, text: q.text };
    return homProposal('hrent:' + o.n, 'home-rent', { n: o.n }, 'להמשיך לשכור', home.sheet.rent(q)); },
  apply(st, p) { const o = home.currentOffer(st); if (o.n !== p.args.n) return { ok: false, reason: 'stale', text: 'הדירה שעל השולחן כבר לא אותה דירה.' }; const r = home.decideRent(st); return r.ok ? { ok: true, result: r } : { ok: false, reason: r.reason, text: 'אי אפשר להחליט כך עכשיו.' }; },
};
BOARD_DECISIONS['home-inspect'] = {
  propose(st) { const o = home.currentOffer(st), fee = home.inspectionFee(st), done = st.world.home && st.world.home.insp === o.n;
    if (done) return { ok: false, reason: 'done', text: 'הדירה הזאת כבר נבדקה.' };
    return homProposal('hinsp:' + o.n, 'home-inspect', { n: o.n }, 'בדיקת מהנדס', [`בדיקה של ${o.name}: ${fmt(fee)}.`, 'הבדיקה מראה אם יש ליקוי בדירה. ליקוי שנמצא לפני הקנייה מוריד 80% מעלות התיקון מהמחיר; ליקוי שלא נבדק יוצא בחודשים שאחרי הקנייה.']); },
  apply(st, p) { const o = home.currentOffer(st); if (o.n !== p.args.n) return { ok: false, reason: 'stale', text: 'הדירה שעל השולחן כבר לא אותה דירה.' }; const r = home.inspect(st, o.n); return r.ok ? { ok: true, result: r } : { ok: false, reason: r.reason, text: r.text }; },
};
BOARD_DECISIONS['home-refi'] = {
  propose(st, args) { const t = ['prime', 'fixed', 'cpi'].includes(args && args.track) ? args.track : 'prime', q = home.refiQuote(st, t); if (!q.ok) return { ok: false, reason: q.reason, text: q.text };
    return homProposal('hrefi:' + t + ':' + q.balance, 'home-refi', { track: t }, 'למחזר את המשכנתה', home.sheet.refi(q)); },
  apply(st, p) { const r = home.refinance(st, p.args.track); return r.ok ? { ok: true, result: r } : { ok: false, reason: r.reason, text: r.text }; },
};
BOARD_DECISIONS['home-sell'] = {
  propose(st, args) { const quick = !!(args && args.quick), q = home.sellQuote(st, quick); if (!q.ok) return { ok: false, reason: q.reason, text: q.text };
    return homProposal('hsell:' + (quick ? 'q' : 'n'), 'home-sell', { quick }, quick ? 'למכור מהר' : 'למכור', home.sheet.sell(q, { quick, range: q.range })); },
  apply(st, p) { const r = home.sell(st, !!p.args.quick); return r.ok ? { ok: true, result: r } : { ok: false, reason: r.reason, text: r.text }; },
};
BOARD_DECISIONS['home-unlist'] = {
  propose(st) { const p = home.homeOf(st); if (!p || p.status !== 'listed') return { ok: false, reason: 'not-listed', text: 'הדירה לא מוצעת למכירה.' };
    return homProposal('hunl:' + p.id + ':' + p.listing.since, 'home-unlist', {}, 'להוריד מהשוק', ['הדירה יורדת מהשוק ונשארת שלך. מכירה חדשה תהיה החלטה חדשה.']); },
  apply(st) { const r = home.unlistHome(st); return r.ok ? { ok: true, result: r } : { ok: false, reason: r.reason, text: r.text }; },
};
BOARD_DECISIONS['home-repair'] = {
  propose(st) { const p = home.homeOf(st); if (!p || !p.request) return { ok: false, reason: 'no-request', text: 'אין תיקון שמחכה.' };
    return homProposal('hrep:' + p.id + ':' + p.request.since, 'home-repair', {}, 'לתקן עכשיו', [`התיקון עולה ${fmt(p.request.cost)}.`, p.care === 'prompt' ? 'אם לא מתקנים עכשיו, התיקון משולם ביום החיובים הבא.' : 'תיקון שמחכה יותר מדי עולה 30% יותר.']); },
  apply(st) { const r = home.repairNow(st); return r.ok ? { ok: true, result: r } : { ok: false, reason: r.reason, text: 'אין תיקון שמחכה.' }; },
};
BOARD_DECISIONS.consult = {
  propose(st, args) {
    const topic = args.topic, T = typeof topic === 'string' && Object.prototype.hasOwnProperty.call(advisor.TOPICS, topic) ? advisor.TOPICS[topic] : null;
    if (!T) return { ok: false, reason: 'bad-topic', text: 'אין שאלה כזאת ליועץ.' };
    const answer = advisor.ruleAnswer(st, topic, advisorView(st)), id = 'adv:' + topic + ':' + hashStr(JSON.stringify(answer)).toString(36), stored = !!st.advisor.answered[id];
    if (!stored && st.advisor.pending && st.advisor.pending.id !== id) return { ok: false, reason: 'busy', text: 'שאלה אחרת ליועץ עדיין פתוחה.' };
    if (!stored && advisor.left(st) <= 0) return { ok: false, reason: 'no-quota', text: 'לא נשארו שאלות ליועץ. שאלות נוספות מתקבלות באבני דרך, והעזרה על המסך ועל הכללים תמיד חינם.' };
    return { ok: true, proposal: { id, scene: 'board', instance: 'advisor', kind: 'consult', args: { topic }, label: 'לשאול את היועץ: "' + T.question + '"', cost: { money: 0, days: 0 }, confirm: true, exit: false, question: stored ? 0 : 1,
      lines: ['השאלה: ' + T.question, stored ? 'התשובה לשאלה הזאת, במצב הזה, כבר שמורה: לפתוח אותה שוב לא נספר כשאלה.' : `זה ישתמש בשאלה אחת מתוך ${advisor.left(st)} שנשארו.`, 'התשובה מסבירה את המצב לפי מה שידוע היום. היא לא יודעת מה יקרה, ולא מחליטה במקומך.'] } };
  },
  apply(st, p) {
    const stored = st.advisor.answered[p.id];
    if (stored) return { ok: true, result: { kind: 'consult', topic: p.args.topic, consumed: 0, answer: stored.answer, lines: answerLines(stored.answer) } };
    const answer = advisor.ruleAnswer(st, p.args.topic, advisorView(st)), r1 = advisor.request(st, p.id, p.args.topic);
    if (!r1.ok) return { ok: false, reason: r1.reason, text: 'לא נשארו שאלות ליועץ.' };
    const r2 = advisor.resolve(st, p.id, answer); if (!r2.ok) return { ok: false, reason: r2.reason, text: 'לא נשארו שאלות ליועץ.' };
    return { ok: true, result: { kind: 'consult', topic: p.args.topic, consumed: r2.consumed, answer: r2.answer, lines: answerLines(r2.answer) } };
  },
};
/** Help about the screen and the rules — free, and it cannot touch the game: no state goes in. (advisor.help) */
export const help = advisor.help;
export const helpTopics = advisor.helpTopics;

Object.assign(BOARD_DECISIONS, WORLD_DECISIONS);       // promotion, study, property, fund, the offer abroad (globe/decisions.js)
const flow = makeFlow({ scenes: SCENES, handlers: HANDLERS, boardDecisions: BOARD_DECISIONS, quietBlock: (st) => (storyCard(st) ? 'card' : null) });      // rules ≥ 6: a card that waits for an answer is a decision — no skip over it
/**
 * THE STORY IS PART OF THE GAME: every month that passes on the board runs the story hook (js/lifesim/story.js) on pay
 * day — it reads state.signals (what the board and the scenes did), puts a card on the table, applies the answer the
 * player left in state.plan.event = {id, choice}. A caller passes nothing to get it. env.hooks replaces it:
 *   dispatch(st, action)                          the game, with the story
 *   dispatch(st, action, {hooks: {}})             the economy alone (balance tools, tests that measure only the simulation)
 *   dispatch(st, action, {hooks: {story: fn}})    another hook
 */
export const HOOKS = Object.freeze({ story: story.hook });
const withHooks = (env) => (env && env.hooks !== undefined ? env : { ...(env || {}), hooks: HOOKS });
export const { allowed, sceneView } = flow;
export const quietStretch = (st) => flow.quiet(st);
export const dispatch = (st, action, env) => flow.dispatch(st, action, withHooks(env));
export const resume = (st, env) => flow.resume(st, withHooks(env));
export const advance = (st, days, env) => clock.advance(st, days, { handlers: HANDLERS, hooks: withHooks(env).hooks || {} });
/** The story card on the table, rendered for this player (null when there is none) — the same object story.card() gives. */
export const storyCard = (st) => story.card(st, { freeBlocks: simView(st).freeBlocks == null ? undefined : simView(st).freeBlocks });

/** What the globe screen and its list alternative show: chapters, countries, assets, goals, history (globe/model.js). Pure. */
export { worldView };

/** What the board screen shows. Pure. */
export function boardView(st) {
  const v = simView(st), open = st.scenes.open ? st.scenes.list[st.scenes.open] : null, biz = business.activeBusiness(st), next = clock.cycleNext(st);
  return {
    date: clock.dateOf(st.clock.day), dateText: clock.dateText(st.clock.day), age: ageYears(st), status: st.status,
    flow: st.flow.state, allowed: allowed(st), turn: st.board.turn, pos: st.board.pos, laps: st.board.laps,
    squares: board.squares(st), current: st.flow.cur ? { id: st.flow.cur.id, kind: st.flow.cur.kind, dice: st.flow.cur.dice || null, to: st.flow.cur.to == null ? null : st.flow.cur.to } : null,
    cash: st.household.cash, netWorth: netWorth(st), netWorthBook: netWorthBook(st), outgo: v.outgo, job: st.job ? st.job.id : null,
    // netWorth is the conservative number (assets at what they would fetch today); netWorthBook carries them at what was paid
    assets: st.assets.filter((a) => a.status === 'active').map((a) => ({ id: a.id, kind: a.kind, name: a.name, book: a.book, realisable: realisable(a) })),
    turnDays: board.turnDaysOf(st), nextTurn: clock.preview(st, board.turnDaysOf(st)),                // "the next turn takes 5 days and meets: pay day"
    ...(rulesOf(st).v6 ? { quiet: (() => { const q = flow.quiet(st); return { ok: q.ok, turns: q.turns, reason: q.ok ? null : q.reason, label: 'לדלג עד ההחלטה הבאה', nextDay: q.ok ? q.nextDay : null }; })() } : {}),      // rules ≥ 6: the quiet-stretch skip (flow.js quietStretch)
    nextCycle: next ? { kind: next.kind, day: next.due, text: clock.dateText(next.due), inDays: next.due - st.clock.day } : null,
    plan: st.plan,
    openScene: open ? { scene: open.scene, instance: open.id, title: open.name, price: open.price, deadline: open.deadline, daysLeft: open.deadline - st.clock.day, visitDays: CAL.visitDays } : null,
    business: biz ? { id: biz.id, name: biz.name, months: biz.months, last: biz.last, book: biz.book, realisable: realisable(biz) } : null,
    lastTime: clock.describe(st.clock.last),
    // the story (additive): the card that waits for an answer — answered with {type:'plan', choice:{event:{id, choice}}},
    // which the next pay day reads — and what the story did on the last pay day
    // the advisor (additive): what is left, what can be asked from the board, the answers already given, the milestones
    advisor: { left: advisor.left(st), quota: st.advisor.quota, used: st.advisor.used, topics: Object.keys(advisor.TOPICS).map((id) => ({ id, label: advisor.TOPICS[id].label, question: advisor.TOPICS[id].question })),
      answers: Object.keys(st.advisor.answered).map((id) => ({ id, topic: st.advisor.answered[id].topic, month: st.advisor.answered[id].m, answer: st.advisor.answered[id].answer })).slice(-6),
      milestones: advisor.milestoneList(st), help: advisor.helpTopics() },
    ...(st.world && st.world.opened && st.world.opened[7] != null ? { home: home.view(st) } : {}),      // [ch7]
    ...(fam.stateOf(st) ? { family: fam.view(st) } : {}),      // [ch9]
    ...(rec.stateOf(st) ? { recession: rec.view(st) } : {}),      // [ch11]
    ...(lic.stateOf(st) ? { licence: lic.view(st) } : {}),      // [ch12]
    ...(fx.stateOf(st) ? { fx: fx.view(st) } : {}),      // [ch13]
    ...(fr.stateOf(st) ? { fr: fr.view(st) } : {}),      // [ch14]
    ...(sc.stateOf(st) ? { sc: sc.view(st) } : {}),      // [ch15]
    ...(cm.stateOf(st) ? { cm: cm.view(st) } : {}),      // [ch16]
    ...(vo.stateOf(st) ? { vo: vo.view(st) } : {}),      // [ch17]
    ...(ql.stateOf(st) ? { ql: ql.view(st) } : {}),      // [ch18]
    ...(hd.stateOf(st) ? { hd: hd.view(st) } : {}),      // [ch19]
    ...(cy.stateOf(st) ? { cy: cy.view(st) } : {}),      // [ch21]
    ...(rm.stateOf(st) ? { rm: rm.view(st) } : {}),      // [ch20]
    ...(lg.stateOf(st) ? { lg: lg.view(st) } : {}),      // [ch22]
    ...(sp.opened(st) || (Array.isArray(st.contracts) && st.contracts.some((c) => c && c.kind === 'import')) ? { supply: sp.view(st) } : {}),      // [ch10]
    ...(xp.opened(st) || (Array.isArray(st.contracts) && st.contracts.some((c) => c && c.kind === 'export')) ? { xport: xp.view(st) } : {}),      // [ch8]
    ...(Array.isArray(st.contracts) && st.contracts.length ? (() => { const pv = partnership.view(st); return pv.active || pv.proposals.length ? { partnership: pv } : {}; })() : {}),
    ...(branch.branchOf(st) ? { branch: branch.view(st) } : {}),           // chapter 6: the second branch (sim/branch.js view)
    chapter: currentChapter(st),           // the goals of the chapter BEING PLAYED with what exactly is counted (rows[]); .chapter is its number
    chapters: st.world ? chapterList(st).filter((c) => c.opened != null).map((c) => ({ n: c.n, name: c.name, status: c.status, opened: c.opened, completed: c.completed })) : [{ n: 1, name: 'השנה הראשונה', status: 'current', opened: 0, completed: null }],
    card: storyCard(st), storyEvents: st.story && st.story.last ? st.story.last.events : [],
  };
}
