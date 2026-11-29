// w21 בית ההשקעות הפרטי / w22 העיר החדשה / w23 בית המסחר העולמי / w25 מגדל העולם — the four new city-level kinds (w24 אוצר המדינה has no
// world asset: its numbers live on the HUD chip, the sheet box and the panel). PURE: no DOM, no three, no engine import. vocab.js delegates
// normLevel / levelText / levelHint / pipsText / kitParts for these kinds here; game.js reads levelFrom2125 (the cityModels entry → a level)
// and audit2125 (the engine's own fields, for cityAudit); board2d.js reads card2d2125 (the 2D card's corner, light, run and bar).
//
//   'pe'    (adapters/lbo.js cityModels: dpi, end, month, companies [{id, kind, fixed, lev, breach}]) — the fund's boardroom table
//   'city'  (adapters/capture.js cityModels: residents, zones [{z, n, factor, amenities [{k, done}]}], plots [{i, z, own, res}]) — the master plan
//   'port'  (adapters/carry.js cityModels: ships [{id, c, n, left, offtake}], tanks, curves [{c, regime, spot, f3, f6, f12}]) — the tanker port
//   'apex'  (adapters/apex.js cityModels: floors 1–60, divisions [{i, k, home, gone, gtd}]) — the group's tower and its divisions

const int = (x, d = 0) => (Number.isFinite(Number(x)) ? Math.round(Number(x)) : d);
const clampN = (x, a, b, d) => Math.max(a, Math.min(b, int(x, d)));
const frac = (x) => (Number.isFinite(Number(x)) ? Math.max(0, Math.min(1, Math.round(Number(x) * 100) / 100)) : 0);
const r3 = (x) => (Number.isFinite(Number(x)) ? Math.round(Number(x) * 1000) / 1000 : 0);
const nfmt = (n) => Math.round(+n || 0).toLocaleString('en-US');
const x2 = (v) => (Math.round((+v || 0) * 100) / 100).toFixed(2);

/** w21 lbo.js SECT (the target's sector, by index) */
export const SECT_HE = Object.freeze(['מפעל', 'רשת חנויות', 'קבוצת מלונות', 'חברת תוכנה']);
export const SECT_EMOJI = Object.freeze(['🏭', '🏪', '🏨', '💻']);
/** w22 capture.js AM (the amenities) and ZONES */
export const AMEN_HE = Object.freeze({ rail: 'תחנת רכבת', school: 'בית ספר', park: 'פארק', hospital: 'בית חולים', mall: 'קניון' });
export const AMEN_EMOJI = Object.freeze({ rail: '🚆', school: '🏫', park: '🌳', hospital: '🏥', mall: '🛍️' });
export const AMEN_IDS = Object.freeze(['rail', 'school', 'park', 'hospital', 'mall']);
export const ZONE_HE = Object.freeze(['גבעת האורנים', 'עמק הנחל', 'מרכז העיר', 'רכס המזרח', 'שכונת הדרום']);
/** w23 carry.js COM / RG */
export const COM_HE = Object.freeze(['נפט גולמי', 'נחושת', 'חיטה', 'גז נוזלי']);
export const COM_EMOJI = Object.freeze(['🛢️', '🟫', '🌾', '🔥']);
export const COM_COLOR = Object.freeze(['#1f2937', '#b45309', '#ca8a04', '#0891b2']);
export const CURVE_HE = Object.freeze({ glut: 'עודף היצע', normal: 'שוק מאוזן', tight: 'מחסור' });
/** w25 apex.js DIVS (k → the home world's emoji and words) */
export const DIV25_HE = Object.freeze({ hotels: 'מלונות', plant: 'מפעלים', retail: 'קמעונאות', energy: 'אנרגיה', bank: 'בנק', insure: 'ביטוח', platform: 'אפליקציה' });
export const DIV25_EMOJI = Object.freeze({ hotels: '🏨', plant: '🏭', retail: '🛍️', energy: '🌬️', bank: '🏦', insure: '☂️', platform: '📱' });
export const DIV25_COLOR = Object.freeze({ hotels: '#ff7a59', plant: '#f97316', retail: '#e63946', energy: '#06b6d4', bank: '#475569', insure: '#4f46e5', platform: '#7c3aed' });
export const DIV25_IDS = Object.freeze(['hotels', 'plant', 'retail', 'energy', 'bank', 'insure', 'platform']);

