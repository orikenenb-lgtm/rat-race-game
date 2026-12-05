#!/usr/bin/env python3
# מסלול חיים — browser suite of the reference scene in 3D (life.html + js/lifesim/view3d/stage.js, flag `lifesim`).
# The mode is local: nothing here talks to a server (the shared Supabase guard is installed and stays untouched).
#   serve the checkout:  python3 -m http.server 14900 --bind 127.0.0.1      (from the repository root)
#   run:                 PYTHONDONTWRITEBYTECODE=1 python3 tests/lifesim_scene3d_e2e.py [base_url] [--only=a,b,…]
# Sections: lazy (three.js only when a scene is shown) · path (390 touch + 1280 mouse: land → 3D visible by pixel sampling →
# walk by tap → talk → inspect → advisor → offer → buy, a reload after every step) · blocked · keys (keyboard only) · walls
# (nothing through a wall or during a transition, camera inside its box) · lite (the toggle, persisted) · lost (WebGL context
# loss → the sheet) · fail (load failure → retry / plain view / leave) · cycles (10 × enter / exit: renderer.info and heap) ·
# motion (reduced motion, skipped intro) · axe · shots · props (generated props and the cast per tier) · perf and camera (opt-in: --only=perf / --only=camera; they write
# docs/life-sim/data/). Screenshots: $RR_SHOTS or /home/claude/audit/shots/life-scene3d/.
# Everything is measured on SOFTWARE rendering (llvmpipe / SwiftShader): the frame times say nothing about a phone.
import asyncio, json, os, sys
from playwright.async_api import async_playwright
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import fakebackend as FB
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE)
BASE = FB.base_url('http://127.0.0.1:14900/')
OPT = dict(a[2:].split('=', 1) if '=' in a else (a[2:], '1') for a in sys.argv[1:] if a.startswith('--'))
ONLY = set(OPT['only'].split(',')) if OPT.get('only') else None
SHOT = os.environ.get('RR_SHOTS', '/home/claude/audit/shots/life-scene3d') + '/'
AXE = os.path.join(HERE, 'vendor', 'axe-core', 'axe.min.js')
LIFE = BASE + 'life.html?ff=lifesim'
TO = 90000
results = []; SINKS = []; ERRS = []; DATA = {}
def log(*a): print(*a, flush=True)
def check(cond, msg):
    results.append((bool(cond), msg)); log(('PASS ' if cond else 'FAIL ') + msg); return bool(cond)
def want(name): return (ONLY is None and name not in ('perf', 'camera')) or (ONLY is not None and name in ONLY)
DESK = {'width': 1280, 'height': 800}; P390 = {'width': 390, 'height': 844}
ST = "document.getElementById('lsStage').__stage"
HAS = "(document.getElementById('lsStage') && document.getElementById('lsStage').__stage)"
STATE = "() => { const t = localStorage.getItem('rr2-life:main'); return t ? JSON.parse(t).state : null; }"

async def new_page(b, vp, reduced='no-preference', name='', touch=False, prefs=None, scheme='light'):
    ctx = await b.new_context(**FB.new_context_kwargs(), viewport=vp, reduced_motion=reduced, has_touch=touch, color_scheme=scheme)
    SINKS.append(await FB.install(ctx, None))
    if prefs is not None: await ctx.add_init_script(f"if (!localStorage.getItem('rr2-life:ui')) localStorage.setItem('rr2-life:ui', {json.dumps(json.dumps(prefs))})")
    ctx.set_default_timeout(TO); pg = await ctx.new_page(); pg.reqs = []
    pg.on('request', lambda r: pg.reqs.append(r.url))
    pg.on('pageerror', lambda e: (ERRS.append(f'{name}: {e}'), log('PAGEERR', name, e)))
    pg.on('console', lambda m: (ERRS.append(f'{name}: {m.text}'), log('CONSOLE', name, m.text)) if m.type == 'error' and 'Failed to load resource' not in m.text else None)
    return ctx, pg
async def state(pg): return await pg.evaluate(STATE)
async def flow(pg): return await pg.get_attribute('#lsApp', 'data-flow')
async def ev(pg, expr): return await pg.evaluate(expr)
async def stage_ready(pg, phase='play'):
    await pg.wait_for_function(f"{HAS} && {ST}.state().status === 'ready' && {ST}.state().phase === '{phase}'", timeout=TO)
async def opening(pg, seed=7, bg='middle', gender=None):
    await pg.goto(LIFE); await pg.wait_for_selector('[data-k="op-roll"]')
    await pg.click('.ls-seed summary'); await pg.fill('#opSeed', str(seed)); await pg.press('#opSeed', 'Enter')
    if gender: await pg.click(f'[data-gender="{gender}"]')
    await pg.click(f'[data-k="op-bg-{bg}"]'); await pg.click('[data-k="op-next"]'); await pg.click('[data-k="op-start"]'); await pg.wait_for_selector('#lsRoll')
async def to_shop(pg, wait='play'):
    """Roll until the pawn lands on the shop (seed 7: five rolls). → number of rolls"""
    for n in range(80):
        f = await flow(pg)
        if f in ('scene-loading', 'scene-active'):
            # merged tree: the board also has desk scenes (college / realty / bank). They are plain decision sheets with no stage —
            # the walk to the shop leaves them and rolls on. The shop is recognised by the scene's id in the saved state.
            if (((await state(pg)).get('flow') or {}).get('cur') or {}).get('scene', {}).get('id') == 'shop': break
            if await pg.locator('[data-k="bar-leave"]').count(): await pg.click('[data-k="bar-leave"]')
            await pg.wait_for_timeout(150); continue
        if f == 'confirm' and await pg.locator('#lsDlg[open] #lsNo').count(): await pg.click('#lsNo'); await pg.wait_for_timeout(150); continue      # rules 5: a small choice of the turn (the fourth turn of a new life) is given up
        if f == 'board-ready' and await pg.locator('#lsRoll').count() and not await pg.locator('#lsDlg[open]').count(): await pg.click('#lsRoll')
        await pg.wait_for_timeout(150)
    if wait: await stage_ready(pg, wait); await pg.wait_for_function("document.getElementById('lsApp').dataset.flow === 'scene-active'")
    return n
async def enter_shop(b, vp, **kw):
    ctx, pg = await new_page(b, vp, **kw); await opening(pg); await to_shop(pg); return ctx, pg
async def adv(pg, seconds): return await ev(pg, f"{ST}.debug.advance({seconds})")
async def arrive(pg, limit=45):
    """Run the scene forward until the character stands still. → the trail of positions (every 0.25 s)"""
    trail = []
    for _ in range(int(limit * 4)):
        h = await adv(pg, 0.25); trail.append(h)
        if not h['travelling'] and not h['pending']: break
    return trail
async def tap_point(pg, pid, touch=False):
    """A real tap on a point: on its button beside the anchor, or — when it found no free spot — through the chip of further actions."""
    pts = {p['id']: p for p in await ev(pg, f"{ST}.debug.points()")}
    if pts[pid]['shown']: loc = pg.locator(f'#lsStage [data-point="{pid}"]')
    else:
        more = pg.locator('#lsStage .s3-more')
        if touch: await more.tap()
        else: await more.click()
        loc = pg.locator(f'#lsStage [data-menu-point="{pid}"]')
    if touch: await loc.tap()
    else: await loc.click()
async def owner_ready(pg): await pg.wait_for_function(f"{HAS} && !!{ST}.debug.owner()", timeout=TO)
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
async def confirm(pg, twice=False):
    await pg.wait_for_selector('#lsDlg[open] #lsYes')
    if twice: await pg.evaluate("() => { const b = document.getElementById('lsYes'); b.click(); b.click(); }")
    else: await pg.click('#lsYes')
    await pg.wait_for_selector('#lsDlg:not([open])', state='attached')
def core(st):
    st = dict(st); st['scenes'] = {k: v for k, v in st['scenes'].items() if k != 'open'}
    """What must survive a reload unchanged: money, time, the whole scene instance, the businesses."""
    return json.dumps([st['household']['cash'], st['clock']['day'], st['scenes'], st.get('businesses'), st['advisor']], sort_keys=True, ensure_ascii=False)
async def reload_check(pg, tag, what, expect_flow='scene-active'):
    before = await state(pg); await pg.reload()
    if expect_flow == 'scene-active': await stage_ready(pg)
    else: await pg.wait_for_selector('#lsRoll')
    after = await state(pg); h = await ev(pg, f"{ST}.debug.hero()") if expect_flow == 'scene-active' else {'onFloor': True}
    check(core(before) == core(after) and after['flow']['state'] == expect_flow and h['onFloor'], f'{tag}: reload {what} → {expect_flow}, the same money, date and scene; the character stands on the floor')
    return after
async def shot(pg, name, slot=True):
    await ev(pg, f"{HAS} && {ST}.debug.advance(0)")
    if slot: await pg.locator('#ls3dSlot').screenshot(path=SHOT + name + '.png')
    else: await pg.screenshot(path=SHOT + name + '.png')

