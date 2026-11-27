// w21 בית ההשקעות הפרטי / w22 העיר החדשה / w23 בית המסחר העולמי / w24 אוצר המדינה / w25 מגדל העולם (draft) — the in-game HTML of the
// five worlds (the tile cards, the market-news blocks, the panels' bodies, the HUD chip, the sheet box, the words of a two-tap action).
// PURE: strings only, no DOM, no engine import, no arithmetic beyond formatting the engine's own numbers (ev.data, worldIndicators.lbo /
// capture / carry / public / apex, panel.gauges / rows / actions). ui.js passes its formatters in H = { esc, escI, num, mS, mSg, pctI, row,
// grid, cls, iso, sgn, tiny }.
//
// w21 — the auction card (tile W: sector, EBITDA, the rival funds, the public band on the uplift that the 100-day plan narrows IN PLACE, the
//   market's buy multiple, each bid's price and the equity it takes FROM THE FUND, the debt per deal) and the fund panel "הקרן" (DPI = cash
//   returned ÷ paid-in, your net worth, the months left; an accessible table of the companies; per company sell / IPO / secondary / half /
//   dividend recap (all two taps: they cannot be undone) and the covenant cure; the leverage for the next deals, the extension).
// w22 — the city-offer card (tile W: a PPP partner's amenity, its cost, the share of the zone's tax for 10 years, its price effect on the zone
//   and the next ones / an employer's campus plot at 60–80 %) and the city panel "העיר" (net worth, residents, the debt cover, satisfaction;
//   an accessible table of the five zones; per zone its amenities to build (two taps: a build cannot be stopped) and its plots to sell (two
//   taps); bonds, repay, refinance, the developer bundle (two taps)).
// w23 — the port card (tile W: an offtake — the buyer, its public rating, the cargos, the months, the premium, the letter of credit — or a
//   storage tender) and the trading-house panel "בית המסחר" (net worth, paydays without a forced close, the line used, the cash cushion; an
//   accessible table of the four curves; a carry group per commodity (3 / 6 / 12 months, the net carry a month in words); a row per open
//   position (early close: two taps); the dollar hedge, tanks, the line).
// w24 — the state-offer card (tile W: a port concession — the payment now and the yearly fee lost — or an investor's factory — the growth and
//   the yearly tax break) and the treasury panel "האוצר" (GDP per resident, debt ÷ GDP, the rating, satisfaction; three levers with BOTH of
//   their costs on every button; the programmes (two taps); the fiscal rule (two taps), the state companies (two taps), the sovereign fund,
//   the global fund's programme (two taps)). NEUTRAL: a fictional island; no real country, institution, party or ideology; every lever shows
//   what it gives and what it costs; nothing says which policy is right — the guide's 💡 is the goal's arithmetic only ("לפי היעד").
// w25 — the acquisition card (tile W: EBITDA, the price and its multiple, HQ cash vs new shares and your control after) and the tower panel
//   "המגדל" (your stake net of the pledge, control, the pledge's LTV, HQ's liquidity; a table of the seven divisions; capex / guarantee /
//   sell per division (a sale: two taps); bonds, rights issues, a placement, the pledge (two taps each where they dilute or add risk)).
import { SECT_HE, SECT_EMOJI, AMEN_HE, AMEN_EMOJI, AMEN_IDS, ZONE_HE, COM_HE, COM_EMOJI, CURVE_HE, DIV25_EMOJI } from './vocab2125.js';

const pct = (x) => `${Math.round((+x || 0) * 100)}%`;
const pct1 = (x) => `${Math.round((+x || 0) * 1000) / 10}%`;
const x2 = (v) => (Math.round((+v || 0) * 100) / 100).toFixed(2);
const x1 = (v) => (Math.round((+v || 0) * 10) / 10).toString();
const nf = (n) => Math.round(+n || 0).toLocaleString('en-US');
/** a signed number inside a Hebrew line: an explicit LTR isolate (LRI … PDI), so "−1" never reads "1−" */
const ltr = (t) => `⁦${t}⁩`;
const sg = (x, f = pct1) => ltr(`${Math.abs(+x || 0) < 1e-9 ? '' : +x > 0 ? '+' : '−'}${f(Math.abs(+x || 0))}`);
const sgN = (n) => ltr(`${+n > 0 ? '+' : +n < 0 ? '−' : ''}${Math.abs(Math.round(+n || 0))}`);
const mo = (n) => (Math.round(+n || 0) === 1 ? 'חודש אחד' : `${nf(n)} חודשים`);
const rangeBar = (lo, hi, cls = '') => `<span class="rbar ${cls}" aria-hidden="true"><i style="inset-inline-start:${Math.round(Math.max(0, Math.min(1, lo)) * 100)}%;width:${Math.max(2, Math.round((Math.min(1, hi) - Math.max(0, lo)) * 100))}%"></i></span>`;
const gauge = (H, id, label, valHtml, frac, ref, small, low = false) => `<div class="wp-g${low ? ' low' : ''}" data-g="${H.esc(id)}"><div class="wp-gl"><span>${H.esc(label)}</span><b>${valHtml}</b></div><div class="wp-gbar" aria-hidden="true"><i style="width:${Math.round(Math.max(0, Math.min(1, frac)) * 100)}%"></i>${ref != null ? `<s style="inset-inline-start:${Math.round(Math.max(0, Math.min(1, ref)) * 100)}%"></s>` : ''}</div>${small ? `<small>${small}</small>` : ''}</div>`;
const sec = (title, body, note = '') => `<section class="wp-sec"><h3>${title}</h3>${body}${note ? `<p class="note">${note}</p>` : ''}</section>`;
const grp = (H, label, items, btn) => (items.length ? `<div class="wp-seg" role="group" aria-label="${H.esc(label)}"><span class="wp-segl">${H.esc(label.split(':').pop().trim())}</span>${items.map(([a, i, l, s]) => (a.cur ? `<span class="chip wp-cur" aria-current="true">✓ ${H.esc(l)}${s ? ` <small>${H.esc(s)}</small>` : ''}</span>` : btn(a, i, l, s))).join('')}</div>` : '');
const acts = (items, btn) => (items.length ? `<div class="wp-acts pr-acts">${items.map(([a, i, l, s]) => btn(a, i, l, s)).join('')}</div>` : '');
const idx = (P) => (P.actions || []).map((a, i) => [a, i]);
/** a build's months, from the engine's own label "… (₪X, N חודשים)" */
const buildM = (a) => +((/(\d+) חודשים\)\s*$/.exec((a && a.label) || '') || [])[1] || 0);
const paren = (l) => (/\(([^()]*)\)\s*$/.exec(l || '') || [])[1] || '';
const head = (H, chips) => `<div class="div-h">${chips.filter(Boolean).map(([t, c]) => `<span class="b${c ? ' ' + c : ''}">${H.esc(t)}</span>`).join('')}</div>`;
const RATINGS = ['B', 'BB', 'BBB', 'A', 'AA', 'AAA'];
/** The engine's own numbers that these words repeat (a render module may not import the engine): every entry is pinned against its engine
 *  module — the exported constant, or the literal in the module's source where it is not exported — by tests/board_ux.test.mjs ("NUM2125 =
 *  the engine"), so a retune fails the suite instead of leaving stale words. Amounts the engine hands over (a.cost, a.label, d.*) are read there. */
export const NUM2125 = Object.freeze({
  lbo: Object.freeze({ bids: Object.freeze({ low: 0.85, mid: 1, high: 1.15 }), fixM: 18, carry: 0.2, forced: 0.7, sec: 0.85, ipoUp: 0.5, ipoFee: 0.05, recap: 5, cov: 5.5, rate: 0.07,
    levPrem: 0.02, freezeCap: 2, ext: 12, extFee: 0.5, extWindow: 6, strategic: 1.5, outbid: 0.1, covUp: 1, band: Object.freeze([-0.8, 1.4]) }),
  capture: Object.freeze({ bundle: 0.8, leave: 0.03 }),
  carry: Object.freeze({ hair: 0.2, cpFire: 0.9, unwind: 0.99, fxh: 0.0008, paydown: 100000000, lot: 4, cut: 0.6 }),
  public: Object.freeze({ infl: 0.02, ruleLim: 0.03, escape: 0.045, ruleUp: 5, ruleBreak: 25, ruleOff: 15, gfCap: 0.015, gfM: 24, gfSat: 8, gfCred: 10, disaster: 0.02,
    tourism: 0.01, tantrum: 0.015, portYears: 20 }),
  apex: Object.freeze({ q: Object.freeze([0.7, 1.3]), capex: 300000000, capLag: 6, bondUnit: 500000000, place: 0.95, placePct: 0.05, rights: 0.85, rightsPct: 0.1,
    pledgeUnit: 200000000, pledgeLtv: 0.4, pledgeRate: 0.1, pledgeCall: 0.5, pfMax: 0.5, buyUnit: 200000000, dividend: 0.2, storm: 0.1, control: 0.501 }),
});
const N1 = NUM2125.lbo, N2 = NUM2125.capture, N3 = NUM2125.carry, N4 = NUM2125.public, N5 = NUM2125.apex;
const off = (k) => pct(1 - k);   // a discount in words: 0.85 → 15%

/** which of the five worlds this worldIndicators block belongs to */
export const worldKey = (wi) => (!wi || !wi.panel ? null : wi.lbo ? 'lbo' : wi.capture ? 'capture' : wi.carry ? 'carry' : wi.public ? 'public' : wi.apex ? 'apex' : null);

