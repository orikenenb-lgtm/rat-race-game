// מסלול חיים · view3d — Hebrew names of what the QA scene offers. Plain data.
export const CLIP_LABEL = Object.freeze({
  idle: ['עמידה רגועה', 'עומד, נושם, מעביר משקל מרגל לרגל, תנועות ראש קטנות.'],
  walk: ['הליכה', 'מסתובב, הולך כמה צעדים, נעצר, מסתובב במקום וחוזר.'],
  turn: ['סיבוב במקום', 'מסתובב במקום בצעדים קטנים וחוזר.'],
  sit: ['ישיבה', 'מתיישב על שרפרף, יושב שעון קדימה עם יד על הסנטר, וקם.'],
  stand: ['קימה', 'קם מהשרפרף (אם הוא עומד: מתיישב לרגע וקם).'],
  talk: ['מדבר', 'עומד ומשוחח: תזוזת משקל ומחוות יד קלות. הפה לא זז.'],
  listen: ['מקשיב', 'עומד זקוף ורגוע, מהנהן לאט.'],
  phone: ['בטלפון', 'מחזיק טלפון ביד אחת, היד השנייה ליד הסנטר.'],
  document: ['קורא מסמך', 'מחזיק דף בשתי ידיים וקורא.'],
  success: ['הצלחה (מאופקת)', 'מחוות הסכמה בידיים והנהון.'],
  disappointment: ['אכזבה (מאופקת)', 'מגרד בראש במבוכה, יד על המותן.'],
});
export const QUALITY_LABEL = Object.freeze({ auto: 'אוטומטי', high: 'גבוהה', medium: 'בינונית', low: 'נמוכה', '2d': 'תצוגה קלה (תמונה)' });
export const CAMERA_LABEL = Object.freeze({ face: 'פנים מקרוב', full: 'גוף מלא', walk: 'הליכה', sit: 'ישיבה', talk: 'שיחה' });
export const LIGHT_LABEL = Object.freeze({ day: 'אור יום', interior: 'תאורת פנים' });
export const STATUS_LABEL = Object.freeze({ loading: 'טוען', ready: 'מוכן', fallback: 'תצוגה קלה', disposed: 'סגור' });
