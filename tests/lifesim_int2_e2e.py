#!/usr/bin/env python3
# מסלול חיים — [life-int2] browser suite of the four work / Lisbon places wired to story cards (content/story_places_work.js).
# Local only: nothing here talks to a server (the shared Supabase guard is installed).
#   serve the checkout:  python3 -m http.server 15711 --bind 127.0.0.1      (from the repository root)
#   run:                 PYTHONDONTWRITEBYTECODE=1 python3 tests/lifesim_int2_e2e.py [base_url] [--only=a,b,…]
# The saved games are made by tools/lifesim-int2-saves.mjs (and, for the rooms' tap check, tools/lifesim-int-saves.mjs).
# Sections: places (each wired card opens in its place at 390×844 or 1280: the place, its dressing, the person's model, the
#   player's model — aged on the Lisbon street —, two points that are buttons of the card, the download inside the budget, a
#   screenshot with the card under the picture) · tap (a real tap on the person's marker in the café and in the home room:
#   one action, the focus on the choices; the answer is given in the list and nothing is charged) · fallback (the plain card:
#   "מצב קל", no WebGL 2 — neither three.js nor the environment module is asked for —, the environment file does not
#   arrive, the context is lost, the picture is closed) · rules4 (a life on rules 4 never sees the picture) · tags (the person's name
#   line in six places (the flat with each friend: friend-f from life-int) — and once with a long name — at 360×640 and 390×844: whole, never ellipsised, ≤ 2 lines, ≥ 12 px).
# Screenshots: $RR_SHOTS or /home/claude/audit/shots/life-int2/. Everything is measured on SOFTWARE rendering.
import asyncio, json, os, subprocess, sys
from playwright.async_api import async_playwright
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import fakebackend as FB
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE)
BASE = FB.base_url('http://127.0.0.1:15711/')
OPT = dict(a[2:].split('=', 1) if '=' in a else (a[2:], '1') for a in sys.argv[1:] if a.startswith('--'))
ONLY = set(OPT['only'].split(',')) if OPT.get('only') else None
SHOT = os.environ.get('RR_SHOTS', '/home/claude/audit/shots/life-int2') + '/'
LIFE = BASE + 'life.html?ff=lifesim'
TO = 120000
MiB = 1048576   # every lifesim download budget is in MiB (2^20 bytes): the env, scene3d and int suites, download-*.json and the docs
BUDGET = {'low': 2.5 * MiB, 'medium': 4.0 * MiB, 'high': 99 * MiB}   # the limits of tests/lifesim_env_e2e.py (`budget`, LIMIT); high has no limit there
results = []; SINKS = []; ERRS = []
def log(*a): print(*a, flush=True)
def check(cond, msg):
    results.append((bool(cond), msg)); log(('PASS ' if cond else 'FAIL ') + msg); return bool(cond)
