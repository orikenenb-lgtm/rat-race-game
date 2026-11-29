// מסלול חיים — UI entry (life.html). The playable 2D layer of board → scene → board (brief v2 §1); the 3D view will sit on
// the same contract later. Rules of this layer (docs/life-sim/CONTRACT-scene.md §1):
//   • it draws game.boardView(state) / game.sceneView(state) and sends game.dispatch(state, action) — nothing else moves the game;
//   • it never writes the state and never computes money, odds or availability;
//   • after every accepted action the store saves, and the screen is rebuilt from the state that was saved.
// Behind the flag `lifesim` (js/flags.js, default off): without it this page shows a closed notice and loads no save.
import { flag } from '../../flags.js';
import { reducedMotion, initMotion } from '../../motion.js';
import { createStore, L } from './store.js';
import { h, rich, money, num, days, lines, resetActs, handlerOf } from './dom.js';
import { SAVE_REASON, logLine, FLOW_NAME } from './text.js';
import { renderOpening, newSeed } from './views/opening.js';
import { renderBoard } from './views/board.js';
import { renderScene } from './views/scene.js';
import { renderStatus, renderLedger } from './views/status.js';
import { renderPlan } from './views/plan.js';

const root = document.getElementById('lsApp'), viewEl = document.getElementById('lsView'), dlg = document.getElementById('lsDlg'), live = document.getElementById('lsLive');
const LOBBY = './index.html?ff=lifesim';
const ROLL_MS = 650, STEP_MS = 120;
const TABS = [['board', 'הלוח'], ['status', 'המצב שלי'], ['plan', 'תוכנית החודש'], ['ledger', 'ספר החשבון']];

let store = null, timer = null, wantFocus = null;
const ui = { screen: 'loading', tab: 'board', opening: null, last: null, pawnAt: null, sceneLast: null, lastLine: null, ask: null, error: null, autoNote: null,
  broken: null, online: typeof navigator === 'undefined' ? true : navigator.onLine !== false, planDraft: null, applyHours: 'full', sceneStuck: false, fatal: null };
const trig = () => { const a = document.activeElement; return a && a.dataset ? a.dataset.k || null : null; };
const freshOpening = () => ({ step: 1, seed: newSeed(), bg: null, dream: null, job: undefined, keep: true, seedErr: null });

/* ------------------------------------------------------------ talking to the engine */
function announce(text) { live.textContent = ''; setTimeout(() => { live.textContent = text; }, 30); }
const REFUSED = { 'not-allowed': 'הפעולה הזאת לא אפשרית ברגע זה.', stale: 'התור הזה כבר שוחק.', 'stale-proposal': 'ההצעה שעל המסך התחלפה. נסה שוב.', ended: 'החיים האלה הסתיימו.', failed: 'משהו השתבש, ושום דבר לא השתנה. אפשר לנסות שוב.', foreign: 'המשחק נפתח בלשונית אחרת. טען מחדש כדי להמשיך כאן.' };

