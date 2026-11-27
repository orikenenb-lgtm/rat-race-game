// World module `public` — w24 אוצר המדינה (CATALOG-25 §1.4 w24, §2.1 "new engine modules": public; docs/full-upgrade/worlds/w24-public.md).
// You are the finance minister of a small FICTIONAL island state. There is no owner's equity: the goal is four ratios — GDP per resident,
// debt / GDP, the rating and satisfaction. Growth = potential (productivity + the programmes you finished, after their lags — the `stages`
// idea) + the global cycle (the `market` regime idea) + the fiscal impulse (a deficit lifts demand, more in a recession; a cut deepens it).
// Bonds roll over at the world rate (the `rate` idea) + a spread on debt / GDP, the 12-month deficit and credibility; a fiscal rule you
// announce raises credibility while kept and costs it when broken. The distinct rule — r vs g and credibility: a deficit pays off only while
// growth runs above the interest rate. NEUTRALITY (CATALOG §1.4 w24): no real country, party, person or ideology; every lever is shown with
// both of its costs, and no text says which policy is right — only what the numbers did (validator N-neutral).
//
// Contract (DESIGN §4.2): a mech-contract object, all state in st.world.public; pure, deterministic, no engine import; only + − × ÷ and
// Math.round / min / max / floor / abs. Fixed 'world' draws: init 3 (the regime · the sealed multiplier · the sealed tech-hub threshold),
// every payday 4 (the regime · growth noise · an event target · spare), 'W' landing 3. The state's money is NOT in the player's cash.
export const ID = 'public';
export const DRAWS = Object.freeze({ init: 3, month: 4, landing: Object.freeze({ W: 3 }) });
export const ISLAND = 'אי־אלמוגה';
/** The levers (TUNE): the share of GDP each level takes or brings, and what it does to satisfaction and growth. Shown symmetrically. */
export const LEV = Object.freeze({
  tax: Object.freeze({ n: 'מסים', lv: Object.freeze([0.29, 0.32, 0.35]), sat: Object.freeze([6, 0, -6]), drag: Object.freeze([0, 0.003, 0.007]) }),
  svc: Object.freeze({ n: 'שירותים', lv: Object.freeze([0.11, 0.13, 0.15]), sat: Object.freeze([-7, 0, 7]) }),
  tr: Object.freeze({ n: 'קצבאות', lv: Object.freeze([0.08, 0.1, 0.12]), sat: Object.freeze([-6, 0, 6]) }),
});
export const LEVERS = Object.freeze(Object.keys(LEV));
/** Programmes (the `stages` idea): a share of GDP a year while building, months, the lag after they finish, the potential growth they add. */
export const PROG = Object.freeze({
  edu: Object.freeze({ n: 'תוכנית חינוך', cost: 0.01, m: 20, lag: 9, g: 0.016, max: 2 }),
  infra: Object.freeze({ n: 'תוכנית תשתיות', cost: 0.015, m: 18, lag: 6, g: 0.016, max: 2 }),
});
export const REG = Object.freeze({ boom: Object.freeze({ label: 'צמיחה בעולם', g: 0.015, mult: 0.15, fund: 0.06 }), normal: Object.freeze({ label: 'עולם רגיל', g: 0, mult: 0.4, fund: 0.04 }), recession: Object.freeze({ label: 'מיתון עולמי', g: -0.03, mult: 0.8, fund: -0.08 }) });
export const COS = Object.freeze([Object.freeze({ n: 'חברת החשמל של האי', div: 0.0025, price: 0.04 }), Object.freeze({ n: 'חברת הדואר של האי', div: 0.002, price: 0.03 }), Object.freeze({ n: 'חברת המים הלאומית', div: 0.0015, price: 0.025 })]);
/** TUNE: base potential growth, inflation, population growth, the base spending, rule limits, spread terms, the tech hub, the global fund. */
export const CP = Object.freeze({ g0: 0.015, infl: 0.02, popG: 0.006, base: 0.06, ruleLim: 0.03, escape: 0.045, rate: 0.03, roll: 96, s0: 0.003, sDebt: 0.06, sDef: 0.3, sCred: 0.0004,
  tech: 0.01, satBase: 54, gfCap: 0.015, gfM: 24, tantrum: 0.015, disaster: 0.02, stopGo: 6, rushM: 12, rush: 0.4 });
