// T5 §10.1 — the shared visual vocabulary of both renderers (3D scene.js, 2D board2d.js) and the in-game UI.
// Pure data + pure helpers: no DOM, no three, no engine import (Node-importable; tests/render_vocab.test.mjs).
// Every visual concept that both renderers draw goes through here, so 3D and 2D cannot disagree (R-2).

import { K2125, norm2125, text2125, hint2125, pips2125, parts2125 } from './vocab2125.js';   // w21 / w22 / w23 / w25: the four new level kinds (pe, city, port, apex)

/** Motion tokens in ms (= the CSS --dur-* vars). Only MOTION_EXCEPTIONS may exceed tmax (A-8). */
export const MOTION = Object.freeze({ t1: 120, t2: 200, t3: 350, t4: 480, tmax: 600, dice: 1200, hop: 160, hopSquash: 90, celebrate: 1200, confetti: 2400,
  spawn: 480, despawn: 300, dust: 400, label: 600, sparkle: 600, bump: 450, pulse: 300, shake: 300, pipFill: 200, kitPop: 120, badge: 600, intro: 600 });
export const MOTION_EXCEPTIONS = Object.freeze(['dice', 'celebrate', 'confetti']);

/** Float-label colours on the #fffaf0 pill — every one ≥ 4.5:1 (T5 §2.1). Single source for 3D and 2D. */
export const LABEL_COLORS = Object.freeze({ green: '#13744a', red: '#b8322a', blue: '#2459b8', gold: '#8a5a00', pink: '#be185d' });
/** Old raw colours that callers still pass → their contrast-safe replacement. */
export const LABEL_ALIASES = Object.freeze({ '#db2777': '#be185d', '#178a55': '#13744a', '#d23b30': '#b8322a', '#2f6fdb': '#2459b8', '#a8740a': '#8a5a00' });
export function labelColor(c) {
  if (!c) return LABEL_COLORS.green;
  const k = String(c).toLowerCase();
  return LABEL_COLORS[k] || LABEL_ALIASES[k] || c;
}

/**
 * World identity (T5 §3): sky, board, edge, centre, decor, accent fill, text-safe accent ink [light, dark], plinth rim,
 * 2D motif and centre caption. The board/sky values are the themes in js/worlds/*.js (h = the sepia HISTORY_THEME).
 */
