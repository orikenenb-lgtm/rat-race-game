#!/usr/bin/env python3
# מסלול חיים — browser suite of the 2D layer (life.html, js/lifesim/ui/**, flag `lifesim`). The mode is local: nothing here
# talks to a server. The shared Supabase guard is still installed (tests/guard_lint.py) and must stay untouched.
#   serve the checkout:  python3 -m http.server 14800 --bind 127.0.0.1      (from the repository root)
#   run:                 PYTHONDONTWRITEBYTECODE=1 python3 tests/lifesim_ui_e2e.py [base_url=http://127.0.0.1:14800/] [--only=a,b,…]
# Sections (v2 adds): gender · chapter · insult · advisor · planx · ended · first10 · shots (4 sizes × light / dark).
# The review of work/life-globe adds: world3 (in chapter 3 the board, the status screen, the advisor, the globe, the summary and
# the journal agree; the euro with agorot; planned chapters apart; a desk scene's own sheet header).
# Sections: flag · path (desktop + 390 px: opening → background → board → shop → inspect → negotiate → decide → result → save →
# reload → continue → story card answered) · double (double clicks) · resume (a reload in every flow state) · keys (keyboard
# only) · recover (broken saves, offline, failed save) · layout (360 / 390 / 844×390 / 1280) · axe · motion · plan.
# Screenshots: $RR_SHOTS or /home/claude/audit/shots/life-ui2/.
import asyncio, json, os, sys
from playwright.async_api import async_playwright
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import fakebackend as FB
HERE = os.path.dirname(os.path.abspath(__file__))
MODE = 'offline'
BASE = FB.base_url('http://127.0.0.1:14800/')
OPT = dict(a[2:].split('=', 1) if '=' in a else (a[2:], '1') for a in sys.argv[1:] if a.startswith('--'))
ONLY = set(OPT['only'].split(',')) if OPT.get('only') else None
SHOT = os.environ.get('RR_SHOTS', '/home/claude/audit/shots/life-ui2') + '/'
AXE = os.path.join(HERE, 'vendor', 'axe-core', 'axe.min.js')
LIFE = BASE + 'life.html?ff=lifesim'
KEY = 'rr2-life:main'
TO = 60000
RULES_NOW = 6        # js/lifesim/content/economy.js ECON.rules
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

SEC = lambda a: 'talk' if a == 'talk' else 'check' if a.startswith('inspect') or a == 'consult' else 'offer' if a.startswith('offer') else 'decide'
async def sec(pg, name):
    """Open a section of the scene sheet (a narrow screen shows one section at a time; a wide one shows them all)."""
    if await pg.locator('#lsSecBar').is_visible(): await pg.click(f'[data-sec="{name}"]')
async def act(pg, a):
    await sec(pg, SEC(a)); await pg.click(f'[data-action="{a}"]')
async def full(pg, sel): return (await pg.text_content(sel) or '').replace('⁨', '').replace('⁩', '')

async def opening(pg, seed=7, bg='middle', tag=None, gender=None):
    await pg.goto(LIFE); await pg.wait_for_selector('[data-k="op-roll"]')
    if tag: await shot(pg, tag + '_01_opening')
    await pg.click('.ls-seed summary'); await pg.fill('#opSeed', str(seed)); await pg.press('#opSeed', 'Enter')
    if gender: await pg.click(f'[data-gender="{gender}"]')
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
            await leave_any(pg); continue
        await pg.click('#lsRoll'); await pg.wait_for_function("['board-ready','scene-active','confirm'].includes(document.getElementById('lsApp').dataset.flow)")
        if (await flow(pg)) == 'confirm':      # rules 5: a small spend that is a choice (the fourth and the sixth turn of a new life, and any 'want' errand later) — given up here
            await pg.wait_for_selector('#lsDlg[open] #lsNo'); await pg.click('#lsNo'); await pg.wait_for_function("document.getElementById('lsApp').dataset.flow === 'board-ready'")
    return -1
# (schema 5 put three desk scenes on the board: these sections are about the SHOP scene, so a desk that is landed on first is left — roll_until does it)
in_scene = lambda st: st['flow']['state'] == 'scene-active' and st['flow']['cur']['scene']['id'] == 'shop'

async def leave_any(pg):
    """Back to the board from whatever the turn opened: a small choice of rules 5 is given up ("הפעם לא"), a scene is left."""
    for _ in range(40):
        f = await flow(pg)
        if f == 'board-ready' and not await pg.locator('#lsDlg[open]').count(): break
        if f == 'confirm' or await pg.locator('#lsDlg[open] #lsNo').count():
            await pg.wait_for_selector('#lsDlg[open] #lsNo'); await pg.click('#lsNo'); await pg.wait_for_selector('#lsDlg:not([open])', state='attached')
        elif await pg.locator('[data-k="bar-leave"]').count(): await pg.click('[data-k="bar-leave"]')
        await pg.wait_for_timeout(100)
    await pg.wait_for_selector('#lsRoll')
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
    await pg.goto(BASE + 'index.html?ff=-lifesim'); await pg.wait_for_selector('.lb-home, .wl-card, #start', timeout=120000); await pg.wait_for_timeout(5000)
    bad = [u for u in reqs if ('lifesim' in u or 'life.html' in u) and 'ff=-lifesim' not in u]
    check(len(reqs) > 20 and not bad, f'flag off: a normal lobby load makes no lifesim request ({len(reqs)} requests, lifesim: {bad[:3]})')
    check(await pg.locator('#lbLife').count() == 0 and 'מסלול חיים' not in await pg.inner_text('body'), 'flag off: the lobby has no life-mode card and no mention of it')
    keys = await pg.evaluate("Object.keys(localStorage).filter(k => k.startsWith('rr2-life'))")
    check(keys == [], f'flag off: no rr2-life:* key is written ({keys})')
    home = await pg.locator('.lb-home').count() > 0
    await pg.goto(BASE + 'life.html?ff=-lifesim'); await pg.wait_for_selector('#lsApp[data-screen="closed"]')
    check('כבוי' in await pg.inner_text('#lsMain') and await pg.evaluate("Object.keys(localStorage).filter(k => k.startsWith('rr2-life')).length") == 0, 'flag off: life.html says the mode is off and reads / writes no save')
    await shot(pg, 'flag_off_life_page')
    await pg.goto(BASE + 'index.html'); await pg.wait_for_selector('.lb-home, .wl-card, #start', timeout=120000)
    if home or await pg.locator('.lb-home').count():
        await pg.wait_for_selector('#lbLife')
        check('מסלול חיים (ניסיוני)' in await pg.inner_text('#lbLife') and await pg.locator('#lbLife').count() == 1, 'flag on: exactly one lobby card "מסלול חיים (ניסיוני)"')
        check((await pg.get_attribute('#lbLife', 'href')) == 'life.html', 'flag on (default): the card links to life.html')
        await pg.wait_for_timeout(4000); await pg.evaluate("() => document.getElementById('lbLife').scrollIntoView({ block: 'center' })"); await pg.screenshot(path=SHOT + 'flag_on_lobby_card.png')
        await pg.click('#lbLife'); await pg.wait_for_selector('[data-k="op-roll"]')
        check(True, 'flag on: the card opens the life mode (opening screen)')
    else: check(False, 'flag on: the lobby home did not render in this checkout — the card could not be checked')
    await ctx.close()

