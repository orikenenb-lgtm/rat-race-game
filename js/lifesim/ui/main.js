// מסלול חיים — UI entry (life.html). The playable 2D layer of board → scene → board (brief v2 §1); the 3D view will sit on
// the same contract later. Rules of this layer (docs/life-sim/CONTRACT-scene.md §1):
//   • it draws game.boardView(state) / game.sceneView(state) and sends game.dispatch(state, action) — nothing else moves the game;
//   • it never writes the state and never computes money, odds or availability;
//   • after every accepted action the store saves, and the screen is rebuilt from the state that was saved.
// Behind the flag `lifesim` (js/flags.js, default off): without it this page shows a closed notice and loads no save.
import { flag } from '../../flags.js';
import { reducedMotion, initMotion } from '../../motion.js';
import { createStore, L } from './store.js';
import { h, rich, money, num, days, lines, pct, resetActs, handlerOf } from './dom.js';
import { SAVE_REASON, logLine, FLOW_NAME, jobNameOf } from './text.js';
import { snap, notes } from './journal.js';
import { renderOpening, newSeed } from './views/opening.js';
import { renderBoard } from './views/board.js';
import { renderScene, scene3d } from './views/scene.js';
import { story3d } from './views/story3d.js';
import { renderStatus, renderLedger } from './views/status.js';
import { renderPlan } from './views/plan.js';
import { renderAdvisor } from './views/advisor.js';
import { renderSummary } from './views/summary.js';
import { renderGlobe } from './views/globe.js';

const root = document.getElementById('lsApp'), viewEl = document.getElementById('lsView'), dlg = document.getElementById('lsDlg'), live = document.getElementById('lsLive');
const LOBBY = './index.html?ff=lifesim';
const ROLL_MS = 650, STEP_MS = 120;
const TABS = [['board', 'הלוח', '🎲'], ['status', 'המצב שלי', '📊'], ['plan', 'תוכנית', '🗓'], ['ledger', 'חשבון', '🧾'], ['globe', 'גלובוס', '🌍'], ['advisor', 'יועץ ועזרה', '🧭']];
const toastEl = document.getElementById('lsToast');

let store = null, timer = null, wantFocus = null;
const ui = { screen: 'loading', tab: 'board', opening: null, last: null, pawnAt: null, sceneLast: null, lastLine: null, ask: null, error: null, autoNote: null,
  broken: null, online: typeof navigator === 'undefined' ? true : navigator.onLine !== false, planDraft: null, applyHours: 'full', sceneStuck: false, fatal: null, sceneTab: 'known', advLast: null, helpOpen: null, turnNotes: [], loan: null, repay: null,
  globe: { mode: null, country: 'il', asset: null, chapters: false } };      // the globe screen (views/globe.js): 3D or list, the country and the asset whose card is open
const trig = () => { const a = document.activeElement; return a && a.dataset ? a.dataset.k || null : null; };
const freshOpening = () => ({ step: 1, seed: newSeed(), bg: null, dream: null, job: undefined, keep: true, seedErr: null, gender: ['m', 'f', 'n'].includes(store && store.prefs().form) ? store.prefs().form : 'n' });

/* ------------------------------------------------------------ talking to the engine */
function announce(text) { live.textContent = ''; setTimeout(() => { live.textContent = text; }, 30); }
/** A short visible line at the bottom of the screen (and the same text for a screen reader): a tap is never silent. */
let toastT = null;
function toast(text, kind = '') {
  announce(text); if (!toastEl) return;
  toastEl.textContent = text; toastEl.dataset.kind = kind; toastEl.hidden = false;
  clearTimeout(toastT); toastT = setTimeout(() => { toastEl.hidden = true; }, Math.min(7000, 2600 + text.length * 45));
}
const REFUSED = { 'not-allowed': 'הפעולה הזאת לא אפשרית ברגע זה.', stale: 'התור הזה כבר שוחק.', 'stale-proposal': 'ההצעה שעל המסך התחלפה. אפשר לנסות שוב.', ended: 'החיים האלה הסתיימו.', failed: 'משהו השתבש, ושום דבר לא השתנה. אפשר לנסות שוב.', foreign: 'המשחק נפתח בלשונית אחרת. צריך לטעון מחדש כדי להמשיך כאן.' };

