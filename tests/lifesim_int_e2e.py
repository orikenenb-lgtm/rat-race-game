#!/usr/bin/env python3
# מסלול חיים — browser suite of the integration (branch work/life-int): rules 5 with the story of chapters 2–3 live, and the
# two rooms wired to story cards. Local only: nothing here talks to a server (the shared Supabase guard is installed).
#   serve the checkout:  python3 -m http.server 15710 --bind 127.0.0.1      (from the repository root)
#   run:                 PYTHONDONTWRITEBYTECODE=1 python3 tests/lifesim_int_e2e.py [base_url] [--only=a,b,…]
# The saved games are made by tools/lifesim-int-saves.mjs (the real engine) when the suite starts.
# Sections: ch2 (a rules-5 life plays a chapter-2 card end to end at 390×844: answer → pay day → what it changed) · follow
# (a follow-up card) · bill (a bill card with an empty account) · people (seven people) · home (the home-room story scene:
# father / mother by the person's form, the two points and their buttons, the download inside the budget) · fallback (the
# plain card: "מצב קל", no WebGL — three.js is never asked for —, files that do not arrive, the picture closed) · flat ·
# status3 (chapter-3 goals) · small (the small choice of the fourth turn) · ledger (Hebrew kinds, totals that add up) ·
# scene (the result of a scene action is in view on a phone; 844×390 opens with the picture in view) · axe.
# Screenshots: $RR_SHOTS or /home/claude/audit/shots/life-int/. Everything is measured on SOFTWARE rendering.
import asyncio, json, os, subprocess, sys
from playwright.async_api import async_playwright
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import fakebackend as FB
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE)
BASE = FB.base_url('http://127.0.0.1:15710/')
OPT = dict(a[2:].split('=', 1) if '=' in a else (a[2:], '1') for a in sys.argv[1:] if a.startswith('--'))
ONLY = set(OPT['only'].split(',')) if OPT.get('only') else None
SHOT = os.environ.get('RR_SHOTS', '/home/claude/audit/shots/life-int') + '/'
AXE = os.path.join(HERE, 'vendor', 'axe-core', 'axe.min.js')
LIFE = BASE + 'life.html?ff=lifesim'
TO = 90000
MiB = 1048576   # [life-int2] every lifesim download budget is in MiB (2^20 bytes): the env and scene3d suites, int2_e2e, download-*.json and the docs
BUDGET = {'low': 2.5 * MiB, 'medium': 4.0 * MiB, 'high': 5.6 * MiB}   # the limits of tests/lifesim_env_e2e.py (`budget`, LIMIT); high is not asserted there
PLACES = {}      # [life-int2] place → (tier, bytes) as downloaded in the game; reported and asserted at the end
results = []; SINKS = []; ERRS = []
def log(*a): print(*a, flush=True)
def check(cond, msg):
    results.append((bool(cond), msg)); log(('PASS ' if cond else 'FAIL ') + msg); return bool(cond)
def want(name): return ONLY is None or name in ONLY
P390 = {'width': 390, 'height': 844}; LAND = {'width': 844, 'height': 390}; DESK = {'width': 1280, 'height': 800}
ST = "document.getElementById('lsStoryStage').__stage"
HAS = "(document.getElementById('lsStoryStage') && document.getElementById('lsStoryStage').__stage)"
STATE = "() => { const t = localStorage.getItem('rr2-life:main'); return t ? JSON.parse(t).state : null; }"
SAVES = json.loads(subprocess.run(['node', os.path.join(ROOT, 'tools', 'lifesim-int-saves.mjs')], capture_output=True, text=True, check=True).stdout)

async def new_page(b, vp, save=None, name='', touch=False, prefs=None, reduced='no-preference', init=None):
    ctx = await b.new_context(**FB.new_context_kwargs(), viewport=vp, reduced_motion=reduced, has_touch=touch)
    SINKS.append(await FB.install(ctx, None))
    if save: await ctx.add_init_script(f"if (!sessionStorage.getItem('int-seeded')) {{ sessionStorage.setItem('int-seeded', '1'); localStorage.setItem('rr2-life:main', {json.dumps(SAVES[save]['text'])}); }}")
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
async def flow(pg): return await pg.get_attribute('#lsApp', 'data-flow')
async def ev(pg, expr): return await pg.evaluate(expr)
async def open_save(b, vp, save, **kw):
    ctx, pg = await new_page(b, vp, save=save, **kw); await pg.goto(LIFE); await pg.wait_for_selector('#lsApp[data-screen="game"]'); await pg.wait_for_selector('#lsRoll'); return ctx, pg
