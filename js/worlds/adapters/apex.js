// Rule adapter `apex` — w25 מגדל העולם, the finale (CATALOG-25 §1.4 w25, §2.2; docs/full-upgrade/worlds/w25-apex.md). A listed global group:
// divisions (light versions of the earlier worlds: hotels, a plant, a retail chain, an energy park, a bank, an insurer, a platform — the
// `holding` idea), the group's own share price (the `market.issuer` idea: EBITDA × the sector multiples × the regime − net debt, × board
// confidence), your stake and your CONTROL (votes ≥ 50.1 %), your personal loans secured by your own shares (the `portfolio.pledge` idea:
// a price drop → a margin call → shares sold → the price presses down — reflexive), group debt with guarantees (the `credit` idea: a
// guaranteed division that fails pulls HQ; a ring-fenced one defaults alone) and the bank division's depositors who run when the group's
// rating falls. Dollar earnings move with fx (the `multinational` idea). The distinct rule — control and reflexivity: fund growth by
// issuing shares (dilutes control), by group debt (contagion) or by pledging your shares (cheapest; the price feedback hits YOUR stake).
//
// Contract (DESIGN §4.2): a mech-contract object, all state in st.world.apex (V-adapter); pure, deterministic, no engine import; only
// + − × ÷ and Math.round / min / max / floor / abs. Fixed 'world' draws: init 4 (the regime · the partner's sealed exit month · the twins'
// sealed discord · the fx start), every payday 10 (the regime · fx · per division its shock (7) · an event target), 'W' landing 3.
export const ID = 'apex';
export const DRAWS = Object.freeze({ init: 4, month: 10, landing: Object.freeze({ W: 3 }) });
/** The divisions (TUNE): name (fictional), EBITDA a month (₪), growth a month, vol, sector multiple (× 12 months), debt, its home world. */
export const DIVS = Object.freeze([
  Object.freeze({ k: 'hotels', n: 'מלונות מפרץ הזהב', e: 18000000, g: 0.005, vol: 0.05, mult: 9, debt: 900000000, home: 'w5' }),
  Object.freeze({ k: 'plant', n: 'מפעלי רכס הפלדה', e: 21000000, g: 0.004, vol: 0.04, mult: 7, debt: 900000000, home: 'w6' }),
  Object.freeze({ k: 'retail', n: 'רשת שוק האלון', e: 15000000, g: 0.005, vol: 0.03, mult: 8, debt: 480000000, home: 'w7' }),
  Object.freeze({ k: 'energy', n: 'שדות רוח המדבר', e: 18000000, g: 0.005, vol: 0.02, mult: 11, debt: 1500000000, home: 'w9' }),
  Object.freeze({ k: 'bank', n: 'בנק הגבעה הירוקה', e: 24000000, g: 0.005, vol: 0.03, mult: 8, debt: 0, home: 'w14' }),
  Object.freeze({ k: 'insure', n: 'ביטוח חוף הצדפים', e: 15000000, g: 0.005, vol: 0.04, mult: 8, debt: 0, home: 'w18' }),
  Object.freeze({ k: 'platform', n: 'אפליקציית גל־נט', e: 6000000, g: 0.012, vol: 0.08, mult: 16, debt: 0, home: 'w15' }),
]);
export const REG = Object.freeze({ bull: Object.freeze({ label: 'שוק עולה', k: 1.1 }), normal: Object.freeze({ label: 'שוק רגיל', k: 1 }), bear: Object.freeze({ label: 'שוק יורד', k: 0.88 }) });
/** TUNE: shares, capex (₪ a step and its monthly EBITDA return after 6 months), bonds, pledge (LTV, call, rate), impact of selling, rights / placement prices. */
export const CP = Object.freeze({ shares: 1000000000, capex: 300000000, capRet: 0.022, capLag: 6, bondUnit: 500000000, bondRate: 0.055, pledgeLtv: 0.4, pledgeCall: 0.5, pledgeRate: 0.1, pledgeUnit: 200000000,
  impact: 1.5, ovh: 0.5, rights: 0.85, rightsPct: 0.1, place: 0.95, placePct: 0.05, divSale: 0.9, fence: 0.015, gtd: 0.005, runPct: 0.3, buyUnit: 200000000, hqFix: 5000000, conf0: 1, pfMax: 0.5 });
