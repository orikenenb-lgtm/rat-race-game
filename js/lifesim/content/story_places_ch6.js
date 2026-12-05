// מסלול חיים — [ch6] the story cards of chapter 6 that happen at the branch, in the 3D place `work-cafe` dressed as the second branch (04c; env-cafe.js DRESSINGS.branch):
// the same room, other signs and two more props (a shelf end-cap and the staff schedule board), the person where the shift manager stands, with a model of their own
// (view3d/character.js: employee-f / employee-m / customer-f / shop-rival). The same shape as content/story_places_ch5.js; story_place_work.js reads it after CH5_PLACES.
// `dress: 'branch'` picks the dressing. A card that is not listed, or whose conditions do not hold, is the plain card — nothing is decided in the picture.
const CAFE = 'work-cafe', DRESS = 'branch';
export const CH6_PLACES = Object.freeze({
  c6_rival: Object.freeze([{ env: CAFE, dress: DRESS, who: 'across', model: 'shop-rival', role: 'בעל החנות ממול', answer: 'לענות לו', pose: 'stand' }]),
  c6_manager_alone: Object.freeze([{ env: CAFE, dress: DRESS, variant: 'f', who: 'staffa', model: 'employee-f', role: 'מנהלת הסניף', answer: 'לשמוע', pose: 'stand' },
    { env: CAFE, dress: DRESS, variant: 'm', who: 'staffb', model: 'employee-m', role: 'מנהל הסניף', answer: 'לשמוע', pose: 'stand' }]),
  c6_manager_after: Object.freeze([{ env: CAFE, dress: DRESS, variant: 'f', who: 'staffa', model: 'employee-f', role: 'מנהלת הסניף', answer: 'לדבר איתה', pose: 'stand' },
    { env: CAFE, dress: DRESS, variant: 'm', who: 'staffb', model: 'employee-m', role: 'מנהל הסניף', answer: 'לדבר איתו', pose: 'stand' }]),
  c6_regular_branch: Object.freeze([{ env: CAFE, dress: DRESS, who: 'regular', model: 'customer-f', role: 'לקוחה קבועה', answer: 'לענות לה', pose: 'stand' }]),
});