async def stage_ready(pg):
    await pg.wait_for_function(f"{HAS} && {ST}.state().status === 'ready' && {ST}.state().phase === 'play'", timeout=TO)
async def shot(pg, name, full=False):
    await pg.evaluate(f"{HAS} && {ST}.debug.advance(0)"); await pg.screenshot(path=SHOT + name + '.png', full_page=full)
async def turn(pg):
    """One board turn through the page: roll, let the engine settle, give up a small choice, leave a scene."""
    await pg.click('#lsRoll')
    for _ in range(200):
        f = await flow(pg)
        if await pg.locator('dialog[open] #lsNo').count(): await pg.click('#lsNo')
        elif f in ('scene-loading', 'scene-active') and await pg.locator('[data-k="bar-leave"]').count(): await pg.click('[data-k="bar-leave"]')
        elif f == 'board-ready' and await pg.locator('#lsRoll:not([aria-disabled="true"])').count() and not await pg.locator('dialog[open]').count(): return
        await pg.wait_for_timeout(120)
def three(pg): return [u for u in pg.reqs if '/vendor/three/' in u]
def hebrew(s): return any('א' <= c <= 'ת' for c in s)

# ---------------------------------------------------------------- ch2: a chapter-2 card, end to end, on a phone
async def sec_ch2(b):
    ctx, pg = await open_save(b, P390, 'ch2_card', name='ch2', touch=True, reduced='reduce')
    st = await state(pg); card = pg.locator('#lsStory')
    check(st['rules'] == 5 and st['world']['chapter'] == 2 and await card.count() == 1 and 'מי שגר בבית' in await pg.inner_text('#lsStoryH'), 'ch2: a life on rules 5 in chapter 2 shows the card "מי שגר בבית"')
    n = await pg.locator('#lsStory .ls-choice').count(); texts = await pg.locator('#lsStory .ls-choice').all_inner_texts()
    check(n >= 2 and all(hebrew(t) and '{' not in t and '|' not in t for t in texts), f'ch2: {n} choices, every one rendered in Hebrew with no token left')
    note = await pg.inner_text('#lsStory .note'); check('בלי תשובה:' in note and 'יום המשכורת' in note, 'ch2: the card says when the answer takes effect and what happens with no answer')
    over = await pg.evaluate("document.documentElement.scrollWidth > document.documentElement.clientWidth + 1"); check(not over, 'ch2: no horizontal scroll at 390')
    await pg.locator('#lsStory').scroll_into_view_if_needed(); await shot(pg, 'ch2_card_390')
    await pg.locator('#lsStory [data-choice="bill"]').tap(); await pg.wait_for_selector('#lsStoryAnswered')
    st = await state(pg); check(st['plan'].get('event') == {'id': 'c2_home_share', 'choice': 'bill'}, 'ch2: the answer is kept in the plan until pay day')
    m0 = st['month']
    for _ in range(9):
        await turn(pg)
        if (await state(pg))['month'] > m0: break
    st = await state(pg); hist = st['story']['history'][-1]
    check(st['month'] == m0 + 1 and hist['id'] == 'c2_home_share' and hist['choice'] == 'bill' and not hist['auto'], 'ch2: on pay day the story took exactly that answer')
    check(any(p['id'] == 'c2_bill_switched' and p['from'] == 'c2_home_share' for p in st['story']['pending']), 'ch2: the choice scheduled its follow-up ("חשבון על המקרר")')
    check(st['chapter'].get('own', {}).get('card') is not None, 'ch2: an answer of the player counts as an own decision')
    await pg.click('[data-k="tab-status"]'); body = await pg.inner_text('#lsView')
    check('הבחירה שלך' in body and 'מי שגר בבית' in body, 'ch2: the journal of "מה קרה" says what was chosen and what it changed')
    await ctx.close()

async def sec_follow(b):
    ctx, pg = await open_save(b, P390, 'followup', name='follow', touch=True)
    t = await pg.inner_text('#lsStory'); check('חשבון על המקרר' in t and await pg.locator('#lsStory .ls-choice').count() >= 2, 'follow: the follow-up card "חשבון על המקרר" is on the table with its choices')
    await pg.locator('#lsStory').scroll_into_view_if_needed(); await shot(pg, 'followup_card_390'); await ctx.close()