# ---------------------------------------------------------------- the full path, one viewport
async def sec_path(b, vp, tag):
    ctx, pg = await new_page(b, vp, name=tag)
    person, first = await opening(pg, 7, 'middle', tag)
    check('בית ממעמד הביניים' in person and 'החלום' in person and 'ידיים טובות' in person and 'השכלה' in person, f'{tag}: the opening shows the background, the rolled home, skills and the dream')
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
    check(all(x in body for x in ('תזרים חודשי', 'מה מגיע בקרוב', 'מה נספר ומה חסר', 'החלום', 'אנרגיה', 'יום משכורת')) and await pg.locator('#lsDue li').count() >= 2, f'{tag}: the status screen has date, cash flow, what is due, goal, dream and energy')
    await shot(pg, tag + '_06_status')
    await pg.click('[data-tab="ledger"]'); await pg.wait_for_selector('.ls-table')
    check('מצב פתיחה בגיל 18' in await text(pg, '#lsMain'), f'{tag}: the ledger explains the balance, entry by entry')
    await shot(pg, tag + '_07_ledger')
    await pg.click('[data-tab="board"]')
    n = await roll_until(pg, in_scene)
    check(n >= 0, f'{tag}: landed on the shop after {n} more rolls')
    await pg.wait_for_selector('.ls-scene[data-scene="shop"]'); await shot(pg, tag + '_08_scene')
    st = await state(pg); cash0 = st['household']['cash']; day0 = st['clock']['day']
    sheet = await full(pg, '#lsMain')
    check(all(x in sheet for x in ('מה ידוע', 'מה עוד לא נבדק', 'לדבר', 'לבדוק', 'להתייעץ', 'להתמקח', 'להחליט', 'לצאת', 'מחזור חודשי')), f'{tag}: the scene is a full decision sheet (owner, known, missing, every action group, a way out)')
    await sec(pg, 'decide')
    check(await pg.get_attribute('[data-action="buy-cash"]', 'aria-disabled') == 'true' and 'חסרים' in await text(pg, '#why-buy-cash') and await pg.locator('#lsDecBar').is_visible(), f'{tag}: a blocked action stays visible and gives its Hebrew reason; the decision bar is on screen')
    await pg.click('[data-action="buy-cash"]', force=True); await pg.wait_for_selector('#lsToast:not([hidden])')
    check('חסרים' in await text(pg, '#lsToast'), f'{tag}: a tap on a blocked action is not silent — the reason appears on screen')
    # talk: every question, free, no time
    await act(pg, 'talk'); await pg.wait_for_selector('#lsDialogue')
    for q in ('reason', 'revenue', 'lease', 'equip', 'area', 'debt', 'finance'):
        await pg.click(f'[data-ask="{q}"]'); await pg.wait_for_function(f"document.querySelector('[data-ask=\"{q}\"]').closest('li').classList.contains('done')")
    await shot(pg, tag + '_09_dialogue')
    await pg.click('#lsDlgClose'); await pg.wait_for_selector('#lsDialogue', state='detached')
    st = await state(pg)
    check(st['household']['cash'] == cash0 and st['clock']['day'] == day0 and st['flow']['state'] == 'scene-active', f'{tag}: questions cost no money and no time')
    # a free look: instant, no confirmation
    await act(pg, 'inspect-look'); await pg.wait_for_selector('#lsResult')
    check(await pg.locator('#lsDlg[open]').count() == 0 and 'מה שנראה בעיניים' in await full(pg, '.ls-known'), f'{tag}: a free look applies at once and adds what was seen')
    # a paid check: confirmation with cost, days and what falls due; cancel is free
    # (the fee follows the price level of the day the pawn reached the street; it is read from the engine's own view, not written here)
    fee = await pg.evaluate("async () => { const L = await import('./js/lifesim/index.js'); const st = L.storage.parse(localStorage.getItem('rr2-life:main')).state; return L.game.sceneView(st).actions.find((a) => a.id === 'inspect-books').cost.money; }")
    await act(pg, 'inspect-books'); await pg.wait_for_selector('#lsDlg[open]')
    dl = await text(pg, '#lsDlg')
    check(80000 <= fee <= 110000 and f'₪{round(fee / 100):,}' in dl and '3 ימים' in dl and ('בזמן הזה' in dl), f'{tag}: a paid check confirms with its price, its days and what falls due meanwhile')
    await shot(pg, tag + '_10_confirm_check')
    await pg.click('#lsNo'); await pg.wait_for_selector('#lsDlg:not([open])', state='attached')
    st = await state(pg)
    check(st['household']['cash'] == cash0 and st['clock']['day'] == day0 and st['flow']['state'] == 'scene-active', f'{tag}: cancelling the confirmation is free and changes nothing')
    truth = json.dumps(st['scenes']['list']['shop-1'].get('truth'), sort_keys=True)
    await act(pg, 'inspect-books'); await confirm(pg); await pg.wait_for_selector('#lsResult')
    st = await state(pg)
    check(st['household']['cash'] == cash0 - fee and st['clock']['day'] == day0 + 3, f'{tag}: the accountant costs ₪{fee / 100:.2f} and 3 days, once')
    check('לפי הספרים' in await text(pg, '#lsResult') and json.dumps(st['scenes']['list']['shop-1'].get('truth'), sort_keys=True) == truth, f'{tag}: the paid check reveals what was already defined (the hidden model did not change)')
    await shot(pg, tag + '_11_after_check')
    # the advisor: quota shown, explicit confirmation, a double click burns one question only
    await act(pg, 'consult'); await pg.wait_for_selector('#lsDlg[open]')
    check('מתוך 3' in await text(pg, '#lsDlg'), f'{tag}: the advisor shows the question and the quota before sending')
    await shot(pg, tag + '_12_confirm_advisor')
    await confirm(pg, twice=True); await pg.wait_for_selector('#lsAdvice', state='attached')
    st = await state(pg)
    check(st['advisor']['used'] == 1, f'{tag}: a double click on the advisor confirmation uses one question (used = {st["advisor"]["used"]})')
    blocked = await pg.get_attribute('[data-action="consult"]', 'aria-disabled') == 'true' and 'התשובה שמורה' in await full(pg, '#why-consult')
    await pg.evaluate("() => { const b = document.querySelector('[data-action=\"consult\"]'); b.click(); b.click(); }")
    st = await state(pg); adv = await full(pg, '#lsAdvice')
    check(blocked and await pg.locator('#lsDlg[open]').count() == 0 and st['advisor']['used'] == 1 and all(x in adv for x in ('המצב', 'היתרון', 'הסיכון', 'מה חסר', 'חלופות')), f'{tag}: the same question is not sold twice (blocked, with the reason); the answer shows state, upside, risk, missing, options')
    # negotiation with stated odds
    meta = await full(pg, '[data-action="offer-3000"]')
    check('סיכוי' in meta and '%' in meta, f'{tag}: every offer states its odds before it is made ({meta[-60:]})')
    await pg.evaluate("() => { const b = document.querySelector('[data-action=\"offer-3000\"]'); b.click(); b.click(); }")
    await pg.wait_for_selector('#lsDlg[open]'); check('הסיכוי' in await text(pg, '#lsDlg'), f'{tag}: the offer confirmation repeats the odds')
    await confirm(pg, twice=True); await pg.wait_for_selector('#lsOffers', state='attached')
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
    nw = await pg.evaluate("async () => { const L = await import('./js/lifesim/index.js'); const st = L.storage.parse(localStorage.getItem('rr2-life:main')).state; return [L.money.fmt(L.netWorth(st)), L.money.fmt(L.netWorthBook(st)), L.netWorth(st) !== L.netWorthBook(st)]; }")
    worth = await text(pg, '#lsBizWorth')
    await pg.click('[data-tab="status"]'); await pg.wait_for_selector('#lsNetWorth')
    check(nw[2] and (await text(pg, '#lsNetWorth')).strip() == nw[0] and (await text(pg, '#lsNetWorthBook')).strip() == nw[1] and 'המספר הזהיר' in await text(pg, '#lsWorthNote') and 'בספרים' in worth and await pg.locator('#lsAssets li').count() == 1,
          f'{tag}: net worth shows the conservative value ({nw[0]}) and explains the book value ({nw[1]}); the shop shows what it would fetch today')
    await shot(pg, tag + '_15b_status_with_shop'); await pg.click('[data-tab="board"]')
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
        title = (await text(pg, '#lsStoryH')).strip(); label = await text(pg, '#lsStory button[data-choice]:not([aria-disabled="true"]) >> nth=0 >> b')
        choice = await btn.get_attribute('data-choice'); await btn.click(); await pg.wait_for_selector('#lsStoryAnswered')
        st = await state(pg)
        check(st['plan'].get('event') == {'id': cid, 'choice': choice}, f'{tag}: the answer is sent through state.plan.event ({cid} → {choice})')
        await shot(pg, tag + '_18_story_answered')
        n = await roll_until(pg, lambda s: 'event' not in s['plan'], 40)
        st = await state(pg); ev = (st['story'].get('last') or {}).get('events', [])
        check(n >= 0 and any(e.get('type') == 'answered' and e.get('id') == cid and e.get('choice') == choice for e in ev), f'{tag}: on pay day the story engine took the answer ({[e.get("type") for e in ev]})')
        if (await flow(pg)) != 'board-ready': await leave_any(pg)
        await pg.wait_for_selector('#lsStoryNotes [data-note="answer"]'); note = await text(pg, '#lsStoryNotes')
        check(title in note and 'הבחירה שלך: ' + label.strip() in note.replace('\n', ' ') , f'{tag}: after pay day "מה קרה" says which card was answered, the choice, and what it changed ({note[:90]!r})')
        await pg.locator('#lsStoryNotes').scroll_into_view_if_needed(); await shot(pg, tag + '_18b_story_result')
        jr = await pg.evaluate("JSON.parse(localStorage.getItem('rr2-life:log:main') || 'null')")
        await pg.reload(); await pg.wait_for_selector('#lsRoll')
        after = await text(pg, '#lsLast')
        check(jr and jr['seed'] == 7 and any(i['kind'] == 'answer' for i in jr['items']) and title in after and 'נשמר מלפני הטעינה' in after, f'{tag}: the story result survives a reload (journal of {len(jr["items"]) if jr else 0} entries under rr2-life:log:main)')
        await pg.click('#lsToJournal'); await pg.wait_for_selector('#lsJournal [data-note="answer"]')
        check(await pg.evaluate("document.activeElement && document.activeElement.id === 'stStoryH'") and title in await text(pg, '#lsJournal'), f'{tag}: "everything that happened" opens the story journal in the status screen')
        await pg.click('#lsToLife'); await pg.wait_for_selector('#lsSummary'); sm = await text(pg, '#lsSummary')
        check(all(x in sm for x in ('מאיפה התחלת', 'מה בנית', 'האנשים', 'משברים בדרך', 'רגעים מהדרך', 'בית ממעמד הביניים')) and title in sm, f'{tag}: the life summary shows where it started, what was built, the people, the crises and moments of the story')
        await shot(pg, tag + '_18c_life_summary'); await pg.click('#lsSumBack'); await pg.wait_for_selector('#lsRoll')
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
  const atShop = () => st.flow.state === 'scene-loading' && st.flow.cur.scene.id === 'shop';      // (a desk of schema 5 that is landed on first is left)
  for (let g = 0; g < 400 && !atShop(); g++) { const s = st.flow.state; d({ type: s === 'board-ready' ? 'roll' : s === 'rolling' ? 'skip' : s === 'landing' ? 'land' : s === 'scene-loading' ? 'leave' : s === 'confirm' ? 'cancel' : 'returned' }); }
  if (target === 'scene-loading') return out();
  d({ type: 'useLite' }); if (target === 'scene-active') return out();
  if (target === 'dialogue') { d({ type: 'talk' }); d({ type: 'ask', q: 'finance' }); return out(); }
  const p = d({ type: 'propose', kind: 'inspect', args: { what: 'books' } }).proposal; if (target === 'confirm') return out();
  d({ type: 'confirm', id: p.id }); return out();
}"""
async def sec_resume(b):
    ctx, pg = await new_page(b, DESK, name='resume')
    await pg.goto(BASE + 'life.html?ff=-lifesim'); await pg.wait_for_selector('#lsApp[data-screen="closed"]')
    SAFE = {'board-ready': 'board-ready', 'rolling': 'board-ready', 'moving': 'board-ready', 'landing': 'board-ready', 'returning': 'board-ready',
            'scene-loading': 'scene-active', 'scene-active': 'scene-active', 'dialogue': 'scene-active', 'confirm': 'scene-active', 'applying': 'scene-active'}
    for target, safe in SAFE.items():
        await pg.goto(BASE + 'life.html?ff=-lifesim'); await pg.wait_for_selector('#lsApp[data-screen="closed"]')
        m = await pg.evaluate(MAKE, target)
        ok = check(m['flow'] == target, f'resume: a save in state {target} was built')
        await pg.goto(LIFE); await pg.wait_for_selector('#lsRoll' if safe == 'board-ready' else '.ls-scene[data-scene="shop"] #lsDecBar')
        st = await state(pg); f = st['flow']['state']
        detail = ''
        if target in ('rolling', 'moving', 'landing', 'returning'):
            good = st['board']['turn'] == 1 and st['clock']['day'] == 5 and m['cur']['dice'] and st['board']['pos'] == (sum(m['cur']['dice']) % 24); detail = f'turn 1 with the same dice {m["cur"]["dice"]}'
        elif target == 'confirm': good = st['household']['cash'] == m['cash'] and st['clock']['day'] == m['day'] and st['flow']['cur']['pending'] is None; detail = 'the sheet is closed, nothing applied'
        elif target == 'applying': good = 80000 <= m['cash'] - st['household']['cash'] <= 110000 and st['clock']['day'] == m['day'] + 3 and 'books' in json.dumps(st['scenes']['list']['shop-1']); detail = 'the confirmed check was applied once'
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
    await pg.evaluate("() => { const d = document.querySelector('.ls-seed'); d.open = true; }"); await pg.fill('#opSeed', '7'); await pg.dispatch_event('#opSeed', 'change')   # a fixed life (set-up, not part of the keyboard path)
    await pg.wait_for_function("document.querySelector('.ls-seed summary').textContent.includes('7')")
    ok = await tab_to(pg, '[data-k="op-bg-poor"]'); ring = await pg.evaluate(RING); await pg.screenshot(path=SHOT + 'keys_focus_opening.png')
    await pg.keyboard.press('Enter'); await pg.wait_for_selector('[data-k="op-next"]')
    check(ok and ring, 'keys: a background is chosen with Tab + Enter, with a visible focus ring')
    check(await pg.evaluate("document.activeElement.id === 'lsH'"), 'keys: after a step the focus moves to the new heading')
    await tab_to(pg, '[data-k="op-next"]'); await pg.keyboard.press('Enter'); await pg.wait_for_selector('[data-k="op-start"]')
    await tab_to(pg, '[data-k="op-start"]'); await pg.keyboard.press('Enter'); await pg.wait_for_selector('#lsRoll')
    ok = await tab_to(pg, '#lsRoll'); ring = await pg.evaluate(RING)
    for n in range(80):
        if (await flow(pg)) == 'confirm':      # rules 5: a small choice of the turn — Escape gives it up, like any confirmation
            await pg.wait_for_selector('#lsDlg[open]'); await pg.keyboard.press('Escape'); await pg.wait_for_function("document.getElementById('lsApp').dataset.flow === 'board-ready'"); continue
        if (await flow(pg)) != 'board-ready':
            # merged tree: the shop is first "scene-loading" (its 3D view) and only then "scene-active" — it is recognised by the scene's id, not by the flow
            if (((await state(pg))['flow'].get('cur') or {}).get('scene') or {}).get('id') == 'shop': break
            await leave_any(pg); continue   # a desk scene (schema 5): not what this path is about
        if not await pg.evaluate("document.activeElement && document.activeElement.id === 'lsRoll'"): await tab_to(pg, '#lsRoll')
        await pg.keyboard.press('Enter')
    # the scene now loads its 3D view before it opens (scene-loading → sceneReady); it used to open in the same tick
    await pg.wait_for_function("document.getElementById('lsApp').dataset.flow === 'scene-active'")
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
    # (rules 5: the second turn of a new life is the college desk — the turn is counted when the desk is left)
    if st['flow']['state'] in ('scene-active', 'scene-loading'): await leave_any(pg); st = await state(pg)
    check(st['board']['turn'] == 2 and 'בלי רשת' in await text(pg, '#lsOffline'), 'recover: offline is announced and the game goes on (it is local)')
    await shot(pg, 'offline_banner'); await ctx.set_offline(False); await pg.wait_for_selector('#lsOffline', state='detached')
    # 5. the device refuses to store → the player is told, and can retry
    await pg.evaluate("() => { const o = Storage.prototype.setItem; window.__o = o; Storage.prototype.setItem = function (k, v) { if (k === 'rr2-life:main') throw new DOMException('full', 'QuotaExceededError'); return o.call(this, k, v); }; }")
    await pg.click('#lsRoll'); await pg.wait_for_selector('#lsSaveFail')
    check('לא נשמר' in await text(pg, '#lsSaved') and (await state(pg))['board']['turn'] == 2, 'recover: a failed save is shown at once (the stored game is still the last good one)')
    await shot(pg, 'save_failed_banner')
    await pg.evaluate("() => { Storage.prototype.setItem = window.__o; }"); await pg.click('[data-k="resave"]'); await pg.wait_for_selector('#lsSaveFail', state='detached')
    await leave_any(pg); check((await state(pg))['board']['turn'] == 3, 'recover: "save again" stores the game once the device allows it')
    # 6. the same life moves on in another tab → this tab stops saving
    pg2 = await ctx.new_page(); await pg2.goto(LIFE); await pg2.wait_for_selector('#lsRoll'); await pg2.click('#lsRoll'); await pg2.wait_for_function("document.getElementById('lsApp').dataset.flow !== 'rolling'"); await leave_any(pg2)      # (the fourth turn of a rules-5 life asks a small question: given up)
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
  const clip = [...root.querySelectorAll('.ls-centre, .ls-roll, .ls-actbtn, .ls-choice, .ls-tab, .ls-sectab, .ls-decbar, .ls-stats dd')].filter((e) => e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1).map((e) => e.className + ' ' + e.scrollWidth + '>' + e.clientWidth + ' / ' + e.scrollHeight + '>' + e.clientHeight);
  const tiny = [...root.querySelectorAll('*')].filter((e) => e.childNodes.length && [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()) && e.getBoundingClientRect().width && parseFloat(getComputedStyle(e).fontSize) < 12 && !e.closest('.sr') && !e.closest('.ls-pawn')).map((e) => e.className || e.tagName);
  return { over, small, out, clip, tiny: [...new Set(tiny)] };
}"""
async def sec_layout(b):
    ctx0, pg0 = await new_page(b, DESK, name='layout-seed')
    await opening(pg0, 7, 'middle'); await pg0.click('#lsRoll'); await pg0.wait_for_function("document.getElementById('lsApp').dataset.flow === 'board-ready'")
    board_save = await pg0.evaluate(f"localStorage.getItem('{KEY}')")
    await roll_until(pg0, in_scene); await act(pg0, 'talk'); await pg0.click('[data-ask="finance"]'); await pg0.click('#lsDlgClose')
    await act(pg0, 'inspect-look'); await pg0.wait_for_selector('#lsResult')
    scene_save = await pg0.evaluate(f"localStorage.getItem('{KEY}')"); await ctx0.close()
    meta = None
    for name, vp in (('360', P360), ('390', P390), ('844x390', LAND), ('1280', DESK)):
        ctx, pg = await new_page(b, vp, name='layout-' + name); bad = []; shots = [0]
        async def measure(screen):
            shots[0] += 1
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
        for t in ('status', 'plan', 'ledger', 'advisor'):
            await pg.click(f'[data-tab="{t}"]'); await pg.wait_for_selector('#lsH'); await measure(t)
        await pg.click('[data-help="money"]'); await pg.wait_for_selector('#lsHelpBody'); await measure('help')
        await pg.click('[data-tab="status"]'); await pg.click('#lsToLife'); await pg.wait_for_selector('#lsSummary'); await measure('summary')
        await pg.evaluate("(s) => localStorage.setItem('rr2-life:main', s)", scene_save); await pg.goto(LIFE); await pg.wait_for_selector('.ls-scene[data-scene="shop"] #lsDecBar'); await measure('scene')
        if await pg.locator('#lsSecBar').is_visible():
            for sc in ('check', 'offer', 'decide'):
                await pg.click(f'[data-sec="{sc}"]'); await measure('scene_' + sc)
        bar = await pg.evaluate("() => { const r = document.getElementById('lsDecBar').getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight + 1; }")
        if not bar: bad.append('scene: the decision bar is not on screen')
        await act(pg, 'talk'); await pg.wait_for_selector('#lsDialogue'); await measure('dialogue'); await pg.click('#lsDlgClose')
        await act(pg, 'inspect-books'); await pg.wait_for_selector('#lsDlg[open]'); await measure('confirm')
        fits = await pg.evaluate("() => { const r = document.getElementById('lsDlg').getBoundingClientRect(), y = document.getElementById('lsYes').getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight + 1 && r.left >= 0 && r.right <= innerWidth + 1 && (y.bottom <= innerHeight || document.getElementById('lsDlg').scrollHeight > document.getElementById('lsDlg').clientHeight); }")
        if not fits: bad.append('confirm: the sheet does not fit the screen')
        await pg.click('#lsNo'); await fixture(pg, kind='insult', seed=11); await pg.goto(LIFE); await pg.wait_for_selector('#lsDecBar'); await sec(pg, 'offer'); await measure('insult')
        await fixture(pg, kind='ended', seed=5); await pg.goto(LIFE); await pg.wait_for_selector('#lsSummary[data-ended="1"]'); await measure('ended')
        await pg.click('#lsEndUpgrade'); await pg.wait_for_selector('#lsDlg[open]'); await measure('upgrade_confirm'); await pg.click('#lsYes'); await pg.wait_for_selector('#lsRoll'); await measure('board_arrangement')
        await pg.click('#lsToArr'); await pg.wait_for_selector('#lsRecovery'); await measure('recovery')
        await fixture(pg, kind='job', energy0=True); await pg.goto(LIFE); await pg.wait_for_selector('#lsRoll'); await pg.click('[data-tab="plan"]'); await pg.wait_for_selector('#lsDrop'); await measure('plan_job')
        check(not bad, f'layout {name}: no overflow, no clipped control, targets ≥ 44 px, text ≥ 12 px on {shots[0]} screens' + (' — ' + ' | '.join(bad[:6]) if bad else ''))
        await ctx.close()
    check(meta and 'user-scalable' not in meta and 'maximum-scale' not in meta, f'layout: zoom is not disabled (viewport: {meta})')

