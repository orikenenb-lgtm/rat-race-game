// מסלול חיים — the people of the later chapters (2 and 3): one more person, and the developments ("turns") that carry
// the five arcs across chapters 1–3. DATA ONLY: no logic, no imports. Format of a turn: see people.js.
//
// LATER_RULES — the rules number from which a life gets the later chapters' story (this file and events/later.js).
// A life on older rules keeps its cast, its turns and its monthly pool exactly as they were, so nothing it draws moves.
export const LATER_RULES = 5;

// The second parent. `mirror: 'family'` — the engine gives this person the OTHER form and name of the parent the life
// started with (no random draw is consumed): where {name:family} is "אבא", {name:parentb} is "אמא", and the other way
// round. Which of the two is the father is decided by the seed, so no card can hang a trait on a parent's gender.
// call: the name by the person's own form {זכר|נקבה}.
export const LATER_ROLES = Object.freeze([
  { id: 'parentb', name: 'הורה|הורה', call: 'אבא|אמא', mirror: 'family', closeness: 3, trust: 3, met: true,
    wants: 'לדעת שיש לך על מה לעמוד, בלי שיצטרכו לשאול.',
    limit: '{g.parentb:מדבר|מדברת} מעט, ולא {g.parentb:מבקש|מבקשת} עזרה גם כש{g.parentb:צריך|צריכה} אותה.',
    helps: 'ניסיון של שנים עם חשבונות הבית, וידיים כשמשהו נשבר.',
    remembers: 'מי שם לב בלי שביקשו, ומה הוחזר בזמן.' },
]);

