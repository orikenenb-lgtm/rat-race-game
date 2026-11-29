// Rule adapter `carry` — w23 בית המסחר העולמי (CATALOG-25 §1.4 w23, §2.2; docs/full-upgrade/worlds/w23-carry.md). A physical trading
// house: buy a cargo at spot, keep it in a tank, finance it on the bank line and sell it forward. The curve (the `market.curve` idea: spot +
// 3 / 6 / 12-month forwards per commodity, shaped by its supply regime — glut = deep contango, tight = backwardation) decides the locked
// spread. Three earlier risks meet in one position: the exchange hedge pays variation margin every payday (the `portfolio` margin idea — a
// price spike drains cash while the cargo sits in the tank), the buyer of an offtake may not pay (the `credit.counterparty` idea: a sealed
// PD behind a public rating; a letter of credit covers it for a fee), and the line is cut in a funding squeeze; the cargo is priced in
// dollars (the `multinational` fx idea: hedge it or carry it). Capacity is won in a tender against rival houses (the `auction` idea).
// Net worth = cash + the cargos at today's spot (in ₪) − the line drawn. A forced close or a buyer who does not pay is a 'margin' event.
//
// Contract (DESIGN §4.2): a mech-contract object, all state in st.world.carry (V-adapter); pure, deterministic, no engine import; only
// + − × ÷ and Math.round / min / max / floor / abs. Fixed 'world' draws: init 9 (4 regimes · the fx start · 4 sealed buyer PDs … see init),
// every payday 11 (per commodity: the regime and the price · the fx · the event target · the buyers' payment), 'W' landing 3.
export const ID = 'carry';
export const COM = Object.freeze([
  Object.freeze({ n: 'נפט גולמי', vol: 0.05 }), Object.freeze({ n: 'נחושת', vol: 0.04 }), Object.freeze({ n: 'חיטה', vol: 0.06 }), Object.freeze({ n: 'גז נוזלי', vol: 0.07 }),
]);
/** Fictional buyers (validator: no real company names). r = the public rating; the PD behind it is sealed. */
export const BUYERS = Object.freeze(['מספנות צוקית', 'אגם סחר', 'גלי הצפון', 'נמלי ארגמן', 'קבוצת תבור־ים', 'מטילי אופק', 'שיבולי הגליל', 'פלדות רמון']);
export const RATING = Object.freeze({ A: Object.freeze([0.01, 0.03]), B: Object.freeze([0.04, 0.09]), C: Object.freeze([0.12, 0.24]) });
export const DRAWS = Object.freeze({ init: 9, month: 11, landing: Object.freeze({ W: 3 }) });
/** Regimes (TUNE): the monthly contango slope, the spot drift, the chance to leave it each payday. */
export const RG = Object.freeze({
  glut: Object.freeze({ label: 'עודף היצע', slope: 0.024, drift: -0.006 }), normal: Object.freeze({ label: 'שוק מאוזן', slope: 0.012, drift: 0 }), tight: Object.freeze({ label: 'מחסור', slope: -0.012, drift: 0.012 }),
});
/** TUNE: cargo size (USD M at price 100), the haircut, storage, charter, own-tank fixed cost, fees, the line, fx, LC, offtake premium. */
export const CP = Object.freeze({ cargo: 25, hair: 0.2, store: 0.0025, charter: 0.004, ownFix: 0.001, fee: 0.003, rate: 0.05, fxh: 0.0008, fx0: 3.7, fxDrift: -0.002, fxVol: 0.015,
  lc: 0.012, fire: 0.88, cpFire: 0.9, shock: 0.15, cover: 0.2, cut: 0.6, cutM: 4, tankPrice: 0.12, rentCap: 160, lot: 4, buffer: 0.1, room: 0.85, minNet: 0.002 });
