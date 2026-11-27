# ∞ הכלכלה הפתוחה end to end in the real page (lobby + game), offline fake backend + guard, desk 1300 and phone 390:
#   locked  before the last map (w25) is finished the home map shows the ∞ card AFTER the 6 worlds, locked ("🔒 נפתח אחרי מגדל העולם"),
#           and its page says so (no start button)
#   play    with w25 finished: the card opens the page → "▶ להתחיל מסע חדש" → a season-1 game starts on its season world (x1-<seed>),
#           a few rolls; a reload → the page offers "▶ להמשיך" and resumes the same season; 2D (setLite, the 🪶 path: the base map's look)
#           and back to 3D (a page reload) → the same season resumes; an achievement / a quiz reward in a season → nothing recorded, no ⚡; a won season (in time) → the season end ("עברת את עונה 1!", the points, "▶ לעונה 2") and the local record; the
#           second season starts on x2-<seed>; a lost one → "המסע נגמר", the record (1 season) is on the home card after a reload;
#           no stars / best for a season id; rr_finish and verify are NEVER called; no horizontal overflow
# Copies: SRC=<checkout> COPY_DIR=/tmp/oe PORT_BASE=13200 bash tests/serve_copies.sh
# Usage: python3 tests/open_economy_e2e.py [--real=http://localhost:13202/] [--shots=DIR] [--only=locked,play] [--vp=desk,phone]
import asyncio, json, os, sys, time
from playwright.async_api import async_playwright
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import fakebackend as FB
MODE = FB.mode_from_argv()
OPT = dict(a[2:].split('=', 1) if '=' in a else (a[2:], '1') for a in sys.argv[1:] if a.startswith('--'))
PB = int(os.environ.get('PORT_BASE', '13200'))
REAL = OPT.get('real') or f'http://localhost:{PB + 2}/'
SHOTS = OPT.get('shots'); ONLY = set(OPT['only'].split(',')) if OPT.get('only') else None
VPS = OPT.get('vp', 'desk,phone').split(',')
want = lambda s: ONLY is None or s in ONLY
VP = {'desk': {'width': 1300, 'height': 820}, 'phone': {'width': 390, 'height': 844}}
ARGS = FB.chrome_args(MODE, ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'])
SEED = ("localStorage.setItem('rr2-onboarded','1'); localStorage.setItem('rr2-tips-off','1'); localStorage.setItem('rr2-reveal', 'all');"
        "localStorage.setItem('rr2-coach', JSON.stringify({w1:true,w2:true,w3:true,w4:true,w5:true,w6:true,w7:true,w8:true}));")
IDS = ['w%d' % i for i in range(1, 26)]
def progress(upto):
    stars = {w: (1 if i < upto else 0) for i, w in enumerate(IDS)}
    p = {'v': 1, 'stars': stars, 'best': {}, 'achievements': [], 'pawn': 'classic', 'seenWorlds': IDS, 'onboarded': True, 'tutorialDone': True,
         'gamesPlayed': upto, 'wins': upto, 'groupsV': 1, 'kept': []}
    return "(() => { if (localStorage.getItem('rr2-progress')) return; localStorage.setItem('rr2-progress', %s); })();" % json.dumps(json.dumps(p))
RESULTS = []; ERRS = []; SINKS = []; BAD = []
if SHOTS: os.makedirs(SHOTS, exist_ok=True)
def log(*a): print(time.strftime('%H:%M:%S'), *a, flush=True)
def check(sc, name, cond, detail=''):
    RESULTS.append((sc, name, bool(cond))); log(('PASS' if cond else 'FAIL'), f'[{sc}]', name, '' if cond else str(detail)[:700]); return bool(cond)

async def page(b, vp, seed):
    ctx = await b.new_context(viewport=VP[vp], device_scale_factor=1, has_touch=vp != 'desk', is_mobile=vp != 'desk', **FB.new_context_kwargs())
    fb = FB.FakeBackend() if MODE == 'offline' else None
    sink = await FB.install_mode(ctx, fb, MODE); SINKS.append(sink)
    await ctx.add_init_script(SEED + seed)
    pg = await ctx.new_page(); pg.set_default_timeout(120000)
    pg.on('pageerror', lambda e: (ERRS.append(f'{vp} pageerror: {e}'), log('PAGEERR', e)))
    pg.on('response', lambda r: BAD.append(f'{r.status} {r.url}') if r.status >= 400 and r.url.startswith(REAL) else None)
    await pg.goto(REAL + 'index.html')
    await pg.wait_for_selector('.lb-home', timeout=120000); await pg.wait_for_timeout(1500)
    return ctx, pg, sink

async def shot(pg, name):
    if not SHOTS: return
    await pg.wait_for_timeout(400); await pg.screenshot(path=f'{SHOTS}/{name}.jpg', type='jpeg', quality=80)
NOOVER = "() => document.documentElement.scrollWidth <= innerWidth + 1"
CARD = """() => { const c = document.querySelector('.map-extra .map-open'); const grid = document.querySelector('.map-grid');
  return c ? { locked: c.classList.contains('is-locked'), text: c.textContent.replace(/\\s+/g, ' ').trim(), after: !!(grid && (grid.compareDocumentPosition(c) & Node.DOCUMENT_POSITION_FOLLOWING)) } : null; }"""
async def quiet(pg):
    for _ in range(8):
        if await pg.locator('#coach:not([hidden]) button').count(): await pg.locator('#coach:not([hidden]) button').first.click(); await pg.wait_for_timeout(250)
        else: break
async def settle(pg):   # close whatever card a roll opened (the safe / first option), a few times
    for _ in range(10):
        await quiet(pg)
        if await pg.evaluate("() => !document.querySelector('#evm').hidden"):
            b = pg.locator('#evm button[data-opt]:not([disabled])')
            if await b.count(): await b.last.click(); await pg.wait_for_timeout(500); continue
        if await pg.evaluate("() => !document.querySelector('#gm').hidden"):
            b = pg.locator('#gm button:not([disabled])')
            if await b.count(): await b.last.click(); await pg.wait_for_timeout(400); continue
        break
ACTIVE = "import('./js/game.js').then((g) => { const c = g.activeConfig && g.activeConfig(); return c ? { worldId: c.worldId, mode: c.mode, resultId: c.resultId || null } : null; })"

async def run_locked(b, vp):
    sc = 'locked-' + vp; ctx, pg, sink = await page(b, vp, progress(24))
    c = await pg.evaluate(CARD)
    check(sc, 'the ∞ card is after the 6 worlds, locked, and names the last map', c and c['after'] and c['locked'] and 'נפתח אחרי מגדל העולם' in c['text'] and 'הכלכלה הפתוחה' in c['text'], c)
    check(sc, 'no horizontal overflow (home)', await pg.evaluate(NOOVER))
    await pg.locator('.map-open').scroll_into_view_if_needed(); await shot(pg, sc + '-home')
    await pg.click('.map-open'); await pg.wait_for_selector('.lb-open', timeout=20000)
    t = await pg.evaluate("() => ({ txt: document.querySelector('.lb-open').textContent, go: document.querySelectorAll('[data-act=open-go],[data-act=open-new]').length })")
    check(sc, 'its page says it opens after the last map and offers no start', 'נפתח אחרי מגדל העולם' in t['txt'] and t['go'] == 0, t)
    await shot(pg, sc)
    await ctx.close()

async def run_play(b, vp):
    sc = 'play-' + vp; ctx, pg, sink = await page(b, vp, progress(25))
    c = await pg.evaluate(CARD)
    check(sc, 'with the last map finished the ∞ card is open ("חדש! מסע בלי סוף")', c and not c['locked'] and 'מסע בלי סוף' in c['text'], c)
    await pg.click('.map-open'); await pg.wait_for_selector('.lb-open [data-act="open-new"]', timeout=20000)
    check(sc, 'no horizontal overflow (the ∞ page)', await pg.evaluate(NOOVER)); await shot(pg, sc + '-page')
    await pg.click('.lb-open [data-act="open-new"]')
    await pg.wait_for_selector('#start', state='hidden', timeout=180000); await pg.wait_for_timeout(2500); await quiet(pg)
    a = await pg.evaluate(ACTIVE); run = await pg.evaluate("import('./js/progress.js').then((P) => P.openState().run)")
    sid = await pg.evaluate("import('./js/worlds/open-economy.js').then((O) => O.openId(%d, 1))" % run['seed'])
    check(sc, 'season 1 runs as a free game on its season world, no result id', a and a['worldId'] == sid and a['mode'] == 'free' and not a['resultId'], [a, sid])
    for _ in range(3):
        await settle(pg)
        if await pg.evaluate("() => !document.querySelector('#roll').disabled"): await pg.click('#roll'); await pg.wait_for_timeout(900)
    await settle(pg)
    sv = await pg.evaluate("(k) => !!localStorage.getItem(k)", 'rr2-save-free-' + sid)
    check(sc, 'the season saves in its own slot', sv)
    await shot(pg, sc + '-game')
    m0 = await pg.evaluate("import('./js/game.js').then((g) => g.savedGame('rr2-save-free-%s').month)" % sid)
    await pg.reload(); await pg.wait_for_selector('.lb-home', timeout=120000); await pg.wait_for_timeout(1200)
    await pg.click('.map-open'); await pg.wait_for_selector('.lb-open [data-act="open-go"]', timeout=30000)
    cont = await pg.evaluate("() => document.querySelector('.lb-open [data-act=open-go]').textContent")
    check(sc, 'after a reload the season page offers "▶ להמשיך" at the saved month', 'להמשיך' in cont and str(m0) in cont, [cont, m0])
    await pg.click('.lb-open [data-act="open-go"]'); await pg.wait_for_selector('#start', state='hidden', timeout=180000); await pg.wait_for_timeout(2000); await quiet(pg)
    a1 = await pg.evaluate(ACTIVE); mm = await pg.evaluate("import('./js/game.js').then((g) => g.savedGame('rr2-save-free-%s').month)" % sid)
    check(sc, 'the season resumes on the same season world and month', a1 and a1['worldId'] == sid and mm == m0, [a1, mm, m0])
    # 2D → 3D in a season: 🪶 to 2D (same page; the board takes the BASE map's look), 🪶 back → the page reloads → the same season resumes
    await pg.evaluate("import('./js/game.js').then((G) => { G.setLite(true); })")   # the 🪶 button's path (fire and forget: the button is hidden on a phone)
    await pg.wait_for_function("document.body.dataset.renderer === '2d'", timeout=120000)
    try:   # the 2D board is built once the game restarts in 2D
        await pg.wait_for_function("""(id) => import('./js/engine.js').then((E) => import('./js/render/vocab.js').then((V) => { const b = document.querySelector('.b2d-board');
          return !!b && b.style.getPropertyValue('--b2d-board').trim() === V.WORLD_STYLE[E.getWorld(id).baseId].board; }))""", arg=sid, timeout=60000)
    except Exception as ex: log('2D look wait', str(ex)[:200])
    await pg.wait_for_timeout(1200); await quiet(pg)
    look = await pg.evaluate("""async (id) => { const E = await import('./js/engine.js'); const V = await import('./js/render/vocab.js'); const w = E.getWorld(id);
      const b = document.querySelector('.b2d-board'); return { have: b ? b.style.getPropertyValue('--b2d-board').trim() : null, want: V.WORLD_STYLE[w.baseId].board, w1: V.WORLD_STYLE.w1.board, base: w.baseId, style: V.worldStyle(w).name, baseName: V.WORLD_STYLE[w.baseId].name }; }""", sid)
    a2d = await pg.evaluate(ACTIVE)
    check(sc, "in 2D the season keeps its world and the board has its base map's look (not w1's)", a2d and a2d['worldId'] == sid and look['have'] == look['want'] and look['style'] == look['baseName'], [a2d, look])
    m2d = await pg.evaluate("import('./js/game.js').then((g) => g.savedGame('rr2-save-free-%s').month)" % sid)
    await pg.evaluate("import('./js/game.js').then((G) => { setTimeout(() => G.setLite(false), 50); })")   # 2D → 3D (the 🪶 button's path) = save + reload; main.js resumes the game through the lobby's launch
    await pg.wait_for_timeout(1500)
    await pg.wait_for_function("document.body.dataset.renderer === '3d' && !!document.querySelector('#start') && document.querySelector('#start').hidden && !document.body.classList.contains('lb-lobby-open')", timeout=240000)
    await pg.wait_for_timeout(2500); await quiet(pg)
    a3d = await pg.evaluate(ACTIVE); m3d = await pg.evaluate("import('./js/game.js').then((g) => g.savedGame('rr2-save-free-%s').month)" % sid)
    lob = await pg.evaluate("() => document.body.classList.contains('lb-lobby-open')")
    check(sc, 'back to 3D: the page reloads and the SAME season game resumes (not the lobby)', a3d and a3d['worldId'] == sid and m3d == m2d and not lob, [a3d, m3d, m2d, lob])
    # owner decision: a season game records no achievements and grants no ⚡ (quiz answers included)
    rw = await pg.evaluate("""async () => { const { bus } = await import('./js/bus.js'); const P = await import('./js/progress.js'); const A = await import('./js/achievements.js'); const EN = await import('./js/energy.js');
      const a0 = P.getProgress().achievements.slice(); const e0 = EN.get(); const q0 = localStorage.getItem('rr2-quiz-credit');
      const id = A.ACHIEVEMENTS.find((x) => !a0.includes(x.id)).id; bus.emit('achievement', { ids: [id] }); bus.emit('reward', { kind: 'lesson', right: true });
      await new Promise((r) => setTimeout(r, 600)); return { same: JSON.stringify(P.getProgress().achievements) === JSON.stringify(a0), e0, e1: EN.get(), q: localStorage.getItem('rr2-quiz-credit') === q0 }; }""")
    check(sc, 'a season records no achievement and grants no ⚡ (achievement / quiz reward)', rw['same'] and rw['e1'] == rw['e0'] and rw['q'], rw)
    w = await pg.evaluate("import('./js/engine.js').then((E) => { const w = E.getWorld('%s'); return { limit: w.open.limit, ch: w.characters[0].id, base: w.baseId }; })" % sid)
    await pg.evaluate("""async (a) => { const L = await import('./js/lobby.js'); L.showEndScreen({ worldId: a.id, charId: a.ch, mode: 'free', status: 'won', stars: 1, months: 30, netWorth: 1, passive: 0, expenses: 0, seed: 1, end: { reason: 'won' } }); }""", {'id': sid, 'ch': w['ch']})
    await pg.wait_for_selector('.lb-open-end', timeout=20000)
    e = await pg.evaluate("() => ({ t: document.querySelector('.lb-open-end .end-title').textContent, go: (document.querySelector('.lb-open-end [data-act=open-go]') || {}).textContent || '' })")
    o = await pg.evaluate("import('./js/progress.js').then((P) => ({ o: P.openState(), stars: P.getProgress().stars, best: P.getProgress().best }))")
    pts = 100 + 5 * max(0, w['limit'] - 30)
    check(sc, 'a won season → "עברת את עונה 1!" and "▶ לעונה 2"', 'עברת את עונה 1' in e['t'] and 'לעונה' in e['go'] and '2' in e['go'], e)
    check(sc, 'the local record: season 2, the points, no stars / best for a season id', o['o']['run']['season'] == 2 and o['o']['run']['score'] == pts and not any(k.startswith('x') for k in list(o['stars']) + list(o['best'])), o)
    check(sc, 'no horizontal overflow (season end)', await pg.evaluate(NOOVER)); await shot(pg, sc + '-end')
    await pg.click('.lb-open-end [data-act="open-go"]')
    await pg.wait_for_selector('#start', state='hidden', timeout=180000); await pg.wait_for_timeout(2500); await quiet(pg)
    sid2 = await pg.evaluate("import('./js/worlds/open-economy.js').then((O) => O.openId(%d, 2))" % run['seed'])
    a2 = await pg.evaluate(ACTIVE)
    check(sc, 'season 2 starts on its own season world', a2 and a2['worldId'] == sid2, [a2, sid2])
    w2 = await pg.evaluate("import('./js/engine.js').then((E) => { const w = E.getWorld('%s'); return { limit: w.open.limit, ch: w.characters[0].id, traits: w.open.traits }; })" % sid2)
    check(sc, 'season 2 has one trait (rising difficulty)', len(w2['traits']) == 1, w2)
    await pg.evaluate("""async (a) => { const L = await import('./js/lobby.js'); L.showEndScreen({ worldId: a.id, charId: a.ch, mode: 'free', status: 'lost', stars: 0, months: a.limit, netWorth: 1, passive: 0, expenses: 0, seed: 1, end: { reason: 'time' } }); }""", {'id': sid2, 'ch': w2['ch'], 'limit': w2['limit']})
    await pg.wait_for_selector('.lb-open-end [data-act="open-new"]', timeout=20000)
    t = await pg.evaluate("() => document.querySelector('.lb-open-end .end-title').textContent")
    o2 = await pg.evaluate("import('./js/progress.js').then((P) => P.openState())")
    check(sc, 'a lost season ends the run ("המסע נגמר"); the record keeps 1 season and its points', 'המסע נגמר' in t and o2['run'] is None and o2['bestSeasons'] == 1 and o2['bestScore'] == pts, [t, o2])
    await pg.reload(); await pg.wait_for_selector('.lb-home', timeout=120000); await pg.wait_for_timeout(1200)
    c2 = await pg.evaluate(CARD)
    check(sc, 'after a reload the home card shows the record', c2 and 'השיא שלך: 1 עונות' in c2['text'], c2)
    calls = dict(sink.calls) if sink is not None and hasattr(sink, 'calls') else {}
    check(sc, 'rr_finish and verify were never called', not calls.get('rr_finish') and not calls.get('verify'), calls)
    await ctx.close()

async def main():
    FB.banner(MODE)
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=ARGS)
        for vp in VPS:
            if want('locked'): await run_locked(b, vp)
            if want('play'): await run_play(b, vp)
        await b.close()
    for s in SINKS: FB.assert_clean(s)
    check('all', 'no same-origin request failed (no 404)', not BAD, BAD[:10])
    fails = [r for r in RESULTS if not r[2]]
    log(f'{len(RESULTS) - len(fails)} passed, {len(fails)} failed, {len(ERRS)} page errors')
    for e in ERRS: log('ERR', e)
    sys.exit(1 if fails or ERRS else 0)

asyncio.run(main())
