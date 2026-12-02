// מסלול חיים — the event catalogue (data only). An id is unique for ever and is never reused (it is part of a save).
import { CH1_BASE } from './ch1_base.js';
import { CH1_FOLLOWUPS } from './ch1_followups.js';
import { OPP_STAND } from './opp_stand.js';
import { OPP_COURSE } from './opp_course.js';
import { SHOP_LIFE, SIGNAL_CARDS, ASSET_NAMES } from './shop_life.js';
import { LATER_EVENTS } from './later.js';

export const EVENTS = Object.freeze([...CH1_BASE, ...CH1_FOLLOWUPS, ...OPP_STAND, ...OPP_COURSE]);

/** The central opportunities of chapter 1. fit: any of these conditions on the person (skill:, conn:) is enough; one of the
 *  fitting ones is chosen by the seed. fallback: offered when nothing fits. */
export const OPPORTUNITIES = Object.freeze([
  { id: 'opp_stand', name: 'דוכן בשוק', fit: ['conn:friend_biz', 'skill:people>=2'], first: 'stand_idea' },
  { id: 'opp_course', name: 'קורס מקצועי', fit: ['skill:practical>=1', 'skill:digital>=1'], first: 'course_open_day', fallback: true },
]);
/** Cards that the board and the scenes start through state.signals — never in the monthly pool (shop_life.js). */
export const SIGNAL_EVENTS = SHOP_LIFE;
export { CH1_BASE, CH1_FOLLOWUPS, OPP_STAND, OPP_COURSE, SHOP_LIFE, SIGNAL_CARDS, ASSET_NAMES, LATER_EVENTS };
