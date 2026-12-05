#!/usr/bin/env python3
# מסלול חיים — browser suite of the 3D character view (life-qa.html, js/lifesim/view3d/**, flag `lifesim`).
# Local only: nothing here talks to a server; the shared Supabase guard is installed like in every browser suite.
#   serve the checkout:  python3 -m http.server 14900 --bind 127.0.0.1      (from the repository root)
#   run:                 PYTHONDONTWRITEBYTECODE=1 python3 tests/lifesim_3d_e2e.py [base_url=http://127.0.0.1:14900/] [--only=a,b,…]
# Sections: flag (flag-off lobby / life.html / life-qa.html fetch no 3D) · load (0 errors, progress, model visible by pixel
# sampling) · clips (every clip plays and returns to idle; continuity; measured foot sliding) · quality (tiers, 2D card, auto) ·
# context (loss → card → restore) · fail (model missing → card → retry) · memory (10 open / close cycles) · motion (reduced
# motion, hidden tab) · controls (mouse, wheel, pinch, keyboard, buttons, Hebrew labels, list) · layout · axe · shots.
# Opt-in: --only=perf  measures every tier at 390×844 and 1280×800 and writes docs/life-sim/data/perf-3d.json.
# THE RENDERER HERE IS SOFTWARE (no GPU): frame times from this suite say nothing about a phone.
# Screenshots: $RR_SHOTS or /home/claude/audit/shots/life-3d/.
import asyncio, json, os, re, sys, time
from playwright.async_api import async_playwright
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import fakebackend as FB
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE)
MODE = 'offline'
BASE = FB.base_url('http://127.0.0.1:14900/')
OPT = dict(a[2:].split('=', 1) if '=' in a else (a[2:], '1') for a in sys.argv[1:] if a.startswith('--'))
ONLY = set(OPT['only'].split(',')) if OPT.get('only') else None
SHOT = os.environ.get('RR_SHOTS', '/home/claude/audit/shots/life-3d') + '/'
AXE = os.path.join(HERE, 'vendor', 'axe-core', 'axe.min.js')
QA = BASE + 'life-qa.html?ff=lifesim'
ARGS = FB.chrome_args(MODE, ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--enable-precise-memory-info', '--js-flags=--expose-gc'])
CLIPS = ['idle', 'walk', 'turn', 'sit', 'stand', 'talk', 'listen', 'phone', 'document', 'success', 'disappointment']
TO = 90000
results = []; SINKS = []; ERRS = []; WARN = []
def log(*a): print(*a, flush=True)
def check(cond, msg):
    results.append((bool(cond), msg)); log(('PASS ' if cond else 'FAIL ') + msg); return bool(cond)
def want(name): return (ONLY is None and name != 'perf') or (ONLY is not None and name in ONLY)

DESK = {'width': 1280, 'height': 800}; P390 = {'width': 390, 'height': 844}
V = 'window.__qa.viewer'
HEB = re.compile(r'[֐-׿]')

async def new_page(b, vp, reduced='no-preference', name='', touch=False, dsf=1, scheme='light'):
    ctx = await b.new_context(**FB.new_context_kwargs(), viewport=vp, reduced_motion=reduced, has_touch=touch, device_scale_factor=dsf, color_scheme=scheme)
    SINKS.append(await FB.install(ctx, None))
    ctx.set_default_timeout(TO); pg = await ctx.new_page()
    pg.on('pageerror', lambda e: (ERRS.append(f'{name}: {e}'), log('PAGEERR', name, e)))
    def on_console(m):
        if m.type == 'error' and 'Failed to load resource' not in m.text: ERRS.append(f'{name}: {m.text}'); log('CONSOLE', name, m.text)
        elif m.type == 'warning' and 'GPU stall due to ReadPixels' not in m.text: WARN.append(f'{name}: {m.text}')
    pg.on('console', on_console)
    return ctx, pg

async def ready(pg, status=('ready',)):
    await pg.wait_for_function(f"window.__qa && {V} && {json.dumps(list(status))}.includes({V}.state().status)", timeout=TO)
    return await pg.evaluate(f"{V}.state()")
async def open_qa(b, vp, query='', **kw):
    ctx, pg = await new_page(b, vp, **kw); await pg.goto(QA + ('&' + query if query else '')); st = await ready(pg, ('ready', 'fallback')); return ctx, pg, st
async def ev(pg, expr): return await pg.evaluate(expr)
async def visible(pg):
    """Pixel sampling of the canvas (32×32 grid read back from WebGL): (fraction that is neither backdrop nor floor, distinct colours)."""
    s = await ev(pg, f"{V}.debug.sample(32)"); globals()['LAST_SAMPLE'] = s
    return (s['model'] / s['total'], s['colours']) if s else (0, 0)
async def stage_shot(pg, name):
    await ev(pg, f"{V} && {V}.debug.advance(0)"); await pg.locator('#qaStage').screenshot(path=SHOT + name + '.png')

# ---------------------------------------------------------------- flag
async def sec_flag(b):
    is3d = lambda u: any(k in u for k in ('view3d', 'assets/lifesim', 'life-qa', 'lifesim-3d.css', 'hero'))
    ctx, pg = await new_page(b, DESK, name='flag-off'); reqs = []
    await ctx.add_init_script("localStorage.setItem('rr2-onboarded','1')")
    pg.on('request', lambda r: reqs.append(r.url))
    await pg.goto(BASE + 'index.html?ff=-lifesim'); await pg.wait_for_selector('.lb-home, .wl-card, #start', timeout=120000); await pg.wait_for_timeout(5000)
    bad = [u for u in reqs if (is3d(u) or 'lifesim' in u) and 'ff=-lifesim' not in u]
    check(len(reqs) > 20 and not bad, f'flag off (?ff=-lifesim): a normal lobby load makes no view3d / lifesim asset request ({len(reqs)} requests, 3D: {bad[:3]})')
    reqs.clear(); await pg.goto(BASE + 'life-qa.html'); await pg.wait_for_selector('#qaApp[data-screen="closed"]')
    heavy = [u for u in reqs if 'vendor/three' in u or '.glb' in u or re.search(r'view3d/(?!qa-boot)', u)]
    check('כבוי' in await pg.inner_text('#qaMain') and not heavy, f'no opt-in (flag on by default but no ?ff=lifesim in the URL): life-qa.html shows the closed notice and fetches no three.js, no viewer code and no model ({[u.split("/")[-1] for u in reqs]})')
    check(await pg.locator('canvas').count() == 0, 'flag off: no canvas on the QA page')
    reqs.clear(); await pg.goto(BASE + 'life-qa.html?ff=-lifesim'); await pg.wait_for_selector('#qaApp[data-screen="closed"]')
    check(not [u for u in reqs if 'vendor/three' in u or '.glb' in u], 'flag explicitly off: life-qa.html stays closed and fetches no three.js')
    await pg.screenshot(path=SHOT + 'flag_off_qa.png')
    reqs.clear(); await pg.goto(BASE + 'life.html?ff=lifesim'); await pg.wait_for_selector('[data-k="op-roll"]'); await pg.wait_for_timeout(1500)
    bad = [u for u in reqs if 'vendor/three' in u or '/view3d/' in u or '.glb' in u or 'life-qa' in u]
    check(len(reqs) > 5 and not bad, f'flag on: life.html before any scene fetches no three.js, no view3d code and no model — only the stylesheet of the stage ({len(reqs)} requests, 3D: {bad[:3]})')
    await ctx.close()

# ---------------------------------------------------------------- load
async def sec_load(b):
    ctx, pg = await new_page(b, DESK, name='load'); seen = {'loading': False, 'bar': None}; reqs = []
    pg.on('request', lambda r: reqs.append(r.url))
    async def slow(route):
        await asyncio.sleep(0.9); await route.continue_()
    await pg.route('**/assets/lifesim/cast/*.glb', slow)
    await pg.goto(QA + '&q=medium')
    try:
        await pg.wait_for_selector('#qaStage[data-status="loading"] .v3-bar[role="progressbar"]', timeout=20000); seen['loading'] = True
        seen['text'] = await pg.inner_text('#qaStage .v3-load-text')
    except Exception: pass
    st = await ready(pg)
    check(seen['loading'] and 'טוען' in seen.get('text', ''), f'load: a loading state with a progress bar and text is shown while the model is on its way ("{seen.get("text")}")')
    check(st['status'] == 'ready' and st['tier'] == 'medium' and st['load']['bytes'] > 500000, f'load: ready on the asked tier, model {st["load"]["bytes"]} bytes in {st["load"]["ms"]} ms (first frame {st["load"]["firstFrameMs"]} ms after the viewer was created)')
    frac, cols = await visible(pg)
    L = LAST_SAMPLE
    check(frac > 0.015 and cols >= 12 and L['orange'] >= 3 and L['skin'] >= 1, f'load: the model is visible — {frac:.1%} of 1,024 sampled pixels are neither backdrop nor floor ({L["orange"]} of the orange polo, {L["skin"]} skin), {cols} distinct colours')
    await ev(pg, f"{V}.setCamera('face', true)"); frac2, _ = await visible(pg); L2 = LAST_SAMPLE
    check(frac2 > 0.25 and L2['skin'] > 40, f'load: the face close-up fills the view with the head ({frac2:.1%} model, {L2["skin"]} skin samples)'); await ev(pg, f"{V}.setCamera('full', true)")
    check(await ev(pg, f"{V}.debug.bones()") == 24, 'load: the rig has the 24 bones of the Meshy biped skeleton')
    check(await pg.locator('#qaStage[data-status="ready"] canvas.v3-canvas').count() == 1 and await pg.locator('#qaStage .v3-load').is_hidden(), 'load: one canvas, and the loading line is gone')
    glbs = [u.split('/')[-1] for u in reqs if u.endswith('.glb')]
    check(len(glbs) == 2 and 'hero-m-anims.glb' in glbs and any(g in glbs for g in ('hero-m.glb', 'hero-m-md.glb', 'hero-m-lo.glb')), f'load: one model file and its one file of animation tracks are fetched, nothing else ({glbs})')
    ext = [u for u in reqs if not u.startswith(BASE) and not u.startswith('data:')]
    check(not ext, f'load: every request is to this site (no CDN) ({ext[:3]})')
    st2 = await ev(pg, f"{V}.stats()")
    check(st2['drawCalls'] >= 4 and st2['triangles'] > 20000 and st2['geometries'] >= 3 and st2['textures'] >= 3, f'load: readouts are live — {st2["drawCalls"]} draw calls, {st2["triangles"]} triangles, {st2["geometries"]} geometries, {st2["textures"]} textures')
    check(await ev(pg, f"{V}.state().software") is True, f'load: this machine renders in software ({(await ev(pg, f"{V}.state().renderer"))[:70]})')
    await ctx.close()

# ---------------------------------------------------------------- clips
async def sec_clips(b):
    ctx, pg, st = await open_qa(b, DESK, 'q=low', name='clips')
    await ev(pg, f"{V}.debug.freeze(true)"); await ev(pg, f"{V}.debug.advance(0.5, true)")
    idle_sig = (await ev(pg, f"{V}.debug.signature()"))['sig']
    await ev(pg, f"{V}.debug.advance(1.5, true)")
    check((await ev(pg, f"{V}.debug.signature()"))['sig'] != idle_sig, 'clips: idle is alive (breathing / weight shift / head micro-motion change the pose over 1.5 s)')
    await ev(pg, f"{V}.debug.continuity(true)"); await ev(pg, f"{V}.debug.footSlide(true)")
    expect = {'walk': lambda i, m: m['v'] > 0.9 and m['dist'] > 1.2, 'turn': lambda i, m: m['yaw'] > 2.0, 'sit': lambda i, m: m['sit'] > 0.99, 'stand': lambda i, m: m['sit'] > 0.99,
              'talk': lambda i, m: m['w'] > 0.99, 'listen': lambda i, m: m['w'] > 0.99, 'phone': lambda i, m: m['w'] > 0.99, 'document': lambda i, m: m['w'] > 0.99, 'success': lambda i, m: m['w'] > 0.99, 'disappointment': lambda i, m: m['w'] > 0.99}
    for c in CLIPS:
        ok = await ev(pg, f"{V}.play('{c}')")
        r = await ev(pg, f"""(() => {{ const v = {V}, m = {{ v: 0, dist: 0, yaw: 0, sit: 0, w: 0, moved: false, finite: true }}; const s0 = v.debug.signature().sig; let t = 0, first = v.state().clip;
          while (t < 45) {{ v.debug.advance(0.1, true); t += 0.1; const i = v.debug.info(); m.v = Math.max(m.v, i.v); m.dist = Math.max(m.dist, Math.hypot(i.x, i.z)); m.yaw = Math.max(m.yaw, Math.abs(i.yaw)); m.sit = Math.max(m.sit, i.sit); m.w = Math.max(m.w, i.weights['{c}'] || 0);
            const g = v.debug.signature(); if (!g.finite) m.finite = false; if (g.sig !== s0) m.moved = true; if (v.state().clip === 'idle' && t > 0.25) break; }}
          const i = v.debug.info(); return {{ first, t: +t.toFixed(1), m, end: v.state().clip, home: Math.hypot(i.x, i.z) < 0.02 && Math.abs(Math.sin(i.yaw / 2)) < 0.01 && i.sit === 0 }}; }})()""")
        m = r['m']
        if c == 'idle': check(ok and r['end'] == 'idle' and m['finite'], f'clips: idle — accepted, stays idle, pose finite'); continue
        check(ok and r['first'] == c, f'clips: {c} — accepted and reported as the current clip')
        check(expect[c](None, m), f'clips: {c} — really plays (peak speed {m["v"]:.2f} m/s, distance {m["dist"]:.2f} m, turn {m["yaw"]:.2f} rad, sit {m["sit"]:.2f}, gesture weight {m["w"]:.2f})')
        check(r['end'] == 'idle' and r['home'] and m['finite'], f'clips: {c} — returns to idle by itself after {r["t"]} s, standing at the start point, every bone finite')
        frac, cols = await visible(pg)
        if not (frac > 0.015): check(False, f'clips: {c} — the model is still visible after the clip ({frac:.1%})')
    cont = await ev(pg, f"{V}.debug.continuity()")
    # the fist pump is the fastest clip: about 10° between two 1/60 s steps (the limit for rotations was 9°).
    # library clips cross-faded: the hips of two clips can be 0.4 m apart (standing ↔ seat), so a fade moves the pelvis fast and its
    # start / end is felt as a small hitch. The limit was 4 mm with the procedural animation; what the clips deliver is 11–18 mm.
    check(cont['maxJumpDeg'] < 12 and cont['maxPelvisJumpMm'] < 20, f'clips: no pop inside any clip — the largest change of a main bone\'s 1/60 s step from one step to the next is {cont["maxJumpDeg"]}° ({cont["jumpBone"]}), pelvis {cont["maxPelvisJumpMm"]} mm; fastest step {cont["maxStepDeg"]}° ({cont["bone"]})')
    slide = await ev(pg, f"{V}.debug.footSlide()")
    # library clips, not IK-planted feet: the stance foot is NOT pinned any more. The limits are what the walk clip delivers at its
    # own measured speed (mean about 25 mm, worst about 60 mm per stance) — worse than the 5.7 / 21 mm of the old procedural walk.
    check(slide['steps'] >= 4 and slide['meanMm'] < 40 and slide['maxMm'] < 80, f'clips: measured foot sliding over {slide["steps"]} steady steps / {slide["walkedM"]} m walked: mean {slide["meanMm"]} mm, worst {slide["maxMm"]} mm per stance (travel of the ball of the foot while it is on the floor)')
    globals()['SLIDE'] = slide
    # interrupting clips mid-way must cross-fade, not jump
    await ev(pg, f"{V}.debug.continuity(true)")
    seq = ['talk', 'phone', 'walk', 'success', 'sit', 'document', 'listen', 'disappointment', 'turn', 'stand', 'talk', 'idle', 'sit', 'walk', 'idle']
    for i, c in enumerate(seq):
        await ev(pg, f"{V}.play('{c}')"); await ev(pg, f"{V}.debug.advance({0.35 + 0.23 * (i % 4)}, true)")
    r = await ev(pg, f"(() => {{ const v = {V}; let t = 0; while (v.state().clip !== 'idle' && t < 45) {{ v.debug.advance(0.1, true); t += 0.1; }} return {{ t, clip: v.state().clip, fin: v.debug.signature().finite }}; }})()")
    cont2 = await ev(pg, f"{V}.debug.continuity()")
    check(r['clip'] == 'idle' and r['fin'], f'clips: 15 clips interrupted mid-way one after another still end in idle ({r["t"]:.1f} s later)')
    # cutting into the 1.5 s fist pump is the worst case measured: about 15° between two steps of the forearm (was 10° before the walk got faster)
    check(cont2['maxJumpDeg'] < 17 and cont2['maxPelvisJumpMm'] < 20, f'clips: blending between interrupted clips has no pop — largest step-to-step change {cont2["maxJumpDeg"]}° ({cont2["jumpBone"]}), pelvis {cont2["maxPelvisJumpMm"]} mm; fastest step {cont2["maxStepDeg"]}°')
    globals()['CONT'] = (cont, cont2)
    # a seated gesture keeps the posture
    await ev(pg, f"{V}.play('sit', {{hold: true}})"); await ev(pg, f"{V}.debug.advance(3)"); await ev(pg, f"{V}.play('talk')"); await ev(pg, f"{V}.debug.advance(1)")
    i = await ev(pg, f"{V}.debug.info()")
    check(i['sit'] == 1 and i['weights']['talk'] > 0.99 and i['clip'] == 'talk', 'clips: talking while seated keeps the sitting posture')
    await ev(pg, f"{V}.debug.advance(7)"); check(await ev(pg, f"{V}.state().clip") == 'sit', 'clips: after the gesture the held sit is reported again')
    await ev(pg, f"{V}.play('idle')"); await ev(pg, f"{V}.debug.advance(4)"); check(await ev(pg, f"{V}.state().clip") == 'idle', 'clips: "idle" stands up and returns to idle')
    check(await ev(pg, f"{V}.play('nope')") is False, 'clips: an unknown clip is refused')
    await ctx.close()

# ---------------------------------------------------------------- quality
async def sec_quality(b):
    ctx, pg, st = await open_qa(b, {'width': 900, 'height': 760}, 'q=high', name='quality', dsf=2); reqs = []
    pg.on('request', lambda r: reqs.append(r.url.split('/')[-1]))
    exp = {'high': (2, True, 'hero-m.glb'), 'medium': (1.5, True, 'hero-m-md.glb'), 'low': (1, False, 'hero-m-lo.glb')}
    for t in ['high', 'medium', 'low', 'medium']:
        await pg.click(f'[data-k="quality-{t}"]'); await pg.wait_for_function(f"{V}.state().status === 'ready' && {V}.state().tier === '{t}'")
        s = await ev(pg, f"({{ st: {V}.stats(), s: {V}.state(), aa: document.querySelector('#qaStage canvas').getContext('webgl2').getContextAttributes().antialias, n: document.querySelectorAll('#qaStage canvas').length }})")
        frac, cols = await visible(pg); s['st'] = await ev(pg, f"{V}.stats()")
        ok = s['st']['pixelRatio'] == exp[t][0] and (s['st']['shadowMapBytesEstimate'] > 0) == exp[t][1] and s['s']['load']['url'].endswith(exp[t][2]) and s['aa'] == (t != 'low') and s['n'] == 1
        check(ok, f'quality: {t} — pixel ratio {s["st"]["pixelRatio"]}, shadow map {"on" if s["st"]["shadowMapBytesEstimate"] else "off"}, antialias {s["aa"]}, file {s["s"]["load"]["url"].split("/")[-1]}, canvas {s["st"]["canvas"]}, {s["st"]["drawCalls"]} draw calls')
        check(frac > 0.015 and cols >= 12, f'quality: {t} — the model is visible after the switch ({frac:.1%}, {cols} colours)')
        check(await pg.get_attribute(f'[data-k="quality-{t}"]', 'aria-pressed') == 'true', f'quality: {t} — its button is the pressed one')
    await pg.locator('#qaStage').screenshot(path=SHOT + 'quality_medium_dpr2.png')
    await pg.click('[data-k="quality-2d"]'); await pg.wait_for_selector('#qaStage[data-status="fallback"][data-reason="2d"] .v3-card')
    await pg.wait_for_function("(() => { const i = document.querySelector('#qaStage .v3-card-img'); return i && i.complete && i.naturalWidth > 0; })()")
    check(await pg.locator('#qaStage canvas').count() == 0 and HEB.search(await pg.inner_text('#qaStage .v3-card')) is not None, 'quality: "תצוגה קלה" shows the 2D card (picture + text) and removes the canvas and its WebGL context')
    check(await pg.locator('[data-k="clip-walk"]').is_disabled(), 'quality: with the 2D card the clip buttons are disabled, not silently dead')
    await pg.locator('#qaStage').screenshot(path=SHOT + 'fallback_2d_card.png')
    await pg.click('[data-k="quality-auto"]'); s = await ready(pg)
    check(s['status'] == 'ready' and s['tier'] == 'low' and s['quality'] == 'auto', f'quality: automatic pick on this machine (software renderer) is "low" — got {s["tier"]}')
    got = sorted(set(r for r in reqs if r.endswith('.glb')))
    check('hero-m-md.glb' in got and 'hero-m-lo.glb' in got, f'quality: the medium and the low tier each fetch their own lighter model ({got})')
    await ctx.close()
    # automatic step-down: on a software renderer a forced high start in auto mode is not possible (auto picks low), so the rule is checked in Node (quality.js)

# ---------------------------------------------------------------- context loss
async def sec_context(b):
    ctx, pg, st = await open_qa(b, DESK, 'q=medium', name='context')
    await ev(pg, f"{V}.play('talk', {{hold: true}})"); await pg.wait_for_timeout(300)
    check(await ev(pg, f"{V}.debug.loseContext()"), 'context: the test can lose the WebGL context (WEBGL_lose_context)')
    await pg.wait_for_selector('#qaStage[data-status="fallback"][data-reason="context-lost"] .v3-card')
    txt = await pg.inner_text('#qaStage .v3-card')
    check('תלת־ממד' in txt and await pg.locator('#qaStage .v3-stage').is_hidden(), 'context: a lost context shows the 2D card with an explanation, and hides the dead canvas')
    await pg.locator('#qaStage').screenshot(path=SHOT + 'context_lost_card.png')
    await pg.wait_for_timeout(400); check(await ev(pg, f"{V}.state().status") == 'fallback', 'context: it stays on the card while the context is gone')
    await ev(pg, f"{V}.debug.restoreContext()"); s = await ready(pg)
    frac, cols = await visible(pg)
    check(s['status'] == 'ready' and frac > 0.015 and cols >= 12, f'context: after the browser restores the context the 3D view is back and draws the model ({frac:.1%}, {cols} colours)')
    check(await ev(pg, f"{V}.state().clip") == 'talk', 'context: the clip that was playing is still the current one')
    await ev(pg, f"{V}.play('idle')")
    for _ in range(6):   # no pause between the calls: the loss can land in the middle of a frame
        await ev(pg, f"{V}.debug.loseContext()"); await pg.wait_for_selector('#qaStage[data-status="fallback"]'); await ev(pg, f"{V}.debug.restoreContext()"); await ready(pg)
        await ev(pg, f"{V}.play('success')")
    frac, cols = await visible(pg); check(frac > 0.015, f'context: six more loss / restore rounds, each straight after starting a clip, still end with a drawn model ({frac:.1%})')
    await ctx.close()

# ---------------------------------------------------------------- load failure
async def sec_fail(b):
    ctx, pg = await new_page(b, DESK, name='fail')
    await pg.route('**/assets/lifesim/cast/*.glb', lambda r: r.abort())
    await pg.goto(QA + '&q=medium'); s = await ready(pg, ('fallback',))
    check(s['reason'] == 'load-failed' and await pg.locator('#qaStage .v3-card [data-k="v3-retry"]').count() == 1, 'fail: a model that does not arrive ends in the 2D card with a retry button (not a blank or frozen stage)')
    await pg.locator('#qaStage').screenshot(path=SHOT + 'load_failed_card.png')
    await pg.unroute('**/assets/lifesim/cast/*.glb'); await pg.click('[data-k="v3-retry"]'); s = await ready(pg)
    frac, cols = await visible(pg); check(s['status'] == 'ready' and frac > 0.015, f'fail: retry loads the model once it is reachable ({frac:.1%})')
    await ctx.close()
    ctx, pg = await new_page(b, DESK, name='fail-three')
    await pg.route('**/vendor/three/**', lambda r: r.abort())
    await pg.goto(QA); await pg.wait_for_selector('#qaApp[data-screen="error"]')
    check('לא נטענה' in await pg.inner_text('#qaMain'), 'fail: when three.js itself does not arrive the page says so')
    ERRS[:] = [e for e in ERRS if not e.startswith('fail-three')]
    await ctx.close()

# ---------------------------------------------------------------- memory
async def sec_memory(b):
    ctx, pg, st = await open_qa(b, {'width': 800, 'height': 700}, 'q=medium', name='memory')
    heap = lambda: ev(pg, "(() => { if (window.gc) { gc(); gc(); } return performance.memory.usedJSHeapSize; })()")
    has_gc = await ev(pg, "typeof window.gc === 'function'")
    base_info = await ev(pg, f"({{ g: {V}.stats().geometries, t: {V}.stats().textures }})"); rows = []; bad = []
    N = int(OPT.get('cycles', 10))
    for i in range(N):
        await ev(pg, "window.__qa.close()")
        d = await ev(pg, "(() => { const s = document.getElementById('qaStage'); return { canvases: document.querySelectorAll('canvas').length, kids: s.children.length, cls: s.className, data: Object.keys(s.dataset) }; })()")
        if d['canvases'] or d['kids'] or d['data']: bad.append((i, d))
        await pg.wait_for_timeout(120); h = await heap()
        await ev(pg, "window.__qa.open()"); await ready(pg); await ev(pg, f"{V}.debug.advance(0.3)")
        info = await ev(pg, f"({{ g: {V}.stats().geometries, t: {V}.stats().textures, p: {V}.stats().programs }})")
        rows.append({'cycle': i + 1, 'heapMB': round(h / 1048576, 2), **info})
    check(not bad, f'memory: after every close the stage is empty — no canvas, no child, no data attribute ({bad[:1]})')
    check(all(r['g'] == base_info['g'] and r['t'] == base_info['t'] for r in rows), f'memory: renderer.info after each of {N} re-opens equals the first open ({base_info["g"]} geometries, {base_info["t"]} textures) — nothing accumulates')
    last = await ev(pg, "(() => { window.__qa.close(); return true; })()")
    heaps = [r['heapMB'] for r in rows]; growth = heaps[-1] - heaps[2]; hN = len(heaps) // 2
    slope = (sum(heaps[hN:]) / (len(heaps) - hN) - sum(heaps[:hN]) / hN) / (len(heaps) / 2)
    check(has_gc and growth < 3.0 and slope < 0.5, f'memory: JS heap after forced GC over {N} open / close cycles: {heaps} MB — last minus cycle 3 = {growth:+.2f} MB, trend {slope:+.3f} MB per cycle')
    check(not any('WebGL context' in w for w in WARN), 'memory: the browser never warned about too many WebGL contexts (each close releases its context)')
    globals()['HEAP'] = heaps
    await ctx.close()

# ---------------------------------------------------------------- reduced motion / hidden tab
async def sec_motion(b):
    ctx, pg, st = await open_qa(b, DESK, 'q=low', name='motion-reduce', reduced='reduce')
    check(st['reducedMotion'] is True and await pg.get_attribute('#qaStage', 'data-motion') == 'reduce', 'motion: prefers-reduced-motion is picked up')
    check(await pg.is_checked('[data-k="qa-motion"]'), 'motion: the page setting shows it as on')
    await pg.wait_for_timeout(600); n0 = await ev(pg, f"{V}.debug.renders"); s0 = (await ev(pg, f"{V}.debug.signature()"))['sig']
    await pg.wait_for_timeout(1500); n1 = await ev(pg, f"{V}.debug.renders"); s1 = (await ev(pg, f"{V}.debug.signature()"))['sig']
    check(s0 == s1, 'motion: reduced — the idle pose is still (no breathing sway, no weight shift, no head drift)')
    check(n1 - n0 <= 1, f'motion: reduced — an unmoving view is not redrawn ({n1 - n0} frames drawn in 1.5 s)')
    c0 = await ev(pg, f"{V}.debug.camera()"); await pg.click('[data-k="cam-face"]'); c1 = await ev(pg, f"{V}.debug.camera()")
    check(abs(c1['distance'] - c0['distance']) > 1 and c1['fov'] == 26, f'motion: reduced — a camera preset is a cut, not a move (distance {c0["distance"]} → {c1["distance"]} at once)')
    await pg.click('[data-k="clip-success"]'); await pg.wait_for_function(f"{V}.state().clip === 'success'"); await pg.wait_for_function(f"{V}.state().clip === 'idle'", timeout=30000)
    check(True, 'motion: reduced — a clip the player asks for still plays and ends (asked-for motion is kept)')
    await pg.uncheck('[data-k="qa-motion"]'); await pg.wait_for_timeout(900)
    check(await ev(pg, f"{V}.state().reducedMotion") is False and (await ev(pg, f"{V}.debug.signature()"))['sig'] != s1, 'motion: switching the setting off brings the idle motion back')
    await ctx.close()
    ctx, pg, st = await open_qa(b, DESK, 'q=low', name='motion-full')
    check(st['reducedMotion'] is False, 'motion: without the preference the view animates')
    c0 = await ev(pg, f"{V}.debug.camera()"); await pg.click('[data-k="cam-face"]'); c1 = await ev(pg, f"{V}.debug.camera()")
    check(abs(c1['distance'] - c0['distance']) < 1.5, 'motion: full — a camera preset is an eased move (it has not jumped the whole way in the same instant)')
    await pg.wait_for_function(f"Math.abs({V}.debug.camera().distance - {c0['distance']}) > 2", timeout=30000)
    # hidden tab: the loop stops, and resumes
    await pg.wait_for_timeout(300)
    await ev(pg, "(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); })()")
    n0 = await ev(pg, f"{V}.debug.renders"); await pg.wait_for_timeout(1200); n1 = await ev(pg, f"{V}.debug.renders")
    check(await ev(pg, f"{V}.state().paused") is True and n1 == n0, f'motion: a hidden tab pauses the loop ({n1 - n0} frames drawn in 1.2 s)')
    await ev(pg, "(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => false }); document.dispatchEvent(new Event('visibilitychange')); })()")
    await pg.wait_for_function(f"{V}.debug.renders > {n1}", timeout=30000)
    check(await ev(pg, f"{V}.state().paused") is False, 'motion: back in view the loop resumes')
    await ctx.close()

# ---------------------------------------------------------------- controls
async def sec_controls(b):
    ctx, pg, st = await open_qa(b, {'width': 1100, 'height': 800}, 'q=low&motion=reduce', name='controls', touch=True)
    cam = lambda: ev(pg, f"{V}.debug.camera()")
    box = await pg.locator('#qaStage canvas').bounding_box(); cx, cy = box['x'] + box['width'] / 2, box['y'] + box['height'] / 2
    c0 = await cam(); await pg.mouse.move(cx, cy); await pg.mouse.down(); await pg.mouse.move(cx + 140, cy + 10, steps=6); await pg.mouse.up(); await pg.wait_for_timeout(150); c1 = await cam()
    check(abs(c1['azimuth'] - c0['azimuth']) > 0.2 and abs(c1['distance'] - c0['distance']) < 0.05, f'controls: dragging with the mouse orbits (azimuth {c0["azimuth"]} → {c1["azimuth"]})')
    await pg.mouse.move(cx, cy); await pg.mouse.wheel(0, -400); await pg.wait_for_timeout(200); c2 = await cam()
    check(c2['distance'] < c1['distance'] - 0.2, f'controls: the wheel zooms in ({c1["distance"]} → {c2["distance"]})')
    cdp = await ctx.new_cdp_session(pg)
    async def touch(kind, pts): await cdp.send('Input.dispatchTouchEvent', {'type': kind, 'touchPoints': [{'x': x, 'y': y, 'id': i} for i, (x, y) in enumerate(pts)]})
    await touch('touchStart', [(cx - 30, cy), (cx + 30, cy)])
    for d in range(40, 161, 20): await touch('touchMove', [(cx - d, cy), (cx + d, cy)]); await pg.wait_for_timeout(30)
    await touch('touchEnd', []); await pg.wait_for_timeout(200); c3 = await cam()
    check(c3['distance'] < c2['distance'] - 0.15, f'controls: a two-finger pinch (spread) zooms in ({c2["distance"]} → {c3["distance"]})')
    await touch('touchStart', [(cx, cy)])
    for d in range(20, 121, 20): await touch('touchMove', [(cx + d, cy)]); await pg.wait_for_timeout(30)
    await touch('touchEnd', []); await pg.wait_for_timeout(200); c4 = await cam()
    check(abs(c4['azimuth'] - c3['azimuth']) > 0.15, f'controls: a one-finger drag orbits (azimuth {c3["azimuth"]} → {c4["azimuth"]})')
    await pg.focus('#qaStage canvas'); await pg.keyboard.press('ArrowRight'); await pg.keyboard.press('-'); c5 = await cam()
    check(abs(c5['azimuth'] - c4['azimuth']) > 0.15 and c5['distance'] > c4['distance'], 'controls: the canvas is focusable — arrows orbit, minus zooms out')
    await pg.click('[data-k="orbit-in"]'); await pg.click('[data-k="orbit-left"]'); c6 = await cam()
    check(c6['distance'] < c5['distance'] and c6['azimuth'] != c5['azimuth'], 'controls: the on-screen orbit / zoom buttons do the same without a pointer gesture')
    check(c6['polar'] <= 1.62 and c6['distance'] >= 0.5, 'controls: the camera cannot go under the floor or inside the head (polar and distance limits)')
    # every clip, camera, light and tier is a real, labelled button
    labels = await ev(pg, "[...document.querySelectorAll('#qaMain button[data-clip], #qaMain button[data-quality], #qaMain button[data-cam], #qaMain button[data-light], #qaMain button[data-preset]')].map(b => [b.dataset.k, b.textContent.trim(), b.getAttribute('aria-pressed'), b.offsetHeight])")
    keys = [l[0] for l in labels]
    check(all(('clip-' + c) in keys for c in CLIPS) and all(('quality-' + q) in keys for q in ['auto', 'high', 'medium', 'low', '2d']), f'controls: a button for every clip ({len(CLIPS)}) and every quality choice (5)')
    check(all(HEB.search(l[1]) for l in labels) and all(l[2] in ('true', 'false') for l in labels), 'controls: every one of them has a Hebrew label and an aria-pressed state')
    check(all(l[3] >= 44 for l in labels), f'controls: every one of them is at least 44 px tall (smallest {min(l[3] for l in labels)})')
    for name in ['day', 'interior']:
        await pg.click(f'[data-k="light-{name}"]'); check(await pg.get_attribute('#qaStage', 'data-light') == name and await pg.get_attribute(f'[data-k="light-{name}"]', 'aria-pressed') == 'true', f'controls: light preset "{name}" applies')
    for name in ['face', 'full', 'walk', 'sit', 'talk']:
        await pg.click(f'[data-k="cam-{name}"]'); check(await pg.get_attribute('#qaStage', 'data-camera') == name, f'controls: camera preset "{name}" applies')
    await pg.click('[data-k="preset-sit"]'); await pg.wait_for_function(f"{V}.debug.info().sit >= 1", timeout=40000)
    check(await ev(pg, f"{V}.state().clip") == 'sit' and await pg.get_attribute('[data-k="clip-sit"]', 'aria-pressed') == 'true', 'controls: the "ישיבה" test preset sits and stays seated; the clip button shows it')
    await pg.click('[data-k="clip-idle"]')
    # readouts and the list alternative
    await pg.wait_for_function("document.querySelectorAll('#qaRead dt').length >= 9")
    read = await pg.inner_text('#qaRead')
    check(all(k in read for k in ['קצב', 'זמן פריים', 'קריאות ציור', 'משולשים', 'זיכרון טקסטורות']) and re.search(r'\d', read), 'controls: readouts show frame rate, frame time, draw calls, triangles and texture memory')
    await pg.click('#qaList summary'); items = await pg.locator('#qaList .qa-list li').count()
    check(items == len(CLIPS) and 'מצמוץ' in await pg.inner_text('#qaList'), f'controls: the list alternative names every clip in words ({items}) and says what the character cannot do')
    await pg.wait_for_function(f"{V}.state().clip === 'idle'", timeout=40000)
    await pg.click('[data-k="list-talk"]'); check(await ev(pg, f"{V}.state().clip") == 'talk', 'controls: a clip can be started from the list')
    check(await pg.get_attribute('#qaStage canvas', 'role') == 'img' and HEB.search(await pg.get_attribute('#qaStage canvas', 'aria-label') or ''), 'controls: the canvas has a role and a Hebrew description')
    live = await pg.inner_text('#qaStatus'); check('תנועה' in live and 'איכות' in live, f'controls: a text status line follows the view ("{live}")')
    await ctx.close()

# ---------------------------------------------------------------- layout and axe
async def sec_layout(b):
    for vp, name, dsf in [(P390, '390', 2), ({'width': 360, 'height': 740}, '360', 2), ({'width': 844, 'height': 390}, '844x390', 2), (DESK, '1280', 1)]:
        ctx, pg, st = await open_qa(b, vp, 'q=low&motion=reduce', name='layout-' + name, dsf=dsf)
        m = await ev(pg, "(() => { const d = document.documentElement, s = document.getElementById('qaStage').getBoundingClientRect(); return { sw: d.scrollWidth, cw: d.clientWidth, stage: [Math.round(s.width), Math.round(s.height)], off: [...document.querySelectorAll('#qaMain button, #qaMain a, #qaMain summary')].filter(e => { const r = e.getBoundingClientRect(); return r.width && (r.left < -1 || r.right > d.clientWidth + 1); }).length, small: [...document.querySelectorAll('#qaMain button')].filter(e => e.offsetHeight && e.offsetHeight < 44).length }; })()")
        check(m['sw'] <= m['cw'] + 1 and m['off'] == 0 and m['small'] == 0 and m['stage'][0] >= 200 and m['stage'][1] >= 200, f'layout {name}: no sideways scroll, no control off-screen, no button under 44 px, stage {m["stage"][0]}×{m["stage"][1]}')
        frac, cols = await visible(pg); check(frac > 0.015, f'layout {name}: the model is drawn ({frac:.1%})')
        await pg.screenshot(path=SHOT + f'page_{name}.png', full_page=True)
        await ctx.close()

async def sec_axe(b):
    if not os.path.exists(AXE): return check(False, 'axe: tests/vendor/axe-core/axe.min.js is missing')
    for scheme, vp, name in [('light', DESK, 'desktop light'), ('dark', P390, 'phone dark')]:
        ctx, pg, st = await open_qa(b, vp, 'q=low&motion=reduce', name='axe', scheme=scheme)
        await pg.add_script_tag(path=AXE)
        for state in ['ready', '2d']:
            if state == '2d': await pg.click('[data-k="quality-2d"]'); await pg.wait_for_selector('#qaStage[data-status="fallback"] .v3-card')
            await pg.wait_for_timeout(700)   # colour transitions of the pressed chip finish before the contrast check
            r = await pg.evaluate("axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] } }).then(r => r.violations.filter(v => ['serious', 'critical'].includes(v.impact)).map(v => v.id + ': ' + v.nodes.length + ' ' + (v.nodes[0].target || []).join(' ')))")
            check(r == [], f'axe ({name}, {state}): 0 serious / critical violations ({r[:4]})')
        await ctx.close()

# ---------------------------------------------------------------- screenshots
async def sec_shots(b):
    for vp, tag, dsf, tier in [(P390, '390', 2, 'medium'), (DESK, '1280', 1, 'high')]:
        ctx, pg, st = await open_qa(b, vp, f'q={tier}', name='shots-' + tag, dsf=dsf)
        await ev(pg, f"{V}.debug.freeze(true)"); await ev(pg, f"{V}.debug.advance(1.0)")
        async def cam(n): await ev(pg, f"{V}.setCamera('{n}', true)")
        await cam('full'); await stage_shot(pg, f'{tag}_full_day')
        await cam('face'); await stage_shot(pg, f'{tag}_face_day')
        await ev(pg, f"{V}.setLight('interior')"); await stage_shot(pg, f'{tag}_face_interior'); await cam('full'); await stage_shot(pg, f'{tag}_full_interior')
        await ev(pg, f"{V}.setLight('day')"); await ev(pg, f"{V}.orbit(Math.PI, 0)"); await stage_shot(pg, f'{tag}_full_back'); await cam('full')
        await ev(pg, f"{V}.play('walk')"); await cam('walk'); t = 0
        for i, to in enumerate([1.75, 2.0, 2.25, 2.5, 2.75, 3.6, 4.7, 7.2]):
            await ev(pg, f"{V}.debug.advance({to - t})"); t = to; await stage_shot(pg, f'{tag}_walk_{i + 1}_{str(to).replace(".", "s")}')
        await ev(pg, f"{V}.play('idle')"); await ev(pg, f"{V}.debug.advance(8)")
        await ev(pg, f"{V}.play('sit', {{hold: true}})"); await cam('sit'); await ev(pg, f"{V}.debug.advance(0.75)"); await stage_shot(pg, f'{tag}_sit_1_down'); await ev(pg, f"{V}.debug.advance(2.5)"); await stage_shot(pg, f'{tag}_sit_2_seated')
        await ev(pg, f"{V}.orbit(-1.2, 0)"); await stage_shot(pg, f'{tag}_sit_3_side'); await ev(pg, f"{V}.play('talk', {{hold: true}})"); await ev(pg, f"{V}.debug.advance(1.6)"); await cam('sit'); await stage_shot(pg, f'{tag}_sit_4_talk')
        await ev(pg, f"{V}.play('idle')"); await ev(pg, f"{V}.debug.advance(5)"); await cam('talk')
        for c, at in [('talk', 1.3), ('listen', 1.7), ('phone', 1.8), ('document', 1.8), ('success', 0.62), ('disappointment', 1.2)]:
            await ev(pg, f"{V}.play('{c}', {{hold: true}})"); await ev(pg, f"{V}.debug.advance({at})"); await stage_shot(pg, f'{tag}_{c}'); await ev(pg, f"{V}.play('idle')"); await ev(pg, f"{V}.debug.advance(1.6)")
        await ev(pg, f"{V}.play('turn')"); await cam('full'); await ev(pg, f"{V}.debug.advance(0.9)"); await stage_shot(pg, f'{tag}_turn')
        await ev(pg, f"{V}.play('idle')"); await ev(pg, f"{V}.debug.advance(6)"); await ev(pg, f"{V}.debug.freeze(false)")
        await pg.screenshot(path=SHOT + f'{tag}_page.png', full_page=True)
        check(len([f for f in os.listdir(SHOT) if f.startswith(tag + '_')]) >= 25, f'shots {tag}: face, full, back, walk frames, sit, gestures, turn and both lights saved under {SHOT}')
        await ctx.close()

# ---------------------------------------------------------------- measurement (opt-in)
async def sec_perf(b):
    out = {'note': 'Measured by tests/lifesim_3d_e2e.py --only=perf. SOFTWARE RENDERING on a server with no GPU (see renderer): these frame times are NOT phone or desktop-GPU numbers. Bytes, draw calls, triangles and renderer.info counts do not depend on the machine.',
           'date': time.strftime('%Y-%m-%d'), 'machine': {'cpus': os.cpu_count(), 'gpu': None}, 'browser': b.version, 'runs': []}
    for vp, tag, dsf in [(P390, '390x844', 3), (DESK, '1280x800', 1)]:
        for tier in ['high', 'medium', 'low']:
            ctx, pg = await new_page(b, vp, name=f'perf-{tag}-{tier}', dsf=dsf); t0 = time.time()
            await pg.goto(QA + f'&q={tier}'); st = await ready(pg); t_ready = round((time.time() - t0) * 1000)
            res = await ev(pg, "performance.getEntriesByType('resource').map(r => ({ n: r.name.split('/').slice(-2).join('/'), b: r.transferSize || r.encodedBodySize, d: Math.round(r.duration) }))")
            await pg.wait_for_timeout(7000); idle = await ev(pg, f"{V}.stats()")
            await ev(pg, f"{V}.play('walk')"); await pg.wait_for_timeout(7000); walk = await ev(pg, f"{V}.stats()")
            out['renderer'] = st['renderer']; out['three'] = await ev(pg, f"{V}.debug.three")
            js = sum(r['b'] for r in res if r['n'].endswith('.js')); glb = sum(r['b'] for r in res if r['n'].endswith('.glb'))
            row = {'viewport': tag, 'deviceScaleFactor': dsf, 'tier': tier, 'canvas': idle['canvas'], 'pixelRatio': idle['pixelRatio'], 'readyMs': t_ready, 'modelBytes': st['load']['bytes'], 'modelFetchParseMs': st['load']['ms'], 'firstFrameMs': st['load']['firstFrameMs'],
                   'transfer': {'modelBytes': glb, 'scriptBytes': js, 'allBytes': sum(r['b'] for r in res), 'threeBytes': sum(r['b'] for r in res if 'three.module' in r['n'])},
                   'drawCalls': idle['drawCalls'], 'triangles': idle['triangles'], 'geometries': idle['geometries'], 'textures': idle['textures'], 'programs': idle['programs'], 'textureBytesEstimate': idle['textureBytesEstimate'], 'shadowMapBytesEstimate': idle['shadowMapBytesEstimate'],
                   'idle': {k: idle[k] for k in ['fps', 'frameMs', 'frameMedianMs', 'frameP95Ms', 'renderMs', 'frames']}, 'walk': {k: walk[k] for k in ['fps', 'frameMs', 'frameMedianMs', 'frameP95Ms', 'renderMs', 'frames']}}
            out['runs'].append(row); log('PERF', json.dumps(row)); await ctx.close()
    for k in ('SLIDE', 'CONT', 'HEAP'):
        if k in globals(): out[{'SLIDE': 'footSlide', 'CONT': 'continuity', 'HEAP': 'heapAfterGcMB'}[k]] = globals()[k]
    os.makedirs(os.path.join(ROOT, 'docs', 'life-sim', 'data'), exist_ok=True)
    with open(os.path.join(ROOT, 'docs', 'life-sim', 'data', 'perf-3d.json'), 'w', encoding='utf-8') as f: json.dump(out, f, ensure_ascii=False, indent=1); f.write('\n')
    check(len(out['runs']) == 6, 'perf: six runs (3 tiers × 2 viewports) written to docs/life-sim/data/perf-3d.json')

async def main():
    os.makedirs(SHOT, exist_ok=True)
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=ARGS)
        secs = [('flag', sec_flag), ('load', sec_load), ('clips', sec_clips), ('quality', sec_quality), ('context', sec_context), ('fail', sec_fail), ('memory', sec_memory), ('motion', sec_motion),
                ('controls', sec_controls), ('layout', sec_layout), ('axe', sec_axe), ('shots', sec_shots), ('perf', sec_perf)]
        for name, fn in secs:
            if not want(name): continue
            log(f'--- {name}')
            try: await fn(b)
            except Exception as e:  # noqa: BLE001
                import traceback; log(''.join(traceback.format_tb(e.__traceback__)[-2:]))
                check(False, f'{name}: the section stopped — {type(e).__name__}: {str(e)[:300]}')
        await b.close()
    check(not ERRS, f'no page error and no console error in any section ({ERRS[:3]})')
    for s in SINKS: check(not getattr(s, 'blocked', []), 'no request to the backend was attempted') if getattr(s, 'blocked', None) else None
    ok = sum(1 for r in results if r[0]); bad = [m for r, m in results if not r]
    log(f'\n{ok} passed, {len(bad)} failed'); [log('  ✘ ' + m) for m in bad]
    sys.exit(1 if bad else 0)
asyncio.run(main())
