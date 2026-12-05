# Auto camera e2e (3D board): on every roll the camera frames the pawn and its landing tile inside the unobstructed safe rect;
# a manual orbit is not fought; "מצלמה אוטומטית" off = the live game's follow camera (it follows the pawn at the fixed distance,
# keeps the user's orbit and zoom, never zooms out for a move; the pawn stays on screen for 10 turns); on = back to the good framing on the
# next roll; "מרכז עליי" recentres on demand; the setting persists; reduced motion cuts; wheel / pinch zoom still work; the 2D
# board has no camera tools. Viewports: 390×844, 360×640, 844×390 / 740×360 / 915×412 (landscape phones: the side rail), 1280×800.
# Landscape phones (the side rail, css @media (orientation:landscape) and (max-height:500px)): the safe rect is ≥ 55 % of the
# viewport, the pawn is ≥ 40 px tall at rest and inside the safe rect, nothing is on top of it after a roll; the "עוד" drawer and
# the report drawer open over the board on demand and close again (click, keyboard, Esc, a tap outside, a roll) without leaving
# the board covered; every rail control is ≥ 44 px, inside the viewport and not covered. 360×640: the free band is ≥ 240 px and
# the turn chip never overlaps a toast.
# Test copy (no lobby, built-in picker) on PORT_BASE+0, offline fake-backend guard, chrome --no-proxy-server, swiftshader.
# Usage: SRC=<checkout> COPY_DIR=/tmp/cam PORT_BASE=15560 bash tests/serve_copies.sh
#        python3 tests/auto_camera_e2e.py [--base=http://localhost:15560/index.html] [--shots=DIR --tag=after]
#          [--sizes=p390,p360,land,land740,land915,desk] [--only=frame,toggle,persist,reduced,zoom,d2,rail,railfit,offfollow,histp,zoomcap,rotfocus] [--rolls=4]
# railfit: every world of the picker (w1–w4, history) at 844×390, 740×360, 915×412 with an extra rail button and a long mentor line —
#   no rail element overlaps another, every control's centre is hit-testable, the mentor's avatar / name / 🔊 show, the history panel
#   covers neither the safe rect nor a rail control. histp: the history panel at 390×844 / 1280×800 is not under the board tools.
# zoomcap: at 390×844 a move never shrinks the tiles below 1/1.3 of their resting size (the labels stay legible).
import asyncio, json, os, sys, time
from playwright.async_api import async_playwright
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import fakebackend as FB
MODE = FB.mode_from_argv()
OPT = dict(a[2:].split('=', 1) if '=' in a else (a[2:], '1') for a in sys.argv[1:] if a.startswith('--'))
BASE = OPT.get('base') or f"http://localhost:{int(os.environ.get('PORT_BASE', '9500'))}/index.html"
SHOTS = OPT.get('shots'); TAG = OPT.get('tag', 'after')
ONLY = set(OPT['only'].split(',')) if OPT.get('only') else None
SIZES = OPT.get('sizes', 'p390,p360,land,land740,land915,desk').split(',')
ROLLS = int(OPT.get('rolls', '4'))
VP = {'p390': {'width': 390, 'height': 844}, 'p360': {'width': 360, 'height': 640}, 'land': {'width': 844, 'height': 390}, 'land740': {'width': 740, 'height': 360},
      'land915': {'width': 915, 'height': 412}, 'desk': {'width': 1280, 'height': 800}, 'tab': {'width': 768, 'height': 1024}}
