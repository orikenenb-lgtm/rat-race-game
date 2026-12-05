#!/usr/bin/env python3
# מסלול חיים — browser suite of the room environments `home-room` and `flat-first` (js/lifesim/view3d/stage-room.js,
# env-home.js, env-flat.js) on the environment QA page (life-qa.html?ff=lifesim&env=…, flag `lifesim`). Modelled on
# tests/lifesim_scene3d_e2e.py. Nothing here talks to a server (the shared Supabase guard is installed and stays untouched).
#   serve the checkout:  python3 -m http.server 15210 --bind 127.0.0.1      (from the repository root)
#   run:                 PYTHONDONTWRITEBYTECODE=1 python3 tests/lifesim_env_e2e.py [base_url] [--only=a,b,…]
# Sections: gate (flag off; the plain view asks for no 3D code) · load (both rooms at 360×640, 390×844, 844×390, 1280×800:
# the picture is there by pixel sampling, no marker on a head, none closer than 48 px, every marker is an entry of the
# action list) · walk (a real tap on every point: the character walks there, sits where there is a seat, talks, leaves) ·
# keys · npc (the other person: sits down, gets up, waves, is absent) · dress (the three backgrounds, the two states of
# the flat) · budget (per tier and dressing: what is downloaded, uncompressed; props, shadow map, draw calls) · lost
# (WebGL context loss → the list → "try again in 3D") · fail (models / three.js / props do not arrive) · motion · cycles ·
# axe · shots (every environment × dressing × tier at 390×844 and 1280×800, and the seated conversation of each room).
# [life-env2] The same sections run for the four environments that play on the same stage as data (work-cafe, meet-room,
# office-open, lisbon-street); `--envs=a,b` runs a subset (the suite is long on software rendering), and then the budget
# section merges its numbers into the data file instead of replacing it. Sections npc2 / dress2 are their own checks.
# Screenshots: $RR_SHOTS or /home/claude/audit/shots/life-env/. Writes docs/life-sim/data/download-env.json.
# Everything is measured on SOFTWARE rendering (llvmpipe / SwiftShader): frame times say nothing about a phone.
import asyncio, json, os, sys
from playwright.async_api import async_playwright
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import fakebackend as FB
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE)
BASE = FB.base_url('http://127.0.0.1:15210/')
OPT = dict(a[2:].split('=', 1) if '=' in a else (a[2:], '1') for a in sys.argv[1:] if a.startswith('--'))
ONLY = set(OPT['only'].split(',')) if OPT.get('only') else None
SHOT = os.environ.get('RR_SHOTS', '/home/claude/audit/shots/life-env') + '/'
AXE = os.path.join(HERE, 'vendor', 'axe-core', 'axe.min.js')
QA = BASE + 'life-qa.html?ff=lifesim&'
TO = 120000
results = []; SINKS = []; ERRS = []; DATA = {}
def log(*a): print(*a, flush=True)
def check(cond, msg):
    results.append((bool(cond), msg)); log(('PASS ' if cond else 'FAIL ') + msg); return bool(cond)
def want(name): return ONLY is None or name in ONLY
VPS = {'360': {'width': 360, 'height': 640}, '390': {'width': 390, 'height': 844}, '844x390': {'width': 844, 'height': 390}, '1280': {'width': 1280, 'height': 800}}
P390 = VPS['390']; DESK = VPS['1280']
ST = "__envqa.stage"; HAS = "(globalThis.__envqa && __envqa.stage)"
ENVS = {'home-room': {'dress': ['rich', 'middle', 'poor'], 'key': 'bg', 'who': 'f', 'seats': ['pt-desk', 'pt-bed'], 'mid': (0.2, -1.4), 'far': (0.6, -0.45), 'other': 'wardrobe', 'acts': 6, 'npc0': True, 'at': (0.3, -1.5)},
        'flat-first': {'dress': ['moving-in', 'settled'], 'key': 'variant', 'who': 'friend', 'whos': ['friend', 'friend-f'], 'seats': ['pt-table'], 'mid': (-0.05, -1.2), 'far': (-0.05, -1.2), 'other': 'fridge', 'acts': 6, 'npc0': False, 'at': (0.1, -1.5)},
        # [life-env2] one dressing each; `main` = the pieces a phone must show whole-ish: [x, z, y] of their middles; `cast` / `label` = the other person; `signs` = Hebrew drawn in the engine
        'work-cafe': {'dress': ['shift'], 'key': 'variant', 'who': 'manager', 'seats': ['pt-break'], 'mid': (0.45, -0.5), 'far': (-1.2, -0.5), 'other': 'till', 'acts': 7, 'npc0': True, 'at': (0.5, -2.2), 'cast': 'cafe-manager-f', 'label': 'מנהלת המשמרת', 'height': 1.62,
                      'main': [(-1.55, -2.82, 0.9), (-0.32, -2.82, 1.1), (-1.98, -4.4, 1.2), (-1.02, -4.69, 1.56), (-1.35, -1.3, 0.74), (1.0, -1.3, 0.74), (1.72, -4.47, 1.0)], 'signs': ['לעובדים בלבד', 'התפריט שלנו', 'מבצע היום', 'סידור משמרות'], 'extras': ['customer'], 'items': ['pastry', 'register', 'espresso', 'table-a', 'table-b', 'chair-a', 'locker', 'mop', 'stock']},
        'meet-room': {'dress': ['meeting', 'with-rival'], 'key': 'variant', 'who': 'mentor', 'seats': ['pt-chair'], 'mid': (-0.9, -0.6), 'far': (-1.9, -1.0), 'other': 'whiteboard', 'acts': 7, 'npc0': True, 'at': (-0.2, -0.7), 'cast': 'mentor-m', 'label': 'המנטור', 'height': 1.7,
                      'main': [(0, -2.2, 0.7), (-0.99, -2.65, 0.6), (0.99, -2.65, 0.6), (-0.99, -1.75, 0.6), (0.99, -1.75, 0.6), (-0.2, -4.54, 1.3), (2.1, -4.6, 1.0), (2.06, -1.35, 0.6), (2.17, -2.45, 0.5)], 'signs': ['חדר ישיבות', 'תוכנית צמיחה'], 'items': ['table', 'chair-nw', 'chair-sw', 'chair-ne', 'chair-se', 'whiteboard', 'cooler', 'plant']},
        'office-open': {'dress': ['workday'], 'key': 'variant', 'who': 'colleague', 'seats': ['pt-desk'], 'mid': (0.9, -0.7), 'far': (-0.3, -0.5), 'other': 'printer', 'acts': 7, 'npc0': True, 'at': (0, -1.2), 'cast': 'colleague-m', 'label': 'עמית לעבודה', 'height': 1.8,
                        'main': [(-1.0, -1.8, 0.75), (1.2, -2.2, 0.75), (-1.62, -2.0, 0.6), (2.12, -2.0, 0.6), (-1.6, -3.72, 1.0), (0.92, -4.14, 1.0), (1.78, -4.09, 1.2), (-2.1, -0.6, 0.5)], 'signs': ['שעון נוכחות', 'לוח מודעות', 'יעדי הרבעון'], 'items': ['desk-a', 'desk-b', 'chair-a', 'chair-b', 'chair-v', 'partition', 'filing', 'binders', 'printer', 'ac', 'time-clock']},
        'lisbon-street': {'dress': ['evening'], 'key': 'variant', 'who': 'local', 'seats': ['pt-table'], 'mid': (1.0, -0.9), 'far': (-3.5, -0.8), 'other': 'kiosk', 'acts': 7, 'npc0': True, 'at': (0.9, -1.6), 'cast': 'local-m', 'label': 'שכן מהרחוב', 'height': 1.74,
                          'extras': ['passer'], 'main': [(-1.4, -2.0, 0.72), (-0.63, -2.0, 0.5), (0.76, -3.76, 0.4), (-0.45, -4.5, 1.0), (2.2, -5.0, 0.1), (1.95, -2.05, 0.4), (-3.3, -3.45, 1.0), (-1.6, -5.0, 5.9), (2.2, -5.5, 5.0)], 'signs': ['קיוסק', 'תחנת החשמלית'], 'items': ['house-a', 'house-b', 'house-c', 'kiosk', 'table', 'chair-w', 'chair-e', 'parasol', 'planter', 'lemon', 'lamp-a', 'lamp-b', 'shelter', 'suitcase', 'laundry', 'railing', 'tram']},
        'home-new': {'dress': ['viewing', 'moving-in', 'family'], 'key': 'variant', 'who': 'realtor', 'seats': ['pt-table'], 'mid': (-0.3, -1.0), 'far': (1.0, -0.6), 'other': 'island', 'acts': 6, 'npc0': True, 'at': (0.9, -0.8), 'cast': 'realtor-f', 'label': 'מתווכת', 'height': 1.68,
                     'main': [(-1.75, -4.2, 0.9), (-0.45, -4.47, 0.8), (0.9, -4.44, 1.1), (1.0, -2.1, 0.7), (-2.55, -1.5, 0.5)], 'signs': [], 'items': ['island', 'fridge', 'inner-door', 'dining', 'sofa', 'low-table', 'lamp']}}
NEW = ('work-cafe', 'meet-room', 'office-open', 'lisbon-street', 'home-new')   # [ch7] home-new
if OPT.get('envs'): ENVS = {k: v for k, v in ENVS.items() if k in OPT['envs'].split(',')}
OLD_ON = 'home-room' in ENVS and 'flat-first' in ENVS
MAIN = lambda ppl: [q for q in ppl if q['id'] in ('hero', 'npc')]   # [life-env3] the player and the other person (the extras of a place are people too, for the markers)
is3d = lambda u: '/vendor/three/' in u or '/view3d/stage' in u or '/view3d/env-home' in u or '/view3d/kit' in u or '.glb' in u or any(n in u for n in ('/view3d/env-cafe', '/view3d/env-meet', '/view3d/env-office', '/view3d/env-lisbon', '/view3d/env-home-new', '/view3d/home-kit', '/view3d/work-kit', '/view3d/street-env'))

async def new_page(b, vp, reduced='no-preference', name='', touch=False, scheme='light'):
    ctx = await b.new_context(**FB.new_context_kwargs(), viewport=vp, reduced_motion=reduced, has_touch=touch, color_scheme=scheme)
    SINKS.append(await FB.install(ctx, None))
    ctx.set_default_timeout(TO); pg = await ctx.new_page(); pg.reqs = []
    pg.on('request', lambda r: pg.reqs.append(r.url))
    pg.on('pageerror', lambda e: (ERRS.append(f'{name}: {e}'), log('PAGEERR', name, e)))
    pg.on('console', lambda m: (ERRS.append(f'{name}: {m.text}'), log('CONSOLE', name, m.text)) if m.type == 'error' and 'Failed to load resource' not in m.text else None)
    return ctx, pg
async def ev(pg, expr): return await pg.evaluate(expr)
async def stage_ready(pg, npc=None):
    await pg.wait_for_function(f"{HAS} && {ST}.state().status === 'ready' && {ST}.state().phase === 'play'", timeout=TO)
    await pg.wait_for_function(f"(() => {{ const p = {ST}.stats().props; return p && p.loaded + p.failed === p.wanted; }})()", timeout=TO)
    if npc: await pg.wait_for_function(f"!!{ST}.debug.npc()", timeout=TO)
async def open_env(b, vp, env, q='low', dress=None, who=None, extra='', **kw):
    E = ENVS[env]; who = E['who'] if who is None else who; hero = kw.pop('hero', None)
    ctx, pg = await new_page(b, vp, **kw)
    await pg.goto(f"{QA}env={env}&q={q}&{E['key']}={dress or E['dress'][1 if env == 'home-room' else 0]}&who={who}{extra}{'&hero=' + hero if hero else ''}")
    await stage_ready(pg, npc=who != 'none'); return ctx, pg