# ---------------------------------------------------------------- lazy: the 3D code is fetched only for a scene
async def sec_lazy(b):
    ctx, pg = await new_page(b, DESK, name='lazy'); is3d = lambda u: 'vendor/three' in u or '/view3d/' in u or '.glb' in u
    await opening(pg); await pg.wait_for_timeout(800)
    check(not [u for u in pg.reqs if is3d(u)], 'lazy: the opening and the board fetch no three.js, no view3d code and no model')
    await to_shop(pg); await owner_ready(pg)
    got = [u.split('/')[-1] for u in pg.reqs if is3d(u)]
    check('three.module.min.js' in got and 'stage.js' in got and 'hero-n-lo.glb' in got and 'hero-n-anims.glb' in got, f'lazy: landing on the shop fetches the 3D code and the models ({len(got)} files)')
    check(sum(1 for g in got if g.endswith('.glb')) == 4, f'lazy: exactly four model files on the low tier — the hero and the owner, each with its own animation tracks ({[g for g in got if g.endswith(".glb")]})')
    await ctx.close()

# ---------------------------------------------------------------- the whole path, one viewport
async def sec_path(b, vp, tag, touch, seed=7, bg='middle', buy='list', gender=None):
    ctx, pg = await new_page(b, vp, name=tag, touch=touch); await opening(pg, seed, bg, gender)
    n = await to_shop(pg, wait=None)
    await pg.wait_for_selector('#ls3dSlot'); seen_loading = await pg.locator('#lsSceneLoad').count() == 1 and await pg.locator('#lsSceneLoad [data-k="lite"]').count() == 1 and await pg.locator('#lsSceneLoad [data-k="bar-leave"]').count() == 1
    check(seen_loading and (await flow(pg)) == 'scene-loading', f'{tag}: landed on the shop after {n} rolls — a loading state with "plain view" and "back to the board" always within reach, the flow waits in scene-loading')
    await stage_ready(pg, 'intro'); locked = await ev(pg, f"[{ST}.usePoint('way-in'), {ST}.tapGround(0, 1.5), {ST}.debug.counters.fired]")
    check(locked[0] == 'locked' and locked[1] == 'locked' and locked[2] == 0, f'{tag}: during the move into the street nothing can be used and nowhere can be walked ({locked})')
    await stage_ready(pg); await pg.wait_for_function("document.getElementById('lsApp').dataset.flow === 'scene-active'")
    s = await ev(pg, f"{ST}.debug.sample(24)"); st0 = await ev(pg, f"{ST}.state()")
    check(s and s['filled'] / s['total'] > 0.5 and s['colours'] >= 20, f'{tag}: the 3D scene is really drawn — {s["filled"]}/{s["total"]} samples are not the backdrop, {s["colours"]} distinct colours ({s["size"][0]}×{s["size"][1]} px, tier {st0["tier"]})')
    h = await ev(pg, f"{ST}.debug.hero()"); pts = await ev(pg, f"{ST}.debug.points()"); shown = sorted(p['id'] for p in pts if p['shown'])
    check(h['zone'] == 'out' and h['onFloor'] and shown == ['pt-inspect-watch', 'way-in'], f'{tag}: the character starts in the street; only the street point and the way in are offered there ({shown})')
    v = await ev(pg, "(async () => { const L = await import('./js/lifesim/index.js'); const st = JSON.parse(localStorage.getItem('rr2-life:main')).state; const v = L.game.sceneView(st); return { pts: v.points.map((p) => [p.id, p.action]), acts: v.actions.map((a) => a.id) }; })()")
    stage_pts = {p['id']: p['action'] for p in pts if p['action']}
    check(stage_pts == {a: bb for a, bb in v['pts']} and all(a in v['acts'] for a in stage_pts.values()), f'{tag}: the stage offers exactly the points of the scene view ({len(stage_pts)}), each bound to one entry of its action list')
    await shot(pg, f'{tag}_01_street_for_sale'); st = await reload_check(pg, tag, 'in the street')
    # walk in by a tap on the way in, then to the owner by a tap on her point
    await tap_point(pg, 'way-in', touch); trail = await arrive(pg); h = trail[-1]
    check(h['zone'] == 'in' and all(t['onFloor'] for t in trail) and all(1.3 <= t['x'] <= 1.9 for t in trail if -0.3 < t['z'] < 0.45), f'{tag}: a tap on the door walks the character in through the doorway ({len(trail)} samples, all on the floor, none through the wall)')
    cam = await ev(pg, f"{ST}.state().camera"); await adv(pg, 1.2); await shot(pg, f'{tag}_02_interior_for_sale')
    await owner_ready(pg); pts = await ev(pg, f"{ST}.debug.points()"); people = await ev(pg, f"{ST}.debug.people()"); box = await pg.locator('#ls3dSlot').bounding_box()
    offered = [p for p in pts if p['offered']]; faults = layout_faults(pts, people, box)
    check(cam == 'interior' and len(offered) == 9 and len(people) == 2 and not faults, f'{tag}: inside, the camera looks into the room; the {len(offered)} points of the shop are offered ({sum(1 for p in offered if p["shown"])} beside their anchors, {sum(1 for p in offered if p["inMenu"])} in the chip), none on a face, none closer than 48 px ({faults})')
    await tap_point(pg, 'pt-talk', touch); mid = await flow(pg); await arrive(pg); await pg.wait_for_selector('#lsDialogue'); await owner_ready(pg); await adv(pg, 0.3)
    owner = await ev(pg, f"{ST}.debug.owner()"); stg = await ev(pg, f"{ST}.state()")
    check(mid == 'scene-active' and (await flow(pg)) == 'dialogue' and stg['camera'] == 'talk' and stg['locked'], f'{tag}: a tap on the owner walks to the counter first, then opens the conversation (closer camera, the scene takes no other input)')
    cast = (await ev(pg, "(async () => { const L = await import('./js/lifesim/index.js'); return L.game.sceneView(JSON.parse(localStorage.getItem('rr2-life:main')).state).cast[0]; })()"))
    check(cast['name'] in owner['label'] and ('בעלת' if cast['g'] == 'f' else 'בעל ') in owner['label'] and owner['cast'] == 'shop-owner-' + cast['g'] and abs(owner['height'] - owner['heroHeight']) >= 0.02 and owner['clip'] in ('talk', 'listen'), f'{tag}: the owner is a second character — "{owner["label"]}" (form {cast["g"]} → {owner["cast"]}), {owner["height"]} m against the hero\'s {owner["heroHeight"]} m, playing "{owner["clip"]}"')
    pg_g = (await state(pg))['person']['gender']
    check(owner['hero'] == 'hero-' + pg_g, f'{tag}: the player\'s character is the one of the form chosen for this life ({pg_g} → {owner["hero"]}, {owner["heroHeight"]} m)')
    await adv(pg, 1.5); await shot(pg, f'{tag}_03_talk'); await shot(pg, f'{tag}_03_talk_page', slot=False)
    await pg.click('[data-ask="finance"]'); await pg.wait_for_selector('#lsAnswer'); st = await reload_check(pg, tag, 'in the middle of the conversation')
    check('finance' in json.dumps(st['scenes']['list']['shop-1']['asked']), f'{tag}: what was asked is kept; the conversation is closed after the reload')
    # inspect: the free look around (walk to the shelves), then the paid check of the books through the ledger on the counter
    hero0 = await ev(pg, f"{ST}.debug.hero()")
    check(hero0['zone'] == 'in', f'{tag}: after a reload in a scene that already has progress the character is inside the shop')
    await tap_point(pg, 'pt-inspect-look', touch); await arrive(pg); await pg.wait_for_selector('#lsResult')
    st = await state(pg); d = await ev(pg, f"{ST}.debug.dressed()")
    check('look' in st['scenes']['list']['shop-1']['inspections'] and d['fillFrom'] == 'seen', f'{tag}: the shelves point is the free look around — applied once, and the shelves now show what was SEEN (fill {d["fill"]}, {d["goodsShown"]}/{d["goodsTotal"]} goods)')
    await tap_point(pg, 'pt-inspect-books', touch); await arrive(pg); await pg.wait_for_selector('#lsDlg[open]')
    lockedc = await ev(pg, f"[{ST}.usePoint('pt-leave'), {ST}.tapGround(0, -1.5)]"); cash = st['household']['cash']
    await shot(pg, f'{tag}_04_confirm_page', slot=False); st = await state(pg)
    check((await flow(pg)) == 'confirm' and lockedc == ['locked', 'locked'] and st['household']['cash'] == cash, f'{tag}: the ledger opens the SAME confirmation sheet (cost and days); while it is open the scene is locked and nothing is paid')
    st = await reload_check(pg, tag, 'with the confirmation open')
    check(st['household']['cash'] == cash and 'books' not in st['scenes']['list']['shop-1']['inspections'], f'{tag}: a reload on the confirmation applies nothing')
    await tap_point(pg, 'pt-inspect-books', touch); await arrive(pg); await confirm(pg); await pg.wait_for_selector('#lsResult')
    st = await state(pg); d = await ev(pg, f"{ST}.debug.dressed()")
    check(st['household']['cash'] < cash and 'books' in st['scenes']['list']['shop-1']['inspections'] and d['fillFrom'] == 'checked', f'{tag}: confirmed → paid once (₪{(cash - st["household"]["cash"]) / 100:.0f}), and the shelves follow the CHECKED turnover')
    st = await reload_check(pg, tag, 'after the paid check')
    # the advisor (the phone on the small table)
    left = st['advisor']; await tap_point(pg, 'pt-consult', touch); await arrive(pg); await confirm(pg); await pg.wait_for_selector('#lsAdvice', state='attached')
    st = await state(pg)
    check(json.dumps(st['advisor'], sort_keys=True) != json.dumps(left, sort_keys=True) and await pg.locator('#lsAdvice').count() == 1, f'{tag}: the phone point asks the advisor through the confirmation sheet; the answer is in the sheet')
    # the offer point opens the list of offers (it never picks an amount); the offer itself is an entry of the list
    await tap_point(pg, 'pt-offer', touch); await arrive(pg); st2 = await state(pg)
    sec = await pg.get_attribute('.ls-scene', 'data-sec')
    check((await flow(pg)) == 'scene-active' and sec == 'offer' and len(st2['scenes']['list']['shop-1']['offers']) == 0, f'{tag}: the bargaining point opens the list of offers and sends nothing by itself')
    await pg.click('[data-action="offer-500"]'); await confirm(pg); st = await state(pg)
    check(len(st['scenes']['list']['shop-1']['offers']) == 1, f'{tag}: an offer from the list is made once (accepted: {st["scenes"]["list"]["shop-1"]["offers"][0]["accepted"]})')
    st = await reload_check(pg, tag, 'after the offer')
    # buy — a double tap / double click and a double confirmation buy once. The scene view gives the contract on the counter to
    # buying in cash; buying in instalments is an entry of the list only (and is what this life can afford when buy == 'list')
    if await pg.locator('#lsSecBar').is_visible(): await pg.click('[data-sec="decide"]')
    cash = st['household']['cash']; await shot(pg, f'{tag}_05_before_buying_page', slot=False)
    if buy == 'point':
        await ev(pg, f"{ST}.debug.points()"); await pg.evaluate("() => { const b = document.querySelector('#lsStage [data-point=\"pt-buy-cash\"]'); b.click(); b.click(); }"); await arrive(pg)
    else:
        await pg.evaluate("() => { const b = document.querySelector('.ls-scene-cols [data-action=\"buy-seller\"]'); b.click(); b.click(); }")
    await pg.wait_for_selector('#lsDlg[open]'); fired = await ev(pg, f"{ST}.debug.counters")
    await ev(pg, f"{ST}.debug.freeze(true)")           # hold the frames, so the way out can be looked at
    await confirm(pg, twice=True)
    await pg.wait_for_function(f"document.getElementById('lsApp').dataset.flow === 'returning' && {HAS} && {ST}.state().phase === 'exit'")
    d = await ev(pg, f"{ST}.debug.dressed()"); await adv(pg, 0.6); await shot(pg, f'{tag}_06_street_after_purchase'); hz = await ev(pg, f"{ST}.debug.hero()")
    check(d['fresh'] and d['boxes'] and not d['sale'] and hz['zone'] == 'out' and (await pg.get_attribute('#lsStage', 'data-variant')) == 'after-purchase', f'{tag}: on the way out the place has changed — a new sign with "{d["name"]}", moving boxes, no "for sale" board')
    mid = await state(pg); await pg.reload(); await pg.wait_for_selector('#lsRoll'); st = await state(pg)
    inst = st['scenes']['list']['shop-1']
    paid = cash - st['household']['cash']; owned = await ev(pg, "(async () => { const L = await import('./js/lifesim/index.js'); const b = L.game.boardView(JSON.parse(localStorage.getItem('rr2-life:main')).state); return [b.assets.filter((a) => a.kind === 'business').length, b.business && b.business.book]; })()")
    check(st['flow']['state'] == 'board-ready' and inst['status'] == 'bought' and paid == (inst['result']['down'] if buy == 'list' else inst['price']) and owned[0] == 1 and core(mid) == core(st), f'{tag}: a double {"tap on the contract point" if buy == "point" else "click on the list entry"} and a double click on "confirm" bought ONCE — one shop, ₪{paid / 100:.0f} paid; a reload in the middle of the way out lands on the board with the same result')
    check(await pg.locator('#lsStage canvas').count() == 0 and 'החנות שלך' in (await pg.inner_text('#lsMain')), f'{tag}: back on the board, with the shop; the stage is gone')
    await shot(pg, f'{tag}_07_board_after', slot=False)
    DATA.setdefault('fired', {})[tag] = fired
    await ctx.close()