const r1000 = (x) => Math.round(x / 1000) * 1000;
const round3 = (x) => Math.round(x * 1000) / 1000;
const round4 = (x) => Math.round(x * 10000) / 10000;
const A = (st) => st.world.apex;
function fail(out, msg) { out.ok = false; out.error = msg; return false; }
function news(out, t) { out.news.push({ kind: 'apex', text: t }); }
const live = (S) => S.divs.filter((d) => !d.gone);
/** Enterprise value: Σ live divisions' EBITDA × 12 × multiple × the regime (or a given multiple k: 1 = a normal market; fx on the dollar half). */
export const ev = (S, k) => live(S).reduce((s, d) => s + d.e * 12 * DIVS[d.i].mult * (k || REG[S.reg].k) * (1 + (S.fx - 1) / 2), 0);
const divDebt = (S) => live(S).reduce((s, d) => s + d.debt, 0);
/** The share price: (EV − the group's net debt) × board confidence ÷ shares, floored at ₪0.1 (k: the price in a normal market, see stakeFair). */
export const price = (st, k) => { const S = A(st); return round3(Math.max(0.1, (ev(S, k) - divDebt(S) - S.hqDebt + S.hq) * S.conf / S.n)); };
/** Your stake, net of the personal loan secured by it (a pledge cannot inflate it). */
export const stakeGross = (st) => r1000(A(st).own * price(st));
export const stakeValue = (st) => Math.max(0, stakeGross(st) - A(st).pl);
/** The GOAL's stake: your shares at the price of a NORMAL market (the regime's multiple left out; confidence, debt and cash count), net of
 *  the pledge loan — a bull market does not make the goal, a bear market does not erase it; the bank's margin call still reads the market price. */
export const stakeFair = (st) => Math.max(0, r1000(A(st).own * price(st, 1)) - A(st).pl);
/** Your votes: your shares + a pact partner's (until the partner exits) ÷ all shares. */
export const control = (st) => { const S = A(st); return round4((S.own + (S.pact > 0 && S.pactOn ? S.pact : 0)) / S.n); };
const pledged = (st) => r1000(A(st).pf * stakeGross(st));
export const ltv = (st) => { const S = A(st); const v = pledged(st); return S.pl <= 0 ? 0 : v <= 0 ? 9 : round3(S.pl / v); };
const svcM = (S) => Math.round(S.hqDebt * CP.bondRate / 12 + live(S).reduce((s, d) => s + d.debt * (d.gtd ? CP.bondRate - CP.gtd : CP.bondRate + CP.fence) / 12, 0));
/** HQ liquidity coverage in months of the group's (guaranteed) debt service. */
const liqSvc = (S) => Math.round(S.hqDebt * CP.bondRate / 12 + live(S).reduce((s, d) => s + (d.gtd ? d.debt * (CP.bondRate - CP.gtd) / 12 : 0), 0));
export const liqMonths = (st) => { const S = A(st); const m = liqSvc(S); return m > 0 ? Math.round(S.hq / m * 100) / 100 : 99; };
/** The group's rating from leverage: net debt ÷ EBITDA a year. */
export const leverage = (S) => { const eb = live(S).reduce((s, d) => s + d.e * 12, 0); return eb > 0 ? round3((divDebt(S) + S.hqDebt - S.hq) / eb) : 99; };
const ratingOf = (S) => { const l = leverage(S); return l < 2 ? 'A' : l < 3.5 ? 'BBB' : l < 5 ? 'BB' : 'B'; };
function revalue(st) { for (const a of st.assets) if (a.op && a.op.ck === 'apex') { a.value = stakeGross(st); a.debt = A(st).pl; } }
function event(st, out, ctx, d, why) { const S = A(st); S.lastDef = st.stats.paydays || 1; S.defaults++; d.gone = true; d.def = true; ctx.lesson(st, out, 'pledge_loop'); news(out, ctx.mentorLine(st, 'default', { n: DIVS[d.i].n }) || `${DIVS[d.i].n} לא עמדה בחוב שלה${why ? ' (' + why + ')' : ''}: החטיבה עברה לנושים.`); }
/** Sell your shares at the price × (1 − impact × the share sold); the price itself drops by the same impact (the reflexive loop). */
function dump(st, sh, out, ctx, label) { const S = A(st); sh = Math.min(S.own, Math.max(0, Math.round(sh))); if (!sh) return 0; const k = 1 - CP.impact * sh / S.n; const got = r1000(sh * price(st) * k); S.own -= sh; S.pf = S.own > 0 ? Math.min(1, S.pf) : 0;
  S.conf = round3(Math.max(0.5, S.conf * (1 - CP.impact * sh / S.n * 2))); st.cash += got; ctx.cashFx(out, got, label); return got; }