async def adv(pg, seconds): return await ev(pg, f"{ST}.debug.advance({seconds})")
def settled(h): return not h['travelling'] and not h['pending'] and (h['seat'] is None or (h['seat'] == 'sat' and h['sit'] == 'idle'))
async def arrive(pg, limit=40):
    """Run the scene forward until the character stands (or sits) still. → the trail of positions (every 0.25 s)"""
    trail = []
    for _ in range(int(limit * 4)):
        h = await adv(pg, 0.25); trail.append(h)
        if settled(h): break
    return trail
async def tap_point(pg, pid, touch=False):
    """A real tap on a point: on its button beside the anchor, or — when it found no free spot — through the chip of further actions."""
    await ev(pg, f"{ST}.debug.freeze(true)")      # [life-env2] the picture stands still while the finger comes down: a marker that changes its spot between the hit test and the tap would send the tap to the floor
    try: await _tap_point(pg, pid, touch)
    finally: await ev(pg, f"{HAS} && {ST}.debug.freeze(false)")
async def _tap_point(pg, pid, touch):
    pts = {p['id']: p for p in await ev(pg, f"{ST}.debug.points()")}
    if pts[pid]['shown']: loc = pg.locator(f'#qeStage [data-point="{pid}"]')
    else:
        more = pg.locator('#qeStage .s3-more')
        if touch: await more.tap()
        else: await more.click()
        loc = pg.locator(f'#qeStage [data-menu-point="{pid}"]')
    if touch: await loc.tap()
    else: await loc.click()
def layout_faults(pts, people, box):
    """What the layout of the points must never do: two closer than 48 px, one on a person's head, one off the canvas, one lost."""
    shown = [p for p in pts if p['shown']]; out = []
    for i, a in enumerate(shown):
        for c in shown[i + 1:]:
            d = ((a['x'] - c['x']) ** 2 + (a['y'] - c['y']) ** 2) ** 0.5
            if d < 48: out.append(f'{a["id"]}–{c["id"]} {d:.0f}px')
        if not (22 <= a['x'] <= box['width'] - 22 and 22 <= a['y'] <= box['height'] - 22): out.append(f'{a["id"]} off the canvas')
        for b in people:
            hd = b['head']
            if a['x'] + 22 > hd[0] and a['x'] - 22 < hd[2] and a['y'] + 22 > hd[1] and a['y'] - 22 < hd[3]: out.append(f'{a["id"]} on the head of the {b["id"]}')
    for p in pts:
        if p['offered'] and not p['shown'] and not p['inMenu']: out.append(f'{p["id"]} offered but nowhere')
    return out
async def faults_here(pg):
    box = await pg.locator('#qeBox').bounding_box(); pts = await ev(pg, f"{ST}.debug.points()"); people = await ev(pg, f"{ST}.debug.people()")
    return layout_faults(pts, people, box), pts, people, box
async def cam_ok(pg):
    c = await ev(pg, f"{ST}.debug.camera()"); p, B = c['pos'], c['box']
    return B[0] <= p[0] <= B[3] and B[1] <= p[1] <= B[4] and B[2] <= p[2] <= B[5]
async def qstate(pg): return await ev(pg, "__envqa.state()")
async def shot(pg, name, box=True):
    await ev(pg, f"{HAS} && {ST}.debug.advance(0)")
    if box: await pg.locator('#qeBox').screenshot(path=SHOT + name + '.png')
    else: await pg.screenshot(path=SHOT + name + '.png')

# ---------------------------------------------------------------- gate: the flag, and the plain view without any 3D code
async def sec_gate(b):
    ctx, pg = await new_page(b, DESK, name='gate'); await pg.goto(BASE + 'life-qa.html?env=home-room'); await pg.wait_for_selector('#qaApp[data-screen="closed"]')
    check(not [u for u in pg.reqs if is3d(u) or 'qa-env' in u], 'gate: without the explicit ?ff=lifesim opt-in the page is a closed notice and asks for no three.js, no stage and no model')
    await ctx.close()
    for env, n in [(e, E['acts'] if E['npc0'] or e in NEW else 6) for e, E in ENVS.items()]:
        ctx, pg = await new_page(b, P390, name='lite-' + env, touch=True); await pg.goto(f"{QA}env={env}&lite=1"); await pg.wait_for_selector('#qeActions .qe-act')
        acts = await pg.locator('#qeActions .qe-act').count(); await pg.wait_for_timeout(600)
        check(acts == n and await pg.locator('canvas').count() == 0 and (await pg.get_attribute('#qaApp', 'data-view')) == 'sheet' and not [u for u in pg.reqs if is3d(u)], f'lite ({env}): the plain view is the list of {acts} actions alone — no canvas, and no three.js, stage or model is requested')
        await pg.locator('#qeActions .qe-act').nth(1).tap(); st = await qstate(pg)
        check(len(st['done']) == 1 and await pg.locator('#qeActions .qe-act[data-state="done"]').count() == 1, f'lite ({env}): an action chosen in the list is marked — the list alone is a full way to act')
        over = await pg.evaluate("document.documentElement.scrollWidth - document.documentElement.clientWidth"); check(over <= 0, f'lite ({env}): no horizontal overflow at 390 ({over})')
        await pg.locator('label[for="qeLite"]').tap(); await stage_ready(pg, npc=ENVS[env]['npc0'])
        check(await pg.locator('#qeStage canvas').count() == 1 and (await qstate(pg))['done'] == st['done'], f'lite ({env}): switching the plain view off opens the room in 3D; what was chosen is kept')
        await ctx.close()

# ---------------------------------------------------------------- load: four shapes of screen
async def sec_load(b):
    for env, E in ENVS.items():
        for vn, vp in VPS.items():
            ctx, pg = await open_env(b, vp, env, name=f'load-{env}-{vn}', touch=vp['width'] < 900); tag = f'load {env} {vn}'
            await pg.evaluate("document.getElementById('qeBox').scrollIntoView({ block: 'start' })"); await pg.wait_for_timeout(250); await adv(pg, 0.6)
            box = await pg.locator('#qeBox').bounding_box(); s = await ev(pg, f"{ST}.debug.sample(20)"); st = await ev(pg, f"{ST}.state()")
            over = await pg.evaluate("document.documentElement.scrollWidth - document.documentElement.clientWidth")
            check(box['width'] >= 240 and box['height'] >= 200 and box['x'] >= 0 and box['x'] + box['width'] <= vp['width'] + 1 and box['y'] >= -1 and box['y'] + box['height'] <= vp['height'] + 1 and over <= 0, f'{tag}: the picture is {box["width"]:.0f}×{box["height"]:.0f} px and whole on the screen; no horizontal overflow ({over})')
            check(st['env'] == env and s['filled'] / s['total'] > 0.6 and s['colours'] >= 12, f'{tag}: the room is drawn — {s["filled"]} of {s["total"]} sampled pixels are not the backdrop, {s["colours"]} colours')
            if 'main' in E and vp['width'] < 900 and vp['height'] > vp['width']:
                # [life-env2] composed for a phone first: from the way in, the middle of every main piece is in the picture and above the caption line
                cut = []
                for (x, z, y) in E['main']:
                    q = await ev(pg, f"{ST}.debug.screenOf({x}, {z}, {y})")
                    if not (q['visible'] and 6 <= q['x'] <= box['width'] - 6 and 6 <= q['y'] <= box['height'] - 58): cut.append(f'({x}, {z}) at {q["x"]:.0f},{q["y"]:.0f}')
                check(not cut, f'{tag}: portrait first — all {len(E["main"])} main pieces are in the picture and clear of the caption line ({cut})')
            if vp['width'] < 900 and vp['height'] > vp['width']:
                # [life-env3] the frame is solved for this picture: the whole footprint and the top of every piece is inside it and above the caption line
                fr = await ev(pg, f"{ST}.debug.framed()")
                check(fr and fr['points'] >= 7 and not fr['out'], f'{tag}: a complete place on a phone — {fr and fr["points"]} outline points of the furniture and the walls are all inside the picture, none under the caption line ({fr and fr["out"][:4]})')
            check(s['loud'] / s['total'] <= 0.03, f'{tag}: no harsh colour — {s["loud"]} of {s["total"]} sampled pixels are both bright and strongly saturated')
            # markers: from the entry spot, and standing at every anchor in turn
            anchors = await ev(pg, f"{ST}.debug.points().map((p) => [p.id, p.stand])"); worst = []; seen = 0; n_shown = []
            f, pts, people, _ = await faults_here(pg); worst += f; n_shown.append(sum(1 for p in pts if p['shown']))
            for pid, stand in anchors:
                await ev(pg, f"{ST}.debug.place({stand[0]}, {stand[1]}, 3.14)"); await adv(pg, 0.3); f, pts, people, _ = await faults_here(pg); worst += [f'at {pid}: {x}' for x in f]; seen += 1; n_shown.append(sum(1 for p in pts if p['shown']))
                if not await cam_ok(pg): worst.append(f'at {pid}: the camera left its box')
            check(not worst and len(MAIN(people)) == 2, f'{tag}: from {seen + 1} places — no marker on a head, no two closer than 48 px, none off the picture, none lost; {min(n_shown)}–{max(n_shown)} of {len(anchors)} are drawn beside their anchors, the rest are in the chip ({worst[:3]})')
            # accessible parity: every marker is an entry of the action list under the picture, with the same name
            par = await pg.evaluate("() => { const list = new Map([...document.querySelectorAll('#qeActions .qe-act')].map((b) => [b.dataset.action, b.querySelector('span').textContent])); const pts = [...document.querySelectorAll('#qeStage .s3-pt')].map((b) => [b.dataset.does, b.querySelector('.s3-lb').textContent, b.getAttribute('aria-label')]); return { list: list.size, pts: pts.length, bad: pts.filter((p) => list.get(p[0]) !== p[1] || !p[2].startsWith(p[1])).map((p) => p[0]) }; }")
            check(par['pts'] == par['list'] and par['pts'] >= 6 and not par['bad'], f'{tag}: {par["pts"]} markers, each one an entry of the action list ({par["list"]} entries) under the same name ({par["bad"]})')
            small = await pg.evaluate("() => [...document.querySelectorAll('#qeStage button:not([hidden]), #qeActions button')].map((e) => e.getBoundingClientRect()).filter((r) => r.width > 0 && (r.width < 43.5 || r.height < 43.5)).length")
            check(small == 0, f'{tag}: every marker and every list entry is a button of at least 44 px')
            await ev(pg, f"{ST}.debug.place({E['mid'][0]}, {E['mid'][1]}, 0)"); await adv(pg, 0.4); await pg.evaluate("window.scrollTo(0, 0)"); await shot(pg, f'page_{env}_{vn}', box=False)
            await ctx.close()

