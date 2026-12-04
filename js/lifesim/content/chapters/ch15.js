// מסלול חיים — chapter 15 ("שוק גדול"): the counted goals. DATA ONLY (the rules that decide when a goal holds: sim/chapters.js, sim/scale.js).
// What is NEW: growth with other people's money. An arm in the United States in three sizes, and three ways to pay for each step up: from the account (slow, nobody has a say), a bank loan (a price in interest and covenants that are tested every
// quarter: a failed test is a warning, a second one lets the bank raise the rate or call the loan) or an investor (a share of the profit for ever, a seat that must approve new debt and an exclusive distributor, a liquidation preference, a milestone,
// a ratchet). A distributor abroad (more sales for a margin and a lock), a claim in dollars (settle, fight or let it default) and a legal reserve one may choose to build. The dollar moves against the shekel and nothing here fixes that.
// SIX counted goals, five needed (ceil 80 %: a passive life cannot finish, a careful one can, a greedy one can with a risk), and exactly ONE of them is the chapter's lesson and cannot be skipped (`must`, G4):
// twelve months in a row of sales abroad at three times the household's own month with the loan's covenants and the investor's milestone kept — or, the way for a life that borrowed too much or sold too much, twelve months in a row at one and a half times
// with no outside money left (the loan repaid, the investor bought back) and no claim waiting. Every number is relative (`unitOf`, `growUnit`): no goal names a shekel amount. Texts are impersonal (G11).
export const CHAPTER15_GOALS = Object.freeze([
  { id: 'scgrow', kind: 'scgrow', must: true, tracks: ['stability', 'career', 'business', 'assets'], keep: 'once', months: 12,
    text: 'שנה בשוק הגדול: 12 חודשים ברצף שבהם המכירות בארה"ב הן פי שלושה מההוצאות החודשיות של הבית, כשהתנאים של ההלוואה ושל המשקיע נשמרים. דרך שנייה: 12 חודשים ברצף במכירות של פי אחד וחצי, בלי הלוואה ובלי משקיע ובלי דרישה שמחכה' },
  { id: 'sclegal', kind: 'sclegal', tracks: ['stability', 'business', 'assets', 'career'], keep: 'once', months: 2, words: { 2: 'שני' },
    text: 'סיכון משפטי שנלקח ברצינות: דרישה משפטית שנענתה בזמן, או קרן משפטית של {months} חודשי הוצאות שנצברה בצד' },
  { id: 'reserve', kind: 'reserve', tracks: ['stability'], keep: 'held', months: 10, propMonths: 2,
    text: 'כרית ביטחון: 10 חודשי הוצאות בחשבון, ועוד חודשיים של עלויות קבועות לכל נכס להשכרה, בלי מינוס' },
  { id: 'sources', kind: 'sources', tracks: ['assets', 'business', 'stability'], keep: 'once', sources: 2, months: 6, strong4: { months: 12, bp: 10000 },
    text: 'הכנסה שלא עומדת על רגל אחת: שישה חודשים עם שני מקורות הכנסה שונים (משכורת, עסק, פעילות בארה"ב, שכר דירה), או שנה שבה מקור אחד מכסה את ההוצאות פי 1.2' },
  { id: 'build', kind: 'grow', tracks: ['stability', 'assets', 'business', 'career'], keep: 'held', months: 0, months5: 0, floor5: true, ownOnly5: true, unit5: 'own', baseBp5: 300,
    text: 'השווי הנקי גדל מאז שהפרק נפתח', text5: 'השווי הנקי גדל מאז שהפרק נפתח' },
  { id: 'grow', kind: 'grow', tracks: ['assets', 'career'], keep: 'held', months: 3, months5: 3, words: { 3: 'שלושה' }, floor5: true, ownOnly5: true, unit5: 'own', baseBp5: 2500,
    text: 'השווי הנקי גדל ב{months} חודשי הוצאות מאז שהפרק נפתח', text5: 'השווי הנקי גדל מאז שהפרק נפתח ב{months} חודשי הוצאות, ולא פחות ממה שהיה כשהפרק נפתח' },
]);