async def sec_bill(b):
    ctx, pg = await open_save(b, P390, 'bill_empty', name='bill', touch=True)
    st = await state(pg); dis = await pg.evaluate("[...document.querySelectorAll('#lsStory .ls-choice')].map((x) => x.getAttribute('aria-disabled') === 'true' || x.disabled)")
    check(st['household']['cash'] == 0 and len(dis) >= 2 and all(dis), f'bill: ₪0 in the account and every one of the {len(dis)} choices is closed')
    note = await pg.inner_text('#lsStoryBill') if await pg.locator('#lsStoryBill').count() else ''
    check(all(x in note for x in ('למה אי אפשר לבחור', 'מה יקרה', 'חשבון שלא שולם', 'מהמינוס')) and 'חוב שלא שולם' not in note, 'bill: the card explains in Hebrew why nothing can be chosen and what will happen (the account, the overdraft, then "חשבון שלא שולם")')
    foot = await pg.inner_text('#lsStory > p.note'); check('בלי תשובה: החשבון יחויב לפי' in foot, 'bill: the "בלי תשובה" line names the choice that will be charged')
    whys = await pg.locator('#lsStory .ls-why').all_inner_texts(); check(len(whys) == len(dis) and all('אין מספיק כסף' in w for w in whys), 'bill: each closed choice says why')
    await pg.locator('#lsStory').scroll_into_view_if_needed(); await shot(pg, 'bill_empty_390')
    r = await pg.evaluate("(() => { const b = document.querySelector('#lsStory .ls-choice'); b.click(); return JSON.parse(localStorage.getItem('rr2-life:main')).state.plan.event || null; })()")
    check(r is None, 'bill: pressing a closed choice sends nothing')
    await ctx.close()

async def sec_people(b):
    ctx, pg = await open_save(b, P390, 'ch2_card', name='people', touch=True)
    await pg.click('[data-k="tab-status"]'); await pg.wait_for_selector('.ls-people')
    rows = await pg.locator('.ls-people li').all_inner_texts()
    check(len(rows) == 7 and any('אבא' in r for r in rows) and any('אמא' in r for r in rows) and all('{' not in r and '|' not in r for r in rows), f'people: the list of people shows seven, both parents among them, no token left ({len(rows)})')
    await pg.locator('.ls-people').scroll_into_view_if_needed(); await shot(pg, 'people_7_390')
    over = await pg.evaluate("document.documentElement.scrollWidth > document.documentElement.clientWidth + 1"); check(not over, 'people: no horizontal scroll at 390')
    await ctx.close()

