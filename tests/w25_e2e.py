# w25 מגדל העולם end to end in the real page — READY FOR ITS REGISTRATION. w25 is an unregistered engine draft (not in LAZY_IDS / meta / the
# pin: docs/full-upgrade/worlds/w25-apex.md); while it stays a draft this file prints SKIPPED and exits 0 (its UI is covered in node by
# tests/render_vocab, hud_goal, board_ux and contrast, which register the draft directly). Once registered, the shared run
# (tests/maps1420_common.py) checks: the map after w24; the picker founderChair / heirTwins / outsiderCeo (👑 👥 💼); the 🗼 chip (control,
# the share price); tile W "חברה למכירה" — EBITDA, the price and its multiple, HQ cash vs new shares and your control after, the quality
# band, every option's money / risk in words; the panel "המגדל" (your stake net of the pledge / control / the pledge's LTV / HQ's months of
# debt service, an accessible table of the seven divisions, a row per division) — capex through E.worldAction, a division's sale on the
# second tap; the goal (₪10B, 50.1 %, 24 months, 12 months — never ₪ for control or months); the crowned tower in 3D (the lit floors, the
# divisions' cables / fences) and its 2D card (🗼, the floors as the bar); the still summit decor; light and dark on desk 1280 / 390 / 360.
# Usage: python3 tests/w25_e2e.py [--real=http://localhost:13102/] [--shots=DIR] [--only=map,pick,play,2d,3d,motion,scheme]
import os, re, sys
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
src = open(os.path.join(HERE, '..', 'js', 'worlds', 'index.js'), encoding='utf8').read()
if "'w25'" not in (re.search(r'LAZY_IDS = Object\.freeze\(\[([^\]]*)\]', src) or [None, ''])[1]:
    print('SKIPPED: w25 is an unregistered engine draft (not in LAZY_IDS) — its UI waits for the registration; node suites cover it'); sys.exit(0)
import maps1420_common as C

def A(st): return st['world']['apex']
r_ = lambda x: int(x + 0.5)
KEYS = ['hotels', 'plant', 'retail', 'energy', 'bank', 'insure', 'platform']
live = lambda st: [KEYS[d['i']] for d in A(st)['divs'] if not d['gone']]
MAP = dict(
  wid='w25', name='מגדל העולם', motif='🗼', prevName='אוצר המדינה', chars=['founderChair', 'heirTwins', 'outsiderCeo'], icons=['👑', '👥', '💼'], goalWord='10 מיליארד',
  sky1='#fde68a', board='#1c2a24', motif2d='spire', chipEmoji='🗼', chipWords=['שליטה', 'מניה', 'האחזקה שלך'],
  decor='summit', decorWhat='the dark glass towers, the crowned tower', decorOk=lambda d: d.get('towers', 0) > 0 and d.get('crown'),
  cardTitle='חברה למכירה', cardWords=['רווח תפעולי בחודש', 'המחיר', 'ממזומן המטה', 'במניות חדשות', 'האיכות האמיתית'], cardOpts=['cash', 'shares', 'pass'],
  riskOk=lambda rk: 'מקופת המטה' in rk['cash'][1] and '70%–130%' in rk['cash'][1] and 'השליטה' in rk['shares'][1],
  buyOpts=['cash'], buyWhat='buying from HQ cash (HQ pays the price)', bought=lambda a, b: A(b)['hq'] < A(a)['hq'],
  panelTitle='המגדל', gauges=['stake', 'control', 'ltv', 'liq'], nowWords=['מניה', 'שליטה', 'מזומן במטה', 'הלוואה כנגד המניות'],
  gaugesOk=lambda g: '₪' in g[0] and '%' in g[1] and '₪' not in g[1] and ('%' in g[2] or 'אין הלוואה' in g[2]) and ('חודשים' in g[3] or 'אין חוב' in g[3]) and '₪' not in g[3],
  table=dict(what='the seven divisions', n=7), rowsWhat='a row per live division with capex / guarantee / sale', rowsSel='.aps',
  rowsOk=lambda rows, st: [r['data'].get('div') for r in rows] == live(st) and all({'capex', 'sell'} <= set(r['acts']) for r in rows),
  one=dict(aid='capex', what='capex into a division (₪300M from HQ)', ok=lambda a, b: A(a)['hq'] - A(b)['hq'] == 300000000),
  two=dict(aid='sell', what="a division's sale", say=['נכנס למטה', 'אי אפשר לבטל'], sayWhat='the money to HQ and that it cannot be undone',
           done=lambda a, b: A(b)['sold'] == A(a)['sold'] + 1 and len(live(b)) == len(live(a)) - 1, doneWhat='one division less, one more sale in the engine'),
  hubWords=['שליטה', 'מניה'], goalWords=['10 מיליארד', 'לפחות 50.1%', 'בלי חטיבה שקורסת'], goalNever=['₪0.1', 'מתוך לפחות'], tags=['אחזקה', 'שליטה', 'רצף', 'מטה'], meter='יעד המגדל',
  subWords=['שליטה', '🛟 מטה'],
  audit='apex', level='apex', modelWhat='the lit floors = the price × 5, a block per live division with its cable or fence',
  modelOk=lambda m, v: m.get('floors') == v['floors'] and all((m.get('divs') or {}).get(d['k']) == ('gone' if d['gone'] else 'cable' if d['gtd'] else 'fence') for d in v['divisions']),
  corners=['🗼'], card2dOk=lambda c, v: c['pct'] == f"{r_(v['floors'] / 60 * 100)}%" and 'קומות' in (c['label'] or ''),
  ink=['#854d0e', '#fde68a'], dark=True, deskW=1280,
)
C.run(MAP)