export const TENORS = Object.freeze([3, 6, 12]);
const r1000 = (x) => Math.round(x / 1000) * 1000;
const round3 = (x) => Math.round(x * 1000) / 1000;
const round4 = (x) => Math.round(x * 10000) / 10000;
const L = (st) => st.world.carry;
function fail(out, msg) { out.ok = false; out.error = msg; return false; }
function news(out, t) { out.news.push({ kind: 'carry', text: t }); }
/** The forward for tenor t (months) of commodity c: concave in t, so the short tenors earn more a month but must be rolled. */
export const fwd = (S, c, t) => round4(S.px[c] * (1 + RG[S.rg[c]].slope * t * (1 - t / 30)));
const shek = (S, usd, fxL) => r1000(usd * (fxL || S.fx) * 1000000);
const cargoUsd = (S, c) => S.px[c] * CP.cargo / 100;
const tanks = (S) => S.own + S.rent;
const used = (S) => S.pos.reduce((s, p) => s + p.n, 0);
/** One position's mark in ₪: the cargo at spot (exchange hedge: the margin is already in cash) or the offtake's contract price. */
const markOf = (S, p) => shek(S, p.n * (p.cp >= 0 ? S.px[p.c] + (p.f0 - S.px[p.c]) * (p.t - Math.max(0, p.left)) / p.t : S.px[p.c]) * CP.cargo / 100, p.fxL);
export const bookValue = (st) => L(st).pos.reduce((s, p) => s + markOf(L(st), p), 0);
export const exposure = (st) => L(st).pos.reduce((s, p) => s + shek(L(st), p.n * cargoUsd(L(st), p.c)), 0);
/** The line: a multiple of last payday's equity, cut in a squeeze. */
export const lineLimit = (st) => { const S = L(st); return r1000(Math.max(0, S.eq) * S.mult * (S.cutTo >= st.month ? CP.cut : 1)); };
const rateOf = (S) => round4(S.base + S.spr);
/** The net carry a month of a new cargo at tenor t, as a share of its value: the locked spread − storage − funding − fx hedge − the fee spread over t. */
export function netCarry(S, c, t, tank = 'rent') { const f = fwd(S, c, t); const gross = (f / S.px[c] - 1) / t; void tank;
  return round4(gross - CP.store - (1 - CP.hair) * rateOf(S) / 12 - (S.fxh ? CP.fxh : 0) - CP.fee / t); }
const lastPd = (st) => st.stats.paydays || 0;
function revalue(st) { for (const a of st.assets) if (a.op && a.op.ck === 'carry') { a.value = bookValue(st); a.debt = L(st).drawn; } }
function event(st, out, ctx, why) { const S = L(st); S.lastEvt = lastPd(st) || 1; S.events++; ctx.lesson(st, out, why === 'cp' ? 'counterparty' : 'carry_trade'); }
/** Close a position: sell the cargo (spot × k) or collect from the buyer; repay its line share. */
function close(st, p, out, ctx, k, why) { const S = L(st); let got;
  if (p.cp >= 0 && why !== 'force') { got = shek(S, p.n * p.f0 * CP.cargo / 100, p.fxL); }
  else got = shek(S, p.n * S.px[p.c] * CP.cargo / 100 * k, p.fxL);
  const back = Math.min(p.d, S.drawn); S.drawn -= back; const net = got - back; st.cash += net; ctx.cashFx(out, net, why === 'force' ? 'סגירה בכוח של מטען' : 'מטען נמסר');
  S.pos = S.pos.filter((x) => x !== p); S.closed++; S.pnl += got - p.cost; revalue(st); return got; }