export const WORLD_STYLE = Object.freeze({
  w1: { name: 'השכונה', mood: 'late afternoon', sky: ['#ffd9a0', '#ff9f7a'], board: '#f6efe2', edge: '#6b4430', center: '#efe3cb', decor: 'trees', accent: '#f2b632', accentInk: ['#8a5a00', '#f2b632'], rim: '#f2b632', rimGlow: false, motif: 'dots', caption: 'התיק שלך' },
  w2: { name: 'העיר הגדולה', mood: 'dusk neon', sky: ['#1e2a4a', '#ff7e67'], board: '#3b4252', edge: '#1f2433', center: '#2e3440', decor: 'skyline', accent: '#ff4fd8', accent2: '#22d3ee', accentInk: ['#9d1784', '#ff4fd8'], rim: '#ff4fd8', rimGlow: true, motif: 'neon', caption: 'העיר שלך' },
  w3: { name: 'הנמל הגלובלי', mood: 'noon by the sea', sky: ['#7dd3fc', '#e0f2fe'], board: '#e9d5a8', edge: '#8b5e34', center: '#f3e3bf', decor: 'sea', accent: '#0ea5e9', accentInk: ['#0b5f78', '#38bdf8'], rim: '#0ea5e9', rimGlow: false, motif: 'waves', caption: 'הנמל שלך' },
  w4: { name: 'עמק העתיד', mood: 'night aurora', sky: ['#050816', '#1b1f4b'], board: '#e8f1ff', edge: '#94a3b8', center: '#dbeafe', decor: 'stars', accent: '#22d3ee', accent2: '#a78bfa', accentInk: ['#6d28d9', '#22d3ee'], rim: '#22d3ee', rimGlow: true, motif: 'stars', caption: 'העמק שלך' },
  // worlds wave 1 — w5 עיר התיירות (docs/full-upgrade/worlds/w5-tourism.md "Visual language"): golden-hour beach, sky #ffd6a5 → #48cae4,
  // coral accent #ff7a59, ink #9a3412, palms, 🌴. The doc's sand #f3e2c0 is ΔE76 7.6 from w3's sand and 9.6 from h (rule: ≥ 10), so
  // the board is the warmer peach sand #fdd5b8 (ΔE 11.1 to w3, 12.6 to h, 17.1 to w1); the engine theme's #f3e2c0 is legacy only.
  w5: { name: 'עיר התיירות', mood: 'golden hour beach', sky: ['#ffd6a5', '#48cae4'], board: '#fdd5b8', edge: '#9a3412', center: '#fbe9c9', decor: 'palms', accent: '#ff7a59', accent2: '#48cae4', accentInk: ['#9a3412', '#ff9f7f'], rim: '#ff7a59', rimGlow: false, motif: 'palms', caption: 'המפרץ שלך', sea: '#2ec4d6' },
  // worlds wave 2 — w6 אזור התעשייה (docs/full-upgrade/worlds/w6-industry.md "Visual language"): industrial morning haze, sky #cfd8dc →
  // #f5f0e6, steel edge #4b5563, safety orange #f97316, ink #9a3412, chimneys (decor 'stacks'), 🏭. The doc's concrete #d6d3cd is ΔE76 9.2
  // from h's newsprint (rule: ≥ 10), so the board is a cooler concrete #c9cbcc (ΔE 13.3 to h, 15.0 to w4, 15.3 to w1, 23.6 to w5); the
  // engine theme's #d6d3cd is legacy only. The dark accent ink is #fb923c (w5 already owns #ff9f7f).
  w6: { name: 'אזור התעשייה', mood: 'industrial morning haze', sky: ['#cfd8dc', '#f5f0e6'], board: '#c9cbcc', edge: '#4b5563', center: '#e7e5e4', decor: 'stacks', accent: '#f97316', accent2: '#fbbf24', accentInk: ['#9a3412', '#fb923c'], rim: '#f97316', rimGlow: false, motif: 'gears', caption: 'המפעל שלך' },
  // worlds wave 3 — w7 רשתות המסחר (docs/full-upgrade/worlds/w7-retail.md "Visual language"): a shopping street in the evening, sky
  // #2b2d42 → #ef8354, red / white awnings #e63946, ink #9b1c24, decor 'storefronts', 🛍️. The doc's paving #efe6dd is ΔE76 3.6 from w1's
  // board (rule: ≥ 10), so the board is a blush paving #f1d5d0 (ΔE 11.4 to w1 and h, 13.0 to w6, 13.6 to w5); the engine theme's #efe6dd
  // is legacy only. The UI fill (css body[data-world=w7] --accent) is the lighter #ec5562 so --ink on it stays ≥ 4.5; 3D keeps #e63946.
  w7: { name: 'רשתות המסחר', mood: 'shopping street at dusk', sky: ['#2b2d42', '#ef8354'], board: '#f1d5d0', edge: '#9b1c24', center: '#f9e8e4', decor: 'storefronts', accent: '#e63946', accent2: '#ffd166', accentInk: ['#9b1c24', '#ff8a93'], rim: '#e63946', rimGlow: false, motif: 'bags', caption: 'הרשת שלך' },
  // w8 מטרופולין הנדל"ן (docs/full-upgrade/worlds/w8-metropolis.md): a building site under a clear sky, sky #fde68a → #93c5fd, caution
  // yellow #eab308, ink #854d0e, decor 'cranes' (w3's crane.glb in the background, procedural cranes on every project), 🏗️. The doc's
  // concrete #e5e7eb is ΔE76 6.5 from w4's board, so the board is a cool concrete #d6d1e6 (ΔE 11.3 to w6, 11.9 to w4, 16.3 to w7).
  w8: { name: 'מטרופולין הנדל"ן', mood: 'building site, clear sky', sky: ['#fde68a', '#93c5fd'], board: '#d6d1e6', edge: '#854d0e', center: '#ebe8f3', decor: 'cranes', accent: '#eab308', accent2: '#93c5fd', accentInk: ['#854d0e', '#facc15'], rim: '#eab308', rimGlow: false, motif: 'cranes', caption: 'הפרויקטים שלך' },
  // worlds wave 4 — w9 מדבר האנרגיה (docs/full-upgrade/worlds/w9-energy.md "Visual language"): desert noon, sky #fef3c7 → #fbbf24 haze,
  // ochre dunes #e9c46a (ΔE76 ≥ 25 from every world), the deep-blue panels #1e3a8a, electric cyan #06b6d4 (ink #155e75 / dark #67e8f9 —
  // w4 owns #22d3ee), decor 'solar' (panel rows, w4's turbine.glb on the ridge, pylons with current pulses ∝ output), ☀️⚡.
  w9: { name: 'מדבר האנרגיה', mood: 'desert noon', sky: ['#fef3c7', '#fbbf24'], board: '#e9c46a', edge: '#92400e', center: '#f6e7b8', decor: 'solar', accent: '#06b6d4', accent2: '#1e3a8a', accentInk: ['#155e75', '#67e8f9'], rim: '#06b6d4', rimGlow: false, motif: 'solar', caption: 'התחנות שלך', panels: '#1e3a8a' },
  // w10 מרכז הפיננסים (docs/full-upgrade/worlds/w10-finance.md): a glass tower at blue hour, sky #0f172a → #3b82f6, a navy board #1e293b
  // (ΔE76 11.8 to w2's slate, ≥ 66 to the rest), gold #d4af37 (ink #7a5a0a / dark #facc15 — the doc's #a16207 is 3.8 on --paper3), decor 'towers' with a ticker ribbon that
  // flashes red on a margin call (still under reduced motion), 🏦📊.
  w10: { name: 'מרכז הפיננסים', mood: 'glass towers at blue hour', sky: ['#0f172a', '#3b82f6'], board: '#1e293b', edge: '#0f172a', center: '#334155', decor: 'towers', accent: '#d4af37', accent2: '#3b82f6', accentInk: ['#7a5a0a', '#facc15'], rim: '#d4af37', rimGlow: true, motif: 'ticker', caption: 'המשרד שלך' },
  // w13 אצטדיון הכוכבים (docs/full-upgrade/worlds/w13-stadium.md): a night match under floodlights, sky #0b1020 → #1e3a8a, the pitch board
  // #166534 (ΔE76 ≥ 49 from every world), edge #14532d, the club red #dc2626 (ink #7f1d1d / dark #fca5a5; the UI fill is the lighter #f05252 so
  // --ink on it stays ≥ 4.5), decor 'floodlights' (four masts with lamp heads, still — nothing moves, also under reduced motion), ⚽🏟️.
  w13: { name: 'אצטדיון הכוכבים', mood: 'night match under floodlights', sky: ['#0b1020', '#1e3a8a'], board: '#166534', edge: '#14532d', center: '#15803d', decor: 'floodlights', accent: '#dc2626', accent2: '#f8fafc', accentInk: ['#7f1d1d', '#fca5a5'], rim: '#dc2626', rimGlow: true, motif: 'pitch', caption: 'המועדון שלך' },
  // w11 התאגיד הבינלאומי (docs/full-upgrade/worlds/w11-multinational.md "Visual language"): a world map at night, sky #020617 → #1e1b4b, the
  // dark-teal board #134e4a (ΔE76 ≥ 22 from every world), edge #115e59, amber #f59e0b (the doc's ink #b45309 is 3.98:1 on --paper3 — ink
  // #92400e / dark #fbbf24), decor 'globe' (a wire globe behind the board, five country districts in their own fictional colours, supply arcs
  // that turn red when a port is disrupted — still: nothing moves, also under reduced motion), 🌍.
  w11: { name: 'התאגיד הבינלאומי', mood: 'world map at night', sky: ['#020617', '#1e1b4b'], board: '#134e4a', edge: '#115e59', center: '#0f766e', decor: 'globe', accent: '#f59e0b', accent2: '#5eead4', accentInk: ['#92400e', '#fbbf24'], rim: '#f59e0b', rimGlow: true, motif: 'globe', caption: 'הקבוצה שלך' },
  // w15 מגדלי הענן (w15-cloud.md, CATALOG-25 §1.4): violet dusk over server towers, sky #1e1b4b → #4c1d95, a cool lavender board #c7d2fe (the
  // catalog's #e2e8f0 is ΔE76 4.4 from w4's #e8f1ff — #c7d2fe is ≥ 13 from every world), edge #a5b4fc, violet #7c3aed (ink #4c1d95 / dark
  // #c4b5fd; the UI fill is #a78bfa so --ink on it stays ≥ 4.5 — #7c3aed stays the 3D accent and tile H with white ink 5.7:1), decor 'servers'
  // (rows of racks with LED dots + a cloud of user particles over the board ∝ the users — still under reduced motion / the low tier), ☁️📱.
  w15: { name: 'מגדלי הענן', mood: 'violet dusk over server towers', sky: ['#1e1b4b', '#4c1d95'], board: '#c7d2fe', edge: '#a5b4fc', center: '#e0e7ff', decor: 'servers', accent: '#7c3aed', accent2: '#22d3ee', accentInk: ['#4c1d95', '#c4b5fd'], rim: '#7c3aed', rimGlow: true, motif: 'cloud', caption: 'האפליקציה שלך' },
  // w12 האימפריה (docs/full-upgrade/worlds/w12-empire.md "Visual language"): marble and bronze, sky #f5f5f4 → #a8a29e, deep green #166534
  // (ink #14532d / dark #86efac; the UI fill is the lighter #4ade80 so --ink on it stays ≥ 4.5 — #166534 stays the 3D accent and tile Z with
  // white ink 7.1:1), bronze edge #78350f. The doc's marble #f3f0ea is ΔE76 3.9 from w1's board, so the board is a pale verde marble #cce2d4
  // (ΔE ≥ 12.4 from every world). Decor 'tower' (the HQ tower at the board centre; a guarantee CABLE from it to every guaranteed division, a
  // FENCE around every ring-fenced one; still — nothing moves, also under reduced motion), 👑🏛️.
  w12: { name: 'האימפריה', mood: 'marble and bronze', sky: ['#f5f5f4', '#a8a29e'], board: '#cce2d4', edge: '#78350f', center: '#e7efe9', decor: 'tower', accent: '#166534', accent2: '#b45309', accentInk: ['#14532d', '#86efac'], rim: '#b45309', rimGlow: false, motif: 'crown', caption: 'האימפריה שלך', bronze: '#92400e' },
  // w16 ארץ השדות (w16-fields.md has no visual sheet — designed here, CATALOG-25 §1.4 "fields and water in the valley"): fields at golden
  // hour, sky #fde68a → #fdba74, a wheat-olive board #c9c46b (ΔE76 ≥ 14 from every world; w9's ochre is the nearest), dark-soil edge #713f12,
  // irrigation blue #0284c7 (the tile H fill; ink #075985 / dark #7dd3fc; the UI fill is #38bdf8 so --ink on it stays ≥ 4.5), decor 'silos'
  // (grain silos + a water tower behind the board and furrowed field strips around it — still, also under reduced motion), 🌾.
  w16: { name: 'ארץ השדות', mood: 'fields at golden hour', sky: ['#fde68a', '#fdba74'], board: '#c9c46b', edge: '#713f12', center: '#dbd58a', decor: 'silos', accent: '#0284c7', accent2: '#eab308', accentInk: ['#075985', '#7dd3fc'], rim: '#a16207', rimGlow: false, motif: 'fields', caption: 'המשק שלך' },
  // CATALOG-25 wave A3 / A4 (2026-11-25) — w14 / w17 / w18 / w19 / w20 have no visual sheet in their docs: designed here from the catalog
  // lines and each world file's legacy theme. Every board is ΔE76 ≥ 10 from every other world's (tests/render_vocab + contrast).
  // w14 רובע הבנקים: stone columns and brass at dusk — sky #fde68a → #c2410c (the world file's own sky, so the page and the 3D sky agree), a sandstone board #b8ab98 (ΔE 12.7 to h, the nearest), slate
  // #475569 = the 3D accent and tile J (white 7.6:1), ink #334155 / dark #cbd5e1 (UI fill #94a3b8), decor 'columns' (a bank hall's colonnade
  // and pediment behind the board, a round vault door; still), 🏛️.
  w14: { name: 'רובע הבנקים', mood: 'stone columns and brass at dusk', sky: ['#fde68a', '#c2410c'], board: '#b8ab98', edge: '#57534e', center: '#d6cdbd', decor: 'columns', accent: '#475569', accent2: '#b45309', accentInk: ['#334155', '#cbd5e1'], rim: '#b45309', rimGlow: false, motif: 'columns', caption: 'הבנק שלך' },
  // w17 גבעת המעבדות: a lab hill under a clean sky — sky #ccfbf1 → #5eead4 (the world file's own sky), a mint board #a7e3d6 (ΔE 12.6 to w12), teal #0d9488 = the 3D
  // accent and tile V (white 3.7:1 — large text on the 3D tile, a dark text shadow on the 2D tile), ink #115e59 / dark #5eead4 (UI fill #2dd4bf),
  // decor 'labs' (glass lab blocks, greenhouse domes and a helix sculpture on the hill; still), 🧪.
  w17: { name: 'גבעת המעבדות', mood: 'a lab hill under a clean sky', sky: ['#ccfbf1', '#5eead4'], board: '#a7e3d6', edge: '#115e59', center: '#d1f2ea', decor: 'labs', accent: '#0d9488', accent2: '#f59e0b', accentInk: ['#115e59', '#5eead4'], rim: '#0d9488', rimGlow: false, motif: 'flask', caption: 'המעבדה שלך' },
  // w18 חוף הסערות: a stormy coast — sky #94a3b8 → #312e81, a storm-slate board #8fa3bd (ΔE ≥ 20 from every world), indigo #4f46e5 = the 3D
  // accent (tile Z #312e81, white 11.4:1), ink #3730a3 / dark #a5b4fc (UI fill #818cf8), decor 'lighthouse' (a lighthouse on the rocks, a wave
  // ring, storm clouds that gather in the storm season — still; the clouds follow the insurer's level, no updater), ☂️🌊.
  w18: { name: 'חוף הסערות', mood: 'a stormy coast', sky: ['#94a3b8', '#312e81'], board: '#8fa3bd', edge: '#312e81', center: '#c7d2e4', decor: 'lighthouse', accent: '#4f46e5', accent2: '#f97316', accentInk: ['#3730a3', '#a5b4fc'], rim: '#4f46e5', rimGlow: false, motif: 'umbrella', caption: 'חברת הביטוח שלך', sea: '#1e3a8a' },
  // w19 פעמון הבורסה: the exchange floor at the opening bell — sky #374151 → #111827, a dark oak floor #3d3426 (ΔE 21.7 to w2), brass #b45309
  // = the 3D accent and tile W (white 5.0:1), the ticker green #16a34a as the second accent, ink #7c2d12 / dark #fdba74 (UI fill #fbbf24),
  // decor 'bell' (a brass bell on its frame behind the board and a ticker wall; still — the bell never swings), 🔔.
  w19: { name: 'פעמון הבורסה', mood: 'the exchange floor at the opening bell', sky: ['#374151', '#111827'], board: '#3d3426', edge: '#b45309', center: '#57493a', decor: 'bell', accent: '#b45309', accent2: '#16a34a', accentInk: ['#7c2d12', '#fdba74'], rim: '#d97706', rimGlow: true, motif: 'bell', caption: 'החברה שלך' },
  // w20 רחוב הקרנות: trading screens at night — sky #0b1020 → #020617, a night board #0b1020 (ΔE 11.7 to w10's navy), screen cyan #22d3ee =
  // the 3D accent (tile W #0e7490, white 5.4:1), ink #155e75 / dark #22d3ee (UI fill #22d3ee), decor 'screens' (walls of trading screens and
  // dark towers; the screens are lit, nothing moves), 📈.
  w20: { name: 'רחוב הקרנות', mood: 'trading screens at night', sky: ['#0b1020', '#020617'], board: '#0b1020', edge: '#0e7490', center: '#162033', decor: 'screens', accent: '#22d3ee', accent2: '#f43f5e', accentInk: ['#155e75', '#22d3ee'], rim: '#22d3ee', rimGlow: true, motif: 'screens', caption: 'הקרן שלך' },
  // CATALOG-25 wave A5 / A6 (2026-11-27) — w21 / w22 / w23 / w24 / w25 (w25 is an unregistered draft: its look waits here for the
  // registration). No visual sheet in the five docs — designed from the catalog lines; each sky is the world file's own (the page and the 3D
  // sky agree). Every board is ΔE76 ≥ 10 from every other world's (tests/render_vocab + contrast), every accent ink ≥ 4.5:1 on all three
  // surfaces in light and dark, --ink ≥ 4.5 on every UI fill (css/game.css body[data-world]).
  // w21 בית ההשקעות הפרטי: a boardroom in walnut and green leather — a walnut board #7c5a3a (ΔE 24.6 to w19, the nearest), green #15803d =
  // the 3D accent and tile W (white 5.0:1), brass #b45309, ink #065f46 / dark #6ee7b7 (UI fill #6ee7b7), decor 'boardroom' (a long table with
  // its chairs behind the board, a wall of deal plaques, a still wall clock; nothing moves), motif 'gavel', 💼.
  w21: { name: 'בית ההשקעות הפרטי', mood: 'a boardroom in walnut and green leather', sky: ['#fef3c7', '#78350f'], board: '#7c5a3a', edge: '#3f2a17', center: '#9a7350', decor: 'boardroom', accent: '#15803d', accent2: '#b45309', accentInk: ['#065f46', '#6ee7b7'], rim: '#b45309', rimGlow: false, motif: 'gavel', caption: 'קרן הרכישות שלך' },
  // w22 העיר החדשה: a master plan on bare hills — a sage board #c3d9a5 (ΔE 16.7 to w3), planning blue #2563eb = the 3D accent and tile W
  // (white 5.2:1), park green #16a34a, ink #1d4ed8 / dark #93c5fd (UI fill #93c5fd), decor 'masterplan' (bare terraced hills, survey stakes,
  // a planning table with a white model city; still), motif 'blocks', 🏙️.
  w22: { name: 'העיר החדשה', mood: 'a master plan on bare hills', sky: ['#e0f2fe', '#2563eb'], board: '#c3d9a5', edge: '#4d7c0f', center: '#dbe8c6', decor: 'masterplan', accent: '#2563eb', accent2: '#16a34a', accentInk: ['#1d4ed8', '#93c5fd'], rim: '#2563eb', rimGlow: false, motif: 'blocks', caption: 'העיר החדשה שלך' },
  // w23 בית המסחר העולמי: a tanker port at dusk — a harbour-concrete board #5d6b78 (ΔE 17.0 to w2), amber #d97706 = the 3D accent and tile W
  // (white 3.2:1 — large text on the 3D tile, a dark text shadow on the 2D tile), sea teal #0e7490, ink #9a3412 / dark #fcd34d (UI fill
  // #fcd34d), decor 'tankers' (a dark harbour, moored tankers, round storage tanks and two gantry cranes; still), motif 'curve', 🚢.
  w23: { name: 'בית המסחר העולמי', mood: 'a tanker port at dusk', sky: ['#fde68a', '#334155'], board: '#5d6b78', edge: '#d97706', center: '#7a8794', decor: 'tankers', accent: '#d97706', accent2: '#0e7490', accentInk: ['#9a3412', '#fcd34d'], rim: '#d97706', rimGlow: true, motif: 'curve', caption: 'בית המסחר שלך', sea: '#0f2a44' },
  // w24 אוצר המדינה: a FICTIONAL island's treasury by a lagoon — a lagoon board #bfe3ee (ΔE 11.4 to w4), teal #0f766e = the 3D accent and
  // tile W (white 5.5:1), coral #fb7185, ink #115e59 / dark #5eead4 (UI fill #5eead4), decor 'capitol' (a round white hall with a dome on the
  // island, palms, a lagoon and coral; no flag, no emblem, nothing that resembles a real place; still), motif 'coral', 🏝️.
  w24: { name: 'אוצר המדינה', mood: 'a fictional island treasury by a lagoon', sky: ['#e0f2fe', '#0f766e'], board: '#bfe3ee', edge: '#0f766e', center: '#e0f4f8', decor: 'capitol', accent: '#0f766e', accent2: '#fb7185', accentInk: ['#115e59', '#5eead4'], rim: '#0f766e', rimGlow: false, motif: 'coral', caption: 'האוצר של האי', sea: '#0e7490' },
  // w25 מגדל העולם (draft): a glass tower with a gold crown at night — a dark-emerald board #1c2a24 (ΔE 14.0 to w19), gold #c9a227 = the 3D
  // accent (tile W #d4af37 with dark ink 8.4:1), emerald #047857, ink #854d0e / dark #fde68a (UI fill #fde68a), decor 'summit' (dark glass
  // towers around a tall crowned tower behind the board; the lit windows are fixed, nothing moves), motif 'spire', 🗼.
  w25: { name: 'מגדל העולם', mood: 'a glass tower with a gold crown at night', sky: ['#fde68a', '#111827'], board: '#1c2a24', edge: '#d4af37', center: '#26382f', decor: 'summit', accent: '#c9a227', accent2: '#047857', accentInk: ['#854d0e', '#fde68a'], rim: '#d4af37', rimGlow: true, motif: 'spire', caption: 'המגדל שלך' },
  // T5 verify A-36 / D7: the history board is aged newsprint #daceb8 (was #efe4c8): ΔE76 12.7 to w1 and w3 (was 8.9 / 11.0), 23.3 to w4
  h: { name: 'מכונת הזמן', mood: 'sepia newspaper', sky: ['#efe2c4', '#c9b089'], board: '#daceb8', edge: '#5b4127', center: '#e6d6b0', decor: 'history', accent: '#c8a24a', accentInk: ['#7a5520', '#c8a24a'], rim: '#c8a24a', rimGlow: false, motif: 'news', caption: 'התיק שלך' },
});
/** world object or id → its WORLD_STYLE entry (history mode → h; unknown → w1). */
export function worldStyle(w) {
  const id = w && typeof w === 'object' ? (w.mechanic === 'history' ? 'h' : (w.baseId || w.id)) : w;   // ∞ a season world (x…) looks like its base map
  return WORLD_STYLE[id] || WORLD_STYLE.w1;
}