export const apex = {
  id: ID, draws: DRAWS, uses: ['holding', 'market', 'portfolio', 'credit', 'multinational'],
  lessons: ['pledge_loop', 'control_cost'],
  mentorKeys: ['regime', 'call', 'default', 'run', 'pactExit', 'discord', 'offerAsk'],
  sealed: ['pending.wr', 'world.apex.exitAt', 'world.apex.discord'],

  init(st, w, ch, ctx) {
    const rs = []; for (let i = 0; i < DRAWS.init; i++) rs.push(ctx.draw(st)); // exactly 4 'world' draws at init, whoever plays
    const S0 = (ch && ch.start) || {}; const n = CP.shares;
    const divs = DIVS.map((d, i) => ({ i, e: d.e, debt: d.debt, gtd: !!S0.gtd, cap: [], gone: false, def: false, run: 0 }));
    st.world.apex = { divs, n, own: Math.round(n * (S0.own || 0.6)), pact: Math.round(n * (S0.pact || 0)), pactOn: (S0.pact || 0) > 0, exitAt: rs[1] < 0.5 ? Math.round(18 + 96 * rs[1]) : 999, twins: !!S0.twins, discord: round3(rs[2]),
      pf: S0.pf || 0, pl: 0, hq: S0.hq || 500000000, hqDebt: S0.hqDebt || 900000000, conf: CP.conf0, reg: rs[0] < 0.25 ? 'bull' : rs[0] < 0.8 ? 'normal' : 'bear', fx: round3(0.95 + 0.1 * rs[3]),
      lastDef: 0, defaults: 0, calls: 0, spirals: 0, issued: 0, sold: 0, runs: 0, short: -1, evR: 0.5, last: null };
    const S = A(st); if (S.pf > 0) S.pl = r1000(S.pf * stakeGross(st) * 0.35); st.cash += S.pl; revalue(st);
  },
  defaults(st) { const S = A(st); if (!S) return; if (!Array.isArray(S.divs)) S.divs = []; },

  monthly(st, out, ctx) {
    const S = A(st); const rs = []; for (let i = 0; i < DRAWS.month; i++) rs.push(ctx.draw(st)); // exactly 10 'world' draws every payday
    const old = S.reg; const u = rs[0];
    S.reg = old === 'bull' ? (u < 0.08 ? 'normal' : 'bull') : old === 'normal' ? (u < 0.06 ? 'bull' : u > 0.95 ? 'bear' : 'normal') : (u < 0.12 ? 'normal' : 'bear');
    if (S.reg !== old) news(out, ctx.mentorLine(st, 'regime', { label: REG[S.reg].label }) || `בשוק: ${REG[S.reg].label}.`);
    S.fx = round3(Math.max(0.8, Math.min(1.2, S.fx * (1 + 0.02 * (2 * rs[1] - 1))))); S.evR = round3(rs[9]);
    // 1. divisions: growth + their capex coming online + a shock; the bank's depositors run when the group's rating is BB or worse
    const bad = ['BB', 'B'].includes(ratingOf(S)); let hqIn = 0;
    for (const d of live(S)) { const D = DIVS[d.i]; const add = d.cap.filter((c) => c.at === st.month).reduce((s, c) => s + c.add, 0);
      d.e = Math.max(0, Math.round(d.e * (1 + D.g + D.vol * (2 * rs[2 + d.i] - 1) * 0.5 + (S.reg === 'bear' ? -0.004 : S.reg === 'bull' ? 0.002 : 0)) + add));
      if (D.k === 'bank' && bad) { d.run++; d.e = Math.round(d.e * (1 - CP.runPct / 3)); S.runs++; if (d.run === 1) news(out, ctx.mentorLine(st, 'run', {}) || 'הדירוג של הקבוצה ירד: מפקידים מושכים כסף מהבנק.'); } else if (D.k === 'bank') d.run = 0;
      const svc = Math.round(d.debt * (d.gtd ? CP.bondRate - CP.gtd : CP.bondRate + CP.fence) / 12); const free = Math.round(d.e * 0.5) - svc; // half of EBITDA goes up as a dividend to HQ
      if (free >= 0) hqIn += free; else if (d.gtd) hqIn += free; else if (d.e * 0.9 < svc || (D.k === 'bank' && d.run >= 3)) event(st, out, ctx, d, D.k === 'bank' ? 'ריצה על הבנק' : ''); else hqIn += 0; }
    // 2. HQ: division cash − its own bond interest − overhead; a guaranteed loss can empty it (contagion → a group default)
    S.hq += hqIn - Math.round(S.hqDebt * CP.bondRate / 12) - CP.hqFix;
    if (S.hq < 0) { const d = live(S).filter((x) => x.gtd).sort((a, b) => a.e - b.e)[0]; if (d) { S.hq += r1000(Math.max(0, ev({ ...S, divs: [d] }) - d.debt) * 0.6); event(st, out, ctx, d, 'ערבות של המטה'); } S.hq = Math.max(S.hq, -S.hqDebt); }
    // 3. personal: the pledge loan's interest from your cash; a margin call when the loan > 50 % of the pledged shares → shares are sold
    if (S.pl > 0) { const i = Math.round(S.pl * CP.pledgeRate / 12); st.cash -= i; ctx.cashFx(out, -i, 'ריבית על ההלוואה כנגד המניות'); }
    let g = 0; while (S.pl > 0 && ltv(st) > CP.pledgeCall && g++ < 10) { S.calls++; if (g === 1) { S.lastDef = st.stats.paydays || 1; ctx.lesson(st, out, 'pledge_loop'); news(out, ctx.mentorLine(st, 'call', {}) || 'קריאת ביטחונות: המניות שמשכנת שוות פחות מההלוואה. הבנק מוכר מניות שלך — והמחיר יורד עוד.'); }
      const need = S.pl - CP.pledgeLtv * pledged(st); const sh = Math.ceil(need / Math.max(0.1, price(st)) * 1.1); const got = dump(st, sh, out, ctx, 'מכירה בכוח של מניות ממושכנות'); const back = Math.min(S.pl, got); S.pl -= back; st.cash -= back; if (g >= 3) S.spirals++; }
    if (S.pactOn && st.month >= S.exitAt) { S.pactOn = false; news(out, ctx.mentorLine(st, 'pactExit', {}) || 'השותף שלך להסכם ההצבעה יצא: השליטה שלך ירדה.'); ctx.lesson(st, out, 'control_cost'); }
    if (S.twins && S.discord < 0.5 && st.month === Math.round(24 + 30 * S.discord)) { const sh = Math.round(S.own * 0.08); S.own -= sh; news(out, ctx.mentorLine(st, 'discord', {}) || 'אחד האחים לא הסכים ומכר חלק מהמניות שלו בבורסה.'); ctx.lesson(st, out, 'control_cost'); }
    // board confidence drifts back to 1 − the pledge overhang (the market prices a controlling holder's pledged shares: a forced seller in waiting)
    S.conf = round3(S.conf + (1 - CP.ovh * S.pl / Math.max(1, stakeGross(st)) - S.conf) * 0.05 + (S.short >= st.month ? -0.01 : 0));
    S.last = { hqIn, svc: svcM(S), price: price(st), ltv: ltv(st) }; revalue(st);
  },
  asset: { create(st, a, card) { a.op = JSON.parse(JSON.stringify(card.op)); a.value = stakeGross(st); a.debt = A(st).pl; }, cf() { return 0; } },
  market: {
    create(st, p) { const c = p.card; const S = A(st); const L = live(S); const d = L.length ? L[Math.floor(S.evR * L.length) % L.length] : null; p.d = d ? d.i : -1;
      if (c.mk === 'storm') { for (const x of L) x.e = Math.round(x.e * 0.9); S.reg = 'bear'; }
      if (c.mk === 'short') { S.conf = round3(S.conf * 0.88); S.short = st.month + 6; }
      if (c.mk === 'downgrade') S.conf = round3(S.conf * 0.95);
      if (c.mk === 'antitrust' && d) { S.hq += r1000(Math.max(0, ev({ ...S, divs: [d] }) - d.debt) * 0.8); d.gone = true; S.sold++; }
      if (c.mk === 'activist') S.conf = round3(Math.min(1.2, S.conf * 1.04));
      if (c.mk === 'boom') S.reg = 'bull';
      revalue(st); },
    describe(st, p, ev2) { ev2.data.apex = { mk: p.card.mk, division: p.d >= 0 ? DIVS[p.d].n : null }; },
  },
  tiles: {},
  act: {},
  actions(st, ctx) { return actionList(st, ctx); },
  indicators(st, ctx) { return indicatorsOf(st, ctx); },
  cityModels(st, out) { const S = A(st); for (const m of out) { const a = m.assetId && m.assetId[0] === 'a' ? st.assets.find((x) => 'a' + x.id === m.assetId) : null; if (!a || !a.op || a.op.ck !== 'apex') continue;
    m.floors = Math.max(1, Math.min(60, Math.round(price(st) * 5))); m.divisions = S.divs.map((d) => ({ i: d.i, k: DIVS[d.i].k, home: DIVS[d.i].home, gone: d.gone, gtd: d.gtd })); } },
  recapHint(st) { const S = A(st); if (!S) return null; if (S.calls) return 'בפעם הבאה: הלוואה כנגד המניות שלך זולה עד שהמחיר יורד — ואז הבנק מוכר אותן ומוריד את המחיר עוד. משאירים מרווח גדול.';
    if (S.defaults) return 'בפעם הבאה: חטיבה שנופלת מאפסת את השעון. ערבות מצילה אותה, אבל מעבירה את הסיכון למטה — צריך כסף בצד.'; if (control(st) < 0.501) return 'בפעם הבאה: כל הנפקה מדללת את השליטה. בהנפקת זכויות אפשר לשמור על החלק שלך — אם יש לך כסף משלך.'; return null; },
  goalValue(st, key) { if (key === 'stakeFair') return stakeFair(st); if (key === 'stakeValue') return stakeValue(st); if (key === 'control') return control(st); if (key === 'lastEvent:default') return A(st).lastDef || 0; if (key === 'liqMonths') return liqMonths(st); if (key === 'liquid') return Math.max(0, A(st).hq); if (key === 'fixedMonth') return svcM(A(st)); return 0; },
};

