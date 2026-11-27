# w23 בית המסחר העולמי end to end in the real page (lobby + game), offline fake backend + guard — the shared run (tests/maps1420_common.py) with
# the trading house's own words and engine paths: the map after w22; the picker oilTrader / shipOwner / tradeFinancier (🛢️ ⚓ 🏦); the 🚢 chip
# (net worth, paydays without a forced close of 24, the line used); tile W "הצעה בנמל" — an offtake (the buyer and its public rating, the
# cargos, the months, the premium over the exchange, the cash now, the letter of credit) or a storage tender, every option's money / months /
# risk in words; the panel "בית המסחר" (net worth / the clean streak / the line / the cash cushion, an accessible table of the four curves, a
# carry group per commodity, a row per open position) — a carry through E.worldAction, an early close on the second tap; the goal (₪4B and 24
# months without a forced close or an unpaid buyer — months, never ₪); the tanker port in 3D (full tanks, the moored ships, the curve posts)
# and its 2D card (🚢 / ⚠️ / 🛢️, the tanks in use as the bar); the still tanker decor; light and dark on desk 1280 / 390 / 360.
# Usage: python3 tests/w23_e2e.py [--real=http://localhost:13102/] [--shots=DIR] [--only=map,pick,play,2d,3d,motion,scheme]
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import maps1420_common as C

def K(st): return st['world']['carry']
r_ = lambda x: int(x + 0.5)
MAP = dict(
  wid='w23', name='בית המסחר העולמי', motif='🚢', prevName='העיר החדשה', chars=['oilTrader', 'shipOwner', 'tradeFinancier'], icons=['🛢️', '⚓', '🏦'], goalWord='4 מיליארד',
  sky1='#fde68a', board='#5d6b78', motif2d='curve', chipEmoji='🚢', chipWords=['שווי', 'חודשים בלי סגירה בכוח', 'קו האשראי'],
  decor='tankers', decorWhat='the storage tanks, three moored tankers, two gantry cranes', decorOk=lambda d: d.get('tanks', 0) > 0 and d.get('ships') == 3 and d.get('cranes') == 2,
  cardTitle='קונה מבקש מטען', need='lc', cardWords=['הקונה', 'דירוג', 'מה הוא קונה', 'מעל החוזה בבורסה', 'מזומן עכשיו', 'מכתב אשראי', 'בלי מכתב אשראי'], cardOpts=['lc', 'credit', 'pass'],
  riskOk=lambda rk: 'הבנק מבטיח את התשלום' in rk['lc'][1] and 'חודשים' in rk['lc'][1] and rk['credit'][0] == 'הקונה עלול לא לשלם' and 'עלול לא לשלם' in rk['credit'][1] and 'עכשיו' in rk['credit'][1],
  buyOpts=['lc'], buyWhat='the offtake with a letter of credit opens a position (one more in the engine, the LC on it)',
  bought=lambda a, b: len(K(b)['pos']) == len(K(a)['pos']) + 1 and K(b)['pos'][-1]['lc'],
  panelTitle='בית המסחר', gauges=['nw', 'clean', 'line', 'cushion'], nowWords=['המטענים', 'קו האשראי', 'דולר', 'מחסנים'],
  gaugesOk=lambda g: '₪' in g[0] and 'מתוך' in g[1] and '₪' not in g[1] and '₪' in g[2] and '%' in g[3] and '₪' not in g[3],
  table=dict(what='the four curves', n=4), rowsWhat='a row per open position (early close only for an exchange hedge)', rowsSel='.cys',
  rowsOk=lambda rows, st: [r['data'].get('pos') for r in rows] == [str(p['id']) for p in K(st)['pos']] and all(('unwind' in r['acts']) == (p['cp'] < 0) for r, p in zip(rows, K(st)['pos'])),
  one=dict(aid='carry', what='a carry (buy today, sell forward on the exchange)', ok=lambda a, b: len(K(b)['pos']) == len(K(a)['pos']) + 1 and K(b)['pos'][-1]['cp'] < 0),
  two=dict(aid='unwind', what='an early close of a carry', say=['במחיר של היום', 'אי אפשר לבטל'], sayWhat="today's price and that it cannot be undone",
           done=lambda a, b: len(K(b)['pos']) == len(K(a)['pos']) - 1 and K(b)['closed'] == K(a)['closed'] + 1, doneWhat='one position less, one more close in the engine'),
  hubWords=['קו האשראי', 'בלי אירוע'], goalWords=['4 מיליארד', 'בלי שמטען נמכר בכוח', 'ובלי קונה שלא שילם'], goalNever=['₪0.1', 'מתוך לפחות'], tags=['שווי', 'רצף'], meter='שווי ורצף',
  subWords=['ח׳ בלי אירוע'],
  audit='port', level='port', modelWhat='the tanks (full = a cargo inside), the moored ships, a curve post per commodity',
  modelOk=lambda m, v: m.get('tanks') == min(16, v['tanks']) and m.get('full') == min(m.get('tanks', 0), sum(s['n'] for s in v['ships'])) and len(m.get('ships') or []) == min(6, len(v['ships'])) and m.get('curves') == [c['regime'] for c in v['curves']],
  corners=['🚢', '⚠️', '🛢️'], card2dOk=lambda c, v: c['run'] == f"{sum(s['n'] for s in v['ships'])}/{v['tanks']}" and 'מחסנים' in (c['label'] or ''),
  ink=['#9a3412', '#fcd34d'], dark=True, deskW=1280,
)
C.run(MAP)