/** Character colours (T5 §3.1): portrait token fill and the pawn ring / 2D token border. Distinct within each world. */
export const CHAR_STYLE = Object.freeze({
  teacher: '#d9485f', driver: '#3a7bd5', dev: '#7b5cd6', doctor: '#1f9d8a',
  lawyer: '#4b5563', chef: '#e8833a', pm: '#2a9df4',
  importer: '#c2410c', exporter: '#4d7c0f', captain: '#0e7490',
  founder: '#db2777', engineer: '#64748b', social: '#16a34a',
  hotelier: '#0e7490', restaurateur: '#e8833a', promoter: '#c026d3',   // w5
  opseng: '#0f766e', heir: '#b45309', trader: '#475569',                // w6
  shopFounder: '#be123c', cfo: '#1d4ed8', franchisor: '#7c3aed',        // w7
  developer: '#ca8a04', landowner: '#4d7c0f', contractor: '#ea580c',    // w8
  gridEng: '#0891b2', infraFund: '#1e3a8a', kibbutz: '#65a30d',         // w9
  allocator: '#a16207', blockHeir: '#7c2d12', floorTrader: '#be123c',   // w10
  coachOwner: '#15803d', localTycoon: '#b91c1c', academyDirector: '#65a30d',   // w13
  ceo: '#b45309', oldExporter: '#0f766e', pe: '#4338ca',                    // w11
  soloFounder: '#7c3aed', bigTechExec: '#1d4ed8', bootstrapper: '#15803d',   // w15
  chair: '#78350f', activist: '#be123c', thirdGen: '#0f766e',            // w12
  agronomist: '#4d7c0f', moshavFarmer: '#a16207', agriFund: '#1d4ed8',   // w16
  riskChief: '#475569', familyBanker: '#b45309', fintechFounder: '#7c3aed',   // w14
  scientist: '#0d9488', pharmaVet: '#1d4ed8', bioInvestor: '#be185d',      // w17
  actuary: '#4338ca', topBroker: '#c2410c', mutualChair: '#15803d',        // w18
  founderCeo: '#b45309', familyBoard: '#0f766e', turnaroundCeo: '#b91c1c',   // w19
  quantAnalyst: '#0891b2', starPicker: '#ca8a04', endowmentPm: '#4d7c0f',    // w20
  operatingPartner: '#15803d', dealMaker: '#be123c', firstTimeGP: '#2563eb',     // w21
  cityPlanner: '#0891b2', plotMagnate: '#a16207', transitEngineer: '#7c3aed',     // w22
  oilTrader: '#9a3412', shipOwner: '#0e7490', tradeFinancier: '#4338ca',          // w23
  economist: '#0f766e', formerBanker: '#475569', reformer: '#db2777',             // w24
  founderChair: '#a16207', heirTwins: '#be185d', outsiderCeo: '#1d4ed8',          // w25 (draft)
});
export const CHAR_FALLBACK = '#a8763e';

/** Business growth stages (= T3 §6.8). */
export const STAGE_LABELS = Object.freeze(['התחלה', 'יציב', 'צומח', 'מותג']);
/** Business archetype → icon-atlas cell (3D sign) and emoji (2D corner). */
export const ARCHETYPE_ICON = Object.freeze({ coffee: 'cup', laundromat: 'washer', toyshop: 'box', pizza: 'pizza', app: 'phone' });
export const ARCHETYPE_EMOJI = Object.freeze({ coffee: '☕', laundromat: '🧺', toyshop: '📦', pizza: '🍕', app: '📱' });
/** Activity → icon-atlas cell (3D badge), emoji (2D badge) and text (modal / accessible name, T5-A1…A5). */
export const ACTIVITY_ICON = Object.freeze({ busy: 'people', competitor: 'rival', breakdown: 'wrench', stockout: 'emptybox', season: 'garland', trouble: 'alert' });
export const ACTIVITY_EMOJI = Object.freeze({ busy: '👥', competitor: '🏪', breakdown: '🔧', stockout: '📭', season: '🎉', trouble: '⚠' });
export const ACTIVITY_TEXT = Object.freeze({ busy: 'יש תור', competitor: 'מתחרה חדש בסביבה', breakdown: 'תקלה בציוד', stockout: 'המלאי אזל', season: 'עונה חמה', trouble: 'העסק בבעיה' });
/** Trouble beats activity: the order in which one badge is chosen (T5 §5.2 "at most one badge per item"). */
export const ACTIVITY_ORDER = Object.freeze(['trouble', 'breakdown', 'stockout', 'competitor', 'busy', 'season', 'event']);

/** City model name → 2D emoji (moved unchanged from board2d.js CITY_ICON, T1§2.4). Keys may carry 'dir/'. */
export const CITY_EMOJI = Object.freeze({ apartment: '🏢', business: '🏪', stock: '📈', crypto: '🪙', bank: '🏦', tower: '🏙️', mall: '🛍️', hotel: '🏨', ship: '🚢', warehouse: '📦',
  factory: '🏭', gold: '🥇', campus: '🏫', datacenter: '🖥️', rocket: '🚀', foundation: '💗', home_family: '🏡', wedding: '💍', university: '🎓', pension: '🏝️',
  index_fund: '📊', side_hustle: '🛠️', hospital: '🏥', skyline: '🏙️', crane: '🏗️', turbine: '🌬️', time_machine: '🕰️', ticker_board: '📊',
  // w5 model keys (procedural stand-ins in 3D, js/render/kit3d.js RESORT_KIT; no .glb files)
  hotel_beach: '🏨', resort: '🏝️', spa: '♨️', conference: '🏛️', waterpark: '🌊', apartments: '🏘️', restaurant: '🍽️', dive_center: '🤿', staff_housing: '🏢',
  // w6 model keys (procedural stand-ins in 3D, js/render/standins3d.js; no .glb files). warehouse keeps its 📦.
  factory_cnc: '⚙️', factory_plastic: '🧴', factory_food: '🥫', factory_recycle: '♻️', factory_metal: '🔩', factory_pack: '📦',
  // w7 / w8 model keys (procedural stand-ins in 3D, js/render/standins3d.js; no .glb files). w7's warehouse (the DC) keeps its 📦.
  store_street: '🏪', store_mall: '🛍️', store_outlet: '🏷️', store_airport: '✈️', stock_pallets: '📦', ecom_hub: '🌐', regional_office: '🏢',
  tower_build: '🏗️', logistics_build: '🚚', office_build: '🏢', plot_fence: '🚧', tower_done: '🏙️',
  // w9 / w10 model keys (procedural stand-ins in 3D, js/render/standins910.js; no .glb files)
  solar_field: '☀️', wind_farm: '🌬️', battery_yard: '🔋', solar_storage: '🔆', pylon_line: '🗼', h2_pilot: '🧪', grid_slot: '🔌', desert_plot: '🏜️',
  stone_block: '🧱', vault: '🔒', glass_tower: '🏦',
  // w13 model keys (procedural stand-ins in 3D, js/render/standins13.js; no .glb files)
  stadium: '🏟️', billboard: '📣', club_shop: '🧣',
  // w14 / w17 / w18 / w19 / w20 model keys (procedural stand-ins in 3D, js/render/standins1420.js; no .glb files)
  bank_hall: '🏦', lab_block: '🧪', insurer_hq: '☂️', exchange_floor: '🔔', trading_floor: '📈',
  // w21 / w22 / w23 / w25 model keys (procedural stand-ins in 3D, js/render/standins2125.js; no .glb files)
  boardroom_table: '💼', masterplan_hill: '🗺️', tanker_port: '🚢', tower_crown: '🗼' });
