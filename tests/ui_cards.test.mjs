// A2 (audit 2026-11-28) — the in-game card helpers in js/ui.js, checked against the engine on generated games (node, no browser):
//   T12 reconcileLines: a number repeated on a deal card (what you pay, the monthly cash flow) is identical in the before/after
//       table, or a labelled line says why it differs;  T31 offerText: an offer is named by the price offered;
//   T30 declineOption: Escape picks the card's own "no", never a spending default;  T13: a borrowed down payment is not "הון עצמי".
// Node:  node tests/ui_cards.test.mjs [-v]
import { readFileSync } from 'node:fs';
import * as E from '../js/engine.js';
import { prng } from './lib/random-player.mjs';

const VERBOSE = process.argv.includes('-v');
let n = 0, fails = 0;
const ok = (c, msg, extra) => { n++; if (!c) { fails++; console.log('FAIL', msg, extra !== undefined ? JSON.stringify(extra).slice(0, 500) : ''); } else if (VERBOSE) console.log('ok  ', msg); };
const noop = () => {}; const el = () => ({ addEventListener: noop, setAttribute: noop, classList: { add: noop, remove: noop, toggle: noop, contains: () => false }, style: {} });
Object.assign(globalThis, { window: globalThis, addEventListener: noop, innerWidth: 1280, innerHeight: 800, matchMedia: () => ({ matches: false, addEventListener: noop }) });
globalThis.document = { addEventListener: noop, querySelector: () => null, querySelectorAll: () => [], getElementById: () => null, createElement: el, documentElement: el(), body: el() };
if (!globalThis.localStorage) globalThis.localStorage = { getItem: () => null, setItem: noop, removeItem: noop };
const ui = await import('../js/ui.js');

