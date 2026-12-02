# Auto camera e2e (3D board): on every roll the camera frames the pawn and its landing tile inside the unobstructed safe rect;
# a manual orbit is not fought; "מצלמה אוטומטית" off = the camera never moves by itself; on = back to the good framing on the
# next roll; "מרכז עליי" recentres on demand; the setting persists; reduced motion cuts; wheel / pinch zoom still work; the 2D
# board has no camera tools. Viewports: 390×844, 360×640, 844×390, 1280×800.
# Test copy (no lobby, built-in picker) on PORT_BASE+0, offline fake-backend guard, chrome --no-proxy-server, swiftshader.
# Usage: SRC=<checkout> COPY_DIR=/tmp/cam PORT_BASE=15560 bash tests/serve_copies.sh
#        python3 tests/auto_camera_e2e.py [--base=http://localhost:15560/index.html] [--shots=DIR --tag=after]
#          [--sizes=p390,p360,land,desk] [--only=frame,toggle,persist,reduced,zoom,d2] [--rolls=4]
import asyncio, json, os, sys, time
from playwright.async_api import async_playwright
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import fakebackend as FB
MODE = FB.mode_from_argv()
OPT = dict(a[2:].split('=', 1) if '=' in a else (a[2:], '1') for a in sys.argv[1:] if a.startswith('--'))
BASE = OPT.get('base') or f"http://localhost:{int(os.environ.get('PORT_BASE', '9500'))}/index.html"
SHOTS = OPT.get('shots'); TAG = OPT.get('tag', 'after')
ONLY = set(OPT['only'].split(',')) if OPT.get('only') else None
SIZES = OPT.get('sizes', 'p390,p360,land,desk').split(',')
ROLLS = int(OPT.get('rolls', '4'))
VP = {'p390': {'width': 390, 'height': 844}, 'p360': {'width': 360, 'height': 640}, 'land': {'width': 844, 'height': 390}, 'desk': {'width': 1280, 'height': 800}}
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