function newLog(st, mark) {
  const log = st.log; let i = log.length - 1;
  if (mark.last != null) { while (i >= 0 && JSON.stringify(log[i]) !== mark.last) i--; } else i = -1;
  const fresh = mark.last != null && i < 0 ? log.filter((e) => e.m === st.month) : log.slice(i + 1);
  const form = L.lang.formOf(st); return fresh.map((e) => logLine(e, form)).filter(Boolean);
}
/** What an accepted (or refused) action means for the screen. Only UI memory changes here. */
function absorb(a, r, events) {
  const st = store.state;
  if (!r.ok) { ui.error = r.text || REFUSED[r.reason] || 'הפעולה לא התקבלה (' + r.reason + ').'; announce(ui.error); return; }
  ui.error = null;
  const t = a.type;
  if (t === 'roll') { ui.pawnAt = r.turn.from; ui.autoNote = null; ui.dice = r.turn.dice; ui.turnNotes = []; announce(`יצא ${r.turn.dice[0]} ועוד ${r.turn.dice[1]}. הכלי זז ${r.turn.steps} משבצות.`); }
  else if (t === 'rollDone') { /* the pawn starts to walk */ }
  else if (t === 'moveDone' || t === 'skip') ui.pawnAt = null;
  else if (t === 'skipQuiet') {       // rules ≥ 6: the quiet-stretch skip — one short summary of what the skipped turns did
    const k = r.skipped; ui.pawnAt = null; ui.turnNotes = []; ui.dice = null;
    ui.last = { title: 'דילגתי עד ההחלטה הבאה', text: k.text, amount: k.cash, time: [], events, story: [], dice: null, lines: k.lines || [] };
    announce(k.text); wantFocus = wantFocus || '[data-k="roll"]';
  }
  else if (t === 'land' || t === 'revisit') {
    if (t === 'revisit') ui.turnNotes = [];
    const turn = st.flow.cur, name = t === 'land' && turn && turn.to != null ? (turn.type ? L.board.squareOfTurn(turn) : L.board.squareAt(turn.to, st)).name : null;
    ui.last = { title: t === 'revisit' ? 'חזרת להצעה הפתוחה' : 'נחתת על: ' + name, text: r.landed ? r.landed.text : r.scene ? 'נכנסים לסצנה.' : r.choice ? 'יש כאן בחירה קטנה: ' + r.choice.label + '.' : null, amount: r.landed ? r.landed.amount : 0,
      time: r.time ? r.time.lines : [], events, story: ui.turnNotes, dice: t === 'land' ? ui.dice : null, lines: r.landed && r.landed.unpaid > 0 ? ['לא היה מספיק בחשבון: ' + L.money.fmt(r.landed.unpaid) + ' נשארו כחוב שלא שולם.'] : [] };
    if (r.scene) { ui.sceneLast = null; ui.lastLine = null; ui.tab = 'board'; ui.sceneTab = 'known'; wantFocus = '#lsH'; }
    ui.sceneTurn = !!r.scene;
    announce(ui.last.title + (ui.last.text ? '. ' + ui.last.text : ''));
  } else if (t === 'ask') { ui.lastLine = r.line; announce(r.line.who + ': ' + r.line.text); }
  else if (t === 'talk') { ui.lastLine = null; ui.sceneTab = 'talk'; wantFocus = '#lsDlgH'; }
  else if (t === 'apply') {
    const p = ui.applying || {}, res = r.result || {};
    if (p.scope === 'short') { if (ui.last && r.landed) { ui.last.text = r.landed.text; ui.last.amount = r.landed.amount; announce(r.landed.text); } }
    else if (p.scope === 'board' && p.kind === 'consult') {
      if (r.applied) { ui.advLast = { topic: res.topic, consumed: res.consumed, answer: res.answer }; ui.tab = 'advisor'; wantFocus = '#advAnsH'; announce('התשובה של היועץ הגיעה.'); }
      else { ui.error = r.text || 'השאלה לא נשלחה. שום שאלה לא נוצלה.'; announce(ui.error); }
    } else if (p.scope === 'board') {
      const world = !!L.worldDecisions.DECISIONS[p.kind] || ui.tab === 'globe';                            // a decision of the globe screen (globe/decisions.js): its own lines, shown there
      if (world) wantFocus = '#lsGlobeResH';
      ui.last = r.applied ? { title: p.label + ' — בוצע', world, lines: Array.isArray(res.lines) ? res.lines : res.proceeds != null ? ['נכנסו לחשבון ' + L.money.fmt(res.proceeds) + ' ממכירת המלאי והציוד.', res.lease ? 'שולמו ' + L.money.fmt(res.lease) + ' על סיום חוזה השכירות.' : null, res.writeOff > 0 ? 'נרשם הפסד של ' + L.money.fmt(res.writeOff) + ' על ההשקעה.' : null, res.loanLeft > 0 ? 'החוב על קניית החנות (' + L.money.fmt(res.loanLeft) + ') נשאר.' : null].filter(Boolean) : [], time: [], events, story: ui.turnNotes }
        : { title: 'לא בוצע', world, lines: [r.text || 'ההחלטה כבר לא אפשרית. שום דבר לא השתנה.'], time: [], events: [] };
      announce(ui.last.title);
    } else {
      ui.sceneLast = r.applied ? { title: (p.label || 'בוצע') + (r.repeat ? ' (כבר נעשה — זו אותה תוצאה)' : ''), lines: res.lines || [], time: res.time ? res.time.lines.concat(events) : events }
        : { title: 'לא בוצע — שום דבר לא השתנה', lines: [r.text || 'ההחלטה כבר לא אפשרית.'], time: [] };
      wantFocus = '#lsResH';
      if (r.applied && ui.last && ui.sceneTurn) ui.last = { ...ui.last, text: ui.sceneLast.title, lines: ui.sceneLast.lines.slice(0, 4) };     // the second review, S8: after a reload inside the scene, "מה קרה" tells the decision, not "נכנסים לסצנה"
      announce(ui.sceneLast.title + '. ' + ui.sceneLast.lines.join(' '));
    }
    ui.applying = null;
  } else if (t === 'returned') {
    const keep = ui.last || { time: [], events: [], dice: null }, story = ui.turnNotes;
    if (ui.sceneTurn && r.last && r.last.exit) ui.last = { title: 'חזרת ללוח עם החלטה', lines: r.last.lines, time: keep.time, events: keep.events, dice: keep.dice, story };
    else if (ui.sceneTurn && r.turn && ['college', 'bank', 'realty'].includes(r.turn.type)) ui.last = { title: 'חזרת ללוח בלי להחליט', lines: ['הביקור הזה הסתיים, ושום דבר לא שולם. בפעם הבאה שנוחתים כאן מתחיל ביקור חדש.'], time: keep.time, events: keep.events, dice: keep.dice, story };
    else if (ui.sceneTurn) ui.last = { title: 'חזרת ללוח בלי להחליט', lines: ['שום דבר לא אבד: מה ששאלת ובדקת שמור, וההצעה נשארת פתוחה עד סוף התוקף שלה.'], time: keep.time, events: keep.events, dice: keep.dice, story };
    ui.sceneTurn = false; ui.sceneLast = null; ui.lastLine = null; ui.sceneStuck = false; wantFocus = wantFocus || '[data-k="roll"]';
  } else if (t === 'confirm') ui.applying = { ...st.flow.cur.pending };
  else if (t === 'cancel' && r.landed) { if (ui.last) { ui.last.text = r.landed.text; ui.last.amount = 0; } ui.applying = null; announce(r.landed.text); }      // a small choice of the turn that was given up
  else if (t === 'plan' && a.choice && a.choice.apply) store.setPrefs({ lastApply: a.choice.apply, ...(store.prefs().keep ? { keep: a.choice.apply, keepHours: a.choice.hours || 'full' } : {}) });
}
/** The engine's own next step for a state that needs no decision from the player (null when the player must act). */
function autoStep(st) {
  const s = st.flow.state, rm = reducedMotion();
  if (s === 'rolling' || s === 'moving') return rm ? { type: 'skip' } : null;      // reduced motion: no dice and no walk (CONTRACT-scene §2 `skip`)
  if (s === 'landing') return { type: 'land' };
  if (s === 'scene-loading') return scene3d.loading(ctx);                          // the plain view when the player chose it; else the 3D stage answers sceneReady / sceneFailed (views/scene.js)
  if (s === 'applying') return { type: 'apply' };
  if (s === 'returning') return scene3d.leaving(ctx) ? null : { type: 'returned' };   // the stage plays the way out and sends `returned` itself
  return null;
}
function one(action) {
  const st = store.state, mark = { last: st && st.log.length ? JSON.stringify(st.log[st.log.length - 1]) : null };
  if (action.type === 'apply' && st && st.flow.cur && st.flow.cur.pending && !ui.applying) ui.applying = { ...st.flow.cur.pending };
  const before = snap(st), r = store.send(action);
  if (r.ok && store.state) { const ns = notes(before, store.state); if (ns.length) { ui.turnNotes.push(...ns); store.addJournal(ns); } }
  absorb(action, r, r.ok && store.state ? newLog(store.state, mark) : []);
  return r;
}
/** Send one action, then let the engine finish whatever needs no decision; draw once at the end. */
function send(action, focusKey) {
  clearTimeout(timer); timer = null; if (toastEl) toastEl.hidden = true;
  const r = one(action);
  if (r.ok) { settle(); if (ui.last && !ui.last.restored) store.setLast(ui.last); }
  if (focusKey && !wantFocus) wantFocus = '[data-k="' + focusKey + '"]';
  render();
  return r;
}
function settle() {
  for (let g = 0; g < 12; g++) { const a = autoStep(store.state); if (!a) break; const r = one(a); if (!r.ok) { if (store.state.flow.state === 'scene-loading') ui.sceneStuck = true; break; } }
  keepApplying();
  schedule();
}
/** Animations are pictures of a turn that is already decided and saved: the timers only say when to send rollDone / moveDone. */
function schedule() {
  clearTimeout(timer); timer = null;
  const st = store.state; if (!st) return;
  const s = st.flow.state, c = st.flow.cur;
  if (s === 'rolling') timer = setTimeout(() => send({ type: 'rollDone' }), ROLL_MS);
  else if (s === 'moving') {
    const size = L.board.SIZE; if (ui.pawnAt == null) ui.pawnAt = c.from;
    if (ui.pawnAt === c.to) timer = setTimeout(() => send({ type: 'moveDone' }), STEP_MS);
    else timer = setTimeout(() => { ui.pawnAt = (ui.pawnAt + 1) % size; render(); schedule(); }, STEP_MS);
  }
}
/** "להמשיך להגיש כל חודש": an application is a one-time request of the plan; the player may ask the UI to send it again. */
function keepApplying() {
  const st = store.state, p = store.prefs(); if (!p.keep || !st || st.status !== 'active') return;
  if (st.job && !st.job.ending) { store.setPrefs({ keep: null }); ui.autoNote = 'התקבלת לעבודה, ולכן הפסקנו להגיש מועמדות.'; return; }
  if (st.flow.state !== 'board-ready') return;
  const job = L.jobById(p.keep); if (!job || !L.canApply(st, job)) { store.setPrefs({ keep: null }); return; }
  if (st.plan.apply) return;                                                        // already waiting for an answer
  const r = store.send({ type: 'plan', choice: { apply: job.id, hours: p.keepHours === 'part' ? 'part' : 'full' } });
  if (r.ok && st.month > 0) ui.autoNote = 'הגשנו שוב מועמדות: ' + jobNameOf(st, job) + ' (ביקשת להמשיך להגיש כל חודש).';
}