# ---------------------------------------------------------------- home: the home-room story scene
async def sec_home(b):
    for save, vp, tag in (('home_a', P390, '390'), ('home_b', DESK, '1280')):
        ctx, pg = await open_save(b, vp, save, name='home-' + tag, touch=vp is P390, prefs={'skipIntro': True})
        check(await pg.locator('#lsStorySlot').count() == 1, f'home {tag}: the card "מעטפה על השולחן" opens with a picture slot inside it')
        await stage_ready(pg); s = await ev(pg, f"{ST}.state()"); await pg.wait_for_function(f"!!{ST}.debug.npc()", timeout=TO); npc = await ev(pg, f"{ST}.debug.npc()")
        g = SAVES[save]['parent']; want_cast = 'parent-m' if g == 'm' else 'parent-f'
        check(s['env'] == 'home-room' and s['dress'] == 'middle' and npc['cast'] == want_cast and any(want_cast in u for u in pg.reqs) and not any(('parent-f' if g == 'm' else 'parent-m') in u for u in pg.reqs), f'home {tag}: home-room, dressed for the background, and the other parent is the {"father" if g == "m" else "mother"} ({want_cast}); the other model is not downloaded')
        pts = await ev(pg, f"{ST}.debug.points()"); acts = await pg.evaluate("[...document.querySelectorAll('#lsStoryPlace [data-action], #lsStory [data-choice]')].map((x) => x.dataset.action || 'choice-' + x.dataset.choice)")
        check(sorted(p['id'] for p in pts) == ['pt-exit', 'pt-talk'] and all(p['action'] in acts for p in pts), f'home {tag}: the picture has two points, and each is also a button of the card ({acts})')
        aria = await pg.get_attribute('#lsStoryStage canvas', 'aria-label'); check(aria and 'ברשימה' in aria, f'home {tag}: the canvas says that every action is also in the list')
        await pg.wait_for_timeout(600); total = sum(v for u, v in pg.sizes.items() if '/vendor/three/' in u or '/view3d/' in u or '/assets/lifesim/' in u)
        PLACES[f'home-room {tag}'] = (s['tier'], total)
        check(s['tier'] in BUDGET and total <= BUDGET[s['tier']] and total > 0.5 * MiB, f'home {tag}: the picture downloaded {total / MiB:.3f} MiB ({total} bytes) on tier {s["tier"]} (limit {BUDGET.get(s["tier"], 0) / MiB:.1f} MiB)')
        await pg.locator('#lsStory').scroll_into_view_if_needed(); await shot(pg, f'home_room_story_{tag}')
        if vp is P390:
            # the point on the parent → the choices get the focus; then answer from the list
            await pg.evaluate(f"{ST}.usePoint('pt-talk')")
            for _ in range(120):
                h = await ev(pg, f"{ST}.debug.advance(0.25)")
                if await pg.evaluate("document.activeElement && document.activeElement.classList.contains('ls-choice')"): break
            check(await pg.evaluate("document.activeElement && document.activeElement.classList.contains('ls-choice')"), 'home 390: the point on the parent brings the focus to the choices of the card')
            await pg.click('#lsStoryAnswer'); check(await pg.evaluate("document.activeElement && document.activeElement.classList.contains('ls-choice')"), 'home 390: so does its button in the card')
            cash0 = (await state(pg))['household']['cash']; await pg.locator('#lsStory .ls-choice').first.click(); await pg.wait_for_selector('#lsStoryAnswered')
            st = await state(pg); check(st['plan']['event']['id'] == 'c2_parent_repays' and st['household']['cash'] == cash0, 'home 390: the answer is given in the list; nothing is charged by the picture')
            await pg.click('#lsStoryPlain'); await pg.wait_for_function("!document.getElementById('lsStorySlot')")
            check(await pg.locator('#lsStoryReopen').count() == 1 and await pg.locator('#lsStoryAnswered').count() == 1, 'home 390: closing the picture leaves the card and the answer; the picture can be shown again')
            await pg.click('#lsStoryReopen'); await stage_ready(pg); check(True, 'home 390: … and it opens again')
            await pg.reload(); await pg.wait_for_selector('#lsRoll'); await stage_ready(pg); st2 = await state(pg)
            check(st2['plan']['event'] == st['plan']['event'] and st2['story']['current']['id'] == 'c2_parent_repays', 'home 390: a reload shows the same card, the same answer and the room')
        await ctx.close()

async def sec_fallback(b):
    # "מצב קל": the plain card, and three.js is never asked for
    ctx, pg = await open_save(b, P390, 'home_a', name='lite', touch=True, prefs={'lite3d': True})
    await pg.wait_for_timeout(800)
    check(await pg.locator('#lsStorySlot').count() == 0 and not three(pg) and await pg.locator('#lsStory .ls-choice').count() >= 2, 'fallback: with "מצב קל" the card is the plain card and three.js is not requested')
    await pg.locator('#lsStory .ls-choice').first.tap(); await pg.wait_for_selector('#lsStoryAnswered'); check(True, 'fallback: the plain card is answered as always')
    await pg.locator('#lsStory').scroll_into_view_if_needed(); await shot(pg, 'home_room_story_lite_390'); await ctx.close()
    # no WebGL 2: detected before any download
    ctx, pg = await open_save(b, P390, 'home_a', name='nogl', touch=True, init="HTMLCanvasElement.prototype.getContext = function () { return null; };")
    await pg.wait_for_timeout(800)
    check(await pg.locator('#lsStorySlot').count() == 0 and not three(pg) and await pg.get_attribute('#lsStoryPlace', 'data-why') == 'no-webgl' and await pg.locator('#lsStory .ls-choice').count() >= 2, 'fallback: a device without WebGL 2 gets the plain card, and three.js is never downloaded')
    await ctx.close()
    # the files do not arrive
    ctx, pg = await new_page(b, P390, save='home_a', name='fail', touch=True); await pg.route('**/vendor/three/**', lambda r: r.abort())
    await pg.goto(LIFE); await pg.wait_for_selector('#lsRoll'); await pg.wait_for_selector('#lsStoryFail')
    t = await pg.inner_text('#lsStoryFail'); check('שום דבר לא אבד' in t and await pg.locator('#lsStorySlot').count() == 0, 'fallback: when the 3D files do not arrive the card says so and stays the plain card')
    await pg.locator('#lsStory .ls-choice').first.tap(); await pg.wait_for_selector('#lsStoryAnswered'); check((await state(pg))['plan']['event']['id'] == 'c2_parent_repays', 'fallback: … and it is answered')
    await ctx.close()
    # a WebGL context that is lost while the room is shown
    ctx, pg = await open_save(b, P390, 'home_a', name='lost', touch=True); await stage_ready(pg)
    await pg.evaluate("document.querySelector('#lsStoryStage canvas').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext()")
    await pg.wait_for_selector('#lsStoryFail'); check(await pg.locator('#lsStory .ls-choice').count() >= 2 and await flow(pg) == 'board-ready', 'fallback: a lost WebGL context leaves the plain card on the board')
    await ctx.close()

