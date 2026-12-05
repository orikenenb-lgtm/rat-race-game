#!/usr/bin/env python3
# מסלול חיים — browser suite of the globe screen (life.html → "גלובוס"; js/lifesim/ui/views/globe.js, js/lifesim/globe/**).
# Local only: nothing here talks to a server; the shared Supabase guard is installed like in every browser suite.
#   serve the checkout:  python3 -m http.server 14930 --bind 127.0.0.1      (from the repository root)
#   run:                 PYTHONDONTWRITEBYTECODE=1 python3 tests/lifesim_globe_e2e.py [base_url=http://127.0.0.1:14930/] [--only=a,b,…]
# Sections: lazy (no three.js before the globe is opened; none at all with the flag off) · render (the globe is really
# drawn: pixel sampling) · pick (a country by its point on the screen, a marker, the empty sea) · cards (every number on
# the country and asset cards equals the engine's model of the saved state) · list (the list alternative carries the same
# data) · keys (the keyboard path: globe keys, chips, bounded zoom) · act (a decision from an asset card: sheet → once) ·
# fallback (no WebGL → list; context lost → list → retry) · chapters (22, a planned one is never open or done) · touch ·
# layout (390 and 1280) · landscape (844×390: the globe on the first screen) · axe · shots.
# THE RENDERER HERE IS SOFTWARE (no GPU): this suite says the globe is drawn and usable, nothing about speed on a phone.
# Screenshots: $RR_SHOTS or /home/claude/audit/shots/life-globe/.
import asyncio, json, os, sys
from playwright.async_api import async_playwright
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import fakebackend as FB
HERE = os.path.dirname(os.path.abspath(__file__))
MODE = 'offline'
BASE = FB.base_url('http://127.0.0.1:14930/')
OPT = dict(a[2:].split('=', 1) if '=' in a else (a[2:], '1') for a in sys.argv[1:] if a.startswith('--'))
ONLY = set(OPT['only'].split(',')) if OPT.get('only') else None
SHOT = os.environ.get('RR_SHOTS', '/home/claude/audit/shots/life-globe') + '/'
AXE = os.path.join(HERE, 'vendor', 'axe-core', 'axe.min.js')
LIFE = BASE + 'life.html?ff=lifesim'
ARGS = FB.chrome_args(MODE, ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
TO = 90000
results = []; SINKS = []; ERRS = []
def log(*a): print(*a, flush=True)
def check(cond, msg):
    results.append((bool(cond), msg)); log(('PASS ' if cond else 'FAIL ') + msg); return bool(cond)
def want(name): return ONLY is None or name in ONLY
DESK = {'width': 1280, 'height': 800}; P390 = {'width': 390, 'height': 844}; LAND = {'width': 844, 'height': 390}

async def new_page(b, vp, name='', reduced='reduce', touch=False, init=None, scheme='light'):
    ctx = await b.new_context(**FB.new_context_kwargs(), viewport=vp, reduced_motion=reduced, has_touch=touch, color_scheme=scheme)
    SINKS.append(await FB.install(ctx, None))
    if init: await ctx.add_init_script(init)
    ctx.set_default_timeout(TO); pg = await ctx.new_page(); pg.reqs = []
    pg.on('request', lambda r: pg.reqs.append(r.url))
    pg.on('pageerror', lambda e: (ERRS.append(f'{name}: {e}'), log('PAGEERR', name, e)))
    pg.on('console', lambda m: (ERRS.append(f'{name}: {m.text}'), log('CONSOLE', name, m.text)) if m.type == 'error' and 'Failed to load resource' not in m.text else None)
    return ctx, pg

# A life built IN THE PAGE by the real engine (no hand-written save): works, owns a storage unit run by an agent, a studio,
# fund units and — once chapter 3 opened — a flat in Portugal. kind 'plain': a life with nothing but a job.
BUILD = """async (opt) => {
  const L = await import('./js/lifesim/index.js'), G = L.game, P = L.property;
  const st = L.generateOpening(opt.seed || 7, { bg: opt.bg || 'rich' });
  const give = (a) => { L.ledger.post(st, 'm' + st.month + ':test:gift:' + (st.ledger.seq + 1), 'test', 'test capital', [['A:cash', a], ['I:other', -a]]); st.household.cash += a; };
  const month = (n = 1) => { for (let i = 0; i < n; i++) { const c = L.POLICIES.steady(st); if (c.apply) st.plan.apply = c.apply; st.plan.plan = { extra: 0, study: 0, side: 0, people: 1 }; G.advance(st, 30, { hooks: {} }); } };
  if (opt.kind !== 'plain') {
    give(90000000); month(8); G.advance(st, 10, { hooks: {} });
    let o = P.genOffer(st, 'storage', 1); P.buy(st, o, { manage: 'agent', checked: true }); o = P.genOffer(st, 'studio', 2); P.buy(st, o, {}); L.invest.buyFund(st, 2000000);
    month(16); G.advance(st, 10, { hooks: {} });
    const f = st.world.chapter >= 3 ? L.worldDecisions.offerOf(st, 'flat_pt') : null; if (f && P.buyQuote(st, f, {}).ok) { P.buy(st, f, {}); st.world.offerN.flat_pt = f.n; month(5); G.advance(st, 10, { hooks: {} }); }
    if (opt.kind === 'sold') { P.list(st, st.world.props[1].id, true); month(2); }
  } else month(3);
  const r = L.storage.save(localStorage, 'main', st); if (opt.list) localStorage.setItem('rr2-life:ui', JSON.stringify({ globe: 'list' }));
  return { ok: r.ok, chapter: st.world.chapter, countries: st.world.countries, props: st.world.props.map((p) => p.id + ':' + p.country + ':' + p.status), problems: L.problems(st) };
}"""
MODEL = """async () => { const L = await import('./js/lifesim/index.js'); const st = L.storage.load(localStorage, 'main').state; const w = L.world.worldView(st);
  return { chapter: w.chapter, atEnd: w.atEnd, totals: w.totals, chapters: w.chapters.map((c) => [c.n, c.status]), markers: w.markers.map((m) => [m.id, m.country]),
    countries: w.countries.map((c) => ({ id: c.id, name: c.name, open: c.open, status: c.status, statusText: c.statusText, kindsText: c.kindsText, income: c.income, expense: c.expense, cashflow: c.cashflow, debts: c.debts, value: c.value,
      goals: c.goals.map((g) => [g.chapter, g.done.length, g.rows.map((r) => [r.id, r.done])]), opps: c.opportunities.map((o) => o.id), history: c.history.length,
      assets: c.assets.map((a) => ({ id: a.id, name: a.name, value: a.value, book: a.book, debt: a.debt, cashflow: a.cashflow, since: a.sinceText, financed: a.financed, partners: a.partners, state: a.state, events: a.events.length, net: a.totals ? a.totals.net : null })), sold: c.sold.map((a) => a.id) })),
    liabilities: L.liabilities(st), netWorth: L.netWorth(st), cash: st.household.cash, props: st.world.props.map((p) => [p.id, p.care, p.manage, p.status]) }; }"""
# what a country card shows, read from the DOM: the numbers carry data-v (agorot), the texts are read as text
CARD = """(id) => { const c = document.querySelector('.gl-card[data-country="' + id + '"]'); if (!c) return null; const v = (f) => { const e = c.querySelector(':scope > dl [data-f="' + f + '"]'); return e ? Number(e.dataset.v) : null; };
  const clean = (s) => s.replace(/[\\u2068\\u2069]/g, '').replace(/\\s+/g, ' ').trim();
  return { income: v('income'), expense: v('expense'), cashflow: v('cashflow'), debts: v('debts'), value: v('value'), kinds: clean(c.querySelector('[data-f="kinds"]').textContent),
    assets: [...c.querySelectorAll(':scope > .gl-assets [data-asset-btn]')].map((b) => b.dataset.assetBtn), sold: [...c.querySelectorAll('.gl-sold [data-asset-btn]')].map((b) => b.dataset.assetBtn),
    goals: [...c.querySelectorAll('.gl-goals')].map((g) => [Number(g.dataset.chapter), Number(clean(g.querySelector('[data-f="goals-done"]').textContent)), [...g.querySelectorAll('[data-goal]')].map((r) => [r.dataset.goal, r.dataset.done === '1'])]).sort((a, b) => a[0] - b[0]),
    opps: [...c.querySelectorAll('[data-opp]')].map((o) => o.dataset.opp), history: c.querySelectorAll(':scope > .gl-history > li').length, text: clean(c.textContent) }; }"""
ASSET = """(id) => { const a = document.querySelector('.gl-asset[data-asset="' + id + '"]'); if (!a) return null; const clean = (s) => s.replace(/[\\u2068\\u2069]/g, '').replace(/\\s+/g, ' ').trim(), t = (f) => clean(a.querySelector('[data-f="' + f + '"]').textContent), v = (f) => Number(a.querySelector('[data-f="' + f + '"]').dataset.v);
  return { value: v('a-value'), book: v('a-book'), debt: v('a-debt'), cashflow: v('a-flow'), since: t('since'), financed: t('financed'), partners: t('partners'), state: t('state'), events: a.querySelectorAll('.gl-history > li').length, net: a.querySelector('[data-f="a-totals"]') ? v('a-totals') : null }; }"""
G = "window.__lsGlobe"
def card_of(c): return {k: c[k] for k in ('income', 'expense', 'cashflow', 'debts', 'value')}
def clean(s): return ' '.join(s.replace('⁨', '').replace('⁩', '').split())

async def open_life(b, vp, name, kind='full', list_mode=False, **kw):
    ctx, pg = await new_page(b, vp, name=name, **kw)
    await pg.goto(LIFE); await pg.wait_for_selector('#lsApp[data-ready="1"]')
    built = await pg.evaluate(BUILD, {'seed': 7, 'kind': kind, 'list': list_mode})
    assert built['ok'] and not built['problems'], built
    await pg.goto(LIFE); await pg.wait_for_selector('#lsRoll')
    return ctx, pg, built
async def open_globe(pg, mode='3d'):
    await pg.click('[data-tab="globe"]')
    if mode == '3d': await pg.wait_for_selector('#lsGlobe[data-g3="ready"][data-mode="3d"]'); await pg.wait_for_function(f"{G} && {G}.status() === 'ready'"); await pg.evaluate(f"{G}.debug.settle()")
    else: await pg.wait_for_selector('#lsGlobe[data-mode="list"]')

async def sec_lazy(b):
    ctx, pg = await new_page(b, DESK, name='lazy-off')
    await pg.goto(BASE + 'life.html?ff=-lifesim'); await pg.wait_for_selector('#lsApp[data-screen="closed"]'); await pg.wait_for_timeout(800)
    check(not [u for u in pg.reqs if 'three' in u or 'globe3d' in u], 'lazy: with the flag off life.html fetches no three.js and no globe module')
    await ctx.close()
    ctx, pg, _ = await open_life(b, DESK, 'lazy-on'); await pg.wait_for_timeout(800)
    check(not [u for u in pg.reqs if 'vendor/three' in u or 'globe3d' in u], 'lazy: the board, the plan and the other screens never fetch three.js')
    await open_globe(pg); t = [u for u in pg.reqs if 'vendor/three' in u or 'globe3d' in u]
    check(len(t) == 2 and all('/vendor/three/build/three.module.min.js' in u or '/js/lifesim/globe/globe3d.js' in u for u in t), f'lazy: opening the globe fetches exactly the vendored three.js and the globe module ({len(t)} requests), from this site')
    check(not [u for u in pg.reqs if not u.startswith(BASE) and not u.startswith('data:')], 'lazy: nothing is fetched from another host')
    await ctx.close()

async def sec_render(b):
    for name, vp in (('desk', DESK), ('p390', P390)):
        ctx, pg, built = await open_life(b, vp, 'render-' + name, touch=name == 'p390'); await open_globe(pg)
        s = await pg.evaluate(f"{G}.debug.sample(28)"); info = await pg.evaluate(f"{G}.debug.info()")
        check(s['globe'] / s['total'] > 0.35 and s['colours'] >= 6, f"render {name}: the globe is drawn — {s['globe']} of {s['total']} sampled pixels are globe, {s['colours']} distinct colours (sea, land, countries)")
        check(info['three'] == '170' and info['calls'] >= 3 and info['textures'] == 1, f"render {name}: three r{info['three']}, {info['calls']} draw calls, {info['triangles']} triangles, one procedural texture")
        box = await pg.locator('#glFrame').bounding_box(); cv = await pg.locator('.gl-canvas').bounding_box()
        check(abs(box['width'] - cv['width']) < 2 and abs(box['height'] - cv['height']) < 2 and box['width'] >= min(300, vp['width'] - 80), f"render {name}: the canvas fills its frame ({round(cv['width'])}×{round(cv['height'])})")
        lab = await pg.evaluate("[...document.querySelectorAll('.gl-name')].map((e) => e.textContent)")
        check('ישראל' in lab, f'render {name}: the selected country is labelled on the globe ({lab})')
        cl = await pg.evaluate(f"{G}.debug.clusters()")
        check(sum(c['count'] for c in cl) == 4 and any(c['count'] == 3 and c['country'] == 'il' for c in cl) and any(c['country'] == 'pt' and c['count'] == 1 for c in cl), f'render {name}: four markers for four owned things — three at home merged into one marker with a number, one in Portugal ({cl})')
        o1 = await pg.evaluate(f"{G}.debug.outlines()")
        await pg.evaluate(f"{G}.focus('il')"); [await pg.evaluate(f"{G}.zoomBy(0.5)") for _ in range(4)]; await pg.evaluate(f"{G}.debug.settle()"); cl2 = await pg.evaluate(f"{G}.debug.clusters()")
        o2 = await pg.evaluate(f"{G}.debug.outlines()"); ids = {l['id'] for l in o2['lines']}; v2 = await pg.evaluate(f"{G}.view()")
        opened = set(built['countries']); check(len(o2['lines']) >= 13 and all(l['dashed'] and l['points'] >= 4 and l['kind'] in ('planned', 'locked') for l in o2['lines']) and not (ids & opened) and {'gr', 'jp', 'us'} <= ids and len(ids) == 15 - len(opened), f"render {name}: the dashed edge of every country that is not open is a vector line on the sphere ({len(o2['lines'])} lines; the open ones have none)")
        check(o2['scale'] > o1['scale'] * 2 and abs(o2['scale'] * (v2['dist'] - 1) - o1['scale'] * (4.1 - 1)) < 0.05 * o1['scale'] * 3.1 + 0.2, f"render {name}: the dashes keep their size on the screen at high zoom (scale {o1['scale']:.2f} → {o2['scale']:.2f} at distance {v2['dist']:.2f})")
        check(len(cl2) > len(cl) and sum(c['count'] for c in cl2) == 4, f'render {name}: zoomed in, the merged marker opens into separate markers ({len(cl)} → {len(cl2)})')
        await pg.screenshot(path=SHOT + f'render_{name}_zoomed.png'); await ctx.close()

async def sec_pick(b):
    ctx, pg, _ = await open_life(b, DESK, 'pick'); await open_globe(pg)
    await pg.evaluate(f"{G}.rotateBy(-25, 5)"); await pg.evaluate(f"{G}.debug.settle()")
    for cid, name in (('pt', 'פורטוגל'), ('il', 'ישראל'), ('gr', 'יוון'), ('de', 'גרמניה')):
        p = await pg.evaluate(f"{G}.debug.screenOf('{cid}')")
        if not p['front']: check(False, f'pick: {cid} is not on the visible side'); continue
        await pg.mouse.click(p['x'], p['y']); await pg.wait_for_selector(f'.gl-card[data-country="{cid}"]'); await pg.evaluate(f"{G}.debug.settle()")
        check(name in await pg.inner_text('#glCardH') and await pg.evaluate("document.activeElement && ['glCardH','glAssetH'].includes(document.activeElement.id)"), f'pick: a click on {name} on the globe opens its card and moves the focus to it')
        await pg.evaluate(f"{G}.rotateBy(-25, 5)") if cid == 'pt' else None; await pg.evaluate(f"{G}.debug.settle()")
    check('עוד לא נבנה' in await pg.inner_text('.gl-card[data-country="de"]') and await pg.locator('.gl-card[data-country="de"] [data-do]').count() == 0, 'pick: a country of a planned chapter opens a locked card: not built, nothing to do in it')
    # the open sea: nothing is picked, the card stays
    await pg.evaluate(f"{G}.focus('br')"); await pg.evaluate(f"{G}.debug.settle()"); await pg.evaluate(f"{G}.rotateBy(40, -10)"); await pg.evaluate(f"{G}.debug.settle()")
    box = await pg.locator('.gl-canvas').bounding_box(); before = await pg.get_attribute('.gl-card', 'data-country')
    await pg.mouse.click(box['x'] + box['width'] / 2, box['y'] + box['height'] / 2); await pg.wait_for_timeout(300)
    check(await pg.get_attribute('.gl-card', 'data-country') == before and 'אין כאן מדינה' in await pg.inner_text('#lsLive'), 'pick: a click on the open sea picks nothing and says so')
    await pg.mouse.click(box['x'] + 6, box['y'] + 6); await pg.wait_for_timeout(200)
    check(await pg.get_attribute('.gl-card', 'data-country') == before, 'pick: a click beside the globe picks nothing')
    # a single marker opens the asset itself
    await pg.evaluate(f"{G}.focus('pt')"); await pg.evaluate(f"{G}.debug.settle()"); cl = await pg.evaluate(f"{G}.debug.clusters()"); pid = [c for c in cl if c['country'] == 'pt'][0]['ids'][0]
    p = await pg.evaluate(f"{G}.debug.screenOf('pt')"); await pg.mouse.click(p['x'], p['y'] - 14); await pg.wait_for_timeout(300)
    opened = await pg.locator(f'.gl-asset[data-asset="{pid}"]').count()
    if not opened: await pg.mouse.click(p['x'], p['y'] - 8); await pg.wait_for_timeout(300); opened = await pg.locator(f'.gl-asset[data-asset="{pid}"]').count()
    check(opened == 1, 'pick: a click on a single marker opens the card of that asset')
    # a drag turns the globe and picks nothing
    v0 = await pg.evaluate(f"{G}.view()"); c0 = await pg.get_attribute('.gl-card', 'data-country')
    await pg.mouse.move(box['x'] + 200, box['y'] + 250); await pg.mouse.down(); await pg.mouse.move(box['x'] + 330, box['y'] + 280, steps=6); await pg.mouse.up(); v1 = await pg.evaluate(f"{G}.view()")
    check(abs(v1['lon'] - v0['lon']) > 5 and await pg.get_attribute('.gl-card', 'data-country') == c0, f"pick: dragging turns the globe ({v0['lon']:.0f}° → {v1['lon']:.0f}°) and does not pick")
    y0 = await pg.evaluate('window.scrollY'); await pg.mouse.move(box['x'] + 250, box['y'] + 250); [await pg.mouse.wheel(0, -400) for _ in range(30)]; zin = (await pg.evaluate(f"{G}.view()"))['dist']; [await pg.mouse.wheel(0, 400) for _ in range(40)]; zout = (await pg.evaluate(f"{G}.view()"))['dist']
    check(abs(zin - 1.75) < 0.01 and abs(zout - 5.2) < 0.01 and await pg.evaluate('window.scrollY') == y0, f'pick: the wheel zooms between fixed limits ({zin:.2f} … {zout:.2f}) and does not scroll the page')
    await ctx.close()

async def sec_cards(b):
    ctx, pg, built = await open_life(b, DESK, 'cards'); await open_globe(pg); m = await pg.evaluate(MODEL)
    check(m['chapter'] == 3 and len([c for c in m['countries'] if c['open']]) == 2 and len(m['markers']) == 4, f"cards: the life is in chapter 3 with two open countries and four owned things ({built['props']})")
    check(sum(c['debts'] for c in m['countries']) == m['liabilities'] and sum(c['value'] for c in m['countries']) + m['cash'] - m['liabilities'] == m['netWorth'], 'cards: across the countries the debts add up to every debt, and cash + values − debts is the net worth')
    for c in [c for c in m['countries'] if c['open']]:
        await pg.click(f'[data-country-btn="{c["id"]}"]'); await pg.wait_for_selector(f'.gl-card[data-country="{c["id"]}"]'); d = await pg.evaluate(CARD, c['id'])
        check(card_of(d) == card_of(c), f"cards {c['id']}: income, expenses, cash flow, debts and the conservative value on the card are the engine's numbers ({card_of(d)})")
        check(d['kinds'] == clean(c['kindsText']) and d['assets'] == [a['id'] for a in c['assets']] and d['sold'] == c['sold'], f"cards {c['id']}: the number and kinds of assets match ({d['kinds']})")
        check(d['goals'] == sorted([[g[0], g[1], [list(r) for r in g[2]]] for g in c['goals']]) and d['opps'] == c['opps'] and d['history'] == min(14, c['history']), f"cards {c['id']}: the goals (done / missing, per chapter), the opportunities and the history match")
        for a in c['assets']:
            await pg.click(f'[data-asset-btn="{a["id"]}"]'); await pg.wait_for_selector(f'.gl-asset[data-asset="{a["id"]}"]'); x = await pg.evaluate(ASSET, a['id'])
            want = {'value': a['value'], 'book': a['book'], 'debt': a['debt'], 'cashflow': a['cashflow'], 'since': clean(a['since']), 'financed': clean(a['financed']), 'partners': clean(a['partners']), 'state': clean(a['state']), 'events': a['events'], 'net': a['net']}
            check(x == want, f"cards {c['id']}/{a['id']}: when it was bought, how it was paid for, partners, its state, value, debt and what happened along the way match the state" + ('' if x == want else f' — {x} vs {want}'))
    il = await pg.evaluate(CARD, 'pt'); await pg.click('[data-country-btn="il"]'); il = await pg.evaluate(CARD, 'il')
    check('מה בדיוק נספר' in il['text'] and 'חסר:' in il['text'] or 'מתקיים:' in il['text'], 'cards: every goal says whether it holds or is missing, with "what exactly is counted"')
    await pg.click('.gl-goal-list details >> nth=0 >> summary'); check(len(await pg.inner_text('.gl-goal-list details >> nth=0 >> p')) > 40, 'cards: "what exactly is counted" opens to the full rule of the goal')
    await pg.screenshot(path=SHOT + 'cards_desk_il.png', full_page=True)
    await ctx.close()
    # a property that was sold: off the map, in the history
    ctx, pg, built = await open_life(b, DESK, 'cards-sold', kind='sold'); await open_globe(pg); m = await pg.evaluate(MODEL); il = [c for c in m['countries'] if c['id'] == 'il'][0]
    cl = await pg.evaluate(f"{G}.debug.clusters()"); d = await pg.evaluate(CARD, 'il')
    check(len(il['sold']) == 1 and il['sold'][0] not in [i for c in cl for i in c['ids']] and d['sold'] == il['sold'] and il['sold'][0] not in d['assets'], f"cards: a sold property has no marker and is not among what is owned; it is listed under what was sold ({il['sold']})")
    await pg.click('.gl-sold summary'); await pg.click(f'[data-asset-btn="{il["sold"][0]}"]'); t = await pg.inner_text('.gl-asset')
    check('נמכר ב' in t and await pg.locator('.gl-asset [data-do]').count() == 0, 'cards: its card tells the sale and offers no action')
    await ctx.close()

async def sec_list(b):
    ctx, pg, _ = await open_life(b, DESK, 'list'); await open_globe(pg); m = await pg.evaluate(MODEL); opened = [c for c in m['countries'] if c['open']]; three = {}
    for c in opened: await pg.click(f'[data-country-btn="{c["id"]}"]'); await pg.wait_for_selector(f'.gl-card[data-country="{c["id"]}"]'); three[c['id']] = await pg.evaluate(CARD, c['id'])
    closed3 = await pg.evaluate("[...document.querySelectorAll('.gl-more [data-country-btn]')].map((e) => e.dataset.countryBtn)")
    await pg.click('#glModeList'); await pg.wait_for_selector('#lsGlobe[data-mode="list"]')
    check(await pg.locator('.gl-canvas').count() == 0 and await pg.evaluate("document.activeElement.id") == 'glListH', 'list: the list view has no canvas, and the focus moves to its heading')
    for c in opened:
        d = await pg.evaluate(CARD, c['id'])
        check(d == three[c['id']], f"list {c['id']}: the card in the list is the card of the globe — the same numbers, assets, goals, opportunities, history and text")
    closed = await pg.evaluate("[...document.querySelectorAll('#glClosed > li')].map((e) => [e.dataset.country, e.dataset.status, e.querySelector('[data-f=status]').textContent])")
    wantc = [[c['id'], c['status'], c['statusText']] for c in m['countries'] if not c['open']]
    check([[x[0], x[1], clean(x[2])] for x in closed] == [[x[0], x[1], clean(x[2])] for x in wantc] and sorted(closed3) == sorted(x[0] for x in wantc), f'list: the {len(closed)} countries that are not open are listed with the same state as on the globe')
    a = opened[0]['assets'][0]; await pg.click(f'[data-asset-btn="{a["id"]}"]'); await pg.wait_for_selector(f'.gl-asset[data-asset="{a["id"]}"]')
    check((await pg.evaluate(ASSET, a['id']))['value'] == a['value'], 'list: an asset card opens from the list with the same value')
    await pg.screenshot(path=SHOT + 'list_desk.png', full_page=True)
    await pg.reload(); await pg.wait_for_selector('#lsRoll'); await pg.click('[data-tab="globe"]'); await pg.wait_for_selector('#lsGlobe[data-mode="list"]')
    check(not [u for u in pg.reqs[-40:] if 'vendor/three' in u], 'list: the choice of the list is remembered, and a list-only visit fetches no three.js')
    await ctx.close()

async def sec_keys(b):
    ctx, pg, _ = await open_life(b, DESK, 'keys'); await open_globe(pg)
    await pg.focus('#glHost'); v0 = await pg.evaluate(f"{G}.view()")
    await pg.keyboard.press('ArrowRight'); await pg.keyboard.press('ArrowRight'); await pg.keyboard.press('ArrowUp'); v1 = await pg.evaluate(f"{G}.view()")
    check(abs(v1['lon'] - v0['lon'] - 24) < 0.5 and abs(v1['lat'] - v0['lat'] - 12) < 0.5, 'keys: the arrow keys turn the globe in fixed steps')
    [await pg.keyboard.press('+') for _ in range(20)]; zin = (await pg.evaluate(f"{G}.view()"))['dist']; [await pg.keyboard.press('-') for _ in range(30)]; zout = (await pg.evaluate(f"{G}.view()"))['dist']
    [await pg.keyboard.press('ArrowUp') for _ in range(12)]; lat = (await pg.evaluate(f"{G}.view()"))['lat']
    check(abs(zin - 1.75) < 0.01 and abs(zout - 5.2) < 0.01 and abs(lat - 72) < 0.01, f'keys: zoom and tilt stop at their limits (distance {zin:.2f} … {zout:.2f}, tilt {lat:.0f}°)')
    await pg.evaluate(f"{G}.focus('pt')"); await pg.evaluate(f"{G}.debug.settle()"); await pg.focus('#glHost'); await pg.keyboard.press('Enter'); await pg.wait_for_selector('.gl-card[data-country="pt"]')
    check(await pg.evaluate("document.activeElement.id") in ('glCardH', 'glAssetH'), 'keys: Enter picks the country in the middle of the view and moves the focus to its card')
    await pg.focus('#glHost'); await pg.keyboard.press('Home'); await pg.evaluate(f"{G}.debug.settle()"); v = await pg.evaluate(f"{G}.view()"); check(abs(v['lon'] - 34.9) < 0.5, 'keys: Home turns the globe back to Israel')
    # the whole path with Tab and Enter only, never touching the canvas: tab → globe tab → chip → card → asset → action sheet → cancel
    await pg.goto(LIFE); await pg.wait_for_selector('#lsRoll'); await pg.focus('[data-tab="globe"]'); await pg.keyboard.press('Enter'); await pg.wait_for_selector('#lsGlobe')
    async def tab_to(sel, limit=80):
        for _ in range(limit):
            if await pg.evaluate(f"document.activeElement && document.activeElement.matches('{sel}')"): return True
            await pg.keyboard.press('Tab')
        return False
    ok1 = await tab_to('[data-country-btn="pt"]'); await pg.keyboard.press('Enter'); await pg.wait_for_selector('.gl-card[data-country="pt"]')
    ok2 = await tab_to('[data-asset-btn]'); await pg.keyboard.press('Enter'); await pg.wait_for_selector('.gl-asset')
    ok3 = await tab_to('.gl-asset [data-do="prop-care"]'); st0 = await pg.evaluate(MODEL); await pg.keyboard.press('Enter'); await pg.wait_for_selector('#lsDlg[open]')
    sheet = await pg.inner_text('#lsDlg'); await pg.keyboard.press('Escape'); await pg.wait_for_selector('#lsDlg:not([open])', state='attached'); st1 = await pg.evaluate(MODEL)
    check(ok1 and ok2 and ok3 and 'לדחות תיקונים' in sheet and st1['props'] == st0['props'] and await pg.evaluate("document.activeElement.dataset.do") == 'prop-care', 'keys: with Tab, Enter and Escape alone — globe tab, country, asset, a decision sheet, cancel — nothing changed and the focus is back on the button')
    names = await pg.evaluate("[...document.querySelectorAll('.gl-ctl')].map((e) => e.getAttribute('aria-label'))"); host = await pg.evaluate("(() => { const e = document.getElementById('glHost'); return [e.getAttribute('role'), e.getAttribute('aria-label').length > 40, e.tabIndex, document.querySelector('.gl-canvas').getAttribute('aria-hidden')]; })()")
    check(len(names) == 7 and all(names) and host == ['application', True, 0, 'true'], f'keys: the seven globe buttons have Hebrew names; the globe itself is one focusable control that names its keys and points to the list ({names})')
    v0 = await pg.evaluate(f"{G}.view()"); await pg.click('[data-ctl="right"]'); await pg.click('[data-ctl="in"]'); v1 = await pg.evaluate(f"{G}.view()")
    check(abs(v1['lon'] - v0['lon'] - 12) < 0.5 and v1['dist'] < v0['dist'], 'keys: the on-screen buttons turn and zoom the globe')
    await ctx.close()

async def sec_act(b):
    ctx, pg, _ = await open_life(b, DESK, 'act'); await open_globe(pg); m0 = await pg.evaluate(MODEL); pid = m0['props'][0][0]
    await pg.click(f'[data-asset-btn="{pid}"]'); await pg.click('.gl-asset [data-do="prop-care"]'); await pg.wait_for_selector('#lsDlg[open] #lsYes')
    check('לדחות תיקונים' in await pg.inner_text('#lsDlgT') and 'בלי תשלום' in await pg.inner_text('#lsDlgCost'), 'act: a decision from the asset card opens the confirmation sheet with what it means and what it costs')
    await pg.click('#lsNo'); await pg.wait_for_selector('#lsDlg:not([open])', state='attached'); check((await pg.evaluate(MODEL))['props'] == m0['props'], 'act: cancel changes nothing')
    await pg.click('.gl-asset [data-do="prop-care"]'); await pg.wait_for_selector('#lsDlg[open] #lsYes'); await pg.evaluate("() => { const b = document.getElementById('lsYes'); b.click(); b.click(); }")
    await pg.wait_for_selector('#lsGlobeRes'); m1 = await pg.evaluate(MODEL)
    check([p for p in m1['props'] if p[0] == pid][0][1] == 'minimal' and 'בוצע' in await pg.inner_text('#lsGlobeResH') and await pg.get_attribute('#lsApp', 'data-tab') == 'globe' and await pg.evaluate("document.activeElement.id") == 'lsGlobeResH', 'act: confirmed (a double click counts once): the care changed, the result is shown on the globe screen, and the focus is on it')
    check('תיקונים נדחים' in await pg.inner_text(f'.gl-asset[data-asset="{pid}"] .gl-history') if await pg.locator(f'.gl-asset[data-asset="{pid}"]').count() else True, 'act: the asset card records the decision in "what happened along the way"')
    await pg.reload(); await pg.wait_for_selector('#lsRoll'); check([p for p in (await pg.evaluate(MODEL))['props'] if p[0] == pid][0][1] == 'minimal', 'act: the decision is saved')
    # selling units of the fund: the money does not arrive today
    await open_globe(pg); cash0 = (await pg.evaluate(MODEL))['cash']; await pg.click('[data-asset-btn="fund"]'); await pg.click('.gl-asset [data-do="fund-sell"] >> nth=1'); await pg.wait_for_selector('#lsDlg[open] #lsYes')
    t = await pg.inner_text('#lsDlg'); await pg.click('#lsYes'); await pg.wait_for_selector('#lsGlobeRes'); m2 = await pg.evaluate(MODEL)
    check('לא היום' in t and m2['cash'] == cash0 and 'בדרך לחשבון' in [a for c in m2['countries'] for a in c['assets'] if a['id'] == 'fund'][0]['state'], 'act: selling the fund from its card — the sheet says the money comes in three days, and the account has not changed yet')
    await pg.screenshot(path=SHOT + 'act_desk_result.png'); await ctx.close()

NO_WEBGL = "(() => { const g = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (t, ...a) { return /webgl/.test(t) ? null : g.call(this, t, ...a); }; })()"
async def sec_fallback(b):
    ctx, pg, _ = await open_life(b, DESK, 'fallback-none', init=NO_WEBGL); await pg.click('[data-tab="globe"]'); await pg.wait_for_selector('#lsGlobe[data-mode="list"][data-g3="none"]'); m = await pg.evaluate(MODEL)
    d = await pg.evaluate(CARD, 'il'); il = [c for c in m['countries'] if c['id'] == 'il'][0]
    check('אין תצוגה תלת־ממדית' in await pg.inner_text('#glNotice') and card_of(d) == card_of(il) and d['assets'] == [a['id'] for a in il['assets']] and await pg.locator('.gl-card').count() == 2, 'fallback: without WebGL the globe screen is the list, says why, and shows the same cards')
    check(not [u for u in pg.reqs if 'vendor/three' in u], 'fallback: without WebGL three.js is not even fetched')
    await pg.screenshot(path=SHOT + 'fallback_no_webgl.png'); await ctx.close()
    ctx, pg, _ = await open_life(b, DESK, 'fallback-lost'); await open_globe(pg); st0 = await pg.evaluate(STATE_TEXT)
    await pg.evaluate(f"{G}.debug.lose()"); await pg.wait_for_selector('#lsGlobe[data-mode="list"][data-g3="lost"]')
    check('הכרטיס הגרפי' in await pg.inner_text('#glNotice') and await pg.locator('.gl-card').count() == 2 and await pg.evaluate(STATE_TEXT) == st0, 'fallback: when the graphics context is lost the screen becomes the list at once, says why, and the game is untouched')
    await pg.screenshot(path=SHOT + 'fallback_context_lost.png')
    await pg.click('#glRetry'); await pg.wait_for_selector('#lsGlobe[data-mode="3d"][data-g3="ready"]'); s = await pg.evaluate(f"{G}.debug.sample(20)")
    check(s['globe'] / s['total'] > 0.3 and s['colours'] >= 6 and await pg.locator('.gl-canvas').count() == 1, 'fallback: "try the globe again" builds a new globe that is really drawn — one canvas, not two')
    await pg.evaluate(f"{G}.debug.lose()"); await pg.wait_for_selector('#lsGlobe[data-g3="lost"]'); await pg.evaluate(f"{G}.debug.restore()"); await pg.wait_for_selector('#lsGlobe[data-mode="3d"][data-g3="ready"]'); s2 = await pg.evaluate(f"{G}.debug.sample(20)")
    check(s2['globe'] / s2['total'] > 0.3 and s2['colours'] >= 6, 'fallback: a context that the browser restores brings the globe back, drawn')
    await ctx.close()
    ctx, pg = await new_page(b, DESK, name='fallback-404'); await ctx.route('**/js/lifesim/globe/globe3d.js', lambda r: r.abort())
    await pg.goto(LIFE); await pg.wait_for_selector('#lsApp[data-ready="1"]'); await pg.evaluate(BUILD, {'seed': 7, 'kind': 'full'}); await pg.goto(LIFE); await pg.wait_for_selector('#lsRoll'); ERRS_before = len(ERRS)
    await pg.click('[data-tab="globe"]'); await pg.wait_for_selector('#lsGlobe[data-mode="list"][data-g3="failed"]')
    check('לא נטענה' in await pg.inner_text('#glNotice') and await pg.locator('.gl-card').count() == 2 and await pg.locator('#glRetry').count() == 1, 'fallback: when the 3D module does not arrive the list is shown with a way to try again — not an empty frame')
    del ERRS[ERRS_before:]; await ctx.close()
STATE_TEXT = "localStorage.getItem('rr2-life:main')"

async def sec_chapters(b):
    ctx, pg, _ = await open_life(b, DESK, 'chapters'); await open_globe(pg); m = await pg.evaluate(MODEL)
    await pg.click('#glChapters summary'); rows = await pg.evaluate("[...document.querySelectorAll('.gl-chlist > li')].map((e) => [Number(e.dataset.ch), e.dataset.status, e.querySelector('.gl-chs').textContent])")
    check([[r[0], r[1]] for r in rows] == [list(c) for c in m['chapters']] and len(rows) == 22, 'chapters: all 22 chapters are listed with the state the engine gives them')
    planned = [r for r in rows if r[1] == 'planned']
    check(len(planned) == 19 and all('עוד לא נבנה' in r[2] and 'הושלם' not in r[2] and 'נוכחי' not in r[2] for r in planned) and [r[1] for r in rows[:3]] == ['done', 'done', 'current'], 'chapters: 1 and 2 are done, 3 is the current one, and each of the 19 planned chapters says it is not built — none is shown as open or done')
    check('פרק 3 מתוך 22' in clean(await pg.inner_text('.gl-chapter')) and 'מעבר לים' in await pg.inner_text('#glChH'), 'chapters: the top of the screen names the chapter being played')
    await pg.locator('#glChapters').screenshot(path=SHOT + 'chapters_list.png'); await ctx.close()
    ctx, pg, built = await open_life(b, DESK, 'chapters-plain', kind='plain'); await open_globe(pg); m = await pg.evaluate(MODEL)
    check(m['chapter'] == 1 and len(m['markers']) == 0 and await pg.evaluate(f"{G}.debug.clusters().length") == 0 and 'אין כאן נכסים' in await pg.inner_text('.gl-card'), 'chapters: a life with only a job — chapter 1, no marker on the globe, and the card says there are no assets')
    check(await pg.locator('.gl-more [data-country-btn="pt"]').count() == 1 and 'תיפתח בפרק 3' in clean(await pg.evaluate("(async () => { document.querySelector('.gl-more summary').click(); document.querySelector('[data-country-btn=pt]').click(); await new Promise((r) => setTimeout(r, 300)); return document.querySelector('.gl-card').textContent; })()")), 'chapters: Portugal is locked until chapter 3 and says so')
    await ctx.close()

async def sec_touch(b):
    ctx, pg, _ = await open_life(b, P390, 'touch', touch=True); await open_globe(pg); box = await pg.locator('.gl-canvas').bounding_box()
    cdp = await ctx.new_cdp_session(pg); cx, cy = box['x'] + box['width'] / 2, box['y'] + box['height'] / 2
    async def touch(kind, pts): await cdp.send('Input.dispatchTouchEvent', {'type': kind, 'touchPoints': [{'x': x, 'y': y, 'id': i} for i, (x, y) in enumerate(pts)]})
    v0 = await pg.evaluate(f"{G}.view()"); y0 = await pg.evaluate('window.scrollY')
    await touch('touchStart', [(cx, cy)]); [await touch('touchMove', [(cx + 12 * i, cy + 3 * i)]) for i in range(1, 9)]; await touch('touchEnd', []); v1 = await pg.evaluate(f"{G}.view()")
    check(abs(v1['lon'] - v0['lon']) > 8 and await pg.evaluate('window.scrollY') == y0, f"touch: one finger turns the globe ({v0['lon']:.0f}° → {v1['lon']:.0f}°) and the page does not scroll")
    await touch('touchStart', [(cx - 30, cy), (cx + 30, cy)]); [await touch('touchMove', [(cx - 30 - 8 * i, cy), (cx + 30 + 8 * i, cy)]) for i in range(1, 9)]; await touch('touchEnd', []); v2 = await pg.evaluate(f"{G}.view()")
    check(v2['dist'] < v1['dist'] - 0.3, f"touch: two fingers moving apart zoom in ({v1['dist']:.2f} → {v2['dist']:.2f})")
    await pg.evaluate(f"{G}.zoomBy(3)"); await pg.evaluate(f"{G}.focus('pt')"); await pg.evaluate(f"{G}.debug.settle()"); p = await pg.evaluate(f"{G}.debug.screenOf('pt')")
    await pg.touchscreen.tap(p['x'], p['y'] + 4); await pg.wait_for_selector('.gl-card[data-country="pt"]'); check(True, 'touch: a tap on a country opens its card')
    await ctx.close()

MEASURE = """() => { const vw = document.documentElement.clientWidth, over = document.documentElement.scrollWidth - vw, small = [], out = [], root = document.getElementById('lsApp');
  for (const e of root.querySelectorAll('button, a[href], summary')) { const r = e.getBoundingClientRect(); if (!r.width || !r.height || e.closest('details:not([open]) > :not(summary)')) continue;
    if (r.height < 43.5 || r.width < 43.5) small.push((e.dataset.k || e.id || e.className) + ' ' + Math.round(r.width) + '×' + Math.round(r.height)); if (r.left < -1 || r.right > vw + 1) out.push((e.dataset.k || e.id) + ' ' + Math.round(r.left) + '…' + Math.round(r.right)); }
  for (const e of root.querySelectorAll('.ls-panel, h1, h2, h3, p, li, dd, .gl-frame')) { const r = e.getBoundingClientRect(); if (r.width && (r.left < -1 || r.right > vw + 1)) out.push((e.className || e.tagName) + ' ' + Math.round(r.left) + '…' + Math.round(r.right)); }
  const clip = [...root.querySelectorAll('.ls-tab, .gl-chip, .gl-ctl, .gl-nums dd, .gl-asset-btn')].filter((e) => e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1).map((e) => (e.dataset.k || e.className) + ' ' + e.scrollWidth + '>' + e.clientWidth);
  const fs = [...root.querySelectorAll('.ls-tab-nm, .gl-name, .gl-count, .gl-nums dt, small, .b')].map((e) => parseFloat(getComputedStyle(e).fontSize)).filter((x) => x < 11.9);
  return { over, small, out, clip, tiny: fs.length }; }"""
async def sec_layout(b):
    for name, vp in (('p390', P390), ('desk', DESK)):
        ctx, pg, _ = await open_life(b, vp, 'layout-' + name, touch=name == 'p390'); await open_globe(pg)
        for screen in ('3d', '3d-asset', 'list'):
            if screen == '3d-asset': await pg.click('[data-asset-btn] >> nth=0'); await pg.wait_for_selector('.gl-asset')
            if screen == 'list': await pg.click('#glModeList'); await pg.wait_for_selector('#glListH'); await pg.click('#glChapters summary')
            r = await pg.evaluate(MEASURE)
            check(r['over'] <= 0 and not r['out'] and not r['small'] and not r['clip'] and not r['tiny'], f"layout {name} {screen}: no sideways scroll, nothing outside the screen, every control at least 44 px, no clipped text, no text under 12 px" + ('' if not (r['out'] or r['small'] or r['clip'] or r['tiny'] or r['over'] > 0) else f' — {json.dumps(r, ensure_ascii=False)[:400]}'))
        await pg.click('#glMode3d'); await pg.wait_for_selector('#lsGlobe[data-mode="3d"]'); await pg.evaluate('window.scrollTo(0, 0)'); fr = await pg.locator('#glFrame').bounding_box()
        check(fr['y'] + fr['height'] * 0.5 < vp['height'], f"layout {name}: at least half of the globe is on the first screen (frame top {round(fr['y'])}, height {round(fr['height'])})")
        tabs = await pg.evaluate("[...document.querySelectorAll('.ls-tab')].map((e) => Math.round(e.getBoundingClientRect().top))"); check(len(tabs) == 6 and len(set(tabs)) == 1, f'layout {name}: the six tabs sit in one row')
        await ctx.close()

# a phone held sideways (844 × 390): the globe is on the FIRST screen (the review, S7)
async def sec_landscape(b):
    for touch in (True,):
        ctx, pg, _ = await open_life(b, LAND, 'landscape', touch=touch); await open_globe(pg); await pg.evaluate('window.scrollTo(0, 0)')
        cv = await pg.locator('.gl-canvas').bounding_box(); s = await pg.evaluate(f"{G}.debug.sample(20)")
        check(cv['y'] >= 0 and cv['y'] + cv['height'] <= LAND['height'] + 1 and cv['height'] >= 170 and cv['width'] >= 170, f"landscape 844×390: the whole globe is on the first screen without scrolling (top {round(cv['y'])}, {round(cv['width'])}×{round(cv['height'])} of {LAND['height']})")
        check(s['globe'] / s['total'] > 0.3 and s['colours'] >= 5, f"landscape: and it is really drawn there ({s['globe']} of {s['total']} sampled pixels)")
        card = await pg.locator('.gl-side .gl-card h2').bounding_box(); ctl = await pg.locator('.gl-ctls').bounding_box()
        check(card['y'] < LAND['height'] and ctl['y'] < LAND['height'] + 60, f"landscape: the country card starts beside it on the first screen (card top {round(card['y'])})")
        r = await pg.evaluate(MEASURE); check(r['over'] <= 0 and not r['out'] and not r['clip'] and not r['tiny'], 'landscape: no sideways scroll, nothing outside the screen, no clipped text, no text under 12 px' + ('' if not (r['out'] or r['clip'] or r['tiny'] or r['over'] > 0) else f' — {json.dumps(r, ensure_ascii=False)[:300]}'))
        pt = await pg.evaluate(f"{G}.debug.screenOf('il')"); await pg.mouse.click(pt['x'], pt['y']); await pg.wait_for_timeout(200)
        check(await pg.get_attribute('.gl-side .gl-card', 'data-country') == 'il', 'landscape: a tap on the globe still picks the country')
        await pg.screenshot(path=SHOT + 'landscape_844x390.png'); await ctx.close()

AXE_RUN = """async () => { const r = await axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa','best-practice'] }, resultTypes: ['violations'] });
  return r.violations.map(v => ({ id: v.id, impact: v.impact, nodes: v.nodes.slice(0, 3).map(n => n.target.join(' ') + ' :: ' + (n.failureSummary || '').split('\\n').slice(1, 2).join(' ').slice(0, 140)) })); }"""
async def sec_axe(b):
    if not os.path.exists(AXE): log('N/A axe: tests/vendor/axe-core/axe.min.js not found'); return
    for name, vp, scheme in (('desk-light', DESK, 'light'), ('p390-light', P390, 'light'), ('p390-dark', P390, 'dark')):
        ctx, pg, _ = await open_life(b, vp, 'axe-' + name, scheme=scheme); await open_globe(pg); allv = []; n = 0
        async def run(screen):
            nonlocal n; n += 1
            await pg.evaluate("document.fonts.ready"); await pg.add_script_tag(path=AXE) if not await pg.evaluate("typeof axe !== 'undefined'") else None
            v = await pg.evaluate(AXE_RUN); ser = [x for x in v if x['impact'] in ('critical', 'serious')]; mod = [x['id'] for x in v if x['impact'] not in ('critical', 'serious')]
            log(f'  axe {name} {screen}: serious/critical {len(ser)}, other {mod}'); allv.extend(f"{screen}: {x['id']} ({x['impact']}) {x['nodes'][:2]}" for x in ser); return mod
        other = await run('globe'); await pg.click('[data-asset-btn] >> nth=0'); await pg.wait_for_selector('.gl-asset'); other += await run('asset card')
        await pg.click('.gl-asset [data-do] >> nth=0'); await pg.wait_for_selector('#lsDlg[open]'); other += await run('decision sheet'); await pg.click('#lsNo')
        await pg.click('[data-country-btn="pt"]'); await pg.wait_for_selector('.gl-card[data-country="pt"]'); other += await run('country abroad')
        await pg.click('#glModeList'); await pg.wait_for_selector('#glListH'); await pg.click('#glChapters summary'); other += await run('list + chapters')
        check(not allv, f'axe {name}: 0 critical / serious violations on {n} screens' + (' — ' + ' | '.join(allv[:5]) if allv else ''))
        check(not other, f'axe {name}: no moderate / minor violation either ({sorted(set(other))})')
        await ctx.close()

async def sec_shots(b):
    for name, vp in (('desk', DESK), ('p390', P390)):
        ctx, pg, _ = await open_life(b, vp, 'shots-' + name, touch=name == 'p390'); await open_globe(pg)
        await pg.screenshot(path=SHOT + f'{name}_01_globe.png'); await pg.screenshot(path=SHOT + f'{name}_02_globe_full.png', full_page=True)
        await pg.click('[data-country-btn="pt"]'); await pg.evaluate(f"{G}.debug.settle()"); await pg.screenshot(path=SHOT + f'{name}_03_portugal.png')
        await pg.click('[data-asset-btn] >> nth=0'); await pg.wait_for_selector('.gl-asset'); await pg.locator('.gl-card').screenshot(path=SHOT + f'{name}_04_asset_card.png')
        await pg.click('.gl-asset [data-do="prop-list"] >> nth=0'); await pg.wait_for_selector('#lsDlg[open]'); await pg.screenshot(path=SHOT + f'{name}_05_sale_sheet.png'); await pg.click('#lsNo')
        await pg.click('#glModeList'); await pg.wait_for_selector('#glListH'); await pg.screenshot(path=SHOT + f'{name}_06_list.png', full_page=True)
        await pg.click('[data-tab="board"]'); await pg.wait_for_selector('#lsRoll'); await pg.screenshot(path=SHOT + f'{name}_07_board_new_squares.png', full_page=True)
        await ctx.close()
    check(True, 'shots: screenshots written to ' + SHOT)

async def main():
    os.makedirs(SHOT, exist_ok=True)
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=ARGS)
        secs = [('lazy', sec_lazy), ('render', sec_render), ('pick', sec_pick), ('cards', sec_cards), ('list', sec_list), ('keys', sec_keys), ('act', sec_act), ('fallback', sec_fallback), ('chapters', sec_chapters), ('touch', sec_touch), ('layout', sec_layout), ('landscape', sec_landscape), ('axe', sec_axe), ('shots', sec_shots)]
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