# ---------------------------------------------------------------- axe
AXE_RUN = """async () => { const r = await axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa','best-practice'] }, resultTypes: ['violations'] });
  return r.violations.map(v => ({ id: v.id, impact: v.impact, nodes: v.nodes.slice(0, 3).map(n => n.target.join(' ') + ' :: ' + (n.failureSummary || '').split('\\n').slice(1, 2).join(' ').slice(0, 140)) })); }"""
async def sec_axe(b):
    if not os.path.exists(AXE): log('N/A axe: tests/vendor/axe-core/axe.min.js not found'); return
    for name, vp, scheme in (('desk_light', DESK, 'light'), ('phone_dark', P390, 'dark')):
        ctx, pg = await new_page(b, vp, scheme=scheme, name='axe-' + name); allv = []; n_axe = [0]
        async def run(screen):
            n_axe[0] += 1
            await pg.evaluate("document.fonts.ready"); await pg.add_script_tag(path=AXE) if not await pg.evaluate("typeof axe !== 'undefined'") else None
            v = await pg.evaluate(AXE_RUN); ser = [x for x in v if x['impact'] in ('critical', 'serious')]; mod = [x['id'] for x in v if x['impact'] not in ('critical', 'serious')]
            for x in ser: allv.append(f'{screen}: {x["id"]} {x["nodes"][:2]}')
            log(f'  axe {name} {screen}: serious/critical {len(ser)}, other {mod}')
        await pg.goto(LIFE); await pg.wait_for_selector('[data-k="op-roll"]'); await run('opening1')
        await pg.click('.ls-seed summary'); await pg.fill('#opSeed', '7'); await pg.press('#opSeed', 'Enter')   # a fixed life: the same squares, the same offer
        await pg.click('[data-k="op-bg-poor"]'); await pg.wait_for_selector('[data-k="op-next"]'); await run('opening2')
        await pg.click('[data-k="op-next"]'); await pg.wait_for_selector('[data-k="op-start"]'); await run('opening3')
        await pg.click('[data-k="op-start"]'); await pg.wait_for_selector('#lsRoll'); await roll_until(pg, lambda q: q['board']['turn'] >= 1 and q['flow']['state'] == 'board-ready'); await run('board')
        if scheme == 'dark': await shot(pg, 'dark_board')
        for t in ('status', 'plan', 'ledger', 'advisor'):
            await pg.click(f'[data-tab="{t}"]'); await pg.wait_for_selector('#lsH'); await run(t)
            if t in ('status', 'advisor'): await shot(pg, f'{name}_{t}')
        await pg.click('[data-help="goals"]'); await pg.wait_for_selector('#lsHelpBody'); await run('help')
        await pg.click('[data-tab="status"]'); await pg.click('#lsToLife'); await pg.wait_for_selector('#lsSummary'); await run('summary')
        await pg.click('[data-tab="board"]'); await roll_until(pg, in_scene); await pg.wait_for_selector('.ls-scene[data-scene="shop"]'); await run('scene')
        await sec(pg, 'offer'); await run('scene_offer'); await sec(pg, 'decide'); await run('scene_decide')
        if scheme == 'dark': await shot(pg, 'dark_scene')
        await act(pg, 'talk'); await pg.click('[data-ask="revenue"]'); await pg.wait_for_selector('#lsAnswer'); await run('dialogue'); await pg.click('#lsDlgClose')
        await act(pg, 'inspect-lease'); await pg.wait_for_selector('#lsDlg[open]'); await run('confirm')
        if scheme == 'dark': await shot(pg, 'dark_confirm')
        await pg.click('#lsNo'); await fixture(pg, kind='ended', seed=5); await pg.goto(LIFE); await pg.wait_for_selector('#lsSummary[data-ended="1"]'); await run('ended'); await shot(pg, f'{name}_ended')
        await pg.click('#lsEndUpgrade'); await pg.click('#lsYes'); await pg.wait_for_selector('#lsRoll'); await pg.click('#lsToArr'); await pg.wait_for_selector('#lsRecovery'); await run('recovery'); await shot(pg, f'{name}_recovery')
        await fixture(pg, kind='insult', seed=11); await pg.goto(LIFE); await pg.wait_for_selector('#lsDecBar'); await sec(pg, 'offer'); await run('insult')
        check(not allv, f'axe {name}: 0 critical / serious violations on {n_axe[0]} screens' + (' — ' + ' | '.join(allv[:5]) if allv else ''))
        await ctx.close()