/* ---------------------------------------------------------------- 'W' — a division for sale (an acquisition) */
apex.tiles.W = {
  safe: 'pass',
  create(st, ctx) { const rs = [ctx.draw(st), ctx.draw(st), ctx.draw(st)]; // exactly 3 'world' draws on every W landing
    return { wr: rs, item: { q: round3(0.7 + 0.6 * rs[0]), k: round3(0.9 + 0.3 * rs[1]), size: Math.round(10000000 + 20000000 * rs[2]) } }; },
  describe(st, p, ev2, ctx) {
    const it = p.item; const S = A(st); const cost = r1000(it.size * 12 * 8 * it.k); ev2.tag = 'חברה למכירה'; ev2.mentor = ctx.mentorLine(st, 'offerAsk', {}) || 'מאיפה הכסף — ממך, מהמטה או מבעלי המניות?';
    ev2.title = 'חברה בתחום שלך למכירה'; ev2.text = `רווח תפעולי של ${ctx.fmtM(it.size)} בחודש, מחיר ${ctx.fmtM(cost)} (פי ${Math.round(8 * it.k * 10) / 10} מהרווח השנתי). תשלום ממזומן המטה, או בהנפקת מניות חדשות (מדלל את השליטה שלך).`;
    const nSh = Math.round(cost / Math.max(0.1, price(st)) / 0.95);
    ev2.options = [ctx.opt('cash', `לקנות ממזומן המטה (${ctx.fmtM(cost)})`, S.hq >= cost, { kind: 'buy', preview: { cash: 0, monthly: 0, months: 0, risk: 'האיכות מתבררת אחרי הקנייה' } }),
      ctx.opt('shares', `לקנות במניות חדשות (${Math.round(nSh / (S.n + nSh) * 1000) / 10}% מהחברה)`, true, { kind: 'buy', preview: { cash: 0, monthly: 0, months: 0, risk: 'השליטה שלך יורדת' } }),
      ctx.opt('pass', 'לוותר', true, { preview: { cash: 0, monthly: 0, months: 0, risk: null } })];
    ev2.data = { cost, ebitda: it.size, multiple: round3(8 * it.k), newShares: nSh, controlAfter: round4((S.own + (S.pactOn ? S.pact : 0)) / (S.n + nSh)) };
    ev2.forcePrimary = S.hq >= cost * 1.6 && it.k < 1.05 ? 'cash' : 'pass';
  },
  choose(st, p, o, params, out, ctx) {
    const S = A(st); const it = p.item; const cost = r1000(it.size * 12 * 8 * it.k);
    if (o.id === 'pass') { ctx.logDecision(st, 'חברה למכירה', 'ויתר'); return true; }
    if (o.id === 'cash') { if (S.hq < cost) return true; S.hq -= cost; } else { S.n += Math.round(cost / Math.max(0.1, price(st)) / 0.95); S.issued++; }
    const d = S.divs.find((x) => DIVS[x.i].k === 'retail') || S.divs[0]; d.e += Math.round(it.size * it.q); if (d.gone) { d.gone = false; d.def = false; }
    ctx.logDecision(st, 'חברה למכירה', o.id, 0); revalue(st); return true;
  },
  score(st, ev2) { return ev2.options.filter((o) => o.enabled).map((o) => ({ id: o.id, U: o.primary ? 1 : 0, flags: [], reasons: [] })); },
};