/* ------------------------------------------------------------ what the views may call */
const ctx = {
  get st() { return store.state; }, get view() { return L.game.sceneView(store.state); }, get store() { return store; }, ui, send, announce, toast, lobby: LOBBY,
  journal() { return store.journal(); },
  /** Another screen of the game, with the keyboard focus on a heading of it. */
  go(tab, focusId) { ui.tab = tab; if (tab !== 'plan') ui.planDraft = null; wantFocus = '#' + (focusId || 'lsH'); render(); },
  skip() { return send({ type: 'skip' }, 'roll'); },
  /** rules ≥ 6: "לדלג עד ההחלטה הבאה" — the quiet turns before the next event are played in one action (flow.js skipQuiet). */
  skipQuiet() { ui.tab = 'board'; return send({ type: 'skipQuiet' }, 'roll'); },
  sceneTab(id, focus) { ui.sceneTab = id; if (focus) wantFocus = '#lsSec-' + id; render(); },
  /** "להמשיך לפי הכללים החדשים" — a life that started on older rules (a migrated save). Explained first; cannot be undone. */
  askUpgrade() {
    const st = store.state, ended = st.status !== 'active'; ui.trigger = trig();
    ui.ask = { id: 'upgrade', title: 'להמשיך לפי הכללים החדשים?', yes: 'כן, לעבור לכללים החדשים', cost: { money: 0, days: 0 }, time: null,
      lines: ['מה נשאר כמו שהוא: הכסף, החובות, העבודה, העסק, האנשים והסיפור.',
        'מה משתנה: יעדי הפרק נספרים גם מעסק ולא רק ממשכורת; כרית ביטחון, חודשים נקיים וגידול בשווי נספרים רק כל עוד הם מתקיימים; השווי הנקי סופר עסק לפי מה שאפשר לקבל עליו היום.',
        'מה נוסף: שאלות ליועץ באבני דרך, מעבר לחדר זול יותר, ותקרה לחוב של הסדר חוב.',
        'מה נעשה קשה יותר: הוצאות לא צפויות גדולות יותר, עבודה פחות בטוחה, ואנרגיה נמוכה מסכנת את העבודה.',
        ended ? 'החיים האלה נעצרו בקריסה. בכללים החדשים הקריסה הופכת להסדר חוב, והחיים ממשיכים מאותה נקודה.' : null,
        'אי אפשר לחזור לכללים הקודמים אחר כך.'].filter(Boolean),
      run: () => { const r = store.upgrade(); if (!r.ok) { ui.error = 'המעבר לא התבצע (' + r.reason + '). שום דבר לא השתנה.'; return render(); }
        ui.tab = 'board'; ui.last = { title: 'עברת לכללים החדשים', lines: [r.revived ? 'הקריסה הפכה להסדר חוב, והחיים ממשיכים. הפירוט במסך "המצב שלי".' : 'מהחודש הבא הכול נספר לפי הכללים החדשים. מה שנצבר נשאר.'], time: [], events: [], story: [] };
        store.setLast(ui.last); wantFocus = '#lsLastH'; toast('עברת לכללים החדשים.'); settle(); render(); } };
    render();
  },
  askNewLife() {
    const st = store.state; ui.trigger = trig();
    ui.ask = { id: 'new-life', title: 'להתחיל חיים חדשים?', lines: ['החיים הנוכחיים (קוד ' + st.seed + ', ' + L.clock.dateText(st.clock.day) + ') יוחלפו בחיים חדשים.', 'אי אפשר לבטל את זה אחר כך.'], cost: { money: 0, days: 0 }, time: null, yes: 'כן, חיים חדשים',
      run: () => { Object.assign(ui, { screen: 'opening', opening: freshOpening(), last: null, advLast: null, turnNotes: [] }); store.state = null; wantFocus = '#lsH'; render(); } };
    render();
  },
  redraw(focus) { if (focus) wantFocus = '#' + focus; render(); },
  roll() { ui.tab = 'board'; return send({ type: 'roll', turn: 't' + (store.state.board.turn + 1) }, 'roll'); },
  propose(kind, args) { ui.trigger = trig(); return send({ type: 'propose', kind, args: args || {} }); },
  ask(q) { return send({ type: 'ask', q }, 'ask-' + q); },
  leave() { return send({ type: 'leave' }); },
  /** Going back to the open offer costs a day and the engine asks no confirmation for it — so this layer does (brief v2 §14). */
  askRevisit() {
    ui.trigger = trig();
    const st = store.state, pv = L.clock.preview(st, L.CAL.visitDays);
    ui.ask = { id: 'revisit', title: 'לחזור להצעה הפתוחה', lines: ['זה לוקח ' + days(L.CAL.visitDays) + ' — עד ' + pv.toText + '.', 'בלי תשלום. אפשר לצאת משם שוב בלי להחליט.'], cost: { money: 0, days: L.CAL.visitDays }, time: pv, yes: 'לחזור להצעה', run: () => send({ type: 'revisit' }) };
    render();
  },
  askQuit() { ui.trigger = trig(); ui.ask = { id: 'quit', title: 'להתפטר מהעבודה', lines: ['ההודעה נכנסת לתוקף ביום המשכורת הקרוב. החודש הזה עוד משולם, ואחריו אין שכר.', 'אפשר לבטל את ההודעה עד אז.'], cost: { money: 0, days: 0 }, time: null, yes: 'להודיע על עזיבה', run: () => send({ type: 'plan', choice: { quit: true } }, 'pl-quit') }; render(); },
  startLife(o) {
    if (ui.busy) return; ui.busy = true;
    const r = store.start(o.seed, { bg: o.bg || undefined, dream: o.dream || undefined, gender: o.gender || 'n' });
    ui.busy = false;
    if (!r.ok) { ui.error = 'אי אפשר לשמור במכשיר הזה (' + r.reason + '). בלי שמירה אי אפשר להתחיל.'; store.state = null; return render(); }
    store.setPrefs({ keep: o.job && o.keep !== false ? o.job : null, keepHours: 'full', lastApply: o.job || null });
    if (o.job) store.send({ type: 'plan', choice: { apply: o.job } });
    Object.assign(ui, { screen: 'game', tab: 'board', last: null, sceneLast: null, opening: null, error: null, autoNote: null, planDraft: null, advLast: null, turnNotes: [], loan: null, repay: null });
    wantFocus = '#lsH'; announce('החיים התחילו. הלוח מוכן.'); render();
  },
};