/** The sale price of state company i now (share of GDP × GDP): a sale within CP.rushM months of the previous one fetches CP.rush of it —
 *  buyers see a seller in a hurry (the debt falls less, the dividend is lost all the same). */
export const privPrice = (st, i) => { const S = P(st); const rush = S.lastPriv != null && st.month - S.lastPriv < CP.rushM; return r1000(S.gdp * COS[i].price * (rush ? CP.rush : 1)); };
export const RATINGS = Object.freeze(['B', 'BB', 'BBB', 'A', 'AA', 'AAA']);
const r1000 = (x) => Math.round(x / 1000) * 1000;
const round3 = (x) => Math.round(x * 1000) / 1000;
const round4 = (x) => Math.round(x * 10000) / 10000;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const P = (st) => st.world.public;
function fail(out, msg) { out.ok = false; out.error = msg; return false; }
function news(out, t) { out.news.push({ kind: 'public', text: t }); }
const done = (S, k) => S.prog.filter((p) => p.k === k && p.left <= 0).length;
const active = (S, k, m) => S.prog.filter((p) => p.k === k && p.left <= 0 && m >= p.at + PROG[k].lag).length;
/** Potential growth a year: productivity + the finished programmes (after their lag; the second of a kind adds 60 %) + the tech hub − the tax drag − ageing. */
export function potential(st) { const S = P(st); const m = st.month; let g = CP.g0 - LEV.tax.drag[S.tax] - (S.age ? 0.003 : 0) + S.inv * 0.003;
  for (const k of Object.keys(PROG)) { const n = active(S, k, m); g += PROG[k].g * (n >= 1 ? 1 : 0) + PROG[k].g * 0.6 * (n >= 2 ? 1 : 0); } if (S.hub) g += CP.tech; return round4(g); }
const spendShare = (S) => CP.base + LEV.svc.lv[S.svc] + LEV.tr.lv[S.tr] + (S.age ? 0.005 : 0);
const progShare = (S) => S.prog.reduce((s, p) => s + (p.left > 0 && p.hold <= 0 ? PROG[p.k].cost : 0), 0);
const divShare = (S) => COS.reduce((s, c, i) => s + (S.sold[i] ? 0 : c.div), 0) + (S.port ? 0 : 0.001);
/** The primary balance (share of GDP, + = surplus) at today's levers. */
export const primary = (st) => { const S = P(st); return round4(LEV.tax.lv[S.tax] - S.taxCut + divShare(S) - spendShare(S) - progShare(S)); };
export const netDebt = (st) => Math.max(0, P(st).debt - P(st).fund);
export const debtGdp = (st) => round3(netDebt(st) / P(st).gdp);
export const def12 = (st) => { const S = P(st); return round4(S.defs.reduce((s, x) => s + x, 0) / S.gdp); };
/** The market's spread: debt above 50 %, the 12-month deficit above 3 %, credibility, a tantrum; capped by the global fund's programme. */
export function spread(st) { const S = P(st); let s = CP.s0 + CP.sDebt * Math.max(0, debtGdp(st) - 0.5) + CP.sDef * Math.max(0, def12(st) - CP.ruleLim) + CP.sCred * (60 - S.cred) + (S.tantrum >= st.month ? CP.tantrum : 0);
  if (S.gf >= st.month) s = Math.min(s, CP.gfCap); return round4(Math.max(0, s)); }
export const ratingIx = (st) => { const s = spread(st); return s < 0.005 ? 6 : s < 0.01 ? 5 : s < 0.02 ? 4 : s < 0.035 ? 3 : s < 0.055 ? 2 : 1; };
export const perRes = (st) => round3(P(st).gdp / P(st).pop / P(st).pr0);
export const satTarget = (st) => { const S = P(st); return Math.round(clamp(CP.satBase + LEV.tax.sat[S.tax] + LEV.svc.sat[S.svc] + LEV.tr.sat[S.tr] + clamp((S.g - 0.02) * 250, -8, 8) - (S.gf >= st.month ? 8 : 0) - (S.hit >= st.month ? 12 : 0) + S.satAdj + S.satB, 0, 100)); };
const ruleKept = (st) => { const S = P(st); return def12(st) <= (S.reg === 'recession' ? CP.escape : CP.ruleLim); };