/* ============================================================ the cards */
/** which of the five cards an event is (null = not one of them) */
export function cardKind(ev) {
  const d = (ev && ev.type === 'mech' && ev.data) || {};
  if (d.kind === 'auction' && d.bids && d.band && d.rivals != null) return 'lbo';                                      // w21 W
  if ((d.kind === 'ppp' && d.amenity && d.zoneName) || (d.kind === 'campus' && d.zoneName && d.demand != null)) return 'capture';   // w22 W
  if ((d.kind === 'offtake' && d.buyer && d.rating) || (d.kind === 'tender' && d.tanks != null && d.low != null)) return 'carry';   // w23 W
  if ((d.kind === 'port' && d.now != null && d.lost != null) || (d.kind === 'investor' && d.cut != null && d.years != null)) return 'public';   // w24 W
  if (d.cost != null && d.newShares != null && d.controlAfter != null) return 'apex';                                 // w25 W
  return null;
}
/** an option's / action's risk in words (never colour alone): the engine's key, or its own Hebrew words */
export const RISK_W = Object.freeze({ 'sealed:auction': 'במכרז זוכה מי שמציע הכי הרבה — ולרוב גם מי שהעריך הכי ביוקר (קללת המנצח)' });
/** the per-card words of each option: where its money comes from, its months, its risk — the engine's preview first */
function optWords(H, ev, o) {
  const k = cardKind(ev); const d = ev.data || {}; const P = o.preview || {}; const R = P.risk ? RISK_W[P.risk] || (/[֐-׿]/.test(P.risk) ? P.risk : '') : '';
  if (o.id === 'pass') return { sub: 'בלי לשלם כלום', risk: '' };
  if (k === 'lbo') {
    if (o.id === 'dd') return { sub: `${H.mS(d.ddFee)} מהקרן של המשקיעים · הכרטיס נשאר פתוח`, risk: '' };
    const b = d.bids && d.bids[o.id.slice(3)];
    return { sub: b ? `הון ${H.mS(b.equity)} מהקרן, לא מהמזומן שלך · חוב ${H.mS(b.price - b.equity)} על החברה · תיקון של ${N1.fixM} חודשים` : '', risk: R };
  }
  if (k === 'capture') {
    if (d.kind === 'ppp') return { sub: `בלי לשלם עכשיו · ${pct(d.share)} מהארנונה של ${d.zoneName} ל־${Math.round((d.months || 0) / 12)} שנים`, risk: 'השותף בונה ומממן — אבל חלק מהארנונה של האזור הולך אליו שנים' };
    return { sub: `${H.sgn(P.cash || d.price)} עכשיו · מגרש ב${d.zoneName}`, risk: `מכירה ב־${pct(d.disc)} מהמחיר — והמחיר הזה נרשם כמחיר המכירה האחרון באזור` };
  }
  if (k === 'carry') {
    if (d.kind === 'offtake') return { sub: `${H.sgn(P.cash)} עכשיו (${pct(N3.hair)} מהמטענים${o.id === 'lc' ? ' ומכתב האשראי' : ''}; השאר בקו האשראי) · ${mo(P.months || d.months)}${o.id === 'lc' ? ' · הבנק מבטיח את התשלום' : ''}`, risk: o.id === 'lc' ? '' : R || 'הקונה עלול לא לשלם — אז המטען נמכר בשוק בהנחה' };
    return { sub: `${H.sgn(P.cash)} עכשיו · ${d.tanks} מחסנים משלך`, risk: R || (o.id === 'high' ? 'זוכה כמעט תמיד, ומשלם יותר' : '') };
  }
  if (k === 'public') {
    if (d.kind === 'port') return { sub: `לתקציב המדינה, לא אליך: החוב יורד ב־${H.mS(d.now)} עכשיו`, risk: `דמי הנמל (${H.mS(d.lost)} בשנה) לא ייכנסו יותר לתקציב — ${N4.portYears} שנה` };
    return { sub: `צמיחה ${sg(d.growth)} בשנה, לתמיד · ${d.years} שנים של הנחה במס`, risk: `ההנחה עולה לתקציב ${H.mS(d.cut)} בשנה, ${d.years} שנים` };
  }
  if (k === 'apex') {
    if (o.id === 'cash') return { sub: `${H.mS(d.cost)} מקופת המטה, לא מהמזומן שלך`, risk: `הרווח האמיתי: ${pct(N5.q[0])}–${pct(N5.q[1])} מהמוצהר — מתברר רק אחרי הקנייה` };
    return { sub: `${nf(d.newShares)} מניות חדשות · השליטה שלך יורדת ל־${pct1(d.controlAfter)}`, risk: d.controlAfter < N5.control ? `מתחת ל־${pct1(N5.control)}: השליטה אובדת` : 'השליטה שלך יורדת' };
  }
  return { sub: '', risk: R };
}
/** the card's buttons: each with its money now (or "מהקרן" / "מקופת המטה" / "לתקציב המדינה"), its months and its risk in words; pass = safe */
export function cardActions(H, ev) {
  const tag = cardKind(ev) === 'public' ? 'לפי היעד' : 'המנטור';   // w24: the guide's pick is the goal's four numbers, never "the right policy"
  const b = (o, i) => { const W = optWords(H, ev, o); const label = String(o.label || '').replace(/\s*\([^()]*\)\s*$/, '') || o.label;
    const rk = W.risk ? `<small class="net sub rk-w">⚠️ ${H.esc(W.risk)}</small>` : '';
    return `<div class="opt"><button data-o="${H.esc(o.id)}" class="${o.primary ? 'primary' : ''} hasnet rk-b${W.risk ? ' rk-on' : ''}" data-risk="${H.esc((o.preview && o.preview.risk) || '')}" ${o.enabled ? '' : `disabled aria-describedby="why${i}"`}><span>${H.escI(label)}</span>${W.sub ? `<small class="net sub">${H.escI(W.sub)}</small>` : ''}${rk}${o.primary ? `<small class="tagc rec">${tag}</small>` : ''}</button>${!o.enabled && o.reason ? `<small class="why" id="why${i}">${H.escI(o.reason)}</small>` : ''}</div>`; };
  return `<div class="acts col rk-acts">${ev.options.map(b).join('')}</div>`;
}
function lboCard(H, ev) {
  const d = ev.data; const B = d.band || {}; const sect = Math.max(0, SECT_HE.indexOf(d.sector));
  const chips = [[`${SECT_EMOJI[sect] || '🏢'} ${d.sector || ''}`], [`👥 ${d.rivals} קרנות מתחרות`], d.dd ? ['🔍 אחרי תוכנית 100 הימים', 'ok'] : ['❔ לפני בדיקה', 'warn']];
  const bid = (k, w) => { const x = (d.bids || {})[k] || {}; return H.row(`הצעה ${w} (פי ${x1(d.base * N1.bids[k])})`, `מחיר ${H.mS(x.price)} · הון מהקרן ${H.mS(x.equity)}`, 'wrap'); };
  const rows = [H.row('רווח תפעולי (EBITDA) בשנה', H.mS(d.ebitda)), H.row('קרנות מתחרות', `${d.rivals} — ההצעות שלהן סודיות`, 'wrap'),
    H.row(`השיפור ברווח אחרי התיקון — ${d.dd ? 'אחרי תוכנית 100 הימים' : 'לפני בדיקה'}`, `${sg(B.lo, pct)} עד ${sg(B.hi, pct)}`, 'wrap'),
    `<div class="row acq-r"><span>הטווח הזה מתוך כל הטווחים האפשריים (${sg(N1.band[0], pct)} עד ${sg(N1.band[1], pct)})</span>${rangeBar(((B.lo || 0) - N1.band[0]) / (N1.band[1] - N1.band[0]), ((B.hi || 0) - N1.band[0]) / (N1.band[1] - N1.band[0]), d.dd ? 'narrow' : '')}</div>`,
    H.row('מחיר השוק היום', `פי ${x1(d.base)} מהרווח השנתי`), bid('low', 'נמוכה'), bid('mid', 'בינונית'), bid('high', 'גבוהה'),
    H.row('חוב על כל רכישה', `פי ${d.lev} מהרווח — על החברה, לא עליך`, 'wrap'),
    H.row('מי משלם', `הקרן של המשקיעים. לך: חלק מדמי הניהול ו־${pct(N1.carry)} מכל מה שחוזר מעבר לכסף שהם שמו`, 'wrap')];
  return head(H, chips) + H.grid(rows) + `<p class="note">רק כסף שחזר למשקיעים נספר. מי שמציע הכי הרבה זוכה — ולרוב מגלה ראשון שהגזים.${d.dd ? '' : ` תוכנית 100 ימים (${H.esc(H.mS(d.ddFee))} מהקרן) מצמצמת את הטווח, והכרטיס נשאר פתוח.`}</p>`;
}
function captureCard(H, ev) {
  const d = ev.data;
  if (d.kind === 'ppp') { const rows = [H.row('המבנה', `${AMEN_EMOJI[d.amenity] || ''} ${AMEN_HE[d.amenity] || ''} ב${d.zoneName}`, 'wrap'), H.row('מי בונה ומממן', `השותף — ${H.mS(d.cost)}`, 'wrap'),
      H.row('מה הוא מקבל', `${pct(d.share)} מהארנונה של האזור ל־${Math.round(d.months / 12)} שנים`, 'wrap'), H.row('המחיר באזור עצמו', `פי ${x2(d.own)} כשהמבנה נפתח`), H.row('המחיר באזורים שליד', `פי ${x2(d.adj)}`)];
    return head(H, [[`🤝 שותף פרטי`], [`${AMEN_EMOJI[d.amenity] || ''} ${AMEN_HE[d.amenity] || ''}`]]) + H.grid(rows) + '<p class="note">מבנה שנפתח מייקר כל מגרש שעוד אצלך באזור ובאזורים שליד. הבנייה לוקחת חודשים — והמחיר עולה רק כשהוא נפתח.</p>'; }
  const rows = [H.row('האזור', d.zoneName), H.row('המחיר שהחברה משלמת', `${H.mS(d.price)} — ${pct(d.disc)} מהמחיר`, 'wrap'), H.row('ביקוש לגור באזור', `${sg(d.demand, pct)} תושבים במגרש הזה`, 'wrap')];
  return head(H, [['🏢 קמפוס של מעסיק'], [`📍 ${d.zoneName}`]]) + H.grid(rows) + '<p class="note">מכירה בהנחה נרשמת כמחיר המכירה האחרון באזור — וכך מוערכים כל המגרשים שעוד אצלך שם.</p>';
}
const RATING_W = { A: ['דירוג A — סיכון נמוך', 'ok'], B: ['דירוג B — סיכון בינוני', 'warn'], C: ['דירוג C — סיכון גבוה', 'warn'] };
function carryCard(H, ev) {
  const d = ev.data;
  if (d.kind === 'offtake') { const r = RATING_W[d.rating] || RATING_W.B; const rows = [H.row('הקונה', `${H.esc(d.buyer)} (דירוג ${H.esc(d.rating)})`), H.row('מה הוא קונה', `${d.cargos} מטעני ${H.esc(d.commodity)} בעוד ${mo(d.months)}`, 'wrap'),
      H.row('המחיר', `${H.mS(d.price)} — ${pct1(d.premium)} מעל החוזה בבורסה`, 'wrap'), H.row('מזומן עכשיו', `${H.mS(d.cash)} (${pct(N3.hair)} מהמטענים + עמלה; השאר בקו האשראי)`, 'wrap'),
      H.row('מכתב אשראי', `${H.mS(d.lcFee)} — הבנק מבטיח את התשלום`, 'wrap'), H.row('בלי מכתב אשראי', `אם הקונה לא משלם, המטען נמכר בשוק ב־${pct(N3.cpFire)} — וזה נספר כאירוע ביעד`, 'wrap')];
    return head(H, [[`${COM_EMOJI[d.c] || '🚢'} ${d.commodity}`], r]) + H.grid(rows) + '<p class="note">חוזה עם קונה לא דורש ביטחונות כל חודש — אבל הוא טוב בדיוק כמו מי שחתום עליו. פרמיה גבוהה משלמים מי שעלולים לא לשלם.</p>'; }
  const rows = [H.row('מחסנים במכרז', String(d.tanks)), H.row('השווי שלהם', H.mS(d.value)), H.row('הצעה נמוכה', `${H.mS(d.low)} — זוכה רק אם המתחרה הציע פחות`, 'wrap'), H.row('הצעה גבוהה', `${H.mS(d.high)} — זוכה כמעט תמיד`, 'wrap')];
  return head(H, [['🛢️ מכרז מחסנים']]) + H.grid(rows) + '<p class="note">מחסן משלך זול יותר מחכירה כל חודש — אבל עולה כסף גם כשהוא ריק.</p>';
}
function publicCard(H, ev) {
  const d = ev.data;
  if (d.kind === 'port') { const rows = [H.row('מה נותנים', `זיכיון על הנמל ל־${N4.portYears} שנה`), H.row('מה מקבלים עכשיו', `${H.mS(d.now)} — החוב של המדינה יורד`, 'wrap'), H.row('מה מוותרים עליו', `דמי הנמל: ${H.mS(d.lost)} בשנה לתקציב, ${N4.portYears} שנה`, 'wrap'), H.row('של מי הכסף', 'של המדינה — לא שלך', 'wrap')];
    return head(H, [['⚓ זיכיון על הנמל']]) + H.grid(rows) + '<p class="note">שני הצדדים כתובים כאן: כסף עכשיו מול הכנסה בכל שנה. המספרים שביעד (חוב לתוצר, דירוג) זזים מיד; ההכנסה שאבדה נספרת בכל שנה.</p>'; }
  const rows = [H.row('מה מקבלים', `מפעל: צמיחה ${sg(d.growth)} בשנה, לתמיד`, 'wrap'), H.row('מה זה עולה', `הנחה במס: ${H.mS(d.cut)} בשנה ל־${d.years} שנים`, 'wrap'), H.row('של מי הכסף', 'של המדינה — לא שלך', 'wrap')];
  return head(H, [['🏭 משקיע מבקש הנחה במס']]) + H.grid(rows) + '<p class="note">שני הצדדים כתובים כאן: צמיחה שמגיעה לאט מול הכנסה שיורדת עכשיו.</p>';
}
function apexCard(H, ev) {
  const d = ev.data; const low = d.controlAfter < N5.control;
  const rows = [H.row('רווח תפעולי בחודש', H.mS(d.ebitda)), H.row('המחיר', `${H.mS(d.cost)} — פי ${x1(d.multiple)} מהרווח השנתי`, 'wrap'),
    H.row('ממזומן המטה', 'הקופה של הקבוצה — לא המזומן שלך', 'wrap'), H.row('במניות חדשות', `${nf(d.newShares)} מניות — השליטה שלך יורדת ל־${pct1(d.controlAfter)}${low ? ` (מתחת ל־${pct1(N5.control)})` : ''}`, low ? 'neg wrap' : 'wrap'),
    H.row('האיכות האמיתית', `${pct(N5.q[0])}–${pct(N5.q[1])} מהרווח המוצהר — מתברר רק אחרי הקנייה`, 'wrap')];
  return head(H, [['🏢 חברה למכירה'], [`פי ${x1(d.multiple)}`], low ? ['⚠️ במניות: השליטה אובדת', 'warn'] : null]) + H.grid(rows) + '<p class="note">כל רכישה ממומנת במשהו: במזומן של המטה (פחות כרית לחוב), או במניות חדשות (פחות שליטה).</p>';
}
export function cardHtml(H, ev) {
  const k = cardKind(ev);
  return k === 'lbo' ? lboCard(H, ev) : k === 'capture' ? captureCard(H, ev) : k === 'carry' ? carryCard(H, ev) : k === 'public' ? publicCard(H, ev) : k === 'apex' ? apexCard(H, ev) : '';
}