/* ------------------------------------------------------------ the confirmation sheet (engine proposals + two UI questions) */
function dialogModel() {
  const st = store && store.state;
  if (ui.ask) return { ...ui.ask, engine: false };
  if (ui.screen === 'game' && st && st.flow.state === 'confirm') { const p = st.flow.cur.pending; return { id: p.id, title: p.label, lines: p.lines, cost: p.cost, time: p.time || null, oddsBp: p.oddsBp, no: p.no || null, yes: p.yes ? p.yes : p.scope === 'short' ? 'לשלם' : p.insult ? 'להציע בכל זאת' : p.kind === 'consult' ? (p.question === 0 ? 'לפתוח את התשובה השמורה' : 'לשאול (שאלה אחת)') : 'לאשר', engine: true, exit: p.exit, insult: p.insult || null, question: p.kind === 'consult' && p.scope === 'board' ? p.question : null }; }
  return null;
}
function confirmYes() {
  const m = dialogModel(); if (!m) return;
  if (m.engine) return send({ type: 'confirm', id: m.id });
  ui.ask = null; if (ui.trigger) wantFocus = '[data-k="' + ui.trigger + '"]'; m.run();
}
function confirmNo() {
  const m = dialogModel(); if (!m) return;
  if (ui.trigger) wantFocus = '[data-k="' + ui.trigger + '"]';
  if (m.engine) send({ type: 'cancel' }); else { ui.ask = null; render(); }
  if (!m.no) announce('בוטל. שום דבר לא השתנה.');
}
function renderDialog() {
  const m = dialogModel();
  if (!m) { if (dlg.open) dlg.close(); dlg.replaceChildren(); return; }
  const c = m.cost || { money: 0, days: 0 }, due = m.time ? m.time.due : null;
  dlg.replaceChildren(h('div', { class: 'ls-dlg' },
    h('h2', { id: 'lsDlgT', tabindex: '-1' }, rich(m.title)),
    m.insult ? h('div', { class: 'ls-dlg-risk', id: 'lsDlgRisk', role: 'note' }, h('b', null, '⚠ זו הצעה מעליבה.'), ' הסיכון: ', rich(pct(m.insult.endBp)), ' שהמשא ומתן נגמר במקום · ', rich(pct(m.insult.hardenBp)), ' שהמחיר הנמוך ביותר שיתקבל עולה.') : null,
    lines(m.lines),
    m.question != null ? h('p', { class: 'ls-dlg-due', id: 'lsDlgQ' }, m.question ? 'המחיר: שאלה אחת ליועץ.' : 'לא נספר כשאלה.') : null,
    h('div', { class: 'grid ls-dlg-cost', id: 'lsDlgCost' },
      h('div', { class: 'row' }, h('span', null, 'עלות'), h('b', null, c.money ? money(c.money) : 'בלי תשלום')),
      h('div', { class: 'row' }, h('span', null, 'זמן'), h('b', null, c.days ? rich(days(c.days)) : 'לא לוקח זמן'))),
    due ? h('p', { class: 'ls-dlg-due', id: 'lsDlgDue' }, due.length ? ['בזמן הזה יגיעו: ', due.map((d, i) => { const dt = L.clock.dateOf(d.day); return [i ? ' · ' : '', rich(d.text), ' (', h('span', { class: 'num' }, dt.dom + '.' + dt.month), ')']; }), '.'] : 'בזמן הזה לא מגיע שום חיוב ושום תשלום.') : null,
    h('div', { class: 'acts' },
      h('button', { class: 'primary', id: 'lsYes', k: 'dlg-yes', act: confirmYes }, m.yes),
      h('button', { id: 'lsNo', k: 'dlg-no', act: confirmNo }, m.no || 'לבטל — בלי עלות'))));
  dlg.setAttribute('aria-labelledby', 'lsDlgT');
  if (!dlg.open) { dlg.showModal(); const t = dlg.querySelector('#lsDlgT'); if (t) t.focus(); }
}