# ---------------------------------------------------------------- a blocked point says why
async def sec_blocked(b):
    ctx, pg = await enter_shop(b, P390, name='blocked', touch=True)
    await tap_point(pg, 'way-in', True); await arrive(pg); before = await state(pg)
    a = await ev(pg, "(async () => { const L = await import('./js/lifesim/index.js'); return L.game.sceneView(JSON.parse(localStorage.getItem('rr2-life:main')).state).actions.find((x) => x.id === 'buy-cash'); })()")
    pts = {p['id']: p for p in await ev(pg, f"{ST}.debug.points()")}; shown = pts['pt-buy-cash']['shown']
    if not shown: await pg.locator('#lsStage .s3-more').tap()
    el = pg.locator('#lsStage [data-point="pt-buy-cash"]' if shown else '#lsStage [data-menu-point="pt-buy-cash"]')
    aria = [await el.get_attribute('aria-disabled'), (await el.get_attribute('aria-label')) or await el.inner_text(), await el.get_attribute('data-state')]
    mark = await pg.locator('#lsStage [data-point="pt-buy-cash"]').get_attribute('aria-label')
    await el.tap(force=True); await adv(pg, 0.5); cap = await pg.inner_text('#lsStage .s3-caption'); h = await ev(pg, f"{ST}.debug.hero()")
    check(a['state'] == 'blocked' and aria[0] == 'true' and aria[2] == 'blocked' and a['reason'] in mark, f'blocked: the point of a blocked action is offered ({"beside its anchor" if shown else "in the chip"}), marked, and named with its reason ("{mark}")')
    check(a['reason'] in cap.replace('\u2068', '').replace('\u2069', '') and not h['travelling'] and core(before) == core(await state(pg)) and (await flow(pg)) == 'scene-active', f'blocked: a tap on it shows the Hebrew reason from the scene view ("{cap}"), walks nowhere and changes nothing')
    await shot(pg, 'blocked_390'); await ctx.close()

# ---------------------------------------------------------------- [life-env3] a tap lands on the marker it was aimed at (tap-guard.js, shared with the room stage)
async def sec_tap(b):
    ctx, pg = await enter_shop(b, P390, name='tap', touch=True); await pg.evaluate("document.getElementById('ls3dSlot').scrollIntoView({ block: 'start' })"); await pg.wait_for_timeout(200); await adv(pg, 0.5)
    await ev(pg, f"{ST}.debug.freeze(true)"); box = await pg.locator('#lsStage').bounding_box(); A = [p for p in await ev(pg, f"{ST}.debug.points()") if p['shown']][0]; x, y = A['x'], A['y']
    await ev(pg, f"{ST}.debug.tap.grace(60000)"); s0 = await ev(pg, f"{ST}.debug.tap.stats()"); nx, ny = (x + 90 if x < box['width'] / 2 else x - 90), (y + 70 if y < box['height'] / 2 else y - 70)
    moved = await ev(pg, f"{ST}.debug.tap.reflow('{A['id']}', {nx}, {ny})"); await pg.touchscreen.tap(box['x'] + x, box['y'] + y); s1 = await ev(pg, f"{ST}.debug.tap.stats()"); h = await ev(pg, f"{ST}.debug.hero()")
    check(moved and s1['fired'] == s0['fired'] + 1 and s1['late'] == s0['late'] + 1 and s1['last']['id'] == A['id'] and (h['pending'] == A['id'] or h['travelling']), f'tap: the race reproduced on the shop street — the marker {A["id"]} moved away just before the finger came down on its old spot, and the tap is still that marker\'s (pending {h["pending"]})')
    await ev(pg, f"{ST}.debug.tap.grace(-1)"); await ev(pg, f"{ST}.debug.freeze(false)"); await arrive(pg); await adv(pg, 0.4)
    pts = [p for p in await ev(pg, f"{ST}.debug.points()") if p['shown']]
    if pts:
        C = pts[-1]
        await pg.mouse.move(box['x'] + C['x'], box['y'] + C['y']); await pg.mouse.down(); held = await ev(pg, f"{ST}.debug.tap.held()"); before = {p['id']: (p['x'], p['y'], p['shown']) for p in await ev(pg, f"{ST}.debug.points()")}; await adv(pg, 1.0)
        during = {p['id']: (p['x'], p['y'], p['shown']) for p in await ev(pg, f"{ST}.debug.points()")}; await pg.mouse.up(); s2 = await ev(pg, f"{ST}.debug.tap.stats()")
        check(held and during == before and s2['last']['id'] == C['id'] and s2['fired'] == s1['fired'] + 1, f'tap: while a pointer is held down the {len(before)} markers of the street stand still, and the release is the tap of the marker it came down on ({C["id"]})')
    await ctx.close()

