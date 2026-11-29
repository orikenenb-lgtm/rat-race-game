#!/usr/bin/env python3
# מסלול חיים — browser suite of the 2D layer (life.html, js/lifesim/ui/**, flag `lifesim`). The mode is local: nothing here
# talks to a server. The shared Supabase guard is still installed (tests/guard_lint.py) and must stay untouched.
#   serve the checkout:  python3 -m http.server 14800 --bind 127.0.0.1      (from the repository root)
#   run:                 PYTHONDONTWRITEBYTECODE=1 python3 tests/lifesim_ui_e2e.py [base_url=http://127.0.0.1:14800/] [--only=a,b,…]
# Sections: flag · path (desktop + 390 px: opening → background → board → shop → inspect → negotiate → decide → result → save →
# reload → continue → story card answered) · double (double clicks) · resume (a reload in every flow state) · keys (keyboard
# only) · recover (broken saves, offline, failed save) · layout (360 / 390 / 844×390 / 1280) · axe · motion · plan.
# Screenshots: $RR_SHOTS or /home/claude/audit/shots/life-ui/.
import asyncio, json, os, sys
from playwright.async_api import async_playwright
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import fakebackend as FB
HERE = os.path.dirname(os.path.abspath(__file__))
MODE = 'offline'
BASE = FB.base_url('http://127.0.0.1:14800/')
OPT = dict(a[2:].split('=', 1) if '=' in a else (a[2:], '1') for a in sys.argv[1:] if a.startswith('--'))
ONLY = set(OPT['only'].split(',')) if OPT.get('only') else None
SHOT = os.environ.get('RR_SHOTS', '/home/claude/audit/shots/life-ui') + '/'
AXE = os.path.join(HERE, 'vendor', 'axe-core', 'axe.min.js')
LIFE = BASE + 'life.html?ff=lifesim'
KEY = 'rr2-life:main'
TO = 60000
results = []; SINKS = []; ERRS = []
def log(*a): print(*a, flush=True)
def check(cond, msg):
    results.append((bool(cond), msg)); log(('PASS ' if cond else 'FAIL ') + msg); return bool(cond)
def want(name): return ONLY is None or name in ONLY

DESK = {'width': 1280, 'height': 800}; P390 = {'width': 390, 'height': 844}; P360 = {'width': 360, 'height': 740}; LAND = {'width': 844, 'height': 390}

async def new_page(b, vp, scheme='light', reduced='reduce', name=''):
    ctx = await b.new_context(**FB.new_context_kwargs(), viewport=vp, color_scheme=scheme, reduced_motion=reduced)
    SINKS.append(await FB.install(ctx, None))
    ctx.set_default_timeout(TO); pg = await ctx.new_page()
    pg.on('pageerror', lambda e: (ERRS.append(f'{name}: {e}'), log('PAGEERR', name, e)))
    pg.on('console', lambda m: (ERRS.append(f'{name}: {m.text}'), log('CONSOLE', name, m.text)) if m.type == 'error' and 'Failed to load resource' not in m.text else None)
    return ctx, pg

STATE = "() => { const t = localStorage.getItem('rr2-life:main'); return t ? JSON.parse(t).state : null; }"
async def state(pg): return await pg.evaluate(STATE)
async def flow(pg): return await pg.get_attribute('#lsApp', 'data-flow')
async def shot(pg, name): await pg.screenshot(path=SHOT + name + '.png', full_page=True)
async def text(pg, sel): return (await pg.inner_text(sel)).replace('⁨', '').replace('⁩', '')

async def opening(pg, seed=7, bg='middle', tag=None):
    await pg.goto(LIFE); await pg.wait_for_selector('[data-k="op-roll"]')
    if tag: await shot(pg, tag + '_01_opening')
    await pg.click('.ls-seed summary'); await pg.fill('#opSeed', str(seed)); await pg.press('#opSeed', 'Enter')
    await pg.click(f'[data-k="op-bg-{bg}"]' if bg else '[data-k="op-roll"]'); await pg.wait_for_selector('[data-k="op-next"]')
    if tag: await shot(pg, tag + '_02_person')
    person = await text(pg, '#lsMain')
    await pg.click('[data-k="op-next"]'); await pg.wait_for_selector('[data-k="op-start"]')
    if tag: await shot(pg, tag + '_03_first_decision')
    first = await text(pg, '#lsMain')
    await pg.click('[data-k="op-start"]'); await pg.wait_for_selector('#lsRoll')
    return person, first

async def roll_until(pg, pred, limit=80):
    """Roll (leaving any scene that is not wanted) until pred(state) is true. → number of rolls, or -1."""
    for n in range(limit):
        st = await state(pg)
        if pred(st): return n
        f = await flow(pg)
        if f in ('scene-active', 'dialogue'):
            await pg.click('[data-k="act-leave-top"]'); await pg.wait_for_selector('#lsRoll'); continue
        await pg.click('#lsRoll'); await pg.wait_for_function("['board-ready','scene-active'].includes(document.getElementById('lsApp').dataset.flow)")
    return -1
in_scene = lambda st: st['flow']['state'] == 'scene-active'

async def confirm(pg, twice=False):
    await pg.wait_for_selector('#lsDlg[open] #lsYes')
    if twice: await pg.evaluate("() => { const b = document.getElementById('lsYes'); b.click(); b.click(); }")
    else: await pg.click('#lsYes')
    await pg.wait_for_selector('#lsDlg:not([open])', state='attached')