# ---------------------------------------------------------------- motion: the dice and the pawn are pictures of a decided turn
async def sec_motion(b):
    ctx, pg = await new_page(b, DESK, reduced='no-preference', name='motion')
    await opening(pg, 7, 'middle')
    await pg.evaluate("() => { const b = document.getElementById('lsRoll'); b.click(); b.click(); }")
    f = await flow(pg); st = await state(pg)
    check(f == 'rolling' and st['flow']['state'] == 'rolling' and st['flow']['cur']['id'] == 't1' and await pg.locator('.ls-die.rolling').count() == 2, 'motion: the dice roll on screen; the turn was drawn and saved before the animation')
    await pg.screenshot(path=SHOT + 'motion_rolling.png')
    await pg.wait_for_function("document.getElementById('lsApp').dataset.flow === 'moving'"); await pg.screenshot(path=SHOT + 'motion_moving.png')
    await pg.wait_for_function("document.getElementById('lsApp').dataset.flow === 'board-ready'")
    st2 = await state(pg)
    check(st2['board']['turn'] == 1 and st2['clock']['day'] == 5 and st2['board']['pos'] == sum(st['flow']['cur']['dice']) % 24, 'motion: the double click rolled once — one turn, 5 days, the square of the dice')
    await pg.click('#lsRoll'); await pg.wait_for_selector('#lsRoll[data-skip]'); dice = (await state(pg))['flow']['cur']['dice']
    await pg.evaluate("() => { const b = document.getElementById('lsRoll'); b.click(); b.click(); }"); st3 = await state(pg)
    check((await flow(pg)) in ('board-ready', 'scene-active') and st3['board']['pos'] == (st2['board']['pos'] + sum(dice)) % 24 and st3['clock']['day'] == 10, 'motion: a tap during the animation skips the picture only — the same dice, the same square, one turn')
    await ctx.close()
    ctx, pg = await new_page(b, DESK, reduced='reduce', name='motion-reduced')
    await opening(pg, 7, 'middle'); await pg.click('#lsRoll')
    check((await flow(pg)) == 'board-ready' and (await state(pg))['board']['turn'] == 1 and await pg.locator('.ls-die.rolling').count() == 0, 'motion: with reduced motion the turn completes at once, with no dice or pawn animation')
    await ctx.close()

# ---------------------------------------------------------------- fixtures built by the engine itself, in the page
FIX = """async (want) => {
  const L = await import('./js/lifesim/index.js'), G = L.game;
  const play = (st, stop, max = 4000) => { for (let g = 0; g < max && !stop(st); g++) { const s = st.flow.state;
    const a = s === 'board-ready' ? { type: 'roll' } : s === 'rolling' || s === 'moving' ? { type: 'skip' } : s === 'landing' ? { type: 'land' } : s === 'scene-loading' ? { type: 'useLite' } : s === 'scene-active' ? { type: 'leave' } : s === 'confirm' ? { type: 'cancel' } : { type: 'returned' };
    const r = G.dispatch(st, a); if (!r.ok) throw new Error(a.type + ' → ' + r.reason); } return stop(st); };
  const put = (st, extra = {}) => { localStorage.clear(); localStorage.setItem('rr2-life:main', L.storage.serialize(st)); return { seed: st.seed, month: st.month, rules: st.rules, status: st.status, quota: st.advisor.quota, granted: st.advisor.granted, ...extra }; };
  if (want.kind === 'ended') { const st = L.generateOpening(want.seed, { bg: 'poor', rules: 1 }); for (let m = 0; st.status === 'active' && m < 80; m++) L.tick(st, { lifestyle: 'comfortable' }); return put(st); }
  if (want.kind === 'quiet') {                       // rules 6 (or 5): played by hand to the first quiet stretch of the board (the story is left out while it is built, so no card waits)
    const st = L.generateOpening(want.seed, { bg: 'middle', rules: want.rules || 6 }), E = { hooks: {} };
    for (let g = 0; g < 300 && !(st.board.turn >= 7 && G.quietStretch(st).ok); g++) { for (const t of ['roll', 'skip', 'land']) G.dispatch(st, { type: t }, E);
      for (let k = 0; k < 6 && st.flow.state !== 'board-ready'; k++) { const s = st.flow.state; G.dispatch(st, { type: s === 'confirm' ? 'cancel' : s === 'returning' ? 'returned' : 'leave' }, E); } }
    return put(st, { quiet: G.quietStretch(st).ok, day: st.clock.day, turn: st.board.turn, turns: G.quietStretch(st).turns });
  }
  if (want.kind === 'rules2') return put(L.generateOpening(7, { bg: 'middle', rules: 2 }));
  if (want.kind === 'insult') {                      // a shop where the next offer on the list is an insult, and what this owner will do with it
    const st = L.generateOpening(want.seed, { bg: 'rich' }); play(st, (s) => s.flow.state === 'scene-active' && s.flow.cur.scene.id === 'shop', 600);      // (a desk on the way is left)
    for (let k = 0; k < 6; k++) {
      const v = G.sceneView(st), ins = v.actions.find((a) => a.insult && a.state !== 'blocked');
      if (ins) { const inst = st.scenes.list[v.instance]; return put(st, { action: ins.id, risk: ins.risk, fate: L.shopScene.insultFate(inst, inst.offers.length + 1), below: L.money.fmt(v.numbers.insultBelow), price: v.numbers.price }); }
      const offs = v.actions.filter((a) => a.type === 'offer' && a.state !== 'blocked'), o = offs[offs.length - 1];
      const p = G.dispatch(st, { type: 'propose', kind: 'offer', args: o.args }); G.dispatch(st, { type: 'confirm', id: p.proposal.id }); G.dispatch(st, { type: 'apply' });
    }
    throw new Error('no insult offer for seed ' + want.seed);
  }
  if (want.kind === 'job') {                         // hired, with enough tenure for the bank; the first milestone was granted on the way
    const st = L.generateOpening(7, { bg: 'middle' });
    play(st, (s) => { if (!s.job && !s.plan.apply && s.flow.state === 'board-ready') G.dispatch(s, { type: 'plan', choice: { apply: 'service' } }); return !!s.job && s.flow.state === 'board-ready' && L.loanOffer(s, 500000, 12).ok; });
    if (want.energy0) st.time.energy = 0;
    return put(st, { offer: L.loanOffer(st, 500000, 12), pay: L.money.fmt(L.loanOffer(st, 500000, 12).payment), housing: st.household.housing.kind });
  }
  throw new Error('unknown fixture');
}"""
async def fixture(pg, **want):
    await pg.goto(BASE + 'life.html?ff=-lifesim'); await pg.wait_for_selector('#lsApp[data-screen="closed"]')
    return await pg.evaluate(FIX, want)

# ---------------------------------------------------------------- the player's form (m / f / n) is chosen at the opening
async def sec_gender(b):
    ctx, pg = await new_page(b, P390, name='gender')
    await pg.goto(LIFE); await pg.wait_for_selector('[data-k="op-roll"]')
    lead = await text(pg, '.ls-lead')
    check(await pg.get_attribute('[data-gender="n"]', 'aria-pressed') == 'true' and 'גיל 18' in lead and 'אתה' not in lead and await pg.locator('[data-gender]').count() == 3, 'gender: the opening offers three forms and starts neutral (no "אתה")')
    await pg.click('[data-gender="f"]'); await pg.wait_for_function("document.querySelector('[data-gender=\"f\"]').getAttribute('aria-pressed') === 'true'")
    check('את בת 18' in await text(pg, '.ls-lead'), 'gender: choosing the feminine form changes the text at once')
    await shot(pg, 'gender_opening_f')
    await pg.click('.ls-seed summary'); await pg.fill('#opSeed', '7'); await pg.press('#opSeed', 'Enter'); await pg.click('[data-k="op-bg-middle"]'); await pg.wait_for_selector('[data-k="op-next"]')
    check('מי את' in await text(pg, '#opMeH'), 'gender: the second step speaks in the chosen form')
    await pg.click('[data-k="op-next"]'); await pg.click('[data-k="op-start"]'); await pg.wait_for_selector('#lsRoll')
    st = await state(pg); same = await pg.evaluate("async () => { const L = await import('./js/lifesim/index.js'); const a = L.generateOpening(7, { bg: 'middle', gender: 'f' }), b = L.storage.parse(localStorage.getItem('rr2-life:main')).state; return JSON.stringify(a.person) === JSON.stringify(b.person) && a.household.cash === b.household.cash; }")
    check(st['person']['gender'] == 'f' and same, 'gender: the life starts through generateOpening(seed, {gender}) — state.person.gender is "f"')
    await ctx.close()
    ctx, pg = await new_page(b, P390, name='gender-n'); await opening(pg, 7, 'middle')
    st = await state(pg); body = await full(pg, '#lsApp')
    for t in ('status', 'plan', 'advisor'):
        await pg.click(f'[data-tab="{t}"]'); await pg.wait_for_selector('#lsH'); body += await full(pg, '#lsMain')
    import re; bad = [w for w in ('אתה', 'זרוק', 'נסה', 'טען', 'בחר', 'לחץ', 'תבקש', 'תראה') if re.search('(^|[^א-ת])' + w + '([^א-ת]|$)', body)]
    check(st['person']['gender'] == 'n' and not bad, f'gender: a life that did not choose is neutral, and the board, status, plan and advisor screens carry no masculine imperative or "אתה" ({bad})')
    await ctx.close()

# ---------------------------------------------------------------- the chapter: what is counted and what is missing
async def sec_chapter(b):
    ctx, pg = await new_page(b, P390, name='chapter'); await opening(pg, 7, 'middle')
    ch = await pg.evaluate("async () => { const L = await import('./js/lifesim/index.js'); return L.chapterStatus(L.storage.parse(localStorage.getItem('rr2-life:main')).state); }")
    line = await text(pg, '#lsChLine'); near = await text(pg, '#lsGoal')
    # (rules 5: six goals, five needed — the sixth is the goal of own decisions, which cannot be the one that is skipped)
    check(ch['total'] == 6 and ch['need'] == 5 and f'{len(ch["done"])} מתוך {ch["total"]}' in line and f'מושלם ב־{ch["need"]}' in line and ch['rows'][0]['text'] in near and ch['rows'][0]['progress'] in near, f'chapter: the board says how many goals hold, that 5 of 6 open the chapter, and the nearest goal with its numbers ({line.strip()!r})')
    await pg.click('#lsToGoals'); await pg.wait_for_selector('#lsGoalRows')
    check(await pg.evaluate("document.activeElement && document.activeElement.id === 'stGoalH'") and 'מה נספר ומה חסר' in await text(pg, '#stGoalH'), 'chapter: "מה נספר ומה חסר" opens the chapter panel with the focus on its heading')
    rows = await pg.locator('#lsGoalRows > li').count(); tracks = await pg.evaluate("[...document.querySelectorAll('#lsTracks li')].map(e => e.dataset.track)")
    body = await full(pg, '#lsChapter')
    check(rows == 6 and tracks == ['career', 'business', 'assets', 'stability'] and (await text(pg, '#lsChRule')).strip() == ch['rule'] and '5 מתוך 6' in ch['rule'] and 'החלטות משלך' in ch['rule'], f'chapter: six rows, the four tracks {tracks}, and the rule of chapterStatus() ("5 מתוך 6", and the goal that cannot be skipped)')
    check(all(r['text'] in body and r['progress'] in body and r['counts'] in body for r in ch['rows']) and 'נספר כל עוד זה מתקיים' in body and 'מה שהושג נשאר' in body and 'חסרים עוד 5' in await text(pg, '#lsChState') and body.count('בלי היעד הזה הפרק לא מושלם') >= 1, 'chapter: every row shows its text, its numbers, exactly what is counted, whether it must keep holding, and which goal the chapter cannot be completed without')
    await pg.locator('#lsChapter').scroll_into_view_if_needed(); await pg.click('#lsGoalRows > li >> nth=1 >> summary'); await shot(pg, 'chapter_panel')
    await ctx.close()