function newLog(st, mark) {
  const log = st.log; let i = log.length - 1;
  if (mark.last != null) { while (i >= 0 && JSON.stringify(log[i]) !== mark.last) i--; } else i = -1;
  const fresh = mark.last != null && i < 0 ? log.filter((e) => e.m === st.month) : log.slice(i + 1);
  return fresh.map(logLine).filter(Boolean);
}
/** What an accepted (or refused) action means for the screen. Only UI memory changes here. */
function absorb(a, r, events) {
  const st = store.state;
  if (!r.ok) { ui.error = r.text || REFUSED[r.reason] || 'הפעולה לא התקבלה (' + r.reason + ').'; announce(ui.error); return; }
  ui.error = null;
  const t = a.type;
  if (t === 'roll') { ui.pawnAt = r.turn.from; ui.autoNote = null; ui.dice = r.turn.dice; announce(`יצא ${r.turn.dice[0]} ועוד ${r.turn.dice[1]}. הכלי זז ${r.turn.steps} משבצות.`); }
  else if (t === 'rollDone') { /* the pawn starts to walk */ }
  else if (t === 'moveDone' || t === 'skip') ui.pawnAt = null;
  else if (t === 'land' || t === 'revisit') {
    const turn = st.flow.cur, name = t === 'land' && turn && turn.to != null ? L.board.squareAt(turn.to).name : null;
    ui.last = { title: t === 'revisit' ? 'חזרת להצעה הפתוחה' : 'נחתת על: ' + name, text: r.landed ? r.landed.text : r.scene ? 'נכנסים לסצנה.' : null, amount: r.landed ? r.landed.amount : 0,
      time: r.time ? r.time.lines : [], events, dice: t === 'land' ? ui.dice : null, lines: r.landed && r.landed.unpaid > 0 ? ['לא היה מספיק בחשבון: ' + L.money.fmt(r.landed.unpaid) + ' נשארו כחוב שלא שולם.'] : [] };
    if (r.scene) { ui.sceneLast = null; ui.lastLine = null; ui.tab = 'board'; wantFocus = '#lsH'; }
    ui.sceneTurn = !!r.scene;
    announce(ui.last.title + (ui.last.text ? '. ' + ui.last.text : ''));
  } else if (t === 'ask') { ui.lastLine = r.line; announce(r.line.who + ': ' + r.line.text); }
  else if (t === 'talk') { ui.lastLine = null; wantFocus = '#lsDlgH'; }
  else if (t === 'apply') {
    const p = ui.applying || {}, res = r.result || {};
    if (p.scope === 'board') {
      ui.last = r.applied ? { title: p.label + ' — בוצע', lines: res.proceeds != null ? ['נכנסו לחשבון ' + L.money.fmt(res.proceeds) + ' ממכירת המלאי והציוד.', res.lease ? 'שולמו ' + L.money.fmt(res.lease) + ' על סיום חוזה השכירות.' : null, res.writeOff > 0 ? 'נרשם הפסד של ' + L.money.fmt(res.writeOff) + ' על ההשקעה.' : null, res.loanLeft > 0 ? 'החוב לבעלים הקודם (' + L.money.fmt(res.loanLeft) + ') נשאר.' : null].filter(Boolean) : [], time: [], events }
        : { title: 'לא בוצע', lines: [r.text || 'ההחלטה כבר לא אפשרית. שום דבר לא השתנה.'], time: [], events: [] };
      announce(ui.last.title);
    } else {
      ui.sceneLast = r.applied ? { title: (p.label || 'בוצע') + (r.repeat ? ' (כבר נעשה — זו אותה תוצאה)' : ''), lines: res.lines || [], time: res.time ? res.time.lines.concat(events) : events }
        : { title: 'לא בוצע — שום דבר לא השתנה', lines: [r.text || 'ההחלטה כבר לא אפשרית.'], time: [] };
      wantFocus = '#lsResH';
      announce(ui.sceneLast.title + '. ' + ui.sceneLast.lines.join(' '));
    }
    ui.applying = null;
  } else if (t === 'returned') {
    const keep = ui.last || { time: [], events: [], dice: null };
    if (ui.sceneTurn && r.last && r.last.exit) ui.last = { title: 'חזרת ללוח עם החלטה', lines: r.last.lines, time: keep.time, events: keep.events, dice: keep.dice };
    else if (ui.sceneTurn) ui.last = { title: 'חזרת ללוח בלי להחליט', lines: ['שום דבר לא אבד: מה ששאלת ובדקת שמור, וההצעה נשארת פתוחה עד סוף התוקף שלה.'], time: keep.time, events: keep.events, dice: keep.dice };
    ui.sceneTurn = false; ui.sceneLast = null; ui.lastLine = null; ui.sceneStuck = false; wantFocus = wantFocus || '[data-k="roll"]';
  } else if (t === 'confirm') ui.applying = { ...st.flow.cur.pending };
  else if (t === 'plan' && a.choice && a.choice.apply) store.setPrefs({ lastApply: a.choice.apply, ...(store.prefs().keep ? { keep: a.choice.apply, keepHours: a.choice.hours || 'full' } : {}) });
}
/** The engine's own next step for a state that needs no decision from the player (null when the player must act). */
function autoStep(st) {
  const s = st.flow.state, rm = reducedMotion();
  if (s === 'rolling' || s === 'moving') return rm ? { type: 'skip' } : null;      // reduced motion: no dice and no walk (CONTRACT-scene §2 `skip`)
  if (s === 'landing') return { type: 'land' };
  if (s === 'scene-loading') return { type: 'useLite' };                           // this layer IS the plain view of the scene; a 3D view would send sceneReady
  if (s === 'applying') return { type: 'apply' };
  if (s === 'returning') return { type: 'returned' };
  return null;
}
function one(action) {
  const st = store.state, mark = { last: st && st.log.length ? JSON.stringify(st.log[st.log.length - 1]) : null };
  if (action.type === 'apply' && st && st.flow.cur && st.flow.cur.pending && !ui.applying) ui.applying = { ...st.flow.cur.pending };
  const r = store.send(action);
  absorb(action, r, r.ok && store.state ? newLog(store.state, mark) : []);
  return r;
}
/** Send one action, then let the engine finish whatever needs no decision; draw once at the end. */
function send(action, focusKey) {
  clearTimeout(timer); timer = null;
  const r = one(action);
  if (r.ok) settle();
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
  if (r.ok && st.month > 0) ui.autoNote = 'הגשנו שוב מועמדות: ' + job.name + ' (ביקשת להמשיך להגיש כל חודש).';
}

