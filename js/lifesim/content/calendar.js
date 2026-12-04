// מסלול חיים — the calendar of the central game clock. DATA ONLY. GAME ASSUMPTIONS (not a real calendar).
// The internal time unit is ONE DAY. A month is always 30 days and a year 12 months (360 days): no weekdays, no leap years,
// no time zone. Day 0 is "1.1, שנה 1" — the morning the player turns 18.
//   payDom    the day of the month on which the month cycle OPENS: the job market answers, the pay slip of the month that
//             just ended and the family support arrive, the story of the month happens (sim/month.js tickOpen)
//   billsDom  the day on which it CLOSES: standing orders and the card charge — housing, living, family, interest, loan
//             payments, the unplanned expense — and the month-end book-keeping (sim/month.js tickClose)
//   turnDays  what one board turn takes, WHATEVER the dice showed (brief v2 §1: steps on the board are not days)
//   visitDays going back to an open opportunity without rolling
//   doneKeepDays  (schema 3 only; no longer used) the id of a processed scheduled item is now remembered for the whole life,
//                 so an id can never be scheduled twice — about 25 bytes an id, a few thousand ids in a 40-year life
//   RULES ≥ 6 (pacing, 03-ECONOMY §Pacing): a board turn grows with the chapter being played — `turnDaysFor(n)` below. The pay day and
//   the bills day stay exact because they belong to the day clock (clock.advance meets each of them once in any jump), not to the turn.
//   quietTurns  the quiet-stretch skip is offered when the next event (pay day, bills day, a scheduled item) is at least this many turns away
//   skipMaxTurns  the most turns one skip plays (a guard; a month is never more than 6 turns)
const TURN_SCHEDULE = Object.freeze([[1, 5], [4, 10], [10, 15], [16, 30]]);      // [first chapter, days]
const turnDaysFor = (n) => { let d = 5; for (const [c, days] of TURN_SCHEDULE) if (n >= c) d = days; return d; };
export const CAL = Object.freeze({ monthDays: 30, yearMonths: 12, payDom: 1, billsDom: 10, turnDays: 5, visitDays: 1, doneKeepDays: 400, maxAdvance: 400, quietTurns: 2, skipMaxTurns: 40, turnSchedule: TURN_SCHEDULE, turnDaysFor });
