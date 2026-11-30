// מסלול חיים — the central opportunity "דוכן עם חבר" (brief §14, GDD §6). DATA ONLY. Format: see ch1_base.js.
// Five stages over 8–14 months, each an ordinary event of the engine:
//   1 preparation (stand_idea) → 2 partial information: one check can be bought with time (stand_numbers) → 3 the choice:
//   partner / lend / help with time / decline (stand_choice) → 4 the outcome, in four bands that depend on the economy of
//   the seed and on the check that was made (stand_result) → 5 continuation: the partnership goes on to a second season
//   (stand_next_season — only while the stake was not sold; a share can also be earned with work, without money) or the friend comes back with the story (stand_without_you).
// The stake is state.story.vars.stake (₪6,000–9,000, fixed by the seed). No path is "the right one": a partner can lose
// money, a lender can wait for it, and the person who declined keeps both the money and the friend.
export const OPP_STAND = Object.freeze([
  { id: 'stand_idea', kind: 'opportunity', opp: 'opp_stand', stage: 1, base: true, must: true, tone: 'good', feel: 'hope', title: 'רעיון עם מחברת',
    when: { minMonth: 3 }, cast: ['friend'], amounts: { stake: { var: 'stake' } },
    context: '{name:friend} {g.friend:מגיע|מגיעה} עם מחברת, וזה כבר סימן. "דוכן אוכל בשוק של שישי. פיתות, שלושה מילויים, לימונדה. צריך {amt:stake} מכל שותף ושני סופי שבוע בחודש. ספרתי: זה יכול לעבוד."',
    choices: [
      { id: 'hear', kind: 'postpone', label: 'לשמוע את הכול, בלי להתחייב', effects: [{ follow: { id: 'stand_numbers', after: [1, 1] } }] },
      { id: 'prep', kind: 'check', label: 'להתחיל להתכונן: לבדוק כמה אפשר לשים בצד, ואילו ימי שישי פנויים', later: 'הכנה היא עדיין לא הסכמה.',
        effects: [{ flag: 'stand_prepared' }, { trust: ['friend', 1] }, { follow: { id: 'stand_numbers', after: [1, 2] } }] },
      { id: 'no', kind: 'decline', label: 'לומר כבר עכשיו שזה לא בשבילך', later: '{name:friend} {g.friend:ימשיך|תמשיך} לחפש שותף. אולי גם {g.friend:ימצא|תמצא}.',
        effects: [{ mem: ['friend', 'declined_stand'] }, { oppEnd: 'declined' }, { follow: { id: 'stand_without_you', after: [4, 6] } }] },
    ], wait: 2, default: 'hear' },

  { id: 'stand_numbers', kind: 'opportunity', opp: 'opp_stand', stage: 2, tone: 'neutral', feel: 'doubt', title: 'דף בכתב יד',
    cast: ['friend'], about: ['partner'], onShow: [{ meet: 'partner' }],
    context: '{name:friend} {g.friend:מביא|מביאה} את {name:partner}, ש{g.partner:הפעיל|הפעילה} דוכן דומה בעונה שעברה ו{g.partner:מוכן|מוכנה} להשאיל את העגלה ולהיכנס כצלע שלישית. על השולחן: דף בכתב יד עם המספרים של עונה אחת. הם נראים טוב. הם גם של עונה אחת, בשוק אחר. יש זמן לבדיקה אחת לפני שמחליטים.',
    choices: [
      { id: 'count', kind: 'check', label: 'לעמוד שישי אחד בשוק ולספור: כמה עוברים, כמה עוצרים (בלוק זמן)',
        effects: [{ time: 1 }, { mem: ['partner', 'checked'] }, { follow: { id: 'stand_choice', after: [1, 1] } }] },
      { id: 'licence', kind: 'check', label: 'לקרוא את תנאי הרישיון של השוק, כולל האותיות הקטנות (בלוק זמן)',
        effects: [{ time: 1 }, { mem: ['partner', 'checked'] }, { follow: { id: 'stand_choice', after: [1, 1] } }] },
      { id: 'mentor', kind: 'check', label: 'להראות את הדף ל{name:mentor}, ולשאול מה חסר בו (בלוק זמן)', need: ['present:mentor'],
        effects: [{ time: 1 }, { mem: ['mentor', 'came'] }, { follow: { id: 'stand_choice', after: [1, 1] } }] },
      { id: 'trust', kind: 'other', label: 'לסמוך על המספרים כמו שהם', later: 'אולי הם נכונים. אי אפשר לדעת בלי לבדוק.', effects: [{ follow: { id: 'stand_choice', after: [1, 1] } }] },
    ], wait: 1, default: 'trust' },

  { id: 'stand_choice', kind: 'opportunity', opp: 'opp_stand', stage: 3, tone: 'neutral', feel: 'doubt', title: 'להיכנס או לא',
    cast: ['friend', 'partner'], about: ['mentor'], amounts: { stake: { var: 'stake' }, half: { var: 'stake', bp: 5000 } },
    context: 'הגיע הזמן להחליט. {name:friend} מחכה לתשובה, ומ{name:partner} כבר הגיעה טיוטה של חלוקת תפקידים.',
    variants: [
      { id: 'count', need: ['chose:stand_numbers=count'], context: 'מה שספרת בשוק: עוברים פחות אנשים ממה שכתוב בדף, אבל מי שעוצר כמעט תמיד קונה. צריך פחות סחורה ממה שתוכנן, ושלט גדול יותר.' },
      { id: 'licence', need: ['chose:stand_numbers=licence'], context: 'מה שמצאת ברישיון: דמי הדוכן עולים באמצע העונה, ואסור למכור אחרי שלוש. שני דברים שלא הופיעו בדף.' },
      { id: 'mentor', need: ['chose:stand_numbers=mentor'], context: '{name:mentor} {g.mentor:הסתכל|הסתכלה} על הדף דקה אחת: "איפה כאן השכר שלכם על השעות? ומה קורה בשישי גשום?" תשובות אין. עכשיו לפחות יש שאלות.' },
      { id: 'none', need: ['chose:stand_numbers=trust'], context: 'מידע חדש מעבר לדף אין. זה לא אומר שהדף שגוי.' },
    ],
    choices: [
      { id: 'partner', kind: 'money', label: 'להיכנס לשותפות מלאה: {amt:stake} ושני בלוקים של זמן', later: 'הכסף יכול לחזור עם רווח, לחזור בחלקו, או לא לחזור.',
        effects: [{ invest: ['stand', 'stake', 'השקעה בדוכן'] }, { time: 2 }, { rel: ['friend', 1] }, { mem: ['friend', 'partnered'] }, { mem: ['partner', 'worked_together'] }, { follow: { id: 'stand_result', after: [3, 3] } }] },
      { id: 'lend', kind: 'money', label: 'להלוות ל{name:friend} {amt:half}, בלי להיכנס לשותפות', later: 'הלוואה כזו תלויה גם בדוכן וגם ב{name:friend}.',
        effects: [{ lend: ['friend', 'half', 'הלוואה ל{name:friend} לדוכן'] }, { mem: ['friend', 'lent'] }, { follow: { id: 'stand_result', after: [3, 3] } }] },
      { id: 'hands', kind: 'time', label: 'לעזור בהקמה ובשישי הראשון, בלי כסף (בלוק זמן)',
        effects: [{ time: 1 }, { rel: ['friend', 1] }, { mem: ['friend', 'helped_time'] }, { follow: { id: 'stand_result', after: [3, 3] } }] },
      { id: 'no', kind: 'decline', label: 'לא להיכנס, ולאחל הצלחה מכל הלב', later: 'לא כל רעיון טוב הוא רעיון טוב בשבילך עכשיו.',
        effects: [{ mem: ['friend', 'declined_stand'] }, { oppEnd: 'declined' }, { follow: { id: 'stand_without_you', after: [3, 4] } }] },
    ], wait: 2, default: 'no' },

  { id: 'stand_result', kind: 'opportunity', opp: 'opp_stand', stage: 4, tone: 'neutral', feel: 'outcome', title: 'סוף העונה', cast: ['friend'],
    context: 'שלושה חודשים של ימי שישי בשוק.',
    variants: [
      { id: 'great', w: 2, mod: [['regime:boom', 2], ['chose:stand_numbers=count', 1]], rates: { ret: 14500, back: 10000 }, amounts: { thanks: 400 },
        context: 'התור לדוכן הפך לדבר קבוע. {name:friend} לא {g.friend:מפסיק|מפסיקה} לחייך, ואחרי כל ההוצאות נשאר רווח יפה.' },
      { id: 'ok', w: 4, mod: [['chose:stand_numbers=mentor', 1], ['chose:stand_numbers=licence', 1]], rates: { ret: 11500, back: 10000 }, amounts: { thanks: 200 },
        context: 'היו ימי שישי טובים והיו חלשים. בסוף העונה, אחרי כל ההוצאות, נשאר רווח קטן. אמיתי, אבל קטן.' },
      { id: 'thin', w: 3, mod: [['regime:slow', 1], ['chose:stand_numbers=trust', 1]], rates: { ret: 9000, back: 5000 },
        context: 'הדוכן כיסה את עצמו, בערך. כשמחשבים גם את דמי הדוכן שעלו באמצע העונה, חסר קצת.' },
      { id: 'loss', w: 2, mod: [['regime:slow', 2], ['chose:stand_numbers=count', -1], ['chose:stand_numbers=licence', -1]], rates: { ret: 5500, back: 5000 },
        context: 'שני ימי שישי גשומים, מקרר שהתקלקל, ועונה שנגמרה מוקדם. חלק גדול מהכסף לא חזר. {name:friend} {g.friend:מסתכל|מסתכלת} על הרצפה.' },
    ],
    choices: [
      // ---- was a full partner
      { id: 'cashout', kind: 'money', label: 'לקחת את החלק שלך, ולצאת מהשותפות', need: ['chose:stand_choice=partner'],
        effects: [{ payout: ['stand', 'ret', 'החלק שלך בדוכן'] }, { mem: ['friend', 'partnered_out'] }, { oppEnd: 'exited' }, { follow: { id: 'stand_without_you', after: [4, 6] } }] },
      { id: 'stay', kind: 'other', label: 'להישאר בשותפות לעונה הבאה', need: ['chose:stand_choice=partner'], later: 'מה שהורווח או הופסד העונה נרשם. העונה הבאה היא סיפור חדש.',
        effects: [{ dividend: ['stand', 'ret', 'רווח עונתי מהדוכן'] }, { rel: ['friend', 1] }, { flag: 'stand_continues' }, { oppEnd: 'partner' }, { follow: { id: 'stand_next_season', after: [3, 5] } }] },
      // ---- lent money
      { id: 'collect', kind: 'money', label: 'לקבל את ההלוואה בחזרה', need: ['chose:stand_choice=lend', 'variant:great,ok'],
        effects: [{ repay: ['friend', 'back', 'החזר הלוואה מ{name:friend}'] }, { trust: ['friend', 1] }, { mem: ['friend', 'repaid'] }, { oppEnd: 'lender' }, { follow: { id: 'stand_without_you', after: [4, 6] } }] },
      { id: 'collect_note', kind: 'check', label: 'לקבל, ולסכם שהלוואה נוספת, אם תהיה, תיכתב על דף', need: ['chose:stand_choice=lend', 'variant:great,ok'],
        effects: [{ repay: ['friend', 'back', 'החזר הלוואה מ{name:friend}'] }, { trust: ['friend', 1] }, { mem: ['friend', 'repaid'] }, { flag: 'loans_in_writing' }, { oppEnd: 'lender' }, { follow: { id: 'stand_without_you', after: [4, 6] } }] },
      { id: 'spread', kind: 'check', label: 'לקחת חצי עכשיו, ואת השאר כש{name:friend} {g.friend:יוכל|תוכל}', need: ['chose:stand_choice=lend', 'variant:thin,loss'],
        effects: [{ repay: ['friend', 'back', 'החזר חלקי מ{name:friend}'] }, { mem: ['friend', 'talked'] }, { oppEnd: 'lender' }, { follow: { id: 'friend_settles', after: [3, 4] } }, { follow: { id: 'stand_without_you', after: [5, 7] } }] },
      { id: 'forgive', kind: 'other', label: 'לקחת חצי, ולוותר על החצי השני', need: ['chose:stand_choice=lend', 'variant:thin,loss'],
        effects: [{ repay: ['friend', 'back', 'החזר חלקי מ{name:friend}'] }, { writeoff: 'friend' }, { rel: ['friend', 1] }, { mem: ['friend', 'forgave'] }, { oppEnd: 'lender' }, { follow: { id: 'stand_without_you', after: [4, 6] } }] },
      // ---- helped with time
      { id: 'envelope', kind: 'money', label: '{name:friend} {g.friend:דוחף|דוחפת} לך מעטפה, {amt:thanks} "על השישי הראשון". לקחת', need: ['chose:stand_choice=hands', 'variant:great,ok'],
        effects: [{ in: ['side', 'thanks', 'תודה מהדוכן'] }, { oppEnd: 'helper' }, { follow: { id: 'stand_without_you', after: [4, 6] } }] },
      { id: 'pita', kind: 'other', label: 'לסרב למעטפה, ולדרוש פיתה חינם לכל החיים', need: ['chose:stand_choice=hands', 'variant:great,ok'],
        effects: [{ rel: ['friend', 1] }, { oppEnd: 'helper' }, { follow: { id: 'stand_without_you', after: [4, 6] } }] },
      { id: 'share', kind: 'time', label: 'לוותר על המעטפה, ולבקש במקומה חלק קטן בעונה הבאה, תמורת עבודה', need: ['chose:stand_choice=hands', 'variant:great,ok'], later: 'חלק בלי השקעה הוא חלק קטן. הוא גם לא יכול להימחק.',
        effects: [{ grant: 'stand' }, { rel: ['friend', 1] }, { flag: 'stand_continues' }, { oppEnd: 'partner' }, { follow: { id: 'stand_next_season', after: [3, 5] } }] },
      { id: 'pack', kind: 'time', label: 'לבוא לעזור לפרק ולאחסן את הדוכן (בלוק זמן)', need: ['chose:stand_choice=hands', 'variant:thin,loss'],
        effects: [{ time: 1 }, { rel: ['friend', 1] }, { mem: ['friend', 'helped_time'] }, { oppEnd: 'helper' }, { follow: { id: 'stand_without_you', after: [4, 6] } }] },
      { id: 'word', kind: 'other', label: 'להגיד ל{name:friend} שלנסות זה שווה משהו, גם כשזה לא יוצא', need: ['chose:stand_choice=hands', 'variant:thin,loss'],
        effects: [{ trust: ['friend', 1] }, { oppEnd: 'helper' }, { follow: { id: 'stand_without_you', after: [4, 6] } }] },
    ], wait: 2 },

  { id: 'stand_next_season', kind: 'opportunity', opp: 'opp_stand', stage: 5, tone: 'good', feel: 'hope', title: 'עונה שנייה',
    cast: ['friend', 'partner'], assets: ['stand'], rates: { par: 10000 },
    context: 'העונה הבאה מתקרבת. {name:friend} רוצה לפתוח גם בימי שלישי. {name:partner} {g.partner:מניח|מניחה} דף אחד על השולחן: "אם ממשיכים, ממשיכים על הנייר. מי שם כמה, מי מקבל כמה, ומה קורה כשמישהו רוצה לצאת."',
    choices: [
      { id: 'formal', kind: 'check', label: 'לחתום על הסכם שותפות פשוט', later: 'מכאן זה כבר עסק קטן, עם כל מה שבא איתו. זה הפרק הבא.',
        effects: [{ flag: 'stand_formal' }, { trust: ['partner', 1] }, { mem: ['partner', 'worked_together'] }] },
      { id: 'silent', kind: 'other', label: 'להישאר בפנים עם הכסף, ועם פחות ימי שישי בשוק', effects: [{ flag: 'stand_silent' }] },
      { id: 'sell', kind: 'money', label: 'למכור את החלק שלך ל{name:partner}, לפי מה שנשאר מההשקעה', need: ['staked:stand>=1'], later: 'הכסף חוזר אליך. מה שהדוכן ירוויח מכאן כבר לא שלך.',
        effects: [{ payout: ['stand', 'par', 'מכירת החלק בדוכן'] }, { flag: 'stand_sold' }, { mem: ['friend', 'partnered_out'] }] },
    ], wait: 2, default: 'silent' },

  { id: 'stand_without_you', kind: 'opportunity', opp: 'opp_stand', stage: 5, tone: 'good', feel: 'trust', title: 'שקית פיתות', cast: ['friend'],
    context: 'כמה חודשים אחרי. {name:friend} {g.friend:קופץ|קופצת} לבקר עם שקית פיתות.',
    variants: [
      { id: 'well', w: 3, context: '"הדוכן רץ. לא התעשרנו, אבל הוא רץ." מה שהיה ביניכם בהתחלה, לטוב ולרע, לא נשכח, ועכשיו כבר מדברים עליו בלי להתחשבן.' },
      { id: 'soso', w: 2, context: '"סגרנו את הדוכן בסוף העונה. למדתי המון, בעיקר על מקררים." זה נאמר בצחוק, והצחוק אמיתי.' },
    ],
    choices: [
      { id: 'glad', kind: 'other', label: 'לשמוח {g.friend:איתו|איתה}, ולאכול את הפיתה', effects: [{ rel: ['friend', 1] }] },
      { id: 'door', kind: 'time', label: 'לשאול אם יש מקום לעוד זוג ידיים בעונה הבאה', need: ['variant:well'], effects: [{ flag: 'stand_door_open' }, { trust: ['friend', 1] }] },
      { id: 'lesson', kind: 'check', label: 'לשאול מה היה נעשה אחרת, אילו התחילו היום', effects: [{ trust: ['friend', 1] }, { flag: 'stand_lessons' }] },
    ], wait: 1, default: 'glad' },
]);