async def sec_flat(b):
    ctx, pg = await open_save(b, P390, 'flat', name='flat', touch=True, prefs={'skipIntro': True}); await stage_ready(pg)
    s = await ev(pg, f"{ST}.state()"); await pg.wait_for_function(f"!!{ST}.debug.npc()", timeout=TO); npc = await ev(pg, f"{ST}.debug.npc()")
    check(s['env'] == 'flat-first' and s['dress'] in ('moving-in', 'settled') and npc['cast'] == 'friend-m' and not any('parent-' in u for u in pg.reqs), f'flat: "דפיקה בדלת" opens in flat-first ({s["dress"]}) with the friend')
    pts = await ev(pg, f"{ST}.debug.points()"); check(sorted(p['id'] for p in pts) == ['pt-exit', 'pt-talk'], 'flat: the same two points')
    await pg.wait_for_timeout(600); total = sum(v for u, v in pg.sizes.items() if '/vendor/three/' in u or '/view3d/' in u or '/assets/lifesim/' in u)
    PLACES['flat-first'] = (s['tier'], total)
    check(s['tier'] in BUDGET and total <= BUDGET[s['tier']] and total > 0.5 * MiB, f'flat: {total / MiB:.3f} MiB ({total} bytes) on tier {s["tier"]} (limit {BUDGET.get(s["tier"], 0) / MiB:.1f} MiB)')
    await pg.locator('#lsStory').scroll_into_view_if_needed(); await shot(pg, 'flat_first_story_390'); await ctx.close()

async def sec_flat_f(b):
    # [life-int] a friend whose form is f: the same room, with the model friend-f (before it, the plain card)
    ctx, pg = await open_save(b, P390, 'flat_f', name='flat_f', touch=True, prefs={'skipIntro': True}); await stage_ready(pg)
    s = await ev(pg, f"{ST}.state()"); await pg.wait_for_function(f"!!{ST}.debug.npc()", timeout=TO); npc = await ev(pg, f"{ST}.debug.npc()")
    check(s['env'] == 'flat-first' and npc['cast'] == 'friend-f' and any('friend-f' in u for u in pg.reqs) and not any('friend-m' in u for u in pg.reqs), 'flat_f: a friend whose form is f is shown with the model friend-f, and friend-m is not fetched')
    await pg.wait_for_timeout(600); total = sum(v for u, v in pg.sizes.items() if '/vendor/three/' in u or '/view3d/' in u or '/assets/lifesim/' in u)
    PLACES['flat-first f'] = (s['tier'], total)   # [life-rc] the in-game download with friend-f, in MiB as every other place
    check(s['tier'] in BUDGET and total <= BUDGET[s['tier']] and total > 0.5 * MiB, f'flat_f: {total / MiB:.3f} MiB ({total} bytes) on tier {s["tier"]} (limit {BUDGET.get(s["tier"], 0) / MiB:.1f} MiB)')
    await pg.locator('#lsStory').scroll_into_view_if_needed(); await shot(pg, 'flat_first_friend_f_390'); await ctx.close()

