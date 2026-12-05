// מסלול חיים — text-mode driver: the whole loop of brief v2 in a terminal, on the real engine, with no UI and no 3D.
//   node tools/lifesim-play.mjs [--seed=7] [--bg=rich|middle|poor] [--style=careful|naive|haggler] [--capital=0] [--turns=12] [--save=<file>]
//   node tools/lifesim-play.mjs -i [--seed=7] [--bg=…] [--save=<file>]      interactive: you choose every action by number
// Automatic mode plays: opening → the monthly plan → board turns until the street of the shop → the scene (questions,
// inspections, the advisor, bargaining, the decision) → SAVE to a file in the middle and at the end → LOAD from the file →
// resume → more board turns → a summary with the health check. Everything printed comes from boardView() / sceneView() and
// the results of dispatch() — the same data a screen would get.
// --capital=<₪> adds test capital through the ledger (so a purchase can be watched); without it the life is the seed's own.
import * as L from '../js/lifesim/index.js';
import { makePilot, capital, steadyPlan } from './lifesim-pilot.mjs';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createInterface } from 'node:readline/promises';

const { game: G, storage: ST, money: M, clock: C } = L;
const arg = (k, d) => { const a = process.argv.find((x) => x.startsWith('--' + k + '=')); return a ? a.split('=').slice(1).join('=') : d; };
const seed = Number(arg('seed', 7)), bg = arg('bg', 'middle'), style = arg('style', 'careful'), cap = Number(arg('capital', 0)), moreTurns = Number(arg('turns', 12));
const file = arg('save', join(tmpdir(), `lifesim-play-${seed}-${bg}.json`)), interactive = process.argv.includes('-i');
/** localStorage on a file. */
const disk = (() => { const read = () => (existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : {}); return { getItem: (k) => { const o = read(); return k in o ? o[k] : null; }, setItem: (k, v) => { const o = read(); o[k] = String(v); writeFileSync(file, JSON.stringify(o)); } }; })();
const say = (s = '') => console.log(s), line = () => say('—'.repeat(64));
const costText = (c) => [c.money ? M.fmt(c.money) : null, c.days === 1 ? 'יום אחד' : c.days ? c.days + ' ימים' : null].filter(Boolean).join(', ');
const BG = { rich: 'בית מבוסס', middle: 'בית ממעמד הביניים', poor: 'בית שמתקשה כלכלית' };
const STATE = { 'board-ready': 'הלוח מוכן', rolling: 'זריקת קוביות', moving: 'תנועה', landing: 'נחיתה', 'scene-loading': 'טעינת סצנה', 'scene-active': 'סצנה פעילה', dialogue: 'שיחה', confirm: 'אישור החלטה', applying: 'יישום', returning: 'חזרה ללוח' };