export const carry = {
  id: ID, draws: DRAWS, uses: ['market', 'portfolio', 'credit', 'multinational', 'auction'],
  lessons: ['carry_trade', 'counterparty'],
  mentorKeys: ['regime', 'margin', 'forced', 'cpDefault', 'cut', 'offerAsk'],
  sealed: ['pending.wr', 'world.carry.pd'],

  init(st, w, ch, ctx) {
    const rs = []; for (let i = 0; i < DRAWS.init; i++) rs.push(ctx.draw(st)); // exactly 9 'world' draws at init, whoever plays
    const S0 = (ch && ch.start) || {};
    const rg = [0, 1, 2, 3].map((c) => (rs[c] < 0.4 ? 'glut' : rs[c] < 0.85 ? 'normal' : 'tight'));
    const rt = ['A', 'A', 'B', 'B', 'B', 'C', 'C', 'C']; const pd = BUYERS.map((b, i) => { const R = RATING[rt[i]]; const u = rs[5 + (i % 4)]; return round3(R[0] + (R[1] - R[0]) * ((u * (i + 3)) % 1)); });
    st.world.carry = { px: [100, 100, 100, 100], rg, fx: round4(CP.fx0 * (0.97 + 0.06 * rs[4])), pos: [], own: S0.own || 0, rent: S0.rent || 0, mult: S0.mult || 4, spr: S0.spr || 0.01, base: CP.rate,
      drawn: 0, eq: (ch && ch.cash) || 0, cutTo: -1, fxh: false, rt, pd, frozen: -1, nid: 1, evR: 0.5, cpU: 0.5, lastEvt: 0, events: 0, forced: 0, defaults: 0, calls: 0, closed: 0, pnl: 0, won: 0, last: null, canal: -1 };
  },
  defaults(st) { const S = L(st); if (!S) return; if (!Array.isArray(S.pos)) S.pos = []; },

  monthly(st, out, ctx) {
    const S = L(st); const rs = []; for (let i = 0; i < DRAWS.month; i++) rs.push(ctx.draw(st)); // exactly 11 'world' draws every payday
    // 1. the curve: each commodity's regime moves, then its spot (a jump when it turns tight)
    for (let c = 0; c < 4; c++) { const old = S.rg[c]; const u = rs[2 * c]; S.rg[c] = old === 'glut' ? (u < 0.08 ? 'normal' : 'glut') : old === 'normal' ? (u < 0.07 ? 'glut' : u > 0.9 ? 'tight' : 'normal') : (u < 0.2 ? 'normal' : 'tight');
      const jump = S.rg[c] === 'tight' && old !== 'tight' ? CP.shock : 0; S.px[c] = round3(Math.max(40, Math.min(250, S.px[c] * (1 + RG[S.rg[c]].drift + jump + COM[c].vol * (2 * rs[2 * c + 1] - 1)))));
      if (S.rg[c] !== old) news(out, ctx.mentorLine(st, 'regime', { n: COM[c].n, label: RG[S.rg[c]].label }) || `${COM[c].n}: ${RG[S.rg[c]].label}.`); }
    S.fx = round4(Math.max(2.8, Math.min(4.8, S.fx * (1 + CP.fxDrift + CP.fxVol * (2 * rs[8] - 1))))); S.evR = round3(rs[9]); S.cpU = round3(rs[10]);
    // 2. each position: storage + interest + fx hedge; the exchange hedge settles its variation margin; a position due is delivered
    let costs = 0, vm = 0; const due = [];
    for (const p of S.pos) { const v = shek(S, p.n * cargoUsd(S, p.c)); costs += Math.round(v * CP.store + (p.fxL ? v * CP.fxh : 0)); p.left--;
      if (p.cp < 0) { const mk = fwd(S, p.c, Math.max(0, p.left)); const d = Math.round((p.mk - mk) * p.n * CP.cargo / 100 * (p.fxL || S.fx) * 1000000); vm += d; p.mk = mk; }
      if (p.left <= 0) due.push(p); }
    const interest = Math.round(S.drawn * rateOf(S) / 12); const fixed = Math.round(S.own * shek(S, CP.cargo) * CP.ownFix + S.rent * shek(S, CP.cargo) * CP.charter * (S.canal >= st.month ? 2 : 1));
    const net = vm - costs - interest - fixed; if (net !== 0) ctx.cashFx(out, net, vm < 0 ? 'ביטחונות על הגידור, אחסון וריבית' : 'אחסון, ריבית וביטחונות'); st.cash += net; if (vm < -50000000) { S.calls++; news(out, ctx.mentorLine(st, 'margin', { amt: ctx.fmtM(-vm) }) || `קריאת ביטחונות: ${ctx.fmtM(-vm)} על הגידור.`); }
    for (const p of due) { if (p.cp >= 0 && !p.lc && (S.cpU < S.pd[p.cp] || S.frozen === p.cp)) { S.defaults++; event(st, out, ctx, 'cp'); news(out, ctx.mentorLine(st, 'cpDefault', { b: BUYERS[p.cp] }) || `${BUYERS[p.cp]} לא שילם: המטען נמכר בשוק בהנחה.`); p.cp = -1; close(st, p, out, ctx, CP.cpFire, 'force'); }
      else close(st, p, out, ctx, 1, 'due'); }
    // 3. the line: equity at this payday sets next month's limit; over the limit (a squeeze) or cash < 0 → forced closes
    revalue(st); S.eq = ctx.netWorth(st); let g = 0;
    while ((st.cash < 0 || S.drawn > lineLimit(st)) && S.pos.length && g++ < 40) { const p = S.pos.slice().sort((a, b) => markOf(S, b) - markOf(S, a))[0]; S.forced++; close(st, p, out, ctx, CP.fire, 'force'); if (g === 1) { event(st, out, ctx, 'margin'); S.mult = Math.max(2, round3(S.mult * 0.7)); news(out, ctx.mentorLine(st, 'forced', {}) || 'אין מספיק מזומן לביטחונות או שהבנק קיצץ את הקו: מטענים נמכרו בכוח.'); } }
    S.last = { vm, costs, interest, fixed }; revalue(st);
  },
  asset: { create(st, a, card) { a.op = JSON.parse(JSON.stringify(card.op)); a.value = bookValue(st); a.debt = L(st).drawn; }, cf() { return 0; } },
  market: {
    create(st, p) { const c = p.card; const S = L(st); const k = Math.floor(S.evR * 4) % 4; p.c = k;
      if (c.mk === 'canal') S.canal = st.month + 3;
      if (c.mk === 'sanctions') { const open = S.pos.filter((x) => x.cp >= 0); p.b = open.length ? open[Math.floor(S.evR * open.length) % open.length].cp : Math.floor(S.evR * 8) % 8; S.frozen = p.b; }
      if (c.mk === 'glut') { S.rg[k] = 'glut'; }
      if (c.mk === 'shock') { p.size = round3(0.12 + 0.2 * S.cpU); S.rg[k] = 'tight'; S.px[k] = round3(Math.min(250, S.px[k] * (1 + p.size))); }
      if (c.mk === 'fraud') { const cs = [5, 6, 7]; p.b = cs[Math.floor(S.evR * 3) % 3]; for (const x of S.pos) if (x.cp === p.b && !x.lc) x.left = Math.min(x.left, 1); S.pd = S.pd.map((v, i) => (i === p.b ? 1 : v)); }
      if (c.mk === 'squeeze') { S.cutTo = st.month + CP.cutM; S.fx = round4(Math.min(4.8, S.fx * 1.05)); }
      if (c.mk === 'rateUp') S.base = round4(Math.min(0.09, S.base + 0.01));
      if (c.mk === 'rateDown') S.base = round4(Math.max(0.02, S.base - 0.01));
      revalue(st); },
    describe(st, p, ev) { ev.data.carry = { mk: p.card.mk, commodity: COM[p.c].n, buyer: p.b != null ? BUYERS[p.b] : null, jump: p.size || null }; },
  },
  tiles: {},
  act: {},
  actions(st, ctx) { return actionList(st, ctx); },
  indicators(st, ctx) { return indicatorsOf(st, ctx); },
  cityModels(st, out) { const S = L(st); for (const m of out) { const a = m.assetId && m.assetId[0] === 'a' ? st.assets.find((x) => 'a' + x.id === m.assetId) : null; if (!a || !a.op || a.op.ck !== 'carry') continue;
    m.ships = S.pos.map((p) => ({ id: p.id, c: p.c, n: p.n, left: p.left, offtake: p.cp >= 0 })); m.tanks = tanks(S); m.curves = [0, 1, 2, 3].map((c) => ({ c, regime: S.rg[c], spot: S.px[c], f3: fwd(S, c, 3), f6: fwd(S, c, 6), f12: fwd(S, c, 12) })); } },
  recapHint(st) { const S = L(st); if (!S) return null; if (S.forced) return 'בפעם הבאה: גידור שעובד עדיין דורש מזומן לביטחונות. משאירים כרית — אחרת קפיצת מחיר אחת מוכרת לך מטענים בכוח.';
    if (S.defaults) return 'בפעם הבאה: פרמיה גבוהה מקונה בדירוג נמוך היא לא מתנה. מכתב אשראי עולה מעט ומכסה את מי שלא משלם.'; if (S.closed <= 3) return 'בפעם הבאה: כסף שיושב בקופה לא מרוויח. כשהעקומה בעודף היצע, הפער בין היום למחר משלם על האחסון והמימון.'; return null; },
  goalValue(st, key) { const S = L(st); if (key === 'lastEvent:margin') return S.lastEvt || 0; if (key === 'book') return bookValue(st); return 0; },
};