# ---------------------------------------------------------------- flag: off = the site as before; on = one lobby card
async def sec_flag(b):
    ctx, pg = await new_page(b, DESK, name='flag-off'); reqs = []
    await ctx.add_init_script("localStorage.setItem('rr2-onboarded','1')")
    pg.on('request', lambda r: reqs.append(r.url))
    await pg.goto(BASE + 'index.html'); await pg.wait_for_selector('.lb-home, .wl-card, #start', timeout=120000); await pg.wait_for_timeout(5000)
    bad = [u for u in reqs if 'lifesim' in u or 'life.html' in u]
    check(len(reqs) > 20 and not bad, f'flag off: a normal lobby load makes no lifesim request ({len(reqs)} requests, lifesim: {bad[:3]})')
    check(await pg.locator('#lbLife').count() == 0 and 'מסלול חיים' not in await pg.inner_text('body'), 'flag off: the lobby has no life-mode card and no mention of it')
    keys = await pg.evaluate("Object.keys(localStorage).filter(k => k.startsWith('rr2-life'))")
    check(keys == [], f'flag off: no rr2-life:* key is written ({keys})')
    home = await pg.locator('.lb-home').count() > 0
    await pg.goto(BASE + 'life.html'); await pg.wait_for_selector('#lsApp[data-screen="closed"]')
    check('כבוי' in await pg.inner_text('#lsMain') and await pg.evaluate("Object.keys(localStorage).filter(k => k.startsWith('rr2-life')).length") == 0, 'flag off: life.html says the mode is off and reads / writes no save')
    await shot(pg, 'flag_off_life_page')
    await pg.goto(BASE + 'index.html?ff=lifesim'); await pg.wait_for_selector('.lb-home, .wl-card, #start', timeout=120000)
    if home or await pg.locator('.lb-home').count():
        await pg.wait_for_selector('#lbLife')
        check('מסלול חיים (ניסיוני)' in await pg.inner_text('#lbLife') and await pg.locator('#lbLife').count() == 1, 'flag on: exactly one lobby card "מסלול חיים (ניסיוני)"')
        check((await pg.get_attribute('#lbLife', 'href')) == 'life.html?ff=lifesim', 'flag on: the card links to life.html')
        await pg.wait_for_timeout(4000); await pg.evaluate("() => document.getElementById('lbLife').scrollIntoView({ block: 'center' })"); await pg.screenshot(path=SHOT + 'flag_on_lobby_card.png')
        await pg.click('#lbLife'); await pg.wait_for_selector('[data-k="op-roll"]')
        check(True, 'flag on: the card opens the life mode (opening screen)')
    else: check(False, 'flag on: the lobby home did not render in this checkout — the card could not be checked')
    await ctx.close()