/* ============================================================ market-news blocks (ev.data.lbo / capture / carry / public / apex) */
const REG21 = { bull: 'שוק שורי', normal: 'שוק רגיל', bear: 'שוק דובי', crash: 'קריסה' };
const MK21 = { freeze: `חצי שנה: חוב של עד פי ${N1.freezeCap} בלבד ברכישות, ובלי מימון מחדש`, strategic: `קונה מהענף משלם מכפיל גבוה ב־${N1.strategic} על אחת החברות — שלושה חודשים`, quits: 'תוכנית התיקון של אחת החברות חוזרת אחורה', covreset: `שנה: תנאי החוב מקלים — החוב יכול להגיע לפי ${N1.cov + N1.covUp} מהרווח`, outbid: `שלושה חודשים: הקרנות המתחרות מציעות ${pct(N1.outbid)} יותר`, window: 'השוק עובר לשוק שורי: זמן טוב למכור' };
const MK22 = { rail: 'אם התחנה נופלת באזור שלך — היא בחינם', recession: 'חצי שנה בלי מכירות מגרשים (רק ליזם בהנחה)', employer: 'יותר אנשים רוצים לגור באזור אחד', strike: 'שלושה חודשים שביעות הרצון יורדת', petition: 'הבנייה הבאה בתור נעצרת לארבעה חודשים', rateUp: 'אג"ח חדש יקר יותר', rateDown: 'אפשר לממן מחדש בזול' };
const MK23 = { canal: 'שלושה חודשים: חכירת מחסנים כפולה', sanctions: 'חוזים עם הקונה בלי מכתב אשראי לא ישולמו', glut: 'הסחורה עוברת לעודף היצע: מחר יקר מהיום', shock: 'הסחורה עוברת למחסור והמחיר קופץ — הגידור דורש ביטחונות', fraud: 'חוזים עם הקונה בלי מכתב אשראי לא ישולמו', squeeze: `ארבעה חודשים: קו האשראי מקוצץ ל־${pct(N3.cut)}, והדולר מתחזק`, rateUp: 'המימון בקו יקר יותר', rateDown: 'המימון בקו זול יותר' };
const MK24 = { recession: 'העולם במיתון: הצמיחה נחלשת, וכל שינוי בתקציב משפיע יותר', disaster: `הוצאה של ${pct(N4.disaster)} מהתוצר, ותוכנית בבנייה נעצרת לשלושה חודשים`, tourism: `התוצר עולה ב־${pct(N4.tourism)}`, exports: 'מצב העולם משתפר', tantrum: `חצי שנה: הריבית על אג"ח חדש גבוהה ב־${pct1(N4.tantrum)}`, ageing: 'לתמיד: הקצבאות עולות והצמיחה יורדת מעט', rateUp: 'החוב שמתגלגל עכשיו יקר יותר', rateDown: 'החוב שמתגלגל עכשיו זול יותר' };
const MK25 = { storm: `כל החטיבות מרוויחות ${pct(N5.storm)} פחות, והשוק יורד`, short: 'חצי שנה: האמון במניה יורד', downgrade: 'המניה יורדת מעט', antitrust: 'חטיבה אחת נמכרת בכוח, והכסף נכנס למטה', activist: 'האמון במניה עולה מעט', boom: 'המכפילים עולים' };
export function newsHtml(H, d) {
  if (!d) return '';
  if (d.lbo && d.lbo.mk) { const X = d.lbo; return H.grid([H.row('מה זה עושה', MK21[X.mk] || '', 'wrap'), H.row('השוק', REG21[X.regime] || ''), X.co ? H.row('החברה', H.esc(X.co)) : '']); }
  if (d.capture && d.capture.mk) { const X = d.capture; return H.grid([H.row('מה זה עושה', MK22[X.mk] || '', 'wrap'), X.zone ? H.row('האזור', H.esc(X.zone)) : '', X.free ? H.row('תחנה בחינם', 'כן — באזור הזה', 'pos') : '', X.n ? H.row('מה נעצר', H.esc(X.n)) : '']); }
  if (d.carry && d.carry.mk) { const X = d.carry; return H.grid([H.row('מה זה עושה', MK23[X.mk] || '', 'wrap'), X.commodity && ['glut', 'shock'].includes(X.mk) ? H.row('הסחורה', H.esc(X.commodity)) : '', X.buyer ? H.row('הקונה', H.esc(X.buyer)) : '', X.jump ? H.row('קפיצת המחיר', sg(X.jump, pct), 'neg') : '']); }
  if (d.public && d.public.mk) { const X = d.public; return H.grid([H.row('מה זה עושה', MK24[X.mk] || '', 'wrap'), H.row('איפה', H.esc(X.island || ''))]); }
  if (d.apex && d.apex.mk) { const X = d.apex; return H.grid([H.row('מה זה עושה', MK25[X.mk] || '', 'wrap'), X.division ? H.row('החטיבה', H.esc(X.division)) : '']); }
  return '';
}

