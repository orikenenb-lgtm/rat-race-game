// מסלול חיים — UI: a life scene as a decision sheet (CONTRACT-scene §3: `actions` is the complete list of what can be done
// and is the accessible equivalent of the 3D scene). This file draws game.sceneView(state) and sends its actions.
// It computes no money, no odds and no availability: label, cost, state, reason, odds and the insult rule all come from the engine.
// The sheet is cut into five sections — known / check / talk / bargain / decide. A wide screen shows them all; a narrow one
// shows one at a time (the section bar), and the decision bar at the bottom is always within reach.
import { h, rich, money, num, days, lines, pct } from '../dom.js';
import { SOURCE_ICON } from '../text.js';
import { ageYears } from '../../state.js';
import { reducedMotion } from '../../../motion.js';
import { webgl2 } from './story3d.js';

/* ------------------------------------------------------------------ the 3D stage (js/lifesim/view3d/stage.js) on this page
   The stage is a second way to LOOK at the same scene. It is created here, lives in one persistent element that is moved
   into the slot of every render, and can only do two things to the game: ask for an entry of `actions` (run through the very
   same function as the button of that entry) and report that it is ready / failed / gone. Preferences (rr2-life:ui):
     lite3d     "מצב קל (בלי תלת־ממד)" — the scene is the decision sheet alone
     q3d        'auto' | 'high' | 'medium' | 'low'
     skipIntro  no camera move on the way in
   three.js and the models are fetched only when a scene is really shown in 3D (dynamic import). */