export const K2125 = Object.freeze(new Set(['pe', 'city', 'port', 'apex']));

/** a level object of one of the four kinds → a safe, idempotent copy (null when it is not one of them) */
export function norm2125(level) {
  if (!level || typeof level !== 'object' || !K2125.has(level.kind)) return null;
  if (level.kind === 'pe') {
    const dpi = Math.max(0, r3(level.dpi)); const end = clampN(level.end, 0, 200, 72);
    const left = level.left != null ? clampN(level.left, 0, 200, 0) : Math.max(0, end - clampN(level.month, 0, 300, 0));
    const cos = (Array.isArray(level.cos) ? level.cos : Array.isArray(level.companies) ? level.companies : []).slice(0, 6).filter((c) => c && typeof c === 'object')
      .map((c) => ({ id: int(c.id), kind: clampN(c.kind, 0, 3, 0), fixed: frac(c.fixed), lev: Math.max(0, Math.min(99, Math.round((Number(c.lev) || 0) * 100) / 100)), breach: !!c.breach }));
    const breach = cos.filter((c) => c.breach).length;
    return { kind: 'pe', n: dpi >= 2 ? 3 : dpi >= 1 ? 2 : dpi > 0 ? 1 : 0, of: 3, dpi, end, left, cos, breach, activity: null, trouble: breach > 0 || (left <= 6 && cos.length > 0) };
  }
  if (level.kind === 'city') {
    const zs = Array.isArray(level.zones) ? level.zones : [];
    const zones = ZONE_HE.map((n, z) => { const x = zs.find((y) => y && int(y.z, -1) === z) || (zs[z] && zs[z].z == null ? zs[z] : {});
      const am = (Array.isArray(x.am) ? x.am : Array.isArray(x.amenities) ? x.amenities : []).filter((a) => a && AMEN_HE[a.k]).map((a) => ({ k: a.k, done: !!a.done }));
      return { z, factor: Math.max(0, r3(x.factor ?? 1)), am }; });
    const plots = (Array.isArray(level.plots) ? level.plots : []).slice(0, 20).map((p, i) => ({ z: clampN(p && p.z, 0, 4, Math.floor(i / 4)), own: !!(p && p.own), res: Math.max(0, int(p && p.res)) }));
    const residents = level.residents != null ? Math.max(0, int(level.residents)) : plots.reduce((s, p) => s + p.res, 0);
    const all = zones.flatMap((z) => z.am);
    return { kind: 'city', n: residents >= 60000 ? 3 : residents >= 30000 ? 2 : residents > 0 ? 1 : 0, of: 3, residents, zones, plots,
      held: plots.filter((p) => p.own).length, sold: plots.filter((p) => !p.own).length, built: all.filter((a) => a.done).length, building: all.filter((a) => !a.done).length, activity: null, trouble: false };
  }
  if (level.kind === 'port') {
    const ships = (Array.isArray(level.ships) ? level.ships : []).slice(0, 12).filter((s) => s && typeof s === 'object').map((s) => ({ c: clampN(s.c, 0, 3, 0), n: clampN(s.n, 1, 9, 1), left: clampN(s.left, 0, 99, 0), offtake: !!s.offtake }));
    const cs = Array.isArray(level.curves) ? level.curves : [];
    const curves = COM_HE.map((n, c) => { const x = cs.find((y) => y && int(y.c, -1) === c) || (cs[c] && cs[c].c == null ? cs[c] : {}); const regime = CURVE_HE[x.regime] ? x.regime : 'normal';
      const slope = x.slope != null ? r3(x.slope) : Number(x.spot) > 0 && Number(x.f6) > 0 ? r3(x.f6 / x.spot - 1) : 0; return { c, regime, slope }; });
    const tanks = Math.max(0, int(level.tanks)); const used = ships.reduce((s, x) => s + x.n, 0);
    const tightHeld = curves.filter((k) => k.regime === 'tight' && ships.some((s) => s.c === k.c && !s.offtake)).length;
    const fill = tanks ? Math.min(1, Math.round((used / tanks) * 100) / 100) : 0;
    return { kind: 'port', n: fill >= 0.75 ? 3 : fill >= 0.4 ? 2 : used > 0 ? 1 : 0, of: 3, ships, tanks, used, fill, curves, offtakes: ships.filter((s) => s.offtake).length, tightHeld, activity: null, trouble: tightHeld > 0 };
  }
  // 'apex'
  const floors = clampN(level.floors, 1, 60, 1);
  const ds = Array.isArray(level.divs) ? level.divs : Array.isArray(level.divisions) ? level.divisions : [];
  const divs = DIV25_IDS.map((k) => { const x = ds.find((y) => y && y.k === k); return x ? { k, home: String(x.home || ''), gone: !!x.gone, gtd: !!x.gtd } : null; });
  const own = divs.filter((d) => d && !d.gone);
  return { kind: 'apex', n: floors >= 55 ? 3 : floors >= 42 ? 2 : floors >= 25 ? 1 : 0, of: 3, floors, divs, live: own.length, gtd: own.filter((d) => d.gtd).length, gone: divs.filter((d) => d && d.gone).length, activity: null, trouble: false };
}