async def sec_status3(b):
    ctx, pg = await open_save(b, P390, 'ch3_status', name='status3', touch=True)
    await pg.click('[data-k="tab-status"]'); await pg.wait_for_selector('.ls-goal-t'); goals = await pg.locator('.ls-goal-t').all_inner_texts()
    check(len(goals) == 7 and any('ב־16 חודשי הוצאות' in g for g in goals) and not any('בתשעה' in g for g in goals), f'status3: chapter 3 shows seven goals, and the growth goal says 16 months ({len(goals)})')
    body = await pg.inner_text('#lsView'); check('6 מתוך 7' in body, 'status3: six of seven are needed')
    await pg.locator('.ls-goal-t').first.scroll_into_view_if_needed(); await shot(pg, 'status_ch3_goals_390', full=True); await ctx.close()

# ---------------------------------------------------------------- small: the scheduled first turns and the small choice
async def sec_small(b):
    ctx, pg = await new_page(b, P390, name='small', touch=True, reduced='reduce')
    await pg.goto(LIFE); await pg.wait_for_selector('[data-k="op-roll"]'); await pg.click('.ls-seed summary'); await pg.fill('#opSeed', '4'); await pg.press('#opSeed', 'Enter')
    await pg.click('[data-k="op-bg-middle"]'); await pg.click('[data-k="op-next"]'); await pg.click('[data-k="op-start"]'); await pg.wait_for_selector('#lsRoll')
    seen = []
    for t in range(3):
        await turn(pg); seen.append((await state(pg))['board']['pos'])
    check(seen == [4, 8, 12], f'small: the first three turns land on the street meeting, the college and the bank ({seen})')
    await pg.click('#lsRoll'); await pg.wait_for_selector('dialog[open] #lsYes'); st = await state(pg); cash0 = st['household']['cash']
    yes = await pg.inner_text('#lsYes'); no = await pg.inner_text('#lsNo'); title = await pg.inner_text('#lsDlgT')
    check(st['flow']['state'] == 'confirm' and st['flow']['cur']['pending']['scope'] == 'short' and yes == 'לשלם' and no == 'הפעם לא' and 'ארוחה בחוץ עם חברים' in title, 'small: the fourth turn asks — "ארוחה בחוץ עם חברים": לשלם / הפעם לא')
    await shot(pg, 'small_choice_390'); await pg.click('#lsNo'); await pg.wait_for_function("document.getElementById('lsApp').dataset.flow === 'board-ready'")
    st = await state(pg); body = await pg.inner_text('#lsView')
    check(st['household']['cash'] == cash0 and st['board']['turn'] == 4 and 'לא שולם כלום' in body, 'small: giving it up costs nothing, and "מה קרה" says so')
    await ctx.close()

async def sec_ledger(b):
    ctx, pg = await open_save(b, P390, 'bill_empty', name='ledger', touch=True)
    for _ in range(8): await turn(pg)
    await pg.click('[data-k="tab-ledger"]'); await pg.wait_for_selector('.ls-ledger')
    kinds = await pg.evaluate("[...document.querySelectorAll('.ls-ledger tbody tr td:nth-child(2)')].map((x) => x.textContent)")
    check(len(kinds) >= 8 and all(hebrew(k) and not any('a' <= c <= 'z' for c in k) for k in kinds), f'ledger: {len(kinds)} rows, every type is named in Hebrew ({sorted(set(kinds))})')
    ok = await pg.evaluate("""() => { const num = (s) => { const m = s.replace(/[\\u200e\\u200f,]/g, '').match(/[−-]?₪?\\s?[\\d.]+/g) || []; return m; }; let bad = 0, n = 0;
      for (const sec of document.querySelectorAll('.ls-ledger section')) { const rows = [...sec.querySelectorAll('tbody tr td.ls-amt')].map((x) => x.textContent); if (!rows.length) continue; n++;
        const val = (t) => { const neg = /[−-]/.test(t); const d = t.replace(/[^\\d.]/g, ''); return d ? (neg ? -1 : 1) * Math.round(parseFloat(d) * 100) : 0; };
        const vals = rows.map(val), pos = vals.filter((v) => v > 0).reduce((a, c) => a + c, 0), neg = -vals.filter((v) => v < 0).reduce((a, c) => a + c, 0);
        const head = [...sec.querySelectorAll('.ls-lgsum .num, .ls-lgsum b')].map((x) => val(x.textContent)); const txt = sec.querySelector('.ls-lgsum').textContent;
        const parts = txt.split('·').map((x) => val(x)), tol = 100 * rows.length; if (parts.length !== 3 || Math.abs(Math.abs(parts[0]) - pos) > tol || Math.abs(Math.abs(parts[1]) - neg) > tol || Math.abs(parts[2] - (pos - neg)) > tol || Math.abs(parts[2] - (Math.abs(parts[0]) - Math.abs(parts[1]))) > 100) bad++; }
      return { bad, n }; }""")
    check(ok['n'] >= 2 and ok['bad'] == 0, f'ledger: in each of {ok["n"]} months the header (in, out, change) is the sum of the rows under it (the screen shows whole shekels, so to a shekel a row; to the agora: node suite lifesim_int M2)')
    await shot(pg, 'ledger_390', full=True); await ctx.close()