# ---------------------------------------------------------------- keyboard only
async def sec_keys(b):
    ctx, pg = await enter_shop(b, DESK, name='keys')
    await pg.focus('#lsStage canvas'); await pg.keyboard.press('Shift'); ring = await pg.evaluate("() => { const c = getComputedStyle(document.activeElement); return document.activeElement.tagName === 'CANVAS' && c.outlineStyle !== 'none' && parseFloat(c.outlineWidth) >= 2; }")
    h0 = await ev(pg, f"{ST}.debug.hero()"); await pg.keyboard.down('ArrowLeft'); await adv(pg, 1.5); await pg.keyboard.up('ArrowLeft'); await adv(pg, 1.0); h1 = await ev(pg, f"{ST}.debug.hero()")
    check(ring and h1['x'] < h0['x'] - 0.6 and h1['onFloor'] and not h1['travelling'], f'keys: the canvas takes the focus with a visible ring; the left arrow walks the character ({h0["x"]} → {h1["x"]} m) and releasing it stops')
    await pg.keyboard.down('ArrowUp'); await adv(pg, 4); await pg.keyboard.up('ArrowUp'); await adv(pg, 0.6); h2 = await ev(pg, f"{ST}.debug.hero()")
    check(h2['zone'] == 'out' and h2['onFloor'] and h2['z'] >= 0.45, f'keys: walking straight at the shop front stops at the wall (z = {h2["z"]} m; the wall is at 0.2) — no walking through it')
    for _ in range(40):
        if await pg.evaluate("document.activeElement && document.activeElement.dataset.point === 'way-in'"): break
        await pg.keyboard.press('Tab')
    ok = await pg.evaluate("document.activeElement && document.activeElement.dataset.point === 'way-in'"); await pg.keyboard.press('Enter'); t = await arrive(pg)
    check(ok and t[-1]['zone'] == 'in', 'keys: Tab reaches the way in, Enter walks the character into the shop')
    await pg.focus('#lsStage canvas')
    await pg.keyboard.down('ArrowUp'); await adv(pg, 1.6); await pg.keyboard.up('ArrowUp'); await adv(pg, 0.5)
    for _ in range(12):                                   # along the counter, until the nearest point is the owner
        if (await pg.inner_text('#lsStage .s3-caption')).startswith('לדבר'): break
        await pg.keyboard.down('ArrowLeft'); await adv(pg, 0.3); await pg.keyboard.up('ArrowLeft'); await adv(pg, 0.4)
    near = await pg.inner_text('#lsStage .s3-caption'); log('   near:', near, await ev(pg, f"[document.activeElement.tagName, JSON.stringify({ST}.debug.hero())]"))
    await pg.keyboard.press('Enter'); await arrive(pg); await pg.wait_for_selector('#lsDialogue', timeout=15000)
    check((await flow(pg)) == 'dialogue', f'keys: walking to the counter with the arrows names the nearest point ("{near}"); Enter uses it — the conversation opens')
    foc = await pg.evaluate("document.activeElement && document.activeElement.id"); await pg.keyboard.press('Tab')
    for _ in range(60):
        if await pg.evaluate("document.activeElement && document.activeElement.dataset.ask === 'reason'"): break
        await pg.keyboard.press('Tab')
    await pg.keyboard.press('Enter'); await pg.wait_for_selector('#lsAnswer')
    for _ in range(60):
        if await pg.evaluate("document.activeElement && document.activeElement.id === 'lsDlgClose'"): break
        await pg.keyboard.press('Tab')
    await pg.keyboard.press('Enter'); await pg.wait_for_selector('#lsDialogue', state='detached')
    st = await state(pg)
    check(foc == 'lsDlgH' and 'reason' in json.dumps(st['scenes']['list']['shop-1']['asked']) and st['flow']['state'] == 'scene-active', 'keys: the conversation takes the focus; a question is asked and the conversation closed with the keyboard alone')
    for _ in range(80):
        if await pg.evaluate("document.activeElement && document.activeElement.dataset.action === 'leave' && !document.activeElement.closest('#lsStage')"): break
        await pg.keyboard.press('Tab')
    await pg.keyboard.press('Enter'); await pg.wait_for_selector('#lsRoll', timeout=20000)
    check((await flow(pg)) == 'board-ready', 'keys: every action is also in the list under the scene — "leave" from the list returns to the board without walking to the door')
    await ctx.close()

# ---------------------------------------------------------------- nothing through a wall, nothing during a transition
async def sec_walls(b):
    ctx, pg = await enter_shop(b, P390, name='walls', touch=True)
    # standing in the street right in front of the window: the shelves are 3 m away behind glass and a wall
    await ev(pg, f"{ST}.debug.place(-2.2, 0.6, Math.PI)"); pts = {p['id']: p for p in await ev(pg, f"{ST}.debug.points()")}
    r = await ev(pg, f"{ST}.usePoint('pt-inspect-look')"); c = await ev(pg, f"{ST}.debug.counters"); before = await state(pg)
    check(not pts['pt-inspect-look']['shown'] and not pts['pt-inspect-look']['inRange'] and r == 'walking' and c['fired'] == 0, f'walls: from the street the points inside are not offered, and asking for one anyway only starts a walk ({r}) — nothing is used through the wall')
    trail = await arrive(pg); st = await state(pg)
    check(all(t['onFloor'] for t in trail) and all(1.3 <= t['x'] <= 1.9 for t in trail if -0.3 < t['z'] < 0.45) and 'look' in st['scenes']['list']['shop-1']['inspections'] and 'look' not in before['scenes']['list']['shop-1']['inspections'],
          f'walls: the walk goes round through the door ({len(trail)} samples on the floor, none inside a wall) and the point is used only on arrival')
    # a tap on the floor behind the counter, on a shelf and far outside: never a position off the floor
    bad = []
    for x, z in ((0.9, -4.2), (-2.9, -2.5), (2.6, -2.2), (0.0, -6.5), (9.0, 1.0), (-1.3, 2.6)):
        await ev(pg, f"{ST}.tapGround({x}, {z})"); t = await arrive(pg, 30)
        if not all(q['onFloor'] for q in t): bad.append((x, z))
    cnt = await ev(pg, f"{ST}.debug.counters")
    check(not bad and cnt['recoveries'] == 0, f'walls: taps on the owner\'s side, on shelves, on the fridge and outside the scene never put the character off the floor ({bad}; recoveries {cnt["recoveries"]}, replans {cnt["replans"]})')
    # the camera stays in its box in every frame of a walk from the back of the shop to the far end of the street
    # The scene also runs in real time between two steps of the test, so the NUMBER of samples depends on how busy the machine is
    # (13 on a quiet run, 9 under load). What the check needs is that the samples cover the walk: the character moved at least
    # 3 m between the first and the last one, and no two neighbouring samples are more than 1.5 m apart.
    h0 = await ev(pg, f"{ST}.debug.hero()"); await ev(pg, f"{ST}.tapGround(-5.5, 2.0)"); cams = []; hs = [(h0['x'], h0['z'])]
    for _ in range(80):
        h = await adv(pg, 0.25); cm = await ev(pg, f"{ST}.debug.camera()"); cams.append(cm['pos']); hs.append((h['x'], h['z']))
        if not h['travelling']: break
    bx = (await ev(pg, f"{ST}.debug.camera()"))['box']
    dist = lambda a, c: ((a[0] - c[0]) ** 2 + (a[1] - c[1]) ** 2) ** 0.5
    span = dist(hs[0], hs[-1]); gap = max(dist(hs[i], hs[i + 1]) for i in range(len(hs) - 1))
    check(all(bx[0] <= p[0] <= bx[3] and bx[1] <= p[1] <= bx[4] and bx[2] <= p[2] <= bx[5] for p in cams) and len(cams) >= 5 and span >= 3.0 and gap <= 1.5,
          f'walls: over {len(cams)} frames of a walk out of the shop ({span:.1f} m, the widest step between two samples {gap:.2f} m) the camera never left its box (always south of the front wall: z ≥ {min(p[2] for p in cams):.1f} m, y ≥ {min(p[1] for p in cams):.1f} m)')
    # stuck recovery: put the character inside the counter — it is put back on the floor at once
    await ev(pg, f"{ST}.debug.place(0.9, -3.2, 0)"); h = await adv(pg, 0.2); cnt = await ev(pg, f"{ST}.debug.counters")
    check(h['onFloor'] and cnt['recoveries'] >= 1, f'walls: a character that ends up where it cannot stand is put back on the floor (recoveries {cnt["recoveries"]}, "{cnt["lastRecover"]}")')
    await ctx.close()