/* ---------------------------------------------------------------- between-roll actions (`Z`) and the panel */
apex.act = {
  capex(st, p, out) { const S = A(st); const d = S.divs.find((x) => String(x.i) === String(p) && !x.gone); if (!d) return fail(out, 'bad_param'); if (S.hq < CP.capex) return fail(out, 'אין מספיק מזומן במטה');
    S.hq -= CP.capex; d.cap.push({ at: st.month + CP.capLag, add: Math.round(CP.capex * CP.capRet * Math.min(1, 2 * DIVS[d.i].e / Math.max(1, d.e))) }); if (d.cap.length > 12) d.cap = d.cap.filter((c) => c.at >= st.month); out.toast = `השקעה ב${DIVS[d.i].n}: הרווח יעלה בעוד ${CP.capLag} חודשים.`; revalue(st); return true; },
  bond(st, p, out) { const S = A(st); if (leverage(S) > 5) return fail(out, 'הבנקים לא מלווים עוד'); S.hqDebt += CP.bondUnit; S.hq += CP.bondUnit; revalue(st); return true; },
  repayBond(st, p, out) { const S = A(st); const a = Math.min(S.hqDebt, CP.bondUnit); if (a <= 0 || S.hq < a) return fail(out, 'אין מספיק מזומן במטה'); S.hq -= a; S.hqDebt -= a; revalue(st); return true; },
  rights(st, p, out, ctx) { const S = A(st); const take = String(p) === 'take'; const nNew = Math.round(S.n * CP.rightsPct); const px = round3(price(st) * CP.rights); const mine = Math.round(nNew * S.own / S.n); const pay = r1000(mine * px);
    if (take && st.cash < pay) return fail(out, 'אין לך מספיק מזומן לחלק שלך'); S.hq += r1000(nNew * px); S.n += nNew; S.issued++; if (take) { st.cash -= pay; S.own += mine; ctx.cashFx(out, -pay, 'הנפקת זכויות: החלק שלך'); } else ctx.lesson(st, out, 'control_cost'); revalue(st); return true; },
  place(st, p, out, ctx) { const S = A(st); const nNew = Math.round(S.n * CP.placePct); S.hq += r1000(nNew * price(st) * CP.place); S.n += nNew; S.issued++; ctx.lesson(st, out, 'control_cost'); revalue(st); return true; },
  pledge(st, p, out, ctx) { const S = A(st); S.pf = CP.pfMax; const room = r1000(CP.pledgeLtv * pledged(st) - S.pl); if (room < CP.pledgeUnit) return fail(out, 'אין עוד מרווח במניות'); S.pl += CP.pledgeUnit; st.cash += CP.pledgeUnit; ctx.cashFx(out, CP.pledgeUnit, 'הלוואה כנגד המניות'); revalue(st); return true; },
  unpledge(st, p, out, ctx) { const S = A(st); const a = Math.min(S.pl, CP.pledgeUnit); if (a <= 0 || st.cash < a) return fail(out, 'אין מספיק מזומן'); S.pl -= a; st.cash -= a; ctx.cashFx(out, -a, 'החזר ההלוואה כנגד המניות'); if (S.pl <= 0) S.pf = 0; revalue(st); return true; },
  buy(st, p, out, ctx) { const S = A(st); const a = CP.buyUnit; if (st.cash < a) return fail(out, 'אין מספיק מזומן'); const sh = Math.round(a / (price(st) * (1 + CP.impact * a / price(st) / S.n))); S.own += sh; st.cash -= a; ctx.cashFx(out, -a, 'קנייה של מניות הקבוצה'); revalue(st); return true; },
  sell(st, p, out) { const S = A(st); const d = S.divs.find((x) => String(x.i) === String(p) && !x.gone); if (!d) return fail(out, 'bad_param'); S.hq += r1000(Math.max(0, ev({ ...S, divs: [d] }) - d.debt) * CP.divSale); d.gone = true; S.sold++; revalue(st); return true; },
  fence(st, p, out) { const S = A(st); const d = S.divs.find((x) => String(x.i) === String(p) && !x.gone); if (!d || d.debt <= 0) return fail(out, 'bad_param'); d.gtd = !d.gtd; revalue(st); return true; },
  dividend(st, p, out, ctx) { const S = A(st); const a = r1000(Math.min(S.hq * 0.2, 200000000)); if (a <= 0) return fail(out, 'אין מזומן במטה'); S.hq -= a; const mine = r1000(a * S.own / S.n); st.cash += mine; ctx.cashFx(out, mine, 'דיבידנד מהקבוצה'); revalue(st); return true; },
};
/** The guide's plan (public data only): capex into the division with the best return while HQ keeps 12+ months of cover; a little group debt
 *  while leverage < 3; guarantee the weak, fence the strong; dividends to buy your own shares (control + stake; with a pact partner until you
 *  own 51.5 % yourself); a small pledge only to buy control, repaid once safe; never placements below control; sell a division when cover < 6. */