let deals = 0, cashLines = 0, cfLines = 0, offers = 0, loans = 0, priced = 0;
for (const wid of ['w1', 'w2', 'w3', 'w4']) {
  for (const seed of [11, 12, 13, 14, 15, 16]) {
    const st = E.createGame({ worldId: wid, seed, mode: 'free' }); const r = prng(seed * 7 + 1);
    for (let k = 0; k < 140 && !st.over; k++) {
      if (st.phase === 'roll') E.rollDice(st);
      let ev = E.landing(st) || E.currentEvent(st); let g = 0;
      while (ev && !st.over && g++ < 30) {
        if (ev.type === 'deal') {
          deals++;
          for (const o of ev.options.filter((x) => x.enabled && x.kind === 'buy')) {
            const I = E.impactFor(st, o.id); if (!I) continue;
            const L = ui.reconcileLines(I, ev, o); const d = ev.data;
            const paid = Math.max(0, d.down - (+o.loanAmount || 0)); const spent = (I.cashBefore - I.cashAfter) + ((I.fundBefore || 0) - (I.fundAfter || 0));
            const cashL = L.find((x) => x.key === 'cash');
            if (Math.round(spent) !== Math.round(paid)) { cashLines++; ok(!!cashL && cashL.text.includes(E.fmtM(Math.round(spent))) && cashL.text.includes(E.fmtM(paid)), `${wid}/${seed} ${d.name}: cash differs → a labelled line with both numbers`, { spent, paid, L }); }
            else ok(!cashL, `${wid}/${seed} ${d.name}: cash agrees → no extra line`, L);
            const claimed = Math.round((o.id === 'buyVar' && d.cfVar != null ? d.cfVar : o.id === 'buyFix' && d.cfFix != null ? d.cfFix : d.cf) - (+o.loanMonthly || 0));
            const delta = Math.round(I.cfAfter - I.cfBefore); const cfL = L.find((x) => x.key === 'cf');
            if (claimed !== delta) { cfLines++; ok(!!cfL && cfL.text.includes(E.sgn(delta)) && cfL.text.includes(E.fmtM(Math.abs(claimed - delta))), `${wid}/${seed} ${d.name}: cash flow differs → a labelled line (${claimed} vs ${delta})`, L); }
            else ok(!cfL, `${wid}/${seed} ${d.name}: cash flow agrees → no extra line`, L);
            ok(L.every((x) => x.text && !/NaN|undefined/.test(x.text)), 'reconcile lines are clean text');
            if (o.loanAmount > 0) loans++;
          }
          for (const o of ev.options.filter((x) => /^offer:/.test(x.id))) {
            offers++; const t = ui.offerText(o, ev); const pct = +o.id.split(':')[1];
            // the label's price is the price the engine accepts: run the offer on a copy with the seller saying yes
            const sh = structuredClone(st); sh.pending.negR = -1; if (sh.pending.rv) sh.pending.rv.close = 0;
            let accepted = null; try { const x = E.choose(sh, null, o.id, {}); const ne = (x && x.event) || E.currentEvent(sh); accepted = ne && ne.type === 'deal' ? ne.data.cost : null; } catch (e) { accepted = null; }
            if (accepted != null) { priced++; ok(ui.offerPrice(o, ev) === accepted, `offer ${pct}%: label price ${ui.offerPrice(o, ev)} = the engine's accepted price ${accepted}`); ok(t.startsWith(`להציע ${E.fmtM(accepted)}`) && t.includes(`${E.fmtM(d0(ev) - accepted)} פחות`), `offer label: "${t}"`); }
            ok(t.includes(`${pct}%`) && (o.chance == null || t.includes(`סיכוי ${Math.round(o.chance * 100)}%`)), `offer label names the discount and the chance: "${t}"`);
            ok(!/פחות \(₪[\d,]+\) ·/.test(t), 'no bare "(₪X)" after "פחות"');
          }
          ok(ui.declineOption(ev) && ui.declineOption(ev).id === 'pass', `${wid}/${seed}: Escape on a deal = "${(ev.options.find((o) => o.id === 'pass') || {}).label}"`);
        }
        if (ev.type === 'payday' || ev.type === 'doodad') { const dx = ui.declineOption(ev); ok(!dx || ['pass', 'decline', 'skip', 'walk'].includes(dx.id), `${ev.type}: Escape never picks a spending option (${dx && dx.id})`); }
        const os = ev.options.filter((o) => o.enabled !== false); const buy = os.find((o) => o.kind === 'buy');
        const o = buy && r() < 0.5 ? buy : os[Math.floor(r() * os.length)]; if (!o) break;
        let x = null; try { x = E.choose(st, ev, o.id, { qty: 1 }); } catch (e) { break; }
        ev = (x && x.event) || E.currentEvent(st);
      }
    }
  }
}
function d0(ev) { return ev.data.cost; }
ok(deals > 40 && offers > 40 && priced > 40, `deal cards checked: ${deals} (${offers} offers, ${priced} priced against the engine, ${loans} buy options with a loan)`);
// T37: HUD units — rounding happens before the unit is chosen
const HP = (n) => { const x = ui.hudMoneyParts(n); return `${x.sign}${x.num} ${x.unit}`; };
for (const [n, want] of [[100000, '100 א׳'], [999499, '999 א׳'], [999500, '1 מ׳'], [1000000, '1 מ׳'], [2770000, '2.77 מ׳'], [-384000, '−384 א׳'], [999500000, '1 מיליארד'], [12345, '12.3 א׳']]) ok(HP(n) === want, `hudMoneyParts(${n}) = "${want}" (got "${HP(n)}")`);
if (VERBOSE) console.log({ deals, cashLines, cfLines, offers, loans });
// T13: the grid's equity label is only used when no part of the down payment is borrowed (source contract)
const src = readFileSync(new URL('../js/ui.js', import.meta.url), 'utf8');
const i = src.indexOf("rows.push(`<div class=\"row\"><span>הון עצמי (משלמים עכשיו)</span>");
ok(i > 0 && /if \(d\.loanNeeded > 0\) \{[\s\S]{0,700}\} else $/.test(src.slice(Math.max(0, i - 760), i)), 'T13: "הון עצמי" only on the no-loan branch; a loan splits ממזומן שלך / הלוואה לתשלום הראשון');
ok(src.includes('הלוואה לתשלום הראשון') && src.includes('ממזומן שלך'), 'T13: the split rows exist');
// T37: the HUD money never uses a Latin K / M
ok(!/'K'\)|\+ 'K'|'M'\)|\+ 'M'/.test(src.slice(src.indexOf('const money = '), src.indexOf('const moneyS = '))), 'T37: HUD money has no Latin K / M');
// T36: the scripted rivals are labelled as computer players everywhere the in-game UI names them
ok(!/יריבים/.test(src) && (src.match(/🤖 שחקני מחשב/g) || []).length >= 3, 'T36: "🤖 שחקני מחשב", never "יריבים", in ui.js');
console.log(`ui_cards: ${n - fails}/${n} passed${fails ? `, ${fails} FAILED` : ''}`);
process.exit(fails ? 1 : 0);
