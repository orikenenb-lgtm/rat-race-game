# w24 אוצר המדינה end to end in the real page (lobby + game), offline fake backend + guard — the shared run (tests/maps1420_common.py) with
# the FICTIONAL island's own words and engine paths: the map after w23; the picker economist / formerBanker / reformer (📊 🏦 ✨); the 🏝️ chip
# (debt ÷ GDP, the rating); tile W "הצעה למדינה" — a port concession (the payment now that lowers the debt, the yearly fee lost) or an
# investor's factory (the growth, the yearly tax break) — both sides on the card, the state's money (not yours), every option's money / years
# / cost in words; the panel "האוצר" (GDP per resident ×, debt ÷ GDP %, the rating, satisfaction of 100; three levers with BOTH of their
# costs on every button and the current level as a non-button; programmes; the rule; the state companies) — a lever through E.worldAction,
# a privatisation on the second tap; the goal (×1.25, ≤ 60 %, A and above, 50 — never ₪); no city piece of its own (the island's numbers
# are on the HUD, the sheet and the panel); the still treasury decor (no flag, no emblem); light and dark on desk 1280 / 390 / 360.
# Usage: python3 tests/w24_e2e.py [--real=http://localhost:13102/] [--shots=DIR] [--only=map,pick,play,2d,3d,motion,scheme]
import os, re, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import maps1420_common as C

def K(st): return st['world']['public']
MAP = dict(
  wid='w24', name='אוצר המדינה', motif='🏝️', prevName='בית המסחר העולמי', chars=['economist', 'formerBanker', 'reformer'], icons=['📊', '🏦', '✨'], goalWord='דירוג A',
  sky1='#e0f2fe', board='#bfe3ee', motif2d='coral', chipEmoji='🏝️', chipWords=['חוב', 'מהתוצר', 'דירוג', 'שביעות רצון'], chipNever=['₪'],
  decor='capitol', decorWhat='the round hall with its dome and columns, palms, coral', decorOk=lambda d: d.get('hall') and d.get('columns') == 14 and d.get('palms', 0) > 0 and d.get('coral', 0) > 0,
  cardTitle='הצעה למדינה', cardWords=['מה נותנים', 'מה מקבלים עכשיו', 'מה מוותרים עליו', 'של מי הכסף', 'לא שלך'], cardAlt=[['מה מקבלים', 'מה זה עולה', 'הנחה במס', 'של מי הכסף', 'לא שלך']], cardOpts=['take', 'pass'],
  riskOk=lambda rk: ('לתקציב המדינה, לא אליך' in rk['take'][1] and 'לא ייכנסו' in rk['take'][1]) or ('צמיחה' in rk['take'][1] and 'ההנחה עולה לתקציב' in rk['take'][1]),
  buyOpts=['take'], buyWhat='the concession is given (the port flag in the engine) or the investor builds (one more factory)',
  bought=lambda a, b: (K(b)['port'] and not K(a)['port']) or K(b)['inv'] == K(a)['inv'] + 1,
  panelTitle='האוצר', gauges=['perRes', 'debt', 'rating', 'sat'], nowWords=['אי־אלמוגה', 'תוצר', 'ריבית על החוב', 'אמינות'],
  gaugesOk=lambda g: 'פי' in g[0] and '₪' not in g[0] and '%' in g[1] and '₪' not in g[1] and re.search(r'\b(AAA|AA|A|BBB|BB|B)\b', g[2]) and '₪' not in g[2] and 'מתוך 100' in g[3],
  rowsWhat='a row per programme', rowsSel='.pbs', rowsOk=lambda rows, st: len(rows) == len(K(st)['prog']),
  one=dict(aid='tax', what='a lever (taxes)', ok=lambda a, b: K(b)['tax'] != K(a)['tax']),
  two=dict(aid='priv', what='a state company\'s privatisation', say=['החוב יורד', 'לא ייכנס', 'אי אפשר לבטל'], sayWhat='the debt it repays now, the dividend lost every year and that it cannot be undone',
           done=lambda a, b: sum(K(b)['sold']) == sum(K(a)['sold']) + 1, doneWhat='one more state company sold in the engine'),
  hubWords=['חוב', 'דירוג', 'תוצר לתושב'], goalWords=['פי 1.25', 'עד 60%', 'A ומעלה', 'לפחות 50', 'היעד: לפחות פי 1.25'], goalNever=['מתוך לפחות', 'שכר'], tags=['תוצר', 'חוב', 'דירוג', 'רצון'], meter='ארבעת המספרים',
  subWords=['תוצר פי', 'חוב', 'דירוג', 'רצון'],
  audit=None, level=None, noPieceWhy='the state is not an asset of yours: no city piece', corners=[],
  ink=['#115e59', '#5eead4'], dark=True, deskW=1280,
)
C.run(MAP)