export const pub = {
  id: ID, draws: DRAWS, uses: ['market', 'rate', 'stages'],
  lessons: ['r_vs_g', 'credibility'],
  mentorKeys: ['regime', 'ruleKept', 'ruleBroken', 'tantrum', 'hub', 'offerAsk'],
  sealed: ['pending.wr', 'world.public.mk', 'world.public.hubAt'],

  init(st, w, ch, ctx) {
    const rs = []; for (let i = 0; i < DRAWS.init; i++) rs.push(ctx.draw(st)); // exactly 3 'world' draws at init, whoever plays
    const S0 = (ch && ch.start) || {}; const gdp = 40000000000; const pop = 2000000;
    st.world.public = { gdp, pop, pr0: round3(gdp / pop), debt: r1000(gdp * (S0.debt || 0.7)), fund: 0, fundOn: false, cpn: 0, cred: S0.cred || 50, sat: S0.sat || 52, satAdj: 0, satB: (S0.sat || 52) - 52, see: !!S0.see,
      tax: 1, svc: 1, tr: 1, taxCut: 0, cuts: [], chg: {}, prog: [], sold: COS.map(() => false), port: false, inv: 0, rule: false, ruleAt: -1, reg: rs[0] < 0.2 ? 'boom' : rs[0] < 0.85 ? 'normal' : 'recession',
      mk: round3(0.75 + 0.5 * rs[1]), hubAt: round3(0.6 + 0.3 * rs[2]), hub: false, age: false, base: CP.rate, tantrum: -1, gf: -1, hit: -1, g: 0.03, defs: [], evR: 0.5, breaks: 0, kept: 0, stopGo: 0, privs: 0, peakDebt: 0, last: null };
    const S = P(st); S.cpn = round4(S.base + spread(st)); S.peakDebt = debtGdp(st);
  },
  defaults(st) { const S = P(st); if (!S) return; if (!Array.isArray(S.prog)) S.prog = []; if (!Array.isArray(S.defs)) S.defs = []; if (!Array.isArray(S.cuts)) S.cuts = []; },

  monthly(st, out, ctx) {
    const S = P(st); const rs = []; for (let i = 0; i < DRAWS.month; i++) rs.push(ctx.draw(st)); // exactly 4 'world' draws every payday
    const old = S.reg; const u = rs[0];
    S.reg = old === 'boom' ? (u < 0.08 ? 'normal' : 'boom') : old === 'normal' ? (u < 0.05 ? 'boom' : u > 0.975 ? 'recession' : 'normal') : (u < 0.15 ? 'normal' : 'recession');
    if (S.reg !== old) news(out, ctx.mentorLine(st, 'regime', { label: REG[S.reg].label }) || `בעולם: ${REG[S.reg].label}.`);
    S.evR = round3(rs[2]); const ex = S.cuts.filter((x) => x < st.month).length; if (ex) { S.cuts = S.cuts.filter((x) => x >= st.month); S.taxCut = round4(Math.max(0, S.taxCut - 0.002 * ex)); }
    // 1. programmes are built month by month (a petition / disaster may hold them); finished ones start their lag
    for (const p of S.prog) { if (p.left <= 0) continue; if (p.hold > 0) { p.hold--; continue; } p.left--; if (p.left <= 0) p.at = st.month; }
    if (!S.hub && active(S, 'edu', st.month) >= 1 && S.svc >= 1 && perRes(st) >= 1 + (S.hubAt - 0.6) / 3) { S.hub = true; news(out, ctx.mentorLine(st, 'hub', {}) || 'חברות טכנולוגיה פותחות מרכז באי: הצמיחה עולה.'); }
    // 2. growth: potential + the world + the fiscal impulse (a deficit lifts demand, more in a recession) + noise; inflation on top
    const pb = primary(st); const mult = REG[S.reg].mult * S.mk;
    const imp = clamp(mult * (-pb - 0.01), -0.025, 0.025); S.g = round4(potential(st) + REG[S.reg].g + imp + 0.012 * (2 * rs[1] - 1));
    S.gdp = r1000(S.gdp * (1 + (S.g + CP.infl) / 12)); S.pop = Math.round(S.pop * (1 + CP.popG / 12));
    // 3. the budget: revenue − spending − programmes − interest; the deficit adds to the debt (a surplus repays it, or fills the fund)
    const gm = S.gdp / 12; const prim = Math.round(gm * primary(st)); const intr = Math.round(S.debt * S.cpn / 12); const fr = Math.round(S.fund * REG[S.reg].fund / 12);
    const bal = prim - intr + fr; if (bal >= 0 && S.fundOn) S.fund += bal; else S.debt = Math.max(0, S.debt - bal);
    S.defs.push(-bal); while (S.defs.length > 12) S.defs.shift();
    // 4. the bond market: the stock rolls over at the world rate + the spread (1/96 a month, plus any new borrowing)
    const m = S.base + spread(st); const w = Math.min(1, 1 / CP.roll + Math.max(0, -bal) / Math.max(1, S.debt)); S.cpn = round4(S.cpn + (m - S.cpn) * w);
    // 5. credibility: a kept rule builds it, a broken rule costs it (and ends the rule); without a rule it drifts to 45
    if (S.rule) { if (st.month - S.ruleAt >= 12 && !ruleKept(st)) { S.cred = Math.max(0, S.cred - 25); S.rule = false; S.breaks++; ctx.lesson(st, out, 'credibility'); news(out, ctx.mentorLine(st, 'ruleBroken', {}) || 'הכלל שהכרזת עליו נשבר: האמון ירד והריבית שהעולם דורש עלתה.'); }
      else { S.cred = Math.min(90, S.cred + 0.5); S.kept++; } } else S.cred = round3(S.cred + (45 - S.cred) * 0.03);
    S.cred = round3(S.cred); S.satAdj = round3(S.satAdj * 0.9); S.satB = round3(S.satB * 0.985);
    S.sat = Math.round(S.sat + (satTarget(st) - S.sat) * 0.25); S.peakDebt = Math.max(S.peakDebt, debtGdp(st)); S.sSum = round4((S.sSum || 0) + spread(st)); S.sN = (S.sN || 0) + 1;
    if (S.g + CP.infl < S.cpn && debtGdp(st) > 0.6 && pb < 0) ctx.lesson(st, out, 'r_vs_g');
    S.last = { prim, intr, fund: fr, bal, g: S.g, rate: S.cpn };
  },
  market: {
    create(st, p) { const c = p.card; const S = P(st);
      if (c.mk === 'recession') S.reg = 'recession';
      if (c.mk === 'disaster') { S.debt += r1000(S.gdp * CP.disaster); S.hit = st.month + 3; const a = S.prog.find((x) => x.left > 0); if (a) a.hold += 3; }
      if (c.mk === 'tourism') S.gdp = r1000(S.gdp * 1.01);
      if (c.mk === 'exports') { S.reg = S.reg === 'recession' ? 'normal' : 'boom'; }
      if (c.mk === 'tantrum') S.tantrum = st.month + 6;
      if (c.mk === 'ageing') S.age = true;
      if (c.mk === 'rateUp') S.base = round4(Math.min(0.07, S.base + 0.01));
      if (c.mk === 'rateDown') S.base = round4(Math.max(0.015, S.base - 0.01)); },
    describe(st, p, ev) { ev.data.public = { mk: p.card.mk, island: ISLAND }; },
  },
  tiles: {},
  act: {},
  actions(st, ctx) { return actionList(st, ctx); },
  indicators(st, ctx) { return indicatorsOf(st, ctx); },
  cityModels(st, out) { const S = P(st); for (const m of out) { if (!m.assetId) continue; m.gauges = { debtGdp: debtGdp(st), spread: spread(st), sat: S.sat }; } },
  recapHint(st) { const S = P(st); if (!S) return null; if (S.breaks) return 'בפעם הבאה: כלל שמכריזים עליו ושוברים עולה יותר מבלי להכריז בכלל. מכריזים רק על מה שהמספרים מאפשרים לשמור.';
    if (S.peakDebt > 1) return 'בפעם הבאה: גירעון מחזיר את עצמו רק כשהצמיחה גבוהה מהריבית. כשהחוב רץ מהר מהתוצר, הריבית רצה אחריו.'; if (S.sat < 50) return 'בפעם הבאה: המספרים צריכים להחזיק גם את התושבים. בדוק מה כל מנוף עושה לשביעות הרצון לפני שמזיזים אותו.'; return null; },
  goalValue(st, key) { if (key === 'gdpPerRes') return perRes(st); if (key === 'debtGdp') return debtGdp(st); if (key === 'rating') return ratingIx(st); if (key === 'satisfaction') return P(st).sat; return 0; },
};