const STAGE_MOD = '../../view3d/stage.js', EXIT_GUARD_MS = 8000, LOAD_GUARD_MS = 40000;
const S3 = { importFailed: false, stage: null, host: null, status: 'none', reason: null, instance: null, exiting: false, token: 0, mod: null, start: null, tier: null, focus: null, force: false, guard: null, tierNote: null };
const QUALITY = [['auto', 'אוטומטי'], ['high', 'גבוהה'], ['medium', 'בינונית'], ['low', 'נמוכה']];
const FAIL_TEXT = { 'no-webgl': 'הדפדפן הזה לא מציג תלת־ממד.', 'load-failed': 'קובצי הסצנה לא הגיעו (אולי אין חיבור).', 'load-timeout': 'טעינת הסצנה נמשכה יותר מדי.', 'context-lost': 'התצוגה התלת־ממדית נעצרה (הדפדפן שחרר את הזיכרון הגרפי).', timeout: 'טעינת הסצנה נמשכה יותר מדי.' };
/** What the button of an action does — the one place both the sheet and the 3D points go through. */
export function runAction(ctx, a) { return a.type === 'talk' ? ctx.send({ type: 'talk' }) : a.type === 'leave' ? ctx.leave() : ctx.propose(a.type, a.args); }
const prefsOf = (ctx) => (ctx.store ? ctx.store.prefs() : {});
/** The environments that exist in 3D. A scene whose place is not one of them is the decision sheet (it answers useLite). */
const ENVS_3D = ['street-shop'];
const has3d = (v) => !!(v && v.place && ENVS_3D.includes(v.place.env));
const wants3d = (ctx, v) => has3d(v) && webgl2() && !prefsOf(ctx).lite3d && (!v.lite || S3.force) && S3.status !== 'lost' && S3.status !== 'failed';
function drop() {
  clearTimeout(S3.guard); S3.token++;
  if (S3.stage) { try { S3.stage.dispose(); } catch (e) { console.warn('scene3d: dispose', e); } S3.stage = null; }
  if (S3.host) { S3.host.remove(); delete S3.host.__stage; }
  S3.exiting = false; S3.instance = null;
}
function start(ctx, v, flow) {
  const token = ++S3.token, p = prefsOf(ctx), progressed = v.numbers && ((v.numbers.asked || []).length || (v.numbers.inspected || []).length || v.numbers.offers);
  S3.status = 'loading'; S3.reason = null; S3.instance = v.instance; S3.exiting = false;
  const fail = (reason) => {
    if (token !== S3.token) return; drop(); S3.status = reason === 'context-lost' ? 'lost' : 'failed'; S3.reason = reason;
    const fl = ctx.st ? ctx.st.flow.state : null;
    if (fl === 'returning') return void ctx.send({ type: 'returned' });        // the stage died on the way out: the way out is completed without it
    if (fl === 'scene-loading') ctx.send({ type: 'sceneFailed', error: reason }); else { ctx.toast((FAIL_TEXT[reason] || 'התצוגה התלת־ממדית לא נפתחה.') + ' ממשיכים בדף ההחלטה — שום דבר לא אבד.'); ctx.redraw(); } };
  S3.guard = setTimeout(() => fail('load-timeout'), LOAD_GUARD_MS);
  (S3.mod = S3.mod || import(STAGE_MOD)).then((m) => {
    if (token !== S3.token || !S3.host || !S3.host.isConnected) { if (token === S3.token) { S3.status = 'none'; clearTimeout(S3.guard); } return; }
    const entering = flow === 'scene-loading';
    const stage = S3.stage = m.createStage(S3.host, {
      quality: S3.tier || (QUALITY.some((q) => q[0] === p.q3d) ? p.q3d : 'auto'), reducedMotion: reducedMotion(), shop: v.place && v.place.shop, cast: v.cast && v.cast[0], age: ctx.st.rules >= 6 ? ageYears(ctx.st) : null, hero: 'hero-' + (['m', 'f'].includes(ctx.st.person && ctx.st.person.gender) ? ctx.st.person.gender : 'n'),   // the player's own character: the form chosen for this life
      intro: entering && !p.skipIntro && v.visits <= 1, start: S3.start || (!entering && progressed ? { pos: [1.6, -1.15], yaw: Math.PI } : null),
      onAction: (id, pt) => { const view = ctx.view, a = view && view.actions.find((x) => x.id === id); if (!a || a.state === 'blocked' || ctx.st.flow.state !== 'scene-active') return;
        if (pt.kind === 'offer' && a.type === 'offer') { ctx.sceneTab('offer', true); ctx.toast('בוחרים ברשימה כמה להציע.'); return; }      // a point never picks an amount: it opens the list of offers
        ctx.ui.sceneTab = sectionOf(a.type); runAction(ctx, a); },
      onSay: (text) => ctx.announce(text),
      onLost: (reason) => fail(reason),
      onTier: (tier) => { if (token !== S3.token || (p.q3d && p.q3d !== 'auto')) return; S3.start = stage.where(); S3.tier = tier; S3.tierNote = 'התצוגה ירדה לאיכות ' + (QUALITY.find((q) => q[0] === tier) || [0, tier])[1] + ' כדי לרוץ חלק.'; drop(); S3.status = 'none'; ctx.redraw(); },
    });
    S3.start = null; S3.host.__stage = stage; stage.sync(v, flow);
    return stage.ready.then(() => { if (token !== S3.token) return null; clearTimeout(S3.guard); S3.status = 'ready'; ctx.redraw(); return stage.enter(); })
      .then(() => { if (token === S3.token && ctx.st && ctx.st.flow.state === 'scene-loading') ctx.send({ type: 'sceneReady' }); });
  }).catch((e) => { if (e && e.reason === 'aborted') return; console.warn('scene3d: not shown', e); if (!e || !e.reason) { S3.mod = null; S3.importFailed = true; } fail(e && e.reason ? e.reason : 'load-failed'); });   // no .reason = the code itself did not load
}
export const scene3d = {
  /** main.js → what `scene-loading` answers by itself: the plain view when the player chose it, else nothing (the stage answers). */
  loading(ctx) { return prefsOf(ctx).lite3d || !has3d(ctx.view) || !webgl2() ? { type: 'useLite' } : null; },      // no WebGL 2: the plain view at once, and three.js is never downloaded (the second review, S3)
  /** main.js → is the way out being played by the stage (then `returned` is sent when it ends)? */
  leaving(ctx) { return !!(S3.stage && S3.status === 'ready' && ctx.ui.tab === 'board' && !reducedMotion() && !ctx.ui.fatal); },
  /** main.js, before the page is rebuilt: remember a focus that lives inside the stage. */
  before() { const a = document.activeElement; S3.focus = S3.host && a && S3.host.contains(a) ? a : null; const sh = document.getElementById('lsSheet'); S3.sheetTop = sh ? sh.scrollTop : 0; },
  /** main.js, after the page was rebuilt: put the stage into its slot, tell it what the view is now, or let it go. */
  after(ctx) {
    const st = ctx.ui.screen === 'game' ? ctx.st : null, cur = st && st.flow.cur, flow = st ? st.flow.state : null;
    if (st && (flow === 'rolling' || flow === 'moving' || flow === 'landing') && cur && cur.type === 'shop' && cur.level && cur.level !== 'A' && !prefsOf(ctx).lite3d && webgl2() && !S3.mod && !S3.importFailed) { const pm = S3.mod = import(STAGE_MOD); pm.catch(() => { if (S3.mod === pm) { S3.mod = null; S3.importFailed = true; } }); }   // the square is known from the roll: fetch the 3D code while the pawn walks
    const v = cur && cur.scene ? ctx.view : null;
    if (!v) { if (S3.stage || S3.status !== 'none') { drop(); S3.status = 'none'; S3.reason = null; S3.force = false; S3.tier = null; S3.tierNote = null; } return; }
    if (S3.instance && S3.instance !== v.instance) { drop(); S3.status = 'none'; }
    if (!wants3d(ctx, v)) { if (S3.stage || S3.status === 'loading') { drop(); if (S3.status === 'loading' || S3.status === 'ready') S3.status = 'none'; } return; }
    const slot = document.getElementById('ls3dSlot');
    if (!slot) { if (S3.stage) S3.stage.pause(true); return; }                     // another tab of the game is open: keep the scene, stop drawing
    if (!S3.host) { S3.host = document.createElement('div'); S3.host.className = 'ls-stage-host'; S3.host.id = 'lsStage'; }
    slot.append(S3.host);
    if (S3.focus && S3.focus.isConnected && (!document.activeElement || document.activeElement === document.body)) S3.focus.focus({ preventScroll: true }); S3.focus = null;   // only when nothing else took the focus
    // the sheet is rebuilt on every render: put its scroll back where it was (from the top when another part was opened),
    // then make sure whatever holds the focus is in view
    const sheet = document.getElementById('lsSheet');
    if (sheet) { const same = S3.sec === ctx.ui.sceneTab && S3.sheetFlow === flow; S3.sec = ctx.ui.sceneTab; S3.sheetFlow = flow; sheet.scrollTop = same ? S3.sheetTop || 0 : 0; const a = document.activeElement; if (a && a !== document.body && sheet.contains(a) && sheet.scrollHeight > sheet.clientHeight) a.scrollIntoView({ block: 'nearest' });
      // the result of an action that was just taken (its heading holds the focus) is brought to the TOP of the sheet: on a
      // phone only its title used to show, the lines were under the decision bar (the second review, S1)
      const res = document.getElementById('lsResult'); if (res && a && res.contains(a) && sheet.scrollHeight > sheet.clientHeight) sheet.scrollTop += res.getBoundingClientRect().top - sheet.getBoundingClientRect().top - 6; }
    // a phone on its side: the page header would leave the picture half out of view and the hero under the decision bar —
    // on the way into a scene the picture is brought to the top of the window, once (the second review, S2)
    if (S3.shownFor !== v.instance && typeof matchMedia === 'function' && matchMedia('(max-height:560px) and (orientation:landscape)').matches) { S3.shownFor = v.instance; slot.scrollIntoView({ block: 'start' }); }
    if (!S3.stage && S3.status === 'none') return start(ctx, v, flow);
    if (!S3.stage) return;
    S3.stage.setReducedMotion(reducedMotion()); S3.stage.pause(false); S3.stage.sync(v, flow);
    if (flow === 'returning' && !S3.exiting && S3.status === 'ready') {
      S3.exiting = true; const token = S3.token, done = () => { if (token === S3.token && ctx.st && ctx.st.flow.state === 'returning') ctx.send({ type: 'returned' }); };
      S3.guard = setTimeout(done, EXIT_GUARD_MS); S3.stage.exit().then(() => { clearTimeout(S3.guard); done(); });
    }
  },
  /** For the page's own notices. */
  get status() { return S3.status; }, get reason() { return S3.reason; },
  /** Try again. A module that failed to load stays failed for the life of the page, so then "again" is a reload: every state is
   *  a save point, and a reload in `scene-loading` starts the load again (CONTRACT-scene §5). */
  retry(ctx) { if (S3.importFailed) { location.reload(); return; } drop(); S3.status = 'none'; S3.reason = null; ctx.redraw(); },
  /** Escape closes the conversation (the confirmation sheet has its own Escape). */
  key(ctx, e) { if (e.key !== 'Escape' || e.defaultPrevented || !ctx.st || ctx.st.flow.state !== 'dialogue' || document.querySelector('dialog[open]')) return false; ctx.send({ type: 'closeDialogue' }, 'act-talk'); return true; },
  walkTo(id) { if (S3.stage && S3.status === 'ready') S3.stage.goTo(id); },
};
function stageSlot(ctx, v) {
  return h('div', { class: 'ls-stage3d', id: 'ls3dSlot', 'data-status': S3.status });
}
/** The display settings of the scene: shown in both modes, so the plain view can always be left again. */
function displaySettings(ctx, v) {
  const p = prefsOf(ctx), set = (patch) => { ctx.store.setPrefs(patch); if ('lite3d' in patch) { S3.force = !patch.lite3d; if (S3.status === 'failed' || S3.status === 'lost') S3.status = 'none'; } if ('q3d' in patch) { S3.start = S3.stage ? S3.stage.where() : null; S3.tier = null; drop(); S3.status = 'none'; } ctx.redraw(); };
  return h('details', { class: 'ls-panel ls-3dset', id: 'ls3dSet' }, h('summary', { 'data-k': 'set3d' }, 'תצוגת הסצנה: ', p.lite3d || (v.lite && !S3.force) ? 'מצב קל' : S3.status === 'ready' ? 'תלת־ממד' : S3.status === 'loading' ? 'תלת־ממד (נטען)' : 'דף ההחלטה'),
    h('label', { class: 'ls-check' }, h('input', { type: 'checkbox', id: 'ls3dLite', k: 'set-lite', checked: !!p.lite3d || (v.lite && !S3.force), chg: (e) => set({ lite3d: e.target.checked }) }), h('span', null, 'מצב קל (בלי תלת־ממד)')),
    h('label', { class: 'ls-check' }, h('input', { type: 'checkbox', id: 'ls3dSkip', k: 'set-skip', checked: !!p.skipIntro, chg: (e) => set({ skipIntro: e.target.checked }) }), h('span', null, 'לדלג על מעבר הכניסה לסצנה')),
    h('label', { class: 'ls-field', for: 'ls3dQ' }, 'איכות התלת־ממד'),
    h('select', { id: 'ls3dQ', k: 'set-q', class: 'ls-select', chg: (e) => set({ q3d: e.target.value }) }, QUALITY.map(([id, name]) => h('option', { value: id, selected: (p.q3d || 'auto') === id }, name))),
    S3.tierNote ? h('p', { class: 'note', id: 'ls3dTierNote' }, S3.tierNote) : null,
    h('p', { class: 'note' }, 'בשני המצבים זו אותה סצנה: אותם נתונים, אותן פעולות, אותה תוצאה. מה שנעשה שמור בכל רגע.'));
}