/* ------------------------------------------------------------ what the views may call */
const ctx = {
  get st() { return store.state; }, get view() { return L.game.sceneView(store.state); }, get store() { return store; }, ui, send, announce,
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
    const r = store.start(o.seed, { bg: o.bg || undefined, dream: o.dream || undefined });
    ui.busy = false;
    if (!r.ok) { ui.error = 'אי אפשר לשמור במכשיר הזה (' + r.reason + '). בלי שמירה אי אפשר להתחיל.'; store.state = null; return render(); }
    store.setPrefs({ keep: o.job && o.keep !== false ? o.job : null, keepHours: 'full', lastApply: o.job || null });
    if (o.job) store.send({ type: 'plan', choice: { apply: o.job } });
    Object.assign(ui, { screen: 'game', tab: 'board', last: null, sceneLast: null, opening: null, error: null, autoNote: null, planDraft: null });
    wantFocus = '#lsH'; announce('החיים התחילו. הלוח מוכן.'); render();
  },
};

/* ------------------------------------------------------------ the confirmation sheet (engine proposals + two UI questions) */
function dialogModel() {
  const st = store && store.state;
  if (ui.ask) return { ...ui.ask, engine: false };
  if (ui.screen === 'game' && st && st.flow.state === 'confirm') { const p = st.flow.cur.pending; return { id: p.id, title: p.label, lines: p.lines, cost: p.cost, time: p.time || null, oddsBp: p.oddsBp, yes: 'לאשר', engine: true, exit: p.exit }; }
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
  announce('בוטל. שום דבר לא השתנה.');
}
function renderDialog() {
  const m = dialogModel();
  if (!m) { if (dlg.open) dlg.close(); dlg.replaceChildren(); return; }
  const c = m.cost || { money: 0, days: 0 }, due = m.time ? m.time.due : null;
  dlg.replaceChildren(h('div', { class: 'ls-dlg' },
    h('h2', { id: 'lsDlgT', tabindex: '-1' }, rich(m.title)),
    lines(m.lines),
    h('div', { class: 'grid ls-dlg-cost', id: 'lsDlgCost' },
      h('div', { class: 'row' }, h('span', null, 'עלות'), h('b', null, c.money ? money(c.money) : 'בלי תשלום')),
      h('div', { class: 'row' }, h('span', null, 'זמן'), h('b', null, c.days ? rich(days(c.days)) : 'לא לוקח זמן'))),
    due ? h('p', { class: 'ls-dlg-due', id: 'lsDlgDue' }, due.length ? ['בזמן הזה יגיעו: ', due.map((d, i) => { const dt = L.clock.dateOf(d.day); return [i ? ' · ' : '', rich(d.text), ' (', h('span', { class: 'num' }, dt.dom + '.' + dt.month), ')']; }), '.'] : 'בזמן הזה לא מגיע שום חיוב ושום תשלום.') : null,
    h('div', { class: 'acts' },
      h('button', { class: 'primary', id: 'lsYes', k: 'dlg-yes', act: confirmYes }, m.yes),
      h('button', { id: 'lsNo', k: 'dlg-no', act: confirmNo }, 'לבטל — בלי עלות'))));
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
  if (ui.error) out.push(h('p', { class: 'ls-banner warn', id: 'lsError', role: 'alert' }, rich(ui.error), ' ', h('button', { class: 'ls-link', k: 'hide-err', act: () => { ui.error = null; render(); } }, 'סגור')));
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

function shell(content) {
  const st = store.state, bv = L.game.boardView(st), inScene = !!(st.flow.cur && st.flow.cur.scene);
  const tab = (id, name) => h('button', { class: 'ls-tab', k: 'tab-' + id, 'data-tab': id, 'aria-current': ui.tab === id ? 'page' : null, act: () => { ui.tab = id; if (id !== 'plan') ui.planDraft = null; wantFocus = '#lsH'; render(); } }, id === 'board' && inScene ? 'הסצנה' : name);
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
      h('nav', { class: 'ls-tabs', 'aria-label': 'מסכי המשחק' }, TABS.map(([id, name]) => tab(id, name)))),
    banners(),
    h('main', { id: 'lsMain', 'data-flow': st.flow.state, 'data-tab': ui.tab }, content,
      ui.tab === 'board' && !inScene ? h('p', { class: 'ls-foot' }, h('button', { class: 'ls-link', k: 'new-life', id: 'lsNewLife', disabledWhy: st.flow.state === 'board-ready' ? null : 'אפשר רק כשהלוח מוכן.', act: st.flow.state === 'board-ready' ? () => { ui.trigger = trig(); ui.ask = { id: 'new-life', title: 'להתחיל חיים חדשים?', lines: ['החיים הנוכחיים (זרע ' + st.seed + ', ' + bv.dateText + ') יוחלפו בחיים חדשים.', 'אי אפשר לבטל את זה אחר כך.'], cost: { money: 0, days: 0 }, time: null, yes: 'כן, חיים חדשים', run: () => { Object.assign(ui, { screen: 'opening', opening: freshOpening(), last: null }); store.state = null; wantFocus = '#lsH'; render(); } }; render(); } : null }, 'להתחיל חיים חדשים…'), ' · מצב: ', FLOW_NAME[st.flow.state]) : null),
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
      body = shell(ui.tab === 'status' ? renderStatus(ctx) : ui.tab === 'plan' ? renderPlan(ctx) : ui.tab === 'ledger' ? renderLedger(ctx) : inScene ? renderScene(ctx) : [h('h1', { id: 'lsH', tabindex: '-1', class: 'sr' }, 'הלוח'), renderBoard(ctx)]);
    } else body = h('main', { id: 'lsMain' }, h('div', { class: 'ls-load', role: 'status' }, 'טוען…'));
  } catch (e) { return fatal(e); }
  const act = document.activeElement, key = act && viewEl.contains(act) ? act.dataset.k : null, y = window.scrollY;
  viewEl.replaceChildren(...[body].flat(3).filter(Boolean));
  root.dataset.screen = ui.screen; root.dataset.flow = store && store.state ? store.state.flow.state : '';
  try { renderDialog(); } catch (e) { return fatal(e); }
  if (!dlg.open) {
    const target = (wantFocus && viewEl.querySelector(wantFocus)) || (key && viewEl.querySelector('[data-k="' + key + '"]')) || (key ? viewEl.querySelector('#lsH') : null);
    if (target) { target.focus({ preventScroll: !wantFocus }); if (wantFocus && wantFocus === '#lsH') window.scrollTo(0, 0); else if (!wantFocus) window.scrollTo(0, y); }
    wantFocus = null;
  }
}
function fatal(e) {
  clearTimeout(timer); ui.fatal = String(e && e.stack || e).slice(0, 600); console.error(e);
  if (ui.screen === 'fatal') { viewEl.textContent = 'משהו השתבש. טען את הדף מחדש — המשחק שמור.'; return; }
  ui.screen = 'fatal'; render();
}