/* ---------------------------------------------------------------- 'W' — an offtake offer or a storage tender */
carry.tiles.W = {
  safe: 'pass',
  create(st, ctx) { const rs = [ctx.draw(st), ctx.draw(st), ctx.draw(st)]; // exactly 3 'world' draws on every W landing
    const kind = rs[0] < 0.62 ? 'offtake' : 'tender'; const b = Math.floor(rs[1] * 8) % 8; const c = Math.floor(rs[2] * 4) % 4; const t = TENORS[Math.floor(rs[1] * 30) % 3];
    return { wr: rs, item: { kind, b, c, t, n: 2, rival: round3(0.7 + 0.45 * rs[2]), tanks: 3 } }; },
  describe(st, p, ev, ctx) {
    const it = p.item; const S = L(st); ev.tag = it.kind === 'offtake' ? 'קונה מבקש מטען' : 'מכרז מחסנים'; ev.mentor = ctx.mentorLine(st, 'offerAsk', {}) || 'מי עוד צריך לעמוד בהבטחה כדי שהעסקה הזאת תרוויח?';
    const opts = [];
    if (it.kind === 'offtake') { const r = S.rt[it.b]; const prem = r === 'A' ? 0.02 : r === 'B' ? 0.035 : 0.055; const f = round4(fwd(S, it.c, it.t) * (1 + prem)); const v = shek(S, it.n * f * CP.cargo / 100);
      const cash = shek(S, it.n * cargoUsd(S, it.c)) * CP.hair + shek(S, it.n * cargoUsd(S, it.c)) * CP.fee; const lcFee = r1000(v * CP.lc); const room = used(S) + it.n <= tanks(S) && S.drawn + shek(S, it.n * cargoUsd(S, it.c)) * (1 - CP.hair) <= lineLimit(st);
      ev.title = `${BUYERS[it.b]} (דירוג ${r}) רוצה ${it.n} מטעני ${COM[it.c].n} בעוד ${it.t} חודשים`;
      ev.text = `מחיר: ${ctx.fmtM(v)} — ${Math.round(prem * 1000) / 10}% מעל החוזה בבורסה. בלי ביטחונות יומיים, אבל אם הקונה לא ישלם, המטען נמכר בשוק בהנחה. מכתב אשראי מהבנק עולה ${ctx.fmtM(lcFee)} ומבטיח את התשלום.`;
      opts.push(ctx.opt('lc', `לקבל עם מכתב אשראי (${ctx.fmtM(lcFee)})`, room && st.cash >= cash + lcFee, { kind: 'buy', preview: { cash: -Math.round(cash + lcFee), monthly: 0, months: it.t, risk: null }, reason: room ? undefined : 'אין מקום במחסנים או בקו האשראי' }));
      opts.push(ctx.opt('credit', 'לקבל באשראי לקונה', room && st.cash >= cash, { kind: 'buy', preview: { cash: -Math.round(cash), monthly: 0, months: it.t, risk: 'הקונה עלול לא לשלם' }, reason: room ? undefined : 'אין מקום במחסנים או בקו האשראי' }));
      ev.data = { kind: 'offtake', buyer: BUYERS[it.b], rating: r, commodity: COM[it.c].n, c: it.c, cargos: it.n, months: it.t, price: v, premium: prem, lcFee, cash: Math.round(cash) };
    } else { const val = r1000(it.tanks * shek(S, CP.cargo) * CP.tankPrice); const low = r1000(val * 0.85), high = r1000(val * 1.1);
      ev.title = `מכרז על ${it.tanks} מחסנים בנמל`; ev.text = `בתי מסחר אחרים מתחרים. הצעה נמוכה (${ctx.fmtM(low)}) זוכה רק אם המתחרה הציע פחות; הצעה גבוהה (${ctx.fmtM(high)}) זוכה כמעט תמיד. מחסן משלך זול יותר מחכירה, אבל עולה גם כשהוא ריק.`;
      opts.push(ctx.opt('low', `הצעה נמוכה (${ctx.fmtM(low)})`, st.cash >= low, { kind: 'buy', preview: { cash: -low, monthly: 0, months: 0, risk: 'אולי לא תזכה' } }));
      opts.push(ctx.opt('high', `הצעה גבוהה (${ctx.fmtM(high)})`, st.cash >= high, { kind: 'buy', preview: { cash: -high, monthly: 0, months: 0, risk: null } }));
      ev.data = { kind: 'tender', tanks: it.tanks, low, high, value: val }; }
    opts.push(ctx.opt('pass', 'לוותר', true, { preview: { cash: 0, monthly: 0, months: 0, risk: null } })); ev.options = opts;
    const ok = (id) => opts.find((o) => o.id === id && o.enabled);
    ev.forcePrimary = it.kind === 'offtake' ? (ok('lc') && netCarry(S, it.c, it.t) > -0.01 ? 'lc' : 'pass') : (ok('low') && st.cash > exposure(st) * CP.buffer + ev.data.low * 2 ? 'low' : 'pass');
  },
  choose(st, p, o, params, out, ctx) {
    const S = L(st); const it = p.item;
    if (o.id === 'pass') { ctx.logDecision(st, it.kind === 'offtake' ? 'קונה מבקש מטען' : 'מכרז מחסנים', 'ויתר'); return true; }
    if (it.kind === 'offtake') { const r = S.rt[it.b]; const prem = r === 'A' ? 0.02 : r === 'B' ? 0.035 : 0.055; const f = round4(fwd(S, it.c, it.t) * (1 + prem)); const v = shek(S, it.n * f * CP.cargo / 100);
      const lcFee = o.id === 'lc' ? r1000(v * CP.lc) : 0; const ok = open(st, it.c, it.t, it.n, out, ctx, { cp: it.b, lc: o.id === 'lc', f0: f, extra: lcFee }); if (!ok) return true;
      ctx.logDecision(st, 'קונה מבקש מטען', o.id === 'lc' ? 'מכתב אשראי' : 'אשראי לקונה', -lcFee); return true; }
    const val = r1000(it.tanks * shek(S, CP.cargo) * CP.tankPrice); const k = o.id === 'low' ? 0.85 : 1.1; const bid = r1000(val * k);
    if (it.rival >= k) { ctx.logDecision(st, 'מכרז מחסנים', 'הפסיד'); out.toast = 'בית מסחר אחר הציע יותר.'; return true; }
    st.cash -= bid; ctx.cashFx(out, -bid, 'מחסנים חדשים'); S.own += it.tanks; S.won++; ctx.logDecision(st, 'מכרז מחסנים', o.id, -bid); revalue(st); return true;
  },
  score(st, ev) { return ev.options.filter((o) => o.enabled).map((o) => ({ id: o.id, U: o.primary ? 1 : 0, flags: [], reasons: [] })); },
};
/** Open a carry: n cargos of c at spot, the haircut + the fee from cash, the rest on the line; hedged on the exchange unless an offtake. */
function open(st, c, t, n, out, ctx, o = {}) { const S = L(st); const v = shek(S, n * cargoUsd(S, c)); const cash = Math.round(v * CP.hair + v * CP.fee) + (o.extra || 0); const d = Math.round(v * (1 - CP.hair));
  if (used(S) + n > tanks(S)) return fail(out, 'אין מחסן פנוי'); if (S.drawn + d > lineLimit(st)) return fail(out, 'אין מקום בקו האשראי'); if (st.cash < cash) return fail(out, 'אין מספיק מזומן');
  st.cash -= cash; ctx.cashFx(out, -cash, 'מטען חדש'); S.drawn += d;
  const p = { id: S.nid++, c, n, t, left: t, f0: o.f0 || fwd(S, c, t), mk: fwd(S, c, t), cp: o.cp == null ? -1 : o.cp, lc: !!o.lc, d, cost: Math.round(v + v * CP.fee) + (o.extra || 0), tank: S.own > used(S) ? 'own' : 'rent', fxL: S.fxh ? S.fx : 0 };
  S.pos.push(p); revalue(st); return true; }