# ---------------------------------------------------------------- scene: the phone findings of the second review (S1, S2)
async def sec_scene(b):
    ctx, pg = await new_page(b, P390, name='scene-390', touch=True, prefs={'skipIntro': True})
    await pg.goto(LIFE); await pg.wait_for_selector('[data-k="op-roll"]'); await pg.click('.ls-seed summary'); await pg.fill('#opSeed', '7'); await pg.press('#opSeed', 'Enter')
    await pg.click('[data-k="op-bg-middle"]'); await pg.click('[data-k="op-next"]'); await pg.click('[data-k="op-start"]'); await pg.wait_for_selector('#lsRoll')
    for _ in range(4): await turn(pg)
    await pg.click('#lsRoll'); S3 = "document.getElementById('lsStage').__stage"
    await pg.wait_for_function(f"document.getElementById('lsStage') && {S3} && {S3}.state().status === 'ready' && {S3}.state().phase === 'play'", timeout=TO); await pg.wait_for_function("document.getElementById('lsApp').dataset.flow === 'scene-active'")
    await pg.evaluate("document.querySelector('.ls-scene-cols [data-action=\"inspect-look\"]').click()"); await pg.wait_for_selector('#lsResult')
    vis = await pg.evaluate("""() => { const r = document.getElementById('lsResult').getBoundingClientRect(), bar = document.getElementById('lsDecBar').getBoundingClientRect(), slot = document.getElementById('ls3dSlot').getBoundingClientRect();
      const top = Math.max(r.top, slot.bottom), bottom = Math.min(r.bottom, bar.top); const lines = [...document.querySelectorAll('#lsResult li, #lsResult p')].filter((x) => { const q = x.getBoundingClientRect(); return q.top >= slot.bottom - 1 && q.bottom <= bar.top + 1; }).length;
      return { visible: Math.round(bottom - top), height: Math.round(r.height), lines, cap: (document.querySelector('#lsStage .s3-caption') || {}).textContent || '' }; }""")
    check(vis['visible'] >= min(vis['height'], 90) and vis['lines'] >= 1, f'scene 390 (S1): after a check the result is in view between the picture and the decision bar ({vis["visible"]} of {vis["height"]} px, {vis["lines"]} lines)')
    await shot(pg, 'scene_result_390'); await ctx.close()
    ctx, pg = await new_page(b, LAND, name='scene-844', touch=True, prefs={'skipIntro': True})
    await pg.goto(LIFE); await pg.wait_for_selector('[data-k="op-roll"]'); await pg.click('.ls-seed summary'); await pg.fill('#opSeed', '7'); await pg.press('#opSeed', 'Enter')
    await pg.click('[data-k="op-bg-middle"]'); await pg.click('[data-k="op-next"]'); await pg.click('[data-k="op-start"]'); await pg.wait_for_selector('#lsRoll')
    for _ in range(4): await turn(pg)
    await pg.click('#lsRoll'); await pg.wait_for_function(f"document.getElementById('lsStage') && {S3} && {S3}.state().status === 'ready' && {S3}.state().phase === 'play'", timeout=TO); await pg.wait_for_timeout(400)
    g = await pg.evaluate(f"""() => {{ const slot = document.getElementById('ls3dSlot').getBoundingClientRect(), bar = document.getElementById('lsDecBar') ? document.getElementById('lsDecBar').getBoundingClientRect() : {{ top: innerHeight }}, h = {S3}.debug.hero(), p = {S3}.debug.screenOf(h.x, h.z, 0.9);
      return {{ top: Math.round(slot.top), seen: Math.round(Math.min(slot.bottom, innerHeight) - Math.max(slot.top, 0)), heroY: Math.round(slot.top + p.y), barTop: Math.round(bar.top), h: innerHeight }}; }}""")
    check(g['top'] <= 60 and g['seen'] >= 250 and g['heroY'] < g['barTop'] - 10 and g['heroY'] > 0, f'scene 844×390 (S2): the scene opens with the picture in view (top {g["top"]} px, {g["seen"]} px seen) and the hero above the decision bar (hero y {g["heroY"]}, bar {g["barTop"]})')
    await shot(pg, 'scene_open_844'); await ctx.close()

    # S3: a device without WebGL 2 lands on the shop → the decision sheet at once, and three.js is never asked for
    ctx, pg = await new_page(b, P390, name='scene-nogl', touch=True, init="HTMLCanvasElement.prototype.getContext = function () { return null; };")
    await pg.goto(LIFE); await pg.wait_for_selector('[data-k="op-roll"]'); await pg.click('.ls-seed summary'); await pg.fill('#opSeed', '7'); await pg.press('#opSeed', 'Enter')
    await pg.click('[data-k="op-bg-middle"]'); await pg.click('[data-k="op-next"]'); await pg.click('[data-k="op-start"]'); await pg.wait_for_selector('#lsRoll')
    for _ in range(4): await turn(pg)
    await pg.click('#lsRoll'); await pg.wait_for_selector('.ls-scene[data-scene="shop"] #lsDecBar'); await pg.wait_for_timeout(500); st = await state(pg)
    check(st['flow']['state'] == 'scene-active' and st['flow']['cur']['scene']['lite'] and await pg.get_attribute('.ls-scene', 'data-view') == 'sheet' and not three(pg) and await pg.locator('#lsSceneFail').count() == 0, 'scene (S3): without WebGL 2 the shop opens as the decision sheet at once — no failure screen, and three.js is never downloaded')
    await ctx.close()