/* ---------------------------------------------------------------- 'W' — an offer to the state (a port concession or an investor) */
pub.tiles.W = {
  safe: 'pass',
  create(st, ctx) { const rs = [ctx.draw(st), ctx.draw(st), ctx.draw(st)]; // exactly 3 'world' draws on every W landing
    return { wr: rs, item: { kind: rs[0] < 0.4 && !P(st).port ? 'port' : 'investor', k: round3(0.8 + 0.4 * rs[1]), y: 3 + Math.floor(rs[2] * 3) } }; },
  describe(st, p, ev, ctx) {
    const it = p.item; const S = P(st); ev.tag = 'הצעה למדינה'; ev.mentor = ctx.mentorLine(st, 'offerAsk', {}) || 'מה זה נותן היום, ומה זה עולה בשנים הבאות?';
    const opts = [];
    if (it.kind === 'port') { const now = r1000(S.gdp * 0.02 * it.k); ev.title = 'מפעיל פרטי רוצה זיכיון על הנמל ל־20 שנה';
      ev.text = `תשלום עכשיו: ${ctx.fmtM(now)} (מוריד את החוב). המחיר: דמי הנמל לא ייכנסו יותר לתקציב (${ctx.fmtM(r1000(S.gdp * 0.001))} בשנה).`;
      opts.push(ctx.opt('take', 'לתת את הזיכיון', true, { kind: 'buy', preview: { cash: 0, monthly: 0, months: 0, risk: null } }));
      ev.data = { kind: 'port', now, lost: r1000(S.gdp * 0.001), k: it.k };
    } else { const cut = r1000(S.gdp * 0.002); ev.title = `משקיע רוצה לבנות מפעל באי, בתמורה להנחה במס ל־${it.y} שנים`;
      ev.text = `המפעל מוסיף לצמיחה ${Math.round(0.003 * 1000) / 10}% בשנה (לתמיד). ההנחה עולה לתקציב ${ctx.fmtM(cut)} בשנה, ${it.y} שנים.`;
      opts.push(ctx.opt('take', 'לאשר', S.inv < 3, { kind: 'buy', preview: { cash: 0, monthly: 0, months: it.y * 12, risk: null }, reason: S.inv >= 3 ? 'כבר יש שלושה מפעלים כאלה' : undefined }));
      ev.data = { kind: 'investor', cut, years: it.y, growth: 0.003 }; }
    opts.push(ctx.opt('pass', 'לוותר', true, { preview: { cash: 0, monthly: 0, months: 0, risk: null } })); ev.options = opts;
    ev.forcePrimary = opts[0].enabled && (it.kind === 'investor' || debtGdp(st) > 0.62) ? 'take' : 'pass';
  },
  choose(st, p, o, params, out, ctx) {
    const S = P(st); const it = p.item;
    if (o.id === 'pass') { ctx.logDecision(st, 'הצעה למדינה', 'ויתר'); return true; }
    if (it.kind === 'port') { if (S.port) return true; S.port = true; S.debt = Math.max(0, S.debt - r1000(S.gdp * 0.02 * it.k)); ctx.logDecision(st, 'הצעה למדינה', 'זיכיון', 0); return true; }
    if (S.inv >= 3) return true; S.inv++; S.taxCut = round4(S.taxCut + 0.002); S.cuts = S.cuts.concat([st.month + it.y * 12]); ctx.logDecision(st, 'הצעה למדינה', 'משקיע', 0); return true;
  },
  score(st, ev) { return ev.options.filter((o) => o.enabled).map((o) => ({ id: o.id, U: o.primary ? 1 : 0, flags: [], reasons: [] })); },
};

