# w21 בית ההשקעות הפרטי end to end in the real page (lobby + game), offline fake backend + guard — the shared run (tests/maps1420_common.py) with
# the fund's own words and engine paths: the map after w20 (linear order); the picker operatingPartner / dealMaker / firstTimeGP (⚙️ 💼 🚀);
# the 💼 chip (DPI = cash returned ÷ paid-in as "פי", the months to the fund's end); tile W "חברה למכירה" — sector, EBITDA, the rival funds,
# the uplift band that the 100-day plan narrows IN PLACE (its fee from the FUND, not your cash; the ghost-tap guard), each bid's price and the
# equity it takes from the fund, every option's money / months / risk in words (the winner's curse); the panel "הקרן" (DPI / net worth /
# months left, an accessible table of the companies, a row per company) — the leverage through E.worldAction, a company's sale on the second
# tap; the goal (×2 to the investors and ₪400M to you — "פי", never ₪ for the multiple); the boardroom table in 3D (the companies, the DPI
# column, the clock) and its 2D card (💼 / ⚠️ / ⏳, DPI ÷ 2 as the bar); the still boardroom decor; light and dark on desk 1280 / 390 / 360.
# Usage: python3 tests/w21_e2e.py [--real=http://localhost:13102/] [--shots=DIR] [--only=map,pick,play,2d,3d,motion,scheme]
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import maps1420_common as C

def L(st): return st['world']['lbo']
r_ = lambda x: int(x + 0.5)
BUY = {'bull': 9, 'normal': 8, 'bear': 6.5, 'crash': 5.5}
def dd_fee(a, b):
    it = ((b.get('pending') or {}).get('item') or {}); fee = round(it.get('E', 0) * BUY[L(a)['regime']] * 0.004 / 1000) * 1000
    return fee > 0 and abs((L(a)['dry'] - L(b)['dry']) - fee) < 2 and abs(a['cash'] - b['cash']) < 2
MAP = dict(
  wid='w21', name='בית ההשקעות הפרטי', motif='💼', prevName='רחוב הקרנות', chars=['operatingPartner', 'dealMaker', 'firstTimeGP'], icons=['⚙️', '💼', '🚀'], goalWord='400 מיליון',
  sky1='#fef3c7', board='#7c5a3a', motif2d='gavel', chipEmoji='💼', chipWords=['החזרת למשקיעים פי', 'עד סוף הקרן'], chipNever=['₪'],
  decor='boardroom', decorWhat='the table and its chairs, the deal plaques, the wall clock', decorOk=lambda d: d.get('table') and d.get('chairs', 0) > 0 and d.get('plaques', 0) > 0 and d.get('clock'),
  cardTitle='חברה למכירה', cardWords=['רווח תפעולי (EBITDA) בשנה', 'קרנות מתחרות', 'השיפור ברווח אחרי התיקון', 'מחיר השוק היום', 'הצעה נמוכה', 'הצעה גבוהה', 'הון מהקרן', 'חוב על כל רכישה', 'מי משלם', 'לפני בדיקה'],
  cardOpts=['dd', 'bidlow', 'bidmid', 'bidhigh', 'pass'],
  riskOk=lambda rk: rk['bidhigh'][0] == 'sealed:auction' and 'קללת המנצח' in rk['bidhigh'][1] and 'מהקרן, לא מהמזומן שלך' in rk['bidhigh'][1] and '18 חודשים' in rk['bidhigh'][1] and 'הכרטיס נשאר פתוח' in rk['dd'][1] and 'מהקרן' in rk['dd'][1],
  check=dict(opt='dd', marker='אחרי תוכנית 100 הימים', narrow=lambda a, b: ((b.get('pending') or {}).get('item') or {}).get('dd') and not ((a.get('pending') or {}).get('item') or {}).get('dd'),
             fee=dd_fee, feeWhat="0.4 % of the price out of the FUND (dry powder), your cash unchanged"),
  buyOpts=['bidhigh'], buyWhat='the high bid wins the company (the fund holds one more) or a rival fund bid more (one more lost bid)',
  bought=lambda a, b: len(L(b)['cos']) == len(L(a)['cos']) + 1 or L(b)['lostBids'] == L(a)['lostBids'] + 1,
  panelTitle='הקרן', gauges=['dpi', 'nw', 'time'], nowWords=['קרן של', 'עוד לא הושקע', 'חזר למשקיעים', 'על הנייר'],
  gaugesOk=lambda g: 'פי' in g[0] and '₪' not in g[0] and '₪' in g[1] and 'חודשים' in g[2] and '₪' not in g[2],
  table=dict(what='the companies in the fund', n=lambda st: len(L(st)['cos'])), rowsWhat='a row per company with its exits (sale, IPO, secondary, half, recap)', rowsSel='.pes',
  rowsOk=lambda rows, st: [r['data'].get('co') for r in rows] == [str(c['id']) for c in L(st)['cos']] and len(rows) > 0 and all({'sell', 'secondary'} <= set(r['acts']) for r in rows),
  one=dict(aid='lev', re='פי 3', what='the leverage of the next deals (×3)', ok=lambda a, b: L(b)['lev'] == 3 and L(a)['lev'] != 3),
  two=dict(aid='sell', what="a company's sale", say=['למשקיעים', '20% אליך', 'אי אפשר לבטל'], sayWhat='who gets the money (the investors, 20 % of the profit to you) and that it cannot be undone',
           done=lambda a, b: len(L(b)['cos']) == len(L(a)['cos']) - 1 and L(b)['exits'] == L(a)['exits'] + 1, doneWhat='one company less in the engine, one more exit'),
  hubWords=['החזרת פי', 'חודשים לסוף הקרן'], goalWords=['פי 2', '400 מיליון', 'שווי על הנייר'], goalNever=['₪0.1', 'מתוך לפחות'], tags=['החזר', 'שווי'], meter='החזר ושווי',
  subWords=['החזרת פי', 'לפחות פי 2.00'],
  audit='pe', level='pe', modelWhat='the DPI column, the months on the clock, a block per company',
  modelOk=lambda m, v: abs(m.get('dpi', -1) - v['dpi']) < 1e-9 and m.get('left') == max(0, v['end'] - v['month']) and len([c for c in (m.get('companies') or []) if c]) == len(v['companies']),
  corners=['💼', '⚠️', '⏳'], card2dOk=lambda c, v: c['pct'] == f"{r_(min(1, v['dpi'] / 2) * 100)}%" and 'הקרן החזירה' in (c['label'] or ''),
  ink=['#065f46', '#6ee7b7'], dark=True, deskW=1280, seed=7,
)
C.run(MAP)