def want(name): return ONLY is None or name in ONLY
P390 = {'width': 390, 'height': 844}; DESK = {'width': 1280, 'height': 800}
ST = "document.getElementById('lsStoryStage').__stage"
HAS = "(document.getElementById('lsStoryStage') && document.getElementById('lsStoryStage').__stage)"
STATE = "() => { const t = localStorage.getItem('rr2-life:main'); return t ? JSON.parse(t).state : null; }"
SAVES = json.loads(subprocess.run(['node', os.path.join(ROOT, 'tools', 'lifesim-int2-saves.mjs')], capture_output=True, text=True, check=True).stdout)
ROOMS = json.loads(subprocess.run(['node', os.path.join(ROOT, 'tools', 'lifesim-int-saves.mjs')], capture_output=True, text=True, check=True).stdout)
ALL = {**ROOMS, **SAVES}
MODEL = {'work-cafe': 'cafe-manager-f', 'office-open': 'colleague-m', 'meet-room': 'mentor-m', 'lisbon-street': 'local-m', 'home-new': 'realtor-f'}
DRESS = {'work-cafe': 'shift', 'office-open': 'workday', 'meet-room': 'meeting', 'lisbon-street': 'evening', 'home-new': 'viewing'}
ENVMOD = {'work-cafe': 'env-cafe.js', 'office-open': 'env-office.js', 'meet-room': 'env-meet.js', 'lisbon-street': 'env-lisbon.js', 'home-new': 'env-home-new.js'}
TITLE = {'branch_rival': 'שלט חדש ממול', 'branch_manager': 'ההחלטה שהתקבלה בלעדיך', 'branch_regular': 'היא הגיעה גם לכאן', 'cafe_trial': 'חודש ניסיון', 'cafe_contract': 'שלושה עמודים וחתימה', 'office_team': 'שני חדשים', 'office_crisis': 'בקשה מהדלת האחורית', 'meet_lisbon': 'מכר מליסבון', 'meet_dream': 'החלום, במספר',
         'meet_partner_f': 'מה עושים עם הרווח', 'meet_partner_m': 'מה עושים עם הרווח', 'home_viewing': 'בית פתוח', 'meet_video': 'שיחת וידאו', 'meet_supplier': 'שיחה עם הספק', 'meet_bank': 'היועצת מהבנק מתקשרת', 'meet_fx': 'קונה מלונדון', 'meet_fr': 'נציג של בעל מותג', 'meet_sc': 'משקיע', 'meet_vo': 'המנהל המקומי', 'meet_ql': 'הספק מבקש חמש שנים', 'meet_hd': 'רואה החשבון מציע מבנה', 'meet_ch22': 'מישהי שואלת איך מתחילים', 'meet_cy': 'הצעה להכפיל קיבולת', 'meet_rm': 'הצעה מסוכנות בבנגלור', 'meet_cm': 'מתווכת עם מבנה בקנדה', 'meet_consultant': 'יועצת שמכירה את המסדרונות', 'office_form': 'הטופס הראשון, בגרמנית', 'meet_inspector': 'מבקר בלי הודעה', 'lisbon_m': 'ההצעה מליסבון, בכתב', 'lisbon_f': 'ההצעה מליסבון, בכתב', 'lisbon_n': 'ההצעה מליסבון, בכתב'}

async def new_page(b, vp, save=None, name='', touch=False, prefs=None, reduced='no-preference', init=None):
    ctx = await b.new_context(**FB.new_context_kwargs(), viewport=vp, reduced_motion=reduced, has_touch=touch)
    SINKS.append(await FB.install(ctx, None))
    if save: await ctx.add_init_script(f"if (!sessionStorage.getItem('int-seeded')) {{ sessionStorage.setItem('int-seeded', '1'); localStorage.setItem('rr2-life:main', {json.dumps(ALL[save]['text'])}); }}")
    if prefs is not None: await ctx.add_init_script(f"if (!localStorage.getItem('rr2-life:ui')) localStorage.setItem('rr2-life:ui', {json.dumps(json.dumps(prefs))})")
    if init: await ctx.add_init_script(init)
    ctx.set_default_timeout(TO); pg = await ctx.new_page(); pg.reqs = []; pg.sizes = {}
    pg.on('request', lambda r: pg.reqs.append(r.url))
    async def on_resp(r):
        try: pg.sizes[r.url] = len(await r.body())
        except Exception: pass
    pg.on('response', lambda r: asyncio.ensure_future(on_resp(r)))
    pg.on('pageerror', lambda e: (ERRS.append(f'{name}: {e}'), log('PAGEERR', name, e)))
    pg.on('console', lambda m: (ERRS.append(f'{name}: {m.text}'), log('CONSOLE', name, m.text)) if m.type == 'error' and 'Failed to load resource' not in m.text else None)
    return ctx, pg