/* ------------------------------------------------------------ screens around the game */
const panel = (...kids) => h('div', { class: 'ls-panel ls-sys' }, kids);
function renderClosed() {
  return panel(h('h1', { id: 'lsH', tabindex: '-1' }, 'מסלול חיים'), h('p', null, 'זה מצב ניסיוני, והוא כבוי כרגע.'), h('p', { class: 'note' }, 'שום דבר לא נטען ושום שמירה לא נקראה.'), h('div', { class: 'acts' }, h('a', { class: 'ls-btn primary', href: './index.html' }, 'חזרה למשחק')));
}
function renderBroken() {
  const b = ui.broken;
  const text = store ? store.rawSave() : '';
  const download = () => { const a = h('a', { href: URL.createObjectURL(new Blob([text], { type: 'application/json' })), download: 'life-save-copy.json' }); document.body.append(a); a.click(); a.remove(); };
  return panel(
    h('h1', { id: 'lsH', tabindex: '-1' }, 'השמירה לא נקראה'),
    h('p', null, rich(SAVE_REASON[b.reason] || 'אי אפשר לקרוא את השמירה (' + b.reason + ').')),
    b.reason !== 'newer' && b.reason !== 'storage' ? h('p', null, b.backupReason && b.backupReason !== 'empty' ? 'גם העותק הקודם של השמירה לא נקרא.' : 'אין עותק קודם לחזור אליו.', ' לא מחקנו ולא איפסנו כלום: העותק הלא־קריא נשמר במכשיר בצד.') : null,
    b.problems && b.problems.length ? h('details', null, h('summary', null, 'פרטים טכניים'), lines(b.problems.slice(0, 8))) : null,
    b.detail ? h('details', null, h('summary', null, 'פרטים טכניים'), h('p', { dir: 'ltr' }, b.detail)) : null,
    h('h2', null, 'מה אפשר לעשות'),
    h('div', { class: 'acts col' },
      h('button', { class: 'primary', k: 'br-retry', id: 'lsRetry', act: () => boot() }, 'לנסות לקרוא שוב'),
      text ? h('button', { k: 'br-copy', id: 'lsCopy', act: download }, 'להוריד עותק של השמירה (קובץ)') : null,
      b.reason !== 'newer' && b.reason !== 'storage' ? h('button', { k: 'br-new', id: 'lsFresh', act: () => { ui.trigger = trig(); ui.ask = { id: 'fresh', title: 'להתחיל חיים חדשים במקום השמירה שלא נקראה?', lines: ['החיים החדשים ייכתבו במקום של השמירה הנוכחית.', 'העותק הלא־קריא יישאר שמור בצד במכשיר, אבל המשחק לא יוכל להמשיך ממנו.'], cost: { money: 0, days: 0 }, time: null, yes: 'כן, להתחיל חיים חדשים', run: () => { ui.screen = 'opening'; ui.opening = freshOpening(); ui.broken = null; wantFocus = '#lsH'; render(); } }; render(); } }, 'להתחיל חיים חדשים…') : null,
      h('a', { class: 'ls-btn', href: LOBBY }, 'חזרה ללובי')),
    b.reason === 'newer' ? h('p', { class: 'note' }, 'רענון של הדף אמור לטעון את הגרסה החדשה. השמירה נשארת כמו שהיא.') : null);
}
function renderFatal() {
  return panel(h('h1', { id: 'lsH', tabindex: '-1' }, 'משהו השתבש בתצוגה'), h('p', null, 'המשחק עצמו שמור: כל פעולה נשמרת מיד אחרי שהיא מתקבלת. טעינה מחדש ממשיכה מהנקודה האחרונה.'),
    h('details', null, h('summary', null, 'פרטים טכניים'), h('p', { dir: 'ltr', id: 'lsFatalMsg' }, ui.fatal || '')),
    h('div', { class: 'acts' }, h('button', { class: 'primary', k: 'reload', act: () => location.reload() }, 'לטעון מחדש'), h('a', { class: 'ls-btn', href: LOBBY }, 'חזרה ללובי')));
}