LAND = ('land', 'land740', 'land915')
ARGS = FB.chrome_args(MODE, ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'])
SEED = "localStorage.setItem('rr2-onboarded','1'); localStorage.setItem('rr2-coach', JSON.stringify({w1:true,w2:true,w3:true,w4:true}));"
RESULTS = []; ERRS = []; SINKS = []; INFO = []
if SHOTS: os.makedirs(SHOTS, exist_ok=True)
def log(*a): print(time.strftime('%H:%M:%S'), *a, flush=True)
def check(sc, name, cond, detail=''):
    RESULTS.append((sc, name, bool(cond), str(detail)[:400])); log(('PASS' if cond else 'FAIL'), f'[{sc}]', name, '' if cond else str(detail)[:400])
    return bool(cond)
def info(sc, text): INFO.append(f'[{sc}] {text}'); log('INFO', f'[{sc}]', text)
want = lambda s: ONLY is None or s in ONLY

async def page(b, tag, vp, q='', mobile=False, init=None, **kw):
    ctx = await b.new_context(viewport=vp, device_scale_factor=1, has_touch=mobile, is_mobile=mobile, **kw, **FB.new_context_kwargs())
    SINKS.append(await FB.install_mode(ctx, FB.FakeBackend() if MODE == 'offline' else None, MODE))
    await ctx.add_init_script(SEED)
    if init: await ctx.add_init_script(init)
    pg = await ctx.new_page(); pg.set_default_timeout(120000)
    def con(m):
        if m.type != 'error': return
        url = (m.location or {}).get('url', '')
        if 'lobby' in url or 'progress.js' in url or ('Failed to load resource' in m.text and (url == '' or 'lobby' in url or 'rr_' in url)): return
        ERRS.append(f'{tag} console: {m.text} @ {url}'); log('CONSOLE-ERR', tag, m.text, url)
    pg.on('console', con); pg.on('pageerror', lambda e: (ERRS.append(f'{tag} pageerror: {e}'), log('PAGEERR', tag, e)))
    await pg.goto(BASE + q)
    return ctx, pg

async def start(pg, world='w1'):
    await pg.wait_for_selector('.fbworld', timeout=120000)
    await pg.click(f'.fbworld[data-w={world}]'); await pg.wait_for_timeout(300)
    await pg.locator('.prof').nth(0).click(); await pg.click('#fbGo')
    await pg.wait_for_selector('#start', state='hidden', timeout=60000)
    await pg.wait_for_function("() => !document.querySelector('#roll').disabled || !document.querySelector('#evm').hidden", timeout=180000)
    await hide_coach(pg)

async def hide_coach(pg):
    for _ in range(4):
        if await pg.locator('#coach:not([hidden]) [data-c="next"]').count():
            await pg.click('#coach [data-c="next"]'); await pg.wait_for_timeout(300)
        else: break

async def shot(pg, name):
    if not SHOTS: return
    await pg.wait_for_timeout(200)
    await pg.screenshot(path=f'{SHOTS}/{TAG}_{name}.png')

STATE = """() => ({ roll: !document.querySelector('#roll').disabled, card: !document.querySelector('#evm').hidden, gm: !document.querySelector('#gm').hidden,
  start: !document.querySelector('#start').hidden, type: (document.querySelector('#evCard').className.match(/ev-(\\w+)/)||[])[1]||null })"""

async def idle(pg, timeout=120):
    t0 = time.time()
    while time.time() - t0 < timeout:
        s = await pg.evaluate(STATE)
        if s['gm']:
            b = pg.locator('#gm .acts button.primary')
            if await b.count(): await b.first.click(); await pg.wait_for_timeout(300); continue
        if s['card'] or s['roll'] or s['start']: return s
        if await pg.evaluate("() => { const x = document.querySelector('#story'); return !!x && !x.hidden && !!document.querySelector('#stGo'); }"):
            await pg.click('#stGo'); await pg.wait_for_timeout(300); continue
        await hide_coach(pg)
        await pg.wait_for_timeout(200)
    raise Exception('stuck: ' + json.dumps(await pg.evaluate(STATE)))

async def answer(pg, s):
    card = pg.locator('#evCard')
    if s['type'] == 'trade':
        await card.locator('[data-o="done"]').click(); return
    btns = card.locator('button[data-o]:not([disabled])')
    n = await btns.count()
    if not n: return
    await btns.nth(n - 1).click()          # the last option: pass / skip where there is one (keeps the game short)
    await pg.wait_for_timeout(300)
    d = card.locator('button[data-o="done"]')
    if await pg.is_visible('#evm') and await d.count() and await d.first.is_visible(): await d.first.click()

async def to_roll(pg):
    """answer cards until the roll button is enabled"""
    for _ in range(12):
        s = await idle(pg)
        if s['card']: await answer(pg, s); await pg.wait_for_timeout(500); continue
        return s
    raise Exception('cards never end')

# the pawn on screen + the camera + the scene's safe rect (the unobstructed part of the canvas the camera frames into)
PROBE = """Promise.all([import('/js/scene.js'), import('/js/game.js')]).then(([s, g]) => { const c = s.cameraState(); const a = g.cityAudit();
  const q = (sel) => { const e = document.querySelector(sel); if (!e || !e.getClientRects().length || getComputedStyle(e).opacity === '0' || !e.textContent.trim()) return null; const r = e.getBoundingClientRect(); return { x0: r.left, y0: r.top, x1: r.right, y1: r.bottom }; };
  return { ct: q('#turnChip.on'), tt: q('#toast.on'), pawn: s.pawnScreen(), safe: c.safe, cam: { pos: c.pos, target: c.target, az: c.az, az0: c.az0, user: c.user, zoom: c.zoom, auto: c.auto, move: c.move, moving: c.moving, interacting: c.interacting, mode: c.mode, dist: c.dist, goalDist: c.goalDist },
    pos: a ? a.pos : null, pawnTile: a ? a.pawnTile : null, t: performance.now() }; })"""
CAM = "import('/js/scene.js').then(s => s.cameraState())"
# what is on top of the pawn's body: the canvas, or which panel
TOP = """(pts) => pts.map(([x, y]) => { const e = document.elementFromPoint(x, y); if (!e) return 'none'; if (e.id === 'c') return 'canvas';
  const p = e.closest('#hud, #bar, #sheet, #goalPanel, #hLifeMore, #boardTools, #toast, #turnChip, #evm, #gm, #coach'); return p ? '#' + p.id : (e.id ? '#' + e.id : e.tagName + '.' + e.className); })"""

# 360×640: the safe rect's height and the part of it above the board tools row
BAND = """() => import('/js/scene.js').then(s => { const sf = s.cameraState().safe; const t = [...document.querySelectorAll('#boardTools .ibtn')].filter(b => !b.hidden && b.getClientRects().length).map(b => b.getBoundingClientRect().top);
  return sf ? { safeH: Math.round(sf.y1 - sf.y0), y0: Math.round(sf.y0), y1: Math.round(sf.y1), toolsTop: t.length ? Math.round(Math.min(...t)) : null, aboveTools: Math.round((t.length ? Math.min(...t) : sf.y1) - sf.y0) } : null; })"""

def inside(pt, safe, m=0.0):
    return pt and safe and pt['x'] >= safe['x0'] + m - 0.5 and pt['x'] <= safe['x1'] - m + 0.5 and pt['y'] >= safe['y0'] + m - 0.5 and pt['y'] <= safe['y1'] - m + 0.5

async def settle(pg, timeout=8.0):
    """wait until the camera stops (swiftshader frames are slow: generous)"""
    t0 = time.time(); c = None
    while time.time() - t0 < timeout:
        c = await pg.evaluate(CAM)
        if not c['moving'] and not c['interacting']: return c, time.time() - t0
        await pg.wait_for_timeout(120)
    return c, time.time() - t0

CHIP = """() => { const c = document.querySelector('#turnChip'); if (!c || !c.classList.contains('on') || !c.textContent) return null; const r = c.getBoundingClientRect(); return { x0: r.left, y0: r.top, x1: r.right, y1: r.bottom, text: c.textContent }; }"""
async def roll_and_watch(pg, mid_shot=None):
    """click roll; sample the pawn / camera through the whole turn; returns (samples, state after)"""
    await pg.click('#roll'); samples = []
    t0 = time.time(); shot_done = False; busy = False
    while time.time() - t0 < 60:
        samples.append(await pg.evaluate(PROBE))
        if mid_shot and not shot_done and samples[-1]['cam']['move'] and len([x for x in samples if x['cam']['move']]) >= 3:
            shot_done = True; await shot(pg, mid_shot)
        s = await pg.evaluate(STATE)
        busy = busy or not s['roll']               # the turn has started (the roll button is disabled while it runs)
        if (s['roll'] or s['card'] or s['gm']) and (busy or time.time() - t0 > 4): break
        await pg.wait_for_timeout(110)
    return samples, s

async def still_cam(pg, timeout=10.0):
    """wait until the camera position stops changing (three equal samples 250 ms apart)"""
    # render on demand stops drawing ~0.6 s after the last camera change; under a loaded software GL a frame can take longer
    # than that and leave a tail of inertia for the next frame that is drawn — keep the loop awake so the tail plays out here
    t0 = time.time(); last = None; same = 0
    while time.time() - t0 < timeout:
        c = await pg.evaluate("import('/js/scene.js').then(s => { s.wake(1500); return s.cameraState(); })"); cur = c['pos'] + c['target']
        same = same + 1 if last is not None and max(abs(a - b2) for a, b2 in zip(cur, last)) < 0.005 else 0
        if same >= 2: return c
        last = cur; await pg.wait_for_timeout(250)
    return c

async def drag(pg, dx=130, dy=0):
    c = await pg.evaluate(CAM); sf = c['safe']
    x = (sf['x0'] + sf['x1']) / 2; y = (sf['y0'] + sf['y1']) / 2
    # start on the canvas itself (a landscape phone: the hole is small — any canvas point will do)
    top = await pg.evaluate(TOP, [[x, y]])
    if top[0] != 'canvas':
        pt = await pg.evaluate("""() => { for (let y = 20; y < innerHeight; y += 12) for (let x = 20; x < innerWidth; x += 12) { const e = document.elementFromPoint(x, y); if (e && e.id === 'c') return [x, y]; } return null; }""")
        if not pt: return False
        x, y = pt
    await pg.mouse.move(x, y); await pg.mouse.down(); await pg.mouse.move(x + dx / 2, y + dy / 2, steps=4); await pg.mouse.move(x + dx, y + dy, steps=4); await pg.mouse.up()
    await still_cam(pg)                # OrbitControls damping inertia runs on for a while after the gesture (longer on software GL)
    return True

CHIPPLACE = """() => { const c = document.querySelector('#turnChip.on'); if (!c || !c.textContent) return null; const r = c.getBoundingClientRect(); const cs = getComputedStyle(document.documentElement);
  const v = (k) => parseFloat(cs.getPropertyValue(k)); const ov = (a, b) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1;
  const tools = [...document.querySelectorAll('#boardTools > .ibtn')].filter(b => !b.hidden && b.getClientRects().length).filter(b => ov(b.getBoundingClientRect(), r)).map(b => b.id);
  const lh = parseFloat(getComputedStyle(c).lineHeight) || 18;
  return { r: [r.left, r.top, r.right, r.bottom].map(Math.round), w: Math.round(r.width), tools, row: r.bottom <= v('--fr-y1') + 1 && r.bottom >= v('--fr-y1') - 60, lines: Math.round((r.height - 10) / lh),
    cx: Math.round((r.left + r.right) / 2), fcx: Math.round((v('--fr-x0') + v('--fr-x1')) / 2), text: c.textContent }; }"""
async def run_frame(b, size):
    """several rolls: the pawn stays inside the safe rect during the move and after it; nothing covers it; before/after shots"""
    sc = f'frame-{size}'; mobile = size != 'desk'
    ctx, pg = await page(b, sc, VP[size], mobile=mobile)
    await start(pg, 'w1'); await pg.wait_for_timeout(3500)
    await to_roll(pg); await settle(pg)
    await shot(pg, f'{size}_0start')
    btn = await pg.evaluate("""() => { const a = document.querySelector('#autoCamBtn'), h = document.querySelector('#homeViewBtn'); const r = (e) => { const q = e.getBoundingClientRect(); return { w: q.width, h: q.height, vis: !e.hidden && e.getClientRects().length > 0, x: q.left, y: q.top }; };
      return a && h ? { a: { ...r(a), tag: a.tagName, name: a.getAttribute('aria-label'), pressed: a.getAttribute('aria-pressed'), text: a.title, desc: (document.getElementById(a.getAttribute('aria-describedby')) || {}).textContent || '', tab: a.tabIndex, top: (e => e && (e === a || a.contains(e)))(document.elementFromPoint(r(a).x + r(a).w / 2, r(a).y + r(a).h / 2)) },
        h: { ...r(h), name: h.getAttribute('aria-label'), tab: h.tabIndex } } : null; }""")
    check(sc, 'the toggle is a compact <button> named "מצלמה אוטומטית", described "מצלמה אוטומטית — ממסגרת את המהלך…", pressed (on by default), 44 × 44 px, in the tab order, not covered',
          btn and btn['a']['tag'] == 'BUTTON' and btn['a']['name'] == 'מצלמה אוטומטית' and btn['a']['desc'].startswith('מצלמה אוטומטית — ממסגרת את המהלך') and btn['a']['pressed'] == 'true' and 'פועלת' in btn['a']['text']
          and btn['a']['vis'] and 44 <= btn['a']['h'] <= 46 and 44 <= btn['a']['w'] <= 46 and btn['a']['tab'] >= 0 and btn['a']['top'], btn)
    tw = await pg.evaluate("() => { const r = document.querySelector('#boardTools').getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)]; }")
    if size not in LAND: check(sc, 'the board tools row stays compact: 3 icon buttons (≤ 156 px wide, 44 px tall)', tw[0] <= 156 and tw[1] <= 46, tw)
    check(sc, 'the recenter button is named "מרכז עליי…", visible, ≥ 44 px', btn and btn['h']['name'].startswith('מרכז עליי') and btn['h']['vis'] and btn['h']['w'] >= 44 and btn['h']['h'] >= 44, btn)
    p0 = await pg.evaluate(PROBE)
    check(sc, 'before the first roll: the pawn (foot and head) is inside the safe rect', inside(p0['pawn']['foot'], p0['safe']) and inside(p0['pawn']['head'], p0['safe']), p0)
    small = min(p0['safe']['x1'] - p0['safe']['x0'], p0['safe']['y1'] - p0['safe']['y0'])
    W, H = VP[size]['width'], VP[size]['height']; area = lambda sf: (sf['x1'] - sf['x0']) * (sf['y1'] - sf['y0']) / (W * H)
    info(sc, f"safe rect {[round(p0['safe'][k]) for k in ('x0', 'y0', 'x1', 'y1')]} = {area(p0['safe']) * 100:.1f} % of the viewport; pawn {p0['pawn']['px']:.0f} px tall")
    if size in LAND:
        check(sc, 'landscape phone (side rail): the safe rect is ≥ 55 % of the viewport', area(p0['safe']) >= 0.55, (p0['safe'], round(area(p0['safe']), 3)))
        check(sc, 'landscape phone: before the first roll the pawn is ≥ 40 px tall', p0['pawn']['px'] >= 40, p0['pawn']['px'])
    if size == 'p360':
        band = await pg.evaluate(BAND)
        info(sc, f'360×640 free band: {band}')
        check(sc, '360×640: the free band between the HUD and the bar (the safe rect) is ≥ 240 px tall', band and band['safeH'] >= 240, band)
        check(sc, '360×640: the band above the board tools row is ≥ 230 px tall (the pawn stands there)', band and band['aboveTools'] >= 230, band)
    chips = []
    for k in range(1, ROLLS + 1):
        await to_roll(pg); await settle(pg)
        samples, s = await roll_and_watch(pg, f'{size}_{k}a_move' if SHOTS and k <= 3 else None)
        chips += [x for x in samples if x.get('ct')]
        await settle(pg); chip = await pg.evaluate(CHIP); pc = await pg.evaluate(PROBE)
        if chip and size not in LAND:   # the turn chip keeps its live place: the free rect's bottom row, centred (beside the tools on a phone)
            cp = await pg.evaluate(CHIPPLACE)
            check(sc, f'roll {k}: the turn chip is in the free rect\'s bottom row, on one line when short, not over a board tool' + (' — centred as in the live game' if size == 'desk' else ''),
                  cp and not cp['tools'] and cp['row'] and (cp['lines'] <= 1 or cp['w'] > 150) and (size != 'desk' or abs(cp['cx'] - cp['fcx']) <= 2), cp)
        if chip and pc['pawn']:
            hit = [n for n in ('foot', 'mid', 'head') if chip['x0'] - 2 <= pc['pawn'][n]['x'] <= chip['x1'] + 2 and chip['y0'] - 2 <= pc['pawn'][n]['y'] <= chip['y1'] + 2]
            check(sc, f'roll {k}: the turn chip ("{chip["text"]}") is not on top of the pawn', not hit, (chip, pc['pawn']))
        # during the whole turn (dice, hops): the pawn's body never leaves the safe rect
        out = [x for x in samples if x['pawn'] and not (inside(x['pawn']['mid'], x['safe']) and inside(x['pawn']['foot'], x['safe']))]
        moved = len({(round(x['pawn']['foot']['x']), round(x['pawn']['foot']['y'])) for x in samples if x['pawn']}) > 1
        check(sc, f'roll {k}: during the dice and the hops the pawn stays inside the safe rect ({len(samples)} samples)', not out and len(samples) >= 3, [(x['pawn']['foot'], x['safe']) for x in out][:2])
        c, dt = await settle(pg)
        p = await pg.evaluate(PROBE)
        check(sc, f'roll {k}: after the landing the camera rests (not moving) with the pawn — foot and head — inside the safe rect', not c['moving'] and inside(p['pawn']['foot'], p['safe']) and inside(p['pawn']['head'], p['safe']) and p['pawnTile'] == p['pos'], (p['pawn'], p['safe'], c['moving']))
        cx = (p['safe']['x0'] + p['safe']['x1']) / 2; cy = (p['safe']['y0'] + p['safe']['y1']) / 2
        dx = abs(p['pawn']['mid']['x'] - cx) / max(1, p['safe']['x1'] - p['safe']['x0']); dy = abs(p['pawn']['mid']['y'] - cy) / max(1, p['safe']['y1'] - p['safe']['y0'])
        check(sc, f'roll {k}: the pawn rests near the middle of the safe rect (within 30 % of its size)', dx <= 0.3 and dy <= 0.3, (round(dx, 2), round(dy, 2)))
        check(sc, f'roll {k}: default angle, no user orbit left, camera above the board', abs(p['cam']['az'] - p['cam']['az0']) < 0.05 and not p['cam']['user'] and p['cam']['pos'][1] > 3, p['cam'])
        if small >= 200: check(sc, f'roll {k}: the pawn is not tiny (≥ 30 px tall)', p['pawn']['px'] >= 30, p['pawn']['px'])
        else: info(sc, f'roll {k}: safe rect only {round(small)} px on its short side — pawn {round(p["pawn"]["px"])} px tall')
        if size in LAND:
            check(sc, f'roll {k}: landscape phone — at rest the pawn is ≥ 40 px tall', p['pawn']['px'] >= 40, p['pawn']['px'])
            check(sc, f'roll {k}: landscape phone — the safe rect is still ≥ 55 % of the viewport', area(p['safe']) >= 0.55, (p['safe'], round(area(p['safe']), 3)))
        await to_roll(pg); await pg.wait_for_timeout(400)
        p = await pg.evaluate(PROBE)
        tops = await pg.evaluate(TOP, [[p['pawn']['foot']['x'], p['pawn']['foot']['y']], [p['pawn']['mid']['x'], p['pawn']['mid']['y']], [p['pawn']['head']['x'], p['pawn']['head']['y']]])
        hard = [t for t in tops if t in ('#hud', '#bar', '#sheet', '#goalPanel', '#hLifeMore')]
        check(sc, f'roll {k}: no panel (HUD / bar / report) is on top of the pawn', not hard, tops)
        soft = [t for t in tops if t not in ('canvas', '#hud', '#bar', '#sheet', '#goalPanel', '#hLifeMore')]
        if size in LAND:   # was a KNOWN LIMIT (the board tools docked in the one small hole): the side rail leaves the board free
            check(sc, f'roll {k}: landscape phone — nothing at all (tool, chip, toast with a button, panel) is on top of the pawn', all(t == 'canvas' for t in tops), tops)
        elif soft: check(sc, f'roll {k}: no floating tool / chip on top of the pawn', all(t == '#toast' for t in soft), tops)
        await shot(pg, f'{size}_{k}b_rest')
    if size in ('p360', 'p390'):
        bad = [x['ct'] for x in chips if x.get('tt') and not (x['ct']['x1'] <= x['tt']['x0'] or x['tt']['x1'] <= x['ct']['x0'] or x['ct']['y1'] <= x['tt']['y0'] or x['tt']['y1'] <= x['ct']['y0'])]
        check(sc, f'the turn chip never overlaps a toast ({len(chips)} samples with the chip on, {len([x for x in chips if x.get("tt")])} with a toast too)', not bad, bad[:2])
    await ctx.close()

async def run_toggle(b, size):
    """manual orbit vs the auto camera: on → not fought, back on the next roll; off → never moves; recenter on demand"""
    sc = f'toggle-{size}'; mobile = size != 'desk'
    ctx, pg = await page(b, sc, VP[size], mobile=mobile)
    await start(pg, 'w1'); await pg.wait_for_timeout(3500)
    await to_roll(pg); await settle(pg)
    # ---- ON: a drag is kept (not fought), the next roll returns
    ok = await drag(pg, 140, 0)
    c1 = await pg.evaluate(CAM)
    check(sc, 'ON: a drag orbits the camera (user orbit recorded)', ok and c1['user'] and abs(c1['az'] - c1['az0']) > 0.15, c1)
    await pg.wait_for_timeout(1500); c2 = await pg.evaluate(CAM)
    check(sc, 'ON: after the gesture the camera stays where the user put it (no drift back while idle)', abs(c2['az'] - c1['az']) < 0.03 and c2['user'], (c1['az'], c2['az']))
    await shot(pg, f'{size}_t1_dragged')
    samples, s = await roll_and_watch(pg); c3, _ = await settle(pg); p3 = await pg.evaluate(PROBE)
    check(sc, 'ON: the next roll returns to the good framing (default angle, pawn inside the safe rect)', abs(c3['az'] - c3['az0']) < 0.05 and not c3['user'] and inside(p3['pawn']['foot'], p3['safe']) and inside(p3['pawn']['head'], p3['safe']), (c3['az'], c3['az0'], p3['pawn'], p3['safe']))
    await to_roll(pg); await settle(pg)
    # ---- recenter in ON
    await drag(pg, -120, 0); c4 = await pg.evaluate(CAM)
    await pg.click('#homeViewBtn'); c5, _ = await settle(pg); p5 = await pg.evaluate(PROBE)
    check(sc, 'ON: "מרכז עליי" returns at once (no roll needed)', c4['user'] and abs(c4['az'] - c4['az0']) > 0.1 and abs(c5['az'] - c5['az0']) < 0.05 and not c5['user'] and inside(p5['pawn']['foot'], p5['safe']), (c4['az'], c5['az'], c5['az0']))
    # ---- OFF: keyboard (focus + Space) switches it off
    await pg.focus('#autoCamBtn'); await pg.keyboard.press('Space'); await pg.wait_for_timeout(300)
    st = await pg.evaluate("""() => import('/js/scene.js').then(s => { const a = document.querySelector('#autoCamBtn'); return { pressed: a.getAttribute('aria-pressed'), text: a.title, desc: (document.getElementById(a.getAttribute('aria-describedby')) || {}).textContent || '', auto: s.autoCamera(), saved: JSON.parse(localStorage.getItem('rr2-settings') || '{}').autoCam, focus: document.activeElement === a }; })""")
    check(sc, 'keyboard: Space on the focused toggle switches the auto camera off (aria-pressed=false, title "כבויה", scene off, saved in rr2-settings)', st['pressed'] == 'false' and 'כבויה' in st['text'] and st['auto'] is False and st['saved'] is False and st['focus'], st)
    c5b, _ = await settle(pg)
    check(sc, 'OFF: switching off goes to the live follow framing (target = the pawn\'s tile, the fixed follow distance)', on_pawn(c5b), (c5b['target'], c5b['focus']))
    await drag(pg, 150, 30); c6 = await pg.evaluate(CAM)
    await shot(pg, f'{size}_t2_off_dragged')
    samples, s = await roll_and_watch(pg); c7, _ = await settle(pg)
    # the live follow camera: no move framing (no zoom-out), the user's orbit and zoom kept, the camera chases the pawn's tile
    gd = [x['cam']['goalDist'] for x in samples]
    check(sc, 'OFF: a roll keeps the user\'s orbit and zoom (no reset, no zoom-out: the goal distance never changes)', c7['user'] and abs(c7['az'] - c6['az']) < 0.03
          and abs((c7['zoom'] or 1) - (c6['zoom'] or 1)) < 1e-3 and max(gd) - min(gd) < 0.05, (c6['az'], c7['az'], c6['zoom'], c7['zoom'], min(gd), max(gd)))
    check(sc, 'OFF: the camera follows the pawn (after the turn its target is the pawn\'s tile)', on_pawn(c7), (c7['target'], c7['focus']))
    await shot(pg, f'{size}_t3_off_after_roll')
    await to_roll(pg); await pg.wait_for_timeout(500)
    # a HUD change / resize in OFF keeps the user's orbit (as the live game did)
    await pg.evaluate("import('/js/game.js').then(() => dispatchEvent(new Event('resize')))"); await pg.wait_for_timeout(700); c8, _ = await settle(pg)
    check(sc, 'OFF: a resize event / HUD change keeps the user\'s orbit and zoom and stays on the pawn', c8['user'] and abs(c8['az'] - c7['az']) < 0.03 and on_pawn(c8), (c7['az'], c8['az'], c8['target']))
    # recenter still works on demand in OFF
    await pg.click('#homeViewBtn'); c9, _ = await settle(pg); p9 = await pg.evaluate(PROBE)
    check(sc, 'OFF: "מרכז עליי" drops the user\'s orbit (default angle, pawn inside the safe rect)', abs(c9['az'] - c9['az0']) < 0.05 and not c9['user'] and inside(p9['pawn']['foot'], p9['safe']) and inside(p9['pawn']['head'], p9['safe']) and not c9['auto'], (c9['az'], c9['az0'], p9['pawn'], p9['safe']))
    await to_roll(pg); await pg.wait_for_timeout(300)
    # ---- back ON by click: recentres immediately
    await drag(pg, 120, 0)
    await pg.click('#autoCamBtn'); c11, _ = await settle(pg); p11 = await pg.evaluate(PROBE)
    st = await pg.evaluate("() => ({ pressed: document.querySelector('#autoCamBtn').getAttribute('aria-pressed'), saved: JSON.parse(localStorage.getItem('rr2-settings') || '{}').autoCam })")
    check(sc, 'turning it back ON recentres immediately (no roll) and saves the setting', st['pressed'] == 'true' and st['saved'] is True and c11['auto'] and abs(c11['az'] - c11['az0']) < 0.05 and not c11['user'] and inside(p11['pawn']['foot'], p11['safe']) and inside(p11['pawn']['head'], p11['safe']), (st, c11['az'], c11['az0']))
    await shot(pg, f'{size}_t4_on_again')
    # the overview button still works with the auto camera (and a roll keeps the overview)
    await pg.click('#camBtn'); c12, _ = await settle(pg)
    samples, s = await roll_and_watch(pg); c13, _ = await settle(pg)
    check(sc, 'the overview button still switches to the whole board and a roll keeps it', c12['mode'] == 'overview' and c13['mode'] == 'overview' and abs(c13['target'][0]) < 0.1 and abs(c13['target'][2]) < 0.1, (c12['mode'], c13['mode'], c13['target']))
    await ctx.close()

def on_pawn(c, tol=0.08):
    """the live follow camera at rest: it looks at the pawn's tile (focus) — x / z, at the target height 0.3"""
    return abs(c['target'][0] - c['focus'][0]) < tol and abs(c['target'][2] - c['focus'][2]) < tol

async def run_persist(b, size):
    sc = f'persist-{size}'; mobile = size != 'desk'
    ctx, pg = await page(b, sc, VP[size], mobile=mobile)
    await start(pg, 'w1'); await pg.wait_for_timeout(2500); await to_roll(pg)
    await pg.click('#autoCamBtn'); await pg.wait_for_timeout(300)
    await pg.reload(); await start(pg, 'w1'); await pg.wait_for_timeout(2500); await to_roll(pg)
    st = await pg.evaluate("""() => import('/js/scene.js').then(s => ({ pressed: document.querySelector('#autoCamBtn').getAttribute('aria-pressed'), text: document.querySelector('#autoCamBtn').title, auto: s.autoCamera(), saved: JSON.parse(localStorage.getItem('rr2-settings') || '{}') }))""")
    check(sc, 'OFF persists across a reload (button, scene, rr2-settings.autoCam=false; the other settings are kept)', st['pressed'] == 'false' and st['auto'] is False and st['saved'].get('autoCam') is False and 'כבויה' in st['text'], st)
    samples, s = await roll_and_watch(pg); c1, _ = await settle(pg)
    gd = [x['cam']['goalDist'] for x in samples]
    check(sc, 'after the reload (OFF) a roll follows the pawn at the fixed distance (live follow camera)', on_pawn(c1) and max(gd) - min(gd) < 0.05, (c1['target'], c1['focus'], min(gd), max(gd)))
    await to_roll(pg)
    await pg.click('#autoCamBtn'); await pg.wait_for_timeout(300)
    await pg.reload(); await start(pg, 'w1'); await pg.wait_for_timeout(2500)
    st = await pg.evaluate("""() => import('/js/scene.js').then(s => ({ pressed: document.querySelector('#autoCamBtn').getAttribute('aria-pressed'), auto: s.autoCamera(), saved: JSON.parse(localStorage.getItem('rr2-settings') || '{}').autoCam }))""")
    check(sc, 'ON persists across a reload too', st['pressed'] == 'true' and st['auto'] is True and st['saved'] is True, st)
    await ctx.close()

SYNC = """() => import('/js/scene.js').then(s => { s.debugOrbit(0.5); const a = s.cameraState(); s.recenter(); const b = s.cameraState(); return { a: { az: a.az, az0: a.az0, user: a.user }, b: { az: b.az, az0: b.az0, user: b.user, moving: b.moving, reduced: s.getMotion() } }; })"""
async def run_reduced(b, size):
    sc = f'reduced-{size}'; mobile = size != 'desk'
    for red in (True, False):
        ctx, pg = await page(b, sc, VP[size], mobile=mobile, reduced_motion='reduce' if red else 'no-preference')
        await start(pg, 'w1'); await pg.wait_for_timeout(3000); await to_roll(pg); await settle(pg)
        r = await pg.evaluate(SYNC)
        if red:
            check(sc, 'reduced motion: recenter is an instant cut (same tick: default angle, not moving)', r['b']['reduced'] and abs(r['a']['az'] - r['a']['az0']) > 0.3 and abs(r['b']['az'] - r['b']['az0']) < 0.01 and not r['b']['moving'], r)
            await pg.evaluate("import('/js/scene.js').then(s => s.debugOrbit(0.5))")
            samples, s = await roll_and_watch(pg)
            first = samples[0]['cam'] if samples else None
            check(sc, 'reduced motion: the roll cuts back at once (first sample after the click: default angle)', first and abs(first['az'] - first['az0']) < 0.01 and not first['user'], first)
            c, _ = await settle(pg); p = await pg.evaluate(PROBE)
            check(sc, 'reduced motion: after the landing the pawn is inside the safe rect', inside(p['pawn']['foot'], p['safe']) and inside(p['pawn']['head'], p['safe']), (p['pawn'], p['safe']))
            # number of distinct camera targets through the turn: a cut at the roll, one for the move, one at the landing — not one per tile
            tg = []
            for x in samples:
                t = (round(x['cam']['target'][0], 1), round(x['cam']['target'][2], 1))
                if not tg or tg[-1] != t: tg.append(t)
            check(sc, 'reduced motion: at most 4 camera cuts in a turn (no cut per tile)', len(tg) <= 4, tg)
        else:
            check(sc, 'full motion: the same recenter eases (not there in the same tick, moving)', not r['b']['reduced'] and abs(r['b']['az'] - r['b']['az0']) > 0.3 and r['b']['moving'], r)
            t0 = time.time(); c, dt = await settle(pg, 12)
            check(sc, 'full motion: it arrives at the default angle and stops', abs(c['az'] - c['az0']) < 0.05 and not c['moving'], (c['az'], c['az0'], round(dt, 2)))
            info(sc, f'full motion recenter settled after {dt:.2f} s wall time on software GL (design: ≈ 0.75 s at 60 fps)')
        await ctx.close()

async def run_zoom(b):
    """wheel zoom (desktop) and pinch zoom (touch) still zoom the 3D view; the page itself may still be zoomed (viewport meta)"""
    sc = 'zoom-desk'
    ctx, pg = await page(b, sc, VP['desk'])
    await start(pg, 'w1'); await pg.wait_for_timeout(3000); await to_roll(pg); await settle(pg)
    c0 = await pg.evaluate(CAM); sf = c0['safe']
    await pg.mouse.move((sf['x0'] + sf['x1']) / 2, (sf['y0'] + sf['y1']) / 2)
    for _ in range(3): await pg.mouse.wheel(0, -240); await pg.wait_for_timeout(120)
    c1 = await still_cam(pg)
    check(sc, 'wheel zooms in (camera closer) and the zoom is kept while idle', c1['dist'] < c0['dist'] * 0.9 and c1['user'], (c0['dist'], c1['dist'], c1['user']))
    await pg.wait_for_timeout(1200); c2 = await pg.evaluate(CAM)
    check(sc, 'the wheel zoom is not undone while idle (auto ON)', abs(c2['dist'] - c1['dist']) < 0.3, (c1['dist'], c2['dist']))
    samples, s = await roll_and_watch(pg); c3, _ = await settle(pg)
    check(sc, 'the next roll returns to the framing distance', not c3['user'] and abs(c3['dist'] - c3['goalDist']) < 0.3 and c3['zoom'] is None, (c3['dist'], c3['goalDist'], c3['zoom']))
    vp = await pg.evaluate("() => (document.querySelector('meta[name=viewport]') || {}).content || ''")
    check(sc, 'page zoom is not disabled (no user-scalable=no / maximum-scale=1)', 'user-scalable=no' not in vp.replace(' ', '') and 'maximum-scale=1' not in vp.replace(' ', ''), vp)
    await ctx.close()
    sc = 'zoom-p390'
    ctx, pg = await page(b, sc, VP['p390'], mobile=True)
    await start(pg, 'w1'); await pg.wait_for_timeout(3000); await to_roll(pg); await settle(pg)
    c0 = await pg.evaluate(CAM); sf = c0['safe']; cx = (sf['x0'] + sf['x1']) / 2; cy = (sf['y0'] + sf['y1']) / 2
    cdp = await ctx.new_cdp_session(pg)
    pts = lambda d: [{'x': cx - d, 'y': cy, 'id': 0}, {'x': cx + d, 'y': cy, 'id': 1}]
    await cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': pts(30)})
    for d in (45, 60, 80, 100, 120):
        await cdp.send('Input.dispatchTouchEvent', {'type': 'touchMove', 'touchPoints': pts(d)}); await pg.wait_for_timeout(60)
    await cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []})
    c1 = await still_cam(pg)
    check(sc, 'two-finger pinch out zooms the 3D view in (camera closer)', c1['dist'] < c0['dist'] * 0.85, (c0['dist'], c1['dist']))
    # one-finger drag orbits
    await cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [{'x': cx, 'y': cy, 'id': 0}]})
    for d in (20, 50, 80, 110):
        await cdp.send('Input.dispatchTouchEvent', {'type': 'touchMove', 'touchPoints': [{'x': cx + d, 'y': cy, 'id': 0}]}); await pg.wait_for_timeout(60)
    await cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []})
    c2 = await still_cam(pg)
    check(sc, 'one-finger drag orbits the camera', abs(c2['az'] - c1['az']) > 0.1 and c2['user'], (c1['az'], c2['az']))
    samples, s = await roll_and_watch(pg); c3, _ = await settle(pg); p3 = await pg.evaluate(PROBE)
    check(sc, 'after touch gestures the next roll returns (default angle and distance, pawn inside the safe rect)', abs(c3['az'] - c3['az0']) < 0.05 and abs(c3['dist'] - c3['goalDist']) < 0.3 and inside(p3['pawn']['foot'], p3['safe']) and inside(p3['pawn']['head'], p3['safe']), (c3['az'], c3['dist'], c3['goalDist']))
    await ctx.close()