# ---------------------------------------------------------------- walk: a real tap on every point, the seats, a conversation, the way out
async def sec_walk(b):
    for env, vp, touch in (('home-room', P390, True), ('flat-first', DESK, False), ('flat-first', P390, True), ('home-room', DESK, False), *[(e, P390, True) for e in NEW], *[(e, DESK, False) for e in NEW]):
        if env not in ENVS: continue
        E = ENVS[env]; vn = '390' if touch else '1280'; tag = f'walk {env} {vn}'
        ctx, pg = await open_env(b, vp, env, name=tag, touch=touch, dress=E['dress'][0])
        pts = await ev(pg, f"{ST}.debug.points()"); order = [p for p in pts if p['kind'] not in ('talk', 'exit')]; fired0 = (await ev(pg, f"{ST}.debug.counters"))['fired']; bad = []; sat = []
        for p in order:
            await pg.evaluate("document.getElementById('qeBox').scrollIntoView({ block: 'start' })"); await tap_point(pg, p['id'], touch); trail = await arrive(pg); h = trail[-1]; done = (await qstate(pg))['done']
            if p['action'] not in done: bad.append(f'{p["id"]}: not chosen on arrival')
            if not all(t['onFloor'] for t in trail): bad.append(f'{p["id"]}: left the floor')
            if p['id'] in E['seats']:
                sat.append(p['id'])
                if not (h['seat'] == 'sat' and h['sit'] == 'idle' and h['clip'] == 'sit'): bad.append(f'{p["id"]}: did not sit down ({h})')
                else: await shot(pg, f'sit_{env}_{p["anchor"]}_{vn}')
            elif ((h['x'] - p['stand'][0]) ** 2 + (h['z'] - p['stand'][1]) ** 2) ** 0.5 > 1.0 or h['seat']: bad.append(f'{p["id"]}: used from {h["x"]},{h["z"]}, out of the range of its standing spot {p["stand"]}')
            if not await cam_ok(pg): bad.append(f'{p["id"]}: the camera left its box')
            f, *_ = await faults_here(pg); bad += [f'{p["id"]}: {x}' for x in f]
        c = await ev(pg, f"{ST}.debug.counters")
        check(not bad and c['fired'] - fired0 == len(order) and c['recoveries'] == 0, f'{tag}: a tap on each of {len(order)} points walks the character to it and chooses its action on arrival ({len(sat)} of them sit down: {", ".join(sat)}); always on the floor, markers clear of heads, no rescue needed ({bad[:3]})')
        # a tap on the floor: from the last seat or spot to the middle of the room
        mx, mz = E['mid']; goal = await ev(pg, f"{ST}.debug.screenOf({mx}, {mz})"); box = await pg.locator('#qeBox').bounding_box(); x, y = box['x'] + goal['x'], box['y'] + goal['y']
        free = await pg.evaluate(f"document.elementFromPoint({x}, {y}) && document.elementFromPoint({x}, {y}).tagName === 'CANVAS'")
        if free:
            if touch: await pg.touchscreen.tap(x, y)
            else: await pg.mouse.click(x, y)
        else: await ev(pg, f"{ST}.tapGround({mx}, {mz})")
        trail = await arrive(pg); h = trail[-1]
        check(((h['x'] - mx) ** 2 + (h['z'] - mz) ** 2) ** 0.5 < 0.45 and h['seat'] is None and h['onFloor'], f'{tag}: a {"real tap" if free else "tap (by call: a marker covers the spot)"} on the floor walks there — getting up from the seat first ({h["x"]}, {h["z"]})')
        # the conversation: the character walks to the other person, both talk, the camera frames the two, markers are locked
        await pg.evaluate("document.getElementById('qeBox').scrollIntoView({ block: 'start' })"); await tap_point(pg, 'pt-talk', touch); await pg.wait_for_selector('#qeDialogue:not([hidden])'); await arrive(pg); await adv(pg, 1.5)
        st = await ev(pg, f"{ST}.state()"); n = await ev(pg, f"{ST}.debug.npc()"); h = await ev(pg, f"{ST}.debug.hero()"); ppl = await ev(pg, f"{ST}.debug.people()"); locked = await ev(pg, f"{ST}.usePoint('pt-exit')")
        gap = ((h['x'] - n['x']) ** 2 + (h['z'] - n['z']) ** 2) ** 0.5; box = await pg.locator('#qeBox').bounding_box()
        ppl = MAIN(ppl); inpic = all(0 <= p['head'][0] and p['head'][2] <= box['width'] and 0 <= p['head'][1] and p['head'][3] <= box['height'] for p in ppl)
        check(st['flow'] == 'dialogue' and st['camera'] == 'talk' and st['locked'] and locked == 'locked' and n['clip'] == 'talk' and h['clip'] == 'listen' and 0.6 < gap < 1.7 and len(ppl) == 2 and inpic and await cam_ok(pg), f'{tag}: the conversation — the two stand {gap:.2f} m apart, the other person talks and the player listens, both heads are in the picture, the camera frames them from inside its box, and the markers refuse ({locked})')
        await shot(pg, f'talk_{env}_{vn}')
        (await pg.locator('[data-k="qe-end-talk"]').tap()) if touch else (await pg.click('[data-k="qe-end-talk"]')); await adv(pg, 1.2); st = await ev(pg, f"{ST}.state()")
        check(st['flow'] == 'scene-active' and st['camera'] == 'room' and not st['locked'], f'{tag}: ending the conversation gives the room and the control back')
        # the way out, and back in
        await adv(pg, 0.6); await pg.evaluate("document.getElementById('qeBox').scrollIntoView({ block: 'start' })"); await pg.wait_for_timeout(450); await tap_point(pg, 'pt-exit', touch)   # [life-tap] the exit sits out 400 ms of wall time after the markers are re-laid · [ch7] a beat after the talk ends (the camera is back, the markers are re-laid) before the way out
        for _ in range(80):
            if (await qstate(pg))['out']: break
            await ev(pg, f"{HAS} ? {ST}.debug.advance(0.3) : null")
            await pg.wait_for_timeout(60)
        check((await qstate(pg))['out'] and await pg.locator('canvas').count() == 0 and await pg.locator('[data-k="qe-retry"]').count() == 1, f'{tag}: the exit point walks to the door and leaves: the stage is gone and the page says so')
        (await pg.locator('[data-k="qe-retry"]').tap()) if touch else (await pg.click('[data-k="qe-retry"]')); await stage_ready(pg, npc=True)
        check((await ev(pg, f"{ST}.debug.hero()"))['onFloor'] and not (await qstate(pg))['out'], f'{tag}: coming back in builds the room again')
        await ctx.close()

# ---------------------------------------------------------------- keyboard only
async def sec_keys(b):
    for env in ENVS:
        ctx, pg = await open_env(b, DESK, env, name='keys-' + env); tag = f'keys {env}'
        await ev(pg, f"{ST}.debug.place({ENVS[env]['mid'][0]}, {ENVS[env]['mid'][1]}, 0)"); await pg.focus('#qeStage canvas'); h0 = await ev(pg, f"{ST}.debug.hero()")
        await pg.keyboard.down('ArrowLeft'); await pg.wait_for_timeout(1500); await pg.keyboard.up('ArrowLeft'); await pg.wait_for_timeout(500); h1 = await ev(pg, f"{ST}.debug.hero()")
        await pg.keyboard.down('ArrowUp'); await pg.wait_for_timeout(1200); await pg.keyboard.up('ArrowUp'); await pg.wait_for_timeout(500); h2 = await ev(pg, f"{ST}.debug.hero()")
        check(h1['x'] < h0['x'] - 0.25 and h2['z'] < h1['z'] - 0.2 and h2['onFloor'], f'{tag}: the arrow keys walk — left ({h0["x"]} → {h1["x"]}), then away from the camera ({h1["z"]} → {h2["z"]})')
        # hold a key against the furniture for a while: the character never leaves the floor
        await pg.keyboard.down('ArrowUp'); await pg.wait_for_timeout(2500); await pg.keyboard.up('ArrowUp'); await pg.keyboard.down('ArrowRight'); await pg.wait_for_timeout(2500); await pg.keyboard.up('ArrowRight'); await pg.wait_for_timeout(300)
        h = await ev(pg, f"{ST}.debug.hero()"); c = await ev(pg, f"{ST}.debug.counters")
        check(h['onFloor'] and c['recoveries'] == 0, f'{tag}: walking into the walls and the furniture stops at them ({h["x"]}, {h["z"]}; no rescue)')
        seat = ENVS[env]['seats'][0]; stand = next(p['stand'] for p in await ev(pg, f"{ST}.debug.points()") if p['id'] == seat)
        await ev(pg, f"{ST}.debug.place({stand[0]}, {stand[1]}, 0)"); await pg.focus('#qeStage canvas'); await pg.keyboard.press('Enter'); h = (await arrive(pg))[-1]
        check(h['seat'] == 'sat' and seat[3:] in (await qstate(pg))['done'], f'{tag}: Enter uses the nearest point — here the seat ({seat}): the character sits down')
        await pg.keyboard.down('ArrowDown'); await pg.wait_for_timeout(400); await pg.keyboard.up('ArrowDown'); h = (await arrive(pg))[-1]
        check(h['seat'] is None and h['onFloor'] and h['sit'] == 'none', f'{tag}: an arrow key gets the character up and off the seat, back onto the floor')
        tab = await pg.evaluate("() => [...document.querySelectorAll('#qeStage .s3-pt:not([hidden])')].every((e) => e.tabIndex >= 0 && e.getAttribute('aria-label'))")
        await ev(pg, f"{ST}.debug.place({ENVS[env]['far'][0]}, {ENVS[env]['far'][1]}, 0)"); await adv(pg, 0.3)   # a spot with no point in range: the caption is free for the focused one
        first = pg.locator('#qeStage .s3-pt:not([hidden])').first; await first.focus(); cap = await pg.inner_text('#qeStage .s3-caption'); lbl = await first.get_attribute('aria-label')
        check(tab and cap and lbl.startswith(cap), f'{tag}: every marker is reachable with Tab and names itself; the caption under the picture repeats the focused one ("{cap}")')
        await ctx.close()

