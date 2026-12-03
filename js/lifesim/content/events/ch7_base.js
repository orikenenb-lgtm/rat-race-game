// מסלול חיים — chapter 7 ("בית") base events. DATA ONLY: no logic, no imports. Format: see ch1_base.js, ch3_base.js, ch4_base.js.
// The theme is one: a long debt against a roof, and the choice between paying rent and paying a bank. The cards are the people and the moments around it — an open house with the
// realtor, the meeting at the bank (three tracks on one page), a family that offers help and wants something back, a neighbour's meeting, a defect that was not in the brochure,
// a letter that says the prime went up, a friend who asks for a signature, the partner of chapter 4 who knows what a bank sees — and the home itself is decided on the board
// (sim/home.js): a card never prints a price, a rate or a payment, and never promises what an apartment will be worth. A card can ask for a viewing, an inspection, the written
// decision to keep renting, or what to do with a repair — through `hom` effects (story contract v1.5: ctx.home); a purchase, a refinancing and a sale are board decisions only.
// No choice is the right one: keeping renting is a real choice, a fixed rate is not "safer" and a prime-linked one is not "riskier" in the card's voice.
// Every card is gated by `chapter>=7`. Labels ≤ 40 characters. No illness, death or accident; no family described by its poverty.
export const CH7_BASE = Object.freeze([
  // ---------------------------------------------------------------- the viewing
  { id: 'c7_open_house', kind: 'story', base: true, tone: 'neutral', feel: 'hope', title: 'בית פתוח',
    when: { need: ['chapter>=7', '!hom:own', '!hom:viewed'] }, max: 2, weight: 14, cast: [], amounts: {},
    context: 'שלט צהוב על הגדר: "בית פתוח, היום עד שש". המתווכת מחכה בכניסה עם קלסר ירוק, ומציגה את הדירה כאילו זו הפעם הראשונה שהיא רואה אותה. "ארבעה חדרים, קומה שלישית, שכנים שקטים. שום הבטחה חוץ ממה שכתוב בדף. {g:תסתכל|תסתכלי} כמה שצריך."',
    choices: [
      { id: 'look', kind: 'check', label: 'להסתובב בדירה ולבדוק ברז, חלון וקיר', later: 'שעה בדירה. הדירה שבלוח היא הדירה הזאת, עם כל המספרים שלה.',
        effects: [{ hom: ['view'] }, { time: 1 }, { flag: 'hom_viewed' }, { follow: { id: 'c7_after_view', after: [1, 1] } }] },
      { id: 'costs', kind: 'check', label: 'לשאול על ועד הבית, ארנונה ותיקונים', later: 'לא נעים לשאול, וזה בדיוק מה שקובע כמה הבית עולה בחודש.',
        effects: [{ hom: ['view'] }, { time: 1 }, { flag: 'hom_viewed' }, { flag: 'hom_asked_costs' }, { follow: { id: 'c7_after_view', after: [1, 1] } }] },
      { id: 'leave', kind: 'other', label: 'להשאיר פרטים ולחזור הביתה', later: 'אפשר לחזור. הדירות לא נעלמות, וגם לא מחכות.', effects: [{ flag: 'hom_left_details' }] },
    ], wait: 1, default: 'leave' },

  { id: 'c7_bank_adviser', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'דף אחד בבנק',
    when: { need: ['chapter>=7', '!hom:own', 'hom:viewed', '!flag:hom_bank'] }, weight: 8, cast: [],
    context: 'בבנק מחכה דף אחד על השולחן. "שלושה מסלולים," אומר היועץ ומצביע. "בפריים, התשלום נקבע לפי הפריים של היום ועוד תוספת קבועה ("פריים ועוד X%"), והוא זז כשהפריים זז. בקבועה, התנאי נקבע היום ולא זז, ומתחילים גבוה יותר. בצמודה למדד מתחילים נמוך, והקרן עולה עם המחירים." "אני לא אגיד {g:לך|לך} מה לקחת. אני אגיד מה כל אחד עושה להחזר כשמשהו משתנה."',
    choices: [
      { id: 'sheet', kind: 'check', label: 'לבקש את המספרים של שלושת המסלולים', later: 'שעה של שאלות. אותם מספרים נמצאים גם בלוח, ליד הדירה.', effects: [{ time: 1 }, { flag: 'hom_bank' }, { flag: 'hom_tracks_seen' }] },
      { id: 'rise', kind: 'check', label: 'לשאול מה קורה להחזר אם הפריים עולה', later: 'התשובה היא מספר, והוא כתוב גם בלוח. כדאי לקרוא אותו לפני החתימה ולא אחריה.', effects: [{ time: 1 }, { flag: 'hom_bank' }, { flag: 'hom_tracks_seen' }, { flag: 'hom_asked_rise' }] },
      { id: 'first', kind: 'other', label: 'לקחת את ההצעה הראשונה ולהתקדם', later: 'הצעה ראשונה אינה בהכרח רעה. היא רק הצעה אחת.', effects: [{ flag: 'hom_bank' }] },
    ], wait: 1, default: 'first' },

  { id: 'c7_lawyer_sheet', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'מס רכישה, בדף אחד',
    when: { need: ['chapter>=7', '!hom:own', 'hom:viewed', '!flag:hom_lawyer'] }, weight: 4, cast: [],
    context: 'עורך דין שהמתווכת המליצה עליו שולח דף: "מס רכישה: לדירה ראשונה ויחידה יש הקלה, ומי שיש לו כבר נכס להשכרה משלם יותר. שכר הטרחה: אחוז אחד מהמחיר. אני בודק את החוזה, לא את הדירה: את הדירה בודק מהנדס."',
    choices: [
      { id: 'rental', kind: 'check', label: 'לשאול מה משתנה אם יש לי נכס להשכרה', need: ['asset:*'], later: 'אותו דף, שורה אחרת: ההון העצמי שהבנק מבקש גדל, והמס גם.', effects: [{ time: 1 }, { flag: 'hom_lawyer' }] },
      { id: 'second', kind: 'check', label: 'לבקש הצעת מחיר גם מעורך דין אחר', later: 'שני דפים על השולחן. גם זה חלק מהעלות של בית: כמה אנשים משלמים להם.', effects: [{ time: 1 }, { flag: 'hom_lawyer' }] },
      { id: 'sign', kind: 'other', label: 'להסכים להצעה כמו שהיא', effects: [{ flag: 'hom_lawyer' }] },
    ], wait: 1, default: 'sign' },

  { id: 'c7_mentor_decide', kind: 'story', base: true, tone: 'neutral', feel: 'trust', title: 'שלוש שורות',
    when: { need: ['chapter>=7', 'present:mentor', 'rel:mentor>=1', 'hom:viewed', '!hom:own', '!hom:decided'] }, weight: 9, cast: ['mentor'],
    context: '{name:mentor} {g.mentor:שומע|שומעת} שיש דירה על השולחן. "אני לא {g.mentor:אגיד|אגיד} {g:לך|לך} לקנות, וגם לא להמשיך לשכור. אני {g.mentor:אבקש|אבקש} שלוש שורות בכתב: כמה זה עולה בחודש, כמה כסף נשאר בחשבון אחרי, ומה קורה אם משהו משתנה. מי שכותב את זה, בדרך כלל כבר יודע מה לעשות."',
    choices: [
      { id: 'rent', kind: 'check', label: 'לכתוב, ולהחליט להמשיך לשכור', later: 'ההחלטה נרשמת, עם המספרים של הדירה שבלוח. אפשר לחזור אליה בכל חודש.', effects: [{ time: 1 }, { hom: ['rent'] }, { trust: ['mentor', 1] }, { mem: ['mentor', 'asked_advice'] }] },
      { id: 'board', kind: 'check', label: 'לכתוב, ולחזור ללוח עם השורות', later: 'השורות שלך. ההחלטה האחרונה, והחתימה, נעשות בלוח.', effects: [{ time: 1 }, { trust: ['mentor', 1] }, { mem: ['mentor', 'asked_advice'] }, { flag: 'hom_wrote' }] },
      { id: 'later', kind: 'postpone', label: 'להגיד שעוד לא {g:מוכן|מוכנה}', later: '{name:mentor} {g.mentor:ימתין|תמתין}. השאלה לא נעלמת.', effects: [{ mem: ['mentor', 'ignored_advice'] }] },
    ], wait: 1, default: 'later' },

  { id: 'c7_second_view', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'עד מחר',
    when: { need: ['chapter>=7', 'hom:viewed', '!hom:own', '!hom:decided', '!flag:hom_second'], notWithin: { self: 8 } }, weight: 7, cast: [], amounts: { engineer: 1400 },
    context: 'המתווכת מתקשרת בשש בערב: "יש עוד זוג שמסתכל על הדירה, ואצלם זה מהר. זו רק הערה. אם {g:תרצה|תרצי} עוד סיבוב, מחר בבוקר." מאחוריה שומעים מפתחות על שולחן, ומישהו שמחכה לתור.',
    choices: [
      { id: 'engineer', kind: 'money', label: 'להזמין מהנדס לפני שמחליטים', need: ['cash>=3000'], later: 'הבדיקה עולה {amt:engineer}. ליקוי שנמצא לפני הקנייה יורד מהמחיר ולא יוצא אחרי.', effects: [{ hom: ['inspect'] }, { flag: 'hom_second' }, { time: 1 }] },
      { id: 'round', kind: 'time', label: 'לבוא מחר בבוקר לעוד סיבוב', later: 'שעה בדירה, בשעה אחרת של היום. אחרת ממה שנראה בערב.', effects: [{ time: 1 }, { flag: 'hom_second' }] },
      { id: 'slow', kind: 'other', label: 'להגיד שלא ממהרים', later: 'זה לא יוריד מחיר, וגם לא יעלה אותו. לדירה יש קצב משלה.', effects: [{ flag: 'hom_second' }] },
    ], wait: 1, default: 'slow' },

  // ---------------------------------------------------------------- family, friend, partner
  { id: 'c7_family_help', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'עזרה, ובצדה משפט',
    when: { need: ['chapter>=7', '!hom:own', 'hom:viewed', 'present:family', '!flag:hom_family'] }, weight: 6, cast: ['family'], amounts: { help: 15000 },
    context: '{name:family} {g.family:מזמין|מזמינה} אותך לארוחה, ואחרי הקפה {g.family:מניח|מניחה} מעטפה על השולחן. "זו לא הלוואה, זה לדירה, אם {g:תקנה|תקני}. רק דבר אחד: אנחנו רוצים שזה יהיה בעיר, קרוב, ושנהיה חלק מהשיחה על איזו שכונה." אין בקול שום לחץ. יש בו משהו שמחכה לתשובה.',
    choices: [
      { id: 'take', kind: 'other', label: 'לקבל, ולהסכים על מה שביקשו', later: '{amt:help} נכנסים לחשבון. מה שביקשו הוא על השכונה ועל השיחה, ובשנה הבאה זה יכול להיראות גדול מכפי שזה נראה הערב.',
        effects: [{ in: ['family', 'help', 'עזרה מהמשפחה לדירה'] }, { mem: ['family', 'helped_money'] }, { flag: 'hom_family' }, { flag: 'hom_family_strings' }, { follow: { id: 'c7_family_strings', after: [2, 4] } }] },
      { id: 'clear', kind: 'other', label: 'לקבל, ולהגיד שההחלטה נשארת שלך', later: 'פחות נעים הערב. יותר ברור בשנה הבאה.',
        effects: [{ in: ['family', 'help', 'עזרה מהמשפחה לדירה'] }, { mem: ['family', 'helped_money'] }, { flag: 'hom_family' }, { flag: 'hom_family_clear' }] },
      { id: 'thanks', kind: 'decline', label: 'להודות ולהגיד שזה יסתדר בלי', later: 'ההצעה נאמרה, וזה גם משהו שנשאר.', effects: [{ mem: ['family', 'declined_help'] }, { flag: 'hom_family' }] },
    ], wait: 1, default: 'thanks' },

  { id: 'c7_friend_guarantor', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'עוד חתימה',
    when: { need: ['chapter>=7', 'rel:friend>=1', 'present:friend', '!flag:hom_guar7'] }, weight: 3, cast: ['friend'],
    context: '{name:friend} {g.friend:חותם|חותמת} על דירה חדשה, ובעל הדירה שוב מבקש ערב.',
    variants: [
      { id: 'again', need: ['flag:guarantor|mem:friend:guaranteed'], context: '{name:friend} {g.friend:חותם|חותמת} על דירה חדשה, ובעל הדירה שוב מבקש ערב. "פעם שעברה הכול הלך חלק. אני לא {g.friend:מבקש|מבקשת} כל שנה. רק כשעוברים."' },
      { id: 'retry', need: ['mem:friend:declined', '!flag:guarantor'], context: '{name:friend} {g.friend:חותם|חותמת} על דירה חדשה, ובעל הדירה מבקש ערב. "פעם שעברה נאמר לא, וזה היה ברור. הפעם זה אחרת: יש הסכמה לתקרה."' },
      { id: 'plain', need: ['!flag:guarantor', '!mem:friend:declined'], context: '{name:friend} {g.friend:חותם|חותמת} על דירה חדשה, ובעל הדירה מבקש ערב. "זו רק חתימה. אני תמיד {g.friend:משלם|משלמת} בזמן, ואת הבית עצמו {g:אתה|את} מכיר."' },
    ],
    choices: [
      { id: 'capped', kind: 'check', label: 'לחתום, עם תקרה בסכום ובזמן', later: 'ערב משלם רק אם השוכר לא משלם, ואז עד התקרה שכתובה. הסיכון קטן יותר, לא נעלם.',
        effects: [{ trust: ['friend', 1] }, { rel: ['friend', 1] }, { time: 1 }, { flag: 'guarantor' }, { flag: 'guarantee_capped' }, { flag: 'hom_guar7' }, { mem: ['friend', 'guaranteed'] },
          { follow: { id: 'c2_guarantee_called', after: [4, 8], chanceBp: 2500, else: { id: 'c2_guarantee_quiet', after: [9, 12] } } }] },
      { id: 'plain', kind: 'other', label: 'לחתום כמו שזה כתוב', later: 'חתימה אחת, בלי תקרה. אותו הסדר כמו תמיד: רק אם צריך.',
        effects: [{ trust: ['friend', 1] }, { rel: ['friend', 1] }, { flag: 'guarantor' }, { flag: 'hom_guar7' }, { mem: ['friend', 'guaranteed'] },
          { follow: { id: 'c2_guarantee_called', after: [4, 8], chanceBp: 2500, else: { id: 'c2_guarantee_quiet', after: [9, 12] } } }] },
      { id: 'other', kind: 'time', label: 'לעזור לחפש פתרון אחר', later: 'פיקדון גדול יותר, או ערב מישהו אחר. יש דרכים, והן לוקחות זמן.', effects: [{ time: 1 }, { flag: 'hom_guar7' }, { mem: ['friend', 'helped_time'] }] },
      { id: 'no', kind: 'decline', label: 'להגיד שערבות זה לא משהו שאני עושה', later: 'כלל ברור, לכולם. {name:friend} {g.friend:יצטרך|תצטרך} רגע לעכל.', effects: [{ flag: 'hom_guar7' }, { mem: ['friend', 'declined'] }] },
    ], wait: 1, default: 'no' },

  { id: 'c7_partner_news', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'מה הבנק רואה',
    when: { need: ['chapter>=7', 'present:partner', 'met:partner', 'hom:viewed|hom:own', '!flag:hom_partner'] }, weight: 4, cast: ['partner'],
    context: '{name:partner} {g.partner:שמע|שמעה} ש{g:אתה מסתכל|את מסתכלת} על דירה. "לפני שחותמים משהו עם בנק: הבנק לא מבדיל בין הכסף שלך ובין החלק שלך בעסק. מה שחייבים לו, חייבים גם בחודש שהעסק חלש. זה נאמר כי אנחנו שותפים, לא מתוך ספק."',
    choices: [
      { id: 'books', kind: 'check', label: 'להראות לו את דף ההוצאות החודשי', later: 'שעה של מספרים. {name:partner} לא {g.partner:ישפוט|תשפוט}: {g.partner:הוא רק יראה|היא רק תראה} מה נשאר.', effects: [{ time: 1 }, { trust: ['partner', 1] }, { mem: ['partner', 'showed_books'] }, { flag: 'hom_partner' }] },
      { id: 'apart', kind: 'other', label: 'להגיד שהבית והעסק הם שני עניינים', later: 'נכון עד הרגע שהחשבון אחד. {name:partner} {g.partner:יקשיב|תקשיב}, ו{g.partner:יזכור|תזכור}.', effects: [{ mem: ['partner', 'kept_distance'] }, { flag: 'hom_partner' }] },
      { id: 'thanks', kind: 'other', label: 'להודות על ההערה ולהמשיך', effects: [{ flag: 'hom_partner' }] },
    ], wait: 1, default: 'thanks' },

  // ---------------------------------------------------------------- after the signature
  { id: 'c7_move_in', kind: 'story', base: true, tone: 'good', feel: 'joy', title: 'מפתחות',
    when: { need: ['chapter>=7', 'hom:own', 'homeMonths<=1', 'present:family', '!flag:hom_movein'] }, weight: 40, cast: ['family'], amounts: { pizza: 180, basics: 2400 },
    context: 'המפתחות ביד. הדירה ריקה, והקולות חוזרים מהקירות. {name:family} {g.family:מגיע|מגיעה} עם שקית ונעמד בפתח, כמו אורח. אף אחד לא יודע מה קודם: ארגזים, או לשבת על הרצפה ולהסתכל.',
    choices: [
      { id: 'pizza', kind: 'money', label: 'לפרוק ארגזים, ולהזמין פיצה', later: 'ערב ראשון עם קרטונים וארוחה על הרצפה ({amt:pizza}). הדירה מקבלת ריח.', effects: [{ out: ['home', 'pizza', 'ערב ראשון בדירה'] }, { rel: ['family', 1] }, { flag: 'hom_movein' }] },
      { id: 'basics', kind: 'money', label: 'לקנות קודם מיטה ושולחן, ורק אותם', later: 'מה שחייבים ({amt:basics}) ולא יותר. השאר יבוא כשיהיה ברור מה חסר.', effects: [{ out: ['home', 'basics', 'מיטה ושולחן לדירה'] }, { flag: 'hom_movein' }, { flag: 'hom_slow' }] },
      { id: 'slow', kind: 'other', label: 'להתחיל במה שיש, ולהוסיף לאט', later: 'חודשיים עם ארגזים שנהפכים לרהיטים. זה לא יפה, וזה לא עולה.', effects: [{ flag: 'hom_movein' }, { flag: 'hom_slow' }] },
    ], wait: 1, default: 'slow' },

  { id: 'c7_neighbours', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'אסיפת דיירים',
    when: { need: ['chapter>=7', 'hom:own', 'homeMonths>=2'], notWithin: { self: 14 } }, max: 2, weight: 8, cast: [], amounts: { fee: 900 },
    context: 'בלוח המודעות בכניסה: "אסיפת דיירים, יום ג׳, 20:00. על סדר היום: צביעת חדר המדרגות ותיקון השער." השכן מקומה שנייה הוסיף בכתב יד: "מי שלא בא, מקבל את מה שהוחלט."',
    choices: [
      { id: 'come', kind: 'time', label: 'ללכת לאסיפה ולהצביע', later: 'שעתיים בערב. גם מי שרוצה לשלם פחות יכול להגיד למה.', effects: [{ time: 1 }, { flag: 'hom_committee' }, { follow: { id: 'c7_committee_after', after: [2, 3] } }] },
      { id: 'pay', kind: 'money', label: 'לשלם את החלק, בלי להגיע', later: 'החלק שלך ({amt:fee}) לוועד. מה שהוחלט בלי הקול שלך יהיה מה שנצבע.', effects: [{ out: ['home', 'fee', 'חלק בצביעת חדר המדרגות'] }, { flag: 'hom_committee_paid' }] },
      { id: 'ask', kind: 'other', label: 'לשלוח הודעה ולבקש פירוט של העלויות', later: 'פירוט של חשבון הוא לא ויכוח. ויש מי שיזכור שביקשת.', effects: [{ flag: 'hom_committee_asked' }, { follow: { id: 'c7_committee_after', after: [2, 3] } }] },
    ], wait: 1, default: 'ask' },

  { id: 'c7_defect', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'כתם על הקיר',
    when: { need: ['chapter>=7', 'hom:defect', '!flag:hom_defect_seen'] }, weight: 40, cast: [],
    context: 'בפינת החדר, מעל הארון, כתם כהה על הקיר. בעל המקצוע מקיש עליו באצבע: "לחות. זה לא יצטמצם, אבל זה גם לא ייעלם מעצמו. עוד חודש-חודשיים זה יגיע לצבע." על זה לא נאמר שום דבר בבית הפתוח. כמה זה עולה, כתוב בכרטיס "הבית" בלוח.',
    choices: [
      { id: 'fix', kind: 'money', label: 'לתקן עכשיו, לפי ההצעה הראשונה', need: ['cashMonths>=1'], later: 'ההצעה הראשונה, בלי מרדף. הקיר נסגר וזה נגמר.', effects: [{ hom: ['repair'] }, { flag: 'hom_defect_seen' }, { flag: 'hom_fixed' }, { follow: { id: 'c7_defect_after', after: [2, 3] } }] },
      { id: 'quotes', kind: 'check', label: 'לקבל הצעת מחיר שנייה', later: 'שיחה נוספת וסיור נוסף. ההצעה הנמוכה יותר יורדת בעשרה אחוזים, והעבודה מגיעה ביום החיובים הבא.', effects: [{ hom: ['quotes'] }, { time: 1 }, { flag: 'hom_defect_seen' }, { flag: 'hom_fixed' }, { follow: { id: 'c7_defect_after', after: [2, 3] } }] },
      { id: 'wait', kind: 'postpone', label: 'לחכות ולראות אם זה מתפשט', later: 'תיקון שמחכה שלושה חודשים עולה שלושים אחוז יותר. הקיר לא מחכה בשביל זה.', effects: [{ hom: ['leave'] }, { flag: 'hom_defect_seen' }, { flag: 'hom_left_defect' }, { follow: { id: 'c7_defect_after', after: [3, 4] } }] },
    ], wait: 1, default: 'quotes' },

  { id: 'c7_rate_letter', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'מכתב מהבנק',
    when: { need: ['chapter>=7', 'hom:rise'], notWithin: { self: 12 } }, max: 2, weight: 40, cast: [],
    context: 'מכתב מהבנק, שורה ראשונה מודגשת: "בעקבות עליית הפריים, ההחזר החודשי על המשכנתה (מסלול הפריים) התעדכן." אין בו שום דבר שלא היה כתוב בחוזה. רק שעכשיו זה נוגע בחשבון.',
    choices: [
      { id: 'read', kind: 'check', label: 'לעבור על המספרים ולחשב את החודש הבא', later: 'שעה עם הדף. ההחזר החדש והמסלולים האחרים כתובים בכרטיס "הבית" בלוח.', effects: [{ time: 1 }, { flag: 'hom_rate_seen' }] },
      { id: 'refi', kind: 'check', label: 'לבקש מהבנק לבדוק מחזור', later: 'בנק לא ממהר להציע מחזור. אבל אפשר לבקש, והדף יחכה בלוח.', effects: [{ time: 1 }, { flag: 'hom_rate_seen' }, { follow: { id: 'c7_refi_offer', after: [1, 2] } }] },
      { id: 'wait', kind: 'postpone', label: 'לחכות לחודש הבא ולראות', later: 'הפריים זז לפעמים חזרה, ולפעמים לא.', effects: [{ flag: 'hom_rate_seen' }] },
    ], wait: 1, default: 'wait' },

  { id: 'c7_cushion', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'חשבון רזה',
    when: { need: ['chapter>=7', 'hom:own', 'homeMonths>=1', 'cashMonths<=2'], notWithin: { self: 10 } }, max: 2, weight: 9, cast: [],
    context: 'ההחזר נכנס לסדר החודשי, והחשבון נראה אחרת: בסוף החודש נשארו חודשיים של הוצאות, לא יותר. הכול משולם. אבל כל חשבון שלא היה צפוי נראה עכשיו בגודל כפול, וכרית ביטחון שהייתה פעם בחשבון היא היום מטרה.',
    choices: [
      { id: 'pause', kind: 'other', label: 'להוריד הוצאות כמה חודשים', later: 'פחות מסעדות ופחות קניות. כרית ביטחון גדלה בלי שמישהו שם לב.', effects: [{ flag: 'hom_cushion_first' }] },
      { id: 'ask', kind: 'check', label: 'לברר אם יש בעבודה עוד שעות', later: 'שיחה אחת. תשובה, אולי, בשבוע הבא.', effects: [{ time: 1 }, { flag: 'hom_cushion_first' }] },
      { id: 'same', kind: 'other', label: 'להמשיך כרגיל', later: 'ככה זה עובד אם שום דבר לא קורה. חשבון אחד לא צפוי, והסיפור משתנה.', effects: [] },
    ], wait: 1, default: 'same' },

  { id: 'c7_year_home', kind: 'story', base: true, tone: 'good', feel: 'joy', title: 'שנה בבית',
    when: { need: ['chapter>=7', 'hom:own', 'homeMonths>=12', '!flag:hom_year'] }, weight: 9, cast: [], amounts: { cake: 140 },
    context: 'שנה מאז המפתחות. אחרי שנה שולחן המטבח כבר במקומו, והארון בחדר ההוא נסגר סוף סוף. שכנה מקומה שנייה משאירה על הדלת צנצנת ריבה עם פתק: "ברוכים הנשארים".',
    choices: [
      { id: 'cake', kind: 'money', label: 'להזמין את השכנים לעוגה', later: 'עוגה ({amt:cake}) וכמה אנשים מהבניין שלא ידעו שם אחד של השני.', effects: [{ out: ['social', 'cake', 'עוגה לשכנים'] }, { flag: 'hom_year' }] },
      { id: 'note', kind: 'other', label: 'להשאיר פתק תודה על הדלת שלה', later: 'פתק קטן. זה כל מה שצריך.', effects: [{ flag: 'hom_year' }] },
    ], wait: 1, default: 'note' },
]);
