// מסלול חיים — UI: a story card that happens in a 3D ROOM (view3d/stage-room.js: `home-room`, `flat-first`; [life-int2] and the
// four work / Lisbon places `work-cafe`, `office-open`, `meet-room`, `lisbon-street`, whose environment module is fetched with it).
// The room is a second way to LOOK at the card on the table. The card itself — its text and its choices — is always on the
// page under it, and it is the complete, accessible way to answer: the picture has two points, and each is also a button of
// the card ("לענות ל…" brings the focus to the choices; "לסגור את התמונה" removes the picture). Nothing is decided in 3D.
// The plain card is what is shown when: the card has no room (content/story_places.js), the player chose "מצב קל", the
// device has no WebGL 2 (checked BEFORE three.js is asked for), the files did not arrive, or the picture was closed.
import { h } from '../dom.js';
import { reducedMotion } from '../../../motion.js';
import { storyPlace } from '../../story_place.js';
import { ageYears } from '../../state.js';

const STAGE_MOD = '../../view3d/stage-room.js', LOAD_GUARD_MS = 40000;
// [life-int2] the four work / Lisbon places are environments handed to the room stage as data (04c §2): their module is fetched
// next to the stage, only when that place is really shown; on the Lisbon street the player is ten years older (hero-<form>-30)
const ENV_MODS = { 'work-cafe': '../../view3d/env-cafe.js', 'office-open': '../../view3d/env-office.js', 'meet-room': '../../view3d/env-meet.js', 'lisbon-street': '../../view3d/env-lisbon.js', 'home-new': '../../view3d/env-home-new.js' };   // [ch7] home-new
const AGED = ['lisbon-street', 'home-new'];   // [ch7] the player is thirty in their own flat
const QUALITY = ['auto', 'high', 'medium', 'low'];
const FAIL = { 'no-webgl': 'המכשיר הזה לא מציג תלת־ממד.', 'load-failed': 'קובצי התמונה לא הגיעו (אולי אין חיבור).', 'load-timeout': 'טעינת התמונה נמשכה יותר מדי.', 'context-lost': 'התצוגה התלת־ממדית נעצרה.' };
const P = { stage: null, host: null, status: 'none', reason: null, instance: null, token: 0, mod: null, importFailed: false, closed: null, guard: null, gl: null };
/** WebGL 2 without loading anything (the same test the globe uses). */
export function webgl2() { if (P.gl == null) { try { P.gl = !!document.createElement('canvas').getContext('webgl2'); } catch (e) { P.gl = false; } } return P.gl; }
const prefsOf = (ctx) => (ctx.store ? ctx.store.prefs() : {});
function drop() {
  clearTimeout(P.guard); P.token++;
  if (P.stage) { try { P.stage.dispose(); } catch (e) { console.warn('story3d: dispose', e); } P.stage = null; }
  if (P.host) { P.host.remove(); delete P.host.__stage; P.host = null; }
  P.instance = null;
}
/** Bring the keyboard and the eye to the choices of the card — what the point on the person does, and its button. */
export function toChoices(ctx) {
  const first = document.querySelector('#lsStory .ls-choice:not([aria-disabled="true"])') || document.querySelector('#lsStory .ls-choice') || document.getElementById('lsStoryH');
  if (first) { first.scrollIntoView({ block: 'center', behavior: reducedMotion() ? 'auto' : 'smooth' }); first.focus({ preventScroll: true });
    // [life-int2] a tap on a marker the player stands next to fires at pointerup (view3d/tap-guard.js); the browser's own mousedown
    // of that tap comes after it and focuses the marker — give the focus back to the choice if that happens within the tap
    const host = P.host, back = (e) => { if (host && host.contains(e.target) && first.isConnected) first.focus({ preventScroll: true }); };
    if (host) { host.addEventListener('focusin', back); setTimeout(() => host.removeEventListener('focusin', back), 600); } }
  ctx.announce('האפשרויות של הכרטיס. בוחרים אחת מהן.');
}
function start(ctx, v) {
  const token = ++P.token, p = prefsOf(ctx);
  P.status = 'loading'; P.reason = null; P.instance = v.instance;
  const fail = (reason) => { if (token !== P.token) return; P.failedFor = v.instance; drop(); P.status = 'failed'; P.reason = reason; ctx.announce((FAIL[reason] || 'התמונה לא נפתחה.') + ' הכרטיס עצמו כאן, ושום דבר לא אבד.'); ctx.redraw(); };
  P.guard = setTimeout(() => fail('load-timeout'), LOAD_GUARD_MS);
  const envMod = ENV_MODS[v.place.env];                            // [life-int2]
  Promise.all([P.mod = P.mod || import(STAGE_MOD), envMod ? import(envMod) : null]).then(([m, e]) => {
    if (token !== P.token || !P.host || !P.host.isConnected) { if (token === P.token) { P.status = 'none'; clearTimeout(P.guard); } return null; }
    const stage = P.stage = m.createStage(P.host, {
      env: v.place.env, def: e ? e.DEF : undefined, background: v.place.background, variant: v.place.variant, cast: v.cast[0], quality: QUALITY.includes(p.q3d) ? p.q3d : 'auto', reducedMotion: reducedMotion(), intro: false, skipExit: true,   // [life-int2] def
      age: ctx.st.rules >= 6 ? ageYears(ctx.st) : null, hero: 'hero-' + (['m', 'f'].includes(ctx.st.person && ctx.st.person.gender) ? ctx.st.person.gender : 'n') + (AGED.includes(v.place.env) || v.place.aged ? '-30' : ''),   // [life-int2] -30
      onAction: (id) => { if (id === 'answer') toChoices(ctx); else if (id === 'plain') story3d.close(ctx); },
      onSay: (text) => ctx.announce(text), onLost: (reason) => fail(reason),
      onTier: () => {},                                             // the card's picture keeps the tier it opened with
    });
    P.host.__stage = stage; stage.sync(v, 'scene-active');
    return stage.ready.then(() => { if (token !== P.token) return null; clearTimeout(P.guard); P.status = 'ready'; ctx.redraw(); return stage.enter(); });
  }).catch((e) => { if (e && e.reason === 'aborted') return; console.warn('story3d: not shown', e); if (!e || !e.reason) { P.mod = null; P.importFailed = true; } fail(e && e.reason ? e.reason : 'load-failed'); });
}
export const story3d = {
  /** The scene view of the card on the table, or null (the plain card). */
  view(ctx, card) { try { return ctx.st && card ? storyPlace(ctx.st, card) : null; } catch (e) { console.warn('story3d: view', e); return null; } },
  /** Is the picture shown (or being loaded) for this view? */
  on(ctx, v) { return !!v && !prefsOf(ctx).lite3d && P.closed !== v.instance && P.failedFor !== v.instance && webgl2(); },
  get status() { return P.status; }, get reason() { return P.reason; },
  /** Why the plain card is shown although the card has a room (null: it has none, or the picture is on). */
  why(ctx, v) { if (!v || story3d.on(ctx, v)) return null; return prefsOf(ctx).lite3d ? 'lite' : P.closed === v.instance ? 'closed' : !webgl2() ? 'no-webgl' : 'failed'; },
  /** For the tests: what the module holds. */
  state() { return { status: P.status, reason: P.reason, instance: P.instance, closed: P.closed, failedFor: P.failedFor || null, stage: P.stage ? P.stage.state() : null }; },
  close(ctx) { const c = ctx.st && L_card(ctx), v = c ? story3d.view(ctx, c) : null; P.closed = v ? v.instance : P.instance; drop(); P.status = 'none'; ctx.announce('התמונה נסגרה. הכרטיס כאן.'); ctx.redraw(); },
  reopen(ctx) { P.closed = null; P.failedFor = null; if (P.importFailed) { location.reload(); return; } if (P.status === 'failed') { P.status = 'none'; P.reason = null; } ctx.redraw(); },
  /** After the page was rebuilt: put the stage into its slot, or let it go. */
  after(ctx) {
    if (!P.status || (P.status === 'failed' && !P.stage)) P.status = P.status || 'none';
    const slot = document.getElementById('lsStorySlot'), card = ctx.ui.screen === 'game' && ctx.st ? L_card(ctx) : null, v = card ? story3d.view(ctx, card) : null;
    if (!v || !story3d.on(ctx, v)) { if (P.stage || P.status === 'loading') { drop(); P.status = 'none'; } return; }
    if (P.instance && P.instance !== v.instance) { drop(); P.status = 'none'; }
    if (!slot) { if (P.stage) P.stage.pause(true); return; }      // another tab of the game is open: keep the room, stop drawing
    if (!P.host) { P.host = document.createElement('div'); P.host.className = 'ls-stage-host'; P.host.id = 'lsStoryStage'; }
    slot.append(P.host);
    if (!P.stage && P.status === 'none') return start(ctx, v);
    if (!P.stage) return;
    P.stage.setReducedMotion(reducedMotion()); P.stage.pause(false);
    P.stage.sync(v, ctx.st.flow.state === 'board-ready' && !document.querySelector('dialog[open]') ? 'scene-active' : 'locked');
  },
  /** The slot of the picture and the two buttons that are its points — drawn by the card (views/story.js). */
  slot(ctx, v) {
    const why = story3d.why(ctx, v), on = story3d.on(ctx, v), failed = P.failedFor === v.instance;
    return [
      on && !failed ? h('div', { class: 'ls-stage3d ls-story-stage', id: 'lsStorySlot', 'data-status': P.status, 'data-env': v.place.env }) : null,
      h('div', { class: 'ls-story-place', id: 'lsStoryPlace', 'data-env': v.place.env, 'data-view': on && !failed ? '3d' : 'plain', 'data-why': failed ? 'failed' : why || '' },
        on && !failed ? [h('button', { class: 'ls-link', k: 'story-answer', id: 'lsStoryAnswer', 'data-action': 'answer', act: () => toChoices(ctx) }, v.actions[0].label, ' ↓'), ' ',
          h('button', { class: 'ls-link', k: 'story-plain', id: 'lsStoryPlain', 'data-action': 'plain', act: () => story3d.close(ctx) }, v.actions[v.actions.length - 1].label)]
          : failed ? h('p', { class: 'note', id: 'lsStoryFail', role: 'status' }, FAIL[P.reason] || 'התמונה של המקום לא נפתחה.', ' הכרטיס עצמו כאן, אותן אפשרויות, ושום דבר לא אבד. ', h('button', { class: 'ls-link', k: 'story-reopen', id: 'lsStoryReopen', act: () => story3d.reopen(ctx) }, 'לנסות שוב'))
            : why === 'closed' ? h('button', { class: 'ls-link', k: 'story-reopen', id: 'lsStoryReopen', act: () => story3d.reopen(ctx) }, 'להציג שוב את המקום בתלת־ממד') : null),
    ];
  },
};
let cardOf = null;
/** main.js gives the one function that reads the card on the table (game.storyCard) — this file computes nothing itself. */
export function setCardReader(fn) { cardOf = fn; }
function L_card(ctx) { return cardOf ? cardOf(ctx.st) : null; }