async def state(pg): return await pg.evaluate(STATE)
async def ev(pg, expr): return await pg.evaluate(expr)
async def open_save(b, vp, save, **kw):
    ctx, pg = await new_page(b, vp, save=save, **kw); await pg.goto(LIFE); await pg.wait_for_selector('#lsApp[data-screen="game"]'); await pg.wait_for_selector('#lsRoll'); return ctx, pg
async def stage_ready(pg):
    await pg.wait_for_function(f"{HAS} && {ST}.state().status === 'ready' && {ST}.state().phase === 'play'", timeout=TO)
def three(pg): return [u for u in pg.reqs if '/vendor/three/' in u]
def envmods(pg): return [u for u in pg.reqs if any(m in u for m in ENVMOD.values())]
async def shot(pg, name):
    """The picture at the top of the window and the card under it (what a player sees when the card is on the table)."""
    await pg.evaluate("document.getElementById('lsStorySlot') ? document.getElementById('lsStorySlot').scrollIntoView({ block: 'start' }) : document.getElementById('lsStory').scrollIntoView({ block: 'start' })")
    await pg.evaluate(f"{HAS} && {ST}.debug.advance(3)"); await pg.wait_for_timeout(150); await pg.screenshot(path=SHOT + name + '.png')   # 3 s on: a seated person has sat down
async def to_choices(pg):
    for _ in range(160):
        await ev(pg, f"{ST}.debug.advance(0.25)")
        if await pg.evaluate("document.activeElement && document.activeElement.classList.contains('ls-choice')"): return True
    return False

