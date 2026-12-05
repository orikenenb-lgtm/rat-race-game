// מסלול חיים — UI: the globe screen (brief v2 §20). It draws game.worldView(state) — chapters, countries, what stands in
// them, goals, opportunities, history — and sends board decisions through ctx.propose(). It computes nothing.
// Two views of the SAME model:
//   3D     the globe (js/lifesim/globe/globe3d.js, loaded on demand) with markers; a pick opens the country card
//   list   every country as a card, in reading order — the complete keyboard and screen-reader way, and what is shown
//          when WebGL is missing, when the 3D module does not load, or when the graphics context is lost
// The cards are the same components in both views (countryCard / assetCard), so the two can never show different data.
// The 3D stage element lives outside the render cycle (the screen is rebuilt from the state after every action; the canvas
// and its WebGL context are kept and re-inserted).
import { h, rich, money, num, lines } from '../dom.js';
import { reducedMotion } from '../../../motion.js';
import { L } from '../store.js';

const G3 = { host: null, globe: null, status: 'idle', error: null, was3d: false };
const STEP = 12;
export const globeDebug = () => G3;
const canWebGL = () => { try { const c = document.createElement('canvas'); return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl'))); } catch (e) { return false; } };
const WHY = { failed: 'התצוגה התלת־ממדית לא נטענה במכשיר הזה. הרשימה מציגה את אותו מידע בדיוק.', lost: 'הכרטיס הגרפי הפסיק את התצוגה התלת־ממדית. שום דבר במשחק לא נפגע; הרשימה מציגה את אותו מידע.', none: 'במכשיר הזה אין תצוגה תלת־ממדית. הרשימה מציגה את אותו מידע בדיוק.' };
const STATUS_TEXT = { done: 'הושלם', missed: 'נסגר בלי שהושלם — החלון שלו נגמר', current: 'הפרק הנוכחי', locked: 'נעול — נבנה, ועוד לא נפתח', planned: 'בתכנון — עוד לא נבנה' };
const ICON = { business: '🏪', stake: '🤝', property: '🏢', fund: '📈' };
const monthText = (m) => `חודש ${(m % 12) + 1}, שנה ${Math.floor(m / 12) + 1}`;

function ensure3d(ctx) {
  if (G3.status !== 'idle') return;
  if (!canWebGL()) { G3.status = 'none'; return; }
  G3.status = 'loading';
  G3.host = h('div', { class: 'gl-host', id: 'glHost', tabindex: '0', role: 'application', 'aria-roledescription': 'גלובוס', 'aria-label': 'גלובוס. החיצים מסובבים, פלוס ומינוס מקרבים ומרחיקים, אנטר בוחר את המדינה שבמרכז. אותו מידע נמצא ברשימת המדינות.' });
  G3.host.addEventListener('keydown', (e) => {
    const g = G3.globe; if (!g || G3.status !== 'ready') return;
    const k = e.key, mv = { ArrowLeft: [-STEP, 0], ArrowRight: [STEP, 0], ArrowUp: [0, STEP], ArrowDown: [0, -STEP] }[k];
    if (mv) g.rotateBy(mv[0], mv[1]); else if (k === '+' || k === '=') g.zoomBy(1 / 1.2); else if (k === '-' || k === '_') g.zoomBy(1.2); else if (k === 'Home') g.focus('il');
    else if (k === 'Enter' || k === ' ') { const r = g.pickCentre(); G3.onPick(r.country, r.assets); } else return;
    e.preventDefault();
  });
  import('../../globe/globe3d.js').then((m) => {
    try {
      G3.globe = m.createGlobe(G3.host, { reducedMotion, onPick: (c, a) => G3.onPick(c, a), onState: (s) => { G3.status = s === 'lost' ? 'lost' : 'ready'; if (G3.redraw) G3.redraw(s === 'lost' ? 'glNotice' : null, s === 'lost' ? WHY.lost : 'התצוגה התלת־ממדית חזרה.'); } });
      G3.status = 'ready'; window.__lsGlobe = G3.globe;                          // the browser suite reads the picture back through this
    } catch (e) { G3.status = 'failed'; G3.error = String(e && e.message || e); }
    if (G3.redraw) G3.redraw();
  }).catch((e) => { G3.status = 'failed'; G3.error = String(e && e.message || e); if (G3.redraw) G3.redraw(); });
}

/* ------------------------------------------------------------ the cards (shared by both views) */
const f = (name, agorot, opt) => h('dd', { 'data-f': name, 'data-v': String(agorot) }, money(agorot, opt));
function goalsBlock(g) {
  const cur = g.completedMonth == null && g.missed == null;
  return h('div', { class: 'gl-goals', 'data-chapter': g.chapter },
    h('h4', null, `פרק ${g.chapter} — ${g.name}: `, h('span', { 'data-f': 'goals-done' }, num(g.done.length)), ' מתוך ', num(g.total), ' מתקיימים; צריך ', num(g.need), cur ? '' : g.missed != null ? ` · נסגר בלי שהושלם ב${monthText(g.missed)}` : ` · הושלם ב${monthText(g.completedMonth)}`),
    h('ul', { class: 'gl-goal-list' }, (g.capital ? g.rows.concat([g.capital]) : g.rows).map((r) => h('li', { class: r.done ? 'done' : '', 'data-goal': r.id, 'data-done': r.done ? '1' : '0' },
      h('p', { class: 'gl-goal-t' }, h('span', { 'aria-hidden': 'true' }, r.done ? '✔ ' : '○ '), h('span', { class: 'sr' }, r.done ? 'מתקיים: ' : 'חסר: '), rich(r.text), ' ', r.trackNames.map((t) => h('span', { class: 'b' }, t))),
      h('p', { class: 'gl-goal-p' }, rich(r.progress), r.lost != null ? h('b', { class: 'ls-warn' }, ` · הפסיק להיספר ב${monthText(r.lost)}`) : null),
      h('details', null, h('summary', null, 'מה בדיוק נספר'), h('p', null, rich(r.counts)))))),
    h('p', { class: 'note' }, rich(g.rule)));
}
function countryCard(ctx, c, { headId, selectedAsset }) {
  const ui = ctx.ui.globe, assetBtn = (a) => h('li', null, h('button', { class: 'gl-asset-btn', k: 'as-' + a.id, 'data-asset-btn': a.id, 'aria-expanded': String(selectedAsset === a.id), act: () => { ui.country = c.id; ui.asset = selectedAsset === a.id ? null : a.id; ctx.redraw(selectedAsset === a.id ? null : 'glAssetH'); } },
    h('span', { class: 'gl-asset-n' }, h('span', { 'aria-hidden': 'true' }, (ICON[a.kind] || '•') + ' '), a.name), h('span', { class: 'gl-asset-m' }, a.kindName, ' · ', rich(a.state))),
    selectedAsset === a.id ? assetCard(ctx, a, c) : null);
  if (!c.open) return h('section', { class: 'ls-panel gl-card locked', 'data-country': c.id, 'data-status': c.status, 'aria-labelledby': headId },
    h('h2', { id: headId, tabindex: '-1' }, c.name, ' ', h('span', { class: 'b' }, c.status === 'locked' ? 'נעולה' : 'בתכנון')),
    h('p', { 'data-f': 'status' }, rich(c.statusText), '.'), h('p', { class: 'note' }, 'מטבע: ', c.curName, '. אין כאן עדיין נכסים, יעדים או הזדמנויות.'));
  return h('section', { class: 'ls-panel gl-card', 'data-country': c.id, 'data-status': c.status, 'aria-labelledby': headId },
    h('h2', { id: headId, tabindex: '-1' }, c.name, c.home ? h('span', { class: 'b gold' }, 'הבית') : null),
    h('p', { class: 'gl-sub', 'data-f': 'chapters-here' }, 'מטבע: ', c.curName, c.chapters.length ? [' · פרקים שמתרחשים כאן: ', rich(c.chapters.join(', '))] : null, c.chaptersPlanned.length ? [' · מתוכננים לכאן, ועוד לא נבנו: ', rich(c.chaptersPlanned.join(', '))] : null, c.job ? [' · עבודה: ', c.job.name, ' (דרגה ', num(c.job.level), ')'] : null),
    h('dl', { class: 'gl-nums' },
      h('div', null, h('dt', null, 'נכסים ועסקים'), h('dd', { 'data-f': 'kinds' }, rich(c.kindsText))),
      h('div', null, h('dt', null, 'הכנסות בחודש האחרון'), f('income', c.income)),
      h('div', null, h('dt', null, 'הוצאות (כולל מס)'), f('expense', c.expense)),
      h('div', null, h('dt', null, 'תזרים החודש'), f('cashflow', c.cashflow, { sign: true })),
      h('div', null, h('dt', null, 'חובות'), f('debts', c.debts)),
      h('div', null, h('dt', null, 'שווי משוער, שמרני'), f('value', c.value))),
    h('p', { class: 'note' }, c.flowMonth >= 1 ? ['הכנסות והוצאות: ', rich(monthText(c.flowMonth)), ', לפי ספר החשבונות. '] : 'עוד לא עבר חודש. ', 'השווי השמרני הוא מה שמכירה היום הייתה משאירה, אחרי עלויות המכירה והמס ולפני החובות.'),
    h('h3', null, 'מה יש לך כאן'),
    c.assets.length ? h('ul', { class: 'gl-assets' }, c.assets.map(assetBtn)) : h('p', { class: 'note', 'data-f': 'no-assets' }, 'אין כאן נכסים או עסקים.'),
    c.sold.length ? h('details', { class: 'gl-sold', open: c.sold.some((a) => a.id === selectedAsset) ? true : null }, h('summary', null, 'מה שהיה ונמכר או נסגר (', num(c.sold.length), ')'), h('ul', { class: 'gl-assets' }, c.sold.map(assetBtn))) : null,
    c.goals.length ? [h('h3', null, 'יעדים והתקדמות'), c.goals.slice().reverse().map(goalsBlock)] : null,
    h('h3', null, 'הזדמנויות'),
    c.opportunities.length ? h('ul', { class: 'gl-opps' }, c.opportunities.map((o) => h('li', { 'data-opp': o.id }, h('b', null, rich(o.title)), lines(o.lines),
      o.actions.length ? h('div', { class: 'acts' }, o.actions.map((a, i) => h('button', { class: i === 0 && o.actions.length === 1 ? 'primary' : '', k: 'opp-' + o.id + '-' + a.kind + i, 'data-do': a.kind, act: () => ctx.propose(a.kind, a.args) }, a.label))) : null))) : h('p', { class: 'note' }, 'אין כרגע הזדמנויות פתוחות כאן.'),
    h('h3', null, 'ההיסטוריה שלך כאן'),
    h('ol', { class: 'gl-history' }, c.history.slice(-14).map((e) => h('li', null, h('span', { class: 'gl-when' }, rich(e.when)), ' — ', rich(e.text)))),
    c.history.length > 14 ? h('p', { class: 'note' }, 'מוצגים 14 האירועים האחרונים מתוך ', num(c.history.length), '.') : null);
}
function assetCard(ctx, a, c) {
  const row = (label, name, node) => h('div', null, h('dt', null, label), node);
  return h('div', { class: 'gl-asset', 'data-asset': a.id, role: 'group', 'aria-labelledby': 'glAssetH' },
    h('h4', { id: 'glAssetH', tabindex: '-1' }, a.name),
    h('dl', { class: 'gl-nums' },
      row('מתי', 'since', h('dd', { 'data-f': 'since' }, rich(a.sinceText))),
      row('איך מומן', 'financed', h('dd', { 'data-f': 'financed' }, rich(a.financed))),
      row('שותפים', 'partners', h('dd', { 'data-f': 'partners' }, rich(a.partners))),
      row('מצב', 'state', h('dd', { 'data-f': 'state' }, rich(a.state))),
      row('שווי משוער, שמרני', 'value', f('a-value', a.value)),
      row('בספרים (מה ששולם)', 'book', f('a-book', a.book)),
      row('חוב על הנכס', 'debt', f('a-debt', a.debt)),
      row('החודש האחרון', 'flow', h('dd', { 'data-f': 'a-flow', 'data-v': String(a.cashflow) }, 'נכנסו ', money(a.income), ', יצאו ', money(a.expense))),
      a.totals ? row('מאז הקנייה', 'totals', h('dd', { 'data-f': 'a-totals', 'data-v': String(a.totals.net) }, 'שכר דירה ', money(a.totals.rent), ' · הוצאות ', money(a.totals.costs), ' (מהן תיקונים ', money(a.totals.repairs), ') · מס ', money(a.totals.tax), ' · נשאר ', money(a.totals.net, { sign: true }), ' · ', num(a.totals.vacant), ' חודשים ריקים מתוך ', num(a.totals.months))) : null),
    h('h5', null, 'מה קרה בדרך'),
    a.events.length ? h('ol', { class: 'gl-history' }, a.events.map((e) => h('li', null, h('span', { class: 'gl-when' }, rich(e.when)), ' — ', rich(e.text)))) : h('p', { class: 'note' }, 'עוד לא קרה כאן דבר שנרשם.'),
    a.actions.length ? h('div', { class: 'acts' }, a.actions.map((x, i) => h('button', { k: 'ad-' + a.id + '-' + i, 'data-do': x.kind, act: () => ctx.propose(x.kind, x.args) }, x.label))) : null,
    h('p', { class: 'note' }, 'כל פעולה כאן נפתחת בחלון אישור שמראה מה היא עולה. נמצא ב', c.name, '.'));
}

/* ------------------------------------------------------------ the screen */
function chapterStrip(ctx, wv) {
  const cur = wv.chapters.find((c) => c.current), g = wv.goals, next = wv.chapters.find((c) => c.n === wv.chapter + 1);
  return h('section', { class: 'ls-panel gl-chapter', 'aria-labelledby': 'glChH' },
    h('p', { class: 'ls-kicker' }, 'פרק ', num(wv.chapter), ' מתוך ', num(wv.chapters.length)),
    h('h2', { id: 'glChH' }, cur.name),
    h('p', { id: 'glChProg' }, wv.atEnd ? ['יעדי הפרק הושלמו. ', next ? ['הפרק הבא (', num(next.n), ' — ', next.name, ') עוד לא נבנה, ולכן הוא נעול. מה שבנית נשאר שלך, והחיים ממשיכים.'] : null]
      : [num(g.done.length), ' מתוך ', num(g.total), ' יעדים מתקיימים; הפרק הבא נפתח ב־', num(g.need), '. הפירוט בכרטיס של ', wv.countries.find((c) => c.id === cur.country).name, '.']));
}
function worldPanel(ctx, wv) {
  const ui = ctx.ui.globe;
  return h('section', { class: 'ls-panel gl-world', 'aria-labelledby': 'glWorldH' },
    h('h2', { id: 'glWorldH' }, 'כל העולם שלך'),
    h('dl', { class: 'gl-nums gl-totals' },
      h('div', null, h('dt', null, 'בחשבון'), f('t-cash', wv.totals.cash)), h('div', null, h('dt', null, 'שווי נקי, שמרני'), f('t-nw', wv.totals.netWorth)),
      h('div', null, h('dt', null, 'כל החובות'), f('t-debts', wv.totals.debts)), h('div', null, h('dt', null, 'מדינות פתוחות'), h('dd', { 'data-f': 't-countries' }, num(wv.totals.countriesOpen))),
      wv.totals.countriesOpen > 1 ? h('div', null, h('dt', null, 'שער האירו היום'), h('dd', { 'data-f': 't-eur', 'data-v': String(wv.market.eurPpm) }, rich(wv.market.eurText), ' לאירו אחד')) : null),
    h('details', { id: 'glChapters', open: ui.chapters ? true : null }, h('summary', { k: 'ch-all', act: () => { ui.chapters = !ui.chapters; } }, 'כל הפרקים (', num(wv.chapters.length), ')'),
      h('ol', { class: 'gl-chlist' }, wv.chapters.map((c) => h('li', { class: 's-' + c.status, 'data-ch': c.n, 'data-status': c.status },
        h('b', null, c.name), ' · ', wv.countries.find((x) => x.id === c.country).name, ' · ', h('span', { class: 'gl-chs' }, STATUS_TEXT[c.status], c.status === 'done' ? ` (${monthText(c.completed)})` : c.status === 'missed' ? ` (${monthText(c.missed)})` : ''),
        h('br'), h('small', null, rich(c.adds.join(' '))))))));
}
export function renderGlobe(ctx) {
  const st = ctx.st, wv = L.game.worldView(st), ui = ctx.ui.globe;
  if (ui.mode == null) ui.mode = ctx.store.prefs().globe === 'list' ? 'list' : '3d';
  const want3d = ui.mode === '3d'; if (want3d) ensure3d(ctx);
  G3.redraw = (focus, say) => { if (say) ctx.announce(say); if (ctx.ui.tab === 'globe') ctx.redraw(focus || undefined); };
  G3.onPick = (country, assets) => { if (!country) { ctx.announce('אין כאן מדינה מהמשחק.'); return; } ui.country = country; ui.asset = assets && assets.length === 1 ? assets[0] : null; const c = wv.countries.find((x) => x.id === country); ctx.announce(c.name + ' — ' + c.statusText + '. ' + c.kindsText + '.'); ctx.redraw(ui.asset ? 'glAssetH' : 'glCardH'); };
  const show3d = want3d && (G3.status === 'ready' || G3.status === 'loading'), fallback = want3d && !show3d ? G3.status : null;
  const sel = wv.countries.find((c) => c.id === ui.country) || wv.countries[0], last = ctx.ui.last && ctx.ui.last.world ? ctx.ui.last : null;
  if (show3d && G3.globe) { G3.globe.setData({ countries: wv.countries.map((c) => ({ id: c.id, name: c.name, status: c.status, at: c.at })), markers: wv.markers, selected: sel.id }); if (G3.focused !== sel.id) { G3.globe.focus(sel.id); G3.focused = sel.id; } }
  const g = () => G3.globe, ctl = (k, label, icon, fn) => h('button', { class: 'gl-ctl', k: 'gl-' + k, 'data-ctl': k, 'aria-label': label, title: label, act: () => { if (g()) fn(g()); } }, h('span', { 'aria-hidden': 'true' }, icon));
  const pickBtn = (c) => h('li', null, h('button', { class: 'chip gl-chip', k: 'co-' + c.id, 'data-country-btn': c.id, 'aria-pressed': String(sel.id === c.id), act: () => { ui.country = c.id; ui.asset = null; ctx.redraw('glCardH'); } },
    c.name, c.assets.length ? h('small', null, ' ', num(c.assets.length)) : null, c.open ? null : h('span', { 'aria-hidden': 'true' }, ' 🔒'), c.open ? null : h('span', { class: 'sr' }, c.status === 'locked' ? ' (נעולה)' : ' (בתכנון)')));
  const open = wv.countries.filter((c) => c.open), closed = wv.countries.filter((c) => !c.open);
  return h('div', { class: 'ls-globe', id: 'lsGlobe', 'data-mode': show3d ? '3d' : 'list', 'data-g3': G3.status, 'data-chapter': wv.chapter },
    h('h1', { id: 'lsH', tabindex: '-1' }, 'גלובוס'),
    last ? h('section', { class: 'ls-panel ls-result', id: 'lsGlobeRes', 'aria-labelledby': 'lsGlobeResH' }, h('h2', { id: 'lsGlobeResH', tabindex: '-1' }, rich(last.title)), lines(last.lines)) : null,
    chapterStrip(ctx, wv),
    h('div', { class: 'gl-modes', role: 'group', 'aria-label': 'איך להציג את העולם' },
      h('button', { class: 'chip', k: 'mode-3d', id: 'glMode3d', 'aria-pressed': String(want3d), act: () => { ui.mode = '3d'; if (G3.status === 'failed' || G3.status === 'none') G3.status = 'idle'; ctx.store.setPrefs({ globe: '3d' }); ctx.redraw(); } }, '🌍 גלובוס'),
      h('button', { class: 'chip', k: 'mode-list', id: 'glModeList', 'aria-pressed': String(!want3d), act: () => { ui.mode = 'list'; ctx.store.setPrefs({ globe: 'list' }); ctx.redraw('glListH'); } }, '☰ רשימה')),
    fallback ? h('p', { class: 'ls-banner', id: 'glNotice', role: 'status', tabindex: '-1', 'data-why': fallback }, rich(WHY[fallback] || WHY.failed), fallback === 'lost' || fallback === 'failed' ? [' ', h('button', { class: 'ls-link', k: 'gl-retry', id: 'glRetry', act: () => { if (G3.globe) { G3.globe.dispose(); G3.globe = null; } G3.status = 'idle'; G3.focused = null; ctx.redraw(); } }, 'לנסות שוב את הגלובוס')] : null) : null,
    show3d ? h('div', { class: 'gl-cols' },
      h('section', { class: 'ls-panel gl-stage', 'aria-labelledby': 'glStageH' },
        h('h2', { id: 'glStageH', class: 'sr' }, 'הגלובוס'),
        h('div', { class: 'gl-frame', id: 'glFrame' }, G3.host, G3.status === 'loading' ? h('p', { class: 'gl-loading', role: 'status' }, 'טוען את הגלובוס…') : null),
        h('div', { class: 'gl-ctls', role: 'group', 'aria-label': 'שליטה בגלובוס' },
          ctl('left', 'לסובב שמאלה', '◀', (x) => x.rotateBy(-STEP, 0)), ctl('up', 'לסובב למעלה', '▲', (x) => x.rotateBy(0, STEP)), ctl('down', 'לסובב למטה', '▼', (x) => x.rotateBy(0, -STEP)), ctl('right', 'לסובב ימינה', '▶', (x) => x.rotateBy(STEP, 0)),
          ctl('in', 'לקרב', '+', (x) => x.zoomBy(1 / 1.25)), ctl('out', 'להרחיק', '−', (x) => x.zoomBy(1.25)), ctl('home', 'לחזור לישראל', '⌂', (x) => { ui.country = 'il'; ui.asset = null; x.focus('il'); G3.focused = 'il'; ctx.redraw(); })),
        h('p', { class: 'note' }, 'גוררים כדי לסובב, צובטים או מגלגלים כדי לקרב. נגיעה במדינה או בסמן פותחת את הכרטיס שלה. המפה מצוירת ביד, בפירוט נמוך — היא לא מפה מדויקת.'),
        h('nav', { 'aria-label': 'מדינות' }, h('ul', { class: 'gl-chips', id: 'glChips' }, open.map(pickBtn)),
          h('details', { class: 'gl-more', open: sel.open ? null : true }, h('summary', { k: 'co-more' }, 'מדינות שעוד לא נפתחו (', num(closed.length), ')'), h('ul', { class: 'gl-chips' }, closed.map(pickBtn))))),
      h('div', { class: 'gl-side' }, countryCard(ctx, sel, { headId: 'glCardH', selectedAsset: ui.asset })))
      : h('section', { class: 'gl-list', 'aria-labelledby': 'glListH' },
        h('h2', { id: 'glListH', tabindex: '-1' }, 'כל המדינות'),
        h('p', { class: 'note' }, 'זו אותה תמונה כמו בגלובוס: כל מדינה, מה שיש לך בה, היעדים, ההזדמנויות וההיסטוריה.'),
        open.map((c) => countryCard(ctx, c, { headId: 'glCard-' + c.id, selectedAsset: ui.country === c.id ? ui.asset : null })),
        h('h3', { id: 'glClosedH' }, 'מדינות שעוד לא נפתחו'),
        h('ul', { class: 'gl-closed', id: 'glClosed' }, closed.map((c) => h('li', { 'data-country': c.id, 'data-status': c.status }, h('b', null, c.name), ' — ', h('span', { 'data-f': 'status' }, rich(c.statusText)), ' · ', c.curName)))),
    worldPanel(ctx, wv));
}
