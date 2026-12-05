// מסלול חיים · view3d — the character QA scene (life-qa.html): every clip, camera, light and quality tier as a real button
// with a Hebrew label, orbit and zoom by mouse / touch / keyboard / buttons, live readouts, and a plain list of everything
// the canvas shows for whoever cannot see it. Presets: ?shot=face|full|walk|sit|talk sets camera + clip at once.
import { createViewer, CLIPS, CAMERAS, LIGHTS } from './viewer.js';
import { CLIP_LABEL, QUALITY_LABEL, CAMERA_LABEL, LIGHT_LABEL, STATUS_LABEL } from './labels.js';

const h = (tag, attrs, ...kids) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) { if (v == null || v === false) continue; if (k === 'class') e.className = v; else if (k === 'text') e.textContent = v; else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else e.setAttribute(k, v === true ? '' : v); }
  for (const k of kids.flat()) if (k != null) e.append(k);
  return e;
};
const PRESETS = { face: { camera: 'face', clip: 'idle' }, full: { camera: 'full', clip: 'idle' }, walk: { camera: 'walk', clip: 'walk' }, sit: { camera: 'sit', clip: 'sit', hold: true }, talk: { camera: 'talk', clip: 'talk', hold: true } };
const nf = new Intl.NumberFormat('he-IL'), mb = (b) => (b / 1048576).toFixed(1) + ' מ״ב';