# ---------------------------------------------------------------- the light mode toggle
async def sec_lite(b):
    ctx, pg = await enter_shop(b, P390, name='lite', touch=True)
    await pg.click('#ls3dSet summary'); await pg.check('#ls3dLite'); await pg.wait_for_selector('#lsStage', state='detached')
    prefs = await ev(pg, "JSON.parse(localStorage.getItem('rr2-life:ui'))")
    check(prefs.get('lite3d') is True and await pg.locator('canvas').count() == 0 and await pg.locator('#lsDecBar').count() == 1 and (await flow(pg)) == 'scene-active', 'lite: "מצב קל (בלי תלת־ממד)" removes the stage at once, keeps the scene and its sheet, and is saved under rr2-life:ui')
    if await pg.locator('#lsSecBar').is_visible(): await pg.click('[data-sec="check"]')
    await pg.click('[data-action="inspect-look"]'); await pg.wait_for_selector('#lsResult'); await shot(pg, 'lite_390_sheet', slot=False)
    n0 = len(pg.reqs); await pg.reload(); await pg.wait_for_selector('.ls-scene[data-scene="shop"] #lsDecBar'); await pg.wait_for_timeout(600)
    check(await pg.locator('canvas').count() == 0 and (await pg.get_attribute('.ls-scene', 'data-view')) == 'sheet' and not [u for u in pg.reqs[n0:] if 'stage.js' in u or 'vendor/three' in u], 'lite: after a reload the scene opens as the sheet and the 3D code is not fetched')
    await pg.click('[data-k="bar-leave"]'); await pg.wait_for_selector('#lsRoll'); await pg.click('#lsRevisit'); await confirm(pg); await pg.wait_for_selector('.ls-scene[data-scene="shop"] #lsDecBar')
    st = await state(pg)
    check(st['flow']['state'] == 'scene-active' and st['flow']['cur']['scene'].get('lite') is True, 'lite: entering a scene in the light mode answers useLite (the engine knows the scene is shown plain)')
    await pg.click('#ls3dSet summary'); await pg.uncheck('#ls3dLite'); await stage_ready(pg)
    prefs = await ev(pg, "JSON.parse(localStorage.getItem('rr2-life:ui'))"); s = await ev(pg, f"{ST}.debug.sample(16)")
    check(prefs.get('lite3d') is False and s['filled'] / s['total'] > 0.5, 'lite: switching it off brings the 3D scene back in the same visit')
    await ctx.close()

# ---------------------------------------------------------------- WebGL context loss
async def sec_lost(b):
    ctx, pg = await enter_shop(b, P390, name='lost', touch=True)
    await tap_point(pg, 'way-in', True); await arrive(pg); before = await state(pg)
    ok = await ev(pg, f"{ST}.debug.loseContext()"); await pg.wait_for_selector('#ls3dGone')
    check(ok and await pg.locator('canvas').count() == 0 and (await flow(pg)) == 'scene-active' and core(before) == core(await state(pg)), 'lost: a lost WebGL context drops to the decision sheet with a plain notice; the scene and the save are untouched')
    if await pg.locator('#lsSecBar').is_visible(): await pg.click('[data-sec="check"]')
    await pg.click('[data-action="inspect-look"]'); await pg.wait_for_selector('#lsResult')
    check('look' in (await state(pg))['scenes']['list']['shop-1']['inspections'], 'lost: the scene goes on in the sheet (an action is applied)')
    await shot(pg, 'lost_390_sheet', slot=False)
    await pg.click('#ls3dRetry'); await stage_ready(pg); h = await ev(pg, f"{ST}.debug.hero()")
    check(h['onFloor'] and h['zone'] == 'in' and await pg.locator('#ls3dGone').count() == 0, '"try again in 3D" rebuilds the stage; with progress in the scene the character is inside')
    # the context is lost on the way out: the return to the board is completed anyway
    await ev(pg, f"window.__keep = {ST}; {ST}.debug.freeze(true)"); await pg.click('[data-k="bar-leave"]')
    await pg.wait_for_function("document.getElementById('lsApp').dataset.flow === 'returning'"); await ev(pg, "window.__keep.debug.loseContext()")
    try: await pg.wait_for_selector('#lsRoll', timeout=6000); back = True
    except Exception: back = False
    check(back and (await flow(pg)) == 'board-ready' and await pg.locator('canvas').count() == 0, 'lost: a context lost during the way out does not strand the player — the board is back within seconds')
    await ctx.close()

# ---------------------------------------------------------------- load failure
async def sec_fail(b):
    ctx, pg = await new_page(b, P390, name='fail', touch=True); await opening(pg)
    await pg.route('**/assets/lifesim/cast/hero-*.glb', lambda r: r.abort())
    await to_shop(pg, wait=None); await pg.wait_for_selector('#lsSceneFail'); st = await state(pg)
    opts = [await pg.locator(f'#lsSceneLoad [data-k="{k}"]').count() for k in ('retry3d', 'lite', 'bar-leave')]
    check(st['flow']['state'] == 'scene-loading' and st['flow']['cur']['scene'].get('fails', 0) >= 1 and opts == [1, 1, 1], f'fail: when the models do not arrive the engine is told (sceneFailed), the turn is kept, and three ways on are offered: try again, plain view, leave ({await pg.inner_text("#lsSceneFail")})')
    await shot(pg, 'fail_390', slot=False)
    await pg.click('#ls3dRetry'); await pg.wait_for_selector('#lsSceneFail'); st = await state(pg)
    check(st['flow']['cur']['scene'].get('fails', 0) >= 2 and st['flow']['state'] == 'scene-loading', 'fail: "try again" really tries again (it fails again while the files are blocked)')
    await pg.unroute('**/assets/lifesim/cast/hero-*.glb'); await pg.click('#ls3dRetry'); await stage_ready(pg); await pg.wait_for_function("document.getElementById('lsApp').dataset.flow === 'scene-active'")
    check((await ev(pg, f"{ST}.debug.sample(16)"))['filled'] > 100, 'fail: once the files arrive, "try again" opens the scene in 3D')
    await ctx.close()
    ctx, pg = await new_page(b, P390, name='fail-code', touch=True); await opening(pg); await pg.route('**/vendor/three/build/*.js', lambda r: r.abort())
    await to_shop(pg, wait=None); await pg.wait_for_selector('#lsSceneFail'); st = await state(pg)
    check(st['flow']['state'] == 'scene-loading' and await pg.locator('#ls3dRetry').count() == 1, 'fail: when three.js itself does not arrive the same three ways on are offered')
    await pg.unroute('**/vendor/three/build/*.js'); await pg.evaluate("window.__same = 1"); await pg.click('#ls3dRetry'); await stage_ready(pg); await pg.wait_for_function("document.getElementById('lsApp').dataset.flow === 'scene-active'")
    reloaded = await pg.evaluate("window.__same === undefined"); st2 = await state(pg)
    check(reloaded and core(st) == core(st2) and (await ev(pg, f"{ST}.debug.sample(16)"))['filled'] > 100, 'fail: "try again" after the code failed to load reloads the page (a failed module stays failed) — the same turn, the same scene, now in 3D')
    await ctx.close()
    ctx, pg = await new_page(b, P390, name='fail2', touch=True); await opening(pg); await pg.route('**/assets/lifesim/cast/hero-*.glb', lambda r: r.abort())
    await to_shop(pg, wait=None); await pg.wait_for_selector('#lsSceneFail'); await pg.click('#lsSceneLoad [data-k="lite"]'); await pg.wait_for_selector('.ls-scene[data-scene="shop"] #lsDecBar')
    st = await state(pg)
    check(st['flow']['state'] == 'scene-active' and st['flow']['cur']['scene'].get('lite') is True and await pg.locator('canvas').count() == 0, 'fail: "plain view" enters the same scene as the sheet')
    await ctx.close()

# ---------------------------------------------------------------- ten times in and out
async def sec_cycles(b):
    ctx, pg = await enter_shop(b, DESK, name='cycles'); cdp = await ctx.new_cdp_session(pg)
    async def heap():
        await cdp.send('HeapProfiler.collectGarbage'); await pg.wait_for_timeout(150); await cdp.send('HeapProfiler.collectGarbage')
        return (await cdp.send('Runtime.getHeapUsage'))['usedSize'] / 1048576
    mem = []; heaps = []; left = []
    for i in range(10):
        await owner_ready(pg); await adv(pg, 0.2); m = await ev(pg, f"{ST}.debug.memory()"); st = await ev(pg, f"{ST}.stats()"); mem.append([m['geometries'], m['textures'], m['programs'], st['drawCalls']])
        await pg.click('[data-k="bar-leave"]'); await pg.wait_for_selector('#lsRoll', timeout=30000)
        left.append(await pg.locator('#lsStage').count() + await pg.locator('canvas').count()); heaps.append(round(await heap(), 2))
        if i < 9:
            await pg.click('#lsRevisit'); await confirm(pg); await stage_ready(pg); await pg.wait_for_function("document.getElementById('lsApp').dataset.flow === 'scene-active'"); await adv(pg, 0.5)
    check(all(x == 0 for x in left), 'cycles: after every exit the stage and its canvas are gone from the page')
    check(all(m[:3] == mem[1][:3] for m in mem[1:]) and abs(mem[0][0] - mem[-1][0]) <= 1 and mem[0][1] == mem[-1][1], f'cycles: renderer.info does not grow over 10 entries — geometries / textures / programs / draw calls: first entry {mem[0]}, every later one {mem[-1]} (the first visit plays the entry move and holds one geometry more)')
    check(heaps[-1] - heaps[2] < 2.5, f'cycles: the JS heap after GC does not keep growing over 10 enter / exit cycles ({heaps} MB)')
    DATA['cycles'] = {'rendererInfo': mem, 'heapAfterGcMB': heaps}
    await ctx.close()