# ---------------------------------------------------------------- places: every wired card, in its place
RUNS = [('cafe_trial', P390), ('cafe_contract', DESK), ('office_team', P390), ('office_crisis', DESK), ('meet_lisbon', P390), ('meet_dream', DESK), ('meet_partner_f', P390), ('meet_partner_m', DESK), ('home_viewing', DESK), ('meet_video', P390), ('meet_supplier', DESK), ('meet_bank', P390), ('meet_consultant', DESK), ('office_form', P390), ('meet_inspector', DESK), ('meet_fx', P390), ('meet_fr', P390), ('meet_sc', P390), ('meet_cm', P390), ('meet_vo', P390), ('meet_ql', P390), ('meet_hd', P390), ('meet_rm', P390), ('meet_cy', P390), ('meet_ch22', P390), ('lisbon_m', P390), ('lisbon_f', DESK), ('lisbon_n', P390), ('branch_rival', P390), ('branch_manager', DESK), ('branch_regular', P390)]
TIERS = {}
async def sec_places(b):
    for save, vp in RUNS:
        S = SAVES[save]; env = S['env']; tag = f"{save} {vp['width']}"
        ctx, pg = await open_save(b, vp, save, name=save, touch=vp is P390, prefs={'skipIntro': True})
        try:
            check(await pg.locator('#lsStorySlot').count() == 1 and TITLE[save] in await pg.inner_text('#lsStoryH') and await pg.get_attribute('#lsStoryPlace', 'data-env') == env, f'{tag}: the card "{TITLE[save]}" opens with a picture slot for {env}')
            await stage_ready(pg); s = await ev(pg, f"{ST}.state()"); await pg.wait_for_function(f"!!{ST}.debug.npc()", timeout=TO); npc = await ev(pg, f"{ST}.debug.npc()")
            want = {'meet_partner_f': 'partner-f', 'meet_partner_m': 'partner-m', 'branch_rival': 'shop-rival', 'branch_manager': 'employee-f', 'branch_regular': 'customer-f', 'meet_consultant': 'manager-f', 'meet_inspector': 'local-m', 'meet_fx': 'local-m', 'meet_fr': 'buyer-m', 'meet_sc': 'partner-m', 'meet_cm': 'realtor-f', 'meet_vo': 'local-m', 'meet_ql': 'buyer-m', 'meet_hd': 'buyer-m', 'meet_rm': 'buyer-m', 'meet_cy': 'buyer-m', 'meet_ch22': 'friend-f'}.get(save, S.get('model') or MODEL[env])      # [ch12] the consultant and the inspector have models of their own   # [life-ch] the partner of chapter 4 sits where the mentor does
            others = [m for m in [*MODEL.values(), 'partner-f', 'partner-m'] if m != want]
            check(s['env'] == env and s['dress'] == (S.get('dress') or DRESS[env]) and npc['cast'] == want and S['person'] in npc['label'] and not any(o in u for o in others for u in pg.reqs) and not any('parent-' in u or ('friend-' in u and not want.startswith('friend-')) for u in pg.reqs),
                  f'{tag}: {env} ({s["dress"]}) with {want} named "{npc["label"]}"; no other person\'s model is downloaded')
            g = S['hero']; hero_req = [u.rsplit('/', 1)[-1] for u in pg.reqs if '/hero-' in u]
            aged = env in ('lisbon-street', 'home-new') or bool(S.get('aged'))      # [ch10] the supplier's card: the aged hero in the meeting room
            check(hero_req and all(u.startswith((f'hero-{g}-30-', f'hero-{g}-30.')) if aged else (u.startswith((f'hero-{g}-', f'hero-{g}.')) and '-30' not in u) for u in hero_req), f'{tag}: the player is the {"aged " if aged else ""}model of the form "{g}" ({sorted(set(hero_req))})')
            mods = [u.rsplit('/', 1)[-1] for u in envmods(pg)]
            check(mods == [ENVMOD[env]] or set(mods) == {ENVMOD[env]}, f'{tag}: only the environment module of this place is fetched ({sorted(set(mods))})')
            pts = await ev(pg, f"{ST}.debug.points()"); acts = await pg.evaluate("[...document.querySelectorAll('#lsStoryPlace [data-action], #lsStory [data-choice]')].map((x) => x.dataset.action || 'choice-' + x.dataset.choice)")
            labels = await pg.evaluate("[...document.querySelectorAll('#lsStoryPlace [data-action]')].map((x) => x.textContent.trim())")
            check(sorted(p['id'] for p in pts) == ['pt-exit', 'pt-talk'] and all(p['action'] in acts for p in pts) and len([a for a in acts if a.startswith('choice-')]) >= 2, f'{tag}: two points, each also a button of the card ({labels}); the choices are only in the list')
            aria = await pg.get_attribute('#lsStoryStage canvas', 'aria-label'); check(aria and 'ברשימה' in aria, f'{tag}: the canvas says that every action is also in the list')
            await pg.wait_for_timeout(700); total = sum(v for u, v in pg.sizes.items() if '/vendor/three/' in u or '/view3d/' in u or '/assets/lifesim/' in u)
            TIERS[save] = (s['tier'], total)
            check(s['tier'] in BUDGET and 0.5 * MiB < total <= BUDGET[s['tier']], f'{tag}: the picture downloaded {total / MiB:.3f} MiB ({total} bytes) on tier {s["tier"]} (limit {BUDGET.get(s["tier"], 0) / MiB:.1f} MiB)')
            over = await pg.evaluate("document.documentElement.scrollWidth > document.documentElement.clientWidth + 1"); check(not over, f'{tag}: no horizontal scroll')
            await shot(pg, f'{save}_{vp["width"]}')
            vis = await pg.evaluate("(() => { const s = document.getElementById('lsStorySlot').getBoundingClientRect(), h = document.getElementById('lsStoryH').getBoundingClientRect(), c = document.querySelector('#lsStory .ls-choice').getBoundingClientRect(); return { slotBottom: Math.round(s.bottom), head: Math.round(h.top), choice: Math.round(c.top), h: innerHeight }; })()")
            check(vis['slotBottom'] <= vis['h'], f'{tag}: the whole picture is in the window when the card is scrolled to it ({vis})')
        finally: await ctx.close()

