// מסלול חיים — where a story card happens, for the cards that have a 3D room (docs/life-sim/04b-ENV-ROOMS.md §2, §8).
// DATA ONLY. A card that is not listed, or whose `when` does not hold for the life, is the plain card — nothing is lost.
//   env   'home-room'  the player's room in the family home; the other person is a parent (`who`: family | parentb), and
//                      the model is chosen by that person's own form (father / mother)
//         'flat-first' the first rented flat; the other person is the friend
//   pose  'sit' | 'stand' — how the other person is found in the room
// The scope is deliberately small: four cards a room (chapters 1–3), not every card that mentions a home.
export const STORY_PLACES = Object.freeze({
  first_payslip: { env: 'home-room', who: 'family', pose: 'stand' },
  home_chores_deal: { env: 'home-room', who: 'family', pose: 'stand' },
  c2_parent_repays: { env: 'home-room', who: 'parentb', pose: 'stand' },
  c3_parent_pension: { env: 'home-room', who: 'parentb', pose: 'sit' },
  friend_pays_part: { env: 'flat-first', who: 'friend', pose: 'stand' },
  stand_without_you: { env: 'flat-first', who: 'friend', pose: 'stand' },
  c2_guarantee_after: { env: 'flat-first', who: 'friend', pose: 'sit' },
  c2_guarantee_quiet: { env: 'flat-first', who: 'friend', pose: 'stand' },
});
/** The 3D models that exist for the other person of a room, by form. A form with no model → the plain card. */
export const PLACE_CAST = Object.freeze({ 'home-room': Object.freeze({ m: 'parent-m', f: 'parent-f' }), 'flat-first': Object.freeze({ m: 'friend-m', f: 'friend-f' }) });
/** A flat is "moving in" for this many months after the move, then "settled". */
export const SETTLED_AFTER = 6;