export function text2125(L) {
  if (L.kind === 'pe') return `הקרן החזירה למשקיעים פי ${x2(L.dpi)} · ${L.cos.length === 1 ? 'חברה אחת בקרן' : `${L.cos.length} חברות בקרן`} · ${L.left === 1 ? 'חודש אחד' : `${L.left} חודשים`} עד סוף הקרן${L.breach ? ' · ⚠️ חברה בהפרת תנאי החוב' : ''}`;
  if (L.kind === 'city') return `${nfmt(L.residents)} תושבים · ${L.held} מגרשים אצלך · ${L.built === 1 ? 'מבנה ציבורי אחד פתוח' : `${L.built} מבנים ציבוריים פתוחים`}${L.building ? ` · ${L.building} בבנייה` : ''}`;
  if (L.kind === 'port') return `${L.used} מטענים ב־${L.tanks} מחסנים · ${L.offtakes === 1 ? 'חוזה אחד מול קונה' : `${L.offtakes} חוזים מול קונים`}${L.curves.some((k) => k.regime === 'tight') ? ` · מחסור ב${L.curves.filter((k) => k.regime === 'tight').map((k) => COM_HE[k.c]).join(', ')}` : ''}${L.tightHeld ? ' · ⚠️ מטען מגודר בסחורה במחסור' : ''}`;
  return `מגדל של ${L.floors} קומות מוארות · ${L.live} חטיבות, ${L.gtd} בערבות המטה${L.gone ? ` · ${L.gone === 1 ? 'חטיבה אחת נמכרה או קרסה' : `${L.gone} חטיבות נמכרו או קרסו`}` : ''}`;
}
export function hint2125(L) {
  if (L.kind === 'pe') return 'המשבצות על השולחן = החברות בקרן: הגובה = כמה מהתיקון נעשה, אדום = הפרת תנאי החוב. העמוד = כמה כסף חזר למשקיעים (הקו הזהוב = פי 2). השעון = החודשים עד סוף הקרן.';
  if (L.kind === 'city') return 'חמש הרצועות = חמשת האזורים. דגל = מגרש שעוד אצלך; בניין = מגרש שנמכר, והגובה לפי התושבים. סמל באזור = מבנה ציבורי: מלא = פתוח, שקוף = עוד בבנייה.';
  if (L.kind === 'port') return 'המיכלים = המחסנים, ומיכל מלא = מטען בפנים. כל אונייה = עסקה פתוחה בצבע הסחורה; דגל = נמכרה לקונה. ארבעת העמודים ליד הרציף = העקומות: למעלה = עודף היצע (מחר יקר מהיום), למטה = מחסור.';
  return 'הקומות המוארות = מחיר המניה (קומה לכל ₪0.20). שבעת הבניינים סביב = החטיבות: כבל זהב = ערבות המטה, גדר = חטיבה מגודרת. חטיבה שנמכרה או קרסה נעלמת.';
}
export function pips2125(L) {
  if (L.kind === 'pe') return L.cos.map((c) => (c.breach ? '✖' : c.fixed >= 1 ? '◆' : c.fixed >= 0.5 ? '▮' : '▯')).join('') || '○';
  if (L.kind === 'city') return L.zones.map((z) => (z.am.some((a) => a.done) ? '▮' : z.am.length ? '▴' : '▯')).join('');
  if (L.kind === 'port') return L.curves.map((k) => (k.regime === 'glut' ? '▲' : k.regime === 'tight' ? '▼' : '▬')).join('');
  return '●'.repeat(L.n) + '○'.repeat(3 - L.n);
}
export function parts2125(L, p) {
  if (L.kind === 'pe') { p.dpi = L.dpi; p.left = L.left; p.end = L.end; p.cos = L.cos.map((c) => ({ ...c })); return p; }
  if (L.kind === 'city') { p.residents = L.residents; p.zones = L.zones.map((z) => ({ z: z.z, factor: z.factor, am: z.am.map((a) => ({ ...a })) })); p.plots = L.plots.map((x) => ({ ...x })); return p; }
  if (L.kind === 'port') { p.ships = L.ships.map((s) => ({ ...s })); p.tanks = L.tanks; p.used = L.used; p.curves = L.curves.map((k) => ({ ...k })); return p; }
  p.floors = L.floors; p.divs = L.divs.map((d) => (d ? { ...d } : null)); return p;
}