/* ============================================================ w21 panel "הקרן" */
function lboPanel(H, P, X, btn) {
  const A = idx(P);
  const line = X ? `<p class="wp-now">💼 קרן של ${H.num(H.mS(X.committed))} · עוד לא הושקע ${H.num(H.mS(X.dry))} · חזר למשקיעים ${H.num(H.mS(X.distributed))} (פי ${H.num(x2(X.dpi))}) · החברות היום שוות ${H.num(H.mS(X.nav))} — על הנייר, לא נספר
    · דמי הצלחה ששולמו לך ${H.num(H.mS(X.carryPaid))} · ${H.esc(X.regimeLabel)}: מכירה בפי ${H.num(x1(X.exitMult))}, קנייה בפי ${H.num(x1(X.buyMult))} · חוב ברכישות פי ${H.num(String(X.lev))} · תנאי החוב: עד פי ${H.num(x1(X.covenant))} מהרווח
    ${X.creditFreeze ? ' · <b class="neg">שוק האשראי סגור</b>' : ''}${X.breaches ? ` · <b class="neg">${H.num(String(X.breaches))} הפרות</b>` : ''}${X.taken ? ` · <b class="neg">הבנק לקח ${H.num(String(X.taken))}</b>` : ''}${X.forced ? ` · <b class="neg">${H.num(String(X.forced))} מכירות כפויות</b>` : ''}${X.extended ? ' · הקרן הוארכה' : ''}</p>` : '';
  const g = (P.gauges || []).map((x) => (x.id === 'dpi' ? gauge(H, 'dpi', x.label, H.num(`פי ${x2(x.value)} מתוך פי ${x2(x.ref)}`), x.ref ? x.value / x.ref : 0, null, 'רק כסף שחזר נספר: חברה ששווה הרבה על הנייר נספרת אפס', x.value < x.ref)
    : x.id === 'time' ? gauge(H, 'time', x.label, H.num(mo(x.value)), x.max ? x.value / x.max : 0, x.max ? (x.ref || 12) / x.max : null, `בשנה האחרונה אין מכרזים. בסוף הקרן כל מה שנשאר נמכר בכוח, ב־${off(N1.forced)} הנחה`, x.value <= (x.ref || 12))
      : gauge(H, x.id, x.label, H.num(H.mS(x.value)), x.ref ? x.value / x.ref : 0, null, `היעד: ${H.esc(H.mS(x.ref))} — דמי ניהול ודמי הצלחה, פחות הלוואות`, x.value < x.ref))).join('');
  const rows = P.rows || [];
  const table = rows.length ? `<div class="tblwrap" tabindex="0" role="region" aria-label="טבלת החברות בקרן (אפשר לגלול)"><table class="hvtbl petbl"><caption class="sr">החברות בקרן: ההון שהקרן שמה, המחיר, החוב, הרווח התפעולי ב־12 חודשים, כמה מהתיקון נעשה, החוב מול הרווח מול תנאי החוב, והשווי במכירה היום.</caption>
    <thead><tr><th scope="col">חברה</th><th scope="col">הון מהקרן</th><th scope="col">חוב</th><th scope="col">רווח 12 חודשים</th><th scope="col">תיקון</th><th scope="col">חוב מול רווח</th><th scope="col">שווי היום</th></tr></thead><tbody>${rows.map((r) => `<tr data-co="${H.esc(r.id)}"><th scope="row">${H.esc(r.name)}${r.breach ? ' <small>(בהפרה)</small>' : ''}</th><td>${H.num(H.mS(r.cost))}</td><td>${H.num(H.mS(r.debt))}</td><td>${H.num(H.mS(r.ebitda12))}</td><td>${H.num(pct(r.fixed))}</td><td>${H.num(`פי ${x1(r.lev)} (עד ${x1(r.cov)})`)}</td><td>${H.num(H.mS(r.value))}</td></tr>`).join('')}</tbody></table></div>` : '<p class="note">עוד אין חברות בקרן. חברות קונים במשבצת "חברה למכירה".</p>';
  const LB = { sell: 'למכור', ipo: 'הנפקה', secondary: 'לקרן משנית', partial: 'למכור חצי', recap: 'דיבידנד במימון מחדש', cure: 'להזרים הון' };
  const coRows = rows.map((r) => { const mine = A.filter(([a]) => String(a.param) === String(r.id) && LB[a.id]);
    const items = mine.map(([a, i]) => [{ ...a, arm2125: a.id !== 'cure' }, i, LB[a.id], a.id === 'sell' ? paren(a.label) : a.id === 'secondary' ? `${paren(a.label)} · ${sg(-(1 - N1.sec), pct)}` : a.id === 'partial' ? paren(a.label) : a.id === 'ipo' ? `במכפיל + ${N1.ipoUp}, פחות ${pct(N1.ipoFee)} עמלות` : a.id === 'recap' ? `חוב עד פי ${N1.recap} · פעם בשנה` : 'החוב חוזר לתנאי']);
    return `<li class="wp-row perow" data-co="${H.esc(r.id)}" data-light="${r.breach ? 'red' : r.fixed >= 1 ? 'green' : 'amber'}"><div class="wp-rh"><span class="dk" aria-hidden="true">${SECT_EMOJI[Math.max(0, SECT_HE.indexOf(r.kind))] || '🏢'}</span><div class="pr-n"><b>${H.esc(r.name)}</b><small>תיקון ${H.num(pct(r.fixed))} · ${H.num(mo(r.held))} בקרן · שווי היום ${H.num(H.mS(r.value))}</small></div>${r.breach ? '<em class="b warn">⚠️ החוב עבר את התנאי: להזרים הון עד היום הבא של המשכורת — או שהבנק לוקח</em>' : ''}${r.fixed >= 1 ? '<em class="b ok">✔ מתוקנת</em>' : ''}</div>${acts(items, btn)}</li>`; }).join('');
  const lev = A.filter(([a]) => a.id === 'lev').map(([a, i]) => [a, i, `פי ${a.param}`, `ריבית ${pct(N1.rate + N1.levPrem * Math.max(0, +a.param - 3))}`]);
  const levItems = [...lev, ...(X ? [[{ cur: true }, -1, `פי ${X.lev}`, 'עכשיו']] : [])].sort((p, q) => String(p[2]).localeCompare(String(q[2])));
  const ext = A.filter(([a]) => a.id === 'extend').map(([a, i]) => [{ ...a, arm2125: true }, i, `עוד ${mo(N1.ext)} לקרן`, `${N1.extFee === 0.5 ? 'בחצי דמי ניהול' : `דמי ניהול × ${N1.extFee}`} · רק ב־${N1.extWindow} החודשים האחרונים`]);
  return `${line}<div class="wp-gauges pe-g">${g}</div>${sec('החברות בקרן', table, `מכירה מחזירה כסף למשקיעים, ומכל שקל מעבר לכסף שהם שמו — ${pct(N1.carry)} אליך. שווי על הנייר לא משלם להם כלום.`)}
    ${rows.length ? sec('יציאה ותיקון', `<ul class="wp-rows pes">${coRows}</ul>`, `כל יציאה מבקשת לחיצה שנייה: אי אפשר לבטל אותה. בקריסה אין קונים — נשארת רק קרן משנית ב־${off(N1.sec)} הנחה.`) : ''}
    ${sec('מינוף והארכה', `${grp(H, 'חוב ברכישות הבאות: פי כמה מהרווח', levItems, btn)}${acts(ext, btn)}`, `💡 = מה שהמנטור היה בוחר עכשיו. יותר חוב = פחות הון מהקרן לכל רכישה, וריבית גבוהה יותר. מעל פי ${N1.cov} מהרווח — הפרה. הארכה מבקשת לחיצה שנייה: אי אפשר לבטל אותה.`)}`;
}

/* ============================================================ w22 panel "העיר" */
function capturePanel(H, P, X, btn) {
  const A = idx(P); const L = (X && X.last) || {};
  const line = X ? `<p class="wp-now">🏙️ ${H.num(`${nf(X.residents)} תושבים`)} (שיא ${H.num(nf(X.peakRes))}) · ${H.num(`${X.plotsHeld} מגרשים`)} אצלך · שווי הקרקע שאצלך ${H.num(H.mS(X.land))} · אג"ח ${H.num(H.mS(X.bonds))}${X.bonds ? ` בריבית ${H.num(pct1(X.coupon))}` : ''} (בסיס ${H.num(pct1(X.rate))})
    · ${H.esc(X.cycleLabel)} · מקדם המכירה החודש ${H.num(`פי ${x2(X.clearing)}`)} · שירותים ${H.num(pct(X.services))}
    · החודש: ארנונה ${H.num(H.mS(L.tax))}, הוצאות ${H.num(H.mS(L.run))}${L.ppp ? `, לשותפים ${H.num(H.mS(L.ppp))}` : ''}, אג"ח ${H.num(H.mS(L.svc))}, בנייה ${H.num(H.mS(L.pay))}${X.salesFrozen ? ' · <b class="neg">המכירות קפואות (מיתון)</b>' : ''}${X.leaveMonths ? ` · <b class="neg">${H.num(String(X.leaveMonths))} חודשים שתושבים עזבו</b>` : ''}</p>` : '';
  const g = (P.gauges || []).map((x) => (x.id === 'res' ? gauge(H, 'res', x.label, H.num(`${nf(x.value)} מתוך ${nf(x.ref)}`), x.ref ? x.value / x.ref : 0, null, 'רק מגרש שנמכר מביא תושבים — כמה חודשים אחרי המכירה', x.value < x.ref)
    : x.id === 'dscr' ? gauge(H, 'dscr', x.label, H.num(x.value >= 9 ? 'אין אג"ח' : `פי ${x2(x.value)}`), Math.min(1, x.value / 3), (x.ref || 1.5) / 3, `היעד: לפחות פי ${H.esc(x1(x.ref))} — ארנונה פחות הוצאות, מול ריבית והחזר של האג"ח`, x.value < x.ref)
      : x.id === 'sat' ? gauge(H, 'sat', x.label, H.num(`${nf(x.value)} מתוך 100`), x.value / 100, (x.ref || 50) / 100, `מתחת ל־${nf(x.ref)}: ${pct(N2.leave)} מהתושבים עוזבים כל חודש — מקומות בבתי ספר ובבתי חולים מעלים אותה`, x.value < (x.ref || 50))
        : gauge(H, x.id, x.label, H.num(H.mS(x.value)), x.ref ? x.value / x.ref : 0, null, `היעד: ${H.esc(H.mS(x.ref))} — מזומן ועוד הקרקע שאצלך, פחות האג"ח`, x.value < x.ref))).join('');
  const zones = (X && X.zones) || []; const rows = P.rows || [];
  const amW = (z) => (z.amenities || []).map((a) => `${AMEN_EMOJI[a.k] || ''} ${AMEN_HE[a.k] || a.n}${a.left > 0 ? ` (עוד ${a.left})` : ''}${a.ppp ? ' · שותף' : ''}`).join(', ') || '—';
  const table = `<div class="tblwrap" tabindex="0" role="region" aria-label="טבלת האזורים (אפשר לגלול)"><table class="hvtbl cztbl"><caption class="sr">חמשת האזורים: פי כמה המחיר עלה מהמבנים, מקדם המכירה האחרון, המבנים (פתוחים או חודשים עד הפתיחה), מגרשים אצלך ומגרשים שנמכרו, ותושבים.</caption>
    <thead><tr><th scope="col">אזור</th><th scope="col">מחיר מהמבנים</th><th scope="col">מכירה אחרונה</th><th scope="col">מבנים</th><th scope="col">אצלך / נמכרו</th><th scope="col">תושבים</th></tr></thead><tbody>${zones.map((z) => { const zr = rows.filter((r) => r.zone === z.z);
      return `<tr data-zone="${z.z}"><th scope="row">${H.esc(z.n)}</th><td>${H.num(`פי ${x2(z.factor)}`)}</td><td>${H.num(`פי ${x2(z.clearing)}`)}</td><td>${H.num(amW(z))}</td><td>${H.num(`${zr.filter((r) => r.own).length} / ${zr.filter((r) => !r.own).length}`)}</td><td>${H.num(nf(zr.reduce((s, r) => s + (r.res || 0), 0)))}</td></tr>`; }).join('')}</tbody></table></div>`;
  const zRows = zones.map((z) => { const builds = A.filter(([a]) => a.id === 'build' && +a.zone === z.z).map(([a, i]) => [{ ...a, arm2125: true }, i, `${AMEN_EMOJI[a.amenity] || ''} ${AMEN_HE[a.amenity] || a.amenity}`, `${H.mS(a.cost)}${buildM(a) ? ` על פני ${mo(buildM(a))}` : ''} · באזור פי ${x2(a.own)}, ליד פי ${x2(a.adj)}`]);
    const sells = A.filter(([a]) => a.id === 'sell' && +a.zone === z.z).map(([a, i]) => [a, i, `למכור מגרש ${+a.plot + 1}`, H.mS(a.price)]);
    return `<li class="wp-row czrow" data-zone="${z.z}" data-light="${(z.amenities || []).some((a) => a.left <= 0) ? 'green' : (z.amenities || []).length ? 'amber' : 'off'}"><div class="wp-rh"><b>${H.esc(z.n)}</b><small>${H.num(`פי ${x2(z.factor)}`)} מהמבנים · ${H.num(amW(z))}</small></div>${builds.length ? `<div class="wp-segl">לבנות</div>${acts(builds, btn)}` : ''}${sells.length ? `<div class="wp-segl">המגרשים שלך</div>${acts(sells, btn)}` : ''}</li>`; }).join('');
  const fin = A.filter(([a]) => ['bond', 'repay', 'refi', 'bundle'].includes(a.id)).map(([a, i]) => [a.id === 'bundle' ? { ...a, arm2125: true } : a, i, { bond: 'להנפיק אג"ח', repay: 'לפדות אג"ח', refi: 'מימון מחדש', bundle: 'שני מגרשים ליזם' }[a.id], a.id === 'bond' || a.id === 'repay' ? paren(a.label) : a.id === 'bundle' ? `${pct(N2.bundle)} מהמחיר, גם במיתון` : '']);
  return `${line}<div class="wp-gauges cz-g">${g}</div>${sec('האזורים', table, 'מבנה שנפתח מייקר כל מגרש שעוד אצלך באזור ובאזורים שליד. מגרש שמכרת כבר לא מרוויח ממה שתבנה אחר כך.')}
    ${sec('לבנות ולמכור', `<ul class="wp-rows czs">${zRows}</ul>`, 'בנייה מבקשת לחיצה שנייה: אי אפשר לעצור אותה, והתשלום יוצא כל חודש עד הפתיחה. גם מכירת מגרש מבקשת לחיצה שנייה.')}
    ${sec('מימון', acts(fin, btn), '💡 = מה שהמנטור היה בוחר עכשיו. הריבית על אג"ח חדש תלויה בכיסוי החוב של היום — הריבית רצה גם על עיר ריקה.')}`;
}

