# w22 העיר החדשה end to end in the real page (lobby + game), offline fake backend + guard — the shared run (tests/maps1420_common.py) with
# the city's own words and engine paths: the map after w21; the picker cityPlanner / plotMagnate / transitEngineer (🗺️ 👑 🚆); the 🏙️ chip
# (residents of 60,000, the debt cover ×, satisfaction of 100); tile W "הצעה לעיר" — a PPP partner's amenity (its cost paid by the partner,
# 20 % of the zone's tax for 10 years, the price factors of the zone and the next ones) or an employer's campus plot (60–80 % of the price,
# recorded as the zone's last sale), every option's money / months / risk in words; the panel "העיר" (net worth / residents / the debt cover /
# satisfaction, an accessible table of the five zones, a row per zone with its builds and its plots) — a municipal bond through E.worldAction,
# a plot's sale on the second tap; the goal (₪3B, 60,000 residents, cover ×1.5 — counts and ×, never ₪ for them); the master plan in 3D
# (stakes / buildings per plot, the amenities per zone) and its 2D card (🏙️ / 🚧 / 🌄, residents ÷ 60,000 as the bar); the still master-plan
# decor; light and dark on desk 1280 / 390 / 360.
# Usage: python3 tests/w22_e2e.py [--real=http://localhost:13102/] [--shots=DIR] [--only=map,pick,play,2d,3d,motion,scheme]
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import maps1420_common as C

def K(st): return st['world']['capture']
r_ = lambda x: int(x + 0.5)
held = lambda st: sum(1 for p in K(st)['plots'] if p['own'])
MAP = dict(
  wid='w22', name='העיר החדשה', motif='🏙️', prevName='בית ההשקעות הפרטי', chars=['cityPlanner', 'plotMagnate', 'transitEngineer'], icons=['🗺️', '👑', '🚆'], goalWord='3 מיליארד',
  sky1='#e0f2fe', board='#c3d9a5', motif2d='blocks', chipEmoji='🏙️', chipWords=['תושבים מתוך', 'כיסוי החוב', 'שביעות רצון'],
  decor='masterplan', decorWhat='the terraced hills, the survey stakes, the planning table and its model', decorOk=lambda d: d.get('hills', 0) > 0 and d.get('stakes', 0) > 0 and d.get('model') == 20,
  cardTitle='הצעה לעיר', cardWords=['המבנה', 'מי בונה ומממן', 'מה הוא מקבל', 'מהארנונה של האזור', 'המחיר באזור עצמו', 'המחיר באזורים שליד'],
  cardAlt=[['האזור', 'המחיר שהחברה משלמת', 'ביקוש לגור באזור', 'מחיר המכירה האחרון']], cardOpts=['take', 'pass'],
  riskOk=lambda rk: ('בלי לשלם עכשיו' in rk['take'][1] and 'מהארנונה' in rk['take'][1] and 'חלק מהארנונה' in rk['take'][1]) or ('עכשיו' in rk['take'][1] and 'מחיר המכירה האחרון באזור' in rk['take'][1]),
  buyOpts=['take'], buyWhat='the partner builds an amenity in the zone (one more in the engine) or the employer buys a plot (one plot less held)',
  bought=lambda a, b: len(K(b)['am']) == len(K(a)['am']) + 1 or held(b) == held(a) - 1,
  panelTitle='העיר', gauges=['nw', 'res', 'dscr', 'sat'], nowWords=['תושבים', 'מגרשים', 'שווי הקרקע', 'ארנונה'],
  gaugesOk=lambda g: '₪' in g[0] and 'מתוך' in g[1] and '₪' not in g[1] and ('אין אג"ח' in g[2] or 'פי' in g[2]) and '₪' not in g[2] and 'מתוך 100' in g[3],
  table=dict(what='the five zones', n=5), rowsWhat='a row per zone with its builds and its plots', rowsSel='.czs',
  rowsOk=lambda rows, st: [r['data'].get('zone') for r in rows] == ['0', '1', '2', '3', '4'] and all('build' in r['acts'] for r in rows) and sum(r['acts'].count('sell') for r in rows) == held(st),
  one=dict(aid='bond', what='a municipal bond (₪100M)', ok=lambda a, b: K(b)['bonds'] == K(a)['bonds'] + 100000000),
  two=dict(aid='sell', what="a plot's sale", say=['מחיר המכירה האחרון', 'אי אפשר לבטל'], sayWhat="the price, that it becomes the zone's last sale and that it cannot be undone",
           done=lambda a, b: K(b)['sales'] == K(a)['sales'] + 1 and held(b) == held(a) - 1, doneWhat='one plot less held, one more sale in the engine'),
  hubWords=['תושבים', 'כיסוי החוב'], goalWords=['3 מיליארד', '60,000 תושבים', 'ארנונה שמכסה את האג"ח'], goalNever=['₪0.1', 'מתוך לפחות'], tags=['שווי', 'תושבים', 'כיסוי'], meter='שווי, תושבים וחוב',
  subWords=['🏙️', 'מתוך 60,000 תושבים'],
  audit='city', level='city', modelWhat='a stake per held plot, a building per sold one, the amenities per zone',
  modelOk=lambda m, v: m.get('held') == sum(1 for p in v['plots'] if p['own']) and len(m.get('plots') or []) == 20
    and all(set((m.get('amenities') or [{}] * 5)[z.get('z', i)].keys()) == {a['k'] for a in z['amenities']} for i, z in enumerate(v['zones'])),
  corners=['🏙️', '🚧', '🌄'], card2dOk=lambda c, v: c['pct'] == f"{r_(min(1, v['residents'] / 60000) * 100)}%" and 'תושבים' in (c['label'] or ''),
  ink=['#1d4ed8', '#93c5fd'], dark=True, deskW=1280,
)
C.run(MAP)
