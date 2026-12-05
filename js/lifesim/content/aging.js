// מסלול חיים — how the hero looks as the life goes on (rules ≥ 6, pacing). DATA + one pure function. The model is about 33.
// From `FROM` years a little grey in the hair, one point more every third of a year of age, never more than `MAX` (no new asset: view3d/character.js ageLook).
export const AGING = Object.freeze({ from: 45, perYear: 0.03, max: 0.65 });
/** How grey the hair looks at this age, 0–0.65. 0 (nothing is touched) for an age that is not a number or is not above the first age. */
export const greyOf = (age) => (Number.isFinite(age) && age > AGING.from ? Math.min(AGING.max, Math.round((age - AGING.from) * AGING.perYear * 100) / 100) : 0);