# ---------------------------------------------------------------- the review of work/life-globe: everything follows the chapter being played
# A life built IN THE PAGE by the real engine and stopped in chapter 3 (the same way tests/lifesim_globe_e2e.py builds one).
WORLD3 = """async (opt) => {
  const L = await import('./js/lifesim/index.js'), G = L.game, P = L.property;
  const st = L.generateOpening(opt.seed || 7, { bg: 'rich' });
  const give = (a) => { L.ledger.post(st, 'm' + st.month + ':test:gift:' + (st.ledger.seq + 1), 'test', 'test capital', [['A:cash', a], ['I:other', -a]]); st.household.cash += a; };
  const month = (n = 1) => { for (let i = 0; i < n; i++) { const c = L.POLICIES.steady(st); if (c.apply) st.plan.apply = c.apply; st.plan.plan = { extra: 0, study: 0, side: 0, people: 1 }; G.advance(st, 30, { hooks: {} }); } };
  give(90000000); month(8); G.advance(st, 10, { hooks: {} });
  let o = P.genOffer(st, 'storage', 1); P.buy(st, o, { manage: 'agent', checked: true }); L.invest.buyFund(st, 2000000);
  for (let i = 0; i < 40 && st.world.chapter < 3; i++) month(1);
  if (opt.desk) { const pos = L.BOARD.ring.indexOf(opt.desk), type = L.BOARD.ring[pos];
    st.flow = { state: 'landing', cur: { id: 't' + (st.board.turn + 1), kind: 'turn', dice: [1, 1], steps: 2, from: st.board.pos, to: pos, lap: false, type, level: L.BOARD.types[type].level, detail: 0, timed: false, moved: false, applied: null, time: null, scene: null, dialogue: false, pending: null, last: null } };
    const r = G.dispatch(st, { type: 'land' }, { hooks: {} }); if (!r.ok) return { ok: false, why: 'land ' + r.reason }; if (st.flow.state === 'scene-loading') G.dispatch(st, { type: 'useLite' }); }
  const r = L.storage.save(localStorage, 'main', st), g = G.currentChapter(st), wv = L.world.worldView(st);
  return { ok: r.ok, problems: L.problems(st), chapter: st.world.chapter, rules: st.rules, done: g.done.length, total: g.total, need: g.need, name: g.name, rows: g.rows.map((x) => ({ id: x.id, text: x.text, progress: x.progress, done: x.done })), rule: g.rule,
    globe: { done: wv.goals.done.length, total: wv.goals.total }, eur: wv.market.eurText, eurPpm: wv.market.eurPpm, flow: st.flow.state, sheet: opt.desk ? G.sceneView(st).sheet : null,
    il: wv.countries.find((c) => c.id === 'il').chapters, ilPlanned: wv.countries.find((c) => c.id === 'il').chaptersPlanned }; }"""
ANSWER = """async () => { const L = await import('./js/lifesim/index.js'); const st = L.storage.load(localStorage, 'main').state; const a = Object.values(st.advisor.answered).filter((x) => x.topic === 'board').pop(); return a ? a.answer.upside : null; }"""
JOURNAL = """async () => {
  const L = await import('./js/lifesim/index.js'), J = await import('./js/lifesim/ui/journal.js'), G = L.game;
  const st = L.generateOpening(5, { bg: 'middle' }), out = [];
  for (let m = 0; m < 80 && st.world.chapter < 2; m++) { const before = J.snap(st); const c = L.POLICIES.steady(st); if (c.apply) st.plan.apply = c.apply; st.plan.plan = { extra: 0, study: 0, side: 0, people: 1 }; G.advance(st, 30, { hooks: {} }); for (const n of J.notes(before, st)) if (n.kind === 'mile' && n.chapter) out.push([n.chapter, n.what, n.title]); }
  // chapter 2 → 3: the same pictures, with the move made by the engine's own step
  const before = J.snap(st), w = st.world; w.goals[2].completed = st.month; w.chapter = 3; w.opened[3] = st.month; w.goals[3] = { done: {}, lost: {}, c: { second: 0, abroad: 0, sources: 0, lead: 0, clean: 0, biz: 0, strong: 0 }, base: { nw: L.netWorth(st), m: st.month }, completed: null }; w.countries.push('pt');
  for (const n of J.notes(before, st)) if (n.kind === 'mile' && n.chapter) out.push([n.chapter, n.what, n.title]);
  return { out, problems: L.problems(st) }; }"""
async def sec_world3(b):
    ctx, pg = await new_page(b, P390, name='world3'); await pg.goto(LIFE); await pg.wait_for_selector('#lsApp[data-ready="1"]')
    m = await pg.evaluate(WORLD3, {'seed': 7})
    check(m['ok'] and not m['problems'] and m['chapter'] == 3 and m['total'] == 7 and m['need'] == 6 and m['rules'] == RULES_NOW, f'world3: a life built by the engine stands in chapter 3 with {m["done"]} of {m["total"]} goals (needs {m["need"]})')
    await pg.goto(LIFE); await pg.wait_for_selector('#lsRoll')
    # the board
    num = await pg.get_attribute('#lsChNum', 'data-chapter'); dn = await pg.get_attribute('#lsChDone', 'data-done'); tot = await pg.get_attribute('#lsChDone', 'data-total'); line = await text(pg, '#lsChLine'); near = await text(pg, '#lsNear')
    miss = [r for r in m['rows'] if not r['done']]
    check(num == '3' and dn == str(m['done']) and tot == '7' and 'מעבר לים' in line and f'נפתח ב־{m["need"]}' in line, f'world3: the board\'s goal panel is about chapter 3 — its name, {m["done"]} of 7, and that {m["need"]} open the next chapter ({line.strip()!r})')
    check(bool(miss) and miss[0]['text'] in near and miss[0]['progress'] in near and await pg.get_attribute('#lsNear', 'data-goal') == miss[0]['id'], f'world3: the nearest goal on the board is the first missing goal of chapter 3 ({miss[0]["id"] if miss else None})')
    await shot(pg, 'world3_01_board')
    # the status screen
    await pg.click('#lsToGoals'); await pg.wait_for_selector('#lsGoalRows')
    rows = await pg.evaluate("[...document.querySelectorAll('#lsGoalRows > li')].map(e => [e.dataset.goal, e.classList.contains('done')])"); body = await full(pg, '#lsChapter')
    check(await pg.get_attribute('#stGoalH', 'data-chapter') == '3' and rows == [[r['id'], r['done']] for r in m['rows']] and (await text(pg, '#lsChRule')).strip() == m['rule'] and all(r['text'] in body and r['progress'] in body for r in m['rows']), 'world3: the status screen lists the seven goals of chapter 3 with their numbers and its rule (6 of 7)')
    check('פרק 1' in await text(pg, '#lsChEarlier') and 'פרק 2' in await text(pg, '#lsChEarlier') and 'הפרק הבא נפתח כשמתקיימים' in await text(pg, '#lsChState'), 'world3: … names the chapters already completed, and says what opens the next one')
    creep = await text(pg, '#lsCreep') if await pg.locator('#lsCreep').count() else ''
    check('המחיה מתייקרת עם ההכנסה' in creep and '65%' in creep and '75%' in creep and 'חסכונית' in creep, 'world3: the status screen states the rule of the lifestyle that grows with the income (65 % / 75 % above the line; frugal: the table)')
    await shot(pg, 'world3_02_status')
    # the advisor
    await pg.click('[data-tab="advisor"]'); await pg.wait_for_selector('#lsTopics'); used0 = (await state(pg))['advisor']['used']
    ms = await pg.evaluate("[...document.querySelectorAll('#lsMilestones li')].map(e => [e.dataset.ms, e.dataset.granted])")
    await pg.click('[data-topic="board"]'); await confirm(pg); await pg.wait_for_selector('#lsBoardAnswer'); ans = await text(pg, '#lsBoardAnswer'); up = await pg.evaluate(ANSWER)
    check((await state(pg))['advisor']['used'] == used0 + 1 and 'פרק 3' in ans and f'{m["done"]} מתוך 7' in ans and 'כל יעדי הפרק מתקיימים' not in ans and miss[0]['text'] in ans and up in ans, f'world3: the advisor\'s board answer is about chapter 3: {m["done"]} of 7 and the nearest missing goal (it used to say every goal holds)')
    check(['chapter-2', '1'] in ms and ['chapter-3', '0'] in ms, f'world3: the milestones list a question for every chapter completed ({[x for x in ms if x[0].startswith("chapter")]})')
    await shot(pg, 'world3_03_advisor')
    # the globe
    await pg.click('[data-tab="globe"]'); await pg.wait_for_selector('#lsGlobe'); prog = await text(pg, '#glChProg')
    check(await pg.get_attribute('#lsGlobe', 'data-chapter') == '3' and f'{m["globe"]["done"]} מתוך {m["globe"]["total"]}' in prog and m['globe']['done'] == m['done'] and str(m['need']) in prog, f'world3: the globe says the same — chapter 3, {m["done"]} of 7 ({prog.strip()!r})')
    await pg.click('#glModeList'); await pg.wait_for_selector('#lsGlobe[data-mode="list"]')
    eur = await text(pg, '[data-f="t-eur"]'); here = await text(pg, '.gl-card[data-country="il"] [data-f="chapters-here"]')
    import re as _re
    check(_re.search(r'₪\d\.\d\d', eur) is not None and m['eur'] in eur, f'world3: the euro rate is shown with agorot ({eur.strip()!r})')
    check('פרקים שמתרחשים כאן: 1, 2, 4, 5, 6, 7, 9, 11 ·' in here, f'world3: Israel\'s card lists chapters 1, 2, 4, 5, 6, 7, 9, 11 as happening ({here.strip()[:90]!r})')
    await shot(pg, 'world3_04_globe_list')
    # the summary
    await pg.click('[data-tab="status"]'); await pg.wait_for_selector('#lsChapter')
    sm = await pg.evaluate("async () => { const L = await import('./js/lifesim/index.js'); const st = L.storage.load(localStorage, 'main').state; return L.game.playedChapters(st).map((c) => [c.chapter, c.done.length, c.total]); }")
    opened = await pg.locator('#lsToLife').count() == 1
    if opened: await pg.click('#lsToLife')
    if opened:
        await pg.wait_for_selector('#lsSummary'); got = await pg.evaluate("[...document.querySelectorAll('[data-sum-chapter]')].map(e => [Number(e.dataset.sumChapter), Number(e.dataset.done), Number(e.dataset.total)])")
        check(got == sm and [x[0] for x in got] == [1, 2, 3], f'world3: the summary lists every chapter that was played with its own count ({got})'); await shot(pg, 'world3_05_summary')
    else: check(False, 'world3: no way to the summary screen was found')
    await ctx.close()
    # the journal: a line for every chapter completed and opened
    ctx, pg = await new_page(b, P390, name='world3-journal'); await pg.goto(LIFE); await pg.wait_for_selector('#lsApp[data-ready="1"]')
    j = await pg.evaluate(JOURNAL); kinds = [(x[0], x[1]) for x in j['out']]
    check((1, 'done') in kinds and (2, 'opened') in kinds and (2, 'done') in kinds and (3, 'opened') in kinds and len(kinds) == 4 and 'מעבר לים' in [x[2] for x in j['out'] if x[0] == 3][0], f'world3: the journal writes a line when chapter 1 is completed, chapter 2 opened, chapter 2 completed and chapter 3 opened — each once ({kinds})')
    await ctx.close()
    # a desk scene has its own sheet header
    for desk, own, never in (('college', ['שכר הלימוד כולו', 'דמי הרשמה'], 'מלגה'), ('realty', ['המחיר המבוקש', 'היום בלבד'], 'הורדה במחיר'), ('bank', ['מחיר יחידה היום', 'יום החיובים'], 'קנייה ומכירה')):
        ctx, pg = await new_page(b, P390, name='desk-' + desk); await pg.goto(LIFE); await pg.wait_for_selector('#lsApp[data-ready="1"]')
        m = await pg.evaluate(WORLD3, {'seed': 7, 'desk': desk})
        if not (m.get('ok') and m['flow'] in ('scene-active', 'dialogue')): check(False, f'desk ({desk}): the scene did not open ({m.get("why") or m.get("flow")})'); await ctx.close(); continue
        await pg.goto(LIFE); await pg.wait_for_selector('#lsDecBar'); key = await text(pg, '.ls-keyline'); cap = await text(pg, '#lsDecBar .ls-decbar-p small'); head = await full(pg, '#lsSec-offer'); tabt = await full(pg, '.ls-sectab[data-sec="offer"]')
        check(await pg.get_attribute('.ls-scene', 'data-sheet') == 'desk' and all(x in key for x in own) and 'תוקף ההצעה' not in key and 'המחיר עכשיו' not in key and 'בחשבון שלך' in key and all(x in key for x in m['sheet']['keyline']), f'desk ({desk}): the header line is the desk\'s own — no "המחיר עכשיו / תוקף ההצעה" ({key.strip()[:80]!r})')
        check(cap.strip() == m['sheet']['priceLabel'] and head.strip() == never and never in tabt and 'להתמקח' not in head + tabt and 'הצעה נגדית' not in await full(pg, '[data-section="offer"]'), f'desk ({desk}): the price caption is "{cap.strip()}", the section is "{never}" — not "להתמקח", and nothing about counter-offers')
        await shot(pg, f'world3_desk_{desk}')
        await ctx.close()
    # the shop keeps its own header
    ctx, pg = await new_page(b, P390, name='desk-shop'); await fixture(pg, kind='insult', seed=11); await pg.goto(LIFE); await pg.wait_for_selector('#lsDecBar')
    check('המחיר עכשיו' in await text(pg, '.ls-keyline') and 'תוקף ההצעה' in await text(pg, '.ls-keyline') and await pg.get_attribute('.ls-scene', 'data-sheet') is None and (await full(pg, '#lsSec-offer')).strip() == 'להתמקח', 'desk: the shop scene is left exactly as it was')
    await ctx.close()

