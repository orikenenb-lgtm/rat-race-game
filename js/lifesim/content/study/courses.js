// מסלול חיים — the study track (brief v2 §17 "לימודים: משך, עלות, עומס והזדמנויות"). DATA ONLY. GAME ASSUMPTIONS — amounts in
// whole ₪ at the start price level; not real tuition. The rules are in sim/study.js; the time cost of a study block is in
// time.js (2 or 3 blocks a month, −1 energy, and a month that starts with low energy does not count).
//   tuition      the whole price · deposit is paid at registration and is never returned · the rest in `payments` monthly parts
//   need         study blocks to finish (2 blocks a month → 12 months, 3 → 8)
//   maxMonths    months from registration after which an unfinished course lapses (what was paid is not returned)
//   pauseMax     months of pause allowed in total (a paused month has no payment and no progress)
//   gives        what finishing changes: +1 to a skill (to at most 3) and a certificate id
//   opens        what the certificate makes POSSIBLE — never a job: hiring and promotion keep their own chances
export const COURSES = Object.freeze([
  { id: 'tech_cert', name: 'לימודי תעודה: תמיכה טכנית ורשתות', school: 'המכללה הטכנולוגית', clerk: { name: 'מירב', g: 'f' },
    tuition: 9600, deposit: 1200, payments: 10, need: 24, maxMonths: 24, pauseMax: 6, scholarshipBp: 2500, scholarshipCash: 6000,
    gives: { skill: 'digital', cert: 'tech_cert' },
    opens: ['אפשר להגיש מועמדות לתמיכה טכנית במשרד גם בלי רקע קודם במחשבים (אם הכישור הגיע ל־2).', 'קידום לדרגה 2 בכל מסלול עבודה אפשרי אחרי 6 חודשים במקום 12.', 'תעודה לא מבטיחה עבודה: הסיכוי להתקבל נשאר הסיכוי של המשרה.'] },
]);
export const courseById = (id) => COURSES.find((c) => c.id === id) || null;
