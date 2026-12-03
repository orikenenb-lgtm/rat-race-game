// מסלול חיים — the people of chapter 5 ("עובדים"): the two employees and the regular customer. DATA ONLY: no logic, no imports.
// They join an existing cast (story.js castCh5) only for a life on rules ≥ 6 whose chapter 5 is open, without any random draw:
// the name is a hash of the seed and the role (never one that somebody else of the cast has), and the FORM is fixed by the role,
// so no card hangs a trait on a gender. staffa — the younger employee, in an apron; staffb — the experienced one, about forty; regular — the customer who comes every week.
// Ids are letters only (the token {g.<id>:…} of story.js reads `[a-z.]+`). Models: char_employee_f, char_employee_m, char_customer_f (assets/…).
export const CH5_RULES = 6;
export const CH5_ROLES = Object.freeze([
  { id: 'staffa', g: 'f', name: 'עובדת|עובדת', closeness: 1, trust: 2, met: true,
    wants: 'שכר שמגיע ביום שלו, ושיגידו לה מה מצפים ממנה.',
    limit: 'עדיין לומדת את העסק, ולא מבקשת עזרה לפני שהיא נתקעת.',
    helps: 'ידיים בשעות העמוסות, ועין צעירה על מה שלקוחות שואלים.',
    remembers: 'אם המשכורת הגיעה בזמן, ואיך מדברים אליה כשמשהו משתבש.' },
  { id: 'staffb', g: 'm', name: 'מנהל משמרות|מנהל משמרות', closeness: 1, trust: 2, met: true,
    wants: 'לדעת מה הסמכות שלו, ושלא יתקנו אותו מול לקוחות.',
    limit: 'מנוסה מספיק כדי לדעת מה שווה, ולכן גם יודע כשמציעים לו פחות.',
    helps: 'הוא מחזיק את החנות כשאת הולכת, ויודע את הלקוחות בשמם.',
    remembers: 'מי עמד במה שהובטח, ומי שינה את ההסכם באמצע.' },
  { id: 'regular', g: 'f', name: 'לקוחה קבועה|לקוחה קבועה', closeness: 1, trust: 2, met: true,
    wants: 'שיכירו אותה, ושהמוצר שהיא מחפשת יהיה שם.',
    limit: 'נאמנה לחנות ולא נאמנה למחיר: אם משהו נעלם, היא קונה במקום אחר.',
    helps: 'מילה טובה לשכנות, ואמת על מה שחסר בחנות.',
    remembers: 'מי זכר מה היא קונה, ומי הציע לה משהו שלא ביקשה.' },
]);
