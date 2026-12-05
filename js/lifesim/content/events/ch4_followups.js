// מסלול חיים — chapter 4 follow-ups. DATA ONLY (see ch3_followups.js). The proposals made by c4_partner_intro wait on the board (the sheet with every
// number); c4_sheet is the moment they are read and one of them is signed — by the card or by the board's own sheet, both reach the same place.
export const CH4_FOLLOWUPS = Object.freeze([
  { id: 'c4_sheet', kind: 'follow-up', tone: 'neutral', feel: 'trust', title: 'שני נוסחים על השולחן', cast: ['partner'],
    when: { need: ['ptn:open|ptn:active'] },
    context: 'שני נוסחים של אותו הסכם מחכים: אחד בכתב, עם סעיף יציאה ודרך לסגור מחלוקת, ואחד בלחיצת יד, שקצר יותר ונעים יותר לקרוא. כל המספרים בלוח, בכרטיס "השותפות". אפשר לחתום כאן, או לקרוא קודם ולחתום משם.',
    choices: [
      { id: 'written', kind: 'check', label: 'לחתום על הנוסח הכתוב', later: 'החתימה היא על מה שכתוב, כמו שהוא. הסעיף שבו לא יוחלף בזיכרון של אף אחד.', effects: [{ ptn: ['signKind', true] }, { trust: ['partner', 1] }, { mem: ['partner', 'signed_written'] }, { flag: 'ptn_written' }] },
      { id: 'verbal', kind: 'other', label: 'לחתום על הנוסח בלחיצת יד', later: 'פחות נייר, פחות שאלות ביום הראשון. ויום אחד, אולי, שאלה שאין לה תשובה.', effects: [{ ptn: ['signKind', false] }, { mem: ['partner', 'signed_verbal'] }, { flag: 'ptn_verbal' }] },
      { id: 'read', kind: 'check', label: 'לקרוא עוד פעם בלוח, ולחתום משם', later: 'ההצעות לא נעלמות, אבל גם לא מחכות לנצח.', effects: [{ time: 1 }, { mem: ['partner', 'took_time'] }] },
      { id: 'no', kind: 'decline', label: 'לא לחתום, ולהודות לו על ההצעה', effects: [{ ptn: ['declineAll'] }, { mem: ['partner', 'declined_offer'] }] },
    ], wait: 2, default: 'read' },

  { id: 'c4_money_after', kind: 'follow-up', tone: 'neutral', feel: 'reconciliation', title: 'אחרי השיחה על הרווח', cast: ['partner'],
    context: 'עבר רבעון מאז השיחה על מה שעושים עם הרווח. אף אחד מהצדדים לא החזיר את הנושא לשולחן.',
    variants: [
      { id: 'rule', need: ['flag:ptn_rule'], context: 'הכלל שנכתב עובד. הרבעון עבר בלי ויכוח אחד, ו{name:partner} אפילו {g.partner:התלוצץ|התלוצצה}: "בפעם הבאה שמישהו ישאל מה עשינו עם הרווח, נפנה אותו לדף."' },
      { id: 'gave', need: ['mem:partner:gave_way', '!flag:ptn_rule'], context: 'הסכמת, ו{name:partner} {g.partner:הודה|הודתה}. אבל משהו נשאר באוויר: אף אחד לא כתב איך מחליטים בפעם הבאה, והשאלה תחזור.' },
      { id: 'firm', need: ['mem:partner:held_firm'], context: 'התעקשת, ו{name:partner} {g.partner:קיבל|קיבלה}. הרבעון עבר בלי ויכוח, אבל גם בלי שיחות הקפה הקטנות שהיו קודם.' },
    ],
    choices: [
      { id: 'warm', kind: 'other', label: 'להזמין לקפה בלי עניין עסקי', effects: [{ rel: ['partner', 1] }, { time: 1 }] },
      { id: 'on', kind: 'other', label: 'להמשיך, העסק בראש', effects: [] },
    ], wait: 1, default: 'on' },

  { id: 'c4_exit_notice', kind: 'follow-up', tone: 'neutral', feel: 'loss', title: 'הודעה על יציאה', cast: ['partner'],
    when: { need: ['ptn:active', '!ptn:ending'] },
    context: '{name:partner} {g.partner:מבקש|מבקשת} פגישה קצרה. "החלטתי לצאת. לא בגלל משהו שנעשה כאן. בגלל מה שנפתח לי מהצד." {g.partner:הוא מוציא|היא מוציאה} את ההסכם, ואת הסעיף כבר {g.partner:סימן|סימנה} בעיפרון.',
    choices: [
      { id: 'clause', kind: 'check', label: 'לעבוד לפי הסעיף: הודעה, חישוב, סיום', later: 'ההודעה מראש היא זמן לסדר, לא עונש. ובסוף יש מספר אחד, ששני הצדדים כבר ראו.', effects: [{ ptn: ['leaves'] }, { trust: ['partner', 1] }, { mem: ['partner', 'honoured_clause'] }, { flag: 'ptn_partner_left' }] },
      { id: 'plead', kind: 'other', label: 'לבקש שיישאר, ולא לוותר על הסעיף', later: 'בקשה בלי לחץ. אם התשובה נשארת כן, הסעיף מחכה.', effects: [{ ptn: ['leaves'] }, { rel: ['partner', 1] }, { mem: ['partner', 'asked_to_stay'] }, { flag: 'ptn_partner_left' }] },
    ], wait: 1, default: 'clause' },

  { id: 'c4_exit_stays', kind: 'follow-up', tone: 'good', feel: 'reconciliation', title: 'נשאר, ויודע למה', cast: ['partner'],
    when: { need: ['ptn:active'] },
    context: '{name:partner}: "בדקתי, והחלטתי להישאר. וביררתי הכול: מה מגיע לצד שיוצא, מה מגיע לצד שנשאר, כמה זמן מראש. זה מוזר, אבל כשידוע בדיוק איך יוצאים, יותר קל להישאר."',
    choices: [
      { id: 'good', kind: 'other', label: 'להגיד שגם לך זה מרגיע', effects: [{ trust: ['partner', 1] }, { flag: 'ptn_tested' }] },
      { id: 'nod', kind: 'other', label: 'לחייך ולחזור לעבודה', effects: [{ flag: 'ptn_tested' }] },
    ], wait: 1, default: 'nod' },

  { id: 'c4_supplier_after', kind: 'follow-up', tone: 'neutral', feel: 'outcome', title: 'על ההזמנה הגדולה', cast: ['partner'],
    context: 'ההזמנה אצל הספק כבר בדרך, ו{name:partner} מזכיר אותה בשיחה קצרה.',
    variants: [
      { id: 'asked', need: ['mem:partner:asked_first'], context: '{name:partner}: "תודה ששאלת. אני אפילו לא {g.partner:בטוח|בטוחה} שהייתי אומר אחרת. אבל כשמישהו שואל, ברור שיש עם מי לדבר."' },
      { id: 'alone', need: ['mem:partner:decided_alone', '!mem:partner:asked_first'], context: '{name:partner} לא {g.partner:כועס|כועסת}. "בפעם הבאה, אפשר שורה לפני? לא כדי לאשר. כדי שלא אשמע על זה מהספק."' },
    ],
    choices: [
      { id: 'rule', kind: 'check', label: 'להסכים על סכום שמעליו שואלים', later: 'סכום אחד, כתוב, ואחרי זה אף אחד לא צריך לנחש.', effects: [{ time: 1 }, { trust: ['partner', 1] }, { flag: 'ptn_limit' }] },
      { id: 'fine', kind: 'other', label: 'להגיד שבסדר, ושיהיה', effects: [] },
    ], wait: 1, default: 'fine' },
]);
