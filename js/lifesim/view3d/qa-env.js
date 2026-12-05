// מסלול חיים · view3d — the environment QA page (life-qa.html?ff=lifesim&env=home-room | flat-first): one room environment
// opened by itself, with switches for the quality tier, the dressing (family background / how settled the flat is), who else
// is in the room and whether they sit, reduced motion and the plain view. It plays the room with a scene view made for
// this page (env-views.js) — there is NO game behind it: an action chosen here changes nothing but
// the mark next to it. What it does keep from the game: the list of actions under the picture is the complete way to act
// (every point in the picture is one of its entries), and a failed or lost 3D view falls back to that list alone.
//   ?env=…&q=auto|high|medium|low&bg=rich|middle|poor&variant=moving-in|settled&who=f|m|friend|friend-f|none&pose=sit&hero=m|f|n
//   &motion=reduce&lite=1&intro=1
import { ENV_IDS, ENV_TITLE, BACKGROUND_IDS, VARIANT_IDS, homeView, flatView } from './env-views.js';
import { QUALITY_LABEL } from './labels.js';
import { ENV2_IDS, ENV2, ENV2_TITLE } from './env-views-more.js';   // [life-env2] the work and Lisbon environments: views and the table of what each needs

const h = (tag, attrs, ...kids) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) { if (v == null || v === false) continue; if (k === 'class') e.className = v; else if (k === 'text') e.textContent = v; else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else e.setAttribute(k, v === true ? '' : v); }
  for (const k of kids.flat()) if (k != null) e.append(k);
  return e;
};
const ENV_LABEL = { ...ENV_TITLE, ...ENV2_TITLE }, ALL_IDS = [...ENV_IDS, ...ENV2_IDS], STAGE_MOD = './stage-room.js';   // three.js and the stage are requested only when the room is really shown in 3D
const BG_LABEL = { rich: 'משפחה מבוססת', middle: 'מעמד ביניים', poor: 'משפחה מתקשה' };
const VARIANT_LABEL = { 'moving-in': 'ימים ראשונים', settled: 'אחרי כמה חודשים' };
const WHO = { 'home-room': [['f', 'אמא בדלת'], ['m', 'אבא בדלת'], ['none', 'אף אחד']], 'flat-first': [['none', 'לבד'], ['friend', 'חבר בא לבקר'], ['friend-f', 'חברה באה לבקר']] };   // [life-rc] friend-f
const QUALITY = ['auto', 'high', 'medium', 'low'];
const FAIL_TEXT = { 'no-webgl': 'הדפדפן הזה לא מציג תלת־ממד.', 'load-failed': 'קובצי הסצנה לא הגיעו (אולי אין חיבור).', 'load-timeout': 'טעינת הסצנה נמשכה יותר מדי.', 'context-lost': 'התצוגה התלת־ממדית נעצרה (הדפדפן שחרר את הזיכרון הגרפי).' };
const nf = new Intl.NumberFormat('he-IL');