# ---------------------------------------------------------------- the other person
async def sec_npc(b):
    if not OLD_ON: return
    ctx, pg = await open_env(b, P390, 'home-room', name='npc-home', touch=True); n0 = await ev(pg, f"{ST}.debug.npc()")
    check(n0['cast'] == 'parent-f' and n0['pose'] == 'stand' and 'אמא' in n0['label'] and abs(n0['height'] - 1.62) < 0.01, f'npc home: the mother stands at the door ({n0["x"]}, {n0["z"]}), her own model at her own height ({n0["height"]} m)')
    await pg.locator('label[for="qePose"]').tap(); clips = set()
    for _ in range(90):
        await adv(pg, 0.3); n = await ev(pg, f"{ST}.debug.npc()"); clips.add(n['clip'])
        if n['seat'] == 'sat' and n['sit'] == 'idle': break
    f, pts, people, _ = await faults_here(pg); talk = next(p for p in pts if p['id'] == 'pt-talk')
    check(n['pose'] == 'sit' and n['sit'] == 'idle' and 'walk' in clips and not f and (talk['shown'] or talk['inMenu']), f'npc home: asked to sit, she walks to the bed and sits on its edge ({n["x"]}, {n["z"]}); her marker follows her and keeps off both heads ({f})')
    await shot(pg, 'npc_home_sit_390')
    await ev(pg, "__envqa.run('talk')"); await arrive(pg); await adv(pg, 1.5); h = await ev(pg, f"{ST}.debug.hero()"); n = await ev(pg, f"{ST}.debug.npc()"); st = await ev(pg, f"{ST}.state()")
    check(st['camera'] == 'talk' and n['sit'] == 'idle' and n['clip'] == 'talk' and h['onFloor'] and await cam_ok(pg), 'npc home: a conversation with her seated — she talks sitting, the player stands with her')
    await shot(pg, 'talk_home_seated_390'); await pg.locator('[data-k="qe-end-talk"]').tap()
    await pg.locator('label[for="qePose"]').tap()
    for _ in range(90):
        await adv(pg, 0.3); n = await ev(pg, f"{ST}.debug.npc()")
        if not n['travelling'] and n['sit'] == 'none' and abs(n['x'] - n0['x']) < 0.15 and abs(n['z'] - n0['z']) < 0.15: break
    check(n['pose'] == 'stand' and abs(n['x'] - n0['x']) < 0.15 and abs(n['z'] - n0['z']) < 0.15, 'npc home: asked to stand, she gets up and walks back to the door')
    await pg.locator('[data-k="who-m"]').tap(); await pg.wait_for_function(f"{HAS} && {ST}.debug.npc() && {ST}.debug.npc().cast === 'parent-m'", timeout=TO); n = await ev(pg, f"{ST}.debug.npc()")
    check('אבא' in n['label'] and abs(n['height'] - 1.76) < 0.01 and await pg.locator('#qeActions [data-action="talk"]').inner_text() == 'לדבר עם אבא', 'npc home: the other parent is another cast member (the father, 1.76 m); the action list names him')
    await pg.locator('[data-k="who-none"]').tap(); await pg.wait_for_function(f"{HAS} && !{ST}.debug.npc()", timeout=TO); await adv(pg, 0.3)
    check(await pg.locator('#qeActions [data-action="talk"]').count() == 0 and await pg.locator('#qeStage [data-point="pt-talk"]').count() == 0 and len(await ev(pg, f"{ST}.debug.people()")) == 1, 'npc home: with nobody at the door there is no talk action and no talk marker')
    await ctx.close()
    ctx, pg = await open_env(b, DESK, 'flat-first', name='npc-flat', who='friend'); clips = set()
    for _ in range(14): await adv(pg, 0.3); clips.add((await ev(pg, f"{ST}.debug.npc()"))['clip'])
    n = await ev(pg, f"{ST}.debug.npc()")
    check('wave' in clips and n['cast'] == 'friend-m' and n['clip'] == 'idle', f'npc flat: the friend waves once when the player comes in, then stands ({sorted(clips)})')
    await pg.click('label[for="qePose"]')
    for _ in range(90):
        await adv(pg, 0.3); n = await ev(pg, f"{ST}.debug.npc()")
        if n['seat'] == 'sat' and n['sit'] == 'idle': break
    await tap_point(pg, 'pt-table'); h = (await arrive(pg))[-1]; f, *_ = await faults_here(pg)
    check(n['sit'] == 'idle' and h['seat'] == 'sat' and ((h['x'] - n['x']) ** 2 + (h['z'] - n['z']) ** 2) ** 0.5 > 0.5 and not f, f'npc flat: the friend sits at the table, and the player sits down on the other chair ({f})')
    await shot(pg, 'npc_flat_both_sit_1280')
    await ctx.close()
    ctx, pg = await open_env(b, P390, 'flat-first', name='npc-flat-none', touch=True, who='none'); await adv(pg, 0.5)
    check(not await ev(pg, f"{ST}.debug.npc()") and await pg.locator('#qeActions .qe-act').count() == 6 and not [u for u in pg.reqs if 'friend-m' in u], 'npc flat: alone — six actions, no talk, and the friend\'s files are not requested')
    await ctx.close()
    # [life-rc] the friend of form f (friend-f, life-int) in the polished flat: her own model, her label, she waves, she sits at the table with the seat pose
    ctx, pg = await open_env(b, P390, 'flat-first', name='npc-flat-f', touch=True, who='friend-f'); clips = set()
    for _ in range(14): await adv(pg, 0.3); clips.add((await ev(pg, f"{ST}.debug.npc()"))['clip'])
    n = await ev(pg, f"{ST}.debug.npc()")
    check(n['cast'] == 'friend-f' and 'חברה' in n['label'] and 'wave' in clips and any('/friend-f' in u for u in pg.reqs) and not any('/friend-m' in u for u in pg.reqs), f'npc flat f: the friend of form f is friend-f ("{n["label"]}"), waves once ({sorted(clips)}); friend-m is not requested')
    await pg.click('label[for="qePose"]')
    for _ in range(90):
        await adv(pg, 0.3); n = await ev(pg, f"{ST}.debug.npc()")
        if n['seat'] == 'sat' and n['sit'] == 'idle': break
    await adv(pg, 1.2); P = (await ev(pg, f"{ST}.debug.seatPose()"))[1]; bad = arm_faults(P, 'friend-f')   # the seat pose blends in over a second (as `seat`)
    check(n['sit'] == 'idle' and not bad, f'npc flat f: she sits at the table with the hands at rest ({P and P["mode"]}; {bad[:3]})')
    await shot(pg, 'npc_flat_friend_f_sit_390')
    await ctx.close()

# ---------------------------------------------------------------- dressings
async def sec_dress(b):
    if not OLD_ON: return
    ctx, pg = await open_env(b, DESK, 'home-room', name='dress-home', dress='rich'); got = {}
    for bg in ('rich', 'middle', 'poor'):
        if bg != 'rich': await pg.click(f'[data-k="bg-{bg}"]'); await pg.wait_for_function(f"{HAS} && {ST}.state().status === 'ready' && {ST}.state().dress === '{bg}' && {ST}.state().phase === 'play'", timeout=TO)
        await adv(pg, 0.4); got[bg] = await ev(pg, f"{ST}.debug.dressed()"); s = await ev(pg, f"{ST}.debug.sample(16)")
        check(got[bg]['id'] == bg and s['filled'] / s['total'] > 0.6 and (await pg.get_attribute('#qeStage', 'data-dress')) == bg, f'dress home {bg}: the switch rebuilds the room ({len(got[bg]["items"])} items: {", ".join(got[bg]["items"])})')
    r, m, p = (set(got[k]['items']) for k in ('rich', 'middle', 'poor'))
    check({'bookshelf', 'armchair', 'ac'} <= r and not ({'bookshelf', 'armchair', 'ac'} & (m | p)) and 'rug' in r and 'rug' in m and 'rug' not in p and {'storage', 'spare-mattress', 'bedside-crate'} <= p and not ({'storage', 'spare-mattress'} & (r | m)) and {'bed', 'desk', 'wardrobe', 'backpack'} <= (r & m & p), 'dress home: more furniture in the well-off home, a bare floor and stored things in the struggling one, the same bed, desk and wardrobe in all three')
    check(all(got[k]['signs'] for k in got), f'dress home: the note on the wall is drawn in Hebrew by the engine ({[got[k]["signs"][0] for k in got]})')
    await ctx.close()
    ctx, pg = await open_env(b, DESK, 'flat-first', name='dress-flat', dress='moving-in', who='none'); a = await ev(pg, f"{ST}.debug.dressed()")
    await pg.click('[data-k="variant-settled"]'); await pg.wait_for_function(f"{HAS} && {ST}.state().status === 'ready' && {ST}.state().dress === 'settled' && {ST}.state().phase === 'play'", timeout=TO); c = await ev(pg, f"{ST}.debug.dressed()")
    check('boxes-c' in a['items'] and 'suitcase' in a['items'] and 'boxes-c' not in c['items'] and 'rug' in c['items'] and 'curtain' in c['items'] and 'מטבח' in a['signs'] and 'שביר' in a['signs'] and c['signs'] == ['לוח שנה'], f'dress flat: the first days have boxes with their labels ({a["signs"]}) and a suitcase; later a rug, a curtain and a calendar ({c["signs"]})')
    await ctx.close()

# ---------------------------------------------------------------- [life-env2] the other person and the dressing of the four new environments
async def sec_npc2(b):
    for env in [e for e in NEW if e in ENVS]:
        E = ENVS[env]; ctx, pg = await open_env(b, P390, env, name='npc2-' + env, touch=True); await adv(pg, 0.5); n0 = await ev(pg, f"{ST}.debug.npc()")
        check(n0['cast'] == E['cast'] and n0['pose'] == 'stand' and E['label'] in n0['label'] and abs(n0['height'] - E['height']) < 0.011, f'npc2 {env}: the other person is {n0["cast"]} ("{n0["label"]}"), their own model at their own height ({n0["height"]} m), standing at {n0["x"]}, {n0["z"]}')
        await pg.locator('label[for="qePose"]').tap(); clips = set()
        for _ in range(120):
            await adv(pg, 0.3); n = await ev(pg, f"{ST}.debug.npc()"); clips.add(n['clip'])
            if n['seat'] == 'sat' and n['sit'] == 'idle': break
        f, pts, people, _ = await faults_here(pg); talk = next(p for p in pts if p['id'] == 'pt-talk')
        check(n['pose'] == 'sit' and n['sit'] == 'idle' and 'walk' in clips and not f and (talk['shown'] or talk['inMenu']), f'npc2 {env}: asked to sit, they walk to their seat and sit down ({n["x"]}, {n["z"]}); their marker follows and keeps off both heads ({f})')
        await tap_point(pg, E['seats'][0], True); h = (await arrive(pg))[-1]; f, *_ = await faults_here(pg); n = await ev(pg, f"{ST}.debug.npc()")
        gap = ((h['x'] - n['x']) ** 2 + (h['z'] - n['z']) ** 2) ** 0.5
        check(h['seat'] == 'sat' and h['sit'] == 'idle' and n['sit'] == 'idle' and 0.4 < gap < 3.6 and not f, f'npc2 {env}: the player sits down too — the two sit {gap:.2f} m apart ({f})')
        await ev(pg, "__envqa.run('talk')"); await arrive(pg); await adv(pg, 1.5); h = await ev(pg, f"{ST}.debug.hero()"); n = await ev(pg, f"{ST}.debug.npc()"); st = await ev(pg, f"{ST}.state()")
        check(st['camera'] == 'talk' and h['seat'] == 'sat' and n['sit'] == 'idle' and n['clip'] == 'talk' and await cam_ok(pg), f'npc2 {env}: a seated conversation — both stay seated, the other person talks, the camera frames the two from inside its box')
        await pg.locator('[data-k="qe-end-talk"]').tap(); await adv(pg, 0.8)
        await pg.locator('label[for="qePose"]').tap()
        for _ in range(120):
            await adv(pg, 0.3); n = await ev(pg, f"{ST}.debug.npc()")
            if not n['travelling'] and n['sit'] == 'none' and abs(n['x'] - n0['x']) < 0.15 and abs(n['z'] - n0['z']) < 0.15: break
        check(n['pose'] == 'stand' and abs(n['x'] - n0['x']) < 0.15 and abs(n['z'] - n0['z']) < 0.15, f'npc2 {env}: asked to stand, they get up and walk back to their place')
        await pg.locator('[data-k="who-none"]').tap(); await pg.wait_for_function(f"{HAS} && !{ST}.debug.npc()", timeout=TO); await adv(pg, 0.3)
        check(await pg.locator('#qeActions [data-action="talk"]').count() == 0 and await pg.locator('#qeStage [data-point="pt-talk"]').count() == 0 and len(MAIN(await ev(pg, f"{ST}.debug.people()"))) == 1 and not await ev(pg, f"{ST}.debug.extras()") and await pg.locator('#qeActions .qe-act').count() == E['acts'] - 1, f'npc2 {env}: alone — no talk action and no talk marker, {E["acts"] - 1} actions')
        await ctx.close()
    if 'lisbon-street' in ENVS:
        for form, cast, ht in (('m', 'hero-m-30', 1.76), ('f', 'hero-f-30', 1.66), ('n', 'hero-n-30', 1.7)):
            ctx, pg = await open_env(b, P390, 'lisbon-street', name='hero30-' + form, touch=True, hero=form); n = await ev(pg, f"{ST}.debug.npc()")
            got = [u.split('/')[-1] for u in pg.reqs if '/cast/hero-' in u and u.endswith('.glb')]
            check(n['hero'] == cast and abs(n['heroHeight'] - ht) < 0.011 and all(g.startswith(cast) for g in got) and len(got) == 2, f'npc2 lisbon: the player of form {form} is the aged hero {cast} ({n["heroHeight"]} m) — only its files are requested ({got})')
            await ctx.close()