# ---------------------------------------------------------------- reduced motion, skipped intro
async def sec_motion(b):
    ctx, pg = await new_page(b, P390, reduced='reduce', name='motion', touch=True); await opening(pg); await to_shop(pg)
    s = await ev(pg, f"{ST}.state()"); cam = await ev(pg, f"{ST}.debug.camera()")
    check(s['reducedMotion'] and s['phase'] == 'play' and not cam['moving'] and cam['name'] == 'street', 'motion: under reduced motion there is no camera move on the way in — the street frame at once')
    if await pg.locator('#lsSecBar').is_visible(): await pg.click('[data-sec="talk"]')
    await pg.click('[data-action="talk"]'); await pg.wait_for_selector('#lsDialogue'); h = await ev(pg, f"{ST}.debug.hero()"); cam = await ev(pg, f"{ST}.debug.camera()")
    check(h['zone'] == 'in' and abs(h['x'] - 0.9) < 0.05 and not cam['moving'] and cam['name'] == 'talk', 'motion: an action from the list places the character at its point without a walk, and the camera cuts instead of moving')
    await pg.click('#lsDlgClose'); await pg.click('[data-k="bar-leave"]'); await pg.wait_for_selector('#lsRoll', timeout=10000)
    check((await flow(pg)) == 'board-ready', 'motion: leaving returns to the board at once (no exit beat)')
    await ctx.close()
    ctx, pg = await new_page(b, P390, name='skip', touch=True, prefs={'skipIntro': True}); await opening(pg); await to_shop(pg, wait=None)
    await pg.wait_for_function(f"{HAS} && {ST}.state().status === 'ready'"); ph = await ev(pg, f"[{ST}.state().phase, {ST}.debug.camera().name]")
    await stage_ready(pg); await pg.click('[data-k="bar-leave"]'); await pg.wait_for_selector('#lsRoll', timeout=30000); await pg.click('#lsRevisit'); await confirm(pg)
    await pg.wait_for_function(f"{HAS} && {ST}.state().status === 'ready'"); ph2 = await ev(pg, f"[{ST}.state().phase, {ST}.debug.camera().name]")
    check(ph[1] == 'street' and ph2[1] == 'street', f'motion: with "skip the entry move" (and on every repeated visit) the scene opens on the street frame, not on the far arrival frame ({ph}, {ph2})')
    await ctx.close()
    ctx, pg = await enter_shop(b, P390, name='hidden', touch=True)
    await ev(pg, f"window.__keep = {ST}")                 # the stage's element leaves the page with the scene's screen; the stage itself is kept
    await pg.click('[data-tab="status"]'); await pg.wait_for_timeout(300); p1 = await ev(pg, "window.__keep.state().paused"); r1 = await ev(pg, "window.__keep.debug.counters.renders"); await pg.wait_for_timeout(700); r2 = await ev(pg, "window.__keep.debug.counters.renders")
    await pg.click('[data-tab="board"]'); await pg.wait_for_selector('#lsStage canvas'); await pg.wait_for_timeout(500); p2 = await ev(pg, f"{ST}.state().paused"); r3 = await ev(pg, f"{ST}.debug.counters.renders"); same = await ev(pg, f"window.__keep === {ST}")
    check(p1 and r2 == r1 and not p2 and r3 > r2 and same, f'motion: on another screen of the game the stage is kept but stops drawing ({r1} → {r2} frames), and goes on when the scene is shown again ({r3})')
    await ctx.close()

# ---------------------------------------------------------------- axe
async def sec_axe(b):
    if not os.path.exists(AXE): check(False, 'axe: tests/vendor/axe-core/axe.min.js is missing'); return
    for name, vp, touch in (('390', P390, True), ('1280', DESK, False)):
        ctx, pg = await enter_shop(b, vp, name='axe-' + name, touch=touch)
        await tap_point(pg, 'way-in', touch); await arrive(pg); await pg.add_script_tag(path=AXE)
        r = await pg.evaluate("async () => { const r = await axe.run(document, { resultTypes: ['violations'] }); return r.violations.filter((v) => ['serious', 'critical'].includes(v.impact)).map((v) => v.id + ' ×' + v.nodes.length + ' ' + v.nodes[0].target.join(' ')); }")
        check(r == [], f'axe ({name}, scene in 3D): 0 serious / critical violations ({r})')
        small = await pg.evaluate("() => [...document.querySelectorAll('#lsStage button:not([hidden])')].map((e) => e.getBoundingClientRect()).filter((r) => r.width > 0 && (r.width < 43.5 || r.height < 43.5)).length")
        over = await pg.evaluate("document.documentElement.scrollWidth - document.documentElement.clientWidth")
        check(small == 0 and over <= 0, f'axe ({name}): every point is a button of at least 44 px; no horizontal overflow ({over})')
        await ctx.close()

# ---------------------------------------------------------------- screenshots that the path does not take
async def sec_shots(b):
    for name, vp, touch in (('390', P390, True), ('1280', DESK, False)):
        ctx, pg = await enter_shop(b, vp, name='shots-' + name, touch=touch)
        await shot(pg, f'{name}_page_street', slot=False)
        await tap_point(pg, 'way-in', touch); await arrive(pg); await adv(pg, 1.2); await shot(pg, f'{name}_page_interior', slot=False)
        # walk away: the offer is closed without a purchase → shutters and "סגור" on the way out
        if await pg.locator('#lsSecBar').is_visible(): await pg.click('[data-sec="decide"]')
        await pg.click('[data-action="decline"]'); await pg.wait_for_selector('#lsDlg[open] #lsYes'); await ev(pg, f"{ST}.debug.freeze(true)"); await confirm(pg)
        await pg.wait_for_function(f"document.getElementById('lsApp').dataset.flow === 'returning' && {HAS} && {ST}.state().phase === 'exit'"); await adv(pg, 0.8)
        d = await ev(pg, f"{ST}.debug.dressed()"); await shot(pg, f'{name}_street_closed')
        check(d['closed'] and not d['sale'] and not d['fresh'], f'shots {name}: after walking away the shop is shown closed (shutters, "סגור"), saved under {SHOT}')
        await pg.click('#lsSkipExit'); await pg.wait_for_selector('#lsRoll')
        await ctx.close()