# the rail's controls: ≥ 44 px, inside the viewport, on top where they are drawn (tappable), named
RAIL = """() => { const vis = (e) => !!e && !e.hidden && e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden';
  const W = innerWidth, H = innerHeight;
  return [...document.querySelectorAll('#homeBtn, #hudMoreBtn, #hGoalBtn, #voiceBtn, #roll, #sheetBtn, #hubBtn, #boardTools .ibtn')].filter(vis).map(e => { const r = e.getBoundingClientRect();
    const pts = [[r.left + r.width / 2, r.top + r.height / 2], [r.left + 9, r.top + 9], [r.right - 9, r.bottom - 9]];
    return { id: e.id || e.className, w: Math.round(r.width), h: Math.round(r.height), r: [r.left, r.top, r.right, r.bottom].map(Math.round), inVp: r.left >= 0 && r.top >= 0 && r.right <= W + 0.5 && r.bottom <= H + 0.5,
      top: pts.every(([x, y]) => { const t = document.elementFromPoint(x, y); return !!t && (t === e || e.contains(t)); }), name: (e.getAttribute('aria-label') || e.textContent).trim(), tab: e.tabIndex }; }); }"""
# visible texts of the rail that must not be cut (no ellipsis, no clipped overflow)
CUT = """() => [...document.querySelectorAll('#hCash, #hCf, #hMonth, #hWorldName, #roll, #sheetBtn, #hubBtn, #mentor .mt>b, .hgoal .gl, #hudMoreBtn')].filter(e => e.getClientRects().length && !e.hidden)
  .map(e => ({ id: e.id || e.className || e.tagName, sw: e.scrollWidth, cw: e.clientWidth, cut: e.scrollWidth > e.clientWidth + 1 }))"""
