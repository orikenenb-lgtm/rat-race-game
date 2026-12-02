// מסלול חיים · view3d — the gate of life-qa.html. Behind the flag `lifesim` (js/flags.js, default off): without it the page
// shows a closed notice and fetches no three.js, no viewer code and no model. Only the flags module is imported statically.
import { flag } from '../../flags.js';

const main = document.getElementById('qaMain'), app = document.getElementById('qaApp');
function notice(title, lines, cls) {
  main.textContent = ''; const box = document.createElement('div'); box.className = 'ls-panel ls-sys';
  const h = document.createElement('h1'); h.textContent = title; box.append(h);
  for (const l of lines) { const p = document.createElement('p'); p.textContent = l; if (cls) p.className = cls; box.append(p); }
  const a = document.createElement('a'); a.className = 'ls-btn primary'; a.href = './index.html'; a.textContent = 'חזרה למשחק'; const w = document.createElement('p'); w.append(a); box.append(w);
  main.append(box);
}
if (flag('lifesim') !== true) {
  app.dataset.screen = 'closed'; notice('בדיקת הדמות', ['זה חלק ממצב ניסיוני, והוא כבוי כרגע.', 'שום דבר לא נטען.']);
} else {
  // [life-env] ?env=home-room | flat-first opens an environment by itself (qa-env.js) instead of the character scene
  const envQA = new URLSearchParams(location.search).has('env');
  (envQA ? import('./qa-env.js').then((m) => m.startEnvQA({ main, app, live: document.getElementById('qaLive') })) : import('./qa.js').then((m) => m.startQA({ main, app, live: document.getElementById('qaLive') }))).catch((e) => {
    console.warn('life-qa: the scene did not load', e); app.dataset.screen = 'error';
    notice('סצנת הבדיקה לא נטענה', ['חלק מהקבצים לא הגיעו (אולי אין חיבור, או שהדפדפן ישן מדי).']);
  });
}