# ---------------------------------------------------------------- tap: a real tap on the person's marker — one action (café, and the home room of life-int)
async def points_settled(pg, quiet=0.45):
    """[life-int2 flake] The markers have stood still for `quiet` seconds of WALL-CLOCK time. The tap guard (view3d/tap-guard.js, GRACE_MS 150) takes a tap
    on a spot for the marker that stood there up to 150 ms before — a finger takes time to come down. `debug.advance` moves the stage's own clock in a
    few milliseconds of real time, so a marker that has just swapped places with another (the exit and the talk marker do, when the hero is in range of
    both) is still "the one that stood there" for a real tap that comes at once: the tap then closed the picture (`plain`) instead of answering, and the
    stage was gone (`__stage` of null). A person waits longer than that; so does the test."""
    last, since = None, 0.0; loop = asyncio.get_event_loop()
    for _ in range(200):
        cur = await ev(pg, f"{ST}.debug.points().map((p) => [p.id, Math.round(p.x), Math.round(p.y), p.shown])"); t = loop.time()
        if cur != last: last, since = cur, t
        elif t - since >= quiet: return True
        await pg.wait_for_timeout(50)
    return False
async def tap_talk(pg, tag):
    await pg.wait_for_function(f"{ST}.debug.points().some((p) => p.id === 'pt-talk' && p.shown)", timeout=TO)
    check(await points_settled(pg), f'{tag}: the markers stand still before the finger comes down (longer than the tap guard\'s grace)')
    p = next(p for p in await ev(pg, f"{ST}.debug.points()") if p['id'] == 'pt-talk'); r = await pg.evaluate("(() => { const r = document.getElementById('lsStoryStage').getBoundingClientRect(); return { x: r.left, y: r.top }; })()")
    f0 = (await ev(pg, f"{ST}.debug.counters"))['fired']; t0 = (await ev(pg, f"{ST}.debug.tap.stats()"))
    await pg.touchscreen.tap(r['x'] + p['x'], r['y'] + p['y'])
    got = await to_choices(pg); await ev(pg, f"{ST}.debug.advance(1.5)")
    f1 = (await ev(pg, f"{ST}.debug.counters"))['fired']; t1 = (await ev(pg, f"{ST}.debug.tap.stats()"))
    if not got: log('  debug', tag, p, t1, await pg.evaluate("document.activeElement ? document.activeElement.outerHTML.slice(0, 160) : null"), await ev(pg, f"{ST}.state()"))
    check(got and f1 - f0 == 1 and t1.get('fired', 0) - t0.get('fired', 0) == 1, f'{tag}: a tap on the person\'s marker is one action (fired {f1 - f0}, tap guard {t1.get("fired", 0) - t0.get("fired", 0)}), and the focus goes to the card\'s choices')
async def sec_tap(b):
    for save, card in (('cafe_trial', 'c2_team_trial'), ('home_a', 'c2_parent_repays')):
        ctx, pg = await open_save(b, P390, save, name='tap-' + save, touch=True, prefs={'skipIntro': True})
        try:
            await stage_ready(pg); await pg.evaluate("document.getElementById('lsStorySlot').scrollIntoView({ block: 'start' })"); await ev(pg, f"{ST}.debug.advance(0.5)")
            await tap_talk(pg, f'tap {save}')
            cash0 = (await state(pg))['household']['cash']; await pg.locator('#lsStory .ls-choice:not([aria-disabled="true"])').first.tap(); await pg.wait_for_selector('#lsStoryAnswered')
            st = await state(pg); check(st['plan']['event']['id'] == card and st['household']['cash'] == cash0, f'tap {save}: the answer is given in the list; nothing is charged by the picture')
        finally: await ctx.close()