GEO = """() => { const g = (s) => { const e = document.querySelector(s); if (!e || !e.getClientRects().length || getComputedStyle(e).visibility === 'hidden') return null; const r = e.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom].map(Math.round); };
  return { W: innerWidth, H: innerHeight, hud: g('#hud'), bar: g('#bar'), more: g('#hudMore'), sheet: g('#sheet'), goal: g('#goalPanel'), mentor: g('#mentor'), tools: g('#boardTools'),
    open: document.querySelector('#hudMoreBtn')?.getAttribute('aria-expanded'), sheetOpen: document.querySelector('#sheet').classList.contains('open'), active: document.activeElement ? (document.activeElement.id || document.activeElement.className) : null }; }"""
LIVE = """() => import('/js/ui.js').then(u => { const sf = u.safeRect(); return sf ? { ...sf, pct: (sf.x1 - sf.x0) * (sf.y1 - sf.y0) / (innerWidth * innerHeight) } : null; })"""

async def pawn_free(pg):
    p = await pg.evaluate(PROBE)
    tops = await pg.evaluate(TOP, [[p['pawn'][n]['x'], p['pawn'][n]['y']] for n in ('foot', 'mid', 'head')])
    return all(t == 'canvas' for t in tops), tops

async def run_rail(b, size, kind='3d'):
    """landscape phone: the side rail, the "עוד" drawer, the report drawer, the goal panel, the mentor — open on demand, close again,
    never leave the board covered; every control ≥ 44 px, inside the viewport, tappable, named; RTL (the rail on the right)."""
    sc = f'rail-{size}' + ('-2d' if kind == '2d' else '')
    ctx, pg = await page(b, sc, VP[size], q='?ff=board2d:on' if kind == '2d' else '', mobile=True)
    await start(pg, 'w1'); await pg.wait_for_timeout(3000)
    await to_roll(pg)
    if kind == '3d': await settle(pg)
    W, H = VP[size]['width'], VP[size]['height']
    g = await pg.evaluate(GEO)
    check(sc, 'the rail is on the RTL start side (right edge) and leaves the board ≥ 55 % of the width', g['hud'] and g['bar'] and g['hud'][2] >= W - 14 and g['bar'][2] >= W - 14 and min(g['hud'][0], g['bar'][0]) >= W * 0.6, g)
    rail = await pg.evaluate(RAIL)
    small = [x for x in rail if x['w'] < 44 or x['h'] < 44]; out = [x for x in rail if not x['inVp']]; hid = [x for x in rail if not x['top']]; anon = [x for x in rail if not x['name']]
    check(sc, f'rail + board tools: {len(rail)} controls, all ≥ 44 × 44 px', len(rail) >= 7 and not small, small or len(rail))
    check(sc, 'rail + board tools: all inside the viewport', not out, out)
    check(sc, 'rail + board tools: all on top where they are drawn (nothing covers them)', not hid, hid)
    check(sc, 'rail + board tools: all named, in the tab order', not anon and all(x['tab'] >= 0 for x in rail), anon)
    cut = [x for x in await pg.evaluate(CUT) if x['cut']]
    check(sc, 'rail texts are not cut (money stats, month, map name, roll, report, money hub, mentor name, meter label)', not cut, cut)
    if kind == '3d':
        tb = [x['id'] for x in rail if x['id'] in ('homeViewBtn', 'autoCamBtn', 'camBtn', 'tilesBtn')]
        check(sc, 'the board tools (🎯 · auto camera · overview · 📋) are one vertical column at the rail edge', sorted(tb) == ['autoCamBtn', 'camBtn', 'homeViewBtn', 'tilesBtn']
              and len({x['r'][0] for x in rail if x['id'] in tb}) == 1 and all(min(g['hud'][0], g['bar'][0]) - x['r'][2] <= 16 for x in rail if x['id'] in tb), [(x['id'], x['r']) for x in rail])
    else:
        await show_toast(pg)
        tt = await pg.evaluate(TOASTOV)
        check(sc, '2D board: a toast stands over the city, not over a tile', tt and not tt['tiles'] and not tt['rail'], tt)
        await shot(pg, f'{size}_2d_toast')
        d2 = await pg.evaluate("""() => { const e = document.querySelector('#board2d .b2d-board'); const r = e ? e.getBoundingClientRect() : null; return r ? [r.left, r.top, r.right, r.bottom].map(Math.round) : null; }""")
        check(sc, '2D board: drawn beside the rail and the tools, inside the viewport', d2 and d2[0] >= -1 and d2[1] >= -1 and d2[3] <= H + 1 and d2[2] <= min(g['hud'][0], g['bar'][0]) - 44, (d2, g['hud']))
    live0 = await pg.evaluate(LIVE)
    check(sc, 'at rest: the live safe rect is ≥ 55 % of the viewport', live0 and live0['pct'] >= 0.55, live0)
    # ---- the "עוד" drawer: click open
    await pg.click('#hudMoreBtn'); await pg.wait_for_timeout(400); g = await pg.evaluate(GEO)
    inside_ = await pg.evaluate("""() => { const m = document.querySelector('#hudMore'); const v = (e) => !!e && e.getClientRects().length > 0 && !e.hidden;
      return { life: m.contains(document.querySelector('#hLife')), tools: m.contains(document.querySelector('.htools')), next: !document.querySelector('#hNext') || m.contains(document.querySelector('#hNext')),
        btns: [...m.querySelectorAll('button')].filter(v).map(b => ({ id: b.id || b.className, w: Math.round(b.getBoundingClientRect().width), h: Math.round(b.getBoundingClientRect().height), name: (b.getAttribute('aria-label') || b.textContent).trim() })) }; }""")
    check(sc, 'drawer: a click on "עוד" opens it (aria-expanded=true) over the board, beside the rail, inside the viewport', g['open'] == 'true' and g['more'] and g['more'][2] <= min(g['hud'][0], g['bar'][0]) and g['more'][0] >= 0 and g['more'][3] <= H + 0.5, g)
    check(sc, 'drawer: holds the life chips, the HUD tools and the near goal', inside_['life'] and inside_['tools'] and inside_['next'], inside_)
    sm = [x for x in inside_['btns'] if x['w'] < 44 or x['h'] < 44 or not x['name']]
    check(sc, f"drawer: its {len(inside_['btns'])} buttons are ≥ 44 px and named", inside_['btns'] and not sm, sm)
    await shot(pg, f'{size}{"_2d" if kind == "2d" else ""}_drawer_open')
    await pg.click('#hudMore .hm-x'); await pg.wait_for_timeout(300); g = await pg.evaluate(GEO)
    check(sc, 'drawer: ✕ closes it and focus returns to "עוד"', g['open'] == 'false' and not g['more'] and g['active'] == 'hudMoreBtn', g)
    # ---- keyboard: Enter opens (focus on its heading), Esc closes (focus back)
    await pg.focus('#hudMoreBtn'); await pg.keyboard.press('Enter'); await pg.wait_for_timeout(300); g = await pg.evaluate(GEO)
    check(sc, 'drawer: Enter on "עוד" opens it with focus on its heading', g['open'] == 'true' and g['active'] == 'hudMoreH', g)
    await pg.keyboard.press('Tab'); await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300); g = await pg.evaluate(GEO)
    check(sc, 'drawer: Esc closes it and focus returns to "עוד"', g['open'] == 'false' and not g['more'] and g['active'] == 'hudMoreBtn', g)
    # ---- a tap on the board closes it
    await pg.click('#hudMoreBtn'); await pg.wait_for_timeout(300)
    await pg.mouse.click(30, H - 30); await pg.wait_for_timeout(400); g = await pg.evaluate(GEO)
    check(sc, 'drawer: a tap on the board outside it closes it', g['open'] == 'false' and not g['more'], g)
    if await pg.is_visible('#gm'): await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300)   # the tap may have opened a tile sheet
    # ---- the report drawer
    await pg.click('#sheetBtn'); await pg.wait_for_timeout(700); g = await pg.evaluate(GEO)
    check(sc, 'report: "הדוח שלי" opens it over the board (beside the rail), inside the viewport, focus inside it', g['sheetOpen'] and g['sheet'] and g['sheet'][0] >= 0 and g['sheet'][2] <= min(g['hud'][0], g['bar'][0]) and g['sheet'][3] <= H + 0.5
          and await pg.evaluate("() => document.querySelector('#sheet').contains(document.activeElement)"), g)
    await shot(pg, f'{size}{"_2d" if kind == "2d" else ""}_report_open')
    await pg.keyboard.press('Escape'); await pg.wait_for_timeout(700); g = await pg.evaluate(GEO)
    check(sc, 'report: Esc closes it (off screen, hidden) and focus returns to "הדוח שלי"', not g['sheetOpen'] and not g['sheet'] and g['active'] == 'sheetBtn', g)
    # ---- the goal panel
    await pg.click('#hGoalBtn'); await pg.wait_for_timeout(500); g = await pg.evaluate(GEO)
    check(sc, 'goal: the freedom meter opens "יעד המפה" beside the rail (not over it), inside the viewport', g['goal'] and g['goal'][2] <= min(g['hud'][0], g['bar'][0]) and g['goal'][0] >= 0 and g['goal'][3] <= H + 0.5, g)
    await shot(pg, f'{size}{"_2d" if kind == "2d" else ""}_goal_open')
    await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300); g = await pg.evaluate(GEO)
    check(sc, 'goal: Esc closes it', not g['goal'], g)
    # ---- the mentor: tap = the whole text, inside the viewport; tap again = 2 / 3 lines
    await pg.wait_for_timeout(1500)
    if await pg.evaluate("() => document.querySelector('#mentor').classList.contains('more')"):
        await pg.click('#mentor .mt'); await pg.wait_for_timeout(300); g = await pg.evaluate(GEO)
        op = await pg.evaluate("() => document.querySelector('#mentor').classList.contains('open')")
        check(sc, 'mentor: a tap opens the whole text, inside the viewport', op and g['mentor'] and g['mentor'][1] >= 0 and g['mentor'][3] <= H + 0.5, g)
        await shot(pg, f'{size}{"_2d" if kind == "2d" else ""}_mentor_open')
        await pg.click('#mentor .mt'); await pg.wait_for_timeout(300)
    # ---- after all that the board is uncovered again
    live1 = await pg.evaluate(LIVE)
    check(sc, 'after closing everything the live safe rect is back (≥ 55 %, same as at rest)', live1 and live1['pct'] >= 0.55 and abs(live1['pct'] - live0['pct']) < 0.02, (live0, live1))
    # ---- a roll (keyboard Space) closes an open drawer; after it nothing covers the pawn
    await pg.click('#hudMoreBtn'); await pg.wait_for_timeout(300)
    await pg.evaluate("() => document.activeElement && document.activeElement.blur()")
    t0 = await pg.evaluate("import('/js/game.js').then(g => g.cityAudit().turn)")
    await pg.keyboard.press('Space'); await pg.wait_for_timeout(600); g = await pg.evaluate(GEO)
    check(sc, 'a roll closes the "עוד" drawer (the board is uncovered for the move)', g['open'] == 'false' and not g['more'], g)
    await to_roll(pg)
    t1 = await pg.evaluate("import('/js/game.js').then(g => g.cityAudit().turn)")
    check(sc, 'the roll completed', t1 == t0 + 1, (t0, t1))
    if kind == '3d':
        await settle(pg); await pg.wait_for_timeout(300)
        ok, tops = await pawn_free(pg)
        check(sc, 'after the roll nothing is on top of the pawn', ok, tops)
    await shot(pg, f'{size}{"_2d" if kind == "2d" else ""}_after_roll')
    # ---- rotation: the portrait layout gets every node back (HUD row, tools row, overview in the HUD tools)
    await pg.set_viewport_size({'width': H, 'height': W}); await pg.wait_for_timeout(800)
    back = await pg.evaluate("""() => ({ life: document.querySelector('#hLife').parentElement.id, tools: document.querySelector('.htools').parentElement.id, cam: document.querySelector('#camBtn').parentElement.className,
      more: getComputedStyle(document.querySelector('#hudMoreBtn')).display, lrail: document.body.classList.contains('lrail') })""")
    check(sc, 'rotated to portrait: the life row and the tools are back in the HUD, the overview button in its tool row, no "עוד"', back['life'] == 'hud' and back['tools'] == 'hud' and back['cam'] == 'htools' and back['more'] == 'none' and not back['lrail'], back)
    await pg.set_viewport_size({'width': W, 'height': H}); await pg.wait_for_timeout(800)
    back = await pg.evaluate("() => ({ life: document.querySelector('#hLife').closest('#hudMore') !== null, cam: document.querySelector('#camBtn').parentElement.id, lrail: document.body.classList.contains('lrail') })")
    check(sc, 'and back to landscape: the drawer and the tools column again', back['life'] and back['cam'] == 'boardTools' and back['lrail'], back)
    await ctx.close()