function banners() {
  const out = [], info = store && store.loadInfo;
  if (!ui.online) out.push(h('p', { class: 'ls-banner', id: 'lsOffline', role: 'status' }, 'אין חיבור לרשת. המצב הזה עובד גם בלי רשת: המשחק והשמירה במכשיר.'));
  if (store && store.foreign) out.push(h('p', { class: 'ls-banner warn', id: 'lsForeign', role: 'alert' }, 'המשחק הזה התקדם בלשונית אחרת. כדי לא לדרוס אותו, הלשונית הזאת הפסיקה לשמור. ', h('button', { class: 'ls-link', k: 'reload', act: () => location.reload() }, 'לטעון מחדש')));
  if (store && store.saveFailed && !store.foreign) out.push(h('p', { class: 'ls-banner warn', id: 'lsSaveFail', role: 'alert' }, 'השמירה האחרונה נכשלה (האחסון במכשיר מלא או חסום). מה שעשית מאז לא שמור. ', h('button', { class: 'ls-link', k: 'resave', act: () => { const r = store.save(); announce(r.ok ? 'נשמר.' : 'השמירה עדיין נכשלת.'); render(); } }, 'לנסות לשמור שוב')));
  if (info && info.source === 'backup' && !ui.hideInfo) out.push(h('p', { class: 'ls-banner warn', id: 'lsRecovered', role: 'status' }, 'השמירה האחרונה לא נקראה, ולכן המשכנו מהשמירה שלפניה. ייתכן שהפעולה האחרונה שלך חסרה. העותק הלא־קריא נשמר בצד. ', h('button', { class: 'ls-link', k: 'hide-info', act: () => { ui.hideInfo = true; render(); } }, 'הבנתי')));
  else if (info && info.resumed && info.resumed.steps.length && !ui.hideInfo) out.push(h('p', { class: 'ls-banner', id: 'lsResumed', role: 'status' }, 'המשכת מהשמירה. ', resumeText(info.resumed), ' ', h('button', { class: 'ls-link', k: 'hide-info', act: () => { ui.hideInfo = true; render(); } }, 'הבנתי')));
  if (ui.error) out.push(h('p', { class: 'ls-banner warn', id: 'lsError', role: 'alert' }, rich(ui.error), ' ', h('button', { class: 'ls-link', k: 'hide-err', act: () => { ui.error = null; render(); } }, 'לסגור')));
  return out;
}
function resumeText(res) {
  const s = res.steps;
  if (s.includes('apply')) return 'ההחלטה שאישרת לפני היציאה יושמה, פעם אחת.';
  if (s.includes('cancel')) return 'חלון האישור שהיה פתוח נסגר — שום דבר לא יושם.';
  if (s.includes('closeDialogue')) return 'השיחה נסגרה; מה שנשאל שמור.';
  if (s.includes('skip')) return 'התור שהיה באמצע הושלם עם אותן קוביות.';
  return 'התור שהיה באמצע נסגר.';
}