/** w11 / w15: the same model keys (regional_office, glass_tower, warehouse) read differently in these worlds — a subsidiary, the app's tower. */
export const CITY_EMOJI_W = Object.freeze({ w11: Object.freeze({ regional_office: '🏢', glass_tower: '🏙️', warehouse: '📦' }), w15: Object.freeze({ glass_tower: '📱', regional_office: '🖥️' }),
  w12: Object.freeze({ hotel: '👑', tower: '🏛️', warehouse: '📦', regional_office: '🚢', glass_tower: '🏦' }), w16: Object.freeze({ warehouse: '🌾', factory_pack: '☀️', business: '🧺' }), w17: Object.freeze({ business: '🔬' }) });
export function cityEmoji(model, worldId = null) { const name = String(model || '').split('/').pop(); return ((worldId && CITY_EMOJI_W[worldId]) || {})[name] || CITY_EMOJI[name] || '🏠'; }


/** Kind labels for city entries that are not world `kinds` (holdings, angels, the foundation, life items). */
export const KIND_FALLBACK = Object.freeze({ holding: 'השקעה', angel: 'השקעת אנג׳ל', foundation: 'קרן', life: 'חיים' });

/** Hints by stage (T5-H0…H3) and for upgrades (T5-HU). */
const HINTS = ['כדי להתייצב: רווח ממוצע חיובי לאורך 3 חודשים.', 'כדי לצמוח: להרחיב, לגייס עובדים או להגדיל את המכירות.',
  'כדי להפוך למותג: שנה של פעילות, מנהל או שווי גבוה, והרחבה.', 'זה השלב הכי גבוה. העסק מכניס גם כשאתה לא שם.'];
const HINT_UP = 'אפשר לשדרג במשבצת "שדרוג" בלוח.';

const int = (x, d = 0) => (Number.isFinite(Number(x)) ? Math.round(Number(x)) : d);
/** w6 condition light (plant.js cityModels condLight): the words a light stands for (light + pips: never colour alone). */
export const PLANT_LIGHTS = Object.freeze(['green', 'amber', 'red']);
export const PLANT_LIGHT_HE = Object.freeze({ green: 'תקין', amber: 'שחוק', red: 'במצב ירוד' });
export const PLANT_LIGHT_COLOR = Object.freeze({ green: '#22c55e', amber: '#f59e0b', red: '#ef4444', off: '#6b7280' });
/** w7 branch ramp stages (chain.js cityModels stage 0–4: 0 = fit-out, 4 = mature) and w8 build words. */
export const BRANCH_STAGE_HE = Object.freeze(['בשיפוץ', 'נפתח', 'בהרצה', 'כמעט בשל', 'בשל']);
const clampN = (x, a, b, d) => Math.max(a, Math.min(b, int(x, d)));
const frac = (x) => (Number.isFinite(Number(x)) ? Math.max(0, Math.min(1, Math.round(Number(x) * 100) / 100)) : 0);
/** w9 energy stages (energy.js cityModels stage: 0 permit / slot / plot, 1–3 build, 4 operating, 5 a failed hydrogen pilot) and techs. */
export const ENERGY_STAGE_HE = Object.freeze(['בהיתרים', 'בבנייה', 'בבנייה', 'בבנייה', 'מחוברת ומייצרת', 'נסגר']);
export const ENERGY_TECH_HE = Object.freeze({ solar: 'שדה סולארי', wind: 'חוות רוח', storage: 'אגירת סוללות', hybrid: 'סולארי עם אגירה', line: 'קו הולכה', h2: 'פיילוט מימן', slot: 'חיבור לרשת', site: 'קרקע לפרויקט' });
export const OFFTAKE_HE = Object.freeze({ ppa: 'חוזה PPA', merchant: 'שוק חופשי', line: 'תעריף מפוקח' });
/** w10 liquidity classes (portfolio.js cityModels cls): the words a block's look stands for (glass / stone / vault — never colour alone). */
export const LIQ_CLASSES = Object.freeze(['daily', 'monthly', 'locked']);
export const LIQ_HE = Object.freeze({ daily: 'נזיל תוך יומיים', monthly: 'נזילות חודשית', locked: 'נעול' });
export const LIQ_COLOR = Object.freeze({ daily: '#7dd3fc', monthly: '#d6c7a1', locked: '#475569' });
/** w13 (league.js cityModels): the club's tier words, the stadium's works (stage 0 none / 1 / 2 of the expansion) and the age bands of a player token. */
export const DIV_HE = Object.freeze(['הדרג השלישי', 'הדרג השני', 'הדרג הראשון']);
export const AGE_BAND = Object.freeze([[21, 'young', 'צעיר'], [24, 'rising', 'עולה'], [28, 'prime', 'בשיא'], [30, 'late', 'אחרי השיא'], [99, 'vet', 'ותיק']]);
/** a player's age → its band {id, he} (the token's age ring; the same bands as the market value's age factor) */
export function ageBand(age) { const a = Number(age) || 0; const b = AGE_BAND.find((x) => a <= x[0]) || AGE_BAND[AGE_BAND.length - 1]; return { id: b[1], he: b[2] }; }
/** w11 (multinational.js COUNTRIES): the five fictional markets — their words and a FICTIONAL two-colour band (never a real flag: one colour
 *  + a stripe, chosen only to tell the districts apart; the country is always also named in words). */
export const COUNTRY_IDS = Object.freeze(['eu', 'us', 'in', 'br', 'vn']);
export const COUNTRY_HE = Object.freeze({ eu: 'אירופה', us: 'ארה״ב', in: 'הודו', br: 'ברזיל', vn: 'וייטנאם' });
export const COUNTRY_BAND = Object.freeze({ eu: Object.freeze(['#6366f1', '#e0e7ff']), us: Object.freeze(['#f97316', '#ffedd5']), in: Object.freeze(['#10b981', '#d1fae5']),
  br: Object.freeze(['#eab308', '#1e3a8a']), vn: Object.freeze(['#e11d48', '#ffe4e6']) });