async def page(b, tag, vp, q='', mobile=False, **kw):
    ctx = await b.new_context(viewport=vp, device_scale_factor=1, has_touch=mobile, is_mobile=mobile, **kw, **FB.new_context_kwargs())
    SINKS.append(await FB.install_mode(ctx, FB.FakeBackend() if MODE == 'offline' else None, MODE))
    await ctx.add_init_script(SEED)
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
  return { pawn: s.pawnScreen(), safe: c.safe, cam: { pos: c.pos, target: c.target, az: c.az, az0: c.az0, user: c.user, zoom: c.zoom, auto: c.auto, move: c.move, moving: c.moving, interacting: c.interacting, mode: c.mode, dist: c.dist, goalDist: c.goalDist },
    pos: a ? a.pos : null, pawnTile: a ? a.pawnTile : null, t: performance.now() }; })"""
CAM = "import('/js/scene.js').then(s => s.cameraState())"
# what is on top of the pawn's body: the canvas, or which panel
TOP = """(pts) => pts.map(([x, y]) => { const e = document.elementFromPoint(x, y); if (!e) return 'none'; if (e.id === 'c') return 'canvas';
  const p = e.closest('#hud, #bar, #sheet, #goalPanel, #hLifeMore, #boardTools, #toast, #turnChip, #evm, #gm, #coach'); return p ? '#' + p.id : (e.id ? '#' + e.id : e.tagName + '.' + e.className); })"""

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

async def run_frame(b, size):
    """several rolls: the pawn stays inside the safe rect during the move and after it; nothing covers it; before/after shots"""
    sc = f'frame-{size}'; mobile = size != 'desk'
    ctx, pg = await page(b, sc, VP[size], mobile=mobile)
    await start(pg, 'w1'); await pg.wait_for_timeout(3500)
    await to_roll(pg); await settle(pg)
    await shot(pg, f'{size}_0start')
    btn = await pg.evaluate("""() => { const a = document.querySelector('#autoCamBtn'), h = document.querySelector('#homeViewBtn'); const r = (e) => { const q = e.getBoundingClientRect(); return { w: q.width, h: q.height, vis: !e.hidden && e.getClientRects().length > 0, x: q.left, y: q.top }; };
      return a && h ? { a: { ...r(a), tag: a.tagName, name: a.getAttribute('aria-label'), pressed: a.getAttribute('aria-pressed'), text: (a.innerText + ' ' + getComputedStyle(a.querySelector('.acam-s'), '::after').content.replace(/^"|"$/g, '').replace('none', '')).replace(/\\s+/g, ' ').trim(), tab: a.tabIndex, top: (e => e && (e === a || a.contains(e)))(document.elementFromPoint(r(a).x + r(a).w / 2, r(a).y + r(a).h / 2)) },
        h: { ...r(h), name: h.getAttribute('aria-label'), tab: h.tabIndex } } : null; }""")
    check(sc, 'the toggle is a <button> named "מצלמה אוטומטית", pressed (on by default), labelled in Hebrew, ≥ 44 px, in the tab order, not covered',
          btn and btn['a']['tag'] == 'BUTTON' and btn['a']['name'] == 'מצלמה אוטומטית' and btn['a']['pressed'] == 'true' and (('מצלמה אוטומטית' in btn['a']['text'] and 'פועלת' in btn['a']['text']) or size == 'land')
          and btn['a']['vis'] and btn['a']['h'] >= 44 and btn['a']['w'] >= 44 and btn['a']['tab'] >= 0 and btn['a']['top'], btn)
    if size == 'land': info(sc, 'landscape phone: the toggle is folded to an icon + state dot (visible text: %r); the accessible name stays' % btn['a']['text'])
    check(sc, 'the recenter button is named "מרכז עליי…", visible, ≥ 44 px', btn and btn['h']['name'].startswith('מרכז עליי') and btn['h']['vis'] and btn['h']['w'] >= 44 and btn['h']['h'] >= 44, btn)
    p0 = await pg.evaluate(PROBE)
    check(sc, 'before the first roll: the pawn (foot and head) is inside the safe rect', inside(p0['pawn']['foot'], p0['safe']) and inside(p0['pawn']['head'], p0['safe']), p0)
    small = min(p0['safe']['x1'] - p0['safe']['x0'], p0['safe']['y1'] - p0['safe']['y0'])
    for k in range(1, ROLLS + 1):
        await to_roll(pg); await settle(pg)
        samples, s = await roll_and_watch(pg, f'{size}_{k}a_move' if SHOTS and k <= 3 else None)
        await settle(pg); chip = await pg.evaluate(CHIP); pc = await pg.evaluate(PROBE)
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
        await to_roll(pg); await pg.wait_for_timeout(400)
        p = await pg.evaluate(PROBE)
        tops = await pg.evaluate(TOP, [[p['pawn']['foot']['x'], p['pawn']['foot']['y']], [p['pawn']['mid']['x'], p['pawn']['mid']['y']], [p['pawn']['head']['x'], p['pawn']['head']['y']]])
        hard = [t for t in tops if t in ('#hud', '#bar', '#sheet', '#goalPanel', '#hLifeMore')]
        check(sc, f'roll {k}: no panel (HUD / bar / report) is on top of the pawn', not hard, tops)
        soft = [t for t in tops if t not in ('canvas', '#hud', '#bar', '#sheet', '#goalPanel', '#hLifeMore')]
        if soft:
            if size == 'land': info(sc, f'roll {k}: KNOWN LIMIT — on top of the pawn: {sorted(set(soft))} (a landscape phone leaves one small hole and the board tools dock in it)')
            else: check(sc, f'roll {k}: no floating tool / chip on top of the pawn', all(t == '#toast' for t in soft), tops)
        await shot(pg, f'{size}_{k}b_rest')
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
    st = await pg.evaluate("""() => import('/js/scene.js').then(s => { const a = document.querySelector('#autoCamBtn'); return { pressed: a.getAttribute('aria-pressed'), text: (a.innerText + ' ' + getComputedStyle(a.querySelector('.acam-s'), '::after').content.replace(/^"|"$/g, '').replace('none', '')).replace(/\\s+/g, ' ').trim(), auto: s.autoCamera(), saved: JSON.parse(localStorage.getItem('rr2-settings') || '{}').autoCam, focus: document.activeElement === a }; })""")
    check(sc, 'keyboard: Space on the focused toggle switches the auto camera off (aria-pressed=false, "כבויה", scene off, saved in rr2-settings)', st['pressed'] == 'false' and 'כבויה' in st['text'] and st['auto'] is False and st['saved'] is False and st['focus'], st)
    await drag(pg, 150, 30); c6 = await pg.evaluate(CAM)
    await shot(pg, f'{size}_t2_off_dragged')
    samples, s = await roll_and_watch(pg); await pg.wait_for_timeout(1500); c7 = await pg.evaluate(CAM)
    # "unchanged": to the 2 decimals cameraState reports (the drag's own inertia was flushed 1.2 s after the gesture: scene.js)
    still = lambda a, b2: max(abs(x - y) for x, y in zip(a['target'], b2['target'])) < 0.011 and max(abs(x - y) for x, y in zip(a['pos'], b2['pos'])) < 0.021
    mv = [x for x in samples if x['cam']['moving']]
    check(sc, 'OFF: a roll does not move the camera at all (position and target unchanged through the whole turn)', still(c6, c7) and all(still(x['cam'], c6) for x in samples) and not mv, (c6['pos'], c7['pos'], c6['target'], c7['target'], len(mv)))
    await shot(pg, f'{size}_t3_off_after_roll')
    await to_roll(pg); await pg.wait_for_timeout(500)
    # a HUD change / resize in OFF does not move it either
    await pg.evaluate("import('/js/game.js').then(() => dispatchEvent(new Event('resize')))"); await pg.wait_for_timeout(700); c8 = await pg.evaluate(CAM)
    check(sc, 'OFF: a resize event / HUD change leaves the camera where it is', still(c6, c8), (c6['pos'], c8['pos']))
    # recenter still works on demand in OFF, and then the camera stays again
    await pg.click('#homeViewBtn'); c9, _ = await settle(pg); p9 = await pg.evaluate(PROBE)
    check(sc, 'OFF: "מרכז עליי" still recentres on demand (default angle, pawn inside the safe rect)', abs(c9['az'] - c9['az0']) < 0.05 and inside(p9['pawn']['foot'], p9['safe']) and inside(p9['pawn']['head'], p9['safe']) and not c9['auto'], (c9['az'], c9['az0'], p9['pawn'], p9['safe']))
    samples, s = await roll_and_watch(pg); await pg.wait_for_timeout(1200); c10 = await pg.evaluate(CAM)
    check(sc, 'OFF: after that recenter the next roll again moves nothing', still(c9, c10), (c9['pos'], c10['pos']))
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

async def run_persist(b, size):
    sc = f'persist-{size}'; mobile = size != 'desk'
    ctx, pg = await page(b, sc, VP[size], mobile=mobile)
    await start(pg, 'w1'); await pg.wait_for_timeout(2500); await to_roll(pg)
    await pg.click('#autoCamBtn'); await pg.wait_for_timeout(300)
    await pg.reload(); await start(pg, 'w1'); await pg.wait_for_timeout(2500); await to_roll(pg)
    st = await pg.evaluate("""() => import('/js/scene.js').then(s => ({ pressed: document.querySelector('#autoCamBtn').getAttribute('aria-pressed'), text: (a => (a.innerText + ' ' + getComputedStyle(a.querySelector('.acam-s'), '::after').content.replace(/^"|"$/g, '').replace('none', '')).replace(/\\s+/g, ' ').trim())(document.querySelector('#autoCamBtn')), auto: s.autoCamera(), saved: JSON.parse(localStorage.getItem('rr2-settings') || '{}') }))""")
    check(sc, 'OFF persists across a reload (button, scene, rr2-settings.autoCam=false; the other settings are kept)', st['pressed'] == 'false' and st['auto'] is False and st['saved'].get('autoCam') is False and 'כבויה' in st['text'], st)
    c0 = await pg.evaluate(CAM); samples, s = await roll_and_watch(pg); await pg.wait_for_timeout(1200); c1 = await pg.evaluate(CAM)
    check(sc, 'after the reload (OFF) a roll does not move the camera', max(abs(x - y) for x, y in zip(c0['pos'] + c0['target'], c1['pos'] + c1['target'])) < 0.011, (c0['pos'], c1['pos']))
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
        await b.close()
    for s in SINKS: FB.assert_clean(s)
    fails = [r for r in RESULTS if not r[2]]
    log(f'{len(RESULTS) - len(fails)} passed, {len(fails)} failed, {len(ERRS)} page errors')
    for e in ERRS: log('ERR', e)
    sys.exit(1 if fails or ERRS else 0)

asyncio.run(main())