const SCENE_TAB = { shop: ['🏪', 'החנות'], college: ['🎓', 'המכללה'], bank: ['🏦', 'הבנק'], realty: ['🏠', 'התיווך'] };
function shell(content) {
  const st = store.state, bv = L.game.boardView(st), inScene = !!(st.flow.cur && st.flow.cur.scene), sceneId = inScene && SCENE_TAB[st.flow.cur.scene.id] ? st.flow.cur.scene.id : 'shop';
  const ended = st.status !== 'active', cur = ui.tab === 'summary' ? 'status' : ui.tab;
  const tab = (id, name, icon) => h('button', { class: 'ls-tab', k: 'tab-' + id, 'data-tab': id, 'aria-current': cur === id ? 'page' : null, act: () => ctx.go(id) }, h('span', { class: 'ls-tab-ic', 'aria-hidden': 'true' }, id === 'board' && inScene ? SCENE_TAB[sceneId][0] : icon), h('span', { class: 'ls-tab-nm' }, id === 'board' && inScene ? SCENE_TAB[sceneId][1] : name));      // the second review, NIT: the tab names the place (it said "🏪 הסצנה" at the college and the bank)
  return [
    h('header', { class: 'ls-top' },
      h('div', { class: 'ls-top-row' },
        h('a', { class: 'ls-home', href: LOBBY, 'aria-label': 'חזרה ללובי של מירוץ העכברים' }, '›'),
        h('p', { class: 'ls-brand' }, 'מסלול חיים ', h('span', { class: 'b gold' }, 'ניסיוני')),
        h('p', { class: 'ls-saved', id: 'lsSaved', 'data-ok': store.saveFailed || store.foreign ? '0' : '1' }, store.saveFailed || store.foreign ? '⚠ לא נשמר' : '✓ נשמר')),
      h('dl', { class: 'ls-stats', 'aria-label': 'המצב עכשיו' },
        h('div', null, h('dt', null, 'תאריך'), h('dd', { id: 'lsDate' }, rich(bv.dateText))),
        h('div', null, h('dt', null, 'גיל'), h('dd', null, num(bv.age))),
        h('div', null, h('dt', null, 'בחשבון'), h('dd', { id: 'lsCash' }, money(bv.cash))),
        h('div', null, h('dt', null, 'חודש רגיל'), h('dd', { id: 'lsNet' }, money(L.view(st).netPay + L.view(st).support - bv.outgo, { sign: true })))),
      ended ? null : h('nav', { class: 'ls-tabs', 'aria-label': 'מסכי המשחק' }, TABS.map(([id, name, icon]) => tab(id, name, icon)))),
    banners(),
    h('main', { id: 'lsMain', 'data-flow': st.flow.state, 'data-tab': ui.tab }, content,
      ui.tab === 'board' && !inScene && !ended ? h('p', { class: 'ls-foot' }, h('button', { class: 'ls-link', k: 'new-life', id: 'lsNewLife', disabledWhy: st.flow.state === 'board-ready' ? null : 'אפשר רק כשהלוח מוכן.', act: st.flow.state === 'board-ready' ? () => ctx.askNewLife() : null }, 'להתחיל חיים חדשים…'), ' · מצב: ', FLOW_NAME[st.flow.state]) : null),
  ];
}