/* ---------------------------------------------------------------- between-roll actions (`Z`) and the panel */
carry.act = {
  carry(st, p, out, ctx) { const S = L(st); const [cs, ts] = String(p).split(':'); const c = +cs, t = +ts; if (!(c >= 0 && c < 4) || !TENORS.includes(t)) return fail(out, 'bad_param');
    const n = Math.max(1, Math.min(CP.lot, tanks(S) - used(S))); if (!open(st, c, t, n, out, ctx)) return false; out.toast = `קנית ${n} מטעני ${COM[c].n} ומכרת אותם קדימה ל־${t} חודשים.`; return true; },
  unwind(st, p, out, ctx) { const S = L(st); const x = S.pos.find((q) => String(q.id) === String(p)); if (!x) return fail(out, 'bad_param'); if (x.cp >= 0) return fail(out, 'חוזה עם קונה — אי אפשר לבטל');
    close(st, x, out, ctx, 0.99, 'unwind'); return true; },
  charter(st, p, out) { const S = L(st); if (S.rent >= CP.rentCap) return fail(out, 'אין עוד מחסנים להחכרה'); S.rent++; out.toast = 'החכרת עוד מחסן.'; return true; },
  release(st, p, out) { const S = L(st); if (S.rent <= 0 || used(S) >= tanks(S)) return fail(out, 'אין מחסן מוחכר פנוי'); S.rent--; return true; },
  fxh(st, p, out) { const S = L(st); const on = String(p) === 'on'; if (S.fxh === on) return fail(out, 'כבר כך'); S.fxh = on; return true; },
  paydown(st, p, out, ctx) { const S = L(st); const amt = Math.min(S.drawn, 100000000); if (amt <= 0) return fail(out, 'אין חוב בקו'); if (st.cash < amt) return fail(out, 'אין מספיק מזומן');
    st.cash -= amt; S.drawn -= amt; for (const q of S.pos) q.d = Math.max(0, q.d - Math.round(amt / S.pos.length)); ctx.cashFx(out, -amt, 'החזר בקו האשראי'); revalue(st); return true; },
};
/** The guide's plan (public data only): the best tenor of the best commodity while its net carry ≥ the floor, keeping a cash cushion and line room. */
function plan(st) { const S = L(st); let best = null; const ex = exposure(st) || 1;
  for (let c = 0; c < 4; c++) { if (S.rg[c] === 'tight') continue; const sh = expOf(st, c) / ex; for (const t of TENORS) { const n = netCarry(S, c, t); const sc = n - 0.003 * sh; if (n >= CP.minNet && (!best || sc > best.sc)) best = { c, t, n, sc }; } }
  return best; }