# ---------------------------------------------------------------- bargaining: the insult rule, the risk, ended and hardened talks
async def sec_insult(b):
    for seed, want in ((11, 'end'), (15, 'harden')):      # (seeds whose owner answers that way on the day a rules-5 life reaches the street)
        ctx, pg = await new_page(b, P390, name='insult-' + want)
        fx = await fixture(pg, kind='insult', seed=seed)
        await pg.goto(LIFE); await pg.wait_for_selector('#lsDecBar'); await sec(pg, 'offer')
        rule = await text(pg, '#lsInsultRule'); a = fx['action']
        check(fx['fate'] == want and fx['below'] in rule and '25%' in rule and '50%' in rule, f'insult ({want}): the bargaining section states the insult line ({fx["below"]}) and the rule 25 % / 50 % before any offer')
        check(await pg.get_attribute(f'[data-action="{a}"]', 'data-insult') == '1' and 'הצעה מעליבה' in await text(pg, f'[data-action="{a}"]') and fx['risk'] in await text(pg, f'#risk-{a}'), f'insult ({want}): the offer under the line is marked and carries the engine\'s risk text')
        await shot(pg, f'insult_{want}_01_offer_list')
        await pg.click(f'[data-action="{a}"]'); await pg.wait_for_selector('#lsDlg[open]'); dl = await text(pg, '#lsDlg')
        check(await pg.locator('#lsDlgRisk').count() == 1 and 'הצעה מעליבה' in dl and 'להציע בכל זאת' in await text(pg, '#lsYes') and fx['risk'] in dl, f'insult ({want}): the confirmation sheet repeats the risk and asks "to offer anyway"')
        await shot(pg, f'insult_{want}_02_confirm')
        await confirm(pg); await pg.wait_for_selector('#lsResult')
        st = await state(pg); inst = st['scenes']['list']['shop-1']; last = inst['offers'][-1]
        await sec(pg, 'offer'); await pg.wait_for_selector('#lsOffers')
        if want == 'end':
            ok = await pg.locator('#lsTalksEnded').count() == 1 and 'נגמר' in await text(pg, '#lsTalksEnded') and await pg.locator('#lsOffers li[data-ended="1"]').count() == 1 and await pg.locator('#lsInsultRule').count() == 0
            blocked = await pg.evaluate("[...document.querySelectorAll('[data-action^=\"offer-\"]')].every(e => e.getAttribute('aria-disabled') === 'true')")
            check(ok and blocked and inst['talks'].get('ended') and 'ls-warn' in (await pg.get_attribute('#lsMood', 'class') or ''), f'insult (end): the talks ended — said in the section, on the offer, in the owner\'s mood; every further offer is blocked with its reason (price stays {inst["price"]})')
            await sec(pg, 'decide'); check(await pg.locator('[data-action="decline"]:not([aria-disabled])').count() == 1 and await pg.locator('#lsBarLeave').is_visible(), 'insult (end): deciding and leaving are still possible')
        else:
            check(await pg.locator('#lsOffers li[data-hardened="1"]').count() == 1 and 'המחיר הנמוך ביותר' in await text(pg, '#lsOffers') and await pg.locator('#lsTalksEnded').count() == 0 and not inst['talks'].get('ended'), 'insult (harden): the offer is marked as one that raised the owner\'s lowest price; the talks go on')
        await shot(pg, f'insult_{want}_03_after')
        await ctx.close()

# ---------------------------------------------------------------- the advisor: a question from the board, milestones, free help
async def sec_advisor(b):
    ctx, pg = await new_page(b, P390, name='advisor'); await opening(pg, 7, 'middle')
    check('נשארו 3' in await text(pg, '#lsToAdvisor'), 'advisor: the board shows how many questions are left')
    await pg.click('#lsToAdvisor'); await pg.wait_for_selector('#lsTopics')
    ms = await pg.evaluate("[...document.querySelectorAll('#lsMilestones li')].map(e => [e.dataset.ms, e.dataset.granted])")
    check(await pg.locator('#lsTopics button').count() == 4 and 'נשארו 3 שאלות מתוך 3' in await text(pg, '#lsQuota') and ms == [['first-income', '0'], ['first-business', '0'], ['chapter-1', '0'], ['year', '0']], f'advisor: four questions for the board, the quota, and the four milestones — none granted yet')
    await shot(pg, 'advisor_01')
    before = await pg.evaluate(f"localStorage.getItem('{KEY}')")
    topics = await pg.evaluate("async () => (await import('./js/lifesim/index.js')).game.helpTopics().map(t => t.id)"); okh = True
    for t in topics:
        await pg.click(f'[data-help="{t}"]'); await pg.wait_for_selector('#lsHelpBody')
        lines = await pg.evaluate("async (t) => (await import('./js/lifesim/index.js')).game.help(t).lines", t); body = await text(pg, '#lsHelpBody')
        okh = okh and all(x in body for x in lines)
    check(okh and len(topics) == 8 and await pg.evaluate(f"localStorage.getItem('{KEY}')") == before, f'advisor: the free help shows game.help() for all {len(topics)} topics and changes nothing in the save')
    await shot(pg, 'advisor_02_help')
    await pg.click('[data-topic="cushion"]'); await pg.wait_for_selector('#lsDlg[open]'); dl = await text(pg, '#lsDlg')
    check('כמה כסף כדאי שיהיה לי בצד' in dl and 'שאלה אחת' in await text(pg, '#lsDlgQ') and 'מתוך 3' in dl, 'advisor: a board question is confirmed first, with the exact question and its price (one question)')
    await shot(pg, 'advisor_03_confirm')
    await pg.click('#lsNo'); await pg.wait_for_selector('#lsDlg:not([open])', state='attached')
    check((await state(pg))['advisor']['used'] == 0, 'advisor: cancelling uses no question')
    await pg.click('[data-topic="cushion"]'); await confirm(pg, twice=True); await pg.wait_for_selector('#lsBoardAnswer')
    st = await state(pg); ans = await text(pg, '#lsBoardAnswer')
    check(st['advisor']['used'] == 1 and st['flow']['state'] == 'board-ready' and all(x in ans for x in ('המצב', 'היתרון', 'הסיכון', 'מה חסר', 'חלופות')) and 'נשארו 2' in await text(pg, '#lsQuota') and await pg.evaluate("document.activeElement && document.activeElement.id === 'advAnsH'"), 'advisor: a double click on the confirmation uses exactly one question; the answer is shown with the focus on it')
    await shot(pg, 'advisor_04_answer')
    await pg.click('[data-topic="cushion"]'); await pg.wait_for_selector('#lsDlg[open]')
    free = 'לא נספר כשאלה' in await text(pg, '#lsDlgQ'); await confirm(pg); await pg.wait_for_selector('#lsBoardAnswer')
    check(free and (await state(pg))['advisor']['used'] == 1 and 'כבר הייתה שמורה' in await text(pg, '#lsBoardAnswer') and await pg.locator('#lsAnswers details').count() == 1, 'advisor: the same question in the same situation opens the stored answer for free')
    await ctx.close()
    ctx, pg = await new_page(b, P390, name='advisor-ms'); fx = await fixture(pg, kind='job')
    await pg.goto(LIFE); await pg.wait_for_selector('#lsRoll'); await pg.click('[data-tab="advisor"]'); await pg.wait_for_selector('#lsMilestones')
    li = await text(pg, '#lsMilestones li[data-ms="first-income"]')
    check('first-income' in fx['granted'] and fx['quota'] == 4 and await pg.get_attribute('#lsMilestones li[data-ms="first-income"]', 'data-granted') == '1' and '✔' in li and 'מתוך 4' in await text(pg, '#lsQuota'), f'advisor: a milestone that was reached is marked and its question is in the quota ({fx["granted"]}, quota {fx["quota"]})')
    await shot(pg, 'advisor_05_milestone'); await ctx.close()