/* ---------------------------------------------------------------- between-roll actions (`Z`) and the panel */
function lever(st, k, p, out) { const S = P(st); const v = +p; if (!(v >= 0 && v <= 2) || !LEV[k]) return fail(out, 'bad_param'); if (S[k] === v) return fail(out, 'כבר כך');
  if (S.gf >= st.month && ((k === 'tax' && v < 1) || (k === 'tr' && v > 1))) return fail(out, 'התוכנית של הקרן העולמית נועלת את זה');
  const back = S.chg[k] && st.month - S.chg[k].m < CP.stopGo && S.chg[k].from === v; if (back) { S.cred = Math.max(0, S.cred - 4); S.satAdj -= 2; S.stopGo++; }
  const cut = (k === 'tax' && v > S[k]) || (k !== 'tax' && v < S[k]); if (cut) S.satAdj -= 3; S.chg[k] = { m: st.month, from: S[k] }; S[k] = v; return true; }
pub.act = {
  tax(st, p, out) { return lever(st, 'tax', p, out); },
  svc(st, p, out) { return lever(st, 'svc', p, out); },
  tr(st, p, out) { return lever(st, 'tr', p, out); },
  prog(st, p, out) { const S = P(st); const k = String(p); if (!PROG[k]) return fail(out, 'bad_param'); if (S.prog.filter((x) => x.k === k).length >= PROG[k].max) return fail(out, 'אין עוד תוכניות כאלה');
    if (S.prog.some((x) => x.k === k && x.left > 0)) return fail(out, 'תוכנית כזאת כבר בבנייה'); S.prog.push({ k, left: PROG[k].m, hold: 0, at: -1 }); out.toast = `${PROG[k].n} מתחילה: ${PROG[k].m} חודשים.`; return true; },
  rule(st, p, out, ctx) { const S = P(st); const on = String(p) === 'on'; if (S.rule === on) return fail(out, 'כבר כך');
    if (on) { S.rule = true; S.ruleAt = st.month; S.cred = Math.min(90, S.cred + 5); ctx.lesson(st, out, 'credibility'); } else { S.rule = false; S.cred = Math.max(0, S.cred - 15); S.breaks++; } return true; },
  priv(st, p, out) { const S = P(st); const i = +p; if (!(i >= 0 && i < COS.length) || S.sold[i]) return fail(out, 'bad_param'); const now = privPrice(st, i); S.sold[i] = true; S.debt = Math.max(0, S.debt - now); S.privs++; S.lastPriv = st.month; return true; },
  fund(st, p, out) { const S = P(st); const on = String(p) === 'on'; if (S.fundOn === on) return fail(out, 'כבר כך'); if (!on && S.fund > 0) { S.debt = Math.max(0, S.debt - S.fund); S.fund = 0; } S.fundOn = on; return true; },
  gfund(st, p, out) { const S = P(st); if (S.gf >= st.month) return fail(out, 'כבר בתוכנית'); if (spread(st) < 0.035) return fail(out, 'הקרן העולמית עוזרת רק כשהריבית גבוהה');
    S.gf = st.month + CP.gfM; if (S.tax < 1) S.tax = 1; if (S.tr > 1) S.tr = 1; S.cred = Math.min(90, S.cred + 10); return true; },
};
/** The guide's plan (public data only): programmes early; the rule once the 12-month deficit fits under it; in a recession hold the levers;
 *  when the debt path or satisfaction leaves the goal's band, the lever that moves the binding ratio with the least cost to the other. */