const expOf = (st, c) => L(st).pos.reduce((s, p) => s + (p.c === c ? shek(L(st), p.n * cargoUsd(L(st), p.c)) : 0), 0);
/** The cash cushion the guide keeps: the margin call of a supply shock on the biggest commodity, + 2 % of the whole book. */
export function cushionNeed(st, c = -1, v = 0) { const ex = exposure(st) + v; let top = 0; for (let k = 0; k < 4; k++) top = Math.max(top, expOf(st, k) + (k === c ? v : 0)); return Math.round(top * CP.cover + ex * 0.01); }
function actionList(st, ctx) {
  const S = L(st); const out = []; const lim = lineLimit(st); const nx = plan(st); const ex = exposure(st); const free = tanks(S) - used(S);
  out.push({ id: 'fxh', param: S.fxh ? 'off' : 'on', label: S.fxh ? 'להפסיק לגדר את הדולר' : `לגדר את הדולר במטענים חדשים (${CP.fxh * 100}% בחודש)`, enabled: true, suggested: !S.fxh });
  const lot = Math.max(1, Math.min(CP.lot, free)); const v1 = nx ? lot * shek(S, cargoUsd(S, nx.c)) : 0; const cushion = !!nx && st.cash - Math.round(v1 * (CP.hair + CP.fee)) >= cushionNeed(st, nx.c, v1); const lineOk = S.drawn + v1 * (1 - CP.hair) <= lim * CP.room;
  for (let c = 0; c < 4; c++) for (const t of TENORS) { const v = lot * shek(S, cargoUsd(S, c)); const n = netCarry(S, c, t);
    out.push({ id: 'carry', param: `${c}:${t}`, label: `${COM[c].n}: לקנות ${lot} מטענים ולמכור קדימה ל־${t} חודשים (${ctx.fmtM(Math.round(v * (CP.hair + CP.fee)))} מזומן, פער ${Math.round(n * 1000) / 10}% בחודש)`,
      enabled: free > 0, suggested: !!nx && nx.c === c && nx.t === t && free > 0 && cushion && lineOk, commodity: c, tenor: t, regime: S.rg[c], spot: S.px[c], fwd: fwd(S, c, t), net: n, cargos: lot, cash: Math.round(v * (CP.hair + CP.fee)) }); }
  const short = st.cash < 0 || S.drawn > lim || st.cash < cushionNeed(st) * 0.5; const worst = S.pos.filter((q) => q.cp < 0).sort((a, b) => netCarry(S, a.c, Math.max(1, a.left)) - netCarry(S, b.c, Math.max(1, b.left)))[0];
  for (const q of S.pos) out.push({ id: 'unwind', param: String(q.id), label: `לסגור מוקדם: ${q.n} מטען ${COM[q.c].n} (${ctx.fmtM(markOf(S, q))})`, enabled: q.cp < 0, suggested: short && worst === q, pos: q.id });
  const wantTank = !!nx && free <= 0 && cushion && lineOk && nx.n >= CP.minNet + 0.002;
  out.push({ id: 'charter', param: null, label: `להחכיר עוד מחסן (${ctx.fmtM(Math.round(shek(S, CP.cargo) * CP.charter))} בחודש)`, enabled: S.rent < CP.rentCap, suggested: wantTank });
  out.push({ id: 'release', param: null, label: 'לשחרר מחסן מוחכר פנוי', enabled: S.rent > 0 && free > 0, suggested: S.rent > 0 && free > (nx ? 2 : 0) });
  out.push({ id: 'paydown', param: null, label: 'להחזיר ₪100 מיליון בקו האשראי', enabled: S.drawn > 0 && st.cash >= Math.min(S.drawn, 100000000), suggested: S.drawn > lim && st.cash >= Math.min(S.drawn, 100000000) });
  return out;
}
function indicatorsOf(st, ctx) {
  const S = L(st); const nw = ctx.netWorth(st); const goal = ((ctx.world(st).goal || {}).of || []); const gN = goal.find((x) => x.type === 'nw') || {}; const gD = goal.find((x) => x.type === 'noDefault') || {};
  const clean = S.lastEvt ? Math.max(0, lastPd(st) - S.lastEvt) : lastPd(st); const lim = lineLimit(st); const ex = exposure(st);
  return {
    carry: { netWorth: nw, nwTarget: gN.target || 0, book: bookValue(st), exposure: ex, drawn: S.drawn, line: lim, rate: rateOf(S), fx: S.fx, fxHedge: S.fxh, tanks: tanks(S), tanksUsed: used(S), own: S.own, rent: S.rent,
      clean, cleanTarget: gD.months || 0, forced: S.forced, defaults: S.defaults, calls: S.calls, events: S.events, closed: S.closed, pnl: S.pnl, squeeze: S.cutTo >= st.month, last: S.last,
      curves: [0, 1, 2, 3].map((c) => ({ c, n: COM[c].n, regime: S.rg[c], label: RG[S.rg[c]].label, spot: S.px[c], f3: fwd(S, c, 3), f6: fwd(S, c, 6), f12: fwd(S, c, 12) })) },
    panel: { id: 'carry', title: 'בית המסחר', gauges: [{ id: 'nw', label: 'השווי שלך', value: nw, ref: gN.target || 0, unit: '₪' }, { id: 'clean', label: 'חודשים בלי סגירה בכוח', value: Math.min(clean, gD.months || 24), ref: gD.months || 24 },
      { id: 'line', label: 'קו האשראי בשימוש', value: S.drawn, ref: lim, unit: '₪' }, { id: 'cushion', label: 'מזומן מול החשיפה', value: ex > 0 ? Math.round(st.cash / ex * 100) : 100, ref: Math.round(CP.buffer * 100), unit: '%' }],
      rows: S.pos.map((q) => ({ id: q.id, commodity: COM[q.c].n, c: q.c, cargos: q.n, left: q.left, lock: q.f0, spot: S.px[q.c], buyer: q.cp >= 0 ? BUYERS[q.cp] : null, rating: q.cp >= 0 ? S.rt[q.cp] : null, lc: q.lc, fxHedged: !!q.fxL, mark: markOf(S, q) })),
      actions: actionList(st, ctx) },
  };
}
export default carry;