# ---------------------------------------------------------------- the full path, one viewport
async def sec_path(b, vp, tag):
    ctx, pg = await new_page(b, vp, name=tag)
    person, first = await opening(pg, 7, 'middle', tag)
    check('מעמד ביניים' in person and 'החלום' in person and 'ידיים טובות' in person and 'השכלה' in person, f'{tag}: the opening shows the background, the rolled home, skills and the dream')
    check('להגיש מועמדות' in first and 'סיכוי להתקבל' in first, f'{tag}: the first decision is a real choice with its odds')
    st = await state(pg)
    check(st and st['seed'] == 7 and st['person']['bg'] == 'middle' and st['flow']['state'] == 'board-ready' and st['plan'].get('apply') == 'service', f'{tag}: the life is saved at once (seed 7, the chosen background, the application in the plan)')
    check('5 ימים' in await text(pg, '#lsTurnCost'), f'{tag}: the time cost of a turn is shown before rolling')
    check(await pg.locator('.ls-sq').count() == 24 and await pg.locator('.ls-sq.here').count() == 1, f'{tag}: the board has 24 squares and one pawn')
    await shot(pg, tag + '_04_board_start')
    await pg.click('#lsRoll'); await pg.wait_for_function("document.getElementById('lsApp').dataset.flow === 'board-ready'")
    s1 = await state(pg)
    check(s1['board']['turn'] == 1 and s1['clock']['day'] == 5 and 'נחתת על' in await text(pg, '#lsLast'), f'{tag}: a first result — one turn, 5 days, the landing is explained')
    await shot(pg, tag + '_05_first_result')
    await pg.click('[data-tab="status"]'); await pg.wait_for_selector('#lsDue')
    body = await text(pg, '#lsMain')
    check(all(x in body for x in ('תזרים חודשי', 'מה מגיע בקרוב', 'המטרה הקרובה', 'החלום', 'אנרגיה', 'יום משכורת')) and await pg.locator('#lsDue li').count() >= 2, f'{tag}: the status screen has date, cash flow, what is due, goal, dream and energy')
    await shot(pg, tag + '_06_status')
    await pg.click('[data-tab="ledger"]'); await pg.wait_for_selector('.ls-table')
    check('מצב פתיחה בגיל 18' in await text(pg, '#lsMain'), f'{tag}: the ledger explains the balance, entry by entry')
    await shot(pg, tag + '_07_ledger')
    await pg.click('[data-tab="board"]')
    n = await roll_until(pg, in_scene)
    check(n >= 0, f'{tag}: landed on the shop after {n} more rolls')
    await pg.wait_for_selector('.ls-scene[data-scene="shop"]'); await shot(pg, tag + '_08_scene')
    st = await state(pg); cash0 = st['household']['cash']; day0 = st['clock']['day']
    sheet = await text(pg, '#lsMain')
    check(all(x in sheet for x in ('מה ידוע', 'מה עוד לא נבדק', 'לדבר', 'לבדוק', 'להתייעץ', 'להתמקח', 'להחליט', 'לצאת', 'מחזור חודשי')), f'{tag}: the scene is a full decision sheet (owner, known, missing, every action group, a way out)')
    check(await pg.get_attribute('[data-action="buy-cash"]', 'aria-disabled') == 'true' and 'חסרים' in await text(pg, '#why-buy-cash'), f'{tag}: a blocked action stays visible and gives its Hebrew reason')
    # talk: every question, free, no time
    await pg.click('[data-action="talk"]'); await pg.wait_for_selector('#lsDialogue')
    for q in ('reason', 'revenue', 'lease', 'equip', 'area', 'debt', 'finance'):
        await pg.click(f'[data-ask="{q}"]'); await pg.wait_for_function(f"document.querySelector('[data-ask=\"{q}\"]').closest('li').classList.contains('done')")
    await shot(pg, tag + '_09_dialogue')
    await pg.click('#lsDlgClose'); await pg.wait_for_selector('#lsDialogue', state='detached')
    st = await state(pg)
    check(st['household']['cash'] == cash0 and st['clock']['day'] == day0 and st['flow']['state'] == 'scene-active', f'{tag}: questions cost no money and no time')
    # a free look: instant, no confirmation
    await pg.click('[data-action="inspect-look"]'); await pg.wait_for_selector('#lsResult')
    check(await pg.locator('#lsDlg[open]').count() == 0 and 'ראית בעצמך' in await text(pg, '.ls-known'), f'{tag}: a free look applies at once and adds what was seen')
    # a paid check: confirmation with cost, days and what falls due; cancel is free
    await pg.click('[data-action="inspect-books"]'); await pg.wait_for_selector('#lsDlg[open]')
    dl = await text(pg, '#lsDlg')
    check('₪902' in dl and '3 ימים' in dl and ('בזמן הזה' in dl), f'{tag}: a paid check confirms with its price, its days and what falls due meanwhile')
    await shot(pg, tag + '_10_confirm_check')
    await pg.click('#lsNo'); await pg.wait_for_selector('#lsDlg:not([open])', state='attached')
    st = await state(pg)
    check(st['household']['cash'] == cash0 and st['clock']['day'] == day0 and st['flow']['state'] == 'scene-active', f'{tag}: cancelling the confirmation is free and changes nothing')
    truth = json.dumps(st['scenes']['list']['shop-1'].get('truth'), sort_keys=True)
    await pg.click('[data-action="inspect-books"]'); await confirm(pg); await pg.wait_for_selector('#lsResult')
    st = await state(pg)
    check(st['household']['cash'] == cash0 - 90181 and st['clock']['day'] == day0 + 3, f'{tag}: the accountant costs ₪901.81 and 3 days, once')
    check('לפי הספרים' in await text(pg, '#lsResult') and json.dumps(st['scenes']['list']['shop-1'].get('truth'), sort_keys=True) == truth, f'{tag}: the paid check reveals what was already defined (the hidden model did not change)')
    await shot(pg, tag + '_11_after_check')
    # the advisor: quota shown, explicit confirmation, a double click burns one question only
    await pg.click('[data-action="consult"]'); await pg.wait_for_selector('#lsDlg[open]')
    check('מתוך 3' in await text(pg, '#lsDlg'), f'{tag}: the advisor shows the question and the quota before sending')
    await shot(pg, tag + '_12_confirm_advisor')
    await confirm(pg, twice=True); await pg.wait_for_selector('#lsAdvice')
    st = await state(pg)
    check(st['advisor']['used'] == 1, f'{tag}: a double click on the advisor confirmation uses one question (used = {st["advisor"]["used"]})')
    blocked = await pg.get_attribute('[data-action="consult"]', 'aria-disabled') == 'true' and 'התשובה שמורה' in await text(pg, '#why-consult')
    await pg.evaluate("() => { const b = document.querySelector('[data-action=\"consult\"]'); b.click(); b.click(); }")
    st = await state(pg); adv = await text(pg, '#lsAdvice')
    check(blocked and await pg.locator('#lsDlg[open]').count() == 0 and st['advisor']['used'] == 1 and all(x in adv for x in ('המצב', 'היתרון', 'הסיכון', 'מה חסר', 'חלופות')), f'{tag}: the same question is not sold twice (blocked, with the reason); the answer shows state, upside, risk, missing, options')
    # negotiation with stated odds
    meta = await text(pg, '[data-action="offer-3000"]')
    check('סיכוי' in meta and '%' in meta, f'{tag}: every offer states its odds before it is made ({meta.splitlines()[-1][:60]})')
    await pg.evaluate("() => { const b = document.querySelector('[data-action=\"offer-3000\"]'); b.click(); b.click(); }")
    await pg.wait_for_selector('#lsDlg[open]'); check('הסיכוי' in await text(pg, '#lsDlg'), f'{tag}: the offer confirmation repeats the odds')
    await confirm(pg, twice=True); await pg.wait_for_selector('#lsOffers')
    st = await state(pg); inst = st['scenes']['list']['shop-1']
    check(len(inst['offers']) == 1, f'{tag}: a double click on an offer makes one offer ({len(inst["offers"])})')
    await shot(pg, tag + '_13_after_offer')
    # decide: buy in instalments (this seed: the offer is accepted) — a double click buys once
    ok = await pg.get_attribute('[data-action="buy-seller"]', 'aria-disabled') != 'true'
    check(ok, f'{tag}: the agreed price opens "buy in instalments"')
    cash1 = st['household']['cash']
    await pg.evaluate("() => { const b = document.querySelector('[data-action=\"buy-seller\"]'); b.click(); b.click(); }")
    await pg.wait_for_selector('#lsDlg[open]'); dl = await text(pg, '#lsDlg')
    check('מחיר' in dl and 'לא נבדק' in dl and 'בחשבון יישארו' in dl, f'{tag}: the purchase confirmation shows the price, what is left and what was not checked')
    await shot(pg, tag + '_14_confirm_buy')
    await confirm(pg, twice=True); await pg.wait_for_selector('#lsRoll')
    st = await state(pg); biz = [a for a in st['assets'] if a.get('kind') == 'business']
    check(len(biz) == 1 and st['scenes']['list']['shop-1']['status'] == 'bought' and st['household']['cash'] == cash1 - st['scenes']['list']['shop-1']['result']['down'], f'{tag}: a double click on buy applies once — one shop, one down payment')
    check(st['flow']['state'] == 'board-ready' and 'החנות שלך' in await text(pg, '#lsLast') and await pg.locator('#lsCloseBiz').count() == 1, f'{tag}: the result is shown back on the board, with the shop')
    await shot(pg, tag + '_15_result_on_board')
    # save → reload → continue
    saved = await pg.evaluate(f"localStorage.getItem('{KEY}')")
    await pg.reload(); await pg.wait_for_selector('#lsRoll')
    check(await pg.evaluate(f"localStorage.getItem('{KEY}')") == saved and (await flow(pg)) == 'board-ready', f'{tag}: reload continues from the same saved state, byte for byte')
    await shot(pg, tag + '_16_after_reload')
    # continue until a story card, answer it, and see the answer reach the story engine on pay day
    n = await roll_until(pg, lambda s: bool(s['story'].get('current')) and s['flow']['state'] == 'board-ready', 120)
    if check(n >= 0 and await pg.locator('#lsStory').count() == 1, f'{tag}: a story card arrived after {n} more rolls'):
        st = await state(pg); cid = st['story']['current']['id']
        await pg.locator('#lsStory').scroll_into_view_if_needed(); await shot(pg, tag + '_17_story_card')
        btn = pg.locator('#lsStory button[data-choice]:not([aria-disabled="true"])').first
        choice = await btn.get_attribute('data-choice'); await btn.click(); await pg.wait_for_selector('#lsStoryAnswered')
        st = await state(pg)
        check(st['plan'].get('event') == {'id': cid, 'choice': choice}, f'{tag}: the answer is sent through state.plan.event ({cid} → {choice})')
        await shot(pg, tag + '_18_story_answered')
        n = await roll_until(pg, lambda s: 'event' not in s['plan'], 40)
        st = await state(pg); ev = (st['story'].get('last') or {}).get('events', [])
        check(n >= 0 and any(e.get('type') == 'answered' and e.get('id') == cid and e.get('choice') == choice for e in ev), f'{tag}: on pay day the story engine took the answer ({[e.get("type") for e in ev]})')
    bad = await pg.evaluate("async () => { const L = await import('./js/lifesim/index.js'); const t = localStorage.getItem('rr2-life:main'); const r = L.storage.parse(t); return r.ok ? L.problems(r.state) : ['unreadable: ' + r.reason]; }")
    check(bad == [], f'{tag}: the saved state is healthy at the end ({bad[:2]})')
    await shot(pg, tag + '_19_end')
    await ctx.close()