function plan(st) { const S = A(st); const t = []; const lq = liqMonths(st); const lev = leverage(S); const c = control(st); const L = live(S);
  const gain = (d) => DIVS[d.i].mult * Math.min(1, 2 * DIVS[d.i].e / Math.max(1, d.e)); const best = L.filter((d) => d.cap.filter((x) => x.at > st.month).length < 2).sort((a, b) => gain(b) - gain(a))[0];
  const lsv = liqSvc(S); if (best && S.hq - CP.capex >= lsv * 13 && lev < 4) t.push(['capex', String(best.i)]);
  if (lev < 3.2 && lq >= 12 && S.hq < CP.capex * 2 && S.reg !== 'bear') t.push(['bond', null]);
  if (lq < 12 && S.hq >= CP.bondUnit * 1.2 && S.hqDebt > 0) t.push(['repayBond', null]);
  for (const d of L) { const weak = d.e * 0.5 < d.debt * CP.bondRate / 12 * 1.5; if (weak !== d.gtd && d.debt > 0) t.push(['fence', String(d.i)]); }
  if (S.hq > lsv * 24 + CP.capex && st.month % 6 === 0) t.push(['dividend', null]);
  const need = c < 0.53 || (S.pactOn && S.own / S.n < 0.515); // a partner's votes are borrowed: with a pact, own 51.5 % yourself
  if (need && st.cash >= CP.buyUnit) t.push(['buy', null]); else if (st.cash >= CP.buyUnit * 2 && S.pl <= 0) t.push(['buy', null]);
  if (!need && S.pl > 0 && st.cash >= Math.min(S.pl, CP.pledgeUnit) && (ltv(st) > 0.3 || st.cash >= CP.pledgeUnit * 2)) t.push(['unpledge', null]);
  if (need && st.cash < CP.buyUnit && (c < 0.505 || S.pactOn) && S.pl + CP.pledgeUnit <= 0.125 * CP.pfMax * stakeGross(st) && S.reg !== 'bear') t.push(['pledge', null]);
  if (lq < 6 && L.length > 3) { const d = L.slice().sort((a, b) => a.e - b.e)[0]; t.push(['sell', String(d.i)]); }
  return t; }