async def run_2d(b):
    sc = '2d-p390'
    ctx, pg = await page(b, sc, VP['p390'], q='?ff=board2d:on', mobile=True)
    await start(pg, 'w1'); await pg.wait_for_timeout(1200); await to_roll(pg)
    st = await pg.evaluate("""() => { const v = (id) => { const e = document.getElementById(id); return !!e && !e.hidden && e.getClientRects().length > 0; };
      return { kind: document.body.dataset.renderer || null, board: !!document.querySelector('#board2d .b2d-board'), auto: v('autoCamBtn'), home: v('homeViewBtn'), list: v('tilesBtn') }; }""")
    check(sc, '2D board: no camera tools (toggle and recenter hidden), the tile list stays', st['board'] and not st['auto'] and not st['home'] and st['list'], st)
    t0 = await pg.evaluate("import('/js/game.js').then(g => g.cityAudit().turn)")
    await pg.click('#roll'); await to_roll(pg)
    t1 = await pg.evaluate("import('/js/game.js').then(g => g.cityAudit().turn)")
    check(sc, '2D board: a roll still completes', t1 == t0 + 1, (t0, t1))
    await ctx.close()

async def start_world(pg, world):
    if world != 'h': return await start(pg, world)
    await pg.wait_for_selector('.fbworld.histw', timeout=120000); await pg.wait_for_timeout(800)
    await pg.locator('.fbworld.histw').first.click()
    await pg.wait_for_selector('#start', state='hidden', timeout=60000)
    await pg.wait_for_function("() => !document.querySelector('#roll').disabled || !document.querySelector('#evm').hidden", timeout=180000)
    await hide_coach(pg)