export const SUB_KIND_HE = Object.freeze({ factory: 'מפעל', retail: 'רשת חנויות', software: 'תוכנה', distribution: 'הפצה', services: 'שירותים' });
/** w15 (market.js REGIMES ids → words) */
export const REGIME_HE = Object.freeze({ growth: 'צמיחה', bubble: 'בועה', recession: 'מיתון', recovery: 'התאוששות', highVol: 'תנודתיות גבוהה', sectorCrisis: 'משבר בענף' });
const cid = (x) => (COUNTRY_IDS.includes(x) ? x : null);
/** w12 (holding.js KINDS): a division's kind → words (its home world's driver is in the panel); the group ratings (best → worst). */
export const DIV_KIND_HE = Object.freeze({ tour: 'מלונות ותיירות', ind: 'תעשייה', ret: 'קמעונאות', re: 'נדל"ן', en: 'אנרגיה', fin: 'פיננסים', glo: 'סחר בינלאומי', trophy: 'חטיבת יוקרה' });
export const DIV_HOME_EMOJI = Object.freeze({ tour: '🌴', ind: '🏭', ret: '🛍️', re: '🏗️', en: '☀️', fin: '📊', glo: '🌍', trophy: '👑' });
export const RATINGS_HE = Object.freeze(['AA', 'A', 'BBB', 'BB', 'B', 'CCC']);
/** w16 (harvest.js CROPS / REG): crops, field phases and the supply regimes in words */
export const CROP_HE = Object.freeze({ wheat: 'חיטה', cotton: 'כותנה', avo: 'אבוקדו' });
export const CROP_EMOJI = Object.freeze({ wheat: '🌾', cotton: '☁️', avo: '🥑' });
export const PHASE_HE = Object.freeze({ idle: 'מחכה לזריעה', grow: 'בגידול', young: 'מטע צעיר' });
export const FIELD_REGIME_HE = Object.freeze({ normal: 'עונה רגילה', bumper: 'שנת שפע', drought: 'בצורת', glut: 'עודף עולמי' });
/** w14 / w17 / w18 / w19 / w20: the words of the five new level kinds (the engines' own names; the 2D card and the accessible names) */
export const SEG_HE = Object.freeze({ mort: 'משכנתאות', sme: 'עסקים קטנים', dev: 'יזמי נדל"ן', cons: 'אשראי צרכני', corp: 'חברות גדולות' });   // w14 credit.js SEG
export const SEG_COLOR = Object.freeze({ mort: '#2563eb', sme: '#16a34a', dev: '#d97706', cons: '#db2777', corp: '#475569' });
export const SEG_IDS = Object.freeze(['mort', 'sme', 'dev', 'cons', 'corp']);
export const FLASK_HE = Object.freeze({ dec: 'מחכה להחלטה', run: 'בניסוי', drug: 'תרופה בשוק', dead: 'נכשלה', lab: 'במחקר' });   // w17 trials.js states
export const STAGE_HE17 = Object.freeze(['שלב I', 'שלב II', 'שלב III', 'אישור', 'בשוק']);
export const LINE_HE = Object.freeze({ car: 'רכב', coast: 'דירות בחוף', inland: 'דירות בפנים הארץ', health: 'בריאות', bi: 'אובדן הכנסות לעסקים' });   // w18 insure.js LN
export const LINE_IDS = Object.freeze(['car', 'coast', 'inland', 'health', 'bi']);
export const LINE_EMOJI = Object.freeze({ car: '🚗', coast: '🏖️', inland: '🏠', health: '🩺', bi: '🏢' });
export const DIVB_HE = Object.freeze({ plant: 'המפעלים', chain: 'הרשת' });   // w19 bell.js DIVS
const mm = (x) => { const v = Math.max(0, +x || 0); return v >= 1e9 ? `₪${(Math.round(v / 1e7) / 100).toLocaleString('en-US')} מיליארד` : `₪${Math.round(v / 1e6).toLocaleString('en-US')} מיליון`; };
const r4 = (x) => (Number.isFinite(Number(x)) ? Math.round(Number(x) * 10000) / 10000 : 0);
const divk = (x) => (DIV_KIND_HE[x] ? x : 'ret');
const cropk = (x) => (CROP_HE[x] ? x : 'wheat');
/** Normalise a level object (T5 §5.1) → a safe copy, or null when it carries nothing to draw. */
export function normLevel(level) {
  if (!level || typeof level !== 'object') return null;
  if (K2125.has(level.kind)) return norm2125(level);   // w21 / w22 / w23 / w25 (vocab2125.js)
  if (level.kind === 'biz') {
    const n = Math.max(0, Math.min(3, int(level.n, -1)));
    if (!Number.isFinite(Number(level.n))) return null;            // no stage data (A-16): plinth only
    return { kind: 'biz', n, of: 3, label: STAGE_LABELS[n], type: level.type || null, activity: level.activity || null, trouble: !!level.trouble };
  }
  if (level.kind === 'upgrade') {
    const of = Math.max(1, Math.min(6, int(level.of, 2)));
    return { kind: 'upgrade', n: Math.max(0, Math.min(of, int(level.n))), of, activity: null, trouble: false };
  }
  if (level.kind === 'occ') {   // w5: occupancy decile of an op-asset (season.js cityModels), a closed asset, a closed wing
    const closed = !!level.closed;
    const n = closed ? 0 : Math.max(0, Math.min(10, int(level.n, 0)));
    const pct = closed ? 0 : Math.max(0, Math.min(100, Number.isFinite(Number(level.occ)) ? Math.round(Number(level.occ) * 100) : n * 10));
    return { kind: 'occ', n, of: 10, pct, occ: pct / 100, closed, wing: !!level.wing, activity: null, trouble: false };   // occ kept: normLevel(normLevel(x)) = normLevel(x)
  }
  if (level.kind === 'plant') {   // w6: a production line (plant.js cityModels): condition pips 1–3 + light, running / down / ordered / mothballed
    const n = Math.max(1, Math.min(3, int(level.n, 2)));
    const light = PLANT_LIGHTS.includes(level.light) ? level.light : n >= 3 ? 'green' : n === 2 ? 'amber' : 'red';
    const cond = Number.isFinite(Number(level.cond)) ? Math.max(0, Math.min(100, Math.round(Number(level.cond)))) : null;
    const pending = !!level.pending, mothball = !pending && !!level.mothball, down = !pending && !mothball && !!level.down;
    const util = Number.isFinite(Number(level.util)) ? Math.max(0, Math.round(Number(level.util) * 1000) / 1000) : 0;
    const running = !pending && !mothball && !down && level.running !== false && util > 0;
    const shift = Math.max(1, Math.min(3, int(level.shift, 1)));
    const hazard = ['low', 'mid', 'high'].includes(level.hazard) ? level.hazard : null;
    return { kind: 'plant', n, of: 3, light, cond, running, down, pending, mothball, util, shift, hazard, activity: down ? { breakdown: true } : null, trouble: false };
  }
  if (level.kind === 'branch') {   // w7: a branch (chain.js cityModels): ramp stage 0–4 (0 = fit-out), own / franchise, over-span flicker, stock-out
    const fitout = !!level.fitout; const n = fitout ? 0 : clampN(level.n, 1, 4, 1);
    const stockout = !fitout && !!level.stockout && level.own !== false;
    return { kind: 'branch', n, of: 4, own: level.own !== false, fitout, flicker: !fitout && !!level.flicker && level.own !== false, stockout, count: clampN(level.count, 1, 40, 1),
      activity: stockout ? { stockout: true } : null, trouble: false };
  }
  if (level.kind === 'stock') {   // w7: the chain's pooled stock (months of sales on hand → 0–4 pallet stacks)
    const cover = Number.isFinite(Number(level.cover)) ? Math.max(0, Math.round(Number(level.cover) * 100) / 100) : null;
    const n = cover == null ? 0 : Math.max(0, Math.min(4, Math.round(cover * 1.5)));
    return { kind: 'stock', n, of: 4, cover, short: cover != null && cover < 0.6, activity: cover != null && cover < 0.6 ? { stockout: true } : null, trouble: false };
  }
  if (level.kind === 'mgr') return { kind: 'mgr', n: 0, of: 0, links: clampN(level.links, 1, 12, 6), activity: null, trouble: false };   // w7: a regional manager (6 branches)
  if (level.kind === 'build') {   // w8 (projects.js cityModels): a project (permit / stages 1–4, floors, stalled, crane, presold), a rental block, a fenced plot
    const plot = !!level.plot, rental = !plot && !!level.rental;
    const permit = !plot && !rental && !!level.permit;
    const n = plot ? 0 : rental ? 4 : permit ? 0 : clampN(level.n, 1, 4, 1);
    const pct = rental ? 1 : plot || permit ? 0 : frac(level.pct);
    const stalled = !plot && !rental && !!level.stalled;
    return { kind: 'build', n, of: 4, pct, floors: plot ? 0 : clampN(level.floors, 0, 60, Math.round(pct * 20)), stalled, crane: !plot && !rental && !permit && !stalled && level.crane !== false,
      permit, presold: plot || rental ? 0 : frac(level.presold), rental, plot, activity: null, trouble: false };
  }
  if (level.kind === 'energy') {   // w9 (energy.js cityModels): a project (permit 0 / build 1–3), a plant (4), a grid slot, a plot, the hydrogen pilot (5 = failed)
    const tech = Object.prototype.hasOwnProperty.call(ENERGY_TECH_HE, level.tech) ? level.tech : 'solar';
    const slot = tech === 'slot' || !!level.slot, plot = !slot && (tech === 'site' || !!level.fence);
    const n = slot || plot ? 0 : clampN(level.n, 0, 5, 0);
    const op = n === 4; const down = op && !!level.down;
    const out = op ? Math.max(0, Math.min(1.5, Math.round((Number.isFinite(Number(level.output)) ? Number(level.output) : 1) * 100) / 100)) : 0;
    const stalled = !op && !slot && !plot && n < 4 && !!level.stalled;
    return { kind: 'energy', n, of: 4, tech, pct: op ? 1 : slot || plot ? 0 : frac(level.pct), units: clampN(level.units, 1, 12, 3), unconnected: !op && !plot && (slot || !!level.unconnected),
      stalled, crane: !op && !slot && !plot && n >= 1 && n <= 3 && !stalled && level.crane !== false, output: down ? 0 : out, offtake: op ? (OFFTAKE_HE[level.offtake] ? level.offtake : 'merchant') : null,
      stake: Math.max(0.1, Math.min(1, Number.isFinite(Number(level.stake)) ? Math.round(Number(level.stake) * 100) / 100 : 1)), down, spike: op && !!level.spike, slot, plot, failed: tech === 'h2' && n === 5,
      activity: down ? { breakdown: true } : null, trouble: false };
  }
  if (level.kind === 'hold') {   // w10 (portfolio.js cityModels): a block per holding — its liquidity class, value, a margin call (daily), a frozen fund, a lock
    const cls = LIQ_CLASSES.includes(level.cls) ? level.cls : 'daily';
    const value = Number.isFinite(Number(level.value)) ? Math.max(0, Math.round(Number(level.value))) : 0;
    const n = value <= 0 ? 0 : Math.max(1, Math.min(6, Math.round(Math.log10(Math.max(1, value / 1e6)) * 2.2) + 1));   // 1–6 floors: ₪1M → 1 … ₪100M+ → 6
    return { kind: 'hold', n, of: 6, cls, value, call: cls === 'daily' && !!level.call, frozen: cls === 'monthly' && !!level.frozen, lockUntil: cls === 'locked' && Number.isFinite(Number(level.lockUntil)) ? int(level.lockUntil) : null,
      activity: null, trouble: false };   // a margin call is named in the level text (never "העסק בבעיה")
  }
  if (level.kind === 'club') {   // w13 (league.js cityModels): the stadium — seats, the expansion's stage, fill, tier, rank, floodlights, training ground, academy
    const stage = clampN(level.stage, 0, 2, 0);
    return { kind: 'club', n: stage, of: 2, seats: Math.max(0, int(level.seats, 20000)), stage, expanded: clampN(level.expanded, 0, 2, 0), fill: frac(level.fill), div: clampN(level.div, 0, 2, 1),
      rank: clampN(level.rank, 1, 8, 4), floodlights: level.floodlights !== false, training: !!level.training, academy: !!level.academy, activity: null, trouble: false };
  }
  if (level.kind === 'sponsor') return { kind: 'sponsor', n: level.expired ? 0 : 1, of: 1, expired: !!level.expired, activity: null, trouble: false };
  if (level.kind === 'sub') {   // w11 (multinational.js cityModels): a subsidiary — its country, kind, who runs it, the shown trust, audited, a disrupted supplier, dual source, hedged
    const t = level.trust == null || !Number.isFinite(Number(level.trust)) ? null : frac(level.trust);
    return { kind: 'sub', n: level.self ? 3 : level.managed ? (t != null && t >= 0.6 ? 2 : 1) : 0, of: 3, country: cid(level.country) || 'eu', sup: cid(level.sup ?? level.supplier), kind2: SUB_KIND_HE[level.kind2] ? level.kind2 : 'factory',
      self: !!level.self, managed: !level.self && !!level.managed, trust: level.self ? null : t, audited: !!level.audited, disrupted: !!level.disrupted, dual: !!level.dual, hedged: !!level.hedged, activity: null, trouble: !!level.disrupted };
  }
  if (level.kind === 'app') {   // w15 (platform.js cityModels): the app — users, runway (99 = cash flow ≥ 0), past the network threshold, the regime, sold, your stake
    const rw = Number.isFinite(Number(level.runway)) ? Math.max(0, Math.round(Number(level.runway) * 10) / 10) : 0;
    return { kind: 'app', n: level.sold ? 0 : rw >= 99 ? 3 : rw >= 12 ? 2 : rw >= 6 ? 1 : 0, of: 3, users: Math.max(0, int(level.users)), runway: rw, profitable: rw >= 99, net: !!level.net, regime: REGIME_HE[level.regime] ? level.regime : 'growth',
      sold: !!level.sold, stake: frac(level.stake), activity: null, trouble: !level.sold && rw < 6 };
  }   // w13: a billboard; an ended contract goes dark
  if (level.kind === 'div') {   // w12 (holding.js cityModels): a division — its kind (home world), guaranteed (cable to HQ) or ring-fenced (fence), health, a deficit, HQ support, hit by the storm
    const h = Math.max(0, Math.min(100, int(level.health, 70))); const struct = level.struct === 'r' ? 'r' : 'g';
    return { kind: 'div', n: h >= 80 ? 3 : h >= 60 ? 2 : h >= 30 ? 1 : 0, of: 3, kind2: divk(level.kind2), home: String(level.home || ''), struct, cable: struct === 'g', fence: struct === 'r', health: h,
      distress: !!level.distress, support: level.support !== false, stormHit: !!level.stormHit, activity: null, trouble: !!level.distress };
  }
  if (level.kind === 'bank') {   // w14 (credit.js cityModels): the bank — the capital ratio, the depositors' confidence, the queue at the door, the book by segment
    const cap = Math.max(0, Math.min(1, r4(level.cap ?? level.capRatio))); const conf = clampN(level.conf, 0, 100, 70); const queue = clampN(level.queue, 0, 12, 0);
    const segs = SEG_IDS.map((k) => { const x = (Array.isArray(level.segs) ? level.segs : Array.isArray(level.segments) ? level.segments : []).find((y) => y && y.seg === k) || {}; return { seg: k, book: Math.max(0, int(x.book)) }; });
    const tot = segs.reduce((a, x) => a + x.book, 0);
    return { kind: 'bank', n: cap >= 0.12 ? 3 : cap >= 0.1 ? 2 : cap >= 0.08 ? 1 : 0, of: 3, cap, conf, queue, segs: segs.map((x) => ({ seg: x.seg, book: x.book, share: tot ? Math.round((x.book / tot) * 100) / 100 : 0 })), run: conf < 30, activity: null, trouble: conf < 30 || cap < 0.08 };
  }
  if (level.kind === 'lab') {   // w17 (trials.js cityModels): the lab — 8 flask slots {state, stage, fill, cracked, licensed}, the plant
    const fl = (Array.isArray(level.flasks) ? level.flasks : []).slice(0, 8).map((f) => (f && typeof f === 'object' ? { state: FLASK_HE[f.state] ? f.state : 'dec', stage: clampN(f.stage, 0, 4, 0), fill: frac(f.fill), cracked: !!f.cracked || f.state === 'dead', lic: !!f.lic } : null));
    while (fl.length < 8) fl.push(null);
    const own = fl.filter(Boolean); const drugs = own.filter((f) => f.state === 'drug').length;
    return { kind: 'lab', n: Math.min(3, drugs), of: 3, flasks: fl, drugs, trials: own.filter((f) => f.state === 'run' || f.state === 'dec').length, cracked: own.filter((f) => f.cracked).length, plant: !!level.plant, activity: null, trouble: false };
  }
  if (level.kind === 'ins') {   // w18 (insure.js cityModels): the insurer — 5 lines {share of premium, price vs the market, closing}, solvency, XoL layers, the quota share, a cat bond, the storm season
    const raw = Array.isArray(level.lines) ? level.lines : []; const lines = LINE_IDS.map((k) => { const x = raw.find((y) => y && y.line === k) || {}; return { line: k, prem: Math.max(0, int(x.prem)), rel: Math.round((Number(x.rel) || 0) * 100) / 100, stop: !!x.stop }; });
    const tot = lines.reduce((a, x) => a + x.prem, 0); const sv = Math.max(0, Math.round((Number(level.solvency) || 0) * 1000) / 1000);
    return { kind: 'ins', n: sv >= 1.5 ? 3 : sv >= 1.2 ? 2 : sv >= 1 ? 1 : 0, of: 3, solvency: sv, lines: lines.map((x) => ({ ...x, share: tot ? Math.round((x.prem / tot) * 100) / 100 : 0 })), xol: clampN(level.xol, 0, 3, 0), qs: !!level.qs, bond: !!level.bond,
      season: !!(level.season ?? level.stormSeason), cats: clampN(level.cats, 0, 99, 0), activity: null, trouble: sv < 1 };
  }
  if (level.kind === 'listco') {   // w19 (bell.js cityModels): your company — listed or private, its price vs the peers, six months of EBITDA, the two divisions, an activist
    const c = (Array.isArray(level.candle) ? level.candle : []).slice(-6).map((x) => Math.max(0, Number(x) || 0)); const top = Math.max(1e-9, ...c);
    const dv = ['plant', 'chain'].map((k) => { const x = (Array.isArray(level.divs) ? level.divs : Array.isArray(level.divisions) ? level.divisions : []).find((y) => y && y.div === k); return x ? { div: k, ebitda: Math.max(0, int(x.ebitda)), growing: clampN(x.growing, 0, 9, 0) } : null; });
    const price = Math.max(0, Math.round((Number(level.price) || 0) * 1000) / 1000), peer = Math.max(0, Math.round((Number(level.peer) || 0) * 1000) / 1000);
    return { kind: 'listco', n: !level.listed ? 0 : price >= peer * 1.02 ? 3 : price >= peer * 0.9 ? 2 : 1, of: 3, listed: !!level.listed, price, peer, candle: c.map((x) => Math.round((x / top) * 100) / 100), divs: dv, activist: !!level.activist, activity: null, trouble: !!level.activist };
  }
  if (level.kind === 'fund') {   // w20 (funds.js cityModels): the fund — money managed vs its peak, redemptions waiting, the gate, 12 positions (long / short), the index product
    const aum = Math.max(0, int(level.aum)); const peak = Math.max(aum, int(level.peak)); const pending = Math.max(0, int(level.pending));
    const book = (Array.isArray(level.book) ? level.book : []).slice(0, 12).map((b) => ({ co: String((b && b.co) || ''), w: Math.max(-0.3, Math.min(0.3, Math.round((Number(b && b.w) || 0) * 1000) / 1000)) }));
    const dd = peak ? Math.round((aum / peak) * 100) / 100 : 1;
    return { kind: 'fund', n: level.gate ? 0 : dd >= 0.98 ? 3 : dd >= 0.9 ? 2 : 1, of: 3, aum, peak, dd, pending, gate: !!level.gate, book, longs: book.filter((b) => b.w > 0).length, shorts: book.filter((b) => b.w < 0).length, idx: !!(level.idx ?? level.idxProduct), activity: null, trouble: !!level.gate };
  }
  if (level.kind === 'farm') {   // w16 (harvest.js cityModels): the farm — up to 6 fields {crop, phase, hedged share, irrigated}, the silo (t), the supply regime
    const fields = (Array.isArray(level.fields) ? level.fields : []).slice(0, 6).map((f) => (f && typeof f === 'object' ? { crop: cropk(f.crop), ph: PHASE_HE[f.ph] ? f.ph : 'idle', hedged: frac(f.hedged), irr: !!f.irr } : null));
    while (fields.length < 6) fields.push(null);
    const own = fields.filter(Boolean); const grow = own.filter((f) => f.ph === 'grow').length;
    return { kind: 'farm', n: grow, of: own.length, fields, silo: Math.max(0, int(level.silo)), regime: FIELD_REGIME_HE[level.regime] ? level.regime : 'normal', hedged: own.filter((f) => f.hedged > 0).length, activity: null, trouble: false };
  }
  return null;
}
/** T5-L0/L1/L2 */
export function levelText(level) {
  const L = normLevel(level); if (!L) return '';
  if (K2125.has(L.kind)) return text2125(L);   // w21 / w22 / w23 / w25
  if (L.kind === 'upgrade') return `שדרוגים: ${L.n} מתוך ${L.of}`;
  if (L.kind === 'occ') return L.closed ? 'סגור עכשיו' : `תפוסה ${L.pct}%${L.wing ? ' · אגף סגור' : ''}`;
  if (L.kind === 'plant') {
    if (L.pending) return 'בדרך: הקו עוד לא הגיע';
    const st = `מצב ${L.cond != null ? L.cond + ' · ' : ''}${PLANT_LIGHT_HE[L.light]}`;
    if (L.mothball) return `${st} · מושבת זמנית`;
    if (L.down) return `${st} · בתקלה, לא מייצר`;
    return `${st} · ${L.running ? `ניצולת ${Math.round(L.util * 100)}%` : 'עומד בלי הזמנות'}${L.shift > 1 ? ` · ${L.shift} משמרות` : ''}`;
  }
  if (L.kind === 'branch') {
    if (L.fitout) return 'בשיפוץ: עוד לא נפתח';
    return `שלב ${L.n} מתוך 4 · ${BRANCH_STAGE_HE[L.n]}${L.own ? '' : ' · זכיינות'}${L.count > 1 ? ` · ${L.count} סניפים` : ''}${L.flicker ? ' · מעבר ליכולת הניהול' : ''}`;
  }
  if (L.kind === 'stock') return L.cover == null ? 'מלאי: אין סניפים פתוחים' : `מלאי ל־${Math.round(L.cover * 10) / 10} חודשי מכירות${L.short ? ' · כמעט נגמר' : ''}`;
  if (L.kind === 'mgr') return `מנהל אזור · מחזיק ${L.links} סניפים`;
  if (L.kind === 'build') {
    if (L.plot) return 'מגרש: עוד אין פרויקט';
    if (L.rental) return 'בניין גמור · מושכר';
    if (L.permit) return 'ממתין להיתר בנייה';
    return `בבנייה: ${Math.round(L.pct * 100)}% · שלב ${L.n} מתוך 4${L.stalled ? ' · העבודה עומדת' : ''}${L.presold ? ` · ${Math.round(L.presold * 100)}% נמכרו על הנייר` : ''}`;
  }
  if (L.kind === 'energy') {
    if (L.slot) return 'חיבור פנוי לרשת · מחכה לפרויקט';
    if (L.plot) return 'קרקע לפרויקט · עוד לא התחילו';
    if (L.tech === 'h2') return L.failed ? 'הפיילוט נסגר' : L.n === 4 ? 'הפיילוט הצליח' : 'פיילוט בניסוי';
    if (L.n === 4) return `מחוברת ומייצרת${L.down ? ' · מושבתת החודש' : ` · תפוקה ${Math.round(L.output * 100)}% מהרגיל`}${L.offtake ? ` · ${OFFTAKE_HE[L.offtake]}` : ''}${L.stake < 1 ? ` · ${Math.round(L.stake * 100)}% שלך` : ''}${L.spike ? ' · קפיצת מחיר' : ''}`;
    if (L.n === 0) return `בהיתרים${L.unconnected ? ' · בלי חיבור לרשת' : ''}`;
    return `בבנייה: ${Math.round(L.pct * 100)}% · שלב ${L.n} מתוך 3${L.stalled ? ' · העבודה עומדת' : ''}${L.unconnected ? ' · בלי חיבור לרשת' : ''}`;
  }
  if (L.kind === 'club') return `${DIV_HE[L.div]} · מקום ${L.rank} · ${L.seats.toLocaleString('en-US')} מקומות · תפוסה ${Math.round(L.fill * 100)}%${L.stage ? ` · מרחיבים את היציע: שלב ${L.stage} מתוך 2` : ''}${L.training ? ' · מתחם אימונים' : ''}${L.academy ? ' · אקדמיה' : ''}`;   // w13
  if (L.kind === 'sponsor') return L.expired ? 'החוזה נגמר · השלט כבוי' : 'חוזה חסות פעיל';
  if (L.kind === 'sub') return `${SUB_KIND_HE[L.kind2]} ב${COUNTRY_HE[L.country]} · ${L.self ? 'בניהול שלך' : L.managed ? `מנהל מקומי · אמון ${Math.round(L.trust * 100)}%${L.audited ? ' (נבדק)' : ' (לא נבדק)'}` : 'בלי מנהל'}${L.sup ? ` · ספק מ${COUNTRY_HE[L.sup]}` : ''}${L.disrupted ? ' · ⚠️ שיבוש אצל הספק' : ''}${L.dual ? ' · ספק שני' : ''}${L.hedged ? ' · מטבע מגודר' : ''}`;   // w11
  if (L.kind === 'app') return L.sold ? 'החברה נמכרה' : `${L.users.toLocaleString('en-US')} משתמשים · ${L.profitable ? 'רווחית — המזומן לא נגמר' : `מזומן ל־${L.runway} חודשים`} · החלק שלך ${Math.round(L.stake * 100)}%${L.net ? ' · אפקט רשת' : ''} · שוק: ${REGIME_HE[L.regime]}`;   // w15
  if (L.kind === 'div') return `${DIV_KIND_HE[L.kind2]} · ${L.fence ? 'מגודרת (גדר)' : 'בערבות המטה (כבל)'} · בריאות ${L.health}${L.distress ? ' · ⚠️ בגירעון' : ''}${L.support ? '' : ' · בלי תמיכת המטה'}${L.stormHit ? ' · 🌩️ בסערה' : ''}`;   // w12
  if (L.kind === 'bank') return `יחס הון ${Math.round(L.cap * 1000) / 10}% · אמון המפקידים ${L.conf} מתוך 100${L.queue ? ' · תור בסניפים' : ''}${L.cap < 0.08 ? ' · ⚠️ מתחת למינימום' : ''}`;   // w14
  if (L.kind === 'lab') return `${L.trials} מולקולות בצינור · ${L.drugs === 1 ? 'תרופה אחת בשוק' : `${L.drugs} תרופות בשוק`}${L.cracked ? ` · ${L.cracked} ניסויים נכשלו` : ''}${L.plant ? ' · מפעל ייצור' : ''}`;   // w17
  if (L.kind === 'ins') return `כושר פירעון ${Math.round(L.solvency * 100)}% · ${L.xol ? `${L.xol} שכבות ביטוח משנה לסערות` : 'בלי ביטוח משנה לסערות'}${L.qs ? ' · ביטוח משנה יחסי' : ''}${L.bond ? ' · אג"ח קטסטרופה' : ''}${L.season ? ' · 🌀 עונת הסערות' : ''}`;   // w18
  if (L.kind === 'listco') return L.listed ? `רשומה בבורסה · מניה ₪${L.price.toFixed(2)} מול ₪${L.peer.toFixed(2)} אצל המתחרים${L.activist ? ' · ⚠️ אקטיביסט' : ''}` : 'עוד לא רשומה בבורסה · אין מחיר שוק';   // w19
  if (L.kind === 'fund') return `${mm(L.aum)} בניהול · ${L.longs} לונג, ${L.shorts} שורט${L.pending ? ` · ${mm(L.pending)} בבקשות פדיון` : ''}${L.gate ? ' · 🚧 פדיונות נעולים' : ''}${L.idx ? ' · קרן מדד' : ''}`;   // w20
  if (L.kind === 'farm') return `${L.of} שדות · ${L.n} בגידול${L.hedged ? ` · ${L.hedged} מגודרים` : ''} · ${FIELD_REGIME_HE[L.regime]}${L.silo ? ` · ${L.silo.toLocaleString('en-US')} טון בממגורה` : ''}`;   // w16
  if (L.kind === 'hold') return `${LIQ_HE[L.cls]}${L.call ? ' · קריאת מרווח' : ''}${L.frozen ? ' · קפוא החודש' : ''}${L.lockUntil != null ? ` · נעול עד חודש ${L.lockUntil}` : ''}`;
  return L.n === 0 ? 'בהתחלה · עוד לא יציב' : `שלב ${L.n} מתוך 3 · ${L.label}`;
}
/** T5-H0…H3 / T5-HU */
export function levelHint(level) {
  const L = normLevel(level); if (!L) return '';
  if (K2125.has(L.kind)) return hint2125(L);   // w21 / w22 / w23 / w25
  if (L.kind === 'upgrade') return L.n < L.of ? HINT_UP : '';
  if (L.kind === 'occ') return L.closed ? 'סגור החודש: אין הכנסה, אבל חלק מהעלויות הקבועות ממשיכות.' : 'החלונות הדלוקים = התפוסה. בעונה המלון מתמלא; בשפל מחיר נמוך ממלא חדרים.';
  if (L.kind === 'plant') return L.pending ? 'שילמת מקדמה. הקו מגיע אחרי חצי שנה, ורק אז מתחיל לייצר.' : L.mothball ? 'מושבת: משלם רק חלק מהעלויות הקבועות, המצב קפוא. אפשר להפעיל מחדש בלוח קווי הייצור.'
    : L.down ? 'הקו בתקלה: אין ייצור עד שהתיקון נגמר, והעלויות הקבועות ממשיכות.' : 'הנורה והנקודות = מצב הקו. מצב נמוך = יותר תקלות ושווי נמוך יותר. תחזוקה בלוח קווי הייצור.';
  if (L.kind === 'branch') return L.fitout ? 'חודשיים של שיפוץ: שכירות ושכר בלי מכירות. אחר כך חצי שנה של הרצה.' : L.flicker ? 'השלט מהבהב: יש יותר סניפים ממה שהמנהלים מחזיקים, וכל הסניפים מוכרים פחות. מנהל אזור — בלוח הרשת.'
    : L.own ? 'האורות בחזית = שלב ההרצה. סניף בשל (4 מתוך 4) מוכר במלואו.' : 'זכיין: פתח בכסף שלו ומשלם לך חלק מהמכירות. האיכות שלו — והמותג של כולם.';
  if (L.kind === 'stock') return 'משטחי המלאי = כמה חודשי מכירות יש במחסן. סחורה מגיעה אחרי חודשיים; יותר מדי מלאי נמכר בהנחה.';
  if (L.kind === 'mgr') return 'כל מנהל אזור מחזיק 6 סניפים. הקווים המאירים מחברים אותו לסניפים שלו.';
  if (L.kind === 'build') return L.plot ? 'מגרש בלי פרויקט: אפשר להתחיל פרויקט או למכור, בלוח הפרויקטים.' : L.rental ? 'הדירות שלא נמכרו נשארו אצלך להשכרה.'
    : L.permit ? 'עד ההיתר אין בנייה, והקרקע עולה מס ואגרות כל חודש.' : L.stalled ? 'הברזנט = העבודה עומדת (אין הון עצמי, אין מספיק מכירות, או עיכוב). הריבית ממשיכה לרוץ.'
    : 'הקומות והעגורן = ההתקדמות. השווי של בניין שלא נגמר = מה ששולם עליו.';
  if (L.kind === 'energy') return L.slot ? 'חיבור לרשת: בלעדיו הבנק לא מממן את הבנייה. פרויקט שמחכה לוקח אותו כשמתחילים לבנות.' : L.plot ? 'אפשר להתחיל פרויקט על הקרקע הזו בלוח התחנות.'
    : L.n === 4 ? 'הזרם בקווים = התפוקה. תחנה שעובדת אפשר לממן מחדש בלוח התחנות — כסף עכשיו, החזר גבוה יותר כל חודש.'
    : L.unconnected ? 'הכבל המנותק = אין חיבור לרשת. בלי חיבור הבנק לא מממן את הבנייה, והפרויקט נעצר.' : L.stalled ? 'העבודה עומדת: אין הון עצמי, אין חיבור או שהבנייה הושהתה. הריבית ממשיכה לרוץ.'
    : 'הפאנלים מצטרפים שורה אחרי שורה. עד החיבור לרשת אין הכנסה.';
  if (L.kind === 'club') return L.stage ? 'העגורן = מרחיבים את היציע: 15% פחות מקומות בזמן הבנייה, ו־40% יותר בסוף.' : 'הקהל ביציע = התפוסה. מקום גבוה בטבלה ממלא את היציע — ומעלה את ההכנסה.';   // w13
  if (L.kind === 'sponsor') return L.expired ? 'שלט כבוי = החוזה נגמר (או בוטל בשערורייה). אין עוד כסף ממנו.' : 'שלט דולק = החסות משלמת כל חודש עד סוף החוזה.';
  if (L.kind === 'sub') return L.self ? 'הבניין מואר = בניהול שלך: הכי יעיל, ועולה קשב.' : L.managed ? 'הטבעת סביב המנהל = האמון בו, רק לפי מה שנבדק. ביקורת מצמצמת את הטווח.' : 'בלי מנהל: החברה עובדת חלש עד מינוי מנהל או ניהול עצמי.';   // w11
  if (L.kind === 'app') return L.sold ? 'החברה נמכרה: המחיר קבוע — בלי סיכון, ובלי עלייה.' : 'הפתיל = חודשי המזומן. ענן המשתמשים מעל המגדל גדל עם המשתמשים. פחות מ־6 חודשים — הפתיל אדום.';   // w15
  if (L.kind === 'div') return L.fence ? 'הגדר = חטיבה מגודרת: ריבית גבוהה יותר, ואם היא קורסת — הבנקים לוקחים רק אותה.' : 'הכבל למגדל המטה = ערבות: ריבית זולה, אבל אם החטיבה נופלת — החוב שלה עובר למטה.';   // w12
  if (L.kind === 'bank') return 'העמוד הימני = יחס ההון (קו אדום ב־8%, זהב ב־10%). חמש הערימות = ספר ההלוואות לפי סוג לווה. אנשים בתור בכניסה = מפקידים שמתחילים למשוך.';   // w14
  if (L.kind === 'lab') return 'כל מבחנה = מולקולה: הנוזל עולה עם השלבים, זהב = תרופה בשוק, מבחנה סדוקה = ניסוי שנכשל, פקק כחול = הועברה לשותף.';   // w17
  if (L.kind === 'ins') return 'חמש המטריות = הענפים לפי גודל הפרמיה: אדומה = מתחת למחיר השוק, אפורה = תיק בסגירה. הטבעות על הגג = שכבות ביטוח משנה. ענן = עונת הסערות.';   // w18
  if (L.kind === 'listco') return L.listed ? 'הפעמון על הגג = חברה רשומה. שש העמודות = הרווח התפעולי בחצי השנה האחרונה; החץ = המחיר מול המתחרים; דגל אדום = אקטיביסט.' : 'בלי פעמון = עוד לא הנפקת. בלי הנפקה אין מחיר שוק — והיעד נמדד בבורסה.';   // w19
  if (L.kind === 'fund') return 'שתים־עשרה העמודות = התיק: ירוק למעלה = לונג, אדום למטה = שורט. הטבעת = הכסף בניהול מול השיא. מחסום בדלת = פדיונות נעולים.';   // w20
  if (L.kind === 'farm') return 'כל רצועה = שדה. הצבע = הגידול, הסימון הכחול = כמה ממנו נעול בחוזה, הצינור = השקיה. הממגורה מתמלאת בקציר.';   // w16
  if (L.kind === 'hold') return L.cls === 'daily' ? 'זכוכית = נזיל: מניות וקרן מדד שאפשר למכור תוך יומיים. רצועת המניות מהבהבת באדום בקריאת מרווח.'
    : L.cls === 'monthly' ? 'אבן = נזילות חודשית: קרן שאפשר לפדות רק ביום המשכורת הבא (או מיד, בהנחה).' : 'כספת = נעול: השקעה פרטית שאי אפשר למכור מהר, ואי אפשר ללוות כנגדה.';
  return HINTS[L.n];
}
/** '●●○' — 2D pips (visual only, aria-hidden). */
export function pipsText(level) {
  const L = normLevel(level); if (!L) return '';
  if (K2125.has(L.kind)) return pips2125(L);   // w21 / w22 / w23 / w25
  if (L.kind === 'occ') { if (L.closed) return '🔒'; const k = Math.round(L.n / 2); return '▮'.repeat(k) + '▯'.repeat(5 - k); }   // 5 windows, each 2 deciles
  if (L.kind === 'plant' && L.pending) return '⏳';   // w6: an ordered line has no condition to show yet
  if (L.kind === 'branch' && L.fitout) return '🚧';   // w7: a branch in its fit-out
  if (L.kind === 'stock') return '▮'.repeat(L.n) + '▯'.repeat(4 - L.n);
  if (L.kind === 'mgr') return '';
  if (L.kind === 'build') { if (L.plot) return '🚧'; if (L.rental) return '🔑'; if (L.permit) return '📋'; }   // w8
  if (L.kind === 'energy') { if (L.slot) return '🔌'; if (L.plot) return '🏜️'; if (L.tech === 'h2') return L.failed ? '✖' : L.n === 4 ? '✔' : '🧪'; if (L.n === 0) return '📋'; if (L.n === 4) return L.down ? '⛔' : '▮'.repeat(Math.max(1, Math.min(3, Math.round(L.output * 3)))) + '▯'.repeat(3 - Math.max(1, Math.min(3, Math.round(L.output * 3)))); return '●'.repeat(L.n) + '○'.repeat(3 - L.n); }   // w9
  if (L.kind === 'hold') return L.cls === 'daily' ? '▮'.repeat(L.n) : L.cls === 'monthly' ? '▭'.repeat(L.n) : '🔒';   // w10
  if (L.kind === 'club') return L.stage ? '🏗️' : '▮'.repeat(Math.max(1, Math.round(L.fill * 5))) + '▯'.repeat(5 - Math.max(1, Math.round(L.fill * 5)));   // w13: the stands' fill in fifths
  if (L.kind === 'sponsor') return L.expired ? '○' : '●';
  if (L.kind === 'sub') return L.self ? '★' : L.managed ? '●'.repeat(Math.max(1, Math.round((L.trust || 0) * 3))) + '○'.repeat(3 - Math.max(1, Math.round((L.trust || 0) * 3))) : '○○○';   // w11: trust in thirds
  if (L.kind === 'div') return '●'.repeat(L.n) + '○'.repeat(3 - L.n);   // w12: health in thirds (30 / 60 / 80)
  if (L.kind === 'lab') return L.flasks.map((f) => (!f ? '' : f.cracked ? '✖' : f.state === 'drug' ? '◆' : f.state === 'lab' ? '◦' : f.fill >= 0.5 ? '▮' : '▯')).join('');   // w17: one mark per flask
  if (L.kind === 'listco') return L.listed ? '🔔' + '●'.repeat(L.n) + '○'.repeat(3 - L.n) : '○○○';   // w19
  if (L.kind === 'fund') return L.gate ? '🚧' : '●'.repeat(L.n) + '○'.repeat(3 - L.n);   // w20
  if (L.kind === 'farm') return L.fields.map((f) => (!f ? '' : f.ph === 'grow' ? '▮' : f.ph === 'young' ? '▴' : '▯')).join('');   // w16: one mark per field
  if (L.kind === 'app') return L.sold ? '✔' : L.profitable ? '▮▮▮' : '▮'.repeat(L.n) + '▯'.repeat(3 - L.n);   // w15: the runway (6 / 12 / profitable)
  return '●'.repeat(L.n) + '○'.repeat(L.of - L.n);
}
/** The one activity key to show for a level (trouble beats activity), or null. */
export function activityOf(level) {
  const L = normLevel(level); if (!L) return null;
  if (L.trouble) return 'trouble';
  const a = L.activity; if (!a || typeof a !== 'object') return null;
  for (const k of ACTIVITY_ORDER) if (a[k]) return ACTIVITY_ICON[k] ? k : null;
  return null;
}
/** T5-C2 accessible name of a city card: `{label} · {kindLabel}` (+ `, ` level text) (+ `, ` activity text). */
export function cardName(label, kindLabel, level) {
  let s = [label, kindLabel].filter(Boolean).join(' · ');
  const lt = levelText(level); if (lt) s += ', ' + lt;
  const a = activityOf(level); if (a) s += ', ' + ACTIVITY_TEXT[a];
  return s;
}
/** Which procedural stage-kit parts a level shows (T5 §5.2 table) — the 3D renderer and the tests read the same table. */
export function kitParts(level) {
  const L = normLevel(level); const p = { scaffold: false, cone: false, sign: false, annex: false, flag: false, glow: false, band: false, dome: false, people: 0, scale: 1, signBig: false };
  if (!L) return p;
  if (K2125.has(L.kind)) return parts2125(L, p);   // w21 / w22 / w23 / w25 (standins2125.js paint*)
  if (L.kind === 'upgrade') { p.band = L.n >= 1; p.dome = L.n >= 2; return p; }
  if (L.kind === 'occ') { p.windows = L.n; p.closed = L.closed; p.wing = L.wing; return p; }   // drawn on the model itself (standins3d.js)
  if (L.kind === 'plant') { p.light = L.light; p.pips = L.n; p.conveyor = L.running; p.down = L.down; p.pending = L.pending; p.mothball = L.mothball; return p; }   // w6: on the model (standins3d.js paintPlant)
  if (L.kind === 'branch') { p.lights = L.n; p.fitout = L.fitout; p.flicker = L.flicker; p.franchise = !L.own; p.stockout = L.stockout; return p; }   // w7: on the model (paintBranch)
  if (L.kind === 'stock') { p.pallets = L.n; return p; }
  if (L.kind === 'mgr') { p.links = L.links; return p; }
  if (L.kind === 'energy') { p.units = L.units; p.pct = L.pct; p.stage = L.n; p.crane = L.crane; p.stalled = L.stalled; p.cable = L.unconnected; p.output = L.output; p.down = L.down; p.offtake = L.offtake; p.stake = L.stake; p.slot = L.slot; p.fence = L.plot; p.failed = L.failed; return p; }   // w9 (standins910.js paintEnergy)
  if (L.kind === 'hold') { p.cls = L.cls; p.floors = L.n; p.call = L.call; p.frozen = L.frozen; p.lock = L.lockUntil != null; return p; }   // w10 (paintHold)
  if (L.kind === 'club') { p.stage = L.stage; p.expanded = L.expanded; p.fill = L.fill; p.div = L.div; p.rank = L.rank; p.floodlights = L.floodlights; p.training = L.training; p.academy = L.academy; p.crane = L.stage > 0; return p; }   // w13 (standins13.js paintClub)
  if (L.kind === 'sponsor') { p.lit = !L.expired; return p; }   // w13 (paintBillboard)
  if (L.kind === 'sub') { p.country = L.country; p.self = L.self; p.managed = L.managed; p.trust = L.trust; p.audited = L.audited; p.disrupted = L.disrupted; p.dual = L.dual; p.hedged = L.hedged; return p; }   // w11 (standins1115.js paintSub)
  if (L.kind === 'div') { p.kind2 = L.kind2; p.struct = L.struct; p.cable = L.cable; p.fenced = L.fence; p.health = L.health; p.distress = L.distress; p.support = L.support; p.stormHit = L.stormHit; return p; }   // w12 (standins1216.js paintDiv)
  if (L.kind === 'bank') { p.cap = L.cap; p.conf = L.conf; p.queue = L.queue; p.segs = L.segs.map((x) => ({ seg: x.seg, share: x.share })); p.run = L.run; return p; }   // w14 (standins1420.js paintBank)
  if (L.kind === 'lab') { p.flasks = L.flasks.map((f) => (f ? { ...f } : null)); p.plant = L.plant; return p; }   // w17 (paintLab)
  if (L.kind === 'ins') { p.lines = L.lines.map((x) => ({ line: x.line, share: x.share, rel: x.rel, stop: x.stop })); p.solvency = L.solvency; p.xol = L.xol; p.qs = L.qs; p.bond = L.bond; p.season = L.season; return p; }   // w18 (paintIns)
  if (L.kind === 'listco') { p.listed = L.listed; p.candle = L.candle.slice(); p.up = L.price >= L.peer; p.divs = L.divs.map((d) => (d ? { ...d } : null)); p.activist = L.activist; return p; }   // w19 (paintList)
  if (L.kind === 'fund') { p.book = L.book.map((b) => b.w); p.dd = L.dd; p.pending = L.pending > 0; p.gate = L.gate; p.idx = L.idx; return p; }   // w20 (paintFund)
  if (L.kind === 'farm') { p.fields = L.fields.map((f) => (f ? { ...f } : null)); p.silo = L.silo; p.regime = L.regime; return p; }   // w16 (paintFarm)
  if (L.kind === 'app') { p.users = L.users; p.runway = L.runway; p.profitable = L.profitable; p.net = L.net; p.sold = L.sold; p.stake = L.stake; return p; }   // w15 (paintApp)
  if (L.kind === 'build') { p.floors = L.floors; p.pct = L.pct; p.crane = L.crane; p.tarp = L.stalled; p.permit = L.permit; p.presold = L.presold; p.rental = L.rental; p.fence = L.plot; return p; }   // w8 (paintBuild)
  const busy = !!(L.activity && L.activity.busy);
  if (L.n === 0) { p.scaffold = true; p.cone = true; p.scale = 0.8; }
  if (L.n >= 1) p.sign = true;
  if (L.n >= 2) { p.annex = true; p.people = busy ? 3 : 0; }
  if (L.n >= 3) { p.flag = true; p.glow = true; p.signBig = true; p.scale = 1.12; p.people = busy ? 5 : 0; }
  return p;
}