async def sec_dress2(b):
    for env in [e for e in NEW if e in ENVS]:
        E = ENVS[env]; ctx, pg = await open_env(b, DESK, env, q='high', name='dress2-' + env); await adv(pg, 0.4); d = await ev(pg, f"{ST}.debug.dressed()"); st = await ev(pg, f"{ST}.stats()")
        check(d['id'] == E['dress'][0] and all(k in d['items'] for k in E['items']) and (await pg.get_attribute('#qeStage', 'data-dress')) == d['id'], f'dress2 {env}: the place is furnished as its brief asks ({len(d["items"])} items: {", ".join(d["items"])})')
        check(all(t in d['signs'] for t in E['signs']), f'dress2 {env}: the Hebrew on the walls and boards is drawn by the engine ({d["signs"]})')
        check((await pg.get_attribute('#qeStage', 'data-light')) == ('lisbon-evening' if env == 'lisbon-street' else 'interior') and st['props']['loaded'] == st['props']['wanted'] >= 5, f'dress2 {env}: light preset "{await pg.get_attribute("#qeStage", "data-light")}", {st["props"]["loaded"]} generated props in place on high')
        await ctx.close()


# ---------------------------------------------------------------- [life-env3] a tap lands on the marker it was aimed at (tap-guard.js)
async def sec_tap(b):
    for env, E in ENVS.items():
        ctx, pg = await open_env(b, P390, env, name='tap-' + env, touch=True); tag = f'tap {env}'
        await pg.evaluate("document.getElementById('qeBox').scrollIntoView({ block: 'start' })"); await pg.wait_for_timeout(200); await adv(pg, 0.5)
        await ev(pg, f"{ST}.debug.freeze(true)"); box = await pg.locator('#qeBox').bounding_box()
        pts = [p for p in await ev(pg, f"{ST}.debug.points()") if p['shown'] and p['id'] not in ('pt-talk', 'pt-exit') and not p['inRange']]; A = pts[0]; x, y = A['x'], A['y']
        # 1. the race, made on purpose: the marker leaves its spot (as a new layout moves it) and THEN the finger lands where it was
        await ev(pg, f"{ST}.debug.tap.grace(60000)"); s0 = await ev(pg, f"{ST}.debug.tap.stats()"); c0 = await ev(pg, f"{ST}.debug.counters")
        nx, ny = (x + 90 if x < box['width'] / 2 else x - 90), (y + 70 if y < box['height'] / 2 else y - 70)
        moved = await ev(pg, f"{ST}.debug.tap.reflow('{A['id']}', {nx}, {ny})"); await pg.wait_for_timeout(450); under = await pg.evaluate(f"(() => {{ const e = document.elementFromPoint({box['x'] + x}, {box['y'] + y}); return e ? (e.closest('.s3-pt') ? e.closest('.s3-pt').dataset.point : e.tagName) : null; }})()")
        await pg.touchscreen.tap(box['x'] + x, box['y'] + y); s1 = await ev(pg, f"{ST}.debug.tap.stats()"); h = await ev(pg, f"{ST}.debug.hero()")
        check(moved and under != A['id'] and s1['fired'] == s0['fired'] + 1 and s1['late'] == s0['late'] + 1 and s1['last']['id'] == A['id'] and h['pending'] == A['id'], f'{tag}: the race reproduced — the marker {A["id"]} moved {abs(nx - x)}×{abs(ny - y)} px away just before the finger came down on its old spot (under the finger: {under}); the tap is still that marker\'s: the character sets off to it (pending {h["pending"]})')
        await ev(pg, f"{ST}.debug.freeze(false)"); trail = await arrive(pg); c1 = await ev(pg, f"{ST}.debug.counters"); done = (await qstate(pg))['done']
        check(c1['fired'] == c0['fired'] + 1 and A['action'] in done, f'{tag}: … and it fires once, on arrival ({c1["fired"] - c0["fired"]} action, {A["action"]} chosen)')
        # 2. the real 150 ms: a pointer that comes down in the same instant as the layout change hits; one that comes down 400 ms later is a tap on what is there now
        await ev(pg, f"{ST}.debug.place({E['at'][0]}, {E['at'][1]}, 0)"); await adv(pg, 0.4); await ev(pg, f"{ST}.debug.freeze(true)"); await ev(pg, f"{ST}.debug.tap.grace(-1)")
        pts = [p for p in await ev(pg, f"{ST}.debug.points()") if p['shown'] and p['id'] not in ('pt-talk', 'pt-exit') and p['id'] != A['id'] and not p['inRange']]; B = pts[0]; bx, by = B['x'], B['y']
        mx, my = (bx + 90 if bx < box['width'] / 2 else bx - 90), (by + 70 if by < box['height'] / 2 else by - 70)
        js = lambda wait: f"""(async () => {{ const st = {ST}, r = document.getElementById('qeStage').getBoundingClientRect(), X = r.left + {bx}, Y = r.top + {by};
            st.debug.tap.reflow('{B['id']}', {mx}, {my}); if ({wait}) await new Promise((res) => setTimeout(res, {wait}));
            const el = document.elementFromPoint(X, Y), o = {{ clientX: X, clientY: Y, pointerId: 41, pointerType: 'touch', isPrimary: true, button: 0, bubbles: true, cancelable: true }};
            const before = st.debug.tap.stats().fired; el.dispatchEvent(new PointerEvent('pointerdown', o)); el.dispatchEvent(new PointerEvent('pointerup', o));
            return {{ fired: st.debug.tap.stats().fired - before, last: st.debug.tap.stats().last, grace: st.debug.tap.stats().grace, pending: st.debug.hero().pending, on: el.tagName }}; }})()"""
        r1 = await ev(pg, js(0)); await ev(pg, f"{ST}.debug.place({E['at'][0]}, {E['at'][1]}, 0)"); await ev(pg, f"{ST}.debug.tap.reflow('{B['id']}', {bx}, {by})"); await pg.wait_for_timeout(450)
        r2 = await ev(pg, js(400))
        check(r1['grace'] == 150 and r1['fired'] == 1 and r1['last']['id'] == B['id'] and r1['last']['late'] and r1['pending'] == B['id'], f'{tag}: with the real grace of {r1["grace"]} ms — a pointer that comes down right after the marker {B["id"]} moved still hits it')
        check(r2['fired'] == 0 and r2['pending'] != B['id'], f'{tag}: … and 400 ms after the move the old spot is no longer the marker\'s (the tap goes to what is there: {r2["on"]})')
        # 3. while a pointer is down nothing moves: the character walks on, a new layout is due — the markers stay until the pointer is up
        await ev(pg, f"{ST}.debug.freeze(false)"); await ev(pg, f"{ST}.debug.place({E['at'][0]}, {E['at'][1]}, 0)"); await adv(pg, 0.5)
        pts = [p for p in await ev(pg, f"{ST}.debug.points()") if p['shown'] and p['id'] not in ('pt-talk', 'pt-exit') and not p['inRange']]; C = pts[-1]
        await pg.mouse.move(box['x'] + C['x'], box['y'] + C['y']); await pg.mouse.down(); held = await ev(pg, f"{ST}.debug.tap.held()"); before = {p['id']: (p['x'], p['y'], p['shown']) for p in await ev(pg, f"{ST}.debug.points()")}   # where they stand at the moment the pointer is down
        await ev(pg, f"{ST}.tapGround({E['far'][0]}, {E['far'][1]})"); await adv(pg, 1.5); during = {p['id']: (p['x'], p['y'], p['shown']) for p in await ev(pg, f"{ST}.debug.points()")}; f0 = (await ev(pg, f"{ST}.debug.counters"))['fired']
        await pg.mouse.up(); h = await ev(pg, f"{ST}.debug.hero()"); await pg.wait_for_timeout(200); await adv(pg, 0.3); after = {p['id']: (p['x'], p['y'], p['shown']) for p in await ev(pg, f"{ST}.debug.points()")}; f1 = (await ev(pg, f"{ST}.debug.counters"))['fired']
        check(held and during == before and (h['pending'] == C['id'] or f1 == f0 + 1) and not await ev(pg, f"{ST}.debug.tap.held()"), f'{tag}: a pointer held down on {C["id"]} for 1.5 s of walking — all {len(before)} markers stand exactly where they stood, and the release is that marker\'s tap ({sum(1 for k in before if after[k] != before[k])} of them move once the pointer is up; held {held}, still {during == before}, pending {h["pending"]}, fired {f1 - f0})')
        # 4. an ordinary real tap fires exactly once (the click that follows the pointerup is swallowed), and the keyboard still works
        await arrive(pg); await ev(pg, f"{ST}.debug.place({E['at'][0]}, {E['at'][1]}, 0)"); await adv(pg, 0.4); f0 = (await ev(pg, f"{ST}.debug.counters"))['fired']
        near = [p for p in await ev(pg, f"{ST}.debug.points()") if p['shown'] and p['inRange'] and p['id'] not in ('pt-talk', 'pt-exit')]
        if near:
            await pg.locator(f'#qeStage [data-point="{near[0]["id"]}"]').tap(); await adv(pg, 0.2); f1 = (await ev(pg, f"{ST}.debug.counters"))['fired']
            check(f1 == f0 + 1, f'{tag}: a tap on a marker in range fires its action once, not twice ({f1 - f0})')
            # [life-int2] … and a real tap on the floor right after it is a walk, not part of the marker's tap (the guard claims that release, not 450 ms)
            await pg.locator(f'#qeStage [data-point="{near[0]["id"]}"]').tap(); mx, mz = E['far']; g = await ev(pg, f"{ST}.debug.screenOf({mx}, {mz})"); fx, fy = box['x'] + g['x'], box['y'] + g['y']
            u0 = (await ev(pg, f"{ST}.debug.tap.stats()")).get('unclaimed', 0); on = await pg.evaluate(f"(() => {{ const e = document.elementFromPoint({fx}, {fy}); return e ? e.tagName : null; }})()")
            await pg.touchscreen.tap(fx, fy); hh = await ev(pg, f"{ST}.debug.hero()"); u1 = (await ev(pg, f"{ST}.debug.tap.stats()")).get('unclaimed', 0); trail = await arrive(pg); h = trail[-1]
            check(on == 'CANVAS' and u1 == u0 + 1 and hh['travelling'] and ((h['x'] - mx) ** 2 + (h['z'] - mz) ** 2) ** 0.5 < 0.45, f'{tag}: a real tap on the floor at once after a tap on {near[0]["id"]} walks there (under the finger: {on}; ended at {h["x"]}, {h["z"]})')
            await ev(pg, f"{ST}.debug.place({E['at'][0]}, {E['at'][1]}, 0)"); await adv(pg, 0.4)
        d0 = (await ev(pg, f"{ST}.debug.counters"))['fired']; q = [p for p in await ev(pg, f"{ST}.debug.points()") if p['shown'] and p['id'] not in ('pt-talk', 'pt-exit')][0]
        await pg.locator(f'#qeStage [data-point="{q["id"]}"]').focus(); await pg.keyboard.press('Enter'); await arrive(pg); d1 = (await ev(pg, f"{ST}.debug.counters"))['fired']
        check(d1 == d0 + 1, f'{tag}: Enter on a focused marker ({q["id"]}) still chooses it — a click without a pointer is never swallowed')
        # 5. [life-tap] the marker set changes right before the tap: the exit is NOT triggered, the intended action is
        await ev(pg, f"{ST}.debug.freeze(false)"); await arrive(pg); await ev(pg, f"{ST}.debug.place({E['at'][0]}, {E['at'][1]}, 0)"); await adv(pg, 0.6); await ev(pg, f"{ST}.debug.freeze(true)")
        allp = await ev(pg, f"{ST}.debug.points()"); X = next((p for p in allp if p['shown'] and p['id'] == 'pt-exit'), None); Q = next((p for p in allp if p['shown'] and p['id'] not in ('pt-exit', 'pt-talk')), None)
        if X and Q:
            await ev(pg, f"{ST}.debug.tap.grace(-1)"); await pg.wait_for_timeout(450); s0 = await ev(pg, f"{ST}.debug.tap.stats()"); c0 = await ev(pg, f"{ST}.debug.counters")
            await ev(pg, f"{ST}.debug.tap.reflow('{Q['id']}', {Q['x'] + 70}, {Q['y']})"); await pg.touchscreen.tap(box['x'] + X['x'], box['y'] + X['y']); s1 = await ev(pg, f"{ST}.debug.tap.stats()"); c1 = await ev(pg, f"{ST}.debug.counters")
            check(s1['dropped'] == s0['dropped'] + 1 and s1['fired'] == s0['fired'] and c1['fired'] == c0['fired'], f'{tag}: the markers changed an instant before the finger came down on the exit — the exit is not taken (dropped {s1["dropped"] - s0["dropped"]}, fired {c1["fired"] - c0["fired"]})')
            await ev(pg, f"{ST}.debug.tap.reflow('{Q['id']}', {Q['x']}, {Q['y']})"); await pg.touchscreen.tap(box['x'] + Q['x'], box['y'] + Q['y']); s2 = await ev(pg, f"{ST}.debug.tap.stats()")
            check(s2['fired'] == s1['fired'] + 1 and s2['last']['id'] == Q['id'], f'{tag}: … and a tap on the action {Q["id"]} right after a change is taken at once')
            dist = min((((a['x'] - X['x']) ** 2 + (a['y'] - X['y']) ** 2) ** 0.5 for a in allp if a['shown'] and a['id'] != 'pt-exit'), default=999)
            check(dist >= 78 - 1, f'{tag}: the exit stands {dist:.0f} px from the nearest action marker (≥ 78)')
        else:
            check(True, f'{tag}: (no exit marker and an action shown together in this view — nothing to race)')
        await ctx.close()