# ---------------------------------------------------------------- a phone: the scene is the screen, no point on a face
async def sec_phone(b):
    for name, vp in (('360', {'width': 360, 'height': 640}), ('390', P390)):
        ctx, pg = await enter_shop(b, vp, name='phone-' + name, touch=True); worst = []; n = 0; menus = 0
        box = await pg.locator('#ls3dSlot').bounding_box()
        check(box['height'] >= 0.42 * vp['height'] and box['width'] >= vp['width'] - 24, f'phone {name}: the picture is the full width and just under half the height of the screen ({box["width"]:.0f}×{box["height"]:.0f} of {vp["width"]}×{vp["height"]})')
        spots = [(0.5, 1.75, 3.14), (-1.3, 2.06, 3.14), (1.6, -1.1, 3.14), (0.9, -2.5, 3.14), (1.7, -2.5, 3.14), (0.05, -2.5, 3.14), (-2.2, -2.6, -1.57), (-1.75, -1.5, 0), (2.18, -1.0, 1.57), (1.9, -2.2, 1.57), (-0.2, -1.2, 2.0)]
        await owner_ready(pg)
        for x, z, yaw in spots:
            await ev(pg, f"{ST}.debug.place({x}, {z}, {yaw})"); await adv(pg, 1.2)
            pts = await ev(pg, f"{ST}.debug.points()"); people = await ev(pg, f"{ST}.debug.people()"); f = layout_faults(pts, people, box); n += sum(1 for q in pts if q['shown']); menus += sum(1 for q in pts if q['inMenu'])
            if f: worst.append(((x, z), f))
        check(not worst, f'phone {name}: from {len(spots)} places in the street and the shop — {n} points placed beside their anchors, {menus} sent to the chip — no point touches a head, no two are closer than 48 px, none is lost ({worst[:2]})')
        await shot(pg, f'{name}_phone_interior_door'); await ev(pg, f"{ST}.debug.place(1.6, -1.1, 3.14)"); await adv(pg, 1.2)
        pts = await ev(pg, f"{ST}.debug.points()"); inm = [q['id'] for q in pts if q['inMenu']]
        if inm:
            await pg.locator('#lsStage .s3-more').tap(); items = await pg.locator('#lsStage .s3-mi').count(); small = await pg.evaluate("() => [...document.querySelectorAll('#lsStage .s3-mi, #lsStage .s3-more')].map((e) => e.getBoundingClientRect()).filter((r) => r.height < 43.5).length")
            await shot(pg, f'{name}_phone_chip_open'); await pg.locator(f'#lsStage [data-menu-point="{inm[0]}"]').tap(); h = await adv(pg, 0.4)
            check(items == len(inm) and small == 0 and (h['travelling'] or h['pending'] or (await flow(pg)) != 'scene-active' or await pg.locator('#lsResult').count()), f'phone {name}: the chip lists the {items} points that found no free spot (44 px rows); choosing one does what its point does')
        else: check(True, f'phone {name}: every point found a free spot at the door (no chip needed)')
        # [life-int2] the owner's name line at the counter: whole — wrapped / shrunk, never ellipsised (the seventh place of tests/lifesim_int2_e2e.py `tags`)
        await ev(pg, f"{ST}.debug.place(0.9, -2.5, 3.14)"); await adv(pg, 1.2); await pg.wait_for_timeout(100); ow = await ev(pg, f"{ST}.debug.owner()")
        t = await pg.evaluate("""(() => { const t = document.querySelector('#lsStage .s3-name'); if (!t || t.hidden) return null; const cs = getComputedStyle(t), r = t.getBoundingClientRect(), s = t.parentElement.getBoundingClientRect(), pad = parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom), lh = parseFloat(cs.lineHeight), rg = document.createRange(); rg.selectNodeContents(t); const tr = rg.getBoundingClientRect();
          return { text: t.textContent, ellipsis: cs.textOverflow === 'ellipsis' && cs.overflow !== 'visible', nowrap: cs.whiteSpace === 'nowrap', clipX: t.scrollWidth > t.clientWidth + 1, clipY: t.scrollHeight > t.clientHeight + 1, textOut: tr.left < r.left - 1 || tr.right > r.right + 1 || tr.bottom > r.bottom + 1, font: parseFloat(cs.fontSize), lines: Math.round((t.clientHeight - pad) / lh), inside: r.left >= s.left - 0.5 && r.right <= s.right + 0.5 && r.top >= s.top - 0.5 }; })()""")
        check(t and t['text'] == ow['label'] and not t['ellipsis'] and not t['nowrap'] and not t['clipX'] and not t['clipY'] and not t['textOut'] and t['font'] >= 12 and t['lines'] <= 2 and t['inside'], f'phone {name}: at the counter the owner\'s name line "{t and t["text"]}" is whole — {t and t["lines"]} line(s) at {t and t["font"]} px, no ellipsis ({t})')
        await shot(pg, f'{name}_phone_owner_tag')
        await ctx.close()
    # a reaction is seen: the picture stays on screen while the list of offers is used
    ctx, pg = await enter_shop(b, P390, name='phone-sticky', touch=True); await tap_point(pg, 'way-in', True); await arrive(pg); await owner_ready(pg)
    await pg.click('[data-sec="offer"]'); await pg.locator('[data-action="offer-500"]').scroll_into_view_if_needed(); r = await pg.evaluate("() => { const r = document.getElementById('ls3dSlot').getBoundingClientRect(), b = document.querySelector('[data-action=\"offer-500\"]').getBoundingClientRect(); return [r.top, r.bottom, b.top, innerHeight]; }")
    check(r[0] >= -1 and r[1] > 260 and r[2] >= r[1] - 1, f'phone 390: with the list of offers in use the picture is still on screen (it spans {r[0]:.0f}…{r[1]:.0f} px, the offer button starts at {r[2]:.0f})')
    # [life-int2] the stage's clock is frozen from the offer to the read: the reaction starts when the answer reaches the picture and is
    # then 0.6 s old by the scene's own clock — not by however long the confirm dialog and a busy machine took (the player's clip had ended once)
    await ev(pg, f"{ST}.debug.freeze(true)")
    try:
        await pg.click('[data-action="offer-500"]'); await confirm(pg); await adv(pg, 0.6); ow = await ev(pg, f"{ST}.debug.owner()"); h = await ev(pg, f"{ST}.debug.hero()"); o = (await state(pg))['scenes']['list']['shop-1']['offers'][0]
    finally: await ev(pg, f"{HAS} && {ST}.debug.freeze(false)")
    check(ow['clip'] in ('success', 'disappointment', 'talk') and h['clip'] in ('success', 'disappointment'), f'phone 390: both react to the answer to the offer (accepted: {o["accepted"]} → the owner plays "{ow["clip"]}", the player "{h["clip"]}")')
    await adv(pg, 0.6); await shot(pg, '390_phone_offer_reaction_page', slot=False); await ctx.close()

# ---------------------------------------------------------------- what the scene downloads, per tier (asserted)
async def sec_budget(b):
    out = {}
    for q, limit in (('low', 2.5), ('medium', 4.0), ('high', 99)):   # MiB (2^20 bytes), the one unit of every lifesim download budget; the `…MB` keys of download-scene3d.json are MiB too
        ctx, pg = await new_page(b, P390, name='budget-' + q, touch=True, prefs={'q3d': q, 'skipIntro': True}); sizes = {}
        async def on_resp(r, sizes=sizes):
            u = r.url
            if '/vendor/three/' in u or '/view3d/' in u or '/assets/lifesim/' in u:
                try: sizes[u.split('/')[-1]] = len(await r.body())
                except Exception: pass
        pg.on('response', lambda r: asyncio.ensure_future(on_resp(r)))
        await opening(pg); await to_shop(pg); await pg.wait_for_timeout(300); entry = dict(sizes)
        await owner_ready(pg); await pg.wait_for_function(f"{ST}.stats().props.loaded + {ST}.stats().props.failed === {ST}.stats().props.wanted", timeout=TO); await pg.wait_for_timeout(500)
        e = sum(entry.values()) / 1048576; t = sum(sizes.values()) / 1048576; out[q] = {'entryMB': round(e, 2), 'entryFiles': len(entry), 'totalMB': round(t, 2), 'totalFiles': len(sizes), 'models': {k: v for k, v in sizes.items() if k.endswith('.glb')}}
        check(t <= limit and any(k.endswith({'low': '-lo.glb', 'medium': '-md.glb', 'high': 'hero-n.glb'}[q]) for k in entry), f'budget {q}: the scene downloads {t:.2f} MiB in {len(sizes)} files in all — three.js, the scene code, the player, the owner, the props; uncompressed, as this server sends them{"" if limit > 50 else f" (limit {limit} MiB)"}; {e:.2f} MiB of it had arrived a moment after the street could be walked')
        await ctx.close()
    DATA['budget'] = out; json.dump(out, open(os.path.join(ROOT, 'docs', 'life-sim', 'data', 'download-scene3d.json'), 'w'), indent=1)

# ---------------------------------------------------------------- the other shapes of screen: a phone on its side, a small phone, dark
async def sec_sizes(b):
    for name, vp, scheme in (('844x390', {'width': 844, 'height': 390}, 'light'), ('360', {'width': 360, 'height': 640}, 'light'), ('390_dark', P390, 'dark'), ('360_dark', {'width': 360, 'height': 640}, 'dark'), ('1280', DESK, 'light')):
        ctx, pg = await new_page(b, vp, name='sizes-' + name, touch=vp['width'] < 900, scheme=scheme); await opening(pg); await to_shop(pg); await owner_ready(pg)
        await adv(pg, 0.5); await shot(pg, f'{name}_page_street', slot=False); await ev(pg, f"{ST}.usePoint('way-in')"); await arrive(pg); await adv(pg, 1.2)
        box = await pg.locator('#ls3dSlot').bounding_box(); pts = await ev(pg, f"{ST}.debug.points()"); people = await ev(pg, f"{ST}.debug.people()"); f = layout_faults(pts, people, box)
        await pg.evaluate("document.getElementById('ls3dSlot').scrollIntoView({ block: 'start' })"); await pg.wait_for_timeout(200)
        cover = await pg.evaluate("() => { const s = document.getElementById('ls3dSlot').getBoundingClientRect(), d = document.getElementById('lsDecBar').getBoundingClientRect(); return Math.max(0, Math.min(s.bottom, d.bottom) - Math.max(s.top, d.top)); }")
        s = await ev(pg, f"{ST}.debug.sample(16)"); await shot(pg, f'{name}_page_interior', slot=False)
        check(not f and cover <= 1 and s['filled'] / s['total'] > 0.5, f'sizes {name}: canvas {box["width"]:.0f}×{box["height"]:.0f} — the points keep clear of faces and of each other, and the decision bar does not lie over the picture (overlap {cover:.0f} px) ({f[:2]})')
        await ctx.close()

