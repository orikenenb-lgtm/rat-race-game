// מסלול חיים — chapter 15 ("שוק גדול") base events. DATA ONLY: no logic, no imports. Format: see ch1_base.js, ch14_base.js.
// The theme is one: growth with other people's money. A trip to see the market, three ways to pay for a step (the account, a bank, an investor), an investor's pitch and the sheet of terms it brings, a mentor on what a bank actually measures,
// a distributor's exclusive offer, a demand letter from a lawyer abroad, a partner who asks what a new share does to the old ones, an employee who asks for stock options, a letter from the bank, a dollar that moved, a cushion for the lawyers.
// The tools themselves are on the board (sim/scale.js): a card never prints a price, a rate or a date, never promises what a market, a loan, an investor or a distributor will bring, and never says what the right thing to do is. A card can set the legal
// reserve, answer a claim or turn an investor away (`sc` effects, story contract v1.12: ctx.sc) and says in plain words what each one is. The investor, the lawyer and the distributor are ordinary people at ordinary companies: no real brand, no word about a country's people.
// Every card is gated by `chapter>=15`. Labels ≤ 40 characters. No illness, death or accident; no family described by its poverty. Laws are told "as it usually goes" and are a game assumption. No card here is `hard`.
export const CH15_BASE = Object.freeze([
  // ---------------------------------------------------------------- before the first step
  { id: 'c15_ny_trip', kind: 'story', base: true, tone: 'neutral', feel: 'hope', title: 'שבוע בניו יורק',
    when: { need: ['chapter>=15', 'sc:noarm', '!flag:sc_trip'] }, weight: 36, cast: [], amounts: {},
    context: 'שבוע של פגישות בניו יורק: מחסנים, משרדים קטנים, מפיצים שמוכנים לשמוע. השוק גדול מכל מה שהכרת עד עכשיו, והמחירים בדולרים. כל אחד שנפגשים איתו אומר ביטחון שיש מקום לעוד מוצר אחד. אף אחד לא אומר כמה זה יעלה, וזה לא סוד: מי שרוצה לדעת צריך לשאול.',
    choices: [
      { id: 'meet', kind: 'check', label: 'לשבת עם שלושה מפיצים ולשאול שאלות', later: 'שלוש שיחות, ושלוש תשובות שמתחילות באותו משפט: "הכול תלוי כמה מוכנים להתחייב". אחד מהם מציע מחיר נעים, וגם שואל כמה זמן ההסכם יחזיק.', effects: [{ time: 2 }, { energy: -1 }, { flag: 'sc_trip' }, { follow: { id: 'c15_after_trip', after: [2, 3] } }] },
      { id: 'walk', kind: 'other', label: 'להסתובב בשוק ולראות מה נמכר', later: 'ימים של הליכה בין חנויות. המדפים מלאים ושונים, והמחירים בולטים: אותו מוצר, פעמיים ושלוש משלנו. מה שלא רואים מהחלון הוא כמה עולה להגיע למדף.', effects: [{ time: 2 }, { flag: 'sc_trip' }, { follow: { id: 'c15_after_trip', after: [2, 3] } }] },
      { id: 'video', kind: 'postpone', label: 'לעשות שיחות וידאו מהבית', later: 'כמה שיחות באנגלית בשעות מוזרות, בלי טיסה ובלי מלון. עושים כך גם מרחוק, אבל פחות רואים את המחסן ואת האנשים.', effects: [{ time: 1 }, { flag: 'sc_trip' }] },
    ], wait: 1, default: 'video' },

  { id: 'c15_three_ways', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'שלוש דרכים לצמוח',
    when: { need: ['chapter>=15', 'sc:noarm', 'flag:sc_trip', '!flag:sc_ways'] }, weight: 30, cast: [], amounts: {},
    context: 'על דף אחד יושבות שלוש דרכים להגיע לשוק גדול. מהחשבון: לאט, בלי חוב ובלי מי שמחליט יחד איתך. מהבנק: מהר יותר, עם החזרים חודשיים ועם בדיקות. ממשקיע: בלי תשלום חודשי, אבל חלק מהרווח הולך אליו, ולמשקיע יש מה להגיד. לכל דרך מחיר, ואף אחת לא מסומנת כמומלצת.',
    choices: [
      { id: 'board', kind: 'check', label: 'לפתוח את הכרטיס "שוק גדול"', later: 'שם רואים לכל דרך את מה שיוצא מהחשבון עכשיו, מה נשאר חייב, ומה כתוב בתנאים. אין שם המלצה, רק מספרים.', effects: [{ time: 1 }, { flag: 'sc_ways' }] },
      { id: 'columns', kind: 'check', label: 'לכתוב עמודה לכל דרך', later: 'שלוש עמודות: מה משלמים עכשיו, מה משלמים כל חודש, ומה קורה כשהחודש חלש. בשורה האחרונה כל עמודה נראית אחרת.', effects: [{ time: 1 }, { flag: 'sc_ways' }, { follow: { id: 'c15_after_trip', after: [2, 3] } }] },
      { id: 'later', kind: 'postpone', label: 'להשאיר את זה לשבוע הבא', later: 'הדף נשאר על השולחן. הוא לא הולך לשום מקום, והשוק גם לא.', effects: [{ flag: 'sc_ways' }] },
    ], wait: 1, default: 'later' },

  { id: 'c15_mentor_covenants', kind: 'story', base: true, tone: 'neutral', feel: 'trust', title: 'מה הבנק באמת בודק',
    when: { need: ['chapter>=15', 'sc:arm|flag:sc_ways', 'present:mentor', 'rel:mentor>=1', '!flag:sc_ment'] }, weight: 18, cast: ['mentor'],
    context: '{name:mentor} {g.mentor:מצביע|מצביעה} על דף ההלוואה. "בהלוואה כזאת יש שני מספרים שבודקים כל שלושה חודשים: האם הרווח של הרבעון מכסה את התשלומים, והאם נשאר בחשבון כסף. קוראים לזה קובננטים. לא מדברים עליהם בשיחה הנעימה, וכתובים בעמוד ארבע." בדיקה שנכשלת היא אזהרה. שתיים ברצף, והבנק יכול להעלות את התשלום החודשי או לדרוש הכול מיד.',
    choices: [
      { id: 'cost', kind: 'check', label: 'לשאול מה קורה בחודש חלש', later: 'חודש חלש נכנס לרבעון כולו. {name:mentor} {g.mentor:מצייר|מציירת} שלושה חודשים, אחד מהם נמוך: "הבדיקה לא מחכה לחודש הטוב. היא מסתכלת על כל שלושת החודשים יחד."', effects: [{ time: 1 }, { trust: ['mentor', 1] }, { flag: 'sc_ment' }] },
      { id: 'read', kind: 'check', label: 'לקרוא יחד את עמוד ארבע', later: 'עשרים דקות על ארבע שורות. המילה "יכול" מופיעה פעמיים, ופירושה שהבנק לא חייב, אבל גם לא מתחייב לא לעשות.', effects: [{ time: 1 }, { trust: ['mentor', 1] }, { flag: 'sc_ment' }] },
      { id: 'own', kind: 'other', label: 'להגיד שההחלטה שלך', later: '{name:mentor} {g.mentor:מהנהן|מהנהנת}. "בסדר. אם {g:תרצה|תרצי} לעבור על זה, אני כאן."', effects: [{ mem: ['mentor', 'ignored_advice'] }, { flag: 'sc_ment' }] },
    ], wait: 1, default: 'own' },

  // ---------------------------------------------------------------- the investor
  { id: 'c15_investor_pitch', kind: 'story', base: true, tone: 'neutral', feel: 'hope', title: 'משקיע שרוצה להצטרף',
    when: { need: ['chapter>=15', 'sc:invoffer', '!flag:sc_pitch'] }, weight: 40, cast: [], amounts: {},
    context: 'משקיע מתקשר ומציע להצטרף: הוא ישים חצי מהסכום של השלב הבא, ויקבל חלק מהפעילות. הוא מדבר על קשרים ועל ניסיון, וגם אומר בפשטות שהוא לא עושה את זה בחינם: חלק מכל חודש טוב הולך אליו, כל עוד החלק שלו קיים. מה שלא נאמר בטלפון כתוב בהסכם.',
    choices: [
      { id: 'board', kind: 'check', label: 'לפתוח את הכרטיס ולקרוא את התנאים', later: 'שם כתוב בכמה מחשבים את הפעילות, איזה חלק הוא מבקש, ומה קורה בסוף. שום דבר בכרטיס לא מסומן כמומלץ.', effects: [{ time: 1 }, { flag: 'sc_pitch' }, { follow: { id: 'c15_after_pitch', after: [2, 3] } }] },
      { id: 'terms', kind: 'check', label: 'לבקש טיוטה של התנאים בכתב', later: 'הטיוטה מגיעה בתוך יומיים: שלושה עמודים של מילים רגילות, ובאמצע שלוש שורות שכדאי לקרוא פעמיים.', effects: [{ time: 2 }, { flag: 'sc_pitch' }, { follow: { id: 'c15_after_pitch', after: [2, 3] } }] },
      { id: 'no', kind: 'decline', label: 'להודות ולדחות את ההצעה', later: 'תשובה מנומסת. משקיע אחר, או אותו אחד, יחזור כשיהיה עניין. ההצעה הבאה מגיעה בעוד חודשיים.', effects: [{ flag: 'sc_pitch' }, { sc: ['skipinv'] }] },
    ], wait: 1, default: 'board' },

  { id: 'c15_term_sheet', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'שלוש שורות בטיוטה',
    when: { need: ['chapter>=15', 'flag:sc_pitch', 'sc:invoffer|sc:inv', '!flag:sc_terms'] }, weight: 34, cast: [], amounts: {},
    context: 'בטיוטה יושבות שלוש שורות שקובעות יותר מכל השאר. הראשונה: מושב בדירקטוריון, והמשמעות שחוב חדש ומפיץ בלעדי צריכים את האישור שלו. השנייה: העדפת נזילות. אם הפעילות נמכרת, המשקיע מקבל קודם בחזרה את מה ששילם, או את החלק שלו, מה שגבוה יותר, ורק אחר כך מתחלק השאר. השלישית: אבן דרך. אם בעוד שנה המכירות נמוכות מהמספר שנכתב, החלק שלו גדל.',
    choices: [
      { id: 'read', kind: 'check', label: 'לקרוא כל שורה עם דוגמה במספרים', later: 'דוגמה: הפעילות נמכרת בפחות ממה שהיא עלתה. המשקיע לוקח קודם את הסכום שלו, והשאר, אם נשאר, מתחלק. העדפה כזאת לא רעה ולא טובה, היא פשוט אומרת מי יוצא ראשון.', effects: [{ time: 2 }, { flag: 'sc_terms' }] },
      { id: 'lawyer', kind: 'other', label: 'לבקש מעורך דין לעבור על זה', later: 'שעה אצל עורך דין, ושלוש שורות מסומנות בצהוב. בלי המלצה לחתום או לא לחתום: רק הסבר על מה כל שורה עושה, ומה אפשר לבקש לשנות.', effects: [{ time: 2 }, { flag: 'sc_terms' }] },
      { id: 'skip', kind: 'postpone', label: 'להסתפק בעמוד הראשון', later: 'העמוד הראשון אומר מה שרוצים לשמוע: קשרים, ניסיון, חלק קטן. העמודים האחרים נשארים סגורים על השולחן.', effects: [{ flag: 'sc_terms' }] },
    ], wait: 1, default: 'skip' },

  { id: 'c15_partner_dilution', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'השותף וחלק חדש',
    when: { need: ['chapter>=15', 'ptn:active', 'present:partner', 'sc:invoffer|sc:inv', '!flag:sc_partner'] }, weight: 26, cast: ['partner'],
    context: '{name:partner} {g.partner:שואל|שואלת}: "אם משקיע נכנס, מה קורה לחלק שלי?" זו שאלה הוגנת. חלק של משקיע בפעילות בארה"ב מקטין את מה שנשאר לבעלים הקיימים, וגם החלק של {name:partner} בחנות ממשיך להיות חלק מהרווח של הפעילות שם. אחוז קטן מעוגה שגדלה יכול להיות יותר, או פחות, ומה שקובע הוא כמה העוגה גדלה באמת.',
    choices: [
      { id: 'draw', kind: 'check', label: 'לצייר יחד את העוגה לפני ואחרי', later: 'שני עיגולים על דף. בראשון, שלושה חלקים. בשני, חלק רביעי, והעיגול צריך להיות גדול יותר כדי שהחלקים הקיימים יישארו אותו דבר. {name:partner} {g.partner:מהנהן|מהנהנת} לאט.', effects: [{ time: 1 }, { trust: ['partner', 1] }, { mem: ['partner', 'worked_together'] }, { flag: 'sc_partner' }] },
      { id: 'board', kind: 'other', label: 'להגיד שהכרטיס בלוח יראה הכול', later: '{name:partner} {g.partner:מהנהן|מהנהנת}. "בסדר. אני רק {g.partner:אומר|אומרת} מה שאני {g.partner:רואה|רואה}."', effects: [{ flag: 'sc_partner' }] },
      { id: 'later', kind: 'postpone', label: 'לדבר על זה כשיהיה משקיע ממשי', later: 'השאלה נשארת באוויר. היא תחזור, כי שאלות כאלה לא נעלמות.', effects: [{ mem: ['partner', 'ignored_advice'] }, { flag: 'sc_partner' }] },
    ], wait: 1, default: 'board' },

  // ---------------------------------------------------------------- the distributor
  { id: 'c15_distributor_offer', kind: 'story', base: true, tone: 'neutral', feel: 'hope', title: 'מפיץ שרוצה בלעדיות',
    when: { need: ['chapter>=15', 'sc:arm', 'sc:nodist', '!flag:sc_dist'] }, weight: 36, cast: [], amounts: {},
    context: 'מפיץ מקומי מציע לקחת את המכירות בארה"ב: יותר חנויות, פחות עבודה, והוא גם יכסה חלק מהצוות. בתמורה הוא רוצה עמלה מכל מכירה, ובלעדיות: לא למכור דרך אף אחד אחר, כמה שנים. עם בלעדיות העמלה נמוכה יותר. בלי בלעדיות היא גבוהה יותר, וההסכם אפשר לסיים בהודעה.',
    choices: [
      { id: 'board', kind: 'check', label: 'לפתוח את הכרטיס ולהשוות את שתי הגרסאות', later: 'שתי גרסאות זו לצד זו: המכירות עולות בשתיהן, אבל לא באותו שיעור, והעמלה והנעילה שונות. כמה נשאר בסוף אפשר לראות רק כשמחשבים את הרווח, לא את המכירות.', effects: [{ time: 1 }, { flag: 'sc_dist' }, { follow: { id: 'c15_after_dist', after: [2, 3] } }] },
      { id: 'clause', kind: 'check', label: 'לקרוא את סעיף היציאה', later: 'הסעיף קצר: יציאה לפני הזמן עולה כמה חודשי עמלה. המילים "ללא הפרה" מופיעות פעם אחת, ופירושן שרק שני הצדדים יחד יכולים לסיים בלי תשלום.', effects: [{ time: 1 }, { flag: 'sc_dist' }, { follow: { id: 'c15_after_dist', after: [2, 3] } }] },
      { id: 'no', kind: 'decline', label: 'להודות ולהמשיך לבד', later: 'המפיץ מקבל בהבנה. ההצעה נשארת פתוחה אצלו, ובכרטיס אפשר לחזור אליה.', effects: [{ flag: 'sc_dist' }] },
    ], wait: 1, default: 'board' },

  // ---------------------------------------------------------------- a claim
  { id: 'c15_demand_letter', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'מכתב מעורך דין בארה"ב',
    when: { need: ['chapter>=15', 'sc:claim', '!flag:sc_demand'] }, weight: 60, cast: [], amounts: {},
    context: 'מכתב דרישה מעורך דין בארה"ב: מחלוקת מסחרית רגילה, עם סכום בדולרים וזמן קצר לענות. אין בו שום דבר אישי, ויש בו שלוש אפשרויות מעשיות. לשלם פשרה ולסגור. להילחם, עם עורך דין משלך ופסק בעוד כמה חודשים שאי אפשר לדעת איך יצא. או לא לענות, ואז העניין נסגר מעצמו, בתנאים הכי קשים. אם נבנתה קרן משפטית, היא משלמת קודם.',
    choices: [
      { id: 'settle', kind: 'other', label: 'לשלם פשרה ולסגור', later: 'התשלום יוצא, והעניין נסגר. אין פסק, אין ימים של ציפייה. הסכום נשאר כתוב בספרים, והמכתב נגמר.', effects: [{ time: 1 }, { flag: 'sc_demand' }, { sc: ['claim', 'settle'] }, { follow: { id: 'c15_after_claim', after: [2, 3] } }] },
      { id: 'fight', kind: 'other', label: 'להילחם עם עורך דין משלך', later: 'עורך דין נשכר, ומתחילים להכין. הפסק יגיע בעוד כמה חודשים, ואיך הוא יצא אי אפשר לדעת: לפעמים לא משלמים כלום, ולפעמים משלמים יותר מהדרישה.', effects: [{ time: 2 }, { energy: -1 }, { flag: 'sc_demand' }, { sc: ['claim', 'fight'] }, { follow: { id: 'c15_after_claim', after: [2, 3] } }] },
      { id: 'board', kind: 'check', label: 'לפתוח את הכרטיס ולראות את המספרים', later: 'שם כתוב כמה עולה כל דרך, כולל שכר טרחה, ומה קורה אם לא עונים. ההחלטה נשארת פתוחה עד שנגמר הזמן.', effects: [{ time: 1 }, { flag: 'sc_demand' }] },
    ], wait: 1, default: 'board' },

  { id: 'c15_legal_cushion', kind: 'story', base: true, tone: 'neutral', feel: 'trust', title: 'כרית ביטחון לעורכי דין',
    when: { need: ['chapter>=15', 'sc:arm', 'sc:nolegal', '!flag:sc_cushion'] }, weight: 24, cast: [], amounts: {},
    context: 'עורך דין מכר מספר לך שעסק שמוכר בארה"ב נתקל במחלוקת, ולא תמיד בגללו. מי שעומד מול דרישה בלי כסף בצד נאלץ לשלם ממה שיש, גם כשהחשבון צר. אפשר להעביר אחוז קטן מהמכירות של כל חודש לקרן משפטית: הכסף נשאר שלך, מחזירים אותו לחשבון בכל רגע, והוא משלם קודם. מצד שני, מה שבקרן לא עובד בחשבון, והבנק לא סופר אותו כמזומן.',
    choices: [
      { id: 'small', kind: 'other', label: 'להתחיל בשני אחוזים מהמכירות', later: 'הוראה קבועה אחת, והקרן מתחילה להצטבר. אחרי כמה חודשים יש בה סכום שמרגיש כמו כרית ביטחון, וחודש חלש בחשבון מרגיש אותה.', effects: [{ time: 1 }, { flag: 'sc_cushion' }, { sc: ['legal', 200] }] },
      { id: 'big', kind: 'other', label: 'להתחיל בחמישה אחוזים', later: 'הקרן גדלה מהר יותר, והחשבון מרגיש את זה כבר בחודש הראשון. הכסף שם, וגם נעול מול ההוצאות של הבית.', effects: [{ time: 1 }, { flag: 'sc_cushion' }, { sc: ['legal', 500] }] },
      { id: 'no', kind: 'postpone', label: 'לא עכשיו', later: 'ההחלטה נשארת פתוחה. מי שמחליט לא להכין מקום בצד עושה בחירה, ולפעמים היא מתבררת כהחלטה טובה, ולפעמים לא.', effects: [{ flag: 'sc_cushion' }] },
    ], wait: 1, default: 'no' },

  // ---------------------------------------------------------------- the people
  { id: 'c15_stock_options', kind: 'story', base: true, tone: 'neutral', feel: 'hope', title: 'עובדת שמבקשת אופציות',
    when: { need: ['chapter>=15', 'sc:arm', 'sc:lv2', '!flag:sc_options'] }, weight: 22, cast: [], amounts: {},
    context: 'עובדת בצוות בארה"ב מבקשת חלק מהחברה, "אופציות", כמו שנהוג שם. אופציה היא זכות לקנות חלק בעתיד במחיר שנקבע היום. אם הפעילות שווה יותר אז, ההפרש הוא שלה. אם לא, הזכות לא שווה כלום. זה לא משכורת ולא בונוס: זה חלק קטן מהעתיד, ובכל חלק שניתן לעובדים, החלקים של כולם אחרים מצטמצמים מעט. היא לא מבקשת הבטחה, רק לדעת שיש על מה לדבר.',
    choices: [
      { id: 'explain', kind: 'check', label: 'להסביר לה איך אופציה עובדת', later: 'דקות על לוח לבן: מחיר היום, מחיר בעוד שנים, והפער. היא שואלת מה קורה אם הפעילות נמכרת, ויש תשובה, אבל היא תלויה בהסכם עם המשקיע, אם יש.', effects: [{ time: 1 }, { flag: 'sc_options' }] },
      { id: 'bonus', kind: 'other', label: 'להציע במקום זה בונוס בכסף', later: 'הצעה מסודרת, עם מספר. היא אומרת תודה, ושואלת אם אפשר לחזור לשאלה על החלק מתישהו. התשובה לא חייבת להיות היום.', effects: [{ time: 1 }, { flag: 'sc_options' }] },
      { id: 'later', kind: 'postpone', label: 'לבקש זמן לחשוב', later: 'בסדר, היא אומרת. שבועיים של חשיבה, והשאלה יושבת בין שני אנשים שמכבדים זה את זה.', effects: [{ flag: 'sc_options' }] },
    ], wait: 1, default: 'later' },

  { id: 'c15_bank_letter', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'מכתב מהבנק על התנאים',
    when: { need: ['chapter>=15', 'sc:breach', '!flag:sc_warn'] }, weight: 60, cast: [], amounts: {},
    context: 'מהבנק מגיע מכתב רגוע בנוסח רשמי: בבדיקת הרבעון אחד התנאים של ההלוואה לא התקיים. זו אזהרה, לא החלטה. בבדיקה הבאה, אם התנאי יתקיים, הכול חוזר להיות כרגיל. אם לא, הבנק יכול להעלות את התשלום החודשי או לדרוש את כל ההלוואה. המכתב לא אומר מה הבנק יעשה, כי הוא עדיין לא החליט.',
    choices: [
      { id: 'board', kind: 'check', label: 'לפתוח את הכרטיס ולראות מה נכשל', later: 'בכרטיס כתוב איזו בדיקה לא עברה: הרווח של הרבעון או הכסף בחשבון. כל אחת נראית אחרת, ומה שמתקן אחת לא תמיד מתקן את השנייה.', effects: [{ time: 1 }, { flag: 'sc_warn' }, { follow: { id: 'c15_after_warning', after: [1, 2] } }] },
      { id: 'call', kind: 'check', label: 'להתקשר ליועצת בבנק', later: 'שיחה קצרה ועניינית. היועצת לא יכולה להבטיח כלום, אבל מספרת איך הבדיקה נעשית ומתי היא הבאה. זה כבר יותר ממה שהיה בלעדיה.', effects: [{ time: 1 }, { flag: 'sc_warn' }, { follow: { id: 'c15_after_warning', after: [1, 2] } }] },
      { id: 'wait', kind: 'postpone', label: 'לחכות לבדיקה הבאה', later: 'המכתב נכנס לתיק. הבדיקה הבאה בעוד שלושה חודשים, ומה שיקרה בינתיים בחשבון ובפעילות הוא מה שייבדק.', effects: [{ flag: 'sc_warn' }] },
    ], wait: 1, default: 'wait' },

  { id: 'c15_dollar_moves', kind: 'story', base: true, tone: 'neutral', feel: 'doubt', title: 'הדולר זז',
    when: { need: ['chapter>=15', 'sc:arm', 'sc:drop|sc:rise', '!flag:sc_dollar'] }, weight: 30, cast: [], amounts: {},
    context: 'הדולר זז החודש מול השקל, ובדוח של הפעילות בארה"ב זה נראה בבירור: אותן מכירות בדולרים, ומספר אחר בשקלים. המכירות והסחורה בדולרים, אבל חלק מהעלויות, הצוות בבית והמיסים, בשקלים, וההפרש לא מתבטל. כשהדולר יורד, אותה פעילות משאירה פחות שקלים. כשהוא עולה, יותר. אף אחד לא יודע לאיזה כיוון הוא ימשיך.',
    choices: [
      { id: 'board', kind: 'check', label: 'לפתוח את הכרטיס ולראות את השער', later: 'השער של היום, והמכירות החודשיות בשקלים. מה שלא מופיע שם הוא מה יקרה בחודש הבא, וזה לא רשום בשום מקום.', effects: [{ time: 1 }, { flag: 'sc_dollar' }] },
      { id: 'ask', kind: 'check', label: 'לשאול את הבנק על הגנה מהשער', later: 'התשובה עדינה: קיימים כלים, והם עולים כסף, ואין כלי שמבטל את התנודה בחינם. הדיון הארוך באמת על זה כבר קרה בפרק על הליש"ט.', effects: [{ time: 1 }, { flag: 'sc_dollar' }] },
      { id: 'shrug', kind: 'postpone', label: 'לא לעשות כלום ולראות', later: 'חודש עובר, והשער ממשיך לזוז. אפשר לחיות עם חשיפה כזאת, כל עוד יודעים שהיא שם.', effects: [{ flag: 'sc_dollar' }] },
    ], wait: 1, default: 'shrug' },

  { id: 'c15_investor_update', kind: 'story', base: true, tone: 'neutral', feel: 'trust', title: 'המשקיע מבקש עדכון',
    when: { need: ['chapter>=15', 'sc:inv', 'sc:mile', '!flag:sc_update'] }, weight: 40, cast: [], amounts: {},
    context: 'המשקיע שולח הודעה ידידותית: אבן הדרך מתקרבת, והוא רוצה עדכון. זו לא איום. הוא רוצה לדעת איפה הפעילות עומדת, ומה צפוי. שנה אחרי שההשקעה נכנסה הוא יבדוק את המכירות מול המספר שנכתב בהסכם. אם הן נמוכות מזה, החלק שלו גדל, ואם לא, הכול נשאר כמו שהיה.',
    choices: [
      { id: 'report', kind: 'check', label: 'לשלוח דוח מסודר עם המספרים', later: 'דוח של עמוד אחד: מה נמכר, מה נשאר, מה צפוי. המשקיע עונה בקצרה, והמספרים עושים את העבודה.', effects: [{ time: 1 }, { flag: 'sc_update' }] },
      { id: 'call', kind: 'check', label: 'להתקשר ולדבר איתו', later: 'שיחה פתוחה. הוא שואל שאלות קשות בנימוס, ואת רובן אפשר לענות מהראש. מה שלא ידוע, אומרים שלא ידוע.', effects: [{ time: 1 }, { flag: 'sc_update' }] },
      { id: 'later', kind: 'postpone', label: 'להשיב בסוף השבוע', later: 'ההודעה ממתינה. בסוף השבוע התשובה קצרה, והעדכון המלא יגיע כשיהיה מה לספר.', effects: [{ flag: 'sc_update' }] },
    ], wait: 1, default: 'later' },

  { id: 'c15_year_end', kind: 'story', base: true, tone: 'neutral', feel: 'hope', title: 'שנה בשוק גדול',
    when: { need: ['chapter>=15', 'sc:arm', 'scRun>=10', '!flag:sc_year'] }, weight: 40, cast: [], amounts: {},
    context: 'בערב, הפעילות בארה"ב הגיעה לשנה שלמה של חודשים עקביים. אפשר לספר אותה במספרים, ואפשר לספר אותה באנשים: מי נכנס, מי ביקש, ומה נכתב בדרך. כל שלב שנלקח עלה משהו, אם בכסף ואם בחירות, ואף אחד לא ידע מראש מה יעלה. מה שנשאר לשאול הוא איך היה נראה אחרת.',
    choices: [
      { id: 'numbers', kind: 'check', label: 'לעבור על המספרים של השנה', later: 'עמוד אחד של מכירות, עלויות, החזרי הלוואה, שכר טרחה ושער. השורה האחרונה שונה מהשורה הראשונה, ושתיהן אמיתיות.', effects: [{ time: 1 }, { flag: 'sc_year' }] },
      { id: 'people', kind: 'other', label: 'להודות לאנשים שעזרו בדרך', later: 'כמה הודעות קצרות. אף אחד לא ציפה להן, וכולם עונים תוך שעה.', effects: [{ time: 1 }, { flag: 'sc_year' }] },
      { id: 'rest', kind: 'postpone', label: 'לקחת ערב חופשי', later: 'ערב בלי מספרים. מחר יהיו מספרים.', effects: [{ flag: 'sc_year' }] },
    ], wait: 1, default: 'rest' },
]);