function header(st) {
  const b = G.boardView(st);
  say(`📅 ${b.dateText} · גיל ${b.age} · בחשבון ${M.fmt(b.cash)} · שווי נקי ${M.fmt(b.netWorth)} · ${b.job ? 'עובד/ת (' + L.jobById(b.job).name + ')' : 'בלי עבודה'} · משבצת ${b.pos} · תור ${b.turn}`);
  if (b.nextCycle) say(`   הבא בלוח השנה: ${b.nextCycle.kind === 'payday' ? 'יום משכורת' : 'יום חיובים'} בעוד ${b.nextCycle.inDays} ימים · תור בלוח לוקח ${b.turnDays} ימים`);
  if (b.openScene) say(`   הצעה פתוחה: ${b.openScene.title} ב־${M.fmt(b.openScene.price)} — עוד ${b.openScene.daysLeft} ימים (חזרה אליה: ${b.openScene.visitDays} יום)`);
  if (b.business) say(`   החנות שלך: ${b.business.name}` + (b.business.last ? ` · חודש ${b.business.months}: ${b.business.last.net >= 0 ? 'רווח' : 'הפסד'} ${M.fmt(Math.abs(b.business.last.net))}` : ' · עוד אין תוצאות'));
}
function showScene(st) {
  const v = G.sceneView(st); if (!v) return;
  say(`🏪 ${v.title} — ${v.cast[0].role} (${v.cast[0].name}, ${v.cast[0].mood})` + (v.lite ? ' · תצוגה קלה' : ''));
  for (const c of v.changes) say('   ⟳ ' + c);
  for (const f of v.facts) say(`   ${f.source === 'checked' ? '✔' : f.source === 'seen' ? '👁' : '🗣'} ${f.label}: ${f.value}`);
  if (v.missing.length) say('   לא נבדק: ' + v.missing.map((m) => m.label).join(', '));
}
function report(r, a) {
  if (!r.ok) { say(`   ✖ ${a.type}: ${r.reason}${r.text ? ' — ' + r.text : ''}`); return; }
  if (a.type === 'roll') say(`🎲 ${r.turn.dice.join(' + ')} = ${r.turn.steps} → משבצת ${r.turn.to}: ${r.turn.name}`);
  if (r.time && r.time.lines.length > 1) for (const l of r.time.lines) say('   ⏱ ' + l);
  if (a.type === 'land' && r.landed) say('   ' + r.landed.text);
  if (a.type === 'land' && r.scene) say(`   → כניסה לסצנה (${r.scene.created ? 'הצעה חדשה' : 'אותה הצעה'})`);
  if (a.type === 'ask' && r.line) say(`   ❓ ${r.line.q}\n   💬 ${r.line.who}: ${r.line.text}`);
  if (a.type === 'propose' && r.proposal) { say(`   ▸ ${r.proposal.label}` + (costText(r.proposal.cost) ? ` [${costText(r.proposal.cost)}]` : '')); for (const l of r.proposal.lines) say('      · ' + l); }
  if (a.type === 'apply') { if (!r.applied) say(`   ✖ לא בוצע: ${r.text}`); else for (const l of (r.result.lines || [])) say('   ✓ ' + l); if (r.applied && r.result.time) for (const l of r.result.time.lines) say('   ⏱ ' + l); }
}
const save = (st, why) => { const r = ST.save(disk, 'play', st); say(`💾 נשמר (${why}): ${r.ok ? r.bytes + ' בתים → ' + file : 'נכשל: ' + r.reason}`); return r.ok; };
function load() { const r = ST.load(disk, 'play'); if (!r.ok) { say('✖ טעינה נכשלה: ' + r.reason); process.exit(1); } const res = G.resume(r.state); say(`📂 נטען (${r.source}) · מצב ${STATE[res.from]} → ${STATE[res.state]}${res.steps.length ? ' (' + res.steps.join(', ') + ')' : ''}`); return r.state; }

function opening() {
  const st = L.generateOpening(seed, { bg }); if (cap > 0) capital(st, M.S(cap));
  const p = st.person, h = st.household;
  line(); say(`מסלול חיים · seed ${seed} · ${BG[p.bg]} (תבנית ${p.tpl})`);
  say(`גיל 18. בחשבון ${M.fmt(h.cash)}${cap > 0 ? ` (כולל הון בדיקה ${M.fmt(M.S(cap))})` : ''} · מגורים: ${h.housing.kind === 'family' ? 'אצל המשפחה' : 'שכירות'} ${M.fmt(h.housing.cost)} לחודש · חלום: ${(L.openings.DREAMS.find((d) => d.id === p.dream) || {}).name || p.dream}`);
  if (h.support) say(`תמיכה מהמשפחה: ${M.fmt(h.support.amount)} לחודש`); if (h.obligation) say(`התחייבות: ${h.obligation.label} ${M.fmt(h.obligation.amount)} לחודש`);
  if (st.loans.length) say(`חוב פתיחה: ${M.fmt(st.loans[0].balance)}`);
  line(); return st;
}

async function auto() {
  let st = opening(), savedMid = false, sceneSeen = false;
  const pilot = makePilot(style, { turns: 400, stopAfterScene: true, policy: steadyPlan });
  header(st);
  for (let n = 0; n < 5000; n++) {
    const a = pilot(st); if (!a) break;
    const before = st.flow.state, r = G.dispatch(st, a); report(r, a);
    if (!r.ok) process.exit(1);
    if (r.state === 'scene-active' && before === 'scene-loading') { line(); showScene(st); sceneSeen = true; }
    if (sceneSeen && !savedMid && r.state === 'confirm') {        // save and load in the middle of the scene, on the confirmation sheet
      line(); save(st, 'באמצע הסצנה, מול חלון האישור'); st = load(); showScene(st); savedMid = true; line();
    }
    if (a.type === 'returned') { header(st); }
  }
  const inst = st.scenes.list['shop-1'];
  line(); say(inst ? `סוף הסצנה: ${{ bought: 'החנות נקנתה', declined: 'ויתור על העסקה', expired: 'ההצעה פגה', open: 'ההצעה עדיין פתוחה' }[inst.status]}` : 'לא הגענו לרחוב המסחר');
  save(st, 'אחרי ההחלטה'); st = load();
  say(`ממשיכים ${moreTurns} תורות אחרי הטעינה:`); line();
  const go = makePilot('decliner', { turns: st.board.turn + moreTurns, policy: steadyPlan });
  for (let n = 0; n < 2000; n++) { const a = go(st); if (!a) break; const r = G.dispatch(st, a); if (['roll', 'land'].includes(a.type)) report(r, a); if (!r.ok) process.exit(1); }
  line(); header(st);
  say(`אותות לסיפור: ${st.signals.map((s) => s.type + '@' + s.day).join(', ') || '—'}`);
  say(`בתור של השעון: ${st.clock.items.map((i) => (i.data && i.data.label || i.kind) + ' (' + C.dateText(i.due) + ')').join(' · ') || '—'}`);
  const p = L.problems(st); say(`בדיקת תקינות: ${p.length ? '✖ ' + p.join('; ') : '✔ המצב תקין, הספרים מאוזנים (' + st.ledger.seq + ' פעולות בספר)'}`);
  save(st, 'סוף'); process.exit(p.length ? 1 : 0);
}