const costOf = (c) => { const out = []; if (c && c.money) out.push(money(c.money)); if (c && c.days) out.push(rich(days(c.days))); return out.length ? out.map((x, i) => [i ? ' · ' : '', x]) : null; };
export const SECTIONS = [['known', 'ידוע'], ['check', 'לבדוק'], ['talk', 'לדבר'], ['offer', 'להתמקח'], ['decide', 'להחליט']];
/** The section an action lives in (the tests and the keyboard path use the same rule). */
export const sectionOf = (type) => (type === 'talk' ? 'talk' : type === 'inspect' || type === 'consult' ? 'check' : type === 'offer' ? 'offer' : 'decide');

function actionButton(ctx, a, extraClass = '') {
  const blocked = a.state === 'blocked', done = a.state === 'done', cost = costOf(a.cost);
  const go = () => { scene3d.walkTo(a.id); return runAction(ctx, a); };
  return h('li', { class: 'ls-act' + (blocked ? ' blocked' : '') + (done ? ' done' : '') + (a.insult ? ' insult' : '') },
    h('button', { class: (a.type === 'buy' ? 'primary ' : '') + 'ls-actbtn ' + extraClass, k: 'act-' + a.id, 'data-action': a.id, 'data-insult': a.insult ? '1' : null, disabledWhy: blocked ? a.reason : null, act: blocked ? null : go },
      h('span', { class: 'ls-act-label' }, done ? '✓ ' : '', rich(a.label), a.insult && !blocked ? h('span', { class: 'b warn ls-insult-tag' }, 'הצעה מעליבה') : null),
      h('span', { class: 'ls-act-meta' }, blocked ? 'חסום' : done ? 'כבר נעשה — אפשר לראות שוב' : cost ? ['עולה: ', cost] : 'בלי עלות, בלי זמן', a.odds && !blocked ? [' · סיכוי שיסכימו: ', rich(a.odds)] : null, a.confirm && !blocked && !done ? ' · עם חלון אישור' : null)),
    !blocked && a.risk ? h('p', { class: 'ls-risk', id: 'risk-' + a.id }, '⚠ ', rich(a.risk)) : null,
    blocked ? h('p', { class: 'ls-why', id: 'why-' + a.id }, '✖ ', rich(a.reason)) : null);
}

