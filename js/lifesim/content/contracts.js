// מסלול חיים — the Hebrew words of the generic contract (sim/contracts.js). DATA ONLY. A text with a {g:…} token reaches the
// screen through lang.render; the rest is written without a second-person masculine form (tests/lifesim_review.test.mjs H).
export const KIND_NAME = Object.freeze({
  partnership: 'הסכם שותפות', employment: 'העסקה', lease: 'שכירות', supply: 'אספקה', mortgage: 'משכנתה', credit: 'אשראי', support: 'תמיכה', insurance: 'ביטוח', custom: 'הסכם', export: 'הזמנה ללקוח מעבר לים', import: 'הזמנה מספק רחוק', franchise: 'זיכיון תחת מותג של אחר', franchisee: 'זיכיון שניתן לאחר',      // [ch10] import  [ch14] franchise, franchisee
       // [ch8] export
  commercial: 'נכס מסחרי', comlease: 'שכירות לעסק',      // [ch16]
});
export const PARTY_NAME = Object.freeze({ bank: 'הבנק', lender: 'מלווה', client: 'לקוח', landlord: 'בעל הנכס', insurer: 'חברת הביטוח', supplier: 'הספק', franchisor: 'בעל המותג', franchisee: 'בעל הזיכיון', tenant: 'שוכר עסקי' });      // [ch6] landlord [ch9] insurer [ch10] supplier [ch14] franchisor, franchisee [ch16] tenant
export const STATUS_NAME = Object.freeze({ proposed: 'הצעה', declined: 'נדחה', active: 'פעיל', ended: 'הסתיים', breached: 'הופר' });
/** Reasons a contract ended (history and the status screen). */
export const END_REASON = Object.freeze({ exit: 'יצאת מההסכם', party: 'הצד השני סיים', mutual: 'סיום בהסכמה', expiry: 'תם הזמן', asset: 'הנכס כבר לא בבעלותך', breach: 'לא שולמו התשלומים', dispute: 'מחלוקת שלא נסגרה בזמן' });
