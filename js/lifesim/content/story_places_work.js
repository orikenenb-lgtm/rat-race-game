// מסלול חיים — [life-int2] the story cards that happen at WORK, in a MEETING with the mentor, or on the LISBON street: the four
// places of docs/life-sim/04c-ENV-WORK-LISBON.md, wired the way the two rooms were (04b §8: content/story_places.js).
// DATA ONLY. A card that is not listed, or whose conditions do not hold for the life, is the plain card — nothing is lost.
// Each card lists the places it may happen in; the first whose conditions hold is used:
//   env      'work-cafe' | 'office-open' | 'meet-room' | 'lisbon-street'
//   job      the life works now (not in its notice month) in a job of this id (content/jobs.js): `service` is the shift job the
//            café shows, `office` the office job
//   who      the story person the place shows (a cast id of the card) — or null with `npc`: someone the card speaks of who is
//            not a story person (the newcomer at work, the agent in Lisbon), { name, role, g }
//   role     the person's role as the name line of the picture says it (default: the place's own wording)
//   variant  the card's variant that happens there; flag: a story flag the life must have
//   answer   the label of the point on the person (default "לענות ל<name>")
//   pose     'sit' | 'stand'
// Every place is for lives on the later rules only (LATER_RULES): a life on rules 4 never gets one of these pictures.
const BUYER = { name: 'הלקוח מיוון', role: 'קונה מאתונה', g: 'm', model: 'buyer-m' };      // [ch9] model: his own cast entry (buyer-m), not the mentor's      // [ch8] the client is a company's buyer: the one person of the call (no story person, G12)
const ADVISER = { name: 'היועצת מהבנק', role: 'בנק', g: 'f', model: 'realtor-f' };      // [ch11] the bank's business adviser: the one person of the call (no story person, G12)
const LANDLORD = { name: 'בעל הדירה', role: 'משכיר', g: 'm', model: 'buyer-m' };      // [ch11]
const SUPPLIER = { name: 'הספק מוולנסיה', role: 'איש מכירות', g: 'm', model: 'colleague-m' };      // [ch10] the supplier's salesman: the one person of the call (no story person, G12); colleague-m (char_young_man): no recurring person of the chapter uses it
const ACCOUNTANT = { name: 'רואה החשבון', role: 'רואה חשבון', g: 'm' };      // [ch12] the one person of the paperwork (the office's own cast entry, colleague-m)
const CONSULTANT = { name: 'היועצת המקומית', role: 'יועצת רישוי', g: 'f', model: 'manager-f' };      // [ch12] a cast entry of its own (the café's manager: no other person of chapters 7–12 uses it in the meeting room)
const INSPECTOR = { name: 'המבקר מהרשות', role: 'מבקר', g: 'm', model: 'local-m' };      // [ch12] a cast entry of its own (the Lisbon street's local)
const UKBUYER = { name: 'הקונה מלונדון', role: 'קונה', g: 'm', model: 'local-m' };      // [ch13] the London buyer: the one person of the call (no story person, G12); local-m is a cast entry of its own that no chapter 8–11 meeting uses
const FXDESK = { name: 'איש שולחן המט"ח', role: 'בנק', g: 'm', model: 'partner-m' };      // [ch13] the bank's FX desk (partner-m: the lean model; chapter 4's partner appears only as a story person)
const BRANDREP = { name: 'נציג בעל המותג', role: 'מחלקת זיכיונות', g: 'm', model: 'buyer-m' };      // [ch14] the brand owner's representative: the one person of the call (no story person, G12); buyer-m, a cast entry of its own
const LAWYER = { name: 'עורכת הדין', role: 'עורכת דין', g: 'f', model: 'realtor-f' };      // [ch14] the lawyer who goes through the annex (realtor-f: the lean woman's model)
const OPERATOR = { name: 'המפעיל מדובאי', role: 'מפעיל', g: 'm', model: 'local-m' };      // [ch14] the operator who asks for the concept (local-m)
const INVESTOR = { name: 'המשקיע', role: 'משקיע', g: 'm', model: 'partner-m' };      // [ch15] the investor who pitches: the one person of the call (no story person, G12); partner-m, the lean model (chapter 13's FX desk uses it in another card)
const USLAWYER = { name: 'עורכת הדין מארה"ב', role: 'עורכת דין', g: 'f', model: 'realtor-f' };      // [ch15] the lawyer who sends the demand letter (realtor-f: the lean woman's model)
const BROKER = { name: 'המתווכת מקנדה', role: 'מתווכת', g: 'f', model: 'realtor-f' };      // [ch16] the broker: the one person of the call (no story person, G12); realtor-f, the lean woman's model
const CHAINREP = { name: 'נציג הרשת', role: 'נציג הרשת', g: 'm', model: 'buyer-m' };      // [ch16] the chain's representative (buyer-m: a cast entry of its own, distinct from the broker's)
const BRMANAGER = { name: 'המנהל המקומי', role: 'מנהל הסניף', g: 'm', model: 'local-m' };      // [ch17] the branch's local manager, who asks to reprice: the one person of the call (no story person, G12); local-m (the local man's model)
const BRBANKER = { name: 'פקידת הבנק', role: 'בנק', g: 'f', model: 'realtor-f' };      // [ch17] the bank officer who explains the new transfer rules (realtor-f: the lean woman's model)
const JPSUPPLIER = { name: 'נציג הספק', role: 'נציג ספק', g: 'm', model: 'buyer-m' };      // [ch18] the long-term supplier's representative who asks for five years: the one person of the call (no story person, G12); buyer-m, a cast entry of its own (chapters 8, 11 and 14 use it in other cards)
const ACCOUNTANT19 = { name: 'רואה החשבון', role: 'רואה חשבון', g: 'm', model: 'buyer-m' };      // [ch19] the accountant who proposes the structure: the one person of the call (no story person, G12); buyer-m
const BANKER = { name: 'פקידת הבנק', role: 'פקידת בנק', g: 'f', model: 'realtor-f' };      // [ch19] the bank officer who asks where the money comes from: the one person of the call (no story person, G12); realtor-f
const CONTRACTOR = { name: 'הקבלן', role: 'קבלן', g: 'm', model: 'buyer-m' };      // [ch21] the builder who asks to double the capacity: the one person of the call (no story person, G12); buyer-m
const PURCHASER = { name: 'מנהלת הרכש', role: 'מנהלת רכש', g: 'f', model: 'realtor-f' };      // [ch21] the hotel group's buyer who offers a fixed price: the one person of the call (no story person, G12); realtor-f
const CUSTOMER = { name: 'הלקוחה', role: 'לקוחה', g: 'f', model: 'realtor-f' };      // [ch18] the customer whose review is read: the one person of the call (no story person, G12); realtor-f, the lean woman's model
const TAMAR = { name: 'תמר', role: 'צעירה, בת 22', g: 'f', model: 'friend-f' };      // [ch22] the young woman who asks for advice (the mirror of chapter 1): the one person of the call (no story person, G12); friend-f (char_young_woman), a cast entry of the meeting room
const MANAGER22 = { name: 'מנהל העסק', role: 'מנהל', g: 'm', model: 'partner-m' };      // [ch22] the manager who wants to buy the business (partner-m: the lean model)
const RMAGENCY = { name: 'נציג הסוכנות', role: 'נציג סוכנות', g: 'm', model: 'buyer-m' };      // [ch20] the agency's representative who pitches the team: the one person of the call (no story person, G12); buyer-m, a cast entry of its own in the meeting room
const RMLEAD = { name: 'ראש הצוות', role: 'ראש הצוות הרחוק', g: 'm', model: 'local-m' };      // [ch20] the team lead who asks for a raise: local-m (the local man's model); the first call is the same lead on the office screen (no model: the office's own)
const CAFE = 'work-cafe', OFFICE = 'office-open', MEET = 'meet-room', LISBON = 'lisbon-street', HOME = 'home-new';   // [ch7] HOME
export const WORK_PLACES = Object.freeze({
  // the first job, when it is a shift job: the employer is the shift manager of the café (chapter 2)
  c2_first_contract: Object.freeze([{ env: CAFE, job: 'service', who: 'employer', pose: 'sit' }, { env: OFFICE, job: 'office', who: 'employer', role: 'המנהל', pose: 'sit' }]),
  c2_team_trial: Object.freeze([{ env: CAFE, job: 'service', who: 'employer', pose: 'stand' }]),
  c2_trial_result: Object.freeze([{ env: CAFE, job: 'service', who: 'employer', pose: 'stand' }]),
  c2_raise_talk: Object.freeze([{ env: CAFE, job: 'service', who: 'employer', pose: 'stand' }]),
  // the office (chapters 2–3): the employer behind a closed door, the newcomer who asks for a loan, the talk the day after the offer
  c3_first_team: Object.freeze([{ env: OFFICE, job: 'office', who: 'employer', role: 'המנהל', pose: 'stand' }]),
  c3_team_crisis: Object.freeze([{ env: OFFICE, job: 'office', who: null, npc: { name: 'העובד החדש', role: 'בצוות שלך', g: 'm' }, answer: 'לענות לבקשה', pose: 'stand' }]),
  c3_counter_answer: Object.freeze([{ env: OFFICE, job: 'office', who: 'employer', role: 'המנהל', pose: 'sit' }]),
  // an hour with the mentor at a table: the dream in a number, the offer from Lisbon, the four questions about the fund's contract
  dream_price: Object.freeze([{ env: MEET, who: 'mentor', pose: 'sit' }]),
  c3_lisbon_offer: Object.freeze([{ env: MEET, who: 'mentor', pose: 'sit' }]),
  c3_shortcut_papers: Object.freeze([{ env: MEET, who: 'mentor', pose: 'sit' }]),
  // chapter 4 [life-ch]: the partner at the table of the meeting room — the two wordings, the talk about the money, the warm year
  c4_warm_year: Object.freeze([{ env: MEET, who: 'partner', role: 'השותף', roleF: 'השותפה', pose: 'sit' }]),
  c4_sheet: Object.freeze([{ env: MEET, who: 'partner', role: 'השותף', roleF: 'השותפה', pose: 'sit' }]),
  c4_money_disagree: Object.freeze([{ env: MEET, who: 'partner', role: 'השותף', roleF: 'השותפה', pose: 'sit' }]),
  // the written offer from Lisbon, for a life that flew there to see it (variant `saw`): the street, the agent who showed the flats
  c3_lisbon_after: Object.freeze([{ env: LISBON, variant: 'saw', flag: 'saw_lisbon', who: null, npc: { name: 'הסוכן', role: 'בליסבון', g: 'm' }, answer: 'לענות להצעה', pose: 'stand' }]),
  // chapter 7 [ch7]: the realtor in the flat that is for sale (open house, a second look) and the day the keys are handed over
  c7_open_house: Object.freeze([{ env: HOME, dress: 'viewing', who: null, npc: { name: 'המתווכת', role: 'מתווכת', g: 'f' }, answer: 'לענות למתווכת', pose: 'stand' }]),
  c7_second_view: Object.freeze([{ env: HOME, dress: 'viewing', who: null, npc: { name: 'המתווכת', role: 'מתווכת', g: 'f' }, answer: 'לענות למתווכת', pose: 'stand' }]),
  c7_move_in: Object.freeze([{ env: HOME, dress: 'moving-in', who: null, npc: { name: 'המתווכת', role: 'מתווכת', g: 'f' }, answer: 'לענות למתווכת', pose: 'stand' }]),
  // chapter 9 [ch9]: the parents in the home with a child (the `family` dressing of home-new) — the offer of two days a week, the Friday supper and the money ask, the rules on the fridge
  c9_grandparents: Object.freeze([{ env: HOME, dress: 'family', who: 'family', role: 'הורה', answer: 'לענות להורה', pose: 'stand', aged: true }]),
  c9_parents_ask: Object.freeze([{ env: HOME, dress: 'family', who: 'family', role: 'הורה', answer: 'לענות להורה', pose: 'stand', aged: true }]),
  c9_grand_rules: Object.freeze([{ env: HOME, dress: 'family', who: 'family', role: 'הורה', answer: 'לענות להורה', pose: 'stand', aged: true }]),
  // chapter 10 [ch10]: the video call with the supplier in Valencia, the container held in port, the hour with the mentor on safety stock — the meeting room, the player thirty (`aged`)
  c10_first_call: Object.freeze([{ env: MEET, who: null, npc: SUPPLIER, answer: 'לענות לספק', pose: 'sit', aged: true }]),
  c10_container_port: Object.freeze([{ env: MEET, who: null, npc: SUPPLIER, answer: 'לענות לספק', pose: 'sit', aged: true }]),
  c10_mentor_safety: Object.freeze([{ env: MEET, who: 'mentor', pose: 'sit', aged: true }]),
  // chapter 8 [ch8]: the video call with the buyer in Athens, the ninety days he asks for, the hour with the mentor on currency — the meeting room, the player thirty (`aged`)
  c8_video_call: Object.freeze([{ env: MEET, who: null, npc: BUYER, answer: 'לענות ללקוח', pose: 'sit', aged: true }]),
  c8_ninety_days: Object.freeze([{ env: MEET, who: null, npc: BUYER, answer: 'לענות ללקוח', pose: 'sit', aged: true }]),
  c8_mentor_currency: Object.freeze([{ env: MEET, who: 'mentor', pose: 'sit', aged: true }]),
  // chapter 11 [ch11]: the call from the bank, the landlord, the hour with the mentor on the runway — the meeting room, the player thirty-five (`aged`)
  c11_bank_calls: Object.freeze([{ env: MEET, who: null, npc: ADVISER, answer: 'לענות ליועצת', pose: 'sit', aged: true }]),
  c11_landlord: Object.freeze([{ env: MEET, who: null, npc: LANDLORD, answer: 'לענות לבעל הדירה', pose: 'sit', aged: true }]),
  // chapter 12 [ch12]: the first form with the accountant at the office desk, the local consultant and the authority's inspector in the meeting room — the player thirty-five (`aged`)
  c12_form: Object.freeze([{ env: OFFICE, who: null, npc: ACCOUNTANT, answer: 'לענות לרואה החשבון', pose: 'stand', aged: true }]),
  c12_consultant: Object.freeze([{ env: MEET, who: null, npc: CONSULTANT, answer: 'לענות ליועצת', pose: 'sit', aged: true }]),
  c12_visit: Object.freeze([{ env: MEET, who: null, npc: INSPECTOR, answer: 'לענות למבקר', pose: 'stand', aged: true }]),
  c11_mentor_runway: Object.freeze([{ env: MEET, who: 'mentor', pose: 'sit', aged: true }]),
  // chapter 13 [ch13]: the buyer from London, the bank's FX desk, the mentor's drawing of two arrows — the meeting room, the player thirty-five (`aged`)
  c13_buyer_pays: Object.freeze([{ env: MEET, who: null, npc: UKBUYER, answer: 'לענות לקונה', pose: 'sit', aged: true }]),
  c13_fx_desk: Object.freeze([{ env: MEET, who: null, npc: FXDESK, answer: 'לענות לאיש הבנק', pose: 'sit', aged: true }]),
  c13_mentor_matching: Object.freeze([{ env: MEET, who: 'mentor', pose: 'sit', aged: true }]),
  // chapter 14 [ch14]: the brand owner's representative, the lawyer with the annex, the operator who asks for the concept — the meeting room, the player thirty-five (`aged`)
  c14_owner_offer: Object.freeze([{ env: MEET, who: null, npc: BRANDREP, answer: 'לענות לנציג', pose: 'sit', aged: true }]),
  c14_annex: Object.freeze([{ env: MEET, who: null, npc: LAWYER, answer: 'לענות לעורכת הדין', pose: 'sit', aged: true }]),
  c14_operator_asks: Object.freeze([{ env: MEET, who: null, npc: OPERATOR, answer: 'לענות למפעיל', pose: 'sit', aged: true }]),
  // chapter 15 [ch15]: the investor's pitch, the lawyer's demand letter, the hour with the mentor on covenants — the meeting room, the player thirty-five (`aged`)
  c15_investor_pitch: Object.freeze([{ env: MEET, who: null, npc: INVESTOR, answer: 'לענות למשקיע', pose: 'sit', aged: true }]),
  c15_demand_letter: Object.freeze([{ env: MEET, who: null, npc: USLAWYER, answer: 'לענות לעורכת הדין', pose: 'sit', aged: true }]),
  c15_mentor_covenants: Object.freeze([{ env: MEET, who: 'mentor', pose: 'sit', aged: true }]),
  c16_broker: Object.freeze([{ env: MEET, who: null, npc: BROKER, answer: 'לענות למתווכת', pose: 'sit', aged: true }]),
  c16_chain: Object.freeze([{ env: MEET, who: null, npc: CHAINREP, answer: 'לענות לנציג', pose: 'sit', aged: true }]),
  c16_mentor_conc: Object.freeze([{ env: MEET, who: 'mentor', pose: 'sit', aged: true }]),
  // chapter 17 [ch17]: the branch's manager who asks to reprice, the bank officer on the new transfer rules, the hour with the mentor on real and nominal — the meeting room, the player thirty-five (`aged`)
  c17_manager_reprice: Object.freeze([{ env: MEET, who: null, npc: BRMANAGER, answer: 'לענות למנהל', pose: 'sit', aged: true }]),
  c17_bank_tightens: Object.freeze([{ env: MEET, who: null, npc: BRBANKER, answer: 'לענות לפקידה', pose: 'sit', aged: true }]),
  c17_mentor_real: Object.freeze([{ env: MEET, who: 'mentor', pose: 'sit', aged: true }]),
  // chapter 18 [ch18]: the supplier's representative who asks for five years, the customer's review, the hour with the mentor on reputation — the meeting room, the player thirty-five (`aged`)
  // chapter 20 [ch20]: the agency's pitch, the first call at night (the office, a screen on the desk), the team lead's raise, the hour with the mentor on writing things down — the meeting room (the office for the call), the player thirty-five (`aged`)
  c20_bangalore_pitch: Object.freeze([{ env: MEET, who: null, npc: RMAGENCY, answer: 'לענות לנציג', pose: 'sit', aged: true }]),
  c20_first_call: Object.freeze([{ env: OFFICE, job: 'office', who: null, npc: { name: 'ראש הצוות', role: 'ראש הצוות הרחוק, על המסך', g: 'm' }, answer: 'לענות בשיחה', pose: 'sit', aged: true }]),
  c20_lead_raise: Object.freeze([{ env: MEET, who: null, npc: RMLEAD, answer: 'לענות לראש הצוות', pose: 'sit', aged: true }]),
  c20_mentor_writing: Object.freeze([{ env: MEET, who: 'mentor', pose: 'sit', aged: true }]),
  // chapter 22 [ch22]: the young woman who asks how to begin, the manager who wants to buy, the mentor's last hour — the meeting room, the player thirty-five (`aged`)
  c22_young_asks: Object.freeze([{ env: MEET, who: null, npc: TAMAR, answer: 'לענות לתמר', pose: 'sit', aged: true }]),
  c22_manager_buys: Object.freeze([{ env: MEET, who: null, npc: MANAGER22, answer: 'לענות למנהל', pose: 'sit', aged: true }]),
  c22_mentor_last: Object.freeze([{ env: MEET, who: 'mentor', pose: 'sit', aged: true }]),
  c18_supplier_five_years: Object.freeze([{ env: MEET, who: null, npc: JPSUPPLIER, answer: 'לענות לנציג', pose: 'sit', aged: true }]),
  c18_customer_review: Object.freeze([{ env: MEET, who: null, npc: CUSTOMER, answer: 'לענות ללקוחה', pose: 'sit', aged: true }]),
  // chapter 19 [ch19]: the accountant's structure, the bank's questions, the hour with the mentor on simple structures — the meeting room, the player thirty-five (`aged`)
  c19_accountant_hub: Object.freeze([{ env: MEET, who: null, npc: ACCOUNTANT19, answer: 'לענות לרואה החשבון', pose: 'sit', aged: true }]),
  c19_bank_source: Object.freeze([{ env: MEET, who: null, npc: BANKER, answer: 'לענות לפקידה', pose: 'sit', aged: true }]),
  c19_mentor_simple: Object.freeze([{ env: MEET, who: 'mentor', pose: 'sit', aged: true }]),
  // chapter 21 [ch21]: the builder's offer to double, the hotel buyer's fixed price, the hour with the mentor on cycles — the meeting room, the player thirty-five (`aged`)
  c21_boom_double: Object.freeze([{ env: MEET, who: null, npc: CONTRACTOR, answer: 'לענות לקבלן', pose: 'sit', aged: true }]),
  c21_forward_offer: Object.freeze([{ env: MEET, who: null, npc: PURCHASER, answer: 'לענות למנהלת הרכש', pose: 'sit', aged: true }]),
  c21_mentor_cycles: Object.freeze([{ env: MEET, who: 'mentor', pose: 'sit', aged: true }]),
  c18_mentor_reputation: Object.freeze([{ env: MEET, who: 'mentor', pose: 'sit', aged: true }]),
});
/** The 3D models that exist for the other person of each place, by form (view3d/character.js CAST). A form with no model → the plain card. */
/** The person's own models where the place has more than one (the meeting room: the mentor, or the partner of chapter 4 in either form). */
export const PERSON_CAST = Object.freeze({ [MEET]: Object.freeze({ partner: Object.freeze({ m: 'partner-m', f: 'partner-f' }) }), [HOME]: Object.freeze({ family: Object.freeze({ m: 'parent-m', f: 'parent-f' }) }) });      // [ch9] the parents at the home with a child
export const WORK_CAST = Object.freeze({ [CAFE]: Object.freeze({ f: 'cafe-manager-f' }), [OFFICE]: Object.freeze({ m: 'colleague-m' }), [MEET]: Object.freeze({ m: 'mentor-m' }), [LISBON]: Object.freeze({ m: 'local-m' }), [HOME]: Object.freeze({ f: 'realtor-f' }) });   // [ch7]
/** The dressing of each place (`place.variant`) and the anchor of its other person. */
export const WORK_DRESS = Object.freeze({ [CAFE]: 'shift', [OFFICE]: 'workday', [MEET]: 'meeting', [LISBON]: 'evening', [HOME]: 'viewing' });   // [ch7] (a place's own variant, when the card has one, wins — see story_place_work.js)
export const WORK_ANCHOR = Object.freeze({ [CAFE]: 'manager', [OFFICE]: 'colleague', [MEET]: 'mentor', [LISBON]: 'local', [HOME]: 'realtor' });   // [ch7]
/** The player's model on the Lisbon street is the aged one (chapter 3): `hero-<form>-30`. */
export const WORK_AGED = Object.freeze([LISBON, HOME]);