# ---------------------------------------------------------------- [life-env3] seated people: arms at rest, facing each other, feet on the floor, ≤ 2 s down and up — for every body of the cast
CASTS = [('home-room', 'm', 'f', 'pt-desk'), ('home-room', 'f', 'm', 'pt-bed'), ('flat-first', 'n', 'friend', 'pt-table'), ('flat-first', 'm', 'friend-f', 'pt-table'), ('work-cafe', 'f', 'manager', 'pt-break'), ('meet-room', 'm', 'mentor', 'pt-chair'), ('office-open', 'n', 'colleague', 'pt-desk'),
         ('lisbon-street', 'm', 'local', 'pt-table'), ('lisbon-street', 'f', 'local', 'pt-table'), ('lisbon-street', 'n', 'local', 'pt-table')]
def arm_faults(P, who):
    """A seated upper body (seat-pose.js info()): hands at rest on the table or the thighs, elbows down, the head turned to the other person, feet on the floor."""
    out = []
    if not P or P['k'] < 0.98: return [f'{who}: not seated ({P and P["k"]})']
    for i, a in enumerate(P['arms']):
        w, e, sh = a['wrist'], a['elbow'], a['shoulder']; side = 'left' if i == 0 else 'right'
        if P['mode'][i] == 'table':
            if abs(w[1] - (P['table']['h'] + 0.035)) > 0.05: out.append(f'{who} {side} wrist {w[1]} m is not on the table top ({P["table"]["h"]})')
            if w[2] < P['table']['edge'] - 0.01: out.append(f'{who} {side} wrist is short of the table edge')
        else:
            k = P['knees'][i]
            if not (k[1] - 0.02 < w[1] < k[1] + 0.2 and abs(w[0] - k[0]) < 0.14 and w[2] < k[2] + 0.02): out.append(f'{who} {side} hand is not on the thigh (wrist {w}, knee {k})')
        if e[1] > sh[1] - 0.05: out.append(f'{who} {side} elbow is not below the shoulder ({e[1]} / {sh[1]})')
        if abs(w[0]) > 0.34: out.append(f'{who} {side} hand is {abs(w[0])} m out to the side')
    if any(t and t[1] > 0.075 for t in P['toes']) or any(f and f[1] > 0.19 for f in P['feet']): out.append(f'{who}: a foot is off the floor (toes {[t and t[1] for t in P["toes"]]}, ankles {[f and f[1] for f in P["feet"]]})')
    return out
async def sec_seat(b):
    for env, form, who, seat in [c for c in CASTS if c[0] in ENVS]:
        E = ENVS[env]; ctx, pg = await open_env(b, P390, env, name=f'seat-{env}-{form}', touch=True, who=who, hero=form, dress=('settled' if env == 'flat-first' else None), extra='&pose=sit'); tag = f'seat {env} (player {form}, with {who})'
        for _ in range(120):
            await adv(pg, 0.3); n = await ev(pg, f"{ST}.debug.npc()")
            if n['seat'] == 'sat' and n['sit'] == 'idle': break
        stand = next(p['stand'] for p in await ev(pg, f"{ST}.debug.points()") if p['id'] == seat)
        await ev(pg, f"{ST}.debug.place({stand[0]}, {stand[1]}, 0)"); await ev(pg, f"{ST}.usePoint('{seat}')"); t = 0; t_sat = t_idle = None
        while t < 9 and t_idle is None:
            h = await adv(pg, 0.1); t = round(t + 0.1, 1)
            if t_sat is None and h['seat'] == 'sat': t_sat = t
            if h['seat'] == 'sat' and h['sit'] == 'idle': t_idle = t
        await adv(pg, 1.2); P = await ev(pg, f"{ST}.debug.seatPose()"); bad = arm_faults(P[0], 'the player') + arm_faults(P[1], 'the other person')
        h = await ev(pg, f"{ST}.debug.hero()"); n = await ev(pg, f"{ST}.debug.npc()"); import math
        # facing: the head of each points at the other (within 20°), or as far as a neck turns (the look is limited to 36°)
        for who2, me, other, pose in (('the player', h, n, P[0]), ('the other person', n, h, P[1])):
            want = math.atan2(other['x'] - me['x'], other['z'] - me['z']) - me['yaw']; want = (want + math.pi) % (2 * math.pi) - math.pi; lim = max(-0.63, min(0.63, want))
            if pose and abs(pose['headYaw'] - lim) > 0.35: bad.append(f'{who2}: the head is turned {pose["headYaw"]:.2f} rad, the other person is at {want:.2f}')
        check(not bad, f'{tag}: both sit with the hands at rest ({P[0] and P[0]["mode"]} / {P[1] and P[1]["mode"]}), elbows down, heads turned to each other, feet on the floor ({bad[:3]})')
        check(t_sat is not None and t_idle is not None and t_idle - t_sat <= 2.0, f'{tag}: sitting down takes {None if t_idle is None else round(t_idle - t_sat, 1)} s (≤ 2 s)')
        # talking: the arms stay at rest — one hand lifts a little, nothing swings
        await ev(pg, "__envqa.run('talk')"); await arrive(pg); worst = 0; ys = []
        for _ in range(24):
            await adv(pg, 0.25); Q = await ev(pg, f"{ST}.debug.seatPose()")
            for who2, q, p0 in (('player', Q[0], P[0]), ('other', Q[1], P[1])):
                worst = max(worst, abs(q['arms'][0]['wrist'][1] - p0['arms'][0]['wrist'][1]), abs(q['arms'][0]['wrist'][2] - p0['arms'][0]['wrist'][2])); ys.append(q['arms'][1]['wrist'][1] - p0['arms'][1]['wrist'][1])
        check(worst < 0.06 and max(ys) < 0.24 and max(ys) > 0.03, f'{tag}: in a seated conversation over 6 s the resting hand moves at most {worst * 100:.0f} cm and the speaking hand lifts {max(ys) * 100:.0f} cm at most — arms do not flail')
        await shot(pg, f'cast_{env}_{form}_{who}_talk')
        await pg.locator('[data-k="qe-end-talk"]').tap(); await adv(pg, 0.5); await ev(pg, f"{ST}.tapGround({E['mid'][0]}, {E['mid'][1]})"); t = 0; t_up = None
        while t < 9 and t_up is None:
            h = await adv(pg, 0.1); t = round(t + 0.1, 1)
            if h['sit'] == 'none': t_up = t
        check(t_up is not None and t_up <= 2.0, f'{tag}: getting up takes {t_up} s (≤ 2 s)')
        await ctx.close()

# ---------------------------------------------------------------- [life-env3] the extras: a customer, the rival, a passer-by (extras.js) — no download of their own
async def sec_extra(b):
    if 'work-cafe' in ENVS:
        ctx, pg = await open_env(b, P390, 'work-cafe', name='extra-cafe', touch=True); await adv(pg, 1.0); x = await ev(pg, f"{ST}.debug.extras()"); sip = 0
        for _ in range(48):
            await adv(pg, 0.25); sip = max(sip, (await ev(pg, f"{ST}.debug.extras()"))[0]['arms']['sip'])
        f, pts, people, _ = await faults_here(pg); got = [u.split('/')[-1] for u in pg.reqs if '/cast/' in u and u.endswith('.glb') and 'anims' not in u]
        check(len(x) == 1 and x[0]['id'] == 'customer' and x[0]['sit'] == 'idle' and x[0]['arms']['mode'] == ['table', 'table'] and sip > 0.9 and len(people) == 3 and not f and len(got) == 2, f'extra café: a customer sits at the west table with her hands on it and lifts her cup (sip {sip:.2f}); she is a second body of the manager\'s model — only two models are downloaded ({got}); no marker on her head ({f})')
        await ctx.close()
    if 'meet-room' in ENVS:
        ctx, pg = await open_env(b, P390, 'meet-room', name='extra-meet', touch=True, dress='with-rival'); await adv(pg, 1.0); x = await ev(pg, f"{ST}.debug.extras()"); f, pts, people, _ = await faults_here(pg); n = await ev(pg, f"{ST}.debug.npc()")
        ok = len(x) == 1 and x[0]['id'] == 'rival' and x[0]['sit'] == 'none' and abs(x[0]['height'] - n['height'] * 1.06) < 0.02 and not await ev(pg, f"{ST}.debug.walkable({x[0]['x']}, {x[0]['z']})") and (await pg.get_attribute('#qeStage', 'data-dress')) == 'with-rival'
        check(ok and not f and len(people) == 3, f'extra meeting: in the dressing with-rival the rival stands by the window ({x and x[0]["x"]}, {x and x[0]["z"]}), taller than the mentor, walked around, no marker on his head ({f})')
        await ctx.close()
        ctx, pg = await open_env(b, P390, 'meet-room', name='extra-meet0', touch=True, dress='meeting'); await adv(pg, 0.5)
        check(not await ev(pg, f"{ST}.debug.extras()") and (await pg.get_attribute('#qeStage', 'data-dress')) == 'meeting', 'extra meeting: the plain meeting has no rival')
        await ctx.close()
    if 'lisbon-street' in ENVS:
        ctx, pg = await open_env(b, P390, 'lisbon-street', name='extra-lisbon', touch=True); xs = []
        for _ in range(60):
            await adv(pg, 0.25); xs.append((await ev(pg, f"{ST}.debug.extras()"))[0])
        zs = [q['z'] for q in xs]; f, pts, people, _ = await faults_here(pg)
        check(max(zs) - min(zs) > 3.0 and all(abs(q['x'] - 3.3) < 0.2 and q['z'] < -5.3 for q in xs) and any(q['clip'] == 'walk' for q in xs) and not f, f'extra Lisbon: a passer-by walks the far pavement of the side street to and fro (z {min(zs):.1f} … {max(zs):.1f}), on a lane outside the square ({f})')
        await ctx.close()