# ---------------------------------------------------------------- a reload in every flow state
MAKE = """async (target) => {
  const L = await import('./js/lifesim/index.js'), S = await import('./js/lifesim/story.js'), G = L.game, env = { hooks: { story: S.hook } };
  const st = L.generateOpening(7, { bg: 'middle' }); const d = (a) => { const r = G.dispatch(st, a, env); if (!r.ok) throw new Error(a.type + ' → ' + r.reason); return r; };
  const out = () => { localStorage.setItem('rr2-life:main', L.storage.serialize(st)); return { flow: st.flow.state, turn: st.board.turn, cash: st.household.cash, day: st.clock.day, cur: st.flow.cur ? { id: st.flow.cur.id, dice: st.flow.cur.dice || null } : null, assets: st.assets.length }; };
  if (target === 'board-ready') return out();
  d({ type: 'roll' }); if (target === 'rolling') return out();
  d({ type: 'rollDone' }); if (target === 'moving') return out();
  d({ type: 'moveDone' }); if (target === 'landing') return out();
  d({ type: 'land' }); if (target === 'returning') return out();
  d({ type: 'returned' });
  for (let g = 0; g < 400 && st.flow.state !== 'scene-loading'; g++) { const s = st.flow.state; d({ type: s === 'board-ready' ? 'roll' : s === 'rolling' ? 'skip' : s === 'landing' ? 'land' : 'returned' }); }
  if (target === 'scene-loading') return out();
  d({ type: 'useLite' }); if (target === 'scene-active') return out();
  if (target === 'dialogue') { d({ type: 'talk' }); d({ type: 'ask', q: 'finance' }); return out(); }
  const p = d({ type: 'propose', kind: 'inspect', args: { what: 'books' } }).proposal; if (target === 'confirm') return out();
  d({ type: 'confirm', id: p.id }); return out();
}"""
async def sec_resume(b):
    ctx, pg = await new_page(b, DESK, name='resume')
    await pg.goto(BASE + 'life.html'); await pg.wait_for_selector('#lsApp[data-screen="closed"]')
    SAFE = {'board-ready': 'board-ready', 'rolling': 'board-ready', 'moving': 'board-ready', 'landing': 'board-ready', 'returning': 'board-ready',
            'scene-loading': 'scene-active', 'scene-active': 'scene-active', 'dialogue': 'scene-active', 'confirm': 'scene-active', 'applying': 'scene-active'}
    for target, safe in SAFE.items():
        await pg.goto(BASE + 'life.html'); await pg.wait_for_selector('#lsApp[data-screen="closed"]')
        m = await pg.evaluate(MAKE, target)
        ok = check(m['flow'] == target, f'resume: a save in state {target} was built')
        await pg.goto(LIFE); await pg.wait_for_selector('#lsRoll' if safe == 'board-ready' else '.ls-scene[data-scene="shop"] #lsDoH')
        st = await state(pg); f = st['flow']['state']
        detail = ''
        if target in ('rolling', 'moving', 'landing', 'returning'):
            good = st['board']['turn'] == 1 and st['clock']['day'] == 5 and m['cur']['dice'] and st['board']['pos'] == (sum(m['cur']['dice']) % 24); detail = f'turn 1 with the same dice {m["cur"]["dice"]}'
        elif target == 'confirm': good = st['household']['cash'] == m['cash'] and st['clock']['day'] == m['day'] and st['flow']['cur']['pending'] is None; detail = 'the sheet is closed, nothing applied'
        elif target == 'applying': good = st['household']['cash'] == m['cash'] - 90181 and st['clock']['day'] == m['day'] + 3 and 'books' in json.dumps(st['scenes']['list']['shop-1']); detail = 'the confirmed check was applied once'
        elif target == 'dialogue': good = 'finance' in json.dumps(st['scenes']['list']['shop-1'].get('asked', st['scenes']['list']['shop-1'])); detail = 'the sheet is closed, what was asked is kept'
        else: good = st['household']['cash'] == m['cash']; detail = 'unchanged'
        check(ok and f == safe and good and await pg.locator('#lsApp[data-screen="game"]').count() == 1, f'resume: reload in {target} → {f} ({detail})')
        if target in ('applying', 'confirm', 'rolling'): await shot(pg, f'resume_{target}')
        await pg.reload(); await pg.wait_for_selector('#lsApp[data-screen="game"]'); st2 = await state(pg)
        check(json.dumps(st2, sort_keys=True) == json.dumps(st, sort_keys=True), f'resume: a second reload after {target} changes nothing')
        await pg.evaluate("localStorage.clear()")
    await ctx.close()

# ---------------------------------------------------------------- keyboard only
async def tab_to(pg, sel, limit=140):
    for _ in range(limit):
        if await pg.evaluate(f"(s) => !!document.activeElement && document.activeElement.matches(s)", sel): return True
        await pg.keyboard.press('Tab')
    return False