/* ============================================================ w23 panel "בית המסחר" */
function carryPanel(H, P, X, btn) {
  const A = idx(P); const L = (X && X.last) || {};
  const line = X ? `<p class="wp-now">🚢 שווי ${H.num(H.mS(X.netWorth))} · המטענים ${H.num(H.mS(X.book))} · חשיפה ${H.num(H.mS(X.exposure))} · קו האשראי ${H.num(H.mS(X.drawn))} מתוך ${H.num(H.mS(X.line))} בריבית ${H.num(pct1(X.rate))}
    · דולר ${H.num(x2(X.fx))} ₪ (${X.fxHedge ? 'מטענים חדשים מגודרים' : 'לא מגודר'}) · מחסנים ${H.num(`${X.tanksUsed}/${X.tanks}`)} (${H.num(String(X.own))} שלך, ${H.num(String(X.rent))} מוחכרים)
    · החודש: ביטחונות ${H.num(H.mSg(L.vm), H.cls(L.vm))}, אחסון ${H.num(H.mS(L.costs))}, ריבית ${H.num(H.mS(L.interest))}, מחסנים ${H.num(H.mS(L.fixed))}${X.squeeze ? ' · <b class="neg">מחסור בדולרים: הקו מקוצץ</b>' : ''}${X.forced ? ` · <b class="neg">${H.num(String(X.forced))} סגירות בכוח</b>` : ''}${X.defaults ? ` · <b class="neg">${H.num(String(X.defaults))} קונים לא שילמו</b>` : ''}</p>` : '';
  const g = (P.gauges || []).map((x) => (x.id === 'clean' ? gauge(H, 'clean', x.label, H.num(`${nf(x.value)} מתוך ${nf(x.ref)} חודשים`), x.ref ? x.value / x.ref : 0, null, 'סגירה בכוח או קונה שלא שילם מאפסים את השעון', x.value < x.ref)
    : x.id === 'line' ? gauge(H, 'line', x.label, H.num(x.ref ? `${H.mS(x.value)} מתוך ${H.mS(x.ref)}` : H.mS(x.value)), x.ref ? x.value / x.ref : 0, 0.85, 'מעל התקרה ביום המשכורת — מטענים נמכרים בכוח', x.ref && x.value > 0.85 * x.ref)
      : x.id === 'cushion' ? gauge(H, 'cushion', x.label, H.num(`${nf(x.value)}%`), Math.min(1, x.value / 50), (x.ref || 10) / 50, `מזומן בצד מול שווי המטענים (לפחות ${nf(x.ref)}%) — לביטחונות כשהמחיר קופץ`, x.value < (x.ref || 10))
        : gauge(H, x.id, x.label, H.num(H.mS(x.value)), x.ref ? x.value / x.ref : 0, null, `היעד: ${H.esc(H.mS(x.ref))}`, x.value < x.ref))).join('');
  const cv = (X && X.curves) || [];
  const best = (c) => A.filter(([a]) => a.id === 'carry' && a.commodity === c).reduce((m, [a]) => (m == null || a.net > m ? a.net : m), null);
  const table = `<div class="tblwrap" tabindex="0" role="region" aria-label="טבלת העקומות (אפשר לגלול)"><table class="hvtbl cytbl"><caption class="sr">ארבע הסחורות: מצב ההיצע, המחיר היום והמחיר בעוד 3, 6 ו־12 חודשים, והפער הטוב ביותר בחודש אחרי אחסון, מימון ועמלה.</caption>
    <thead><tr><th scope="col">סחורה</th><th scope="col">מצב</th><th scope="col">היום</th><th scope="col">3 חודשים</th><th scope="col">6 חודשים</th><th scope="col">12 חודשים</th><th scope="col">פער בחודש</th></tr></thead><tbody>${cv.map((k) => `<tr data-c="${k.c}"><th scope="row">${H.esc(COM_EMOJI[k.c] || '')} ${H.esc(k.n)}</th><td>${H.num(H.esc(CURVE_HE[k.regime] || k.label))}</td><td>${H.num(x1(k.spot))}</td><td>${H.num(x1(k.f3))}</td><td>${H.num(x1(k.f6))}</td><td>${H.num(x1(k.f12))}</td><td>${H.num(best(k.c) == null ? '—' : sg(best(k.c)))}</td></tr>`).join('')}</tbody></table></div>`;
  const groups = cv.map((k) => grp(H, `לקנות ולמכור קדימה: ${COM_EMOJI[k.c] || ''} ${k.n}`, A.filter(([a]) => a.id === 'carry' && a.commodity === k.c).map(([a, i]) => [a, i, `${a.tenor} ח׳`, `פער ${sg(a.net)} בחודש${a.net < 0 ? ' — מפסיד' : ''} · ${H.mS(a.cash)}`]), btn)).join('');
  const rows = P.rows || [];
  const pRows = rows.map((r) => { const mine = A.filter(([a]) => a.id === 'unwind' && String(a.param) === String(r.id)).map(([a, i]) => [{ ...a, arm2125: true }, i, 'לסגור מוקדם', `במחיר של היום, פחות ${pct(1 - N3.unwind)}`]);
    return `<li class="wp-row cyrow" data-pos="${H.esc(r.id)}" data-light="${r.buyer ? (r.lc ? 'green' : r.rating === 'C' ? 'red' : 'amber') : 'green'}"><div class="wp-rh"><span class="dk" aria-hidden="true">${COM_EMOJI[r.c] || '🚢'}</span><div class="pr-n"><b>${H.num(r.cargos === 1 ? `מטען ${H.esc(r.commodity)} אחד` : `${r.cargos} מטעני ${H.esc(r.commodity)}`)}</b><small>עוד ${H.num(mo(r.left))} · נעול ב־${H.num(x1(r.lock))} · היום ${H.num(x1(r.spot))} · שווי ${H.num(H.mS(r.mark))}${r.fxHedged ? ' · דולר מגודר' : ''}</small></div>${r.buyer ? `<em class="b${r.lc ? ' ok' : ' warn'}">${H.esc(`${r.buyer} (${r.rating})`)}${r.lc ? ' · מכתב אשראי' : ' · בלי מכתב אשראי'}</em>` : '<em class="b">⚖️ מגודר בבורסה: ביטחונות כל חודש</em>'}</div>${mine.length ? acts(mine, btn) : '<p class="note">חוזה עם קונה — אי אפשר לבטל.</p>'}</li>`; }).join('');
  const fin = A.filter(([a]) => ['fxh', 'charter', 'release', 'paydown'].includes(a.id)).map(([a, i]) => [a, i, a.id === 'fxh' ? (a.param === 'on' ? 'לגדר את הדולר' : 'להפסיק לגדר') : { charter: 'להחכיר מחסן', release: 'לשחרר מחסן', paydown: 'להחזיר בקו' }[a.id], a.id === 'fxh' ? (a.param === 'on' ? `${Math.round(N3.fxh * 1e4) / 100}% בחודש · למטענים חדשים` : '') : a.id === 'charter' ? `${paren(a.label)}` : a.id === 'paydown' ? `עד ${H.mS(N3.paydown)} — לא יותר ממה שבקו` : '']);
  return `${line}<div class="wp-gauges cy-g">${g}</div>${sec('העקומות', table, 'עודף היצע = מחר יקר מהיום: הפער משלם על האחסון והמימון. מחסור = להפך, והמחיר יכול לקפוץ — והגידור דורש ביטחונות במזומן.')}
    ${sec('לקנות היום ולמכור קדימה', groups, `כל לחיצה קונה עד ${N3.lot} מטענים במחיר של היום ומוכרת אותם קדימה בבורסה. ${pct(N3.hair)} מהמזומן, השאר בקו האשראי.`)}
    ${rows.length ? sec('העסקאות הפתוחות', `<ul class="wp-rows cys">${pRows}</ul>`, 'סגירה מוקדמת מבקשת לחיצה שנייה: אי אפשר לבטל אותה.') : ''}
    ${sec('דולר, מחסנים וקו', acts(fin, btn), '💡 = מה שהמנטור היה בוחר עכשיו. "נעול" רק אם שלושה דברים מחזיקים: העקומה, הקונה והבנק.')}`;
}

