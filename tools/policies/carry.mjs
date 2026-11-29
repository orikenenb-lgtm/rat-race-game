// Sim policies for the `carry` adapter (w23 בית המסחר העולמי) — a tools/sim.mjs plug-in (I8). Decisions from the PUBLIC view only:
// E.worldActions (the panel's actions with their `suggested` flags), the described 'W' card and static world data. Module actions through
// E.worldAction (action code Z), like a player's panel taps.
//
//   smart / guideTapper   the panel's suggested plan: hedge the dollar, carry the best commodity / tenor while its net carry ≥ the floor and a
//                         cash cushion (12 % of the exposure) and line room (85 %) remain, charter a tank when full, close early when short;
//                         offtakes with a letter of credit; the low bid in a tender when the cushion allows.
//   naive                 believes the locked spread: fills every tank and the whole line with the best positive carry, charters more,
//                         no dollar hedge, every offtake on credit, every tender at the high bid.
//   carryMax              the plan's choices but sized to the whole line, no cushion (W23-carry) · noTrade: never trades (W23-cash) ·
//                         noLC: offtakes on credit (ablation) · noFxHedge: never hedges the dollar (ablation).
export function make({ E, POLICIES }) {
  const Z = (st, id, param) => (st.over ? { ok: false } : E.worldAction(st, id, param));
  const smartBase = POLICIES.smart;
  const acts = (st) => E.worldActions(st);
  function fill(st, v) { // carry the best positive spread until the line, the tanks or the cash run out
    for (let g = 0; g < 60 && !st.over; g++) { const A = acts(st); const best = A.filter((x) => x.id === 'carry' && x.enabled && x.net > (v.naive ? 0 : 0.002)).sort((a, b) => b.net - a.net)[0];
      if (best && Z(st, 'carry', best.param).ok !== false) continue;
      const ch = A.find((x) => x.id === 'charter' && x.enabled); if (!best && ch && A.some((x) => x.id === 'carry' && x.net > (v.naive ? 0 : 0.002)) && Z(st, 'charter', null).ok !== false) { const b2 = acts(st).filter((x) => x.id === 'carry' && x.enabled).sort((a, b) => b.net - a.net)[0]; if (b2 && Z(st, 'carry', b2.param).ok !== false) continue; }
      break; } }
  function manage(st, v) {
    if (st.over || v.noTrade) return;
    if (v.fill) { const fx = acts(st).find((x) => x.id === 'fxh' && x.suggested); if (fx && !v.noFx) Z(st, 'fxh', fx.param); fill(st, v); }
    else for (let g = 0; g < 16 && !st.over; g++) {
      const a = acts(st).find((x) => x.enabled && x.suggested && !(v.noFx && x.id === 'fxh'));
      if (!a || Z(st, a.id, a.param).ok === false) break;
    }
    const m = E.metrics(st); if (st.credit && st.cash > st.credit + m.expenses) E.payCredit(st);
    let g = 0; while (!st.over && st.loans > 0 && st.cash - m.loanUnit >= m.expenses * 3 && g++ < 40) { const r = E.repayLoan(st); if (!r.ok) break; }
    if (v.maxDebt) { let k = 0; while (!st.over && k++ < 40) { const r = E.takeLoan(st); if (r.ok === false) break; } }
  }
  function smartLike(v = {}) {
    return {
      mentor: 'guide', quiz: 'smart', story: 'smart',
      decide(st, ev, ctx) {
        if (ev.type === 'mech') { const en = (id) => ev.options.find((o) => o.id === id && o.enabled);
          if (v.noTrade) return ['pass'];
          if (v.naive) return [en('credit') ? 'credit' : en('high') ? 'high' : 'pass'];
          if (v.noLC && en('lc')) return [en('credit') ? 'credit' : 'pass'];
          const pr = ev.options.find((o) => o.primary && o.enabled); return [pr ? pr.id : 'pass']; }
        if (ev.type === 'trade') return ['done'];
        if (ev.type === 'deal' && v.naive) { const o = ev.options.filter((x) => x.kind === 'buy' && x.enabled).sort((a, b) => b.net - a.net)[0]; return [o && o.net >= 0 ? o.id : 'pass']; }
        const pr = ev.options.find((o) => o.primary && o.enabled); if (pr) return [pr.id, pr.needsQty ? { qty: 1 } : undefined];
        return smartBase.decide(st, ev, ctx);
      },
      between(st) { if (st.over) return; const L = E.metrics(st).life; E.setPlan(st, L.energy < 35 || (L.plan === 'rest' && L.energy < 70) || (L.happinessBase < 57 && st.month > 6) ? 'rest' : 'work'); manage(st, v); },
    };
  }
  const tap = (st) => { for (let g = 0; g < 16 && !st.over; g++) { const a = acts(st).find((x) => x.suggested && x.enabled); if (!a || Z(st, a.id, a.param).ok === false) break; } };
  const P = {
    smart: smartLike(), adaptive: smartLike(),
    carryMax: smartLike({ fill: true }), noTrade: smartLike({ noTrade: true }), noLC: smartLike({ noLC: true }), noFxHedge: smartLike({ noFx: true }),
    maxDebt: smartLike({ maxDebt: true }), 'f:frugal': smartLike(), 'f:none': smartLike(),
    naive: { ...smartLike({ naive: true, fill: true, noFx: true }), mentor: 'hint', quiz: 'tapper', story: undefined },
    guideTapper: {
      mentor: 'guide', story: 'tapper',
      decide(st, ev, ctx) {
        if (ev.type === 'trade') return ['done'];
        const en = ev.options.filter((x) => x.enabled);
        if ((ev.type === 'payday' || ev.type === 'edu') && ctx.n === 0) { if (ev.data.focus && !ev.data.focus.locked) { const s = ev.data.focus.options.find((x) => x.suggested && x.enabled); if (s && s.id !== 'none') E.setFocus(st, s.id, 0); } tap(st); }
        const o = ev.options.find((x) => x.primary) || en[Math.floor(ctx.r() * en.length)]; return [o.id, o.needsQty ? { qty: 1 } : undefined];
      },
      between(st) { if (!st.over) tap(st); },
    },
  };
  for (const f of ['frugal', 'none']) { const base = P['f:' + f]; P['f:' + f] = { ...base, between(st, c) { base.between(st, c); if (st.over) return; const fo = E.metrics(st).focus; if (fo && !fo.locked) { const o = fo.options.find((x) => x.id === f); if (o && o.enabled && f !== 'none') E.setFocus(st, f, 0); } } }; }
  const ARCH = { saver: { noTrade: true }, founder: { fill: true }, diversified: {}, gambler: { fill: true, naive: true, noFx: true } };
  for (const a of Object.keys(ARCH)) { const base = POLICIES[a]; if (!base) continue; const S = smartLike(ARCH[a]);
    P[a] = { ...base, decide(st, ev, ctx) { if (ev.type === 'mech') return S.decide(st, ev, ctx); return base.decide(st, ev, ctx); }, between(st, c) { if (base.between) base.between(st, c); if (!st.over) manage(st, ARCH[a]); } }; }
  P.__gates = {
    policies: ['carryMax', 'noTrade', 'noLC', 'noFxHedge'],
    ablations: ['noLC', 'noFxHedge'],
    gates: [
      (of, S, Pc) => { const cm = of('carryMax'); const blow = cm.filter((r) => r[13] > 0).length / Math.max(1, cm.length);
        return { id: 'W23-carry', what: 'carryMax has a forced close or an unpaid buyer in ≥ 15 % of games', status: blow >= 0.15 ? 'met' : 'NOT met', text: `carryMax blow-ups ${Pc(blow)} · in time ${Pc(S(cm).inTime)}` }; },
      (of, S, Pc) => { const nt = S(of('noTrade')); return { id: 'W23-cash', what: 'noTrade fails ≥ 95 %', status: 1 - nt.inTime >= 0.95 ? 'met' : 'NOT met', text: `noTrade in time ${Pc(nt.inTime)}` }; },
    ],
  };
  return P;
}