RING = "() => { const e = document.activeElement, c = getComputedStyle(e); return c.outlineStyle !== 'none' && parseFloat(c.outlineWidth) >= 2; }"
async def sec_keys(b):
    ctx, pg = await new_page(b, DESK, name='keys')
    await pg.goto(LIFE); await pg.wait_for_selector('[data-k="op-roll"]')
    await pg.keyboard.press('Tab')
    check(await pg.evaluate("document.activeElement.classList.contains('ls-skip')"), 'keys: the first Tab stop is "skip to content"')
    ok = await tab_to(pg, '[data-k="op-bg-poor"]'); ring = await pg.evaluate(RING); await pg.screenshot(path=SHOT + 'keys_focus_opening.png')
    await pg.keyboard.press('Enter'); await pg.wait_for_selector('[data-k="op-next"]')
    check(ok and ring, 'keys: a background is chosen with Tab + Enter, with a visible focus ring')
    check(await pg.evaluate("document.activeElement.id === 'lsH'"), 'keys: after a step the focus moves to the new heading')
    await tab_to(pg, '[data-k="op-next"]'); await pg.keyboard.press('Enter'); await pg.wait_for_selector('[data-k="op-start"]')
    await tab_to(pg, '[data-k="op-start"]'); await pg.keyboard.press('Enter'); await pg.wait_for_selector('#lsRoll')
    ok = await tab_to(pg, '#lsRoll'); ring = await pg.evaluate(RING)
    for n in range(80):
        if (await flow(pg)) != 'board-ready': break
        if not await pg.evaluate("document.activeElement && document.activeElement.id === 'lsRoll'"): await tab_to(pg, '#lsRoll')
        await pg.keyboard.press('Enter')
    check(ok and ring and (await flow(pg)) == 'scene-active', f'keys: rolled with Enter until the shop scene ({n} rolls; the focus stays on the dice button)')
    await tab_to(pg, '[data-action="talk"]'); await pg.keyboard.press('Enter'); await pg.wait_for_selector('#lsDialogue')
    await tab_to(pg, '[data-ask="finance"]'); await pg.keyboard.press('Space'); await pg.wait_for_selector('#lsAnswer')
    check(await pg.evaluate("document.activeElement && document.activeElement.dataset.ask === 'finance'"), 'keys: after a question the focus stays on the question')
    await tab_to(pg, '#lsDlgClose'); await pg.keyboard.press('Enter'); await pg.wait_for_selector('#lsDialogue', state='detached')
    await tab_to(pg, '[data-action="inspect-watch"]'); await pg.keyboard.press('Enter'); await pg.wait_for_selector('#lsDlg[open]')
    inside = await pg.evaluate("document.getElementById('lsDlg').contains(document.activeElement)")
    await pg.keyboard.press('Escape'); await pg.wait_for_selector('#lsDlg:not([open])', state='attached')
    st = await state(pg)
    check(inside and st['flow']['state'] == 'scene-active' and await pg.evaluate("document.activeElement && document.activeElement.dataset.action === 'inspect-watch'"), 'keys: the confirmation takes the focus; Escape cancels for free and returns the focus to the action')
    day = st['clock']['day']
    await pg.keyboard.press('Enter'); await pg.wait_for_selector('#lsDlg[open]'); await tab_to(pg, '#lsYes'); await pg.screenshot(path=SHOT + 'keys_focus_confirm.png'); await pg.keyboard.press('Enter'); await pg.wait_for_selector('#lsResult')
    st = await state(pg)
    check(st['clock']['day'] == day + 1 and await pg.evaluate("document.activeElement && document.activeElement.id === 'lsResH'"), 'keys: confirmed with the keyboard — one day passed and the focus is on the result')
    await tab_to(pg, '[data-action="leave"]'); await pg.keyboard.press('Enter'); await pg.wait_for_selector('#lsRoll')
    st = await state(pg)
    check(st['flow']['state'] == 'board-ready' and st['scenes']['open'] == 'shop-1' and 'בלי להחליט' in await text(pg, '#lsLast'), 'keys: left the scene for free with the keyboard; the offer stays open')
    await tab_to(pg, '#lsRevisit'); await pg.keyboard.press('Enter'); await pg.wait_for_selector('#lsDlg[open]')
    check('יום אחד' in await text(pg, '#lsDlg'), 'keys: going back to the offer asks first, with its day')
    await tab_to(pg, '#lsYes'); await pg.keyboard.press('Enter'); await pg.wait_for_selector('.ls-scene[data-scene="shop"]')
    st2 = await state(pg)
    check(st2['clock']['day'] == st['clock']['day'] + 1 and st2['flow']['state'] == 'scene-active' and 'ביקור 2' in await text(pg, '.ls-scene-head'), 'keys: the revisit costs one day and opens the same offer (visit 2)')
    await ctx.close()