export function startEnvQA({ main, app, live }) {
  const q = new URLSearchParams(location.search), pick = (v, list, d) => (list.includes(v) ? v : d);
  const cfg = {
    env: pick(q.get('env'), ALL_IDS, 'home-room'), quality: pick(q.get('q'), QUALITY, 'auto'), bg: pick(q.get('bg'), BACKGROUND_IDS, 'middle'), variant: pick(q.get('variant'), VARIANT_IDS, 'moving-in'),
    who: q.get('who'), pose: q.get('pose') === 'sit' ? 'sit' : 'stand', hero: pick(q.get('hero'), ['m', 'f', 'n'], 'n'), reduced: q.get('motion') === 'reduce' ? true : q.get('motion') === 'full' ? false : 'auto', lite: q.get('lite') === '1', intro: q.get('intro') === '1',
  };
  const E2 = ENV2[cfg.env] || null, whoList = E2 ? E2.who : WHO[cfg.env];   // [life-env2]
  if (E2) cfg.variant = pick(q.get('variant'), E2.variants.map((v) => v[0]), E2.variants[0][0]);   // [life-env3] a dressing of an ENV2 place (the meeting room with the rival)
  cfg.who = pick(cfg.who, whoList.map((w) => w[0]), E2 ? E2.whoDefault : cfg.env === 'home-room' ? 'f' : 'none');
  const T = { mod: null, importFailed: false, stage: null, status: 'none', reason: null, flow: 'scene-active', done: new Set(), dialogue: false, token: 0, out: false, timer: 0 };
  const say = (t) => { live.textContent = ''; setTimeout(() => { live.textContent = t; }, 30); };
  const view = () => (E2 ? E2.view({ who: cfg.who, pose: cfg.pose, done: [...T.done], dialogue: T.dialogue, variant: cfg.variant }) : cfg.env === 'home-room'
    ? homeView({ background: cfg.bg, parent: cfg.who === 'none' ? null : cfg.who, pose: cfg.pose, done: [...T.done], dialogue: T.dialogue })
    : flatView({ variant: cfg.variant, friend: cfg.who === 'friend' || cfg.who === 'friend-f', g: cfg.who === 'friend-f' ? 'f' : 'm', pose: cfg.pose, done: [...T.done], dialogue: T.dialogue }));

  /* ---- the page */
  const group = (title, id, items, key, cur, onPick) => h('section', { class: 'ls-panel qa-group', 'aria-labelledby': id + 'H', id: id + 'G' },
    h('h2', { id: id + 'H', text: title }),
    h('div', { class: 'ls-radio', role: 'group', 'aria-labelledby': id + 'H', id },
      items.map(([v, label]) => h('button', { type: 'button', class: 'chip', 'data-k': key + '-' + v, ['data-' + key]: v, 'aria-pressed': String(cur() === v), onclick: () => onPick(v), text: label }))));
  const hostEl = h('div', { class: 'qe-host', id: 'qeStage' }), stageBox = h('div', { class: 'qe-stage', id: 'qeBox' }, hostEl);
  const noticeEl = h('p', { class: 'qe-notice', id: 'qeNotice', role: 'status' }); noticeEl.hidden = true;
  const statusEl = h('p', { class: 'qe-status', id: 'qeStatus' }), readEl = h('dl', { class: 'qa-read', id: 'qeRead' });
  const actsEl = h('ul', { class: 'qe-actions', id: 'qeActions' }), dlgEl = h('div', { class: 'qe-dialogue', id: 'qeDialogue' }); dlgEl.hidden = true;
  const motionBox = h('input', { type: 'checkbox', id: 'qeMotion', 'data-k': 'qe-motion', onchange: (e) => { cfg.reduced = !!e.target.checked; if (T.stage) T.stage.setReducedMotion(cfg.reduced); say(e.target.checked ? 'הפחתת תנועה פועלת' : 'הפחתת תנועה כבויה'); } }); motionBox.checked = cfg.reduced === true;
  const liteBox = h('input', { type: 'checkbox', id: 'qeLite', 'data-k': 'qe-lite', onchange: (e) => { cfg.lite = !!e.target.checked; reopen(); } }); liteBox.checked = cfg.lite;
  const poseBox = h('input', { type: 'checkbox', id: 'qePose', 'data-k': 'qe-pose', onchange: (e) => { cfg.pose = e.target.checked ? 'sit' : 'stand'; url(); render(); } }); poseBox.checked = cfg.pose === 'sit';
  const set = (key, v) => { cfg[key] = v; reopen(); };
  const envLinks = h('p', { class: 'qe-links' }, ALL_IDS.map((id) => h('a', { class: 'ls-btn' + (id === cfg.env ? ' primary' : ''), href: './life-qa.html?ff=lifesim&env=' + id, 'data-k': 'env-' + id, 'aria-current': id === cfg.env ? 'page' : null, text: ENV_LABEL[id] })),
    h('a', { class: 'ls-btn', href: './life-qa.html?ff=lifesim', text: 'בדיקת הדמות' }));
  main.textContent = '';
  main.append(
    h('header', { class: 'qa-head' }, h('p', { class: 'ls-kicker', text: 'מסלול חיים · ניסיוני' }), h('h1', { id: 'qaH', tabindex: '-1', text: 'בדיקת סביבה: ' + ENV_LABEL[cfg.env] }),
      h('p', { class: 'ls-lead', text: 'סביבה אחת, בלי משחק מאחוריה: אפשר ללכת, לגשת לנקודות ולשבת. בחירה בפעולה רק מסמנת אותה.' }), envLinks),
    h('div', { class: 'qe-layout' },
      h('div', { class: 'qe-view' }, noticeEl, stageBox, statusEl),
      h('div', { class: 'qe-side' },
        h('section', { class: 'ls-panel qa-group', 'aria-labelledby': 'qeActH' }, h('h2', { id: 'qeActH', text: 'פעולות בסצנה' }),
          h('p', { class: 'note', text: 'זו הרשימה המלאה. כל נקודה שבתמונה היא אחת מהשורות כאן.' }), actsEl, dlgEl),
        group('איכות', 'qeQual', QUALITY.map((c) => [c, QUALITY_LABEL[c]]), 'quality', () => cfg.quality, (v) => set('quality', v)),
        E2 ? (E2.variants.length > 1 ? group('מצב המקום', 'qeVar', E2.variants, 'variant', () => cfg.variant, (v) => set('variant', v)) : null) : cfg.env === 'home-room' ? group('רקע המשפחה', 'qeBg', BACKGROUND_IDS.map((c) => [c, BG_LABEL[c]]), 'bg', () => cfg.bg, (v) => set('bg', v)) : group('מצב הדירה', 'qeVar', VARIANT_IDS.map((c) => [c, VARIANT_LABEL[c]]), 'variant', () => cfg.variant, (v) => set('variant', v)),
        group('מי עוד בחדר', 'qeWho', whoList, 'who', () => cfg.who, (v) => { cfg.who = v; url(); press(); render(); }),
        h('section', { class: 'ls-panel qa-group' }, h('h2', { text: 'הגדרות' }),
          h('label', { class: 'ls-check', for: 'qePose' }, poseBox, h('span', { text: E2 ? E2.poseLabel : cfg.env === 'home-room' ? 'ההורה יושב על קצה המיטה' : 'החבר יושב ליד השולחן' })),
          h('label', { class: 'ls-check', for: 'qeMotion' }, motionBox, h('span', { text: 'הפחתת תנועה' })),
          h('label', { class: 'ls-check', for: 'qeLite' }, liteBox, h('span', { text: 'תצוגה קלה (בלי תלת־ממד): רשימת הפעולות בלבד' }))),
        h('section', { class: 'ls-panel qa-group', 'aria-labelledby': 'qeReadH' }, h('h2', { id: 'qeReadH', text: 'מדדים' }), readEl,
          h('p', { class: 'note', text: 'המספרים תלויים במכשיר ובדפדפן שמריצים את הדף. גודל ההורדה הוא מה שהדפדפן מדווח על הקבצים של התצוגה.' })))));
  app.dataset.screen = 'qa-env'; app.dataset.env = cfg.env;

  function url() {
    const p = new URLSearchParams(location.search); p.set('env', cfg.env); p.set('q', cfg.quality); p.set('who', cfg.who);
    if (cfg.env === 'home-room') p.set('bg', cfg.bg); else if (!E2 || E2.variants.length > 1) p.set('variant', cfg.variant);
    if (cfg.pose === 'sit') p.set('pose', 'sit'); else p.delete('pose'); if (cfg.lite) p.set('lite', '1'); else p.delete('lite');
    history.replaceState(null, '', location.pathname + '?' + p.toString());
  }
  function press() { for (const [key, cur] of [['quality', cfg.quality], ['bg', cfg.bg], ['variant', cfg.variant], ['who', cfg.who]]) for (const b of main.querySelectorAll(`button[data-${key}]`)) b.setAttribute('aria-pressed', String(b.getAttribute('data-' + key) === cur)); }

  /* ---- what an action does here: the one function both the list and the points of the picture go through */
  function run(id, from) {
    const v = view(), a = v.actions.find((x) => x.id === id); if (!a || a.state === 'blocked' || T.flow !== 'scene-active' || T.out) return false;
    if (a.type === 'talk') { T.dialogue = true; T.flow = 'dialogue'; say(a.label); render(); return true; }
    if (a.type === 'leave') return leave();
    if (from === 'list' && T.stage) T.stage.goTo(id);                    // chosen from the list: the character walks over by itself
    T.done.add(id); say('נבחר: ' + a.label + '. בדף הבדיקה זה רק מסמן את הפעולה.'); render(); return true;
  }
  function endTalk() { T.dialogue = false; T.flow = 'scene-active'; render(); const b = actsEl.querySelector('[data-action="talk"]'); if (b) b.focus({ preventScroll: true }); }
  function leave() {
    T.flow = 'returning'; render(); const st = T.stage, token = T.token;
    const done = () => { if (token !== T.token) return; drop(); T.out = true; T.flow = 'scene-active'; notice('יצאת. אפשר להיכנס שוב.', 'להיכנס שוב', () => { T.out = false; open(); }); render(); };
    if (st && T.status === 'ready') st.exit().then(done); else done();
    return true;
  }
  function notice(text, btn, fn) { noticeEl.textContent = text || ''; noticeEl.hidden = !text; if (text && btn) noticeEl.append(h('button', { type: 'button', class: 'ls-btn', 'data-k': 'qe-retry', onclick: fn, text: btn })); }

  function render() {
    const v = view(), plain = !T.stage || T.status !== 'ready';
    actsEl.replaceChildren(...v.actions.map((a) => h('li', null, h('button', { type: 'button', class: 'qe-act', 'data-action': a.id, 'data-state': a.state, 'data-exit': a.exit ? '1' : null, disabled: T.flow !== 'scene-active' || T.out, onclick: () => run(a.id, 'list') },
      h('span', { text: a.label }), a.state === 'done' ? h('small', { text: '✓ נבחר' }) : null))));
    dlgEl.hidden = !T.dialogue; dlgEl.replaceChildren();
    if (T.dialogue && v.dialogue) { for (const l of v.dialogue.lines) dlgEl.append(h('p', { text: (v.cast[0] ? v.cast[0].name + ': ' : '') + l.text })); dlgEl.append(h('button', { type: 'button', class: 'ls-btn primary', 'data-k': 'qe-end-talk', onclick: endTalk, text: 'לסיים את השיחה' })); }
    stageBox.hidden = plain && (cfg.lite || T.status === 'failed' || T.status === 'lost' || T.out);
    if (T.stage) T.stage.sync(v, T.flow);
    const s = T.stage ? T.stage.state() : null;
    statusEl.textContent = cfg.lite ? 'תצוגה קלה: רשימת הפעולות בלבד.' : T.status === 'ready' && s ? `איכות בפועל: ${QUALITY_LABEL[s.tier] || s.tier}${cfg.quality === 'auto' ? ' (אוטומטי)' : ''}` : T.status === 'loading' ? 'טוען…' : '';
    app.dataset.status = cfg.lite ? 'lite' : T.status; app.dataset.flow = T.flow; app.dataset.tier = s && s.tier ? s.tier : ''; app.dataset.view = stageBox.hidden ? 'sheet' : '3d'; app.dataset.out = T.out ? '1' : '0';
  }
  function read() {
    if (!T.stage || T.status !== 'ready') { readEl.textContent = ''; return; }
    const st = T.stage.stats(), s = T.stage.state(); let bytes = 0, files = 0;
    for (const e of performance.getEntriesByType('resource')) if (/\/vendor\/three\/|\/view3d\/|\/assets\/lifesim\//.test(e.name)) { bytes += e.decodedBodySize || e.transferSize || 0; files++; }
    const rows = [['קצב', st.frames ? `${st.fps} פריימים בשנייה (חציון ${st.frameMedianMs} מ״ש)` : '—'], ['קריאות ציור', nf.format(st.drawCalls)], ['משולשים', nf.format(st.triangles)], ['משאבים בכרטיס', `${st.geometries} גאומטריות, ${st.textures} טקסטורות`],
      ['אביזרים שנטענו', st.props ? `${st.props.loaded} מתוך ${st.props.wanted}` : '—'], ['מפת צל', st.shadowMap ? st.shadowMap + '²' : 'אין (כתמי מגע בלבד)'], ['גודל הציור', `${st.canvas[0]}×${st.canvas[1]} (יחס פיקסלים ${st.pixelRatio})`],
      ['הורדה', files ? `${(bytes / 1048576).toFixed(2)} מ״ב ב־${files} קבצים` : '—'], ['מנוע הציור', s.renderer ? (s.software ? 'תוכנה (בלי כרטיס מסך): ' : '') + s.renderer.slice(0, 70) : '—']];
    readEl.textContent = ''; for (const [k, v] of rows) readEl.append(h('dt', { text: k }), h('dd', { text: v }));
  }
  function drop() { T.token++; clearInterval(T.timer); if (T.stage) { try { T.stage.dispose(); } catch (e) { console.warn('qa-env: dispose', e); } T.stage = null; } delete hostEl.__stage; globalThis.__envqa.stage = null; T.status = 'none'; }
  function fail(reason, token) {
    if (token !== T.token) return; drop(); T.status = reason === 'context-lost' ? 'lost' : 'failed'; T.reason = reason;
    if (T.flow === 'returning') { T.flow = 'scene-active'; T.out = true; }
    notice((FAIL_TEXT[reason] || 'התצוגה התלת־ממדית לא נפתחה.') + ' ממשיכים ברשימת הפעולות — שום דבר לא אבד.', 'לנסות שוב בתלת־ממד', () => (T.importFailed ? location.reload() : open())); say(FAIL_TEXT[reason] || 'התצוגה התלת־ממדית לא נפתחה.'); render();
  }
  function open() {
    drop(); notice(''); url(); press();
    if (cfg.lite) { T.status = 'none'; render(); return Promise.resolve(null); }
    const token = T.token, v = view(); T.status = 'loading'; T.reason = null; stageBox.hidden = false; render();
    // [life-env2] an environment of ENV2 is data in its own module: fetched here, next to the stage, and handed over as opts.def
    return (T.mod = T.mod || Promise.all([import(STAGE_MOD), E2 ? import(E2.mod) : null]).then(([m, e]) => ({ createStage: m.createStage, def: e ? e.DEF : null }))).then((m) => {
      if (token !== T.token) return null;
      const stage = T.stage = m.createStage(hostEl, {
        env: cfg.env, def: m.def, background: cfg.bg, variant: cfg.variant, hero: E2 ? E2.hero(cfg.hero) : 'hero-' + cfg.hero, cast: v.cast[0] || null, quality: cfg.quality, reducedMotion: cfg.reduced, intro: cfg.intro, start: T.start || null,
        onAction: (id) => run(id, 'point'), onSay: (text) => say(text), onLost: (reason) => fail(reason, token),
        onTier: (tier) => { if (token !== T.token || cfg.quality !== 'auto') return; T.start = stage.where(); cfg.quality = tier; open(); },
      });
      T.start = null; hostEl.__stage = stage; globalThis.__envqa.stage = stage; stage.sync(view(), T.flow); render();
      T.timer = setInterval(read, 700);
      return stage.ready.then(() => { if (token !== T.token) return null; T.status = 'ready'; render(); return stage.enter(); }).then(() => { if (token === T.token) { render(); read(); } return stage; });
    }).catch((e) => { if (e && e.reason === 'aborted') return null; console.warn('qa-env: not shown', e); if (!e || !e.reason) { T.mod = null; T.importFailed = true; } fail(e && e.reason ? e.reason : 'load-failed', token); return null; });   // no .reason = the code itself did not arrive
  }
  function reopen() { if (T.stage && T.status === 'ready') T.start = T.stage.where(); T.out = false; return open(); }

  globalThis.__envqa = { stage: null, cfg, view, run, open, reopen, close: () => { drop(); render(); }, state: () => ({ status: cfg.lite ? 'lite' : T.status, reason: T.reason, flow: T.flow, done: [...T.done], out: T.out }) };
  return open();
}