function actionList(st, ctx) {
  const S = A(st); const out = []; const pl = plan(st); const sug = (id, p) => pl.some((x) => x[0] === id && String(x[1]) === String(p == null ? null : p));
  for (const d of live(S)) { out.push({ id: 'capex', param: String(d.i), label: `להשקיע ${ctx.fmtM(CP.capex)} ב${DIVS[d.i].n}`, enabled: S.hq >= CP.capex, suggested: sug('capex', d.i), division: d.i, ret: CP.capRet });
    out.push({ id: 'fence', param: String(d.i), label: d.gtd ? `לגדר את ${DIVS[d.i].n} (בלי ערבות המטה, ריבית יקרה יותר)` : `לתת ערבות מטה ל${DIVS[d.i].n} (ריבית זולה, הסיכון עובר למטה)`, enabled: d.debt > 0, suggested: sug('fence', d.i), division: d.i, gtd: d.gtd });
    out.push({ id: 'sell', param: String(d.i), label: `למכור את ${DIVS[d.i].n} (${ctx.fmtM(r1000(Math.max(0, ev({ ...S, divs: [d] }) - d.debt) * CP.divSale))} למטה)`, enabled: live(S).length > 1, suggested: sug('sell', d.i), division: d.i }); }
  out.push({ id: 'bond', param: null, label: `אג"ח של הקבוצה (${ctx.fmtM(CP.bondUnit)})`, enabled: leverage(S) <= 5, suggested: sug('bond', null) });
  out.push({ id: 'repayBond', param: null, label: `לפדות אג"ח (${ctx.fmtM(CP.bondUnit)})`, enabled: S.hqDebt > 0 && S.hq >= Math.min(S.hqDebt, CP.bondUnit), suggested: sug('repayBond', null) });
  out.push({ id: 'rights', param: 'take', label: `הנפקת זכויות ${CP.rightsPct * 100}% ב־${CP.rights * 100}% מהמחיר — לקחת את החלק שלך`, enabled: true, suggested: false });
  out.push({ id: 'rights', param: 'skip', label: 'הנפקת זכויות — בלי לקחת את החלק שלך (השליטה יורדת)', enabled: true, suggested: false });
  out.push({ id: 'place', param: null, label: `הקצאה של ${CP.placePct * 100}% למשקיעים (השליטה יורדת)`, enabled: true, suggested: false });
  out.push({ id: 'pledge', param: null, label: `הלוואה אישית כנגד המניות (${ctx.fmtM(CP.pledgeUnit)})`, enabled: true, suggested: sug('pledge', null) });
  out.push({ id: 'unpledge', param: null, label: 'להחזיר הלוואה כנגד המניות', enabled: S.pl > 0, suggested: sug('unpledge', null) });
  out.push({ id: 'buy', param: null, label: `לקנות מניות של הקבוצה (${ctx.fmtM(CP.buyUnit)})`, enabled: st.cash >= CP.buyUnit, suggested: sug('buy', null) });
  out.push({ id: 'dividend', param: null, label: 'דיבידנד מהמטה (החלק שלך אליך)', enabled: S.hq > 0, suggested: sug('dividend', null) });
  return out;
}
function indicatorsOf(st, ctx) {
  const S = A(st); const goal = ((ctx.world(st).goal || {}).of || []); const g = (k) => (goal.find((x) => x.key === k) || {}).target || 0; const gD = goal.find((x) => x.type === 'noDefault') || {};
  const clean = S.lastDef ? Math.max(0, (st.stats.paydays || 0) - S.lastDef) : (st.stats.paydays || 0);
  return {
    apex: { price: price(st), shares: S.n, own: S.own, stakeValue: stakeValue(st), stakeFair: stakeFair(st), stakeTarget: g('stakeFair'), control: control(st), controlTarget: g('control'), pactOn: S.pactOn, pact: S.pact, hq: S.hq, hqDebt: S.hqDebt,
      liqMonths: liqMonths(st), leverage: leverage(S), rating: ratingOf(S), pledgeLoan: S.pl, ltv: ltv(st), call: CP.pledgeCall, conf: S.conf, regime: S.reg, regimeLabel: REG[S.reg].label, fx: S.fx,
      clean, cleanTarget: gD.months || 0, defaults: S.defaults, calls: S.calls, spirals: S.spirals, issued: S.issued, sold: S.sold, runs: S.runs, last: S.last },
    panel: { id: 'apex', title: 'המגדל', gauges: [{ id: 'stake', label: 'שווי האחזקה שלך (במחיר של שוק רגיל)', value: stakeFair(st), ref: g('stakeFair'), unit: '₪', market: stakeValue(st) }, { id: 'control', label: 'שליטה', value: control(st), ref: g('control') },
      { id: 'ltv', label: 'הלוואה מול המניות הממושכנות', value: ltv(st), ref: CP.pledgeCall, cmp: 'le' }, { id: 'liq', label: 'כיסוי נזילות במטה (חודשים)', value: Math.min(liqMonths(st), 99), ref: 12 }],
      rows: S.divs.map((d) => ({ id: d.i, n: DIVS[d.i].n, k: DIVS[d.i].k, home: DIVS[d.i].home, ebitda: d.e, debt: d.debt, gtd: d.gtd, gone: d.gone, def: d.def })), actions: actionList(st, ctx) },
  };
}
export default apex;