async def sec_axe(b):
    for save, tab in (('home_a', None), ('bill_empty', None), ('ch3_status', 'status')):
        ctx, pg = await open_save(b, P390, save, name='axe-' + save, touch=True)
        if save == 'home_a': await stage_ready(pg)
        if tab: await pg.click(f'[data-k="tab-{tab}"]')
        await pg.add_script_tag(path=AXE); r = await pg.evaluate("axe.run(document, { resultTypes: ['violations'] }).then((r) => r.violations.map((v) => v.id + ': ' + v.nodes.length + ' ' + (v.nodes[0] ? v.nodes[0].target.join(' ') : '')))")
        check(not r, f'axe {save}: no violation ({r[:3]})'); await ctx.close()

async def main():
    os.makedirs(SHOT, exist_ok=True)
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=FB.chrome_args('offline', ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']))
        secs = [('ch2', sec_ch2), ('follow', sec_follow), ('bill', sec_bill), ('people', sec_people), ('home', sec_home), ('fallback', sec_fallback), ('flat', sec_flat), ('flat_f', sec_flat_f), ('status3', sec_status3), ('small', sec_small), ('ledger', sec_ledger), ('scene', sec_scene), ('axe', sec_axe)]
        for name, fn in secs:
            if not want(name): continue
            log('--- ' + name)
            try: await fn(b)
            except Exception as e: check(False, f'{name}: the section stopped — {type(e).__name__}: {str(e)[:300]}')
        await b.close()
    if PLACES:   # [life-int2] the places of this suite as the game downloads them, in MiB; every one on the low tier and inside 2.5 MiB
        log('downloads in the game (MiB = 2^20 bytes): ' + json.dumps({k: [t, round(v / MiB, 3), v] for k, (t, v) in PLACES.items()}, ensure_ascii=False))
        check(all(t == 'low' and v <= 2.5 * MiB for t, v in PLACES.values()), f'downloads: every place of this suite is on the low tier in the game and within 2.5 MiB ({ {k: round(v / MiB, 3) for k, (t, v) in PLACES.items()} })')
    for s in SINKS:
        if getattr(s, 'violations', None): check(False, f'the Supabase guard recorded a request: {s.violations[:2]}')
    check(not ERRS, f'no page error and no console error in any section ({ERRS[:3]})')
    ok = sum(1 for r in results if r[0]); bad = [r[1] for r in results if not r[0]]
    log(f'\n{ok} passed, {len(bad)} failed'); [log('  ✘ ' + m[:240]) for m in bad]
    sys.exit(1 if bad else 0)
asyncio.run(main())