/* ------------------------------------------------------------ render */
function render() {
  let body;
  try {
    resetActs();
    const st = store && store.state;
    if (ui.screen === 'fatal') body = h('main', { id: 'lsMain' }, renderFatal());
    else if (ui.screen === 'closed') body = h('main', { id: 'lsMain' }, renderClosed());
    else if (ui.screen === 'broken') body = h('main', { id: 'lsMain' }, renderBroken());
    else if (ui.screen === 'opening') body = [banners(), h('main', { id: 'lsMain' }, renderOpening(ctx))];
    else if (ui.screen === 'game' && st) {
      const inScene = !!(st.flow.cur && st.flow.cur.scene);
      body = shell(st.status !== 'active' || ui.tab === 'summary' ? renderSummary(ctx) : ui.tab === 'status' ? renderStatus(ctx) : ui.tab === 'plan' ? renderPlan(ctx) : ui.tab === 'ledger' ? renderLedger(ctx) : ui.tab === 'advisor' ? renderAdvisor(ctx) : ui.tab === 'globe' ? renderGlobe(ctx) : inScene ? renderScene(ctx) : [h('h1', { id: 'lsH', tabindex: '-1', class: 'sr' }, 'הלוח'), renderBoard(ctx)]);
    } else body = h('main', { id: 'lsMain' }, h('div', { class: 'ls-load', role: 'status' }, 'טוען…'));
  } catch (e) { return fatal(e); }
  const act = document.activeElement, key = act && viewEl.contains(act) ? act.dataset.k : null, y = window.scrollY;
  scene3d.before(); viewEl.replaceChildren(...[body].flat(3).filter(Boolean));
  root.dataset.screen = ui.screen; root.dataset.flow = store && store.state ? store.state.flow.state : ''; root.dataset.tab = ui.screen === 'game' ? ui.tab : ''; root.dataset.status = store && store.state ? store.state.status : '';
  try { renderDialog(); } catch (e) { return fatal(e); }
  if (!dlg.open) {
    const target = (wantFocus && viewEl.querySelector(wantFocus)) || (key && viewEl.querySelector('[data-k="' + key + '"]')) || (key ? viewEl.querySelector('#lsH') : null);
    if (target) { target.focus({ preventScroll: !wantFocus }); if (wantFocus && wantFocus === '#lsH') window.scrollTo(0, 0); else if (!wantFocus) window.scrollTo(0, y); }
    wantFocus = null;
  }
  try { scene3d.after(ctx); } catch (e) { console.warn('scene3d', e); }
  try { story3d.after(ctx); } catch (e) { console.warn('story3d', e); }
}
function fatal(e) {
  clearTimeout(timer); ui.fatal = String(e && e.stack || e).slice(0, 600); console.error(e);
  if (ui.screen === 'fatal') { viewEl.textContent = 'משהו השתבש. צריך לטעון את הדף מחדש — המשחק שמור.'; return; }
  ui.screen = 'fatal'; render();
}

/* ------------------------------------------------------------ boot */
function boot() {
  let ls = null;
  try { ls = window.localStorage; ls.getItem('rr2-flags'); } catch (e) { ls = null; }
  if (!ls) { ui.screen = 'broken'; ui.broken = { reason: 'storage' }; store = null; return render(); }
  store = createStore(ls);
  const r = store.boot();
  if (r.kind === 'game') { ui.screen = 'game'; ui.tab = 'board'; const j = store.journal(); ui.last = j.last ? { ...j.last, restored: true, dice: null } : null; ui.turnNotes = ui.last && Array.isArray(ui.last.story) ? ui.last.story : []; if (store.state.status === 'active') settle(); wantFocus = '#lsH'; }
  else if (r.kind === 'empty') { ui.screen = 'opening'; ui.opening = freshOpening(); }
  else { ui.screen = 'broken'; ui.broken = r; }
  render();
}

root.addEventListener('click', (e) => {
  const el = e.target.closest('[data-act],[aria-disabled="true"]'); if (!el || !root.contains(el)) return;
  if (el.getAttribute('aria-disabled') === 'true') { e.preventDefault(); toast(el.dataset.why || 'לא אפשרי כרגע.', 'why'); return; }
  const fn = handlerOf(el.dataset.act); if (!fn) return;
  try { fn(e, el); } catch (err) { fatal(err); }
});
root.addEventListener('change', (e) => { const el = e.target.closest('[data-chg]'); if (!el) return; const fn = handlerOf(el.dataset.chg); if (fn) try { fn(e, el); } catch (err) { fatal(err); } });
dlg.addEventListener('cancel', (e) => { e.preventDefault(); confirmNo(); });
document.addEventListener('keydown', (e) => { if (ui.screen === 'game' && store && store.state && scene3d.key(ctx, e)) e.preventDefault(); });
window.addEventListener('online', () => { ui.online = true; render(); });
window.addEventListener('offline', () => { ui.online = false; render(); });
window.addEventListener('storage', (e) => { if (store && store.state && e.key === store.saveKey && e.newValue !== null) { store.foreign = true; clearTimeout(timer); render(); } });
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && ui.screen === 'game' && store && store.state && store.state.status === 'active' && !timer) { settle(); render(); } });
window.addEventListener('error', (e) => { if (ui.screen !== 'fatal' && e.error) fatal(e.error); });

initMotion();
if (flag('lifesim') !== true) { ui.screen = 'closed'; render(); } else boot();
root.dataset.ready = '1';
