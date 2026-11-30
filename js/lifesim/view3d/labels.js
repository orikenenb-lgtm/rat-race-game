// מסלול חיים · view3d — Hebrew names of what the QA scene offers. Plain data.
export const CLIP_LABEL = Object.freeze({
  idle: ['עמידה רגועה', 'עומד, נושם, מעביר משקל מרגל לרגל, תנועות ראש קטנות.'],
  walk: ['הליכה', 'מסתובב, הולך כמה צעדים, נעצר, מסתובב במקום וחוזר.'],
  turn: ['סיבוב במקום', 'מסתובב במקום בצעדים קטנים וחוזר.'],
  sit: ['ישיבה', 'מתיישב על שרפרף, יושב רגע וקם.'],
  stand: ['קימה', 'קם מהשרפרף (אם הוא עומד: מתיישב לרגע וקם).'],
  talk: ['מדבר', 'מחוות יד תוך כדי דיבור, הנהונים קלים. הפה לא זז.'],
  listen: ['מקשיב', 'ידיים שלובות מלפנים, ראש מוטה, הנהון מדי פעם.'],
  phone: ['בטלפון', 'מרים טלפון ומסתכל בו.'],
  document: ['קורא מסמך', 'מחזיק דף בשתי ידיים וקורא.'],
  success: ['הצלחה (מאופקת)', 'אגרוף קטן, הנהון, הזדקפות.'],
  disappointment: ['אכזבה (מאופקת)', 'הכתפיים והראש יורדים, נענוע ראש קל, והתאוששות.'],
});
export const QUALITY_LABEL = Object.freeze({ auto: 'אוטומטי', high: 'גבוהה', medium: 'בינונית', low: 'נמוכה', '2d': 'תצוגה קלה (תמונה)' });
export const CAMERA_LABEL = Object.freeze({ face: 'פנים מקרוב', full: 'גוף מלא', walk: 'הליכה', sit: 'ישיבה', talk: 'שיחה' });
export const LIGHT_LABEL = Object.freeze({ day: 'אור יום', interior: 'תאורת פנים' });
export const STATUS_LABEL = Object.freeze({ loading: 'טוען', ready: 'מוכן', fallback: 'תצוגה קלה', disposed: 'סגור' });
