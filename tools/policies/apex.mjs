// Sim policies for the `apex` adapter (w25 מגדל העולם) — a tools/sim.mjs plug-in (I8). Decisions from the PUBLIC view only:
// E.worldActions (the panel's actions with their `suggested` flags), the described 'W' card and static world data. Module actions through
// E.worldAction (action code Z), like a player's panel taps.
//
//   smart / guideTapper   the panel's suggested plan: capex where it adds the most value while HQ keeps 14+ months of cover; group debt
//                         while leverage < 2.8; guarantee the weak divisions, fence the strong; dividends to buy your own shares; a small
//                         pledge only to defend control; sell the weakest division when HQ liquidity runs short; acquisitions in cash.
//   naive                 cheap money first, like every other world's naive it never runs the panel's plan (no capex, no fences, no
//                         bonds): pledges its shares to the limit and buys more shares with it; acquisitions in new shares; a placement
//                         every 6 months (the leveraged buyer without capex).
//   pledgeMax             the plan + the pledge to the limit, buying shares (W25-pledge) · issueAlways: the plan + a placement every 6
//                         months and every acquisition in shares (W25-control) · guaranteeAll / ringFenceAll: the plan with every
//                         division guaranteed / fenced (ablations).
export function make({ E, POLICIES }) {
  const Z = (st, id, param) => (st.over ? { ok: false } : E.worldAction(st, id, param));
  const smartBase = POLICIES.smart;
  const acts = (st) => E.worldActions(st);
  const placed = new WeakMap(); // the policy's own memo (never game state)
  function manage(st, v) {
    if (st.over || v.idle) return;
    if (!v.noPlan) for (let g = 0; g < 10 && !st.over; g++) { const a = acts(st).find((x) => x.enabled && x.suggested && !((v.gtd || v.fence) && x.id === 'fence') && !(v.pledgeMax && x.id === 'unpledge')); if (!a || Z(st, a.id, a.param).ok === false) break; }
    if (v.gtd || v.fence) for (const a of acts(st).filter((x) => x.id === 'fence' && x.enabled && x.gtd === !!v.fence)) Z(st, 'fence', a.param);
    if (v.pledgeMax) { let k = 0; while (!st.over && k++ < 20 && Z(st, 'pledge', null).ok !== false); k = 0; while (!st.over && k++ < 20 && Z(st, 'buy', null).ok !== false); }
    if (v.issue && st.month % 6 === 0 && placed.get(st) !== st.month) { placed.set(st, st.month); Z(st, 'place', null); }
    if (v.naive && st.month % 6 === 0 && placed.get(st) !== st.month) { placed.set(st, st.month); Z(st, 'place', null); }
    const m = E.metrics(st); if (st.credit && st.cash > st.credit + m.expenses) E.payCredit(st);
    let g = 0; while (!st.over && st.loans > 0 && st.cash - m.loanUnit >= m.expenses * 3 && g++ < 40) { const r = E.repayLoan(st); if (!r.ok) break; }
    if (v.maxDebt) { let k = 0; while (!st.over && k++ < 40) { const r = E.takeLoan(st); if (r.ok === false) break; } }
  }
  function smartLike(v = {}) {
    return {
      mentor: 'guide', quiz: 'smart', story: 'smart',
      decide(st, ev, ctx) {
        if (ev.type === 'mech') { if (v.naive || v.issue) return ['shares']; const pr = ev.options.find((o) => o.primary && o.enabled); return [pr ? pr.id : 'pass']; }
        if (ev.type === 'trade') return ['done'];
        const pr = ev.options.find((o) => o.primary && o.enabled); if (pr) return [pr.id, pr.needsQty ? { qty: 1 } : undefined];
        return smartBase.decide(st, ev, ctx);
      },
      between(st) { if (st.over) return; const L = E.metrics(st).life; E.setPlan(st, L.energy < 35 || (L.plan === 'rest' && L.energy < 70) || (L.happinessBase < 57 && st.month > 6) ? 'rest' : 'work'); manage(st, v); },
    };
  }
  const tap = (st) => { for (let g = 0; g < 8 && !st.over; g++) { const a = acts(st).find((x) => x.suggested && x.enabled); if (!a || Z(st, a.id, a.param).ok === false) break; } };
  const P = {
    smart: smartLike(), adaptive: smartLike(),
    pledgeMax: smartLike({ pledgeMax: true }), issueAlways: smartLike({ issue: true }), guaranteeAll: smartLike({ gtd: true }), ringFenceAll: smartLike({ fence: true }),
    maxDebt: smartLike({ maxDebt: true }), 'f:frugal': smartLike(), 'f:none': smartLike(),
    naive: { ...smartLike({ naive: true, pledgeMax: true, noPlan: true }), mentor: 'hint', quiz: 'tapper', story: undefined },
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
  const ARCH = { saver: { idle: true }, founder: { issue: true }, diversified: {}, gambler: { pledgeMax: true, naive: true } };
  for (const a of Object.keys(ARCH)) { const base = POLICIES[a]; if (!base) continue; const S = smartLike(ARCH[a]);
    P[a] = { ...base, decide(st, ev, ctx) { if (ev.type === 'mech') return S.decide(st, ev, ctx); return base.decide(st, ev, ctx); }, between(st, c) { if (base.between) base.between(st, c); if (!st.over) manage(st, ARCH[a]); } }; }
  P.__gates = {
    policies: ['pledgeMax', 'issueAlways', 'guaranteeAll', 'ringFenceAll'],
    ablations: ['guaranteeAll', 'ringFenceAll'],
    gates: [
      (of, S, Pc) => { const pm = of('pledgeMax'); const sp = pm.filter((r) => r[14] & 2).length / Math.max(1, pm.length);
        return { id: 'W25-pledge', what: 'pledgeMax has a pledge spiral (3+ forced sales in one payday) in ≥ 20 % of games', status: sp >= 0.2 ? 'met' : 'NOT met', text: `pledgeMax spirals ${Pc(sp)} · margin calls in ${Pc(pm.filter((r) => r[13] > 0).length / Math.max(1, pm.length))} · in time ${Pc(S(pm).inTime)}` }; },
      (of, S, Pc) => { const ia = of('issueAlways'); const lost = ia.filter((r) => r[14] & 1).length / Math.max(1, ia.length);
        return { id: 'W25-control', what: 'issueAlways ends below 50.1 % control in ≥ 30 % of games', status: lost >= 0.3 ? 'met' : 'NOT met', text: `issueAlways lost control ${Pc(lost)} · in time ${Pc(S(ia).inTime)}` }; },
    ],
  };
  return P;
}