/* ------------------------------------------------------------ boot */
function boot() {
  let ls = null;
  try { ls = window.localStorage; ls.getItem('rr2-flags'); } catch (e) { ls = null; }
  if (!ls) { ui.screen = 'broken'; ui.broken = { reason: 'storage' }; store = null; return render(); }
  store = createStore(ls);
  const r = store.boot();
  if (r.kind === 'game') { ui.screen = 'game'; ui.tab = 'board'; settle(); wantFocus = '#lsH'; }
  else if (r.kind === 'empty') { ui.screen = 'opening'; ui.opening = freshOpening(); }
  else { ui.screen = 'broken'; ui.broken = r; }
  render();
}

root.addEventListener('click', (e) => {
  const el = e.target.closest('[data-act],[aria-disabled="true"]'); if (!el || !root.contains(el)) return;
  if (el.getAttribute('aria-disabled') === 'true') { e.preventDefault(); announce(el.dataset.why || 'לא אפשרי כרגע.'); return; }
  const fn = handlerOf(el.dataset.act); if (!fn) return;
  try { fn(e, el); } catch (err) { fatal(err); }
});
root.addEventListener('change', (e) => { const el = e.target.closest('[data-chg]'); if (!el) return; const fn = handlerOf(el.dataset.chg); if (fn) try { fn(e, el); } catch (err) { fatal(err); } });
dlg.addEventListener('cancel', (e) => { e.preventDefault(); confirmNo(); });
window.addEventListener('online', () => { ui.online = true; render(); });
window.addEventListener('offline', () => { ui.online = false; render(); });
window.addEventListener('storage', (e) => { if (store && store.state && e.key === store.saveKey && e.newValue !== null) { store.foreign = true; clearTimeout(timer); render(); } });
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && ui.screen === 'game' && store && store.state && !timer) { settle(); render(); } });
window.addEventListener('error', (e) => { if (ui.screen !== 'fatal' && e.error) fatal(e.error); });

initMotion();
if (flag('lifesim') !== true) { ui.screen = 'closed'; render(); } else boot();
root.dataset.ready = '1';