# ---------------------------------------------------------------- tags: the person's name line is never cut (360×640 and 390×844)
# [life-int2] it wraps to two lines and then shrinks (≥ 12 px); before, "הסוכן · בליסבון" was cut to "הסוכן · בליס…" on a 390 phone.
# The shop's tag (the seventh place) is checked the same way in tests/lifesim_scene3d_e2e.py (`phone`).
TAG_JS = """((sel) => { const t = document.querySelector(sel); if (!t || t.hidden) return null; const cs = getComputedStyle(t), r = t.getBoundingClientRect(), s = t.parentElement.getBoundingClientRect(), pad = parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom), lh = parseFloat(cs.lineHeight);
  const rg = document.createRange(); rg.selectNodeContents(t); const tr = rg.getBoundingClientRect();
  return { text: t.textContent, ellipsis: cs.textOverflow === 'ellipsis' && cs.overflow !== 'visible', nowrap: cs.whiteSpace === 'nowrap', clipX: t.scrollWidth > t.clientWidth + 1, clipY: t.scrollHeight > t.clientHeight + 1, textOut: tr.left < r.left - 1 || tr.right > r.right + 1 || tr.bottom > r.bottom + 1,
    font: parseFloat(cs.fontSize), lines: Math.round((t.clientHeight - pad) / lh), inside: r.left >= s.left - 0.5 && r.right <= s.right + 0.5 && r.top >= s.top - 0.5 && r.bottom <= s.bottom + 0.5, w: Math.round(r.width), h: Math.round(r.height) }; })"""
def tag_ok(t, label):
    """the name line as a player reads it: the whole label, no ellipsis, nothing outside its box, at least 12 px, at most two lines, inside the picture"""
    return bool(t) and t['text'] == label and not t['ellipsis'] and not t['nowrap'] and not t['clipX'] and not t['clipY'] and not t['textOut'] and t['font'] >= 12 and t['lines'] <= 2 and t['inside']
def long_name(save, who, name):
    """the same saved life with a longer name for one person (re-serialized by the game's own storage, so the checksum holds)"""
    js = "import { parse, serialize } from './js/lifesim/storage.js'; let t = ''; process.stdin.on('data', (c) => t += c).on('end', () => { const r = parse(t); r.state.story.people[process.argv[1]].name = process.argv[2]; process.stdout.write(serialize(r.state)); });"
    return subprocess.run(['node', '--input-type=module', '-e', js, who, name], input=ALL[save]['text'], capture_output=True, text=True, check=True, cwd=ROOT).stdout
TAGS = [('home_a', None), ('flat', None), ('flat_f', None), ('cafe_trial', None), ('office_team', None), ('office_crisis', None), ('meet_lisbon', None), ('lisbon_m', None), ('cafe_trial', ('employer', 'מרגריטה אלכסנדרוביץ׳'))]
async def sec_tags(b):
    for save, longer in TAGS:
        if longer: ALL[save + '_long'] = {'text': long_name(save, *longer)}
        key = save + ('_long' if longer else '')
        for vp in ({'width': 360, 'height': 640}, P390):
            tag = f"tags {key} {vp['width']}"
            ctx, pg = await open_save(b, vp, key, name=tag, touch=True, prefs={'skipIntro': True})
            try:
                await stage_ready(pg); await pg.wait_for_function(f"!!{ST}.debug.npc()", timeout=TO); await pg.evaluate("document.getElementById('lsStorySlot').scrollIntoView({ block: 'start' })")
                await ev(pg, f"{ST}.usePoint('pt-talk')"); await to_choices(pg); await ev(pg, f"{ST}.debug.advance(1.5)"); await pg.wait_for_timeout(100)
                npc = await ev(pg, f"{ST}.debug.npc()"); t = await pg.evaluate(TAG_JS + "('#lsStoryStage .s3-name')")
                check(tag_ok(t, npc['label']) and (not longer or longer[1] in t['text']), f'{tag}: the name line "{t and t["text"]}" is whole — {t and t["lines"]} line(s) at {t and t["font"]} px, {t and t["w"]}×{t and t["h"]} px, inside the picture, no ellipsis ({t})')
                await pg.locator('#lsStorySlot').screenshot(path=SHOT + f'tag_{key}_{vp["width"]}.png')
            finally: await ctx.close()