# ---------------------------------------------------------------- the month plan: move, loan, early repayment, what to give up
async def sec_planx(b):
    ctx, pg = await new_page(b, P390, name='planx'); await opening(pg, 7, 'middle')
    await pg.click('[data-tab="plan"]'); await pg.wait_for_selector('#lsCredit')
    check(await pg.locator('#lsLoanNo').count() == 1 and 'אין הכנסה מעבודה' in await text(pg, '#lsLoanNo') and await pg.get_attribute('#lsLoanAsk', 'aria-disabled') == 'true' and await pg.locator('#lsRepayNone').count() == 1, 'planx: without a job the bank\'s refusal is shown with its reason and the request cannot be sent; nothing to repay')
    mv = await text(pg, '#lsMove')
    check('חדר בדירת שותפים' in mv and '₪1,200' in mv and '₪500' in mv, f'planx: a renter is offered the cheaper room with its rent and the one-time cost ({mv.strip()[:80]!r})')
    await pg.click('#lsMove'); await pg.wait_for_selector('#lsMoveAsked'); st = await state(pg)
    check(st['plan'].get('move') == 'room', 'planx: the move is sent through the plan action (move: room)')
    await pg.locator('#plMoveH').scroll_into_view_if_needed(); await shot(pg, 'planx_01_move')
    await pg.click('[data-tab="board"]'); n = await roll_until(pg, lambda q: 'move' not in q['plan'], 30); st = await state(pg)
    if (await flow(pg)) != 'board-ready': await leave_any(pg)
    check(n >= 0 and st['household']['housing']['kind'] == 'room' and 'חדר בדירת שותפים' in await text(pg, '#lsLast'), f'planx: on pay day the move happened (housing: {st["household"]["housing"]["kind"]}, rent {st["household"]["housing"]["cost"]}) and "מה קרה" says so')
    await ctx.close()
    ctx, pg = await new_page(b, P390, name='planx-loan'); fx = await fixture(pg, kind='job')
    await pg.goto(LIFE); await pg.wait_for_selector('#lsRoll'); await pg.click('[data-tab="plan"]'); await pg.wait_for_selector('#lsLoanOffer')
    offer = await text(pg, '#lsLoanOffer'); pay = fx['pay']
    check(pay in offer and '10.5%' in offer and 'עמלה' in offer, f'planx: with a job the bank\'s offer is shown before asking — payment {pay}, rate, fee')
    await pg.click('[data-loan-amount="10000"]'); await pg.click('[data-loan-months="24"]'); await pg.click('#lsLoanAsk'); await pg.wait_for_selector('#lsLoanAsked'); st = await state(pg)
    check(st['plan'].get('borrow') == {'amount': 1000000, 'months': 24}, 'planx: the loan request is sent through the plan action (borrow: ₪10,000 for 24 months)')
    await pg.locator('#plDebtH').scroll_into_view_if_needed(); await shot(pg, 'planx_02_loan_asked')
    cash = st['household']['cash']
    await pg.click('[data-tab="board"]'); n = await roll_until(pg, lambda q: 'borrow' not in q['plan'], 30); st = await state(pg)
    if (await flow(pg)) != 'board-ready': await leave_any(pg)
    check(n >= 0 and len(st['loans']) == 1 and st['loans'][0]['principal'] == 1000000 and 'הלוואה חדשה' in await text(pg, '#lsLast'), f'planx: on bills day the loan arrived ({len(st["loans"])} loan, balance {st["loans"][0]["balance"] if st["loans"] else None})')
    bal = st['loans'][0]['balance']
    await pg.click('[data-tab="plan"]'); await pg.wait_for_selector('#lsRepayAsk'); await pg.click('[data-repay="250000"]'); await pg.click('#lsRepayAsk'); await pg.wait_for_selector('#lsRepayAsked'); st = await state(pg)
    check(st['plan'].get('repay') == {'loanId': st['loans'][0]['id'], 'amount': 250000}, 'planx: an early repayment is sent through the plan action (repay: ₪2,500)')
    await pg.locator('#lsRepayAsked').scroll_into_view_if_needed(); await shot(pg, 'planx_03_repay_asked')
    await pg.click('[data-tab="board"]'); n = await roll_until(pg, lambda q: 'repay' not in q['plan'], 30); st = await state(pg)
    check(n >= 0 and st['loans'] and st['loans'][0]['balance'] <= bal - 250000, f'planx: on bills day the repayment was made (balance {bal} → {st["loans"][0]["balance"] if st["loans"] else 0})')
    await ctx.close()
    ctx, pg = await new_page(b, P390, name='planx-drop'); await fixture(pg, kind='job', energy0=True)
    await pg.goto(LIFE); await pg.wait_for_selector('#lsRoll'); await pg.click('[data-tab="plan"]'); await pg.wait_for_selector('#lsDrop')
    opts = await pg.evaluate("[...document.querySelectorAll('[data-drop]')].map(e => [e.dataset.drop, e.getAttribute('aria-pressed')])")
    check(opts == [['work', 'true']] or (len(opts) >= 1 and opts[0][1] == 'true'), f'planx: at energy 0 the plan asks what to give up next month, with the engine\'s default marked ({opts})')
    await pg.click('[data-plan="extra:1"]'); await pg.wait_for_selector('#lsPlanSave:not([aria-disabled])'); await pg.click('#lsPlanSave'); await pg.wait_for_selector('[data-drop="work"]')
    opts = await pg.evaluate("[...document.querySelectorAll('[data-drop]')].map(e => [e.dataset.drop, e.getAttribute('aria-pressed')])")
    await pg.click('[data-drop="work"]'); await pg.wait_for_function("document.querySelector('[data-drop=\"work\"]').getAttribute('aria-pressed') === 'true'"); st = await state(pg)
    check([o[0] for o in opts] == ['extra', 'work'] and opts[0][1] == 'true' and st['plan'].get('drop') == 'work', f'planx: with an extra shift planned there are two things to give up; the choice is sent through the plan action (drop: work) ({opts})')
    await pg.locator('#lsDrop').scroll_into_view_if_needed(); await shot(pg, 'planx_04_drop')
    await ctx.close()

# ---------------------------------------------------------------- a life that ended, the new rules, the debt arrangement
async def sec_ch22(b):
    # [ch22] THE END OF A LIFE: the summary screen reached from a REAL life — one life played 4 → 22 by the chapters bot on the real chapter table
    # (tools/lifesim-int2-saves.mjs, the save `life_end`; nothing opened by hand). RR_CH22_BASE / RR_CH22_SAVE may still point at another build and save.
    import subprocess
    base, f = os.environ.get('RR_CH22_BASE'), os.environ.get('RR_CH22_SAVE')
    if base and f and os.path.exists(f): txt = open(f).read()
    else:
        base = BASE; root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        txt = json.loads(subprocess.run(['node', os.path.join(root, 'tools', 'lifesim-int2-saves.mjs')], capture_output=True, text=True, check=True).stdout)['life_end']['text']
    ages = []
    for vp, tag in ((P390, '390'), (DESK, '1280')):
        ctx, pg = await new_page(b, vp, name='ch22-' + tag)
        await ctx.add_init_script("localStorage.setItem('rr2-onboarded','1')"); await ctx.add_init_script("if(!localStorage.getItem('rr2-life:main')) localStorage.setItem('rr2-life:main', %s)" % json.dumps(txt))
        await pg.goto(base + 'life.html?ff=lifesim'); await pg.wait_for_selector('#lsSummary[data-ended="1"]'); body = await text(pg, '#lsMain'); saved = await pg.evaluate("localStorage.getItem('rr2-life:main')")
        check(all(x in body for x in ('הדרך', 'האנשים בדרך', 'החלום', 'מה החיים האלה לימדו', 'הכסף בסוף', 'קוד החיים', 'להתחיל חיים חדשים', 'לראות את היומן')) and await pg.locator('#lsRoll').count() == 0, f'ch22 {tag}: the life summary of the real life shows the path, people, dream, lessons, money, the code and its two buttons; no board')
        w = await pg.evaluate('document.documentElement.scrollWidth <= window.innerWidth + 1'); check(w, f'ch22 {tag}: no sideways scroll')
        path = await pg.evaluate("Array.from(document.querySelectorAll('.ls-endpath li')).map(li => li.innerText.replace(/\\s+/g, ' ').trim())"); ages.append(path)
        check(len(path) >= 15 and len({x for x in path if 'בגיל' in x}) >= 15 and not all('בגיל 18' in x for x in path), f'ch22 {tag}: the path shows the real opening age of every chapter ({len(path)} steps, not all at 18)')
        check(not any(x in body for x in ('undefined', 'NaN', 'null', '[object', 'TODO', 'placeholder')), f'ch22 {tag}: no placeholder text')
        os.makedirs('/home/claude/audit/shots/ch22', exist_ok=True)
        await pg.screenshot(path='/home/claude/audit/shots/ch22/real_end_' + tag + '.png', full_page=True)
        await pg.reload(); await pg.wait_for_selector('#lsSummary[data-ended="1"]'); check(await pg.evaluate("localStorage.getItem('rr2-life:main')") == saved, f'ch22 {tag}: a reload shows the same ended life, the save untouched')
        await ctx.close()
    log('ch22 path (390): ' + ' | '.join(ages[0]))

async def sec_ended(b):
    ctx, pg = await new_page(b, P390, name='ended'); fx = await fixture(pg, kind='ended', seed=5)
    await pg.goto(LIFE); await pg.wait_for_selector('#lsSummary[data-ended="1"]'); saved = await pg.evaluate(f"localStorage.getItem('{KEY}')")
    body = await text(pg, '#lsMain')
    check(fx['status'] == 'bankrupt' and fx['rules'] == 1 and await pg.locator('#lsRoll').count() == 0 and await pg.locator('.ls-tabs').count() == 0 and all(x in body for x in ('החיים האלה נעצרו', 'מאיפה התחלת', 'מה בנית', 'משברים בדרך', 'להמשיך לפי הכללים החדשים', 'להתחיל חיים חדשים')), 'ended: a finished life opens an end screen with its summary, not a blocked board')
    await shot(pg, 'ended_01_screen')
    await pg.click('#lsEndUpgrade'); await pg.wait_for_selector('#lsDlg[open]'); dl = await text(pg, '#lsDlg')
    check(all(x in dl for x in ('מה נשאר', 'מה משתנה', 'הסדר חוב', 'אי אפשר לחזור')), 'ended: the offer of the new rules explains what stays, what changes, and that it cannot be undone')
    await shot(pg, 'ended_02_upgrade_confirm')
    await pg.click('#lsNo'); await pg.wait_for_selector('#lsDlg:not([open])', state='attached')
    check(await pg.evaluate(f"localStorage.getItem('{KEY}')") == saved, 'ended: cancelling changes nothing')
    await pg.click('#lsEndUpgrade'); await confirm(pg); await pg.wait_for_selector('#lsRoll'); st = await state(pg)
    bad = await pg.evaluate("async () => { const L = await import('./js/lifesim/index.js'); return L.problems(L.storage.parse(localStorage.getItem('rr2-life:main')).state); }")
    check(st['rules'] == RULES_NOW and st['status'] == 'active' and st['arrangement'] and bad == [] and 'עברת לכללים החדשים' in await text(pg, '#lsLast') and await pg.locator('#lsArr').count() == 1 and await pg.locator('#lsUpgrade').count() == 0, f'ended: upgradeRules() revived the life — rules {RULES_NOW}, active, a debt arrangement, a healthy save ({bad[:2]})')
    await shot(pg, 'ended_03_board_after_upgrade')
    await pg.click('#lsToArr'); await pg.wait_for_selector('#lsRecovery'); rec = await text(pg, '#lsRecovery')
    check(await pg.evaluate("document.activeElement && document.activeElement.id === 'stArrH'") and all(x in rec for x in ('המשחק לא נגמר', 'נשאר לשלם', 'תשלום חודשי קבוע', 'מה מוגבל', 'הדרך חזרה', 'פירעון מוקדם')) and await pg.locator('#lsWayBack li').count() == 4, 'recovery: the debt-arrangement screen explains what it is, what it limits, and the way back in four steps')
    await pg.locator('#lsRecovery').scroll_into_view_if_needed(); await shot(pg, 'recovery_screen')
    await pg.click('[data-k="arr-repay"]'); await pg.wait_for_selector('#lsRepayAsk')
    check('הסדר החוב' in await text(pg, '#lsCredit') and await pg.locator('#lsLoanNo').count() == 1 and 'הסדר חוב פעיל' in await text(pg, '#lsLoanNo') and await pg.get_attribute('[data-k="pl-life-comfortable"]', 'aria-disabled') == 'true', 'recovery: from there — early repayment of the arrangement in the plan; a new loan and the comfortable lifestyle are refused with the reason')
    await pg.click('[data-tab="board"]'); await pg.click('#lsRoll'); await pg.wait_for_function("document.getElementById('lsApp').dataset.flow !== 'rolling'")
    check((await state(pg))['board']['turn'] == 1, 'recovery: the revived life plays on')
    await ctx.close()
    ctx, pg = await new_page(b, DESK, name='rules2'); fx = await fixture(pg, kind='rules2')
    await pg.goto(LIFE); await pg.wait_for_selector('#lsUpgrade')
    check(fx['rules'] == 2 and 'כללים קודמים' in await text(pg, '#lsUpgrade'), 'upgrade: a life on older rules is told so on the board')
    await shot(pg, 'upgrade_offer_board')
    await pg.click('#lsUpgradeBtn'); await pg.wait_for_selector('#lsDlg[open]'); await confirm(pg); await pg.wait_for_selector('#lsUpgrade', state='detached'); st = await state(pg)
    check(st['rules'] == RULES_NOW and st['status'] == 'active' and st['arrangement'] is None and any(e['t'] == 'rules-upgraded' for e in st['log']), f'upgrade: after the confirmation the life is on rules {RULES_NOW} and the offer is gone')
    await ctx.close()