# ---------------------------------------------------------------- broken saves, offline, failed save, another tab
async def sec_recover(b):
    ctx, pg = await new_page(b, P390, name='recover')
    await opening(pg, 11, 'poor'); await pg.click('#lsRoll'); await pg.wait_for_function("document.getElementById('lsApp').dataset.flow === 'board-ready'")
    good = await pg.evaluate(f"localStorage.getItem('{KEY}')")
    # 1. corrupt main, good backup → the backup, and it says so
    await pg.evaluate(f"localStorage.setItem('{KEY}', localStorage.getItem('{KEY}').slice(0, 900))"); await pg.reload(); await pg.wait_for_selector('#lsRecovered')
    st = await state(pg)
    check(st['board']['turn'] in (0, 1) and st['flow']['state'] == 'board-ready' and 'מהשמירה שלפניה' in await text(pg, '#lsRecovered') and await pg.evaluate("localStorage.getItem('rr2-life:bad:main') !== null"), 'recover: a cut save falls back to the previous one, says so, and keeps the unreadable copy')
    await shot(pg, 'recover_from_backup')
    # 2. main and backup unreadable → the recovery screen; nothing is reset
    junk = good[:700]
    await pg.evaluate("(j) => { localStorage.setItem('rr2-life:main', j); localStorage.setItem('rr2-life:bak:main', '{oops'); localStorage.removeItem('rr2-life:bad:main'); }", junk)
    await pg.reload(); await pg.wait_for_selector('#lsApp[data-screen="broken"]')
    body = await text(pg, '#lsMain')
    check('השמירה לא נקראה' in body and 'לא מחקנו' in body and await pg.evaluate(f"localStorage.getItem('{KEY}')") == junk and await pg.evaluate("localStorage.getItem('rr2-life:bad:main')") == junk, 'recover: an unreadable save opens the recovery screen — the save is not reset and a copy is kept')
    check(await pg.locator('#lsRetry').count() == 1 and await pg.locator('#lsCopy').count() == 1 and await pg.locator('#lsFresh').count() == 1, 'recover: the screen offers retry, a copy of the save, and a new life')
    await shot(pg, 'recover_screen')
    await pg.click('#lsFresh'); await pg.wait_for_selector('#lsDlg[open]'); await shot(pg, 'recover_confirm_new_life')
    check(await pg.evaluate(f"localStorage.getItem('{KEY}')") == junk, 'recover: a new life needs an explicit confirmation first')
    await pg.click('#lsNo'); await pg.wait_for_selector('#lsApp[data-screen="broken"]')
    await pg.click('#lsFresh'); await pg.click('#lsYes'); await pg.wait_for_selector('[data-k="op-roll"]')
    check(await pg.evaluate(f"localStorage.getItem('{KEY}')") == junk and await pg.evaluate("localStorage.getItem('rr2-life:bad:main')") == junk, 'recover: until the new life really starts, the old bytes stay where they were')
    # 3. a save from a newer version → no "new life", the save is untouched
    newer = await pg.evaluate("async (g) => { const L = await import('./js/lifesim/index.js'); const st = L.storage.parse(g).state; st.schema = L.SCHEMA + 1; const t = L.storage.serialize(st); localStorage.setItem('rr2-life:main', t); localStorage.removeItem('rr2-life:bak:main'); return t; }", good)
    await pg.reload(); await pg.wait_for_selector('#lsApp[data-screen="broken"]')
    check('גרסה חדשה יותר' in await text(pg, '#lsMain') and await pg.locator('#lsFresh').count() == 0 and await pg.evaluate(f"localStorage.getItem('{KEY}')") == newer, 'recover: a save from a newer version is left alone and cannot be overwritten from here')
    # 4. offline: the mode keeps working and says why
    await pg.evaluate("(g) => { localStorage.clear(); localStorage.setItem('rr2-life:main', g); }", good); await pg.reload(); await pg.wait_for_selector('#lsRoll')
    await ctx.set_offline(True); await pg.wait_for_selector('#lsOffline')
    await pg.click('#lsRoll'); await pg.wait_for_function("document.getElementById('lsApp').dataset.flow !== 'rolling'")
    st = await state(pg)
    check(st['board']['turn'] == 2 and 'בלי רשת' in await text(pg, '#lsOffline'), 'recover: offline is announced and the game goes on (it is local)')
    await shot(pg, 'offline_banner'); await ctx.set_offline(False); await pg.wait_for_selector('#lsOffline', state='detached')
    # 5. the device refuses to store → the player is told, and can retry
    await pg.evaluate("() => { const o = Storage.prototype.setItem; window.__o = o; Storage.prototype.setItem = function (k, v) { if (k === 'rr2-life:main') throw new DOMException('full', 'QuotaExceededError'); return o.call(this, k, v); }; }")
    await pg.click('#lsRoll'); await pg.wait_for_selector('#lsSaveFail')
    check('לא נשמר' in await text(pg, '#lsSaved') and (await state(pg))['board']['turn'] == 2, 'recover: a failed save is shown at once (the stored game is still the last good one)')
    await shot(pg, 'save_failed_banner')
    await pg.evaluate("() => { Storage.prototype.setItem = window.__o; }"); await pg.click('[data-k="resave"]'); await pg.wait_for_selector('#lsSaveFail', state='detached')
    check((await state(pg))['board']['turn'] == 3, 'recover: "save again" stores the game once the device allows it')
    # 6. the same life moves on in another tab → this tab stops saving
    pg2 = await ctx.new_page(); await pg2.goto(LIFE); await pg2.wait_for_selector('#lsRoll'); await pg2.click('#lsRoll'); await pg2.wait_for_function("document.getElementById('lsApp').dataset.flow !== 'rolling'")
    await pg.wait_for_selector('#lsForeign'); t4 = (await state(pg))['board']['turn']
    await pg.click('#lsRoll'); await pg.wait_for_timeout(300)
    check(t4 == 4 and (await state(pg))['board']['turn'] == 4, 'recover: a tab that fell behind does not overwrite the newer game')
    await shot(pg, 'other_tab_banner')
    # 7. the script graph does not arrive → an error state, not a blank page
    ctx2, pg3 = await new_page(b, P390, name='bootfail'); ERRS_BEFORE = len(ERRS)
    await ctx2.route('**/js/lifesim/ui/views/scene.js', lambda r: r.abort()); await pg3.goto(LIFE); await pg3.wait_for_selector('#lsBootErr:not([hidden])', timeout=20000)
    check('לא נטען' in await pg3.inner_text('#lsBootErr'), 'recover: when the game files do not load the page says so and offers a retry')
    await shot(pg3, 'boot_error'); del ERRS[ERRS_BEFORE:]
    await ctx2.close(); await ctx.close()