# ---------------------------------------------------------------- fallback: the plain card
async def sec_fallback(b):
    ctx, pg = await open_save(b, P390, 'cafe_trial', name='lite', touch=True, prefs={'lite3d': True}); await pg.wait_for_timeout(900)
    check(await pg.locator('#lsStorySlot').count() == 0 and not three(pg) and not envmods(pg) and await pg.get_attribute('#lsStoryPlace', 'data-why') == 'lite' and await pg.locator('#lsStory .ls-choice').count() >= 2, 'fallback: with "מצב קל" the café card is the plain card; neither three.js nor env-cafe.js is requested')
    await shot(pg, 'cafe_trial_lite_390')
    await pg.locator('#lsStory .ls-choice').first.tap(); await pg.wait_for_selector('#lsStoryAnswered'); check(True, 'fallback: … and it is answered as always'); await ctx.close()
    for save in ('cafe_trial', 'lisbon_f'):
        ctx, pg = await open_save(b, P390, save, name='nogl-' + save, touch=True, init="HTMLCanvasElement.prototype.getContext = function () { return null; };"); await pg.wait_for_timeout(900)
        check(await pg.locator('#lsStorySlot').count() == 0 and not three(pg) and not envmods(pg) and await pg.get_attribute('#lsStoryPlace', 'data-why') == 'no-webgl' and await pg.locator('#lsStory .ls-choice').count() >= 2, f'fallback {save}: without WebGL 2 the plain card, and nothing of the 3D picture is downloaded')
        await ctx.close()
    ctx, pg = await new_page(b, P390, save='office_team', name='fail', touch=True); await pg.route('**/view3d/env-office.js', lambda r: r.abort())
    await pg.goto(LIFE); await pg.wait_for_selector('#lsRoll'); await pg.wait_for_selector('#lsStoryFail')
    t = await pg.inner_text('#lsStoryFail'); check('שום דבר לא אבד' in t and await pg.locator('#lsStorySlot').count() == 0 and await pg.locator('#lsStory .ls-choice').count() >= 2, 'fallback: when the office\'s environment file does not arrive, the card says so and stays the plain card')
    await ctx.close()
    ctx, pg = await open_save(b, P390, 'meet_lisbon', name='lost', touch=True); await stage_ready(pg)
    await pg.evaluate("document.querySelector('#lsStoryStage canvas').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext()")
    await pg.wait_for_selector('#lsStoryFail'); check(await pg.locator('#lsStory .ls-choice').count() >= 2 and await pg.get_attribute('#lsApp', 'data-flow') == 'board-ready', 'fallback: a lost WebGL context in the meeting room leaves the plain card on the board'); await ctx.close()
    ctx, pg = await open_save(b, P390, 'lisbon_m', name='closed', touch=True); await stage_ready(pg)
    await pg.click('#lsStoryPlain'); await pg.wait_for_function("!document.getElementById('lsStorySlot')")
    check(await pg.locator('#lsStoryReopen').count() == 1 and await pg.locator('#lsStory .ls-choice').count() >= 2 and not await ev(pg, HAS), 'fallback: closing the Lisbon picture leaves the plain card; it can be shown again')
    await pg.click('#lsStoryReopen'); await stage_ready(pg); check(True, 'fallback: … and it opens again'); await ctx.close()