function plan(st) { const S = P(st); const d = debtGdp(st); const s = S.sat; const rec = S.reg === 'recession'; const t = []; const m = st.month;
  for (const k of ['infra', 'edu']) { const n = S.prog.filter((x) => x.k === k).length; if (!S.prog.some((x) => x.k === k && x.left > 0) && ((n === 0 && d < 1.0) || (n === 1 && d < 0.68 && m < 40))) t.push(['prog', k]); }
  const proj = -primary(st) + d * S.cpn; const need = S.rule ? (rec ? CP.escape : CP.ruleLim) - 0.004 : 0.035;
  if (!S.rule && proj <= CP.ruleLim - 0.004 && def12(st) <= CP.ruleLim) t.push(['rule', 'on']);
  const recent = (k) => S.chg[k] && m - S.chg[k].m < CP.stopGo && !rec; const up = (k) => (recent(k) ? null : [k, String(S[k] + 1)]); const dn = (k) => (recent(k) ? null : [k, String(S[k] - 1)]);
  let lv = null;
  if (rec) { if (S.tax === 2 && !(S.rule && def12(st) > CP.escape - 0.006)) lv = ['tax', '1']; }
  else if (S.rule && (def12(st) > CP.ruleLim - 0.005 || proj > CP.ruleLim - 0.002) && s >= 50) lv = S.tax < 2 ? up('tax') : S.tr > 0 ? dn('tr') : null;
  else if (s < 51) lv = S.tax === 2 ? dn('tax') : S.svc < 2 && proj < need - 0.02 ? up('svc') : S.tr < 2 && proj < need - 0.02 ? up('tr') : null;
  else if (proj > need) lv = s >= 57 && S.tr > 0 ? dn('tr') : s >= 57 && S.tax < 2 ? up('tax') : null;
  else if (d > 0.6 && (S.reg === 'boom' || d > 0.66) && s >= 56 && S.tax < 2) lv = up('tax');
  else if (d > 0.62 && s >= 58 && S.tr > 0 && S.reg !== 'recession') lv = dn('tr');
  else if (d <= 0.56 && S.tax === 2 && S.reg !== 'boom') lv = dn('tax');
  if (lv) t.push(lv);
  if (d > 0.7 && m > 18 && !(S.lastPriv != null && m - S.lastPriv < CP.rushM)) { const i = S.sold.indexOf(false); if (i >= 0) t.push(['priv', String(i)]); }
  if (spread(st) >= 0.05) t.push(['gfund', null]);
  return t; }