# ---------------------------------------------------------------- layout: overflow, touch targets, zoom
MEASURE = """() => {
  const vw = document.documentElement.clientWidth, over = document.documentElement.scrollWidth - vw, small = [], out = [];
  const root = document.querySelector('#lsDlg[open]') || document.getElementById('lsApp');
  for (const e of root.querySelectorAll('button, a[href], input, summary, select')) {
    const r = e.getBoundingClientRect(); if (!r.width || !r.height || e.closest('[inert]') || e.closest('details:not([open]) > :not(summary)')) continue;
    if (e.type === 'checkbox') { const l = e.closest('label'); const lr = l ? l.getBoundingClientRect() : r; if (lr.height < 43.5) small.push('checkbox ' + Math.round(lr.height)); continue; }
    if (r.height < 43.5 || r.width < 43.5) small.push((e.dataset.k || e.id || e.className || e.tagName) + ' ' + Math.round(r.width) + '×' + Math.round(r.height));
    if (r.left < -1 || r.right > vw + 1) out.push((e.dataset.k || e.id || e.tagName) + ' ' + Math.round(r.left) + '…' + Math.round(r.right));
  }
  for (const e of root.querySelectorAll('.ls-panel, .ls-sq, .ls-centre, table, h1, h2, p, li, dd')) { const r = e.getBoundingClientRect(); if (r.width && (r.left < -1 || r.right > vw + 1)) out.push((e.className || e.tagName) + ' ' + Math.round(r.left) + '…' + Math.round(r.right)); }
  const clip = [...root.querySelectorAll('.ls-centre, .ls-roll, .ls-actbtn, .ls-choice, .ls-tab, .ls-stats dd')].filter((e) => e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1).map((e) => e.className + ' ' + e.scrollWidth + '>' + e.clientWidth + ' / ' + e.scrollHeight + '>' + e.clientHeight);
  const tiny = [...root.querySelectorAll('*')].filter((e) => e.childNodes.length && [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()) && e.getBoundingClientRect().width && parseFloat(getComputedStyle(e).fontSize) < 12 && !e.closest('.sr') && !e.closest('.ls-pawn')).map((e) => e.className || e.tagName);
  return { over, small, out, clip, tiny: [...new Set(tiny)] };
}"""
async def sec_layout(b):
    ctx0, pg0 = await new_page(b, DESK, name='layout-seed')
    await opening(pg0, 7, 'middle'); await pg0.click('#lsRoll'); await pg0.wait_for_function("document.getElementById('lsApp').dataset.flow === 'board-ready'")
    board_save = await pg0.evaluate(f"localStorage.getItem('{KEY}')")
    await roll_until(pg0, in_scene); await pg0.click('[data-action="talk"]'); await pg0.click('[data-ask="finance"]'); await pg0.click('#lsDlgClose')
    await pg0.click('[data-action="inspect-look"]'); await pg0.wait_for_selector('#lsResult')
    scene_save = await pg0.evaluate(f"localStorage.getItem('{KEY}')"); await ctx0.close()
    meta = None
    for name, vp in (('360', P360), ('390', P390), ('844x390', LAND), ('1280', DESK)):
        ctx, pg = await new_page(b, vp, name='layout-' + name); bad = []
        async def measure(screen):
            await pg.evaluate("document.fonts.ready"); m = await pg.evaluate(MEASURE)
            for k in ('small', 'out', 'clip', 'tiny'):
                if m[k]: bad.append(f'{screen}: {k} {m[k][:4]}')
            if m['over'] > 0: bad.append(f'{screen}: horizontal overflow {m["over"]}px')
            await shot(pg, f'layout_{name}_{screen}')
        await pg.goto(LIFE); await pg.wait_for_selector('[data-k="op-roll"]'); await measure('opening1')
        await pg.click('.ls-seed summary'); await pg.fill('#opSeed', '1'); await pg.press('#opSeed', 'Enter')   # seed 1 + rich = the template with the longest rows
        meta = await pg.get_attribute('meta[name=viewport]', 'content')
        await pg.click('[data-k="op-bg-rich"]'); await pg.wait_for_selector('[data-k="op-next"]'); await measure('opening2')
        await pg.click('[data-k="op-next"]'); await pg.wait_for_selector('[data-k="op-start"]'); await measure('opening3')
        await pg.evaluate("(s) => localStorage.setItem('rr2-life:main', s)", board_save); await pg.goto(LIFE); await pg.wait_for_selector('#lsRoll'); await measure('board')
        for t in ('status', 'plan', 'ledger'):
            await pg.click(f'[data-tab="{t}"]'); await pg.wait_for_selector('#lsH'); await measure(t)
        await pg.evaluate("(s) => localStorage.setItem('rr2-life:main', s)", scene_save); await pg.goto(LIFE); await pg.wait_for_selector('.ls-scene[data-scene="shop"] #lsDoH'); await measure('scene')
        await pg.click('[data-action="talk"]'); await pg.wait_for_selector('#lsDialogue'); await measure('dialogue'); await pg.click('#lsDlgClose')
        await pg.click('[data-action="inspect-books"]'); await pg.wait_for_selector('#lsDlg[open]'); await measure('confirm')
        fits = await pg.evaluate("() => { const r = document.getElementById('lsDlg').getBoundingClientRect(), y = document.getElementById('lsYes').getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight + 1 && r.left >= 0 && r.right <= innerWidth + 1 && (y.bottom <= innerHeight || document.getElementById('lsDlg').scrollHeight > document.getElementById('lsDlg').clientHeight); }")
        if not fits: bad.append('confirm: the sheet does not fit the screen')
        check(not bad, f'layout {name}: no overflow, no clipped control, targets ≥ 44 px, text ≥ 12 px on 11 screens' + (' — ' + ' | '.join(bad[:6]) if bad else ''))
        await ctx.close()
    check(meta and 'user-scalable' not in meta and 'maximum-scale' not in meta, f'layout: zoom is not disabled (viewport: {meta})')

# ---------------------------------------------------------------- axe
AXE_RUN = """async () => { const r = await axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa','best-practice'] }, resultTypes: ['violations'] });
  return r.violations.map(v => ({ id: v.id, impact: v.impact, nodes: v.nodes.slice(0, 3).map(n => n.target.join(' ') + ' :: ' + (n.failureSummary || '').split('\\n').slice(1, 2).join(' ').slice(0, 140)) })); }"""
async def sec_axe(b):
    if not os.path.exists(AXE): log('N/A axe: tests/vendor/axe-core/axe.min.js not found'); return
    for name, vp, scheme in (('desk_light', DESK, 'light'), ('phone_dark', P390, 'dark')):
        ctx, pg = await new_page(b, vp, scheme=scheme, name='axe-' + name); allv = []
        async def run(screen):
            await pg.evaluate("document.fonts.ready"); await pg.add_script_tag(path=AXE) if not await pg.evaluate("typeof axe !== 'undefined'") else None
            v = await pg.evaluate(AXE_RUN); ser = [x for x in v if x['impact'] in ('critical', 'serious')]; mod = [x['id'] for x in v if x['impact'] not in ('critical', 'serious')]
            for x in ser: allv.append(f'{screen}: {x["id"]} {x["nodes"][:2]}')
            log(f'  axe {name} {screen}: serious/critical {len(ser)}, other {mod}')
        await pg.goto(LIFE); await pg.wait_for_selector('[data-k="op-roll"]'); await run('opening1')
        await pg.click('[data-k="op-bg-poor"]'); await pg.wait_for_selector('[data-k="op-next"]'); await run('opening2')
        await pg.click('[data-k="op-next"]'); await pg.wait_for_selector('[data-k="op-start"]'); await run('opening3')
        await pg.click('[data-k="op-start"]'); await pg.wait_for_selector('#lsRoll'); await roll_until(pg, lambda q: q['board']['turn'] >= 1 and q['flow']['state'] == 'board-ready'); await run('board')
        if scheme == 'dark': await shot(pg, 'dark_board')
        for t in ('status', 'plan', 'ledger'):
            await pg.click(f'[data-tab="{t}"]'); await pg.wait_for_selector('#lsH'); await run(t)
        await pg.click('[data-tab="board"]'); await roll_until(pg, in_scene); await pg.wait_for_selector('.ls-scene[data-scene="shop"]'); await run('scene')
        if scheme == 'dark': await shot(pg, 'dark_scene')
        await pg.click('[data-action="talk"]'); await pg.click('[data-ask="revenue"]'); await pg.wait_for_selector('#lsAnswer'); await run('dialogue'); await pg.click('#lsDlgClose')
        await pg.click('[data-action="inspect-lease"]'); await pg.wait_for_selector('#lsDlg[open]'); await run('confirm')
        if scheme == 'dark': await shot(pg, 'dark_confirm')
        check(not allv, f'axe {name}: 0 critical / serious violations on 10 screens' + (' — ' + ' | '.join(allv[:5]) if allv else ''))
        await ctx.close()