/* ============================================================ w24 panel "האוצר" (neutral: every lever shows what it gives and what it costs) */
const LEV_HE = { tax: 'מסים', svc: 'שירותים', tr: 'קצבאות' }; const LVL_HE = ['נמוך', 'בינוני', 'גבוה'];
function publicPanel(H, P, X, btn) {
  const A = idx(P); const L = (X && X.last) || {};
  const line = X ? `<p class="wp-now">🏝️ ${H.esc(X.island)} · תוצר ${H.num(H.mS(X.gdp))} בשנה · ${H.num(`${nf(X.pop)} תושבים`)} · חוב ${H.num(H.mS(X.debt))}${X.fund ? ` (קרן עושר ${H.num(H.mS(X.fund))})` : ''} · ריבית על החוב ${H.num(pct1(X.rate))} (בעולם ${H.num(pct1(X.worldRate))}, פער ${H.num(pct1(X.spread))})
    · צמיחה ${H.num(sg(X.growth))} (פוטנציאל ${H.num(sg(X.potential))}) · מאזן לפני ריבית ${H.num(sg(X.primary))} מהתוצר · ${X.deficit12 <= -0.0005 ? `עודף ב־12 חודשים ${H.num(pct1(-X.deficit12))}` : X.deficit12 >= 0.0005 ? `גירעון ב־12 חודשים ${H.num(pct1(X.deficit12))}` : 'תקציב מאוזן ב־12 חודשים'} · אמינות ${H.num(String(X.cred))} · ${H.esc(X.regimeLabel)}
    · מכפיל התקציב על הצמיחה ${H.num(x2(X.multiplier))}${X.exact ? ' (מדויק)' : ' (לפי הטבלה)'}${X.rule ? ' · כלל פיסקלי פעיל' : ''}${X.gfund ? ' · בתוכנית של הקרן העולמית' : ''}${X.hub ? ' · מרכז טכנולוגיה' : ''}</p>` : '';
  const g = (P.gauges || []).map((x) => (x.id === 'perRes' ? gauge(H, 'perRes', x.label, H.num(`פי ${x2(x.value)} מההתחלה`), x.ref ? Math.min(1, (x.value - 0.9) / (x.ref - 0.9)) : 0, null, `היעד: פי ${H.esc(x2(x.ref))} (+${H.esc(String(Math.round((x.ref - 1) * 100)))}%), כולל ${pct(N4.infl)} אינפלציה בשנה`, x.value < x.ref)
    : x.id === 'debt' ? gauge(H, 'debt', x.label, H.num(pct(x.value)), Math.min(1, x.value / 1.2), (x.ref || 0.6) / 1.2, `היעד: עד ${H.esc(pct(x.ref))} — החוב יורד מול התוצר כשהצמיחה גבוהה מהריבית`, x.value > x.ref)
      : x.id === 'rating' ? gauge(H, 'rating', x.label, H.num(`${x.text || RATINGS[(x.value | 0) - 1] || ''}`), x.value / 6, (x.ref || 4) / 6, `היעד: ${H.esc(RATINGS[(x.ref | 0) - 1] || 'A')} ומעלה — לפי הפער שהעולם דורש`, x.value < x.ref)
        : gauge(H, 'sat', x.label, H.num(`${nf(x.value)} מתוך 100`), x.value / 100, (x.ref || 50) / 100, `היעד: ${H.esc(String(x.ref))} לפחות`, x.value < x.ref))).join('');
  const lev = (k) => { const items = A.filter(([a]) => a.id === k).map(([a, i]) => [a, i, LVL_HE[a.level] || a.param, `${k === 'tax' ? 'הכנסות' : 'הוצאות'} ${H.sgn(a.yearly)} בשנה · שביעות רצון ${sgN(a.sat)}${k === 'tax' ? ` · צמיחה ${sg(-a.drag)}` : ''}`]);
    const cur = X && X.levers ? X.levers[k] : null; if (cur != null) items.push([{ cur: true }, -1, LVL_HE[cur], 'עכשיו']);
    return grp(H, `הרמה: ${LEV_HE[k]}`, items.sort((p, q) => LVL_HE.indexOf(p[2]) - LVL_HE.indexOf(q[2])), btn); };
  const progs = A.filter(([a]) => a.id === 'prog').map(([a, i]) => [{ ...a, arm2125: true }, i, a.param === 'infra' ? 'תוכנית תשתיות' : 'תוכנית חינוך', `${H.mS(a.yearly)} בשנה · ${mo(a.months)} · צמיחה ${sg(a.growth)} אחרי ${mo(a.lag)}`]);
  const pRows = (P.rows || []).map((r) => `<li class="wp-row pbrow" data-prog="${H.esc(r.k)}" data-light="${r.active ? 'green' : r.left > 0 ? 'amber' : 'off'}"><div class="wp-rh"><b>${H.esc(r.n)}</b><small>${r.left > 0 ? `בבנייה: עוד ${H.num(mo(r.left))}` : r.active ? 'פעילה: מוסיפה לצמיחה' : 'נגמרה — הצמיחה מגיעה אחרי ההמתנה'}</small></div></li>`).join('');
  const rule = A.filter(([a]) => a.id === 'rule').map(([a, i]) => [{ ...a, arm2125: true }, i, a.param === 'on' ? 'להכריז על כלל לגירעון' : 'לבטל את הכלל', a.param === 'on' ? `עד ${pct1(N4.ruleLim)} (${pct1(N4.escape)} במיתון) · אמינות ${sgN(N4.ruleUp)}, ואם נשבר ${sgN(-N4.ruleBreak)}` : `אמינות ${sgN(-N4.ruleOff)}`]);
  const priv = A.filter(([a]) => a.id === 'priv').map(([a, i]) => [{ ...a, arm2125: true }, i, `להפריט: ${(/את (.*?) \(/.exec(a.label) || [])[1] || ''}`, `החוב ${H.sgn(-a.now)} עכשיו · דיבידנד ${H.mS(a.lostYearly)} בשנה לא ייכנס`]);
  const fund = A.filter(([a]) => a.id === 'fund' || a.id === 'gfund').map(([a, i]) => [a.id === 'gfund' ? { ...a, arm2125: true } : a, i, a.id === 'fund' ? (a.param === 'on' ? 'עודפים לקרן העושר' : 'עודפים להחזר החוב') : 'תוכנית של הקרן העולמית', a.id === 'fund' ? (a.param === 'on' ? 'תשואה לפי מצב העולם' : 'הקרן פורעת את החוב') : `הפער מעל הריבית בעולם עד ${pct1(N4.gfCap)}, ${mo(N4.gfM)} · שביעות רצון ${sgN(-N4.gfSat)} · נועל שני מנופים`]);
  return `${line}<div class="wp-gauges pb-g">${g}</div>${sec('שלושה מנופים', `${lev('tax')}${lev('svc')}${lev('tr')}`, 'כל רמה כתובה עם שני המחירים שלה: הכסף בתקציב, ושביעות הרצון (ובמסים — גם הצמיחה). שינוי חזרה בתוך חצי שנה מוריד אמינות.')}
    ${sec('תוכניות', `${acts(progs, btn)}${pRows ? `<ul class="wp-rows pbs">${pRows}</ul>` : ''}`, 'תוכנית משולמת כל חודש עד הסוף, והצמיחה מגיעה רק אחרי ההמתנה. היא מבקשת לחיצה שנייה: אי אפשר לעצור אותה.')}
    ${sec('אמינות, חברות ממשלתיות וקרנות', `${acts(rule, btn)}${acts(priv, btn)}${acts(fund, btn)}`, '💡 = מה שמקרב עכשיו את ארבעת המספרים של היעד — חשבון, לא המלצה על מדיניות. כלל, הפרטה ותוכנית הקרן העולמית מבקשים לחיצה שנייה.')}`;
}

/* ============================================================ w25 panel "המגדל" (draft) */
function apexPanel(H, P, X, btn) {
  const A = idx(P); const L = (X && X.last) || {};
  const line = X ? `<p class="wp-now">🗼 מניה ${H.num(`₪${x2(X.price)}`)} · יש לך ${H.num(pct1(X.own / Math.max(1, X.shares)))} (${H.num(nf(X.own))} מתוך ${H.num(nf(X.shares))}) · שליטה ${H.num(pct1(X.control))}${X.pactOn ? ' (עם שותף להסכם הצבעה)' : ''} · מזומן במטה ${H.num(H.mS(X.hq))} · אג"ח המטה ${H.num(H.mS(X.hqDebt))}
    · חוב נטו פי ${H.num(x1(X.leverage))} מהרווח (דירוג ${H.esc(X.rating)}) · הלוואה כנגד המניות ${H.num(H.mS(X.pledgeLoan))}${X.pledgeLoan ? ` (קריאה מעל ${H.num(pct(X.call))})` : ''} · אמון ${H.num(x2(X.conf))} · ${H.esc(X.regimeLabel)}
    ${L.hqIn != null ? ` · החודש למטה ${H.num(H.mSg(L.hqIn), H.cls(L.hqIn))}` : ''}${X.calls ? ` · <b class="neg">${H.num(String(X.calls))} קריאות ביטחונות</b>` : ''}${X.defaults ? ` · <b class="neg">${H.num(String(X.defaults))} חטיבות קרסו</b>` : ''}${X.runs ? ` · <b class="neg">${H.num(String(X.runs))} חודשים שמפקידים משכו מהבנק</b>` : ''}</p>` : '';
  const g = (P.gauges || []).map((x) => (x.id === 'control' ? gauge(H, 'control', x.label, H.num(pct1(x.value)), x.value, x.ref, `היעד: לפחות ${H.esc(pct1(x.ref))} מהקולות — כל מניה חדשה מקטינה את החלק שלך`, x.value < x.ref)
    : x.id === 'ltv' ? gauge(H, 'ltv', x.label, H.num(x.value <= 0 ? 'אין הלוואה' : pct(x.value)), Math.min(1, x.value), x.ref, `מעל ${H.esc(pct(x.ref))}: הבנק מוכר מניות שלך — והמחיר יורד עוד`, x.value > 0.4)
      : x.id === 'liq' ? gauge(H, 'liq', x.label, H.num(x.value >= 99 ? 'אין חוב בערבות' : mo(x.value)), Math.min(1, x.value / 24), (x.ref || 12) / 24, `היעד: מזומן במטה ל־${H.esc(String(x.ref))} חודשים של ריבית האג"ח והחוב בערבות`, x.value < x.ref)
        : gauge(H, 'stake', x.label, H.num(H.mS(x.value)), x.ref ? x.value / x.ref : 0, null, x.market != null ? `היעד: ${H.esc(H.mS(x.ref))} — המניות שלך במחיר של שוק רגיל, פחות ההלוואה כנגדן · במחיר של היום: ${H.num(H.mS(x.market))} (לפיו הבנק בודק את ההלוואה)` : `היעד: ${H.esc(H.mS(x.ref))} — המניות שלך במחיר היום, פחות ההלוואה כנגדן`, x.value < x.ref))).join('');
  const rows = P.rows || [];
  const table = `<div class="tblwrap" tabindex="0" role="region" aria-label="טבלת החטיבות (אפשר לגלול)"><table class="hvtbl aptbl"><caption class="sr">שבע החטיבות: המפה שממנה הגיעו, הרווח התפעולי בחודש, החוב, ערבות המטה או גדר, והמצב.</caption>
    <thead><tr><th scope="col">חטיבה</th><th scope="col">רווח בחודש</th><th scope="col">חוב</th><th scope="col">מבנה</th><th scope="col">מצב</th></tr></thead><tbody>${rows.map((r) => `<tr data-div="${H.esc(r.k)}"><th scope="row">${H.esc(DIV25_EMOJI[r.k] || '')} ${H.esc(r.n)}</th><td>${H.num(H.mS(r.ebitda))}</td><td>${H.num(H.mS(r.debt))}</td><td>${H.num(r.debt <= 0 ? 'בלי חוב' : r.gtd ? 'בערבות המטה' : 'מגודרת')}</td><td>${H.num(r.def ? 'קרסה' : r.gone ? 'נמכרה' : 'פעילה')}</td></tr>`).join('')}</tbody></table></div>`;
  const dRows = rows.filter((r) => !r.gone).map((r) => { const mine = A.filter(([a]) => String(a.param) === String(r.id) && ['capex', 'fence', 'sell'].includes(a.id)).map(([a, i]) => [a, i, a.id === 'capex' ? `להשקיע ${H.mS(N5.capex)}` : a.id === 'fence' ? (r.gtd ? 'לגדר' : 'ערבות המטה') : 'למכור', a.id === 'capex' ? `מהמטה · הרווח עולה בעוד ${mo(N5.capLag)}` : a.id === 'fence' ? (r.gtd ? 'ריבית יקרה יותר, נופלת לבד' : 'ריבית זולה, הסיכון עובר למטה') : paren(a.label)]);
    return `<li class="wp-row aprow" data-div="${H.esc(r.k)}" data-light="${r.gtd ? 'amber' : 'green'}"><div class="wp-rh"><span class="dk" aria-hidden="true">${DIV25_EMOJI[r.k] || '🏢'}</span><div class="pr-n"><b>${H.esc(r.n)}</b><small>${H.num(H.mS(r.ebitda))} בחודש · חוב ${H.num(H.mS(r.debt))}</small></div>${r.debt > 0 ? `<em class="b${r.gtd ? ' warn' : ''}">${r.gtd ? '🔗 בערבות המטה' : '🚧 מגודרת'}</em>` : ''}</div>${acts(mine, btn)}</li>`; }).join('');
  const fin = A.filter(([a]) => ['bond', 'repayBond', 'rights', 'place', 'pledge', 'unpledge', 'buy', 'dividend'].includes(a.id)).map(([a, i]) => [['place', 'pledge'].includes(a.id) || (a.id === 'rights' && a.param === 'skip') ? { ...a, arm2125: true } : a, i,
    { bond: 'אג"ח של הקבוצה', repayBond: 'לפדות אג"ח', place: 'הקצאה למשקיעים', pledge: 'הלוואה כנגד המניות', unpledge: 'להחזיר את ההלוואה', buy: 'לקנות מניות', dividend: 'דיבידנד' }[a.id] || (a.param === 'take' ? 'הנפקת זכויות — לקחת חלק' : 'הנפקת זכויות — בלי לקחת'),
    { bond: `${H.mS(N5.bondUnit)} למטה`, repayBond: H.mS(N5.bondUnit), place: `${pct(N5.placePct)} ב־${pct(N5.place)} · השליטה יורדת`, pledge: `${H.mS(N5.pledgeUnit)} אליך · עד ${pct(N5.pledgeLtv)} מהמניות הממושכנות`, unpledge: H.mS(N5.pledgeUnit), buy: `${H.mS(N5.buyUnit)} מהמזומן שלך`, dividend: `${pct(N5.dividend)} מהמטה · החלק שלך אליך` }[a.id] || (a.param === 'take' ? `${pct(N5.rightsPct)} ב־${pct(N5.rights)} · מהמזומן שלך` : 'השליטה יורדת')]);
  return `${line}<div class="wp-gauges ap-g">${g}</div>${sec('החטיבות', table, 'חטיבה בערבות המטה לווה בזול — וכשהיא נופלת, המטה משלם. חטיבה מגודרת נופלת לבד.')}
    ${sec('להשקיע, לגדר, למכור', `<ul class="wp-rows aps">${dRows}</ul>`, 'מכירת חטיבה מבקשת לחיצה שנייה: אי אפשר לבטל אותה.')}
    ${sec('מימון ושליטה', acts(fin, btn), '💡 = מה שהמנטור היה בוחר עכשיו. הקצאה, הנפקה בלי לקחת חלק והלוואה כנגד המניות מבקשות לחיצה שנייה: הן מקטינות שליטה או מוסיפות סיכון.')}`;
}