# the rail's blocks (none may overlap another), its controls (each centre hit-testable) and the history panel
RAILFIT = """() => import('/js/ui.js').then(u => { const vis = (e) => !!e && !e.hidden && e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden';
  const R = (e) => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom]; };
  const ov = (a, b) => Math.min(a[2], b[2]) - Math.max(a[0], b[0]) > 1 && Math.min(a[3], b[3]) - Math.max(a[1], b[1]) > 1;
  const blocks = [['home', '#homeBtn'], ['map', '#hWorld'], ['more', '#hudMoreBtn'], ['stats', '#hud .hstats'], ['meter', '#hGoal'], ['mentor', '#mentor'], ['controls', '#bar .ctrls'], ['note', '#rnote']]
    .map(([n, s]) => [n, document.querySelector(s)]).filter(([, e]) => vis(e)).map(([n, e]) => ({ n, r: R(e) }));
  const tools = [...document.querySelectorAll('#boardTools > .ibtn')].filter(vis).map(e => ({ n: e.id, r: R(e) }));
  const all = [...blocks, ...tools]; const over = [];
  for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) if (ov(all[i].r, all[j].r)) over.push(all[i].n + ' × ' + all[j].n);
  const hit = (e) => { const r = e.getBoundingClientRect(); const t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return !!t && (t === e || e.contains(t)); };
  const ctl = [...document.querySelectorAll('#homeBtn, #hudMoreBtn, #hGoalBtn, #voiceBtn, #roll, #sheetBtn, #hubBtn, #bar .ctrls button, #mentor button, #boardTools > .ibtn')].filter(vis);
  const who = (e) => { const r = e.getBoundingClientRect(); const t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); const c = t && t.closest('[id]'); return c ? c.id : (t ? t.tagName : 'none'); };
  const bad = ctl.filter(e => !hit(e)).map(e => (e.id || e.className) + ' under ' + who(e));
  const W = innerWidth, H = innerHeight; const outVp = ctl.filter(e => { const r = R(e); return r[0] < -0.5 || r[1] < -0.5 || r[2] > W + 0.5 || r[3] > H + 0.5; }).map(e => e.id || e.className);
  const m = document.querySelector('#mentor'), mr = R(m); const inM = (s) => { const e = m.querySelector(s); if (!vis(e)) return false; const r = R(e); return r[0] >= mr[0] - 0.5 && r[1] >= mr[1] - 0.5 && r[2] <= mr[2] + 0.5 && r[3] <= mr[3] + 0.5 && hit(e); };
  const t = document.querySelector('#mText'); const clampOk = t.scrollHeight <= t.clientHeight + 2 || m.classList.contains('more');
  const name = document.querySelector('#hWorldName'), ind = document.querySelector('#hInd');
  const mapOk = !(vis(name) && vis(ind) && ov(R(name), R(ind))) && (!vis(ind) || ind.scrollHeight <= ind.clientHeight + 1 || getComputedStyle(ind).webkitLineClamp !== 'none');
  const h = document.querySelector('#hist'); let hist = null;
  if (vis(h)) { const hr = R(h); const sf = u.safeRect(); hist = { r: hr.map(Math.round), safe: sf && [sf.x0, sf.y0, sf.x1, sf.y1].map(Math.round), overSafe: !!sf && ov(hr, [sf.x0, sf.y0, sf.x1, sf.y1]), overRail: all.filter(x => ov(hr, x.r)).map(x => x.n), tall: hr[3] - hr[1] > H * 0.45 }; }
  return { over, bad, outVp, n: ctl.length, mentor: { av: inM('.av'), name: inM('.mt>b'), voice: inM('#voiceBtn'), lines: m.style.getPropertyValue('--mlines'), clampOk }, mapOk, hist, practice: !!document.querySelector('#practiceChip') }; })"""