async function manual() {
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  let st = ST.load(disk, 'play').ok && (await rl.question(`נמצאה שמירה ב־${file}. להמשיך ממנה? (y/n) `)).trim() === 'y' ? load() : opening();
  for (;;) {
    line(); header(st); say(`מצב: ${STATE[st.flow.state]}`);
    const s = st.flow.state, opts = [];
    if (s === 'scene-active' || s === 'dialogue' || s === 'confirm') showScene(st);
    if (s === 'board-ready') { opts.push(['לזרוק קוביות', { type: 'roll' }]); if (st.scenes.open) opts.push(['לחזור להצעה הפתוחה', { type: 'revisit' }]); if (!st.job) opts.push(['להגיש מועמדות לעבודה (שירות)', { type: 'plan', choice: { apply: 'service' } }]); const b = L.business.activeBusiness(st); if (b) { opts.push(['להקדיש בלוק זמן בחודש לחנות', { type: 'plan', choice: { plan: { extra: 0, study: 0, side: 1, people: 1 } } }]); opts.push(['לסגור את החנות', { type: 'propose', kind: 'close-business', args: { id: b.id } }]); } }
    else if (s === 'scene-active') { const v = G.sceneView(st); for (const a of v.actions) opts.push([a.label + (a.state === 'blocked' ? ` ✖ ${a.reason}` : a.state === 'done' ? ' ✓' : '') + (a.odds ? ` · סיכוי ${a.odds}` : '') + (costText(a.cost) ? ` [${costText(a.cost)}]` : ''), a.type === 'talk' ? { type: 'talk' } : a.type === 'leave' ? { type: 'leave' } : { type: 'propose', kind: a.type, args: a.args }]); }
    else if (s === 'dialogue') { const v = G.sceneView(st); for (const o of v.dialogue.options) opts.push([o.label + (o.state === 'done' ? ' ✓' : ''), { type: 'ask', q: o.id }]); opts.push(['לסיים את השיחה', { type: 'closeDialogue' }]); }
    else if (s === 'confirm') { const p = st.flow.cur.pending; say(`▸ ${p.label}`); for (const l of p.lines) say('   · ' + l); opts.push(['לאשר', { type: 'confirm', id: p.id }], ['לבטל', { type: 'cancel' }]); }
    else if (s === 'scene-loading') opts.push(['הסצנה נטענה', { type: 'sceneReady' }], ['תצוגה קלה (בלי תלת־ממד)', { type: 'useLite' }], ['לצאת', { type: 'leave' }]);
    else opts.push(['להמשיך', { type: { rolling: 'rollDone', moving: 'moveDone', landing: 'land', applying: 'apply', returning: 'returned' }[s] }]);
    opts.forEach(([label], i) => say(` ${i + 1}. ${label}`)); say(' s. לשמור · q. לשמור ולצאת');
    const ans = (await rl.question('> ')).trim();
    if (ans === 'q') { save(st, 'יציאה'); rl.close(); return; }
    if (ans === 's') { save(st, 'ידני'); continue; }
    const pick = opts[Number(ans) - 1] || (opts.length === 1 && ans === '' ? opts[0] : null); if (!pick) continue;
    report(G.dispatch(st, pick[1]), pick[1]);
  }
}
(interactive ? manual() : auto()).catch((e) => { console.error(e); process.exit(1); });