/** panel body by its id (null = not one of the five) */
export function panelHtml(H, P, D, btn) {
  if (!P) return null; const d = D || {};
  if (P.id === 'lbo') return lboPanel(H, P, d.lbo, btn);
  if (P.id === 'capture') return capturePanel(H, P, d.capture, btn);
  if (P.id === 'carry') return carryPanel(H, P, d.carry, btn);
  if (P.id === 'public') return publicPanel(H, P, d.public, btn);
  if (P.id === 'apex') return apexPanel(H, P, d.apex, btn);
  return null;
}
export const PANEL_COLOR = Object.freeze({ lbo: '#065f46', capture: '#1d4ed8', carry: '#9a3412', public: '#115e59', apex: '#854d0e' });

/* ============================================================ two-tap actions: the words before the confirming tap */
/** does this action of these five worlds need a second tap (beyond ui.js WP_CONFIRM: sell, secondary, close, raise)? D = the panel data */
export function needsArm(a, D) {
  if (!a) return false; if (a.arm2125) return true; const k = D ? worldKey({ ...D, panel: D.panel || {} }) : null; if (!k) return false;
  if (k === 'lbo') return ['ipo', 'partial', 'recap', 'extend'].includes(a.id);
  if (k === 'capture') return a.id === 'build' || a.id === 'bundle';
  if (k === 'carry') return a.id === 'unwind';
  if (k === 'public') return ['prog', 'rule', 'priv', 'gfund'].includes(a.id);
  if (k === 'apex') return a.id === 'place' || a.id === 'pledge' || (a.id === 'rights' && a.param === 'skip');
  return false;
}
export function armText(a, D = {}, H = null) {
  const m = H ? H.mS : (x) => String(x); const lab = (a && a.label) || ''; const par = paren(lab); const k = worldKey({ ...D, panel: D.panel || {} }); if (!k) return null;
  const end = 'אי אפשר לבטל. לחיצה נוספת מאשרת.';
  if (k === 'lbo') {
    if (a.id === 'sell') return `${lab.replace(/\s*\(.*$/, '')}: מכירה לקונה במכפיל של היום${par ? ` — ${par} למשקיעים` : ''}, ומכל שקל מעבר לכסף שהם שמו ${pct(N1.carry)} אליך. ${end}`;
    if (a.id === 'ipo') return `${lab}: הנפקה בבורסה במכפיל גבוה ב־${N1.ipoUp}, פחות ${pct(N1.ipoFee)} עמלות — רק בשוק שורי או רגיל. ${end}`;
    if (a.id === 'secondary') return `${lab.replace(/\s*\(.*$/, '')}: קרן משנית קונה תמיד, גם בקריסה — אבל ב־${off(N1.sec)} הנחה. ${end}`;
    if (a.id === 'extend') return `${lab.replace(/\s*\(.*$/, '')}: הקרן מקבלת עוד ${mo(N1.ext)} — ${N1.extFee === 0.5 ? 'בחצי דמי ניהול' : `בדמי ניהול × ${N1.extFee}`}, ורק פעם אחת. ${end}`;
    if (a.id === 'partial') return `${lab.replace(/\s*\(.*$/, '')}: חצי מהחברה נמכר עכשיו${par ? ` (${par})` : ''}, והחצי השני נשאר בקרן. ${end}`;
    if (a.id === 'recap') return `${lab}: החברה לווה עד פי ${N1.recap} מהרווח ומחלקת את ההפרש למשקיעים — כסף שחוזר עכשיו, וחוב שעלול לעבור את התנאי במשבר. ${end}`;
  }
  if (k === 'capture') {
    if (a.id === 'build') { const bm = buildM(a); return `${lab.replace(/\s*\(.*$/, '')}: ${m(a.cost)} בסך הכול${bm ? `, ${m(Math.round(a.cost / bm))} בחודש מהמזומן שלך במשך ${mo(bm)} עד הפתיחה` : ', שיוצאים מהמזומן שלך בכל חודש עד הפתיחה'}, ורק אז המחיר באזור עולה פי ${x2(a.own)} (ובאזורים שליד פי ${x2(a.adj)}). אי אפשר לעצור. לחיצה נוספת מאשרת.`; }
    if (a.id === 'sell') return `${lab.replace(/\s*\(.*$/, '')}: נמכר ב${par ? ` ${par}` : 'מחיר של היום'} — המחיר הזה נרשם כמחיר המכירה האחרון באזור, והמגרש כבר לא ירוויח ממה שתבנה. בעוד כמה חודשים מגיעים אליו תושבים. ${end}`;
    if (a.id === 'bundle') return `${lab}: שני המגרשים הזולים שלך נמכרים ליזם ב־${pct(N2.bundle)} מהמחיר, גם במיתון — ומחיר המכירה האחרון באזורים שלהם יורד ל־${pct(N2.bundle)}. ${end}`;
  }
  if (k === 'carry' && a.id === 'unwind') { const r = ((D.panel || {}).rows || []).find((x) => String(x.id) === String(a.param)); const q = /:\s*(\d+) מטען (.+?) \(/.exec(lab);
    const n = r ? +r.cargos : q ? +q[1] : 1; const c = r ? r.commodity : q ? q[2] : ''; const what = n === 1 ? `מטען ${c} אחד` : `${n} מטעני ${c}`;
    return `לסגור מוקדם: ${what}${par ? ` (${par})` : ''}: ${n === 1 ? 'המטען נמכר' : 'המטענים נמכרים'} במחיר של היום (פחות ${pct(1 - N3.unwind)}) והגידור בבורסה נסגר — הפער שנעלת לא יגיע. ${end}`; }
  if (k === 'public') {
    if (a.id === 'prog') return `${lab.replace(/\s*\(.*$/, '')}: ${m(a.yearly)} בשנה מהתקציב במשך ${mo(a.months)}, והצמיחה עולה ב־${pct1(a.growth)} רק ${mo(a.lag)} אחרי הסוף. אי אפשר לעצור. לחיצה נוספת מאשרת.`;
    if (a.id === 'rule') return a.param === 'on' ? `הכרזה על כלל: גירעון עד ${pct1(N4.ruleLim)} מהתוצר (${pct1(N4.escape)} במיתון). האמינות עולה ב־${N4.ruleUp}, ובכל חודש שהכלל נשמר — עוד קצת. אם הוא נשבר: ${sgN(-N4.ruleBreak)} והכלל נגמר. לחיצה נוספת מאשרת.` : `ביטול הכלל: האמינות יורדת ב־${N4.ruleOff} מיד, והריבית שהעולם דורש עולה. לחיצה נוספת מאשרת.`;
    if (a.id === 'priv') return `${lab.replace(/\s*\(.*$/, '')}: החוב יורד ב־${m(a.now)} עכשיו, והדיבידנד (${m(a.lostYearly)} בשנה) לא ייכנס יותר לתקציב. ${end}`;
    if (a.id === 'gfund') return `תוכנית הקרן העולמית ל־${mo(N4.gfM)}: הפער מעל הריבית בעולם עד ${pct1(N4.gfCap)} (החוב הקיים מתגלגל אליו לאט) והאמינות ${sgN(N4.gfCred)} — המסים לא יורדים, הקצבאות לא עולות, ושביעות הרצון יורדת ב־${N4.gfSat}. אי אפשר לצאת באמצע. לחיצה נוספת מאשרת.`;
  }
  if (k === 'apex') {
    if (a.id === 'sell') return `${lab.replace(/\s*\(.*$/, '')}: ${par || 'הכסף'} נכנס למטה, והרווח של החטיבה יוצא מהקבוצה — וגם ממחיר המניה. ${end}`;
    if (a.id === 'place') return `הקצאה: ${pct(N5.placePct)} מניות חדשות למשקיעים ב־${pct(N5.place)} מהמחיר — כסף למטה, והשליטה שלך יורדת. ${end}`;
    if (a.id === 'rights') return `הנפקת זכויות בלי לקחת את החלק שלך: ${pct(N5.rightsPct)} מניות חדשות נמכרות לאחרים, והשליטה שלך יורדת. ${end}`;
    if (a.id === 'pledge') return `הלוואה כנגד המניות: ${m(N5.pledgeUnit)} אליך בריבית ${pct(N5.pledgeRate)}, ו${N5.pfMax === 0.5 ? 'חצי' : pct(N5.pfMax)} מהמניות שלך ממושכנות. אם המחיר יורד וההלוואה עוברת ${pct(N5.pledgeCall)} משוויין — הבנק מוכר מניות שלך, והמכירה מורידה את המחיר עוד. לחיצה נוספת מאשרת.`;
  }
  return null;
}

/* ============================================================ the HUD chip, the sheet box (engine values only) */
/** { key, v, goodUp, al, html, extra } for ui.js renderHUD */
export function chip(H, wi) {
  const k = worldKey(wi); if (!k) return null; const X = wi[k]; const T = (wi.panel && wi.panel.title) || '';
  if (k === 'lbo') return { key: 'dpi', v: X.dpi, goodUp: 1, al: `${T}: החזרת למשקיעים פי ${x2(X.dpi)} (היעד פי ${x2(X.dpiTarget)}), ${mo(X.monthsLeft)} עד סוף הקרן, ${X.companies} חברות בקרן, ${X.regimeLabel}${X.creditFreeze ? ', שוק האשראי סגור' : ''}`,
    html: `💼 <span class="hb-mf">החזרת </span>${H.num(`פי ${x2(X.dpi)}`)}<span class="hb-b"> · ${H.num(`${X.monthsLeft} ח׳ לסוף`)}</span>${X.breaches && (wi.panel.rows || []).some((r) => r.breach) ? ' ⚠️' : ''}`, extra: X.creditFreeze ? '<span class="hedge" title="שוק האשראי סגור">🧊</span>' : '' };
  if (k === 'capture') return { key: 'residents', v: X.residents, goodUp: 1, al: `${T}: ${nf(X.residents)} תושבים מתוך ${nf(X.resTarget)}, כיסוי החוב ${X.dscr >= 99 ? 'בלי אג"ח' : `פי ${x2(X.dscr)}`}, שביעות רצון ${nf(X.satisfaction)} מתוך 100, ${X.cycleLabel}`,
    html: `🏙️ ${H.num(nf(X.residents))}<span class="hb-mf"> תושבים</span><span class="hb-b"> · ${H.num(X.dscr >= 99 ? 'בלי אג"ח' : `כיסוי ×${x2(X.dscr)}`)}</span>${X.satisfaction < 50 && X.residents > 0 ? ' 😟' : ''}`, extra: X.salesFrozen ? '<span class="hedge" title="המכירות קפואות">🧊</span>' : '' };
  if (k === 'carry') return { key: 'clean', v: X.clean, goodUp: 1, al: `${T}: שווי ${H.mS(X.netWorth)}, ${nf(Math.min(X.clean, X.cleanTarget || 24))} מתוך ${nf(X.cleanTarget || 24)} חודשים בלי סגירה בכוח, קו האשראי ${H.mS(X.drawn)} מתוך ${H.mS(X.line)}${X.fxHedge ? ', הדולר מגודר' : ''}${X.squeeze ? ', מחסור בדולרים' : ''}`,
    html: `🚢 ${H.num(H.tiny ? H.tiny(X.netWorth) : H.mS(X.netWorth))}<span class="hb-b"> · ${H.num(`${Math.min(X.clean, X.cleanTarget || 24)}/${X.cleanTarget || 24} ח׳`)}</span>${X.line && X.drawn > 0.85 * X.line ? ' ⚠️' : ''}`, extra: X.fxHedge ? '<span class="hedge" title="הדולר מגודר">💵</span>' : '' };
  if (k === 'public') return { key: 'debtGdp', v: X.debtGdp, goodUp: -1, al: `${T}: חוב ${pct(X.debtGdp)} מהתוצר (היעד עד ${pct(X.debtTarget)}), דירוג ${X.rating}, תוצר לתושב פי ${x2(X.perRes)}, שביעות רצון ${nf(X.satisfaction)} מתוך 100, ${X.regimeLabel}`,
    html: `🏝️ <span class="hb-mf">חוב </span>${H.num(pct(X.debtGdp))}<span class="hb-b"> · ${H.num(X.rating)}</span>`, extra: X.rule ? '<span class="hedge" title="כלל פיסקלי פעיל">📜</span>' : '' };
  return { key: 'control', v: X.control, goodUp: 1, al: `${T}: שליטה ${pct1(X.control)} (היעד ${pct1(X.controlTarget)}), מניה ₪${x2(X.price)}, האחזקה שלך ${H.mS(X.stakeFair != null ? X.stakeFair : X.stakeValue)}${X.stakeFair != null ? ' בשוק רגיל' : ''}${X.pledgeLoan ? `, הלוואה כנגד המניות ${H.mS(X.pledgeLoan)}` : ''}`,
    html: `🗼 <span class="hb-mf">שליטה </span>${H.num(pct1(X.control))}<span class="hb-b"> · ${H.num(`₪${x2(X.price)}`)}</span>${X.control < (X.controlTarget || 0.501) ? ' ⚠️' : ''}`, extra: X.pledgeLoan ? '<span class="hedge" title="הלוואה כנגד המניות">🔗</span>' : '' };
}
export function box(H, wi) {
  const k = worldKey(wi); if (!k) return null; const X = wi[k]; const T = H.esc(wi.panel.title || 'לוח המפה');
  const btn = (ic) => `<div class="loans"><button data-act="world">${ic} ${T}</button></div>`;
  if (k === 'lbo') return `<div class="wbox"><div class="wl"><span>💼 ${T} · ${H.esc(X.regimeLabel)}</span><b>${H.num(`פי ${x2(X.dpi)}`)}</b></div><p class="note">חזר למשקיעים ${H.num(H.mS(X.distributed))} · עוד לא הושקע ${H.num(H.mS(X.dry))} · ${H.num(`${X.companies} חברות`)} · ${H.num(mo(X.monthsLeft))} עד סוף הקרן · דמי הצלחה לך ${H.num(H.mS(X.carryPaid))}${X.forced ? ` · <b class="neg">${H.num(String(X.forced))} מכירות כפויות</b>` : ''}.</p>${btn('💼')}</div>`;
  if (k === 'capture') return `<div class="wbox"><div class="wl"><span>🏙️ ${T} · ${H.esc(X.cycleLabel)}</span><b>${H.num(`${nf(X.residents)} תושבים`)}</b></div><p class="note">${H.num(`${X.plotsHeld} מגרשים`)} אצלך · קרקע ${H.num(H.mS(X.land))} · אג"ח ${H.num(H.mS(X.bonds))} · כיסוי ${H.num(X.dscr >= 99 ? 'בלי אג"ח' : `פי ${x2(X.dscr)}`)} · שביעות רצון ${H.num(`${nf(X.satisfaction)} מתוך 100`)}.</p>${btn('🏙️')}</div>`;
  if (k === 'carry') return `<div class="wbox"><div class="wl"><span>🚢 ${T}</span><b>${H.num(H.mS(X.netWorth))}</b></div><p class="note">מטענים ${H.num(H.mS(X.book))} · קו ${H.num(H.mS(X.drawn))} מתוך ${H.num(H.mS(X.line))} · מחסנים ${H.num(`${X.tanksUsed}/${X.tanks}`)} · ${H.num(`${Math.min(X.clean, X.cleanTarget || 24)} מתוך ${X.cleanTarget || 24}`)} חודשים בלי אירוע${X.fxHedge ? ' · דולר מגודר' : ''}.</p>${btn('🚢')}</div>`;
  if (k === 'public') return `<div class="wbox"><div class="wl"><span>🏝️ ${T} · ${H.esc(X.island)}</span><b>${H.num(`חוב ${pct(X.debtGdp)}`)}</b></div><p class="note">דירוג ${H.num(X.rating)} · תוצר לתושב ${H.num(`פי ${x2(X.perRes)}`)} · שביעות רצון ${H.num(`${nf(X.satisfaction)} מתוך 100`)} · צמיחה ${H.num(sg(X.growth))} · ריבית ${H.num(pct1(X.rate))}${X.rule ? ' · כלל פיסקלי' : ''}.</p>${btn('🏝️')}</div>`;
  return `<div class="wbox"><div class="wl"><span>🗼 ${T} · ${H.esc(X.regimeLabel)}</span><b>${H.num(`שליטה ${pct1(X.control)}`)}</b></div><p class="note">מניה ${H.num(`₪${x2(X.price)}`)} · האחזקה ${H.num(H.mS(X.stakeFair != null ? X.stakeFair : X.stakeValue))}${X.stakeFair != null ? ` בשוק רגיל (היום ${H.num(H.mS(X.stakeValue))})` : ''} · מטה ${H.num(H.mS(X.hq))} · דירוג ${H.num(X.rating)}${X.pledgeLoan ? ` · הלוואה כנגד המניות ${H.num(H.mS(X.pledgeLoan))}` : ''}.</p>${btn('🗼')}</div>`;
}
/** the news kinds of the five worlds: icon, "bad" and "keep" (important: its own toast that stays) */
export const NEWS = Object.freeze({
  lbo: { ic: '💼', bad: /הפרה|עבר את התנאי|גבוה מפי|לקח|כפויה|בכוח|סוף חייה|דובי|קריסה/, keep: /לקח את החברה|סוף חייה|כפויה/, gold: /חזרו למשקיעים|שורי/ },
  capture: { ic: '🏙️', bad: /עוזבים|איטי/, keep: /עוזבים/, gold: /נפתח/ },
  carry: { ic: '🚢', bad: /ביטחונות|לא שילם|בכוח|מחסור|קיצץ/, keep: /לא שילם|בכוח/ },
  public: { ic: '🏝️', bad: /נשבר|מיתון/, keep: /נשבר/, gold: /מרכז/ },
  apex: { ic: '🗼', bad: /מושכים|קריאת ביטחונות|לא עמדה|יצא|מכר|יורד/, keep: /קריאת ביטחונות|לא עמדה|יצא/, gold: /עולה/ },
});
export { AMEN_IDS, ZONE_HE };