LONG = 'זה משפט ארוך מאוד של המנטור כדי לבדוק שהמסילה לא גולשת: הכנסה פסיבית היא כסף שנכנס בלי שתעבוד בשבילו כל חודש, ולכן כדאי לבנות אותה מוקדם ככל האפשר, צעד אחר צעד, נכס אחר נכס, עד שהיא מכסה את כל ההוצאות שלך.'

TOASTOV = """() => { const e = document.querySelector('#toast.on'); if (!e) return null; const R = (x) => { const r = x.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom]; };
  const vis = (x) => !!x && !x.hidden && x.getClientRects().length > 0 && getComputedStyle(x).visibility !== 'hidden';
  const ov = (a, b) => Math.min(a[2], b[2]) - Math.max(a[0], b[0]) > 1 && Math.min(a[3], b[3]) - Math.max(a[1], b[1]) > 1; const t = R(e);
  const any = (sel) => [...document.querySelectorAll(sel)].filter(vis).some(x => ov(t, R(x)));
  return { r: t.map(Math.round), more: any('#hudMore'), hist: any('#hist'), rail: any('#bar > *, #boardTools > .ibtn'), tiles: any('#board2d .b2d-tile') }; }"""
async def show_toast(pg):
    """a long test toast; toasts queue behind one already on screen — wait until ours is the one shown"""
    await pg.evaluate("() => import('/js/ui.js').then(u => u.toast('הודעה ארוכה לבדיקה: מזומן בקופה לא נחשב לקרן החירום, מעבירים אליה במשכורת'))")
    try: await pg.wait_for_function("() => { const t = document.querySelector('#toast.on'); return !!t && t.textContent.includes('הודעה ארוכה לבדיקה'); }", timeout=12000)
    except Exception: pass
    await pg.wait_for_timeout(350)

async def calm(pg, timeout=9.0):
    """transient overlays (a decision's verdict, a toast) leave by themselves: wait them out before a steady-state layout check"""
    t0 = time.time()
    while time.time() - t0 < timeout and await pg.evaluate("() => !!document.querySelector('#verdict.on, #toast.on.act')"): await pg.wait_for_timeout(250)

NOWEBGL = "HTMLCanvasElement.prototype.getContext = (function(o){ return function(t, ...a){ if (/webgl/i.test(t)) return null; return o.call(this, t, ...a); }; })(HTMLCanvasElement.prototype.getContext);"
async def run_railfit(b, size, world, nowebgl=False):
    """landscape phone: the rail keeps a strict height budget in every world (an extra rail button + a long mentor line); nowebgl: the
    2D fallback adds its note to the bar too"""
    sc = f'railfit-{size}-{world}' + ('-nowebgl' if nowebgl else '')
    ctx, pg = await page(b, sc, VP[size], mobile=True, init=NOWEBGL if nowebgl else None)
    await start_world(pg, world); await pg.wait_for_timeout(2500); await to_roll(pg)
    # the worst case: a world's extra button ("💡 שאלת רגע") and a long mentor line
    await pg.evaluate("""(t) => import('/js/ui.js').then(u => { if (!document.querySelector('#practiceChip')) u.practiceChip({ q: 'בדיקה', answers: ['א', 'ב'] }, async () => null); u.mentor(t); })""", LONG)
    await pg.wait_for_timeout(2600); await calm(pg)
    r = await pg.evaluate(RAILFIT)
    check(sc, 'no rail element overlaps another (HUD cards, mentor, controls, board tools)', not r['over'], r['over'])
    check(sc, f"every rail control's centre is hit-testable ({r['n']} controls) and inside the viewport", not r['bad'] and not r['outVp'], (r['bad'], r['outVp']))
    check(sc, 'the mentor shows its avatar, its name and 🔊 (inside the card, not covered); its text is clamped to what fits ("הכול ▾" when cut)', r['mentor']['av'] and r['mentor']['name'] and r['mentor']['voice'] and r['mentor']['clampOk'], r['mentor'])
    check(sc, 'the map card: the map name and the world indicator never overlap', r['mapOk'], r)
    g = await pg.evaluate("() => ({ inMore: !!document.querySelector('#hudMore #practiceChip'), dot: document.querySelector('#hudMoreBtn').classList.contains('dot'), name: document.querySelector('#hudMoreBtn').getAttribute('aria-label') })")
    check(sc, '"💡 שאלת רגע" waits in the "עוד" drawer (a dot on "עוד", named in its label)', g['inMore'] and g['dot'] and 'שאלת רגע' in g['name'], g)
    await pg.click('#hudMoreBtn'); await pg.wait_for_timeout(400)
    pc = await pg.evaluate("() => { const e = document.querySelector('#practiceChip'); const r = e.getBoundingClientRect(); const t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return { h: Math.round(r.height), top: !!t && (t === e || e.contains(t)) }; }")
    check(sc, 'drawer open: "💡 שאלת רגע" is there, ≥ 44 px, tappable', pc['top'] and pc['h'] >= 44, pc)
    await show_toast(pg)
    tt = await pg.evaluate(TOASTOV)
    check(sc, 'drawer open: a toast does not cover the drawer (it goes to the rail\'s top)', tt and not tt['more'], tt)
    await shot(pg, f'railfit_{size}_{world}{"_nowebgl" if nowebgl else ""}_more')
    await pg.click('#hudMore .hm-x'); await pg.wait_for_timeout(300)
    if r['hist']:
        check(sc, 'history panel: not stretched, covers neither the safe rect nor a rail control / board tool', not r['hist']['tall'] and not r['hist']['overSafe'] and not r['hist']['overRail'], r['hist'])
        await pg.wait_for_timeout(4500)
        await show_toast(pg)
        tt = await pg.evaluate(TOASTOV)
        check(sc, 'history world: a toast stands beside the history panel (no overlap), on the board, clear of the rail', tt and not tt['hist'] and not tt['rail'], tt)
    elif world == 'h':
        info(sc, 'history panel not shown yet at this point')
    await shot(pg, f'railfit_{size}_{world}{"_nowebgl" if nowebgl else ""}')
    if nowebgl:
        nw = await pg.evaluate("""() => ({ r: document.body.dataset.renderer, note: !!document.querySelector('#rnote'), inMore: !!document.querySelector('#hudMore #rnote'), dot: document.querySelector('#hudMoreBtn').classList.contains('dot'),
          name: document.querySelector('#hudMoreBtn').getAttribute('aria-label') })""")
        check(sc, 'no WebGL: the 2D board; the renderer note waits in the "עוד" drawer (a dot, named), not in the rail', nw['r'] == '2d' and (not nw['note'] or (nw['inMore'] and nw['dot'] and 'הודעה על התצוגה' in nw['name'])), nw)
    if world == 'w1' and not nowebgl:   # a decision's verdict: above the mentor, opaque — never over the mentor or the roll button
        await pg.evaluate("() => import('/js/ui.js').then(u => u.verdict({ score: 72, why: 'החלטה סבירה: שמרת על כרית ביטחון, אבל אפשר היה להשקיע קצת יותר.' }))"); await pg.wait_for_timeout(700)
        v = await pg.evaluate("""() => { const e = document.querySelector('#verdict.on'); if (!e) return null; const R = (x) => { const r = x.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom]; };
          const ov = (a, b) => Math.min(a[2], b[2]) - Math.max(a[0], b[0]) > 1 && Math.min(a[3], b[3]) - Math.max(a[1], b[1]) > 1; const vr = R(e);
          return { r: vr.map(Math.round), mentor: ov(vr, R(document.querySelector('#mentor'))), roll: ov(vr, R(document.querySelector('#roll'))), board: vr[0] < Math.min(R(document.querySelector('#hud'))[0], R(document.querySelector('#bar'))[0]) - 1,
            inVp: vr[1] >= 0, bg: getComputedStyle(e).backgroundColor }; }""")
        check(sc, 'a verdict stands above the mentor in the rail (not over the mentor, the roll button or the board), opaque, inside the viewport', v and not v['mentor'] and not v['roll'] and not v['board'] and v['inVp'] and not v['bg'].startswith('rgba'), v)
        await shot(pg, f'railfit_{size}_{world}_verdict')
        await pg.click('#verdict'); await pg.wait_for_timeout(400)
    # one roll later the budget still holds (the HUD may have grown)
    await pg.click('#roll'); await to_roll(pg); await pg.wait_for_timeout(1500); await calm(pg)
    r2 = await pg.evaluate(RAILFIT)
    check(sc, 'after a roll: still no overlap, every control hit-testable', not r2['over'] and not r2['bad'], (r2['over'], r2['bad']))
    if r2['hist']: check(sc, 'after a roll: the history panel still clear of the safe rect and the rail', not r2['hist']['tall'] and not r2['hist']['overSafe'] and not r2['hist']['overRail'], r2['hist'])
    await ctx.close()