function actionList(st, ctx) {
  const S = P(st); const out = []; const pl = plan(st); const sug = (id, p) => pl.some((x) => x[0] === id && String(x[1]) === String(p)); const gm = S.gdp;
  for (const k of LEVERS) for (let v = 0; v < 3; v++) { if (v === S[k]) continue; const dv = (LEV[k].lv[v] - LEV[k].lv[S[k]]) * gm;
    out.push({ id: k, param: String(v), label: `${LEV[k].n}: ${['נמוך', 'בינוני', 'גבוה'][v]} (${k === 'tax' ? 'הכנסות' : 'הוצאות'} ${dv >= 0 ? '+' : ''}${ctx.fmtM(Math.round(dv))} בשנה, שביעות רצון ${LEV[k].sat[v] - LEV[k].sat[S[k]] >= 0 ? '+' : ''}${LEV[k].sat[v] - LEV[k].sat[S[k]]})`,
      enabled: !(S.gf >= st.month && ((k === 'tax' && v < 1) || (k === 'tr' && v > 1))), suggested: sug(k, v), lever: k, level: v, yearly: Math.round(dv), sat: LEV[k].sat[v] - LEV[k].sat[S[k]], drag: k === 'tax' ? LEV.tax.drag[v] - LEV.tax.drag[S.tax] : 0 }); }
  for (const k of Object.keys(PROG)) { const n = S.prog.filter((x) => x.k === k).length; out.push({ id: 'prog', param: k, label: `${PROG[k].n} (${ctx.fmtM(Math.round(gm * PROG[k].cost))} בשנה, ${PROG[k].m} חודשים; הצמיחה עולה ${PROG[k].lag} חודשים אחרי הסיום)`,
    enabled: n < PROG[k].max && !S.prog.some((x) => x.k === k && x.left > 0), suggested: sug('prog', k), yearly: Math.round(gm * PROG[k].cost), months: PROG[k].m, lag: PROG[k].lag, growth: PROG[k].g * (n ? 0.6 : 1) }); }
  out.push({ id: 'rule', param: S.rule ? 'off' : 'on', label: S.rule ? 'לבטל את הכלל הפיסקלי (האמון יורד)' : `להכריז על כלל: גירעון עד ${CP.ruleLim * 100}% מהתוצר (${CP.escape * 100}% במיתון)`, enabled: true, suggested: sug('rule', S.rule ? 'off' : 'on') });
  COS.forEach((c, i) => { const now = privPrice(st, i); const rush = now < r1000(gm * c.price); out.push({ id: 'priv', param: String(i), label: `להפריט את ${c.n} (${ctx.fmtM(now)} עכשיו${rush ? ` — הפרטה מהירה: פחות מ־${CP.rushM} חודשים אחרי ההפרטה הקודמת הקונים יודעים שממהרים, ומשלמים רק ${Math.round(CP.rush * 100)}% מהמחיר` : ''}, ${ctx.fmtM(r1000(gm * c.div))} דיבידנד בשנה שלא ייכנס)`, enabled: !S.sold[i], suggested: sug('priv', i), now, rush, lostYearly: r1000(gm * c.div) }); });
  out.push({ id: 'fund', param: S.fundOn ? 'off' : 'on', label: S.fundOn ? 'עודפים יחזירו חוב (הקרן תפרע את החוב)' : 'עודפים ייכנסו לקרן העושר (תשואה לפי העולם)', enabled: true, suggested: false });
  out.push({ id: 'gfund', param: null, label: `תוכנית של הקרן העולמית: ריבית עד ${CP.gfCap * 100}% ל־${CP.gfM} חודשים, בלי מסים נמוכים ובלי קצבאות גבוהות`, enabled: S.gf < st.month && spread(st) >= 0.035, suggested: sug('gfund', null) });
  return out;
}
function indicatorsOf(st, ctx) {
  const S = P(st); const goal = ((ctx.world(st).goal || {}).of || []); const g = (k) => (goal.find((x) => x.key === k) || {}).target || 0;
  return {
    public: { island: ISLAND, gdp: S.gdp, pop: S.pop, perRes: perRes(st), perResTarget: g('gdpPerRes'), debt: S.debt, fund: S.fund, debtGdp: debtGdp(st), debtTarget: g('debtGdp'), spread: spread(st), rate: S.cpn, worldRate: S.base,
      rating: RATINGS[ratingIx(st) - 1], ratingIx: ratingIx(st), ratingTarget: g('rating'), satisfaction: S.sat, satTarget: g('satisfaction'), growth: S.g, potential: potential(st), primary: primary(st), deficit12: def12(st), cred: Math.round(S.cred),
      rule: S.rule, regime: S.reg, regimeLabel: REG[S.reg].label, levers: { tax: S.tax, svc: S.svc, tr: S.tr }, multiplier: S.see ? round3(REG[S.reg].mult * S.mk) : REG[S.reg].mult, exact: S.see, hub: S.hub, breaks: S.breaks, stopGo: S.stopGo, avgSpread: S.sN ? round4(S.sSum / S.sN) : spread(st), privatised: S.privs, gfund: S.gf >= st.month, last: S.last,
      programmes: S.prog.map((p) => ({ k: p.k, n: PROG[p.k].n, left: p.left, hold: p.hold, active: p.left <= 0 && st.month >= p.at + PROG[p.k].lag })) },
    panel: { id: 'public', title: 'האוצר', gauges: [{ id: 'perRes', label: 'תוצר לתושב', value: perRes(st), ref: g('gdpPerRes') }, { id: 'debt', label: 'חוב לתוצר', value: debtGdp(st), ref: g('debtGdp'), cmp: 'le' },
      { id: 'rating', label: 'דירוג', value: ratingIx(st), ref: g('rating'), text: RATINGS[ratingIx(st) - 1] }, { id: 'sat', label: 'שביעות רצון', value: S.sat, ref: g('satisfaction'), min: 0, max: 100 }],
      rows: S.prog.map((p, i) => ({ id: i, k: p.k, n: PROG[p.k].n, left: p.left, active: p.left <= 0 && st.month >= p.at + PROG[p.k].lag })), actions: actionList(st, ctx) },
  };
}
export default pub;