// The arcs across chapters 1–3 (docs/life-sim/07-STORY-CH2-3.md lists every beat with the events around it). Each of the
// five characters gets three more developments here; each arc has at least one that is warm and one that costs, and each
// is keyed to what the player actually did — a loan that came back, a share that was refused, a debt that was left open.
// A turn fires once, in the first month its conditions hold and the person is around; it never moves money or time.
export const LATER_TURNS = Object.freeze([
  // ---- the parent the life started with: is consulted · stops telling · says it out loud
  { id: 'family_consults', person: 'family', need: ['chapter>=2', 'mem:family:paid_share|mem:family:home_deal|mem:family:took_bill'], effects: [{ rel: ['family', 1] }, { flag: 'family_consults' }],
    text: '{name:family} כבר לא {g.family:מבקש|מבקשת} ממך "להשתתף". {g.family:הוא מתייעץ|היא מתייעצת}: איזה מסלול לבחור בחשבון החשמל, אם להחליף ספק. בבית הזה, על חשבונות לא מתייעצים עם ילדים.' },
  { id: 'family_stops_telling', person: 'family', need: ['mem:family:declined_share', 'mem:family:declined_help'], effects: [{ trust: ['family', -1] }, { flag: 'family_quiet' }],
    text: '{name:family} {g.family:הפסיק|הפסיקה} לספר לך כשמשהו בבית נשבר. לא מכעס: {g.family:הוא למד|היא למדה} שאין טעם להדאיג אותך. את החדשות מהבית שומעים עכשיו מאחותך, ובאיחור.' },
  { id: 'family_says_it', person: 'family', need: ['chapter>=3', 'mem:family:helped_money|mem:family:lent|mem:family:helped_time', 'trust:family>=4'], effects: [{ rel: ['family', 1] }, { flag: 'family_equal' }],
    text: '{name:family}, בארוחת שישי, לאורחים: "כשהיה לנו קשה, לא היינו צריכים לבקש פעמיים." אף אחד לא מסתכל עליך. כולם יודעים על מי מדובר.' },
  // ---- the other parent: calls for no reason · tells about a first loan · withdraws
  { id: 'parentb_calls', person: 'parentb', need: ['mem:parentb:showed_up|mem:parentb:helped_time', 'trust:parentb>=4'], effects: [{ rel: ['parentb', 1] }],
    text: '{name:parentb} {g.parentb:התחיל|התחילה} להתקשר בלי סיבה. שתי דקות, שאלה אחת על העבודה, ו"טוב, לא {g.parentb:מפריע|מפריעה}". אצל {name:parentb} זו שיחה ארוכה.' },
  { id: 'parentb_first_loan', person: 'parentb', need: ['mem:parentb:repaid'], effects: [{ trust: ['parentb', 1] }, { flag: 'parentb_story' }],
    text: '{name:parentb} {g.parentb:מספר|מספרת} לך, בפעם הראשונה, על ההלוואה הראשונה {g.parentb:שלו|שלה}: בגיל עשרים ושתיים, לרכב, בריבית שאף אחד לא הסביר. "שלוש שנים שילמתי עליה. בגלל זה החזרתי לך יום לפני."' },
  // a PATTERN, never one refusal: stepped back at least once AND (shrugged at the savings question OR stepped back twice).
  // `stepped_back` is written by the two cards in which this parent could have been met half way and was not
  // (c2_parent_car.stay, c3_parent_pension.no); each of them comes once in a life.
  { id: 'parentb_withdraws', person: 'parentb', need: ['mem:parentb:stepped_back', 'mem:parentb:shrugged|memCount:parentb:stepped_back>=2'], effects: [{ trust: ['parentb', -1] }, { flag: 'parentb_quiet' }],
    text: '{name:parentb} כבר לא {g.parentb:שואל|שואלת} כמה נשאר לך בסוף חודש. בהתחלה זו הקלה. אחר כך מתברר שזו הייתה הדרך {g.parentb:שלו|שלה} לשאול מה שלומך.' },
  // ---- the friend: even · keeps score · chooses a witness
  { id: 'friend_even', person: 'friend', need: ['mem:friend:settled|mem:friend:paid_on_time', 'mem:friend:guaranteed|mem:friend:helped_time|mem:friend:showed_up'], effects: [{ trust: ['friend', 1] }, { flag: 'friend_even' }],
    text: '{name:friend}: "עשיתי חשבון. לא של כסף, של מי הופיע כשהיה צריך. יצא שאנחנו פיט, וזה הכי טוב שיש." {g.friend:הוא מרים|היא מרימה} כוס של מיץ ענבים, כי זה מה שהיה במקרר.' },
  { id: 'friend_keeps_score', person: 'friend', need: ['mem:friend:unpaid'], effects: [{ trust: ['friend', -1] }, { flag: 'friend_wary' }],
    text: '{name:friend} עדיין {g.friend:מזמין|מזמינה} אותך לכל דבר. רק שעכשיו, כשמגיע החשבון, {g.friend:הוא מחלק|היא מחלקת} אותו מיד, עד השקל. ועל הכרטיס {g.friend:שלו|שלה} לא עולה יותר שום דבר בשבילך.' },
  { id: 'friend_witness', person: 'friend', need: ['chapter>=3', 'rel:friend>=4', 'trust:friend>=4'], effects: [{ flag: 'friend_family' }],
    text: '{name:friend} {g.friend:מבקש|מבקשת} ממך לחתום עדות על משהו חשוב באמת. לא ערבות, עדות. "לערבות מחפשים תלוש. לעדות בוחרים את מי שהיה שם."' },
  // ---- the mentor: the notebook · less time · the question goes the other way. The mentor has no clients and no business
  // here: the title comes from the opening (a teacher, a lawyer, a neighbour …) and every line has to fit all of them.
  { id: 'mentor_notebook', person: 'mentor', need: ['chapter>=2', 'memCount:mentor:came>=3'], effects: [{ trust: ['mentor', 1] }, { flag: 'mentor_notebook' }],
    text: '{name:mentor} {g.mentor:נותן|נותנת} לך מחברת ישנה, עם כריכה מתפוררת: תזרים המזומנים של השנה הראשונה {g.mentor:שלו|שלה} מחוץ לבית ההורים, בכתב יד. "אין שם אף עצה. יש שם כל טעות שעשיתי, עם תאריך."' },
  { id: 'mentor_less_time', person: 'mentor', need: ['mem:mentor:ignored_advice|memCount:mentor:passed_intro>=2'], effects: [{ trust: ['mentor', -1] }, { flag: 'mentor_distant' }],
    text: '{name:mentor} עדיין עונה לך, רק לאט יותר. "שעה בחודש יש לי למי ששואל כדי לשמוע. למי ששואל כדי לקבל אישור יש לי פחות." זה לא נאמר בכעס.' },
  { id: 'mentor_asks_you', person: 'mentor', need: ['chapter>=3', 'trust:mentor>=4', 'memCount:mentor:asked_advice>=2'], effects: [{ rel: ['mentor', 1] }, { flag: 'mentor_peer' }],
    text: '{name:mentor} {g.mentor:שולח|שולחת} לך הודעה: "מישהו צעיר שאני {g.mentor:מכיר|מכירה} מתלבט על דירה ראשונה. אפשר לתת לו את הטלפון שלך? את זה שומעים אחרת כשזה בא מהגיל שלו, לא ממני." פעם ראשונה שהשאלה הולכת בכיוון ההפוך.' },
  // ---- the rival: shows the red months · thanks · silence
  { id: 'rival_red_months', person: 'rival', need: ['chapter>=2', 'mem:rival:asked_real|mem:rival:kept_door'], effects: [{ rel: ['rival', 1] }, { flag: 'rival_showed' }],
    text: '{name:rival} {g.rival:שולח|שולחת} לך, בלי שביקשת שוב, צילום מסך אחר: שלושה חודשים מלאים של החשבון. שניים מהם אדומים. "זה מה שביקשת לראות. זה נשאר בינינו."' },
  { id: 'rival_thanks', person: 'rival', need: ['mem:rival:stood_by'], effects: [{ trust: ['rival', 1] }, { flag: 'rival_honest' }],
    text: 'אחרי חודשים, הודעה מ{name:rival}: "מצאתי עבודה. רגילה, עם תלוש. את החוב הראשון סגרתי אתמול." ואחריה, משפט ש{name:rival} לא {g.rival:כתב|כתבה} אף פעם קודם: "תודה שלא צחקת."' },
  { id: 'rival_silence', person: 'rival', need: ['mem:rival:joined_signals|mem:rival:joined_fund', 'mem:rival:kept_distance'], effects: [{ flag: 'rival_cold' }],
    text: 'השיחות עם {name:rival} נגמרו. בקבוצה של המחזור {name:rival} {g.rival:כותב|כותבת} לפעמים, ואף פעם לא אליך. כמה עלה הכסף ההוא, אפשר לספור. את זה, פחות.' },
]);
