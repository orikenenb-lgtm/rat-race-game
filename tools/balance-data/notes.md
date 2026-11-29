## Reading (engine lane, final balance pass of the "Next Level" upgrade, T6 verify D1/D2 + playtest items, 2026-11-22)

**Engine measured.** `d1d75867c5b6` (sha256 of the canonical bundle), every file in `tools/balance-data` (matrix N = 100 per world ×
character × policy, `--dominance 40`, `--stories 60`, `--perf`, `--rivals 80`) on a clean export of the committed tree. The box ran other
lanes' suites at the same time, so the A10 speed row is not an engine measurement.

**What changed (all rules 4 only; rules-3 golden, fixed draw counts, scrambles and replay identity hold — t2 T1–T8, determinism).**
* *Deal competition (G7).* `close` tables: the first delay step is a quick look that others rarely beat (HARD step 1: .08 / .15 / .25 for
  1 / 2 / 3 interested, was .20 / .35 / .50); a second step gives them time. w4 (prior risk 2–3 ≈ 52 %: checking is needed more often)
  closes a bit slower still. `pN` / `roiCuts` unchanged, still 4 draws per landing. AC-8 calibration passes on 300,000 cards per world.
* *The reference player reads the 👥 chip.* `smart` (sim) checks a flagged deal unless the shown risk is ≥ 30 % (the guide's own M7 rule)
  and makes a lower offer only while the risk is < 15 %; `dd:always` keeps inspecting whatever the risk. In net-worth worlds smart values a
  deal at the public basis (value × expected value factor − expected repair), not the seller's claim.
* *Due diligence (G4).* Hidden problems cost real value in the net-worth worlds (w3/w4 value factor risk 2: .72–.97, risk 3: .45–.85) and
  more cash in w1 / w2 (w1 cf risk 2 .30–.95, risk 3 −.60–.50; w2 cf table of its own, NOI risk 2 .62–.98, risk 3 .30–.85; w2 prior
  .27/.31/.26/.16). The guide's "check a flagged deal first" (M7) now outranks a lower offer too, so the highlight stays the evaluator's best.
* *Business and cycle realism (G1/G2).* Asset values follow the cycle (an asset's monthly value change × 1.5 in a boom, × 0.8 in a
  slowdown, × −0.5 in a recession, amp-scaled; only w3/w4 assets have `grow`). Non-rent cash flow feels a recession more (cfOther slow .96 /
  rec .84 / recov .96, was .98 / .90 / .97); an owner-run business loses 20 % of its customers for 6 months when a recession starts (was
  12 % for 4).
* *Archetypes (rule cards unchanged and still true, AC-30; ARCH_V 2).* gambler: overtime only while there is energy for it (was > 35 🔋:
  8–29 burnouts a game) and his lower offer is the 5 % step (offer:15 lost 70 % of his deals to refusals) — he still always tries to lower
  the price; founder: a rent asset only when it adds ≥ 20 % of E (was 10 %); diversified: a second asset of a kind from 5 % of E (was 10 %),
  a loan from 8 % (was 15 %), her lower offer is the 5 % step.
* *Playtest items.* B6: in rules 4 a crisis landing before month 6 passes by (the card still draws). S6: an inspection the information
  justified (warning signs, a checked range across zero, or a value of information worth its cost) scores ≥ 85; a payday plan choice is a
  wide band (≥ 60 unless risky) and the same "keep going" within 6 months is one decision, not one per payday (the careful learner's 42/100
  came from ~40 identical payday verdicts, not from the inspections, which already scored ~98). B4: every chance outcome of a story choice
  is a news item marked `outcome: true, hit` (job search and rent negotiation already had text; the cake order's on-time and advance
  outcomes now do too). The per-option 24-month / 3-month totals stay in the engine data.

**Gates met.** G1 (founder 39 % / diversified 47 % / saver 10 % / gambler 5 % of 31 cells, was founder 81 %), G2 (saver w3 B1, gambler w3 B0,
founder w1–w3, diversified w1–w4), G3, G4 / A6 (flagged 79 % / 52 mo beats never 76 % / 53 and always 64 % / 60; w1, w3, w4), G7 (−0.5 / −1.3 /
+0.3 / −2.3 pp, was up to −12), A2, A4, A6b, A10. Keep list: guide 71 / 63 / 79 / 64 % (worst character 55 %), blind ≤ 8 %, smart ≥ naive +
7 pp everywhere, smart w2–w4 74 / 76 / 73 %, w1 90 %.

**Director decisions (2026-11-22).** G5 is *accepted* as a known limit of the evaluator (no `optionU` change in T6). On flag-free competed cards
`inspect:1` is almost never the top option (0 %): such cards are strong deals, where the value of information is 0, and on the borderline
ones the professional check (inspect:2, full information) outranks it. On flagged competed cards it is top 91 % (limit 85 %) because of M7.
Follow-up: score inspect:1 vs inspect:2 using the level-1 range. G6 is measured on `dd:always` (mean lost deals per 60 months in [0.3, 2.5]):
2.37 — met; smart's median is 0 (mean 0.43), since a player who reads the 👥 chip rarely delays a contested deal (what G7 needed).

**A5 / A9 — the boom-growth variants (director request; full N = 100 matrices of w3 and w4, w1/w2 are unaffected by `grow`).**

| grow multipliers (exp / slow / rec / recov) | A5 (f:research best cells) | A9 abl:noCycle w3 / w4 | G1 | G2 | G4 | G7 | keep list (guide / smart w3, w4) |
|---|---|---|---|---|---|---|---|
| **1.5 / .8 / −.5 / 1 (kept)** | 0 ✗ | −1 / +2 pp ✗ | met | **met** (saver w3 B1_early) | met | met | 79 / 76 %, 64 / 73 % |
| 1.2 / .8 / −.5 / 1 | 0 ✗ | +8 / +8 ✓ | met | ✗ saver none | met | met | 66 / 66 %, 61 / 67 % |
| 1.3 / .8 / −.5 / 1 | 0 ✗ (and f:scout 0) | +5 / +7 ✓ | met | ✗ saver none | ✗ (w3 tie) | met | 69 / 70 %, 62 / 68 % |
| 1.3 / .8 / −.8 / 1 | 1 ✓ | +7 / +8 ✓ | met | ✗ saver none | met | met | 67 / 68 %, 61 / 67 % |

A weaker boom makes the cycle matter (A9) but lowers every archetype in w3/w4 together, and saver loses her one bucket (w3 B1_early was a
tie on in-time, won on median months; in every variant founder takes it by 2 games of 48). An early-study saver did not recover it. G2 is a
must-keep, so the multipliers stay at 1.5 / .8 / −.5 / 1 and A5 / A9 stay open. Research is never the best focus for structural reasons too:
`f:research` is smart with the research focus, and smart ignores the cycle signal — the information has no user in that policy.
Recommendation: give saver a recession edge first (e.g. a "buy when prices are down" rule that fits her card), then take the 1.3 / −.8 variant,
which meets A5 and A9 with every other gate.

**Still open.** A1 (guide ≥ 65 %: w2 63 %, w4 64 %), A3 / A8 (w1 smart 90 %), A7 (`plan:study`, review m13) were open before this pass; A5 / A9 above.
G9 (report): the sim sample (2–2.7k competed cards per world) is within ±5 pp of the table; the 300,000-card AC-8 check is the binding one.

## Regenerated 2026-11-27 (balance lane) — core engine 8dfce34703b1

Every file `tests/balance_gates.mjs` reads (matrix-w1..w4 N = 100, dominance-w1..w4 N = 40, stories-w1..w4 N = 60, perf, rivals N = 80) and
`tools/balance-report.md` were re-run on core engine `8dfce34703b1` (they named `d1d75867c5b6` and printed STALE). The harness now prints no
STALE line: PASS 11, FAIL 9, REPORT 16, ACCEPTED 1 (G5), MISSING 11 (the optional `--strategies` set and CR-21 columns were not produced
before either). Measured: guide 71 / 61 / 79 / 64 % in time (w1–w4; the 22 Nov reading said 71 / 63 / 79 / 64), blind ≤ 7 %, smart 87 / 71 / 76
/ 76 %. A10 (impactFor p95 10.8 ms) failed on a box running three other lanes' suites at once (load ≈ 12 on 2 cores) — not an engine reading.
The world-gate files gates-w5..w24.json were re-run on the same core engine (rules 7, N = 36; w5–w9 were rules 6 / w5 N = 40 before);
numbers are unchanged except in the worlds this round changed (w20, w21, w24).

Two readings that moved without any change on this branch (core drift between the recorded files and core `8dfce34703b1`):
* **K-keep, w1:** smart 87 % is no longer ≥ naive 82.8 % + 5 pp (it was in the 22 Nov reading); the w1 matrix moved with the core, not with a
  balance change here (w1–w4 code is byte-identical: replay corpus 144/144).
* **w18:** the re-run changed record-level numbers of the recorded file (core `f0f3bace`): net worth at the end differs by ≈ 0.1 % in 748 of
  1,620 games and 3 games end a month or two apart; every gate status and every in-time share is identical (`js/worlds/mech/insure.js`
  is unchanged on this branch). w5–w9 (older recorder: the end net worth column) and w13 (the modStat column) differ in those columns only.

After the stamp-replay fix (core `353acc6320c3`, OUTCOME_REV 2) every file above was re-run once more on the new core (gates-w25.json, the
unregistered draft, keeps its own engine hash). Every record file is identical to the 8dfce34703b1 one apart from engineSha / secs, except
gates-w20.json: with the W mandate's take / lock shut while a fund is gated, `gateEarly` falls 60 → 24 % in time (Δ 68 pp) and naive 1 → 0 %;
every w20 gate status is unchanged. perf.json was measured on a quieter box (load ≈ 4): impactFor p95 2.0 ms, 4.0 games/s — A10 is met.
