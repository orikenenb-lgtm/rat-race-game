// מסלול חיים — [ch5] the story cards of chapter 5 that happen at the counter, in the 3D place `work-cafe` (04c): the employee stands where
// the shift manager stands, with the model of their own (view3d/character.js: employee-f / employee-m). The same shape as content/story_places_work.js;
// story_place_work.js reads it after WORK_PLACES. `model` names the cast entry; `who` is the story person (their form is fixed: staffa — f, staffb — m).
// A card that is not listed, or whose conditions do not hold, is the plain card — nothing is decided in the picture.
const CAFE = 'work-cafe';
export const CH5_PLACES = Object.freeze({
  c5_interview_f: Object.freeze([{ env: CAFE, who: 'staffa', model: 'employee-f', role: 'מתמודדת על המשרה', answer: 'לענות בראיון', pose: 'stand' }]),
  c5_interview_m: Object.freeze([{ env: CAFE, who: 'staffb', model: 'employee-m', role: 'מתמודד על המשרה', answer: 'לענות בראיון', pose: 'stand' }]),
  c5_raise_request: Object.freeze([{ env: CAFE, variant: 'f', who: 'staffa', model: 'employee-f', role: 'עובדת בחנות', answer: 'לענות לבקשה', pose: 'stand' },
    { env: CAFE, variant: 'm', who: 'staffb', model: 'employee-m', role: 'מנהל משמרות', answer: 'לענות לבקשה', pose: 'stand' }]),
  c5_wants_leave: Object.freeze([{ env: CAFE, variant: 'f', who: 'staffa', model: 'employee-f', role: 'עובדת בחנות', answer: 'לשמוע', pose: 'stand' },
    { env: CAFE, variant: 'm', who: 'staffb', model: 'employee-m', role: 'מנהל משמרות', answer: 'לשמוע', pose: 'stand' }]),
});