# ---------------------------------------------------------------- per tier: what is downloaded, props, shadow, draw calls
LIMIT = {'low': 2.5, 'medium': 4.0, 'high': 99}   # MiB (2^20 bytes), the one unit of every lifesim download budget; the `totalMB` keys of download-env.json are MiB too
PERF = {'low': (24, 30000), 'medium': (60, 140000), 'high': (75, 215000)}   # draw calls · triangles per frame, the shadow pass included
PERF2 = {'lisbon-street': {'low': (24, 34000), 'medium': (60, 190000), 'high': (95, 330000)}}   # [life-env2] the street: four house fronts and a tram
async def sec_budget(b):
    out = {}; suffix = {'low': '-lo.glb', 'medium': '-md.glb', 'high': '.glb'}; path = os.path.join(ROOT, 'docs', 'life-sim', 'data', 'download-env.json')
    for env, E in ENVS.items():
        for dress, who in [(d, w) for d in E['dress'] for w in E.get('whos', [E['who']])]:   # [life-rc] the flat with each friend (friend-f: life-int)
            for q in ('low', 'medium', 'high'):
                key = f'{env}/{dress}/{q}' if who == E['who'] else f'{env}/{dress}/{q}/{who}'
                ctx, pg = await new_page(b, P390, name=f'budget-{env}-{dress}-{q}-{who}', touch=True); sizes = {}
                async def on_resp(r, sizes=sizes):
                    u = r.url
                    if '/vendor/three/' in u or '/view3d/' in u or '/assets/lifesim/' in u:
                        try: sizes[u.split('/')[-1]] = len(await r.body())
                        except Exception: pass
                pg.on('response', lambda r: asyncio.ensure_future(on_resp(r)))
                await pg.goto(f"{QA}env={env}&q={q}&{E['key']}={dress}&who={who}"); await stage_ready(pg, npc=True); await pg.wait_for_timeout(600); await adv(pg, 0.5)
                st = await ev(pg, f"{ST}.stats()"); t = sum(sizes.values()) / 1048576; glb = {k: v for k, v in sizes.items() if k.endswith('.glb')}
                hero = [k for k in glb if k.startswith('hero-n') and 'anims' not in k]; other = [k for k in glb if k.startswith(('parent-', 'friend-', 'manager-', 'cafe-manager-', 'mentor-', 'colleague-', 'local-', 'realtor-')) and 'anims' not in k]
                rightfiles = len(hero) == 1 and len(other) == 1 and all(k.endswith(suffix[q]) and (q != 'high' or not k.endswith(('-lo.glb', '-md.glb'))) for k in hero + other) and (who != 'friend-f' or other[0].startswith('friend-f-') or other[0] == 'friend-f.glb')
                out[key] = {'totalMB': round(t, 2), 'bytes': sum(sizes.values()), 'files': len(sizes), 'models': glb, 'props': st['props'], 'shadowMap': st['shadowMap'], 'drawCalls': st['drawCalls'], 'triangles': st['triangles'], 'geometries': st['geometries'], 'textures': st['textures'], 'programs': st['programs']}
                check(t <= LIMIT[q] and rightfiles, f'budget {env} / {dress} / {q}{"" if who == E["who"] else " / " + who}: {t:.2f} MiB in {len(sizes)} files in all — three.js, the code, the player, the other person, {st["props"]["wanted"]} props; uncompressed, as this server sends them{"" if LIMIT[q] > 50 else f" (limit {LIMIT[q]} MiB)"}; models: {", ".join(sorted(hero + other))}')
                wanted = {'low': 0}.get(q); pr = st['props']
                check(pr['failed'] == 0 and pr['loaded'] == pr['wanted'] and (pr['wanted'] == 0) == (q == 'low') and st['shadowMap'] == {'low': 0, 'medium': 1024, 'high': 2048}[q] and st['env']['props'] == pr['wanted'], f'budget {env} / {dress} / {q}{"" if who == E["who"] else " / " + who}: {pr["loaded"]} generated props in place (low: kit stand-ins only), shadow map {st["shadowMap"] or "none — contact blobs"}')
                lim = PERF2.get(env, PERF)[q]
                check(st['drawCalls'] <= lim[0] and st['triangles'] <= lim[1], f'budget {env} / {dress} / {q}{"" if who == E["who"] else " / " + who}: {st["drawCalls"]} draw calls, {st["triangles"]} triangles a frame (limits {lim[0]} · {lim[1]})')
                await ctx.close()
    DATA['budget'] = out; old = {}
    if OPT.get('envs') and os.path.exists(path): old = json.load(open(path))      # a subset run keeps the other environments' numbers
    json.dump({**old, **out}, open(path, 'w'), indent=1, ensure_ascii=False)
    for env, E in ENVS.items():
        m = {q: max(out[f'{env}/{d}/{q}']['totalMB'] for d in E['dress']) for q in ('low', 'medium', 'high')}; p = {q: max(out[f'{env}/{d}/{q}']['props']['wanted'] for d in E['dress']) for q in ('medium', 'high')}
        check(m['low'] < m['medium'] < m['high'] and p['medium'] < p['high'], f'budget {env}: each tier is really lighter — worst dressing {m["low"]} / {m["medium"]} / {m["high"]} MiB (low / medium / high)')

# ---------------------------------------------------------------- WebGL context loss
async def sec_lost(b):
    for env in ENVS:
        ctx, pg = await open_env(b, P390, env, name='lost-' + env, touch=True); tag = f'lost {env}'; a1 = ENVS[env]['seats'][0]
        await tap_point(pg, a1, True); await arrive(pg); done = (await qstate(pg))['done']
        for rnd in range(3):
            ok = await ev(pg, f"{ST}.debug.loseContext()"); await pg.wait_for_selector('#qaApp[data-status="lost"]'); st = await qstate(pg)
            gone = await pg.locator('canvas').count() == 0 and await pg.locator('#qeBox').is_hidden() and await pg.locator('#qeNotice').is_visible() and (await pg.get_attribute('#qaApp', 'data-view')) == 'sheet'
            if rnd == 0:
                check(ok and gone and st['reason'] == 'context-lost' and st['flow'] == 'scene-active' and st['done'] == done, f'{tag}: a lost WebGL context drops to the action list with a plain notice; what was chosen is kept ({await pg.locator("#qeNotice").inner_text()})')
                await pg.locator(f'#qeActions [data-action="{ENVS[env]["other"]}"]').tap(); st2 = await qstate(pg)
                check(len(st2['done']) == len(done) + 1, f'{tag}: the scene goes on in the list (an action is chosen there)'); done = st2['done']; await shot(pg, f'lost_{env}_sheet', box=False)
            await pg.locator('[data-k="qe-retry"]').tap(); await stage_ready(pg, npc=True); await adv(pg, 0.4)
        s = await ev(pg, f"{ST}.debug.sample(16)"); h = await ev(pg, f"{ST}.debug.hero()"); marks = await pg.locator('#qeStage .s3-pt[data-state="done"]').count()
        check(s['filled'] / s['total'] > 0.6 and h['onFloor'] and (await qstate(pg))['done'] == done and marks == len(done) and await pg.locator('#qeNotice').is_hidden(), f'{tag}: "try again in 3D" rebuilds the stage — three loss / recovery rounds, the room is drawn again, the {len(done)} chosen actions are still marked on their points')
        await ctx.close()

# ---------------------------------------------------------------- load failures
async def sec_fail(b):
    if OLD_ON: await fail_old(b)
    await fail_any(b)
async def fail_old(b):
    ctx, pg = await new_page(b, P390, name='fail-models', touch=True); await pg.route('**/assets/lifesim/cast/hero-*.glb', lambda r: r.abort())
    await pg.goto(f"{QA}env=home-room&q=low"); await pg.wait_for_selector('#qaApp[data-status="failed"]'); st = await qstate(pg)
    check(st['reason'] == 'load-failed' and await pg.locator('canvas').count() == 0 and await pg.locator('#qeActions .qe-act:not([disabled])').count() == 6 and await pg.locator('[data-k="qe-retry"]').count() == 1, f'fail: when the player\'s model does not arrive the page falls back to the action list (usable) and offers to try again ({await pg.locator("#qeNotice").inner_text()})')
    await shot(pg, 'fail_home_sheet', box=False)
    await pg.locator('[data-k="qe-retry"]').tap(); await pg.wait_for_timeout(300); await pg.wait_for_selector('#qaApp[data-status="failed"]')
    await pg.unroute('**/assets/lifesim/cast/hero-*.glb'); await pg.locator('[data-k="qe-retry"]').tap(); await stage_ready(pg, npc=True)
    check((await ev(pg, f"{ST}.debug.sample(16)"))['filled'] > 150, 'fail: "try again" fails again while the files are blocked, and opens the room once they arrive')
    await ctx.close()
    ctx, pg = await new_page(b, P390, name='fail-code', touch=True); await pg.route('**/vendor/three/build/*.js', lambda r: r.abort())
    await pg.goto(f"{QA}env=flat-first&q=low"); await pg.wait_for_selector('#qaApp[data-status="failed"]')
    check(await pg.locator('#qeActions .qe-act:not([disabled])').count() == 6 and await pg.locator('canvas').count() == 0, 'fail: when three.js itself does not arrive the list is there all the same')
    await pg.unroute('**/vendor/three/build/*.js'); await pg.evaluate("window.__same = 1"); await pg.locator('[data-k="qe-retry"]').tap(); await stage_ready(pg)
    check(await pg.evaluate("window.__same === undefined") and (await ev(pg, f"{ST}.debug.sample(16)"))['filled'] > 150, 'fail: "try again" after the code failed to load reloads the page (a failed module stays failed) and the room opens')
    await ctx.close()
    ctx, pg = await new_page(b, P390, name='fail-npc', touch=True); await pg.route('**/assets/lifesim/cast/parent-*', lambda r: r.abort())
    await pg.goto(f"{QA}env=home-room&q=low"); await stage_ready(pg, npc=True); n = await ev(pg, f"{ST}.debug.npc()")
    check(n['cast'] == 'hero-copy' and await pg.locator('#qeStage [data-point="pt-talk"]').count() == 1, 'fail: when the other person\'s files do not arrive a re-tinted copy of the player stands in — never a missing person')
    await ctx.close()