async def run_histp(b, size):
    """portrait / desktop: the history panel is not under the board tools (they dock elsewhere) nor under the HUD / bar"""
    sc = f'histp-{size}'
    ctx, pg = await page(b, sc, VP[size], mobile=size != 'desk')
    await start_world(pg, 'h'); await pg.wait_for_timeout(2500); await to_roll(pg)
    for _ in range(2): await pg.click('#roll'); await to_roll(pg)
    await pg.wait_for_timeout(1500)
    r = await pg.evaluate("""() => { const vis = (e) => !!e && !e.hidden && e.getClientRects().length > 0; const R = (e) => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom]; };
      const ov = (a, b) => Math.min(a[2], b[2]) - Math.max(a[0], b[0]) > 1 && Math.min(a[3], b[3]) - Math.max(a[1], b[1]) > 1;
      const h = document.querySelector('#hist'); if (!vis(h)) return null; const hr = R(h);
      const c = document.querySelector('#turnChip.on');
      return { hist: hr.map(Math.round), tools: [...document.querySelectorAll('#boardTools > .ibtn')].filter(vis).filter(e => ov(R(e), hr)).map(e => e.id), bar: ov(R(document.querySelector('#bar')), hr),
        tall: hr[3] - hr[1] > innerHeight * 0.4, chip: !!c && !!c.textContent && ov(R(c), hr) }; }""")
    check(sc, 'the history panel is shown, not stretched, and neither a board tool, the bar (mentor) nor the turn chip stands on it', r and not r['tools'] and not r['bar'] and not r['tall'] and not r['chip'], r)
    await shot(pg, f'histp_{size}')
    await ctx.close()

# the board's scale where the pawn stands: the pawn's own pixel height (a vertical world length: independent of the board edge's
# direction, so a move round a corner does not read as a zoom); the tile labels next to it scale the same way
PITCH = "import('/js/scene.js').then(s => s.pawnScreen().px)"
async def run_zoomcap(b, size):
    """a phone: a move pulls back at most 1.3× — the tiles (and their labels) around the pawn keep ≥ 1/1.3 of their resting size"""
    sc = f'zoomcap-{size}'
    ctx, pg = await page(b, sc, VP[size], mobile=True)
    await start(pg, 'w1'); await pg.wait_for_timeout(3000); await to_roll(pg); await settle(pg)
    rest = await pg.evaluate(PITCH); worst = 1.0; mid = None; zmax = 1.0; d0 = (await pg.evaluate(CAM))['dist']
    for t in range(ROLLS):
        await pg.click('#roll'); t0 = time.time()
        while time.time() - t0 < 30:
            c = await pg.evaluate(CAM)
            zmax = max(zmax, c['dist'] / d0)
            if c['move']:
                pt = await pg.evaluate(PITCH); worst = min(worst, pt / rest)
                if mid is None and t == 0: mid = True; await shot(pg, f'zoomcap_{size}_moving')
            s = await pg.evaluate(STATE)
            if (s['roll'] or s['card'] or s['gm']) and time.time() - t0 > 2: break
            await pg.wait_for_timeout(120)
        await to_roll(pg); await settle(pg); rest = await pg.evaluate(PITCH); d0 = (await pg.evaluate(CAM))['dist']
    info(sc, f'the pawn is {rest:.1f} px tall at rest; the smallest during a move = {worst * 100:.0f} % of that; the largest camera distance = {zmax:.2f} × the resting one')
    check(sc, 'during a move the camera pulls back ≤ 1.3× and the board near the pawn keeps ≥ 72 % of its resting scale (labels legible)', zmax <= 1.31 and worst >= 0.72, (round(zmax, 3), round(worst, 3)))
    await ctx.close()

async def run_offfollow(b, size):
    """auto camera OFF = the live follow camera: 10 consecutive turns, the pawn always on screen (sampled through every move)"""
    sc = f'offfollow-{size}'; mobile = size != 'desk'
    ctx, pg = await page(b, sc, VP[size], mobile=mobile)
    await start(pg, 'w1'); await pg.wait_for_timeout(3000); await to_roll(pg); await settle(pg)
    await pg.click('#autoCamBtn'); await pg.wait_for_timeout(300); await settle(pg)
    W, H = VP[size]['width'], VP[size]['height']
    on = lambda pt: pt and pt['front'] and 0 <= pt['x'] <= W and 0 <= pt['y'] <= H
    miss = []; rests = []; gds = set()
    for t in range(10):
        samples, s = await roll_and_watch(pg)
        for x in samples:
            gds.add(round(x['cam']['goalDist'], 2))
            if not (on(x['pawn']['foot']) and on(x['pawn']['mid'])): miss.append((t, 'move', x['pawn']['foot']))
        await to_roll(pg); c, _ = await settle(pg); p = await pg.evaluate(PROBE)
        if not (on(p['pawn']['foot']) and on(p['pawn']['head'])): miss.append((t, 'rest', p['pawn']['foot']))
        rests.append(on_pawn(c))
        if t in (0, 9): await shot(pg, f'offfollow_{size}_t{t}')
    auto = await pg.evaluate("import('/js/scene.js').then(s => s.autoCamera())")
    check(sc, 'OFF for 10 consecutive turns: the pawn (foot and body) is on screen in every sample, during the moves and at rest', not miss and auto is False, miss[:6])
    check(sc, 'OFF: after every turn the camera looks at the pawn\'s tile (the live follow camera)', all(rests), rests)
    # the live follow distance only changes with the free rect (a HUD card that appears); the auto camera's move framing pulls back ≥ 1.3×
    check(sc, 'OFF: no move framing — the follow distance stays put through all 10 turns (≤ 10 % drift with the HUD, no zoom-out)', max(gds) / min(gds) <= 1.1, sorted(gds)[:8])
    await ctx.close()

async def run_rotfocus(b):
    """the report open (keyboard) while the phone rotates: focus stays inside it (the trap is set again), Esc returns it to "הדוח שלי";
    a desktop window shorter than 500 px but wider than 1000 px keeps the desktop layout (the rail is for phones)"""
    sc = 'rotfocus'
    ctx, pg = await page(b, sc, VP['p390'], mobile=True)
    await start(pg, 'w1'); await pg.wait_for_timeout(2500); await to_roll(pg)
    await pg.focus('#sheetBtn'); await pg.keyboard.press('Enter'); await pg.wait_for_timeout(700)
    IN = "() => ({ inSheet: document.querySelector('#sheet').contains(document.activeElement), active: document.activeElement ? (document.activeElement.id || document.activeElement.className || document.activeElement.tagName) : null, open: document.querySelector('#sheet').classList.contains('open') })"
    a0 = await pg.evaluate(IN)
    for vp, tag in (({'width': 844, 'height': 390}, 'land'), ({'width': 390, 'height': 844}, 'portrait'), ({'width': 844, 'height': 390}, 'land again')):
        await pg.set_viewport_size(vp); await pg.wait_for_timeout(900)
        a = await pg.evaluate(IN)
        tabs = []
        for _ in range(12):
            await pg.keyboard.press('Tab'); tabs.append(await pg.evaluate("() => document.querySelector('#sheet').contains(document.activeElement)"))
        check(sc, f'rotated ({tag}) with the report open: focus is inside it and Tab stays inside (the trap is set again)', a0['inSheet'] and a['open'] and a['inSheet'] and all(tabs), (a0, a, tabs.count(False)))
        if tag == 'land': await shot(pg, 'rotfocus_land_report')
    await pg.keyboard.press('Escape'); await pg.wait_for_timeout(700)
    a = await pg.evaluate(IN)
    check(sc, 'Esc after the rotations closes the report and focus returns to "הדוח שלי"', not a['open'] and a['active'] == 'sheetBtn', a)
    await ctx.close()
    ctx, pg = await page(b, sc + '-wide', {'width': 1920, 'height': 480})
    await start(pg, 'w1'); await pg.wait_for_timeout(2500); await to_roll(pg)
    r = await pg.evaluate("() => ({ lrail: document.body.classList.contains('lrail'), more: getComputedStyle(document.querySelector('#hudMoreBtn') || document.body).display })")
    check(sc, 'a 1920 × 480 desktop window keeps the desktop layout (no phone rail)', not r['lrail'], r)
    await shot(pg, 'wide1920x480')
    await ctx.close()

async def main():
    FB.banner(MODE)
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=ARGS)
        if want('frame'):
            for size in SIZES: await run_frame(b, size)
        if want('toggle'):
            for size in [s for s in SIZES if s in ('p390', 'desk')] or SIZES[:1]: await run_toggle(b, size)
        if want('persist'): await run_persist(b, 'p390' if 'p390' in SIZES else SIZES[0])
        if want('reduced'): await run_reduced(b, 'p390' if 'p390' in SIZES else SIZES[0])
        if want('zoom'): await run_zoom(b)
        if want('d2'): await run_2d(b)
        if want('rail'):
            for size in [s for s in SIZES if s in LAND]: await run_rail(b, size)
            if 'land' in SIZES: await run_rail(b, 'land', kind='2d')
        if want('railfit'):
            for size in [s for s in SIZES if s in LAND]:
                for w in OPT.get('worlds', 'w1,w2,w3,w4,h').split(','): await run_railfit(b, size, w)
            if 'land740' in SIZES: await run_railfit(b, 'land740', 'w4', nowebgl=True)   # the smallest rail + the renderer note
        if want('histp'):
            for size in [s for s in SIZES if s in ('p390', 'desk')] + ['tab']: await run_histp(b, size)
        if want('zoomcap') and 'p390' in SIZES: await run_zoomcap(b, 'p390')
        if want('rotfocus'): await run_rotfocus(b)
        if want('offfollow'):
            for size in [s for s in SIZES if s in ('p390', 'desk')]: await run_offfollow(b, size)
        await b.close()
    for s in SINKS: FB.assert_clean(s)
    fails = [r for r in RESULTS if not r[2]]
    log(f'{len(RESULTS) - len(fails)} passed, {len(fails)} failed, {len(ERRS)} page errors')
    for e in ERRS: log('ERR', e)
    sys.exit(1 if fails or ERRS else 0)

asyncio.run(main())