# ---------------------------------------------------------------- rules4: never the picture
async def sec_rules4(b):
    for vp in (P390, DESK):
        ctx, pg = await open_save(b, vp, 'rules4_cafe', name='r4', touch=vp is P390); await pg.wait_for_timeout(1200); st = await state(pg)
        check(st['rules'] == 4 and await pg.locator('#lsStory').count() == 1 and 'חודש ניסיון' in await pg.inner_text('#lsStoryH') and await pg.locator('#lsStoryPlace').count() == 0 and await pg.locator('#lsStorySlot').count() == 0 and not three(pg) and not envmods(pg),
              f'rules4 {vp["width"]}: a life on rules 4 with the café card on the table gets the plain card and no 3D download')
        await ctx.close()

async def sec_played(b):
    # [life-ch] the late-chapter saves are lives PLAYED through the real chapter table (nothing opened by hand): each card sits in its own chapter, the
    # chapter opened at least a month before, all earlier chapters opened in order — and the month each opened in is printed (the pacing signal).
    CARDS = {'meet_vo': (17, 'c17_manager_reprice'), 'meet_ql': (18, 'c18_supplier_five_years'), 'meet_hd': (19, 'c19_accountant_hub'), 'meet_rm': (20, 'c20_bangalore_pitch'), 'meet_cy': (21, 'c21_boom_double'), 'meet_ch22': (22, 'c22_young_asks')}
    months = {}
    for save, (n, card) in CARDS.items():
        check(save in SAVES, f'{save}: the save exists (real table, chapter {n})')
        if save not in SAVES: continue
        st = json.loads(SAVES[save]['text'])['state']; w = st['world']; op = w['opened']
        order = [op.get(str(k)) for k in range(4, n + 1)]
        check(w['chapter'] == n and st['story']['current']['id'] == card, f'{save}: chapter {n} is the chapter played and {card} is on the table')
        check(all(x is not None for x in order) and order == sorted(order) and st['month'] >= op[str(n)] + 1, f'{save}: chapters 4 to {n} opened in order, at least a month before the card')
        months[n] = op[str(n)]
    check('life_end' in SAVES, 'life_end: the end of the played life exists')
    if 'life_end' in SAVES:
        st = json.loads(SAVES['life_end']['text'])['state']; w = st['world']; op = w['opened']; order = [op.get(str(k)) for k in range(4, 23)]
        check(st['status'] == 'complete' and w['end'] and w['end']['kind'] == 'chapter' and all(x is not None for x in order) and order == sorted(order), 'life_end: the life ended by finishing chapter 22, after chapters 4 to 22 opened in order')
    log('chapter opening months in the played life: ' + json.dumps(months))

async def main():
    os.makedirs(SHOT, exist_ok=True)
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=FB.chrome_args('offline', ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']))
        for name, fn in [('played', sec_played), ('places', sec_places), ('tap', sec_tap), ('tags', sec_tags), ('fallback', sec_fallback), ('rules4', sec_rules4)]:
            if not want(name): continue
            log('--- ' + name)
            try: await fn(b)
            except Exception as e: check(False, f'{name}: the section stopped — {type(e).__name__}: {str(e)[:300]}')
        await b.close()
    if TIERS:
        log('downloads in the game (MiB = 2^20 bytes): ' + json.dumps({k: [t, round(v / MiB, 3), v] for k, (t, v) in TIERS.items()}, ensure_ascii=False))
        check(all(t == 'low' and v <= 2.5 * MiB for t, v in TIERS.values()), f'downloads: every place of this suite is on the low tier in the game and within 2.5 MiB ({ {k: round(v / MiB, 3) for k, (t, v) in TIERS.items()} })')
    for s in SINKS:
        if getattr(s, 'violations', None): check(False, f'the Supabase guard recorded a request: {s.violations[:2]}')
    check(not ERRS, f'no page error and no console error in any section ({ERRS[:3]})')
    ok = sum(1 for r in results if r[0]); bad = [r[1] for r in results if not r[0]]
    log(f'\n{ok} passed, {len(bad)} failed'); [log('  ✘ ' + m[:240]) for m in bad]
    sys.exit(1 if bad else 0)
asyncio.run(main())