async def fail_any(b):
    for env in ENVS:
        ctx, pg = await new_page(b, P390, name='fail-props-' + env, touch=True)
        for d in ('rooms', 'props', 'work', 'lisbon'): await pg.route(f'**/assets/lifesim/{d}/*.glb', lambda r: r.abort())
        await pg.goto(f"{QA}env={env}&q=medium&who={ENVS[env]['who']}"); await stage_ready(pg, npc=True); await adv(pg, 0.5); st = await ev(pg, f"{ST}.stats()"); s = await ev(pg, f"{ST}.debug.sample(16)")
        check(st['props']['failed'] == st['props']['wanted'] > 0 and st['env']['props'] == 0 and s['filled'] / s['total'] > 0.6, f'fail ({env}): when no generated prop arrives ({st["props"]["failed"]} of {st["props"]["wanted"]}) the room is complete with the kit\'s stand-ins')
        await tap_point(pg, ENVS[env]['seats'][0], True); h = (await arrive(pg))[-1]; check(h['seat'] == 'sat', f'fail ({env}): and it plays the same (the seat works)')
        await shot(pg, f'fail_props_{env}_390'); await ctx.close()
    for env in [e for e in NEW if e in ENVS]:
        # [life-env2] the environment's own module, the player's model, the other person's files: each failure ends in a usable list or a stand-in
        E = ENVS[env]; ctx, pg = await new_page(b, P390, name='fail-def-' + env, touch=True); await pg.route('**/view3d/env-*.js', lambda r: r.abort() if 'env-views' not in r.request.url and not r.request.url.split('?')[0].endswith(('/env-home.js', '/env-flat.js')) else r.continue_())
        await pg.goto(f"{QA}env={env}&q=low"); await pg.wait_for_selector('#qaApp[data-status="failed"]')
        check(await pg.locator('#qeActions .qe-act:not([disabled])').count() == E['acts'] and await pg.locator('canvas').count() == 0 and await pg.locator('[data-k="qe-retry"]').count() == 1, f'fail ({env}): when the environment\'s own module does not arrive the page falls back to the list of {E["acts"]} actions and offers to try again')
        await ctx.close()
        ctx, pg = await new_page(b, P390, name='fail-hero-' + env, touch=True); await pg.route('**/assets/lifesim/cast/hero-*.glb', lambda r: r.abort())
        await pg.goto(f"{QA}env={env}&q=low"); await pg.wait_for_selector('#qaApp[data-status="failed"]'); st = await qstate(pg)
        check(st['reason'] == 'load-failed' and await pg.locator('#qeActions .qe-act:not([disabled])').count() == E['acts'], f'fail ({env}): when the player\'s model does not arrive — the action list, usable')
        await pg.unroute('**/assets/lifesim/cast/hero-*.glb'); await pg.locator('[data-k="qe-retry"]').tap(); await stage_ready(pg, npc=True)
        check((await ev(pg, f"{ST}.debug.sample(16)"))['filled'] > 150, f'fail ({env}): "try again" opens the place once the files arrive')
        await ctx.close()
        ctx, pg = await new_page(b, P390, name='fail-npc-' + env, touch=True); await pg.route(f"**/assets/lifesim/cast/{E['cast']}*", lambda r: r.abort())
        await pg.goto(f"{QA}env={env}&q=low"); await stage_ready(pg, npc=True); n = await ev(pg, f"{ST}.debug.npc()")
        check(n['cast'] == 'hero-copy' and await pg.locator('#qeStage [data-point="pt-talk"]').count() == 1, f'fail ({env}): when the other person\'s files do not arrive a copy of the player stands in — never a missing person')
        await ctx.close()

# ---------------------------------------------------------------- reduced motion
async def sec_motion(b):
    for env in [e for e in NEW if e in ENVS]:
        ctx, pg = await open_env(b, P390, env, name='motion-' + env, touch=True, reduced='reduce', extra='&intro=1'); st = await ev(pg, f"{ST}.state()")
        await adv(pg, 1.0); await pg.wait_for_timeout(700); r0 = (await ev(pg, f"{ST}.debug.counters"))['renders']; await pg.wait_for_timeout(1500); r1 = (await ev(pg, f"{ST}.debug.counters"))['renders']
        seat = ENVS[env]['seats'][0]; stand = next(p['stand'] for p in await ev(pg, f"{ST}.debug.points()") if p['id'] == seat)
        await ev(pg, f"{ST}.debug.place({stand[0]}, {stand[1]}, 0)"); await ev(pg, f"{ST}.usePoint('{seat}')"); h = await adv(pg, 0.3)
        check(st['reducedMotion'] and st['phase'] == 'play' and r1 == r0 and h['seat'] == 'sat' and not h['travelling'], f'motion ({env}): under reduced motion nothing moves by itself ({r1 - r0} frames in 1.5 s) and a seat is taken at once, without a walk')
        await ctx.close()
    if not OLD_ON: return
    ctx, pg = await open_env(b, P390, 'home-room', name='motion', touch=True, reduced='reduce', extra='&intro=1'); st = await ev(pg, f"{ST}.state()")
    await adv(pg, 1.0); await pg.wait_for_timeout(700); r0 = (await ev(pg, f"{ST}.debug.counters"))['renders']; await pg.wait_for_timeout(1500); r1 = (await ev(pg, f"{ST}.debug.counters"))['renders']
    check(st['reducedMotion'] and st['phase'] == 'play' and r1 == r0, f'motion: under reduced motion there is no camera move on the way in and an unmoving room is not redrawn ({r1 - r0} frames in 1.5 s)')
    await ev(pg, "__envqa.run('talk')"); c = await ev(pg, f"{ST}.debug.camera()"); h = await ev(pg, f"{ST}.debug.hero()"); pts = {p['id']: p for p in await ev(pg, f"{ST}.debug.points()")}
    check(c['name'] == 'talk' and not c['moving'] and abs(h['x'] - pts['pt-talk']['stand'][0]) < 0.05, 'motion: a conversation cuts to its frame and the character is placed, not walked')
    await pg.locator('[data-k="qe-end-talk"]').tap(); await ctx.close()
    ctx, pg = await open_env(b, P390, 'flat-first', name='intro', touch=True, extra='&intro=1&who=none')
    check((await ev(pg, f"{ST}.state()"))['phase'] == 'play' and await cam_ok(pg), 'motion: with full motion the short move into the room ends in play, the camera inside its box')
    await ctx.close()

# ---------------------------------------------------------------- open and close
async def sec_cycles(b):
    for env in ENVS:
        ctx, pg = await open_env(b, P390, env, name='cycles-' + env, touch=True); mem = [await ev(pg, f"{ST}.debug.memory()")]
        for _ in range(6):
            await ev(pg, "__envqa.close()"); gone = await pg.locator('canvas').count(); await ev(pg, "void __envqa.open()"); await stage_ready(pg, npc=True); await adv(pg, 0.3); mem.append(await ev(pg, f"{ST}.debug.memory()"))
        check(gone == 0 and all(m == mem[0] for m in mem) and await pg.locator('canvas').count() == 1, f'cycles {env}: six close / open rounds — the canvas is removed every time and the renderer holds the same resources on every entry ({mem[0]})')
        await ctx.close()

# ---------------------------------------------------------------- axe
async def sec_axe(b):
    if not os.path.exists(AXE): check(False, 'axe: tests/vendor/axe-core/axe.min.js is missing'); return
    for env in ENVS:
        for name, vp, touch, scheme in (('390', P390, True, 'light'), ('1280', DESK, False, 'light'), ('390 dark', P390, True, 'dark')):
            ctx, pg = await open_env(b, vp, env, name=f'axe-{env}-{name}', touch=touch, scheme=scheme); await adv(pg, 0.5); await pg.add_script_tag(path=AXE)
            r = await pg.evaluate("async () => { const r = await axe.run(document, { resultTypes: ['violations'] }); return r.violations.filter((v) => ['serious', 'critical'].includes(v.impact)).map((v) => v.id + ' ×' + v.nodes.length + ' ' + v.nodes[0].target.join(' ')); }")
            check(r == [], f'axe ({env}, {name}): 0 serious / critical violations ({r})')
            await ctx.close()

# ---------------------------------------------------------------- screenshots: every environment × dressing × tier, phone and desktop
async def sec_shots(b):
    n = 0
    for env, E in ENVS.items():
        for dress in E['dress']:
            for q in ('low', 'medium', 'high'):
                for vn in ('390', '1280'):
                    ctx, pg = await open_env(b, VPS[vn], env, q=q, dress=dress, name=f'shot-{env}-{dress}-{q}-{vn}', touch=vn == '390', who=E['who'] if env != 'flat-first' or dress == 'settled' else 'none')
                    await ev(pg, f"{ST}.debug.place({E['at'][0]}, {E['at'][1]}, 0.3)"); await adv(pg, 1.0); s = await ev(pg, f"{ST}.debug.sample(16)")
                    await shot(pg, f'{env}_{dress}_{q}_{vn}'); n += 1
                    if not (s['filled'] / s['total'] > 0.6): check(False, f'shots: {env} {dress} {q} {vn} is mostly backdrop')
                    if q == 'high' and vn == '1280': await ev(pg, f"{ST}.debug.top(true)"); await shot(pg, f'plan_{env}_{dress}'); n += 1
                    await ctx.close()
    want_n = sum(len(E['dress']) * 7 for E in ENVS.values())
    check(n == want_n, f'shots: {n} pictures ({len(ENVS)} environments × their dressings × 3 tiers × 2 screens, and a plan of each dressing) in {SHOT}')
    # the seated conversation of each room: the other person on their seat, the player on theirs, both in the talk frame
    for env, E in ENVS.items():
        for vn in ('390', '1280'):
            ctx, pg = await open_env(b, VPS[vn], env, q='medium', dress=E['dress'][-1 if env in NEW else 1], name=f'shot-sit-talk-{env}-{vn}', touch=vn == '390', who=E['who'], extra='&pose=sit')
            for _ in range(120):
                await adv(pg, 0.3); npc = await ev(pg, f"{ST}.debug.npc()")
                if npc['seat'] == 'sat' and npc['sit'] == 'idle': break
            await ev(pg, f"{ST}.usePoint('{E['seats'][-1]}')"); h = (await arrive(pg))[-1]; await adv(pg, 1.0); await shot(pg, f'sit_both_{env}_{vn}')
            await ev(pg, "__envqa.run('talk')"); await arrive(pg); await adv(pg, 2.0); st = await ev(pg, f"{ST}.state()"); h = await ev(pg, f"{ST}.debug.hero()"); npc = await ev(pg, f"{ST}.debug.npc()"); ppl = MAIN(await ev(pg, f"{ST}.debug.people()")); box = await pg.locator('#qeBox').bounding_box()
            inpic = len(ppl) == 2 and all(0 <= q['head'][0] and q['head'][2] <= box['width'] and 0 <= q['head'][1] and q['head'][3] <= box['height'] for q in ppl)
            tall = all(q['body'][3] - q['head'][1] > 1.6 * (q['head'][3] - q['head'][1]) for q in ppl)
            check(st['flow'] == 'dialogue' and st['camera'] == 'talk' and h['seat'] == 'sat' and npc['sit'] == 'idle' and npc['clip'] == 'talk' and inpic and tall, f'shots: the seated conversation in {env} at {vn} — both stay seated, the other person talks, both heads are in the talk frame ({h["seat"]}, {npc["sit"]}, {npc["clip"]}, {st["camera"]})')
            await shot(pg, f'sit_talk_{env}_{vn}'); await ctx.close()

async def main():
    os.makedirs(SHOT, exist_ok=True)
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=FB.chrome_args('offline', ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--js-flags=--expose-gc']))
        secs = [('gate', sec_gate), ('load', sec_load), ('walk', sec_walk), ('keys', sec_keys), ('npc', sec_npc), ('npc2', sec_npc2), ('dress', sec_dress), ('dress2', sec_dress2), ('tap', sec_tap), ('seat', sec_seat), ('extra', sec_extra), ('budget', sec_budget), ('lost', sec_lost), ('fail', sec_fail), ('motion', sec_motion), ('cycles', sec_cycles), ('axe', sec_axe), ('shots', sec_shots)]
        for name, fn in secs:
            if not want(name): continue
            log('--- ' + name)
            try: await fn(b)
            except Exception as e: check(False, f'{name}: the section stopped — {type(e).__name__}: {str(e)[:300]}')
        await b.close()
    for s in SINKS:
        if getattr(s, 'violations', None): check(False, f'the Supabase guard recorded a request: {s.violations[:2]}')
    check(not ERRS, f'no page error and no console error in any section ({ERRS[:3]})')
    ok = sum(1 for r in results if r[0]); bad = [r[1] for r in results if not r[0]]
    log(f'\n{ok} passed, {len(bad)} failed'); [log('  ✘ ' + m[:300]) for m in bad]
    sys.exit(1 if bad else 0)
asyncio.run(main())