# ---------------------------------------------------------------- the first ten minutes: taps and waiting, measured
async def sec_first10(b):
    import time
    ctx, pg = await new_page(b, P390, reduced='no-preference', name='first10'); taps = 0; t0 = time.monotonic(); marks = {}
    async def tap(sel):
        nonlocal taps; taps += 1; await pg.click(sel)
    await pg.goto(LIFE); await pg.wait_for_selector('[data-k="op-roll"]'); marks['open'] = time.monotonic() - t0
    await pg.evaluate("() => { document.querySelector('.ls-seed').open = true; }"); await pg.fill('#opSeed', '7'); await pg.dispatch_event('#opSeed', 'change')   # a fixed life (set-up; not counted as a tap)
    await tap('[data-k="op-roll"]'); await pg.wait_for_selector('[data-k="op-next"]')
    vis = await pg.evaluate("() => { const r = document.querySelector('[data-k=\"op-next\"]').getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; }")
    await tap('[data-k="op-next"]'); await pg.wait_for_selector('[data-k="op-start"]'); marks['choice'] = (taps, time.monotonic() - t0)
    vis2 = await pg.evaluate("() => { const r = document.querySelector('[data-k=\"op-start\"]').getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; }")
    check(vis and vis2, 'first10: on a phone the "continue" and "start" buttons are on screen without scrolling (sticky bar)')
    await tap('[data-k="op-start"]'); await pg.wait_for_selector('#lsRoll')
    top = await pg.evaluate("() => document.getElementById('lsRoll').getBoundingClientRect().bottom <= innerHeight")
    await tap('#lsRoll'); await pg.wait_for_function("document.getElementById('lsApp').dataset.flow === 'board-ready'"); marks['result'] = (taps, time.monotonic() - t0)
    seen = await pg.evaluate("() => { const r = document.getElementById('lsLastH').getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; }")
    check(top and seen, 'first10: on a 390×844 phone the dice button is on the first screen and the result of the first turn is visible without scrolling')
    check(marks['choice'][0] == 2 and marks['result'][0] == 4, f'first10: the first real choice is 2 taps from the start and the first result 4 taps (measured: {marks["choice"][0]} and {marks["result"][0]})')
    skips = 0
    for _ in range(40):
        st = await state(pg)
        if st['month'] >= 1 and st['flow']['state'] == 'board-ready': break
        f = await flow(pg)
        if f == 'confirm': await pg.wait_for_selector('#lsDlg[open] #lsNo'); await tap('#lsNo'); await pg.wait_for_function("document.getElementById('lsApp').dataset.flow === 'board-ready'"); continue      # rules 5: the small choice of the fourth and the sixth turn — one tap
        if f in ('scene-active', 'dialogue', 'scene-loading'): await tap('[data-k="bar-leave"]'); await pg.wait_for_selector('#lsRoll'); continue
        await tap('#lsRoll'); await pg.wait_for_selector('#lsRoll[data-skip]'); await tap('#lsRoll'); skips += 1
        await pg.wait_for_function("['board-ready','scene-active','scene-loading','confirm'].includes(document.getElementById('lsApp').dataset.flow)")
    marks['payday'] = (taps, time.monotonic() - t0); st = await state(pg)
    check(st['month'] >= 1 and st['board']['turn'] == skips + 1 and st['clock']['day'] >= 30, f'first10: a tap during the dice or the walk skips the picture — never the turn (turns {st["board"]["turn"]}, day {st["clock"]["day"]})')
    log(f'  first10 measured (scripted, no reading time): opening screen {marks["open"]:.1f}s · first choice after {marks["choice"][0]} taps / {marks["choice"][1]:.1f}s · first result after {marks["result"][0]} taps / {marks["result"][1]:.1f}s (one full dice + walk animation) · first pay day after {marks["payday"][0]} taps / {marks["payday"][1]:.1f}s')
    check(marks['result'][1] < 20 and marks['payday'][0] <= 24, f'first10: first result within 20 s of scripted play and the first pay day within 24 taps ({marks["result"][1]:.1f}s, {marks["payday"][0]} taps)')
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
        if (await flow(pg)) != 'board-ready': await leave_any(pg); continue
        await pg.click('#lsRoll')
    st = await state(pg); prefs = await pg.evaluate("JSON.parse(localStorage.getItem('rr2-life:ui') || '{}')")
    check(bool(st.get('job')) and st['time']['plan']['people'] == 1 and st['household']['lifestyle'] == 'frugal', f'plan: on pay day the plan took effect — hired ({(st.get("job") or {}).get("id")}), a block for people, frugal living')
    check(not prefs.get('keep') and 'apply' not in st['plan'], f'plan: "keep applying" stops by itself once hired (re-applied after a refusal on the way: {seen["again"]}; prefs {prefs}; plan {st["plan"]})')
    await leave_any(pg); await pg.click('[data-tab="plan"]'); await pg.wait_for_selector('#lsPlanSave'); await pg.click('[data-plan="extra:1"]')
    check(await pg.locator('#lsPlanReject').count() == 0 or 'משמרות' not in await text(pg, '#lsPlanReject') or st['job']['since'] == st['month'], 'plan: with a paying full-time job an extra shift is allowed')
    await ctx.close()

# ---------------------------------------------------------------- the key screens at every size, light and dark (for looking at)
async def sec_shots(b):
    done = 0
    for vn, vp in (('desk', DESK), ('390', P390), ('360', P360), ('844x390', LAND)):
        for scheme in ('light', 'dark'):
            ctx, pg = await new_page(b, vp, scheme=scheme, name=f'shots-{vn}-{scheme}'); pre = f'key_{vn}_{scheme}_'
            async def snap(n, fullpage=False):
                nonlocal done; done += 1; await pg.evaluate("document.fonts.ready"); await pg.screenshot(path=SHOT + pre + n + '.png', full_page=fullpage)
            await pg.goto(LIFE); await pg.wait_for_selector('[data-k="op-roll"]'); await snap('01_opening')
            await pg.click('.ls-seed summary'); await pg.fill('#opSeed', '7'); await pg.press('#opSeed', 'Enter'); await pg.click('[data-k="op-bg-middle"]'); await pg.wait_for_selector('[data-k="op-next"]'); await snap('02_person')
            await pg.click('[data-k="op-next"]'); await pg.wait_for_selector('[data-k="op-start"]'); await snap('03_first_choice')
            await pg.click('[data-k="op-start"]'); await pg.wait_for_selector('#lsRoll'); await pg.click('#lsRoll'); await pg.wait_for_function("document.getElementById('lsApp').dataset.flow === 'board-ready'"); await snap('04_board')
            await pg.click('[data-tab="status"]'); await pg.wait_for_selector('#lsChapter'); await snap('05_status', True)
            await pg.click('[data-tab="plan"]'); await pg.wait_for_selector('#lsCredit'); await snap('06_plan', True)
            await pg.click('[data-tab="advisor"]'); await pg.wait_for_selector('#lsTopics'); await pg.click('[data-help="money"]'); await snap('07_advisor', True)
            await pg.click('[data-tab="board"]'); await roll_until(pg, in_scene); await pg.wait_for_selector('#lsDecBar'); await snap('08_scene_known')
            await sec(pg, 'check'); await snap('09_scene_check'); await sec(pg, 'offer'); await snap('10_scene_offer'); await sec(pg, 'decide'); await snap('11_scene_decide')
            await fixture(pg, kind='insult', seed=11); await pg.goto(LIFE); await pg.wait_for_selector('#lsDecBar'); await sec(pg, 'offer'); a = await pg.get_attribute('[data-insult="1"]', 'data-action')
            await pg.click(f'[data-action="{a}"]'); await pg.wait_for_selector('#lsDlg[open]'); await snap('12_insult_confirm'); await pg.click('#lsYes'); await pg.wait_for_selector('#lsResult'); await sec(pg, 'offer'); await snap('13_talks_ended')
            await fixture(pg, kind='ended', seed=5); await pg.goto(LIFE); await pg.wait_for_selector('#lsSummary[data-ended="1"]'); await snap('14_end_screen', True)
            await pg.click('#lsEndUpgrade'); await pg.wait_for_selector('#lsDlg[open]'); await snap('15_upgrade_confirm'); await pg.click('#lsYes'); await pg.wait_for_selector('#lsRoll'); await snap('16_board_arrangement', True)
            await pg.click('#lsToArr'); await pg.wait_for_selector('#lsRecovery'); await pg.locator('#lsRecovery').scroll_into_view_if_needed(); await snap('17_recovery')
            await pg.click('[data-tab="status"]'); await pg.click('#lsToLife'); await pg.wait_for_selector('#lsSummary'); await snap('18_summary', True)
            await ctx.close()
    check(done == 8 * 18, f'shots: {done} key screenshots written (4 sizes × light / dark × 18 screens)')

# ---------------------------------------------------------------- pacing (rules 6): the quiet-stretch skip — offered only when allowed, reachable by keyboard, Hebrew label, one summary
async def sec_pacing(b):
    ctx, pg = await new_page(b, P390, name='pacing')
    fx = await fixture(pg, kind='quiet', seed=21)
    check(fx['quiet'] and fx['rules'] == RULES_NOW, f'pacing: fixture — a rules-{RULES_NOW} life on a quiet stretch ({fx.get("turns")} quiet turns, day {fx.get("day")})')
    await pg.goto(LIFE); await pg.wait_for_selector('#lsRoll')
    btn = pg.locator('#lsSkipQuiet')
    check(await btn.count() == 1 and 'לדלג עד ההחלטה הבאה' in await btn.inner_text(), 'pacing: the button is offered on a quiet stretch, with its Hebrew label')
    check(await btn.get_attribute('aria-describedby') == 'lsSkipQuietWhy' and 'בלי יום משכורת' in await text(pg, '#lsSkipQuietWhy'), 'pacing: it says what it will do (described by a line)')
    await pg.evaluate("document.activeElement && document.activeElement.blur()")
    reached = False
    for _ in range(80):
        await pg.keyboard.press('Tab')
        if await pg.evaluate("document.activeElement && document.activeElement.id === 'lsSkipQuiet'"): reached = True; break
    check(reached, 'pacing: the button is reachable with the keyboard (Tab)')
    before = await state(pg)
    await pg.keyboard.press('Enter'); await pg.wait_for_function("(d) => { const t = localStorage.getItem('rr2-life:main'); return t && JSON.parse(t).state.clock.day > d; }", arg=before['clock']['day'])
    after = await state(pg); last = await text(pg, '#lsLast')
    check('דילגתי' in last and 'ימים' in last, 'pacing: one short summary says what the skipped turns did')
    check(after['clock']['day'] - before['clock']['day'] in (5, 10, 15, 20, 25), f'pacing: whole turns were played ({after["clock"]["day"] - before["clock"]["day"]} days)')
    check(await pg.locator('#lsSkipQuiet').count() == 0 or await pg.get_attribute('#lsApp', 'data-flow') == 'board-ready', 'pacing: no stale button after the skip')
    # it is not offered where it is not allowed: a rules-5 life, and the first turns of a new life
    await fixture(pg, kind='quiet', seed=21, rules=5); await pg.goto(LIFE); await pg.wait_for_selector('#lsRoll')
    check(await pg.locator('#lsSkipQuiet').count() == 0, 'pacing: a rules-5 life never shows the button')
    await pg.evaluate('localStorage.clear()'); await opening(pg, 7, 'middle'); await pg.wait_for_selector('#lsRoll')
    check(await pg.locator('#lsSkipQuiet').count() == 0, 'pacing: a new life (the scheduled first turns) does not show it')
    await ctx.close()

async def main():
    os.makedirs(SHOT, exist_ok=True)
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=FB.chrome_args(MODE, []))
        secs = [('flag', lambda: sec_flag(b)), ('path', lambda: sec_path(b, DESK, 'desk')), ('path390', lambda: sec_path(b, P390, 'p390')), ('resume', lambda: sec_resume(b)), ('keys', lambda: sec_keys(b)),
                ('recover', lambda: sec_recover(b)), ('layout', lambda: sec_layout(b)), ('axe', lambda: sec_axe(b)), ('motion', lambda: sec_motion(b)), ('plan', lambda: sec_plan(b)),
                ('gender', lambda: sec_gender(b)), ('chapter', lambda: sec_chapter(b)), ('world3', lambda: sec_world3(b)), ('insult', lambda: sec_insult(b)), ('advisor', lambda: sec_advisor(b)), ('planx', lambda: sec_planx(b)), ('ended', lambda: sec_ended(b)), ('ch22', lambda: sec_ch22(b)), ('first10', lambda: sec_first10(b)), ('pacing', lambda: sec_pacing(b)), ('shots', lambda: sec_shots(b))]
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