# ---------------------------------------------------------------- generated props and the cast, per tier
async def sec_props(b):
    ctx, pg = await new_page(b, DESK, name='props-low', prefs={'q3d': 'low', 'skipIntro': True}); await opening(pg); await to_shop(pg); await owner_ready(pg); await pg.wait_for_timeout(800)
    st = await ev(pg, f"{ST}.stats()"); got = [u.split('/')[-1] for u in pg.reqs if '/assets/lifesim/' in u]; ow = await ev(pg, f"{ST}.debug.owner()")
    check(st['props']['wanted'] == 0 and not [g for g in got if '/props/' in g] and not [u for u in pg.reqs if '/assets/lifesim/props/' in u], f'props: the low tier fetches no generated prop — the kit\'s own stand-ins are the scene ({st["drawCalls"]} draw calls, {st["triangles"]} triangles)')
    check(ow['cast'] == 'shop-owner-f' and sorted(g for g in got if g.endswith('.glb')) == ['hero-n-anims.glb', 'hero-n-lo.glb', 'shop-owner-f-anims.glb', 'shop-owner-f-lo.glb'] and ow['hero'] == 'hero-n', f'props: the cast of the scene is the player\'s character (a life in the neutral form → {ow["hero"]}) and ONE owner chosen by the form the scene view gives (f → {ow["cast"]}, {ow["height"]} m) — four model files and two manifests')
    await ctx.close()
    ctx, pg = await new_page(b, DESK, name='props-high', prefs={'q3d': 'high', 'skipIntro': True}); await opening(pg, 5, 'rich'); await to_shop(pg)
    await pg.wait_for_function(f"{ST}.stats().props.loaded + {ST}.stats().props.failed === {ST}.stats().props.wanted", timeout=TO); await owner_ready(pg); st = await ev(pg, f"{ST}.stats()"); ow = await ev(pg, f"{ST}.debug.owner()")
    check(st['props']['wanted'] == 9 and st['props']['loaded'] == 9 and st['env']['props'] == 9, f'props: the high tier adds the 9 generated props after the scene is usable ({st["env"]["propTriangles"]} triangles of props; {st["drawCalls"]} draw calls, {st["triangles"]} triangles with the shadow pass)')
    check(ow['cast'] == 'shop-owner-m' and abs(ow['height'] - 1.74) < 0.02, f'props: a male owner is the other cast member ({ow["cast"]}, {ow["height"]} m)')
    await adv(pg, 0.5); await shot(pg, '1280_high_street_props'); await ev(pg, f"{ST}.usePoint('way-in')"); await arrive(pg); await adv(pg, 1.2); await shot(pg, '1280_high_interior_props')
    DATA['high'] = st; await ctx.close()
    ctx, pg = await new_page(b, P390, name='props-medium', touch=True, prefs={'q3d': 'medium', 'skipIntro': True}); await opening(pg)
    await pg.route('**/assets/lifesim/props/bench.glb', lambda r: r.abort()); await pg.route('**/assets/lifesim/cast/shop-owner-*.glb', lambda r: r.abort())
    await to_shop(pg); await pg.wait_for_function(f"{ST}.stats().props.loaded + {ST}.stats().props.failed === {ST}.stats().props.wanted", timeout=TO); await owner_ready(pg); st = await ev(pg, f"{ST}.stats()"); ow = await ev(pg, f"{ST}.debug.owner()")
    check(st['props']['wanted'] == 7 and st['props']['failed'] == 1 and st['env']['props'] == 6 and (await flow(pg)) == 'scene-active', f'props: the medium tier asks for 7 props; one that does not arrive leaves its stand-in in place and the scene is not held up ({st["props"]})')
    check(ow['cast'] == 'hero-copy' and ow['label'], f'props: when the owner\'s own model does not arrive the owner is a re-dressed copy of the hero — never a missing person ("{ow["label"]}")')
    await adv(pg, 0.5); await shot(pg, '390_medium_street_props'); await ev(pg, f"{ST}.usePoint('way-in')"); await arrive(pg); await adv(pg, 1.2); await shot(pg, '390_medium_interior_props')
    ERRS[:] = [e for e in ERRS if 'props-medium' not in e]      # the two blocked files are reported by the browser as failed requests
    await ctx.close()

# ---------------------------------------------------------------- the camera experiment of brief §10 (opt-in)
async def sec_camera(b):
    ctx, pg = await enter_shop(b, P390, name='camera', touch=True); out = {}
    spots = {'street': (0.5, 1.75, 3.14), 'door': (1.6, -1.1, 3.14), 'counter': (0.9, -2.5, 3.14), 'shelves': (-2.2, -2.6, -1.57)}
    for mode in ('fixed', 'iso', 'third'):
        await ev(pg, f"{ST}.setCameraMode('{mode}')"); out[mode] = {}
        for spot, (x, z, yaw) in spots.items():
            await ev(pg, f"{ST}.debug.place({x}, {z}, {yaw})"); await adv(pg, 1.0); out[mode][spot] = await ev(pg, f"{ST}.debug.probe()")
            await pg.locator('#ls3dSlot').screenshot(path=SHOT + f'camera_{mode}_{spot}.png')
    DATA['camera'] = out
    for mode, rows in out.items(): log(mode, ' · '.join(f'{k}: {r["clear"]}/{r["total"]} points clear, hero {r["heroPx"]} px{"" if r["heroClear"] else " HIDDEN"}, gap {r["minGapPx"]}' for k, r in rows.items()))
    check(len(out) == 3, 'camera: three camera families measured from four spots on a 390 px screen')
    json.dump(out, open(os.path.join(ROOT, 'docs', 'life-sim', 'data', 'camera-experiment.json'), 'w'), indent=1); await ctx.close()

# ---------------------------------------------------------------- measurements (opt-in; software rendering)
async def sec_perf(b):
    rows = []
    for vp_name, vp in (('390', P390), ('1280', DESK)):
        for q in ('low', 'medium', 'high'):
            ctx, pg = await new_page(b, vp, name=f'perf-{vp_name}-{q}', prefs={'q3d': q, 'skipIntro': True}); await opening(pg); await to_shop(pg)
            for zone in ('street', 'interior'):
                if zone == 'interior': await ev(pg, f"{ST}.debug.place(1.6, -1.15, Math.PI)"); await adv(pg, 1.0)
                await ev(pg, f"{ST}.tapGround({'-3, 2' if zone == 'street' else '-1.9, -3.2'})"); await pg.wait_for_timeout(5000)
                s = await ev(pg, f"{ST}.stats()"); st = await ev(pg, f"{ST}.state()")
                rows.append({'viewport': vp_name, 'quality': q, 'zone': zone, 'renderer': st['renderer'], 'software': st['software'], 'load': st['load'], **s}); log(vp_name, q, zone, json.dumps({k: s[k] for k in ('fps', 'frameMedianMs', 'frameP95Ms', 'drawCalls', 'triangles', 'geometries', 'textures', 'programs', 'canvas', 'shadowMap')}))
            await ctx.close()
    DATA['perf'] = rows; json.dump(rows, open(os.path.join(ROOT, 'docs', 'life-sim', 'data', 'perf-scene3d.json'), 'w'), indent=1)
    check(all(r['frames'] > 5 for r in rows), f'perf: {len(rows)} measurements written to docs/life-sim/data/perf-scene3d.json (software rendering — not a phone)')

async def main():
    os.makedirs(SHOT, exist_ok=True)
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=FB.chrome_args('offline', ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--js-flags=--expose-gc']))
        secs = [('lazy', lambda: sec_lazy(b)), ('path', lambda: sec_path(b, P390, '390', True)), ('path', lambda: sec_path(b, DESK, '1280', False, 5, 'rich', 'point', 'f')), ('blocked', lambda: sec_blocked(b)), ('tap', lambda: sec_tap(b)), ('keys', lambda: sec_keys(b)), ('walls', lambda: sec_walls(b)),
                ('lite', lambda: sec_lite(b)), ('lost', lambda: sec_lost(b)), ('fail', lambda: sec_fail(b)), ('cycles', lambda: sec_cycles(b)), ('motion', lambda: sec_motion(b)), ('axe', lambda: sec_axe(b)), ('shots', lambda: sec_shots(b)), ('props', lambda: sec_props(b)), ('phone', lambda: sec_phone(b)), ('sizes', lambda: sec_sizes(b)), ('budget', lambda: sec_budget(b)), ('camera', lambda: sec_camera(b)), ('perf', lambda: sec_perf(b))]
        for name, fn in secs:
            if not want(name): continue
            log('--- ' + name)
            try: await fn()
            except Exception as e: check(False, f'{name}: the section stopped — {type(e).__name__}: {str(e)[:300]}')
        await b.close()
    for s in SINKS:
        if getattr(s, 'violations', None): check(False, f'the Supabase guard recorded a request: {s.violations[:2]}')
    check(not ERRS, f'no page error and no console error in any section ({ERRS[:3]})')
    ok = sum(1 for r in results if r[0]); bad = [r[1] for r in results if not r[0]]
    log(f'\n{ok} passed, {len(bad)} failed'); [log('  ✘ ' + m[:240]) for m in bad]
    sys.exit(1 if bad else 0)
asyncio.run(main())