export function startQA({ main, app, live }) {
  const q = new URLSearchParams(location.search);
  let viewer = null, timer = 0;
  const pick = (v, table, d) => (v && Object.prototype.hasOwnProperty.call(table, v) ? v : d);
  const cfg = { quality: pick(q.get('q'), QUALITY_LABEL, 'auto'), light: pick(q.get('light'), LIGHTS, 'day'), camera: pick(q.get('cam'), CAMERAS, 'full'), reduced: q.get('motion') === 'reduce' ? true : q.get('motion') === 'full' ? false : 'auto' };
  const say = (t) => { live.textContent = ''; setTimeout(() => { live.textContent = t; }, 30); };

  const group = (title, id, items, key, onPick) => h('section', { class: 'ls-panel qa-group', 'aria-labelledby': id + 'H' },
    h('h2', { id: id + 'H', text: title }),
    h('div', { class: 'ls-radio', role: 'group', 'aria-labelledby': id + 'H', id },
      items.map(([v, label, hint]) => h('button', { type: 'button', class: 'chip', 'data-k': key + '-' + v, ['data-' + key]: v, 'aria-pressed': 'false', title: hint || null, onclick: () => onPick(v), text: label }))));
  const stageEl = h('div', { class: 'qa-stage', id: 'qaStage' });
  const statusEl = h('p', { class: 'qa-status', id: 'qaStatus' });
  const readEl = h('dl', { class: 'qa-read', id: 'qaRead' });
  const orbitBtn = (label, k, fn) => h('button', { type: 'button', class: 'ls-btn', 'data-k': 'orbit-' + k, 'aria-label': label, title: label, onclick: fn, text: { left: '⟲', right: '⟳', up: '▲', down: '▼', in: '＋', out: '－' }[k] });
  const orbitBar = h('div', { class: 'qa-orbit', role: 'group', 'aria-label': 'מצלמה: סיבוב וקירוב' },
    orbitBtn('לסובב ימינה', 'right', () => viewer && viewer.orbit(0.26, 0)), orbitBtn('לסובב שמאלה', 'left', () => viewer && viewer.orbit(-0.26, 0)),
    orbitBtn('להרים את המצלמה', 'up', () => viewer && viewer.orbit(0, -0.14)), orbitBtn('להוריד את המצלמה', 'down', () => viewer && viewer.orbit(0, 0.14)),
    orbitBtn('להתקרב', 'in', () => viewer && viewer.orbit(0, 0, 0.82)), orbitBtn('להתרחק', 'out', () => viewer && viewer.orbit(0, 0, 1 / 0.82)));
  const openBtn = h('button', { type: 'button', class: 'ls-btn', 'data-k': 'qa-toggle', onclick: () => (viewer ? close() : open()) });
  const motionBox = h('input', { type: 'checkbox', id: 'qaMotion', 'data-k': 'qa-motion', onchange: (e) => { cfg.reduced = e.target.checked ? true : false; if (viewer) viewer.setReducedMotion(cfg.reduced); say(e.target.checked ? 'הפחתת תנועה פועלת' : 'הפחתת תנועה כבויה'); } });

  const clipGroup = group('תנועה', 'qaClips', CLIPS.map((c) => [c, CLIP_LABEL[c][0], CLIP_LABEL[c][1]]), 'clip', (c) => { if (viewer && viewer.play(c)) say(CLIP_LABEL[c][0]); });
  const camGroup = group('מצלמה', 'qaCams', Object.keys(CAMERAS).map((c) => [c, CAMERA_LABEL[c]]), 'cam', (c) => { cfg.camera = c; if (viewer) viewer.setCamera(c); });
  const lightGroup = group('תאורה', 'qaLights', Object.keys(LIGHTS).map((c) => [c, LIGHT_LABEL[c]]), 'light', (c) => { cfg.light = c; if (viewer) viewer.setLight(c); sync(); });
  const qualGroup = group('איכות', 'qaQual', Object.keys(QUALITY_LABEL).map((c) => [c, QUALITY_LABEL[c]]), 'quality', async (c) => { cfg.quality = c; say('איכות: ' + QUALITY_LABEL[c]); if (viewer) await viewer.setQuality(c); sync(); });
  const presetGroup = group('מצבי בדיקה', 'qaPresets', Object.keys(PRESETS).map((c) => [c, CAMERA_LABEL[c]]), 'preset', (p) => preset(p));

  main.textContent = '';
  main.append(
    h('header', { class: 'qa-head' }, h('p', { class: 'ls-kicker', text: 'מסלול חיים · ניסיוני' }), h('h1', { id: 'qaH', tabindex: '-1', text: 'בדיקת הדמות בתלת־ממד' }),
      h('p', { class: 'ls-lead', text: 'דמות אחת, תאורה, מצלמה ותנועה. התנועה היא קליפים מוכנים של הדמות; הקוד מזיז אותה במרחב, מסובב אותה במקום ומחבר בין הקליפים.' })),
    h('div', { class: 'qa-layout' },
      h('div', { class: 'qa-view' }, stageEl, orbitBar, statusEl),
      h('div', { class: 'qa-side' }, presetGroup, clipGroup, camGroup, lightGroup, qualGroup,
        h('section', { class: 'ls-panel qa-group' }, h('h2', { text: 'הגדרות' }),
          h('label', { class: 'ls-check', for: 'qaMotion' }, motionBox, h('span', { text: 'הפחתת תנועה (בלי תנודות רקע ובלי מעברי מצלמה)' })), h('p', null, openBtn)),
        h('section', { class: 'ls-panel qa-group', 'aria-labelledby': 'qaReadH' }, h('h2', { id: 'qaReadH', text: 'מדדים' }), readEl,
          h('p', { class: 'note', text: 'זיכרון הטקסטורות הוא הערכה (הדפדפן לא מדווח שימוש אמיתי). המספרים תלויים במכשיר ובדפדפן שמריצים את הדף.' })),
        h('details', { class: 'ls-panel qa-group', id: 'qaList' }, h('summary', { text: 'רשימת התנועות (חלופה לתצוגה)' }),
          h('ul', { class: 'qa-list' }, CLIPS.map((c) => h('li', null, h('strong', { text: CLIP_LABEL[c][0] + ': ' }), CLIP_LABEL[c][1], ' ', h('button', { type: 'button', class: 'ls-link', 'data-k': 'list-' + c, onclick: () => { if (viewer && viewer.play(c)) say(CLIP_LABEL[c][0]); }, text: 'להפעיל' })))),
          h('p', { class: 'note', text: 'מה שאין בדמות הזאת: מצמוץ, תנועת פה, הבעות פנים וכיוון מבט. לקובץ הדמות אין עדיין את הנתונים שמאפשרים אותם.' })))));
  app.dataset.screen = 'qa';

  function press(sel, attr, value) { for (const b of main.querySelectorAll(sel)) b.setAttribute('aria-pressed', String(b.getAttribute(attr) === value)); }
  function sync() {
    const s = viewer ? viewer.state() : { status: 'disposed', quality: cfg.quality, light: cfg.light, camera: cfg.camera, clip: 'idle', load: {} };
    press('button[data-clip]', 'data-clip', s.clip === 'idle-return' ? 'idle' : s.clip); press('button[data-cam]', 'data-cam', s.camera); press('button[data-light]', 'data-light', s.light); press('button[data-quality]', 'data-quality', s.quality);
    openBtn.textContent = viewer ? 'לסגור את התצוגה' : 'לפתוח את התצוגה'; motionBox.checked = viewer ? s.reducedMotion : cfg.reduced === true;
    const off = !viewer || s.status !== 'ready';
    for (const b of main.querySelectorAll('button[data-clip],button[data-cam],button[data-preset],button[data-light],.qa-orbit button,button[data-k^="list-"]')) b.toggleAttribute('disabled', off);
    for (const b of main.querySelectorAll('button[data-quality]')) b.toggleAttribute('disabled', !viewer);
    const tier = s.tier ? QUALITY_LABEL[s.tier] : '—';
    statusEl.textContent = `מצב: ${STATUS_LABEL[s.status] || s.status}` + (s.status === 'ready' ? ` · תנועה: ${(CLIP_LABEL[s.clip === 'idle-return' ? 'idle' : s.clip] || ['—'])[0]} · איכות בפועל: ${tier}` + (s.quality === 'auto' ? ' (אוטומטי)' : '') : '');
    app.dataset.status = s.status; app.dataset.clip = s.clip; app.dataset.tier = s.tier || ''; app.dataset.quality = s.quality;
  }
  function read() {
    if (!viewer) { readEl.textContent = ''; return; }
    const st = viewer.stats(), s = viewer.state();
    const rows = [['קצב', st.frames ? `${st.fps} פריימים בשנייה` : '—'], ['זמן פריים', st.frames ? `${st.frameMs} מ״ש (חציון ${st.frameMedianMs}, אחוזון 95: ${st.frameP95Ms})` : '—'], ['זמן ציור', st.frames ? `${st.renderMs} מ״ש` : '—'],
      ['קריאות ציור', nf.format(st.drawCalls)], ['משולשים', nf.format(st.triangles)], ['משאבים בכרטיס', `${st.geometries} גאומטריות, ${st.textures} טקסטורות`],
      ['זיכרון טקסטורות (הערכה)', mb(st.textureBytesEstimate + st.shadowMapBytesEstimate)], ['גודל הציור', `רוחב ${st.canvas[0]}, גובה ${st.canvas[1]} פיקסלים (יחס פיקסלים ${st.pixelRatio})`],
      ['הורדת הדמות', s.load.bytes ? `${mb(s.load.bytes)} ב־${nf.format(s.load.ms)} מ״ש` : '—'], ['מנוע הציור', s.renderer ? (s.software ? 'תוכנה (בלי כרטיס מסך): ' : '') + s.renderer.slice(0, 70) : '—']];
    readEl.textContent = ''; for (const [k, v] of rows) readEl.append(h('dt', { text: k }), h('dd', { text: v }));
  }
  function open() {
    if (viewer) return;
    viewer = createViewer(stageEl, { who: q.get('who') || 'hero-m', quality: cfg.quality, light: cfg.light, camera: cfg.camera, reducedMotion: cfg.reduced, onState: () => sync() });
    globalThis.__qa = { viewer, open, close, preset, cfg }; sync();
    timer = setInterval(read, 500); return viewer.ready.then(() => { sync(); read(); });
  }
  function close() { if (!viewer) return; clearInterval(timer); viewer.dispose(); viewer = null; globalThis.__qa.viewer = null; sync(); read(); say('התצוגה נסגרה'); }
  function preset(p) { const P = PRESETS[p]; if (!P || !viewer) return; cfg.camera = P.camera; viewer.play('idle'); viewer.setCamera(P.camera); if (P.clip !== 'idle') viewer.play(P.clip, { hold: !!P.hold }); say(CAMERA_LABEL[p]); sync(); }

  globalThis.__qa = { viewer: null, open, close, preset, cfg };
  const first = open(); const shot = q.get('shot'); if (shot && PRESETS[shot]) first.then(() => preset(shot));
  return first;
}