/** The `?fx=levels` dev fixture (T5 §13, §8.2 "mixed levels"): items 0–3 businesses at stages 0–3 (two busy), 4–5 upgrades 1/2 and 2/2, rest plain. */
export function fixtureLevels(count = 24) {
  const out = [];
  for (let i = 0; i < count; i++) {
    let level = null;
    if (i < 4) level = { kind: 'biz', n: i, of: 3, label: STAGE_LABELS[i], type: ['coffee', 'laundromat', 'pizza', 'app'][i], activity: i === 2 || i === 3 ? { busy: true } : (i === 1 ? { stockout: true } : null) };
    else if (i < 6) level = { kind: 'upgrade', n: i - 3, of: 2 };
    out.push(level);
  }
  return out;
}

/** kind label of a city entry: world.kinds[kind].label, else KIND_FALLBACK, else by the model name (life/… → חיים). */
export function kindLabelOf(w, kind, model) {
  const ks = (w && w.kinds) || {};
  if (kind && ks[kind]) return ks[kind].label;
  if (kind && KIND_FALLBACK[kind]) return KIND_FALLBACK[kind];
  const m = String(model || '');
  if (m.startsWith('life/')) return KIND_FALLBACK.life;
  const k = Object.entries((w && w.models) || {}).find(([, v]) => v === m.split('/').pop());
  if (k && ks[k[0]]) return ks[k[0]].label;
  if (Object.values((w && w.tickers) || {}).some((t) => t.model === m)) return KIND_FALLBACK.holding;
  return '';
}
/** `?fx=levels[:N]` fixture entries for a world: [{key:'fx<i>', model, label, kind, level}] (same in 3D and 2D). */
export function fixtureCity(w, count = 24) {
  const n = Math.max(1, Math.min(64, count | 0)); const lv = fixtureLevels(n); const M = (w && w.models) || {};
  const biz = M.biz || M.side || 'business';
  const ups = Object.keys((w && w.upgrade && w.upgrade.kinds) || {});
  const plain = [...new Set([...Object.values(M).filter(Boolean), ...Object.values((w && w.tickers) || {}).map((t) => t.model).filter(Boolean)])];
  return lv.map((level, i) => {
    const kind = i < 4 ? (M.biz ? 'biz' : 'side') : (i < 6 && ups[i - 4] ? ups[i - 4] : null);
    const model = kind ? (M[kind] || biz) : plain[i % Math.max(1, plain.length)] || 'business';
    return { key: 'fx' + i, model, label: i < 4 ? ['עגלת קפה', 'מכבסה', 'פיצרייה', 'אפליקציה'][i] : 'נכס ' + (i + 1), kind, level: i < 6 && (i < 4 || ups[i - 4]) ? level : null };
  });
}
/** parse `?fx=levels[:N]` → N or 0 */
export function fixtureCount(search) { const m = /[?&]fx=levels(?::(\d+))?/.exec(search || ''); return m ? Math.max(1, Math.min(64, +(m[1] || 24))) : 0; }