/** the 2D city card of one of the four kinds: the corner emoji, data-light, data-run and the bar (0–100 %) */
export function card2d2125(L) {
  if (L.kind === 'pe') return { corner: L.breach ? '⚠️' : L.left <= 12 && L.cos.length ? '⏳' : '💼', light: L.breach ? 'stalled' : L.left <= 12 && L.cos.length ? 'storm' : L.cos.length ? 'on' : 'off', run: `${x2(L.dpi)}x`, pct: Math.round(Math.min(1, L.dpi / 2) * 100) };
  if (L.kind === 'city') return { corner: L.residents > 0 ? '🏙️' : L.building ? '🚧' : '🌄', light: L.residents > 0 ? 'on' : L.building ? 'build' : 'off', run: String(L.residents), pct: Math.round(Math.min(1, L.residents / 60000) * 100) };
  if (L.kind === 'port') return { corner: L.tightHeld ? '⚠️' : L.used ? '🚢' : '🛢️', light: L.tightHeld ? 'stalled' : L.used ? 'on' : 'off', run: `${L.used}/${L.tanks}`, pct: Math.round(L.fill * 100) };
  return { corner: '🗼', light: 'on', run: String(L.floors), pct: Math.round((L.floors / 60) * 100) };
}

/** game.js levelOf: a cityModels entry → the raw level of one of the four kinds (null = not one of them) */
export function levelFrom2125(e) {
  if (!e || typeof e !== 'object') return null;
  if (e.dpi != null && Array.isArray(e.companies)) return { kind: 'pe', dpi: e.dpi, end: e.end ?? 72, month: e.month ?? 0, cos: e.companies };
  if (Array.isArray(e.plots) && Array.isArray(e.zones)) return { kind: 'city', residents: e.residents ?? 0, zones: e.zones, plots: e.plots };
  if (Array.isArray(e.ships) && Array.isArray(e.curves)) return { kind: 'port', ships: e.ships, tanks: e.tanks ?? 0, curves: e.curves };
  if (e.floors != null && Array.isArray(e.divisions) && !Array.isArray(e.candle)) return { kind: 'apex', floors: e.floors, divs: e.divisions };
  return null;
}
/** game.js cityAudit: the engine's own fields of the four kinds, by city key (tests compare them with the scene's painted state) */
export function audit2125(cm) {
  const by = (f, g) => Object.fromEntries(cm.filter(f).map((m) => [m.key, g(m)]));
  return {
    pe: by((m) => m.dpi != null && Array.isArray(m.companies), (m) => ({ dpi: m.dpi, end: m.end, month: m.month, companies: m.companies.map((c) => ({ ...c })) })),
    city: by((m) => Array.isArray(m.plots) && Array.isArray(m.zones), (m) => ({ residents: m.residents, zones: m.zones.map((z) => ({ z: z.z, factor: z.factor, amenities: (z.amenities || []).map((a) => ({ ...a })) })), plots: m.plots.map((p) => ({ ...p })) })),
    port: by((m) => Array.isArray(m.ships) && Array.isArray(m.curves), (m) => ({ ships: m.ships.map((s) => ({ ...s })), tanks: m.tanks, curves: m.curves.map((k) => ({ ...k })) })),
    apex: by((m) => m.floors != null && Array.isArray(m.divisions) && !Array.isArray(m.candle), (m) => ({ floors: m.floors, divisions: m.divisions.map((d) => ({ ...d })) })),
  };
}