# ---------------------------------------------------------------- motion: the dice and the pawn are pictures of a decided turn
async def sec_motion(b):
    ctx, pg = await new_page(b, DESK, reduced='no-preference', name='motion')
    await opening(pg, 7, 'middle')
    await pg.evaluate("() => { const b = document.getElementById('lsRoll'); b.click(); b.click(); }")
    f = await flow(pg); st = await state(pg)
    check(f == 'rolling' and st['flow']['state'] == 'rolling' and st['flow']['cur']['id'] == 't1' and await pg.locator('.ls-die.rolling').count() == 2, 'motion: the dice roll on screen; the turn was drawn and saved before the animation')
    await pg.screenshot(path=SHOT + 'motion_rolling.png')
    await pg.click('#lsRoll', force=True); await pg.keyboard.press('Enter')
    await pg.wait_for_function("document.getElementById('lsApp').dataset.flow === 'moving'"); await pg.screenshot(path=SHOT + 'motion_moving.png')
    await pg.wait_for_function("document.getElementById('lsApp').dataset.flow === 'board-ready'")
    st2 = await state(pg)
    check(st2['board']['turn'] == 1 and st2['clock']['day'] == 5 and st2['board']['pos'] == sum(st['flow']['cur']['dice']) % 24, 'motion: clicks during the animation do nothing — one turn, 5 days, the square of the dice')
    await ctx.close()
    ctx, pg = await new_page(b, DESK, reduced='reduce', name='motion-reduced')
    await opening(pg, 7, 'middle'); await pg.click('#lsRoll')
    check((await flow(pg)) == 'board-ready' and (await state(pg))['board']['turn'] == 1 and await pg.locator('.ls-die.rolling').count() == 0, 'motion: with reduced motion the turn completes at once, with no dice or pawn animation')
    await ctx.close()

# ---------------------------------------------------------------- the month plan
async def sec_plan(b):
    ctx, pg = await new_page(b, P390, name='plan')
    await opening(pg, 7, 'middle')
    await pg.click('[data-tab="plan"]'); await pg.wait_for_selector('#lsPlanSave')
    check(await pg.locator('#lsApplied').count() == 1 and await pg.is_checked('#lsKeep'), 'plan: the application of the opening is shown, with "keep applying" on')
    await pg.click('[data-plan="extra:2"]'); await pg.wait_for_selector('#lsPlanReject')
    rej = await text(pg, '#lsPlanReject')
    check('משמרות נוספות אפשריות רק במשרה מלאה שכבר משלמת' in rej and await pg.get_attribute('#lsPlanSave', 'aria-disabled') == 'true', 'plan: an impossible block plan is refused with the reason of time.js')
    await shot(pg, 'plan_rejected')
    before = await pg.evaluate(f"localStorage.getItem('{KEY}')"); await pg.evaluate("document.getElementById('lsPlanSave').click()");
    check(await pg.evaluate(f"localStorage.getItem('{KEY}')") == before, 'plan: a refused plan cannot be sent')
    await pg.click('[data-plan="extra:0"]'); await pg.click('[data-plan="study:2"]')
    check('אין כרגע מסלול לימודים פעיל' in await text(pg, '#lsPlanReject'), 'plan: study without a track gives its own reason')
    await pg.click('[data-plan="study:0"]'); await pg.click('[data-plan="people:1"]'); await pg.wait_for_selector('#lsPlanSave:not([aria-disabled])')
    check('זמן עם אנשים' in await text(pg, '#lsPlanEnergy'), 'plan: the energy forecast of the draft is shown before saving')
    await pg.click('#lsPlanSave'); st = await state(pg)
    check(st['plan'].get('plan') == {'extra': 0, 'study': 0, 'side': 0, 'people': 1}, 'plan: a valid block plan is sent through the plan action')
    await pg.click('[data-k="pl-life-frugal"]'); st = await state(pg)
    check(st['plan'].get('lifestyle') == 'frugal', 'plan: the lifestyle is sent through the plan action')
    await shot(pg, 'plan_saved')
    # keep applying: after every pay day without a job the UI sends the application again; it stops once hired
    await pg.click('[data-tab="board"]'); seen = {'again': False}
    for _ in range(60):
        st = await state(pg)
        if st.get('job'): break
        if st['month'] >= 1 and st['plan'].get('apply') == 'service': seen['again'] = True
        if (await flow(pg)) != 'board-ready': await pg.click('[data-k="act-leave-top"]'); await pg.wait_for_selector('#lsRoll'); continue
        await pg.click('#lsRoll')
    st = await state(pg); prefs = await pg.evaluate("JSON.parse(localStorage.getItem('rr2-life:ui') || '{}')")
    check(bool(st.get('job')) and st['time']['plan']['people'] == 1 and st['household']['lifestyle'] == 'frugal', f'plan: on pay day the plan took effect — hired ({(st.get("job") or {}).get("id")}), a block for people, frugal living')
    check(not prefs.get('keep') and 'apply' not in st['plan'], f'plan: "keep applying" stops by itself once hired (re-applied after a refusal on the way: {seen["again"]}; prefs {prefs}; plan {st["plan"]})')
    await pg.click('[data-tab="plan"]'); await pg.wait_for_selector('#lsPlanSave'); await pg.click('[data-plan="extra:1"]')
    check(await pg.locator('#lsPlanReject').count() == 0 or 'משמרות' not in await text(pg, '#lsPlanReject') or st['job']['since'] == st['month'], 'plan: with a paying full-time job an extra shift is allowed')
    await ctx.close()

async def main():
    os.makedirs(SHOT, exist_ok=True)
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=FB.chrome_args(MODE, []))
        secs = [('flag', lambda: sec_flag(b)), ('path', lambda: sec_path(b, DESK, 'desk')), ('path390', lambda: sec_path(b, P390, 'p390')), ('resume', lambda: sec_resume(b)), ('keys', lambda: sec_keys(b)),
                ('recover', lambda: sec_recover(b)), ('layout', lambda: sec_layout(b)), ('axe', lambda: sec_axe(b)), ('motion', lambda: sec_motion(b)), ('plan', lambda: sec_plan(b))]
        for name, fn in secs:
            if not want(name): continue
            log(f'--- {name}')
            try: await fn()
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