function facts(v, who) {
  const by = { checked: [], seen: [], owner: [] }, f = who.g === 'f';
  const SOURCE = { owner: 'מה ש' + who.name + (f ? ' אומרת' : ' אומר'), seen: 'מה שנראה בעיניים', checked: 'מה שנבדק' };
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
  const on3d = wants3d(ctx, v), failed = S3.status === 'failed' || S3.status === 'lost' || ui.sceneStuck;
  if (flow === 'scene-loading') return h('div', { class: 'ls-scene' + (on3d ? ' has-3d' : ''), 'data-loading': '1' },
    on3d ? stageSlot(ctx, v) : null,
    h('div', { class: 'ls-panel ls-load', role: 'status', id: 'lsSceneLoad' }, h('h1', { id: 'lsH', tabindex: '-1' }, rich(v.title)),
      failed ? [h('p', { id: 'lsSceneFail', class: 'ls-warn' }, FAIL_TEXT[S3.reason] || FAIL_TEXT[st.flow.cur.scene && st.flow.cur.scene.error] || 'הסצנה לא נפתחה.', ' שום דבר לא אבד.'),
        h('div', { class: 'acts' }, h('button', { class: 'primary', k: 'retry3d', id: 'ls3dRetry', act: () => { ui.sceneStuck = false; scene3d.retry(ctx); } }, 'לנסות שוב'), h('button', { k: 'lite', act: () => ctx.send({ type: 'useLite' }) }, 'לפתוח בתצוגה פשוטה'), h('button', { k: 'bar-leave', act: () => ctx.leave() }, 'לחזור ללוח (בלי עלות)'))]
        : [h('p', null, 'נכנסים למקום…'), h('div', { class: 'acts' }, h('button', { k: 'lite', act: () => ctx.send({ type: 'useLite' }) }, 'לפתוח בתצוגה פשוטה'), h('button', { k: 'bar-leave', act: () => ctx.leave() }, 'לחזור ללוח (בלי עלות)'))]));
  if (flow === 'returning') return h('div', { class: 'ls-scene has-3d', 'data-scene': v.scene, 'data-leaving': '1' }, stageSlot(ctx, v),
    h('div', { class: 'ls-panel ls-load', role: 'status' }, h('h1', { id: 'lsH', tabindex: '-1' }, 'חוזרים ללוח…'), h('div', { class: 'acts' }, h('button', { class: 'primary', k: 'skip-exit', id: 'lsSkipExit', act: () => ctx.send({ type: 'returned' }) }, 'לדלג'))));
  const who = v.cast[0], n = v.numbers, f = who.g === 'f', talking = flow === 'dialogue';
  // a desk is not a shop (CONTRACT-scene §8.6): a scene that carries `sheet` brings its own words for the header line, the
  // caption of the price, the name of the "offer" part and its note; a scene without it (the shop) is drawn as before
  const sh = v.sheet || null, offerName = (sh && sh.sections && sh.sections.offer) || null;
  const secName = (id, name) => (id === 'offer' && offerName ? offerName : name);
  const of = (type) => v.actions.filter((a) => sectionOf(a.type) === type && a.type !== 'leave');
  const leave = v.actions.find((a) => a.type === 'leave'), last = ui.sceneLast;
  const sec = talking ? 'talk' : SECTIONS.some((s) => s[0] === ui.sceneTab) ? ui.sceneTab : 'known';
  const buys = v.actions.filter((a) => a.type === 'buy'), canBuy = buys.some((a) => a.state !== 'blocked');
  const badge = { check: v.missing.length ? v.missing.length + ' חסרים' : '✓', offer: n.ended ? 'נגמר' : v.offers.length ? String(v.offers.length) : null, decide: canBuy ? 'אפשר' : null };
  const tab = ([id, name]) => h('button', { class: 'ls-sectab', k: 'sec-' + id, 'data-sec': id, 'aria-pressed': String(sec === id), disabledWhy: talking && id !== 'talk' ? 'השיחה פתוחה. מסיימים אותה כדי לעבור.' : null, act: talking && id !== 'talk' ? null : () => ctx.sceneTab(id) },
    secName(id, name), badge[id] ? h('small', null, rich(badge[id])) : null);
  const section = (id, title, ...kids) => h('section', { class: 'ls-panel ls-sec s-' + id + (sec === id ? ' on' : ''), 'aria-labelledby': 'lsSec-' + id, 'data-section': id, inert: talking && id !== 'talk' && id !== 'known' ? true : null },
    h('h2', { id: 'lsSec-' + id, tabindex: '-1' }, title), kids);
  const acts = (list) => (list.length ? h('ul', { class: 'ls-acts' }, list.map((a) => actionButton(ctx, a))) : null);
  const insultPrice = n.insultBelow, rule = n.insult;
  return h('div', { class: 'ls-scene' + (on3d ? ' has-3d' : ''), 'data-scene': v.scene, 'data-instance': v.instance, 'data-sec': sec, 'data-view': on3d ? '3d' : 'sheet', 'data-sheet': sh ? 'desk' : null },
    on3d ? stageSlot(ctx, v) : null,
    // the sheet is its own scroll area: on a phone the picture stays above it and nothing ever scrolls behind the picture
    h('div', { class: 'ls-sheet', id: 'lsSheet' },
    S3.status === 'lost' || S3.status === 'failed' ? h('p', { class: 'ls-banner warn', id: 'ls3dGone', role: 'status' }, FAIL_TEXT[S3.reason] || 'התצוגה התלת־ממדית לא נפתחה.', ' ממשיכים בדף ההחלטה — אותן פעולות, שום דבר לא אבד. ', h('button', { class: 'ls-link', k: 'retry3d', id: 'ls3dRetry', act: () => scene3d.retry(ctx) }, 'לנסות שוב בתלת־ממד')) : null,
    has3d(v) ? displaySettings(ctx, v) : null,
    h('header', { class: 'ls-panel ls-scene-head' },
      h('p', { class: 'ls-kicker' }, 'סצנת החלטה · ביקור ', num(v.visits)),
      h('h1', { id: 'lsH', tabindex: '-1' }, rich(v.title)),
      h('p', { class: 'ls-who' }, h('span', { class: 'ls-avatar', 'aria-hidden': 'true' }, f ? '👩‍💼' : '👨‍💼'), h('span', null, h('b', null, who.name), ' — ', rich(who.role), h('br'), 'מצב רוח: ', h('b', { id: 'lsMood', class: n.ended ? 'ls-warn' : '' }, rich(who.mood)))),
      h('p', null, rich(v.intro)),
      sh && Array.isArray(sh.keyline) ? h('p', { class: 'ls-keyline', id: 'lsKeyline' }, sh.keyline.flatMap((t, i) => (i ? [' · ', h('span', null, t)] : [h('span', null, t)])))
      : h('p', { class: 'ls-keyline' }, 'המחיר עכשיו: ', h('b', null, money(n.price)), ' · בחשבון שלך: ', h('b', null, money(n.cash)), ' · תוקף ההצעה: עוד ', rich(days(Math.max(0, n.daysLeft))))),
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
      section('offer', secName('offer', 'להתמקח'),
        n.ended ? h('p', { class: 'ls-ended', id: 'lsTalksEnded', role: 'status' }, h('b', null, 'המשא ומתן על המחיר נגמר.'), ' ', who.name, f ? ' נעלבה' : ' נעלב', ', והמחיר נשאר ', money(n.price), '. עדיין אפשר לקנות במחיר הזה, להמשיך לבדוק, או לוותר.') : null,
        v.offers.length ? [h('h3', null, 'ההצעות שלך עד עכשיו'), h('ol', { class: 'ls-offers', id: 'lsOffers' }, v.offers.map((o) => h('li', { class: o.ended ? 'ended' : o.hardened ? 'hardened' : '', 'data-ended': o.ended ? '1' : null, 'data-hardened': o.hardened ? '1' : null }, money(o.amount), ' — ', offerLine(o, who))))] : null,
        !n.ended && rule ? h('div', { class: 'ls-rule', id: 'lsInsultRule' }, h('h3', null, 'הכלל של הצעה מעליבה'),
          h('p', null, 'הצעה מתחת ל־', h('b', null, money(insultPrice)), ' נחשבת עלבון. מה שעלול לקרות אז: ', h('b', null, rich(pct(rule.endBp))), ' שהמשא ומתן נגמר במקום, ', h('b', null, rich(pct(rule.hardenBp))), ' שהמחיר הנמוך ביותר של ', f ? 'בעלת החנות' : 'בעל החנות', ' עולה (ב־', rich(pct(rule.shiftBp)), ' מהמחיר המבוקש). הצעה מעליבה אף פעם לא מביאה הצעה נגדית טובה יותר מהצעה מנומסת.')) : null,
        n.ended ? null : h('p', { class: 'note' }, sh && sh.offerNote ? sh.offerNote : 'הסיכוי שליד כל הצעה הוא הסיכוי האמיתי שהיא תתקבל, לפי מה שכבר ידוע. סירוב מביא הצעה נגדית.'),
        acts(of('offer'))),
      section('decide', 'להחליט',
        acts(of('decide')),
        leave ? [h('h3', null, 'לצאת בלי להחליט'), h('ul', { class: 'ls-acts' }, actionButton(ctx, leave)), h('p', { class: 'note' }, rich(v.save.note))] : null)),
    h('div', { class: 'ls-decbar', id: 'lsDecBar', role: 'group', 'aria-label': 'ההחלטה' },
      h('p', { class: 'ls-decbar-p' }, h('small', null, sh && sh.priceLabel ? sh.priceLabel : n.agreed ? 'המחיר שסוכם' : n.ended || n.final ? 'המחיר — סופי' : 'המחיר עכשיו'), h('b', null, money(n.price))),
      h('button', { class: canBuy ? 'primary' : '', k: 'bar-decide', id: 'lsBarDecide', disabledWhy: talking ? 'השיחה פתוחה. מסיימים אותה כדי להחליט.' : null, act: talking ? null : () => ctx.sceneTab('decide', true) }, canBuy ? 'להחליט ←' : 'להחליט'),
      leave ? h('button', { k: 'bar-leave', id: 'lsBarLeave', 'data-action': 'leave-top', act: () => ctx.leave() }, '› לצאת') : null),
  ));
}
