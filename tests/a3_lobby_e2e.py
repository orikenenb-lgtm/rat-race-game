# A3 lobby lane end to end (audit PLAN 2026-11-28) — the lobby with the stub game (tests/stubs) + the fake backend, offline only.
#   T33  home: no "יאללה"; one gold primary; with a saved game the first .primary is "▶ להמשיך · {map} · חודש N" (data-act=continue-free)
#   T38  the trail: ≤ 3 lock glyphs, the next map named with how it opens, "+N מפות בהמשך"
#   T08  profile totals from fixtures (an old 4-world save, a practice-only player): "★ T / 75", "X / 25 מפות הושלמו", 🎓 badges; P.stars unchanged
#   T07  ?join=CODE asks first: no rr_join_group before "להצטרף לקבוצה"; "לא עכשיו" drops the link; a guest joins only through the invite form
#   T16  a ranked game without a server day key does not start (toast); a day that flips between the two reads does not start; with the key
#        the cfg carries the server's key (never the device date)
#   T14 / T35  a lost game (10 %, DQ 88) gets no positive sentence; 1 primary + ≤ 3 secondary actions, the rest under "עוד אפשרויות";
#        a won game whose next map opened → "למפה הבאה" is the primary
#   T09  the win that finishes the last map announces ∞ once (primary "♾️ לכלכלה הפתוחה"); the next end does not
# Copies: SRC=<checkout> COPY_DIR=/tmp/a3-copies PORT_BASE=14100 bash tests/serve_copies.sh
# Run:    python3 tests/a3_lobby_e2e.py [http://localhost:14101/] [--shots=DIR]
import asyncio, json, os, sys, time
from playwright.async_api import async_playwright
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import fakebackend as FB
OPT = dict(a[2:].split('=', 1) if '=' in a else (a[2:], '1') for a in sys.argv[1:] if a.startswith('--'))
BASE = FB.base_url(f"http://localhost:{int(os.environ.get('PORT_BASE', '14100')) + 1}/")
SHOTS = OPT.get('shots')
ARGS = FB.chrome_args('offline', ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
DESK = {'width': 1280, 'height': 800}; PHONE = {'width': 390, 'height': 844}
IDS = ['w%d' % i for i in range(1, 26)]
RESULTS = []
def log(*a): print(time.strftime('%H:%M:%S'), *a, flush=True)
def check(name, cond, detail=''):
    RESULTS.append((name, bool(cond))); log('PASS' if cond else 'FAIL', name, '' if cond else str(detail)[:600]); return bool(cond)
def seed_js(prog=None, extra=None):
    """localStorage seeded ONCE per context (a reload keeps what the page wrote)."""
    js = "localStorage.setItem('rr2-onboarded','1');"
    body = ''
    if prog is not None: body += "localStorage.setItem('rr2-progress', %s);" % json.dumps(json.dumps(prog))
    for k, v in (extra or {}).items(): body += "localStorage.setItem(%s, %s);" % (json.dumps(k), json.dumps(json.dumps(v)))
    return js + ("if (!localStorage.getItem('a3-seeded')) { localStorage.setItem('a3-seeded','1'); %s }" % body if body else '')
async def page(b, fb, vp, prog=None, extra=None):
    ctx = await b.new_context(**FB.new_context_kwargs(), viewport=vp)
    await FB.install_mode(ctx, fb, 'offline')
    await ctx.add_init_script(seed_js(prog, extra))
    pg = await ctx.new_page(); pg.__errs = []
    pg.on('pageerror', lambda e: (pg.__errs.append(str(e)), log('PAGEERR', e)))
    return ctx, pg
async def shot(pg, name):
    if SHOTS: os.makedirs(SHOTS, exist_ok=True); await pg.screenshot(path=os.path.join(SHOTS, name + '.png'))
async def home(pg, url=None):
    await pg.goto(url or BASE); await pg.wait_for_selector('.lb-home')
    await pg.wait_for_timeout(1500)   # game.js (stub) lands → home redraws once
async def started(pg, action, timeout=20000):
    n = await pg.evaluate('(window.__cfgs || []).length')
    await action()
    await pg.wait_for_function(f'(window.__cfgs || []).length > {n}', timeout=timeout)
    await pg.wait_for_selector('#start', state='hidden')
    return await pg.evaluate('window.__lastCfg')
async def register(pg, nick):
    return await pg.evaluate("(n) => import('./js/net.js').then(async ({ net }) => { await net.register(n); return net.me().id; })", nick)

async def run_home(b, fb, vp, tag):
    # new player (guest)
    ctx, pg = await page(b, fb, vp)
    await home(pg)
    t = await pg.inner_text('#lobby-root')
    check(f'[{tag}] T33 new player: no "יאללה" on home', 'יאללה' not in t)
    prim = await pg.evaluate("() => [...document.querySelectorAll('#lobby-root .primary')].filter((x) => x.getClientRects().length).map((x) => x.dataset.act || x.textContent.trim())")
    check(f'[{tag}] T33 new player: one gold primary on home (the mission)', len(prim) == 1 and prim[0] == 'world', prim)
    mg = await pg.inner_text('.lb-mission-go')
    check(f'[{tag}] T33 the mission button names its map ("לשחק בשכונה ←")', mg.strip() == 'לשחק בשכונה ←', mg)
    nb = await pg.inner_text('#lbDaily [data-form="nick"] button')
    check(f'[{tag}] T33 the nickname button says "לשמור כינוי" (not gold)', nb.strip() == 'לשמור כינוי' and not await pg.locator('#lbDaily [data-form="nick"] button.primary').count(), nb)
    tr = await pg.evaluate("""() => { const ol = document.querySelector('.map-trail'); const li = [...ol.querySelectorAll('li')];
      const locks = li.filter((x) => x.classList.contains('is-locked') && x.getClientRects().length);
      return { locks: locks.length, glyphs: (ol.textContent.match(/🔒/g) || []).length, names: locks.map((x) => x.textContent.trim()), more: (ol.querySelector('.more') || {}).textContent || '', n: li.length }; }""")
    check(f'[{tag}] T38 trail: ≤ 3 lock glyphs, each locked step named with how it opens', tr['locks'] >= 1 and tr['glyphs'] <= 3 and all('לפתוח:' in x for x in tr['names']), tr)
    check(f'[{tag}] T38 trail: the next map (העיר הגדולה) + the next world teased, "+N מפות בהמשך"', 'העיר הגדולה' in tr['names'][0] and len(tr['names']) == 2 and 'עולם 2' in tr['names'][1] and tr['more'].startswith('+') and 'מפות בהמשך' in tr['more'], tr)
    await shot(pg, f'home_new_{tag}')
    await ctx.close()
    # returning player with a saved game in w4 (stub save format) + progress
    prog = {'v': 1, 'stars': {'w1': 3, 'w2': 2}, 'best': {'w1': 14, 'w2': 30}, 'cleared': {'w3': True}, 'gamesPlayed': 5, 'wins': 3, 'learnGames': 1,
            'tutorialDone': True, 'onboarded': True, 'seenWorlds': ['w1', 'w2', 'w3', 'w4'], 'lastSeenWorld': 'w4'}
    sv = {'cfg': {'worldId': 'w4', 'charId': 'founder', 'mode': 'free', 'seed': 5}, 'state': {'month': 12}, 'month': 12, 'worldId': 'w4', 'charName': 'יזמת'}
    ctx, pg = await page(b, fb, vp, prog, {'rr2-save-free-w4': sv})
    await home(pg); await pg.wait_for_selector('[data-act="continue-free"]', timeout=15000)
    first = await pg.evaluate("() => { const p = [...document.querySelectorAll('#lobby-root .primary')].find((x) => x.getClientRects().length); return p ? { act: p.dataset.act, id: p.dataset.id, t: p.textContent.trim() } : null; }")
    check(f'[{tag}] T33 with a saved game the first gold button is "▶ להמשיך · עמק העתיד · חודש 12"', first and first['act'] == 'continue-free' and first['id'] == 'w4' and first['t'] == '▶ להמשיך · עמק העתיד · חודש 12', first)
    prim = await pg.evaluate("() => [...document.querySelectorAll('#lobby-root .primary')].filter((x) => x.getClientRects().length).length")
    check(f'[{tag}] T33 one gold primary (the mission button is secondary now)', prim == 1 and not await pg.locator('.lb-mission-go.primary').count(), prim)
    tag3 = await pg.inner_text('.map-card[data-id="w3"] .map-tags')
    check(f'[{tag}] T08 home: the practice-only map w3 carries "🎓 הושלם בתרגול"', '🎓 הושלם בתרגול' in tag3, tag3)
    await shot(pg, f'home_returning_{tag}')
    cfg = await started(pg, lambda: pg.click('[data-act="continue-free"]'))
    check(f'[{tag}] T33 "להמשיך" resumes the saved w4 game', cfg and cfg.get('worldId') == 'w4' and cfg.get('resume') is True, cfg)
    await ctx.close()

async def run_profile(b, fb, vp, tag):
    FIX = {
        'old4': ({'v': 1, 'stars': {'w1': 3, 'w2': 3, 'w3': 3, 'w4': 3}, 'best': {'w1': 12, 'w2': 20, 'w3': 25, 'w4': 30}, 'gamesPlayed': 9, 'wins': 4, 'tutorialDone': True}, 12, 4, 0),
        'practice': ({'v': 1, 'stars': {}, 'best': {}, 'cleared': {w: True for w in IDS[:5]}, 'learnGames': 5, 'tutorialDone': True}, 0, 5, 5),
    }
    for k, (prog, stars, done, badges) in FIX.items():
        ctx, pg = await page(b, fb, vp, prog)
        await home(pg); await pg.click('.lb-player'); await pg.wait_for_selector('.pf-head')
        r = await pg.evaluate("""() => ({ total: document.querySelector('.pf-total').getAttribute('aria-label'), vis: document.querySelector('.pf-total').textContent.trim(),
          done: document.querySelector('.pf-done').getAttribute('aria-label'), dvis: document.querySelector('.pf-done').textContent.trim(),
          badges: [...document.querySelectorAll('.pf-w .pf-practice')].map((x) => x.closest('.pf-w').dataset.id), stars: JSON.parse(localStorage.getItem('rr2-progress')).stars })""")
        check(f'[{tag}] T08 {k}: "★ {stars} / 75" and "{done} / 25 מפות הושלמו"', r['total'] == f'{stars} כוכבים מתוך 75' and r['vis'] == f'★ {stars} / 75' and r['done'] == f'{done} מתוך 25 מפות הושלמו' and f'{done} / 25' in r['dvis'], r)
        check(f'[{tag}] T08 {k}: {badges} "🎓 הושלם בתרגול" badges', len(r['badges']) == badges and (not badges or r['badges'] == IDS[:5]), r['badges'])
        check(f'[{tag}] T08 {k}: stored stars unchanged', all((r['stars'].get(w) or 0) == v for w, v in prog['stars'].items()), r['stars'])
        if k == 'practice': await pg.locator('.pf-worlds').scroll_into_view_if_needed(); await shot(pg, f'profile_practice_{tag}')
        await ctx.close()

async def run_join(b, fb, vp, tag):
    ctx, A = await page(b, fb, vp)
    await home(A); await register(A, 'טסט־A3א')
    g = await A.evaluate("() => import('./js/net.js').then(({ net }) => net.createGroup('טסט קבוצת A3'))")
    code = g['code']
    await ctx.close()
    ctx, B = await page(b, fb, vp)
    await home(B); await register(B, 'טסט־A3ב')
    n0 = fb.calls['rr_join_group']
    await home(B, BASE + '?join=' + code); await B.wait_for_selector('.lb-invite.is-ask'); await B.wait_for_timeout(1500)
    h = await B.inner_text('.lb-invite h2')
    check(f'[{tag}] T07 a player opening ?join= is asked first ("להצטרף לקבוצה עם קוד ההזמנה {code}?")', h.startswith('להצטרף לקבוצה') and code in h, h)
    check(f'[{tag}] T07 no rr_join_group before the player accepts', fb.calls['rr_join_group'] == n0, fb.calls['rr_join_group'] - n0)
    first = await B.evaluate("() => [...document.querySelectorAll('#lobby-root .primary')].find((x) => x.getClientRects().length)?.dataset.act")
    check(f'[{tag}] T07 the invite owns the gold button', first == 'join-accept', first)
    await shot(B, f'join_ask_{tag}')
    await B.click('[data-act="join-decline"]'); await B.wait_for_timeout(600)
    check(f'[{tag}] T07 "לא עכשיו": the card is gone, the link dropped, nothing sent', not await B.locator('.lb-invite').count() and 'join=' not in B.url and fb.calls['rr_join_group'] == n0, B.url)
    await home(B, BASE + '?join=' + code); await B.wait_for_selector('.lb-invite.is-ask')
    await B.click('[data-act="join-accept"]'); await B.wait_for_selector('.gp-code', timeout=20000)
    check(f'[{tag}] T07 "להצטרף לקבוצה" joins (one rr_join_group) and opens the group', fb.calls['rr_join_group'] == n0 + 1 and 'join=' not in B.url, fb.calls['rr_join_group'] - n0)
    await ctx.close()
    # a guest: the invite's own form joins; a nickname saved from the profile does not
    ctx, C = await page(b, fb, vp)
    n1 = fb.calls['rr_join_group']
    await home(C, BASE + '?join=' + code); await C.wait_for_selector('.lb-invite')
    bt = await C.inner_text('.lb-invite [data-form="nick"] button')
    check(f'[{tag}] T07/T33 guest: the invite button says "לבחור כינוי ולהצטרף"', bt.strip() == 'לבחור כינוי ולהצטרף', bt)
    G = await C.evaluate(GEOM)
    check(f'[{tag}] review 5: the guest nickname field takes the line (≥ 240 px) and its placeholder fits', G['inW'] >= 240 and G['phW'] <= G['inW'] - 16, G)
    check(f'[{tag}] review 1: "לא תודה" is visible, ≥ 44 px high, contrast ≥ 4.5:1', G['no'] and G['no']['h'] >= 44 and G['no']['cr'] >= 4.5 and G['no']['vis'], G['no'])
    await shot(C, f'join_guest_{tag}')
    await C.click('.lb-invite [data-act="join-decline"]'); await C.wait_for_timeout(500)
    check(f'[{tag}] review 1: "לא תודה" hides the card and drops the link', not await C.locator('.lb-invite').count() and 'join=' not in C.url, C.url)
    await home(C)
    check(f'[{tag}] review 1: after a reload the card does not come back', not await C.locator('.lb-invite').count())
    await home(C, BASE + '?join=' + code); await C.wait_for_selector('.lb-invite')
    await C.click('.lb-player'); await C.wait_for_selector('.pf-head')
    await C.fill('.pf-id [data-form="nick"] input', 'טסט־A3ג'); await C.press('.pf-id [data-form="nick"] input', 'Enter'); await C.wait_for_timeout(1500)
    check(f'[{tag}] T07 a nickname saved elsewhere does not join', fb.calls['rr_join_group'] == n1, fb.calls['rr_join_group'] - n1)
    await C.click('[data-act="home"]'); await C.wait_for_selector('.lb-invite.is-ask')
    check(f'[{tag}] T07 … and home now asks the registered player', True)
    await ctx.close()

async def run_ranked(b, fb, vp, tag):
    ctx, pg = await page(b, fb, vp)
    await home(pg); await register(pg, 'טסט־A3ד'); await home(pg); await pg.wait_for_selector('[data-act="daily"]', timeout=20000)
    real = FB.FakeBackend._rr_daily
    # 1. no key at all
    fb._over['rr_daily'] = lambda self, body: {k: v for k, v in real(self, body).items() if k != 'key'}
    n = await pg.evaluate('(window.__cfgs || []).length'); b0 = fb.calls['rr_begin']
    await pg.click('[data-act="daily"]'); await pg.wait_for_timeout(2500)
    toast = await pg.evaluate("() => (document.querySelector('#lb-toast') || {}).textContent || ''")
    check(f'[{tag}] T16 no server day key → the daily does not start (toast)', await pg.evaluate('(window.__cfgs || []).length') == n and 'אין חיבור לשרת' in toast and await pg.is_visible('#start'), toast)
    # 2. the day turns over between the two reads
    cnt = {'n': 0}
    def flip(self, body):
        cnt['n'] += 1; out = dict(real(self, body)); out['key'] = '2026-01-01' if cnt['n'] % 2 else '2026-01-02'; return out
    fb._over['rr_daily'] = flip
    await pg.click('[data-act="daily"]'); await pg.wait_for_timeout(2500)
    toast = await pg.evaluate("() => (document.querySelector('#lb-toast') || {}).textContent || ''")
    check(f'[{tag}] T16 a day that flips between the two reads → no start, "היום התחלף"', await pg.evaluate('(window.__cfgs || []).length') == n and 'היום התחלף' in toast, toast)
    # 3. normal: the cfg carries the server's key
    del fb._over['rr_daily']
    cfg = await started(pg, lambda: pg.click('[data-act="daily"]'))
    check(f'[{tag}] T16 with the server key the daily starts and cfg.dateKey = the server key', cfg and cfg.get('mode') == 'daily' and cfg.get('dateKey') == fb.day_key(), cfg and cfg.get('dateKey'))
    await pg.evaluate("window.__stubEnd('lost', 24, { progress: 0.4 })"); await pg.wait_for_selector('.lb-end'); await pg.wait_for_timeout(1500)
    await pg.click('[data-act="end-lobby"]'); await pg.wait_for_selector('.lb-home')
    # weekly without a key
    realw = FB.FakeBackend._rr_weekly
    fb._over['rr_weekly'] = lambda self, body: {k: v for k, v in realw(self, body).items() if k != 'key'}
    await pg.wait_for_selector('[data-act="weekly"]', timeout=20000)
    n = await pg.evaluate('(window.__cfgs || []).length')
    await pg.click('[data-act="weekly"]'); await pg.wait_for_timeout(2500)
    check(f'[{tag}] T16 weekly without a server key does not start', await pg.evaluate('(window.__cfgs || []).length') == n)
    del fb._over['rr_weekly']
    cfg = await started(pg, lambda: pg.click('[data-act="weekly"]'))
    check(f'[{tag}] T16 weekly with the key: cfg.dateKey = the server week', cfg and cfg.get('dateKey') == fb.week_key(), cfg and cfg.get('dateKey'))
    check(f'[{tag}] T16 no page errors', not pg.__errs, pg.__errs)
    await ctx.close()

async def run_challenge(b, fb, vp, tag):
    """review 3+4: a challenge's rule day = rr_begin date_key, else created_at, else (v1 rows only) starts_at; not listed → "ישן מדי"."""
    ctx, pg = await page(b, fb, vp)
    await home(pg); await register(pg, 'טסט־A3ה')
    gid = await pg.evaluate("""async () => { const { net } = await import('./js/net.js'); const g = await net.createGroup('טסט אתגרי A3');
      await net.createChallenge({ groupId: g.id, title: 'טסט אתגר', world: 'w1', charId: 'teacher', days: 3 }); return g.id; }""")
    real_g = FB.FakeBackend._rr_group; real_b = FB.FakeBackend._rr_begin
    async def try_chal(expect_start):
        await pg.evaluate("(g) => import('./js/lobby.js').then((m) => m.openLobby({ k: 'group', id: g }))", gid); await pg.wait_for_selector('[data-act="chal"]', timeout=20000)
        n = await pg.evaluate('(window.__cfgs || []).length')
        if expect_start:
            cfg = await started(pg, lambda: pg.click('[data-act="chal"]'))
            await pg.evaluate("window.__stubEnd('lost', 20, { progress: 0.3 })"); await pg.wait_for_selector('.lb-end'); await pg.wait_for_timeout(1200)
            return cfg, ''
        await pg.click('[data-act="chal"]'); await pg.wait_for_timeout(2500)
        t = await pg.evaluate("() => (document.querySelector('#lb-toast') || {}).textContent || ''")
        return (None if await pg.evaluate('(window.__cfgs || []).length') == n else 'started'), t
    start_day = await pg.evaluate("(g) => import('./js/net.js').then(({ net }) => net.group(g)).then((x) => x.challenges[0].starts_at)", gid)
    il = await pg.evaluate("(at) => import('./js/progress.js').then((P) => P.israelDate(new Date(at)))", start_day)
    cfg, _ = await try_chal(True)
    check(f'[{tag}] T16 v1 challenge row (live shape: starts_at only): dateKey = its Israel day ({il})', cfg and cfg.get('dateKey') == il, cfg and cfg.get('dateKey'))
    # a v2-shaped row (status) whose starts_at is not its creation day, with created_at → created_at wins
    def v2(self, body, created='2026-01-07T10:00:00+00:00', drop=False):
        out = real_g(self, body); out = dict(out); ch = []
        for c in out['challenges']:
            c = dict(c); c['status'] = 'open'; c['starts_at'] = '2026-02-01T10:00:00+00:00'
            if created: c['created_at'] = created
            if not drop: ch.append(c)
        out['challenges'] = ch; return out
    fb._over['rr_group'] = lambda self, body: v2(self, body)
    # replay: the result exists (lost) — rr_begin answers its status; use a fresh challenge per case
    async def fresh():
        await pg.evaluate("""async (g) => { const { net } = await import('./js/net.js'); await net.createChallenge({ groupId: g, title: 'טסט אתגר ' + Math.random().toString(36).slice(2, 6), world: 'w1', charId: 'teacher', days: 3 }); }""", gid)
    await fresh(); cfg, _ = await try_chal(True)
    check(f'[{tag}] T16 a row with created_at: dateKey = created_at\'s day (not starts_at)', cfg and cfg.get('dateKey') == '2026-01-07', cfg and cfg.get('dateKey'))
    fb._over['rr_group'] = lambda self, body: v2(self, body, created=None)
    await fresh(); st, t = await try_chal(False)
    check(f'[{tag}] T16 a scheduled (v2) row without created_at does not start ("תאריך היצירה")', st is None and 'תאריך היצירה' in t, (st, t))
    # rr_begin date_key wins over everything
    fb._over['rr_begin'] = lambda self, body: {**real_b(self, body), 'date_key': '2026-01-05'}
    cfg, _ = await try_chal(True)
    check(f'[{tag}] T16 rr_begin date_key wins: dateKey 2026-01-05', cfg and cfg.get('dateKey') == '2026-01-05', cfg and cfg.get('dateKey'))
    del fb._over['rr_begin']
    # the challenge is not in rr_group's list (older than the 20 newest) → "ישן מדי", not "אין חיבור לשרת"
    await fresh()
    cid = await pg.evaluate("(g) => import('./js/net.js').then(({ net }) => net.group(g)).then((x) => x.challenges[0].id)", gid)
    fb._over['rr_group'] = lambda self, body: {**real_g(self, body), 'challenges': [c for c in real_g(self, body)['challenges'] if c['id'] != cid]}
    await pg.evaluate("(g) => import('./js/lobby.js').then((m) => m.openLobby({ k: 'group', id: g }))", gid); await pg.wait_for_selector('.gp-code', timeout=20000); await pg.wait_for_timeout(800)
    n = await pg.evaluate('(window.__cfgs || []).length')
    await pg.evaluate("([c, g]) => { const b = document.createElement('button'); b.dataset.act = 'chal'; b.dataset.id = c; b.dataset.g = g; b.id = 'a3old'; document.querySelector('#lobby-root .lb-shell').appendChild(b); }", [cid, gid])
    await pg.click('#a3old'); await pg.wait_for_timeout(2500)
    t = await pg.evaluate("() => (document.querySelector('#lb-toast') || {}).textContent || ''")
    check(f'[{tag}] T16 a challenge missing from rr_group: no start, "ישן מדי" (not "אין חיבור")', await pg.evaluate('(window.__cfgs || []).length') == n and 'ישן מדי' in t and 'אין חיבור' not in t, t)
    del fb._over['rr_group']
    check(f'[{tag}] T16 no page errors (challenge)', not pg.__errs, pg.__errs)
    await ctx.close()

LEARN = {'decisionQuality': 88, 'luck': {'total': -2000}, 'decisions': 12, 'principles': {}, 'sentence': 'החלטות טובות. ככה בונים הצלחה שחוזרת על עצמה.'}
GEOM = r"""() => { const lum = (c) => { const m = c.match(/[\d.]+/g).map(Number); const [r, g, b] = m.slice(0, 3).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const inp = document.querySelector('.lb-invite [data-form="nick"] input'); const cs = getComputedStyle(inp); const cv = document.createElement('canvas').getContext('2d'); cv.font = cs.font;
  const pad = parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight);
  const no = document.querySelector('.lb-invite [data-act="join-decline"]'); let n = null;
  if (no) { const s = getComputedStyle(no); const r = no.getBoundingClientRect(); const a = lum(s.color), b = lum(s.backgroundColor); n = { h: Math.round(r.height), w: Math.round(r.width), vis: r.width > 0 && s.visibility !== 'hidden' && +s.opacity > 0.9, cr: Math.round(((Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)) * 10) / 10, fg: s.color, bg: s.backgroundColor }; }
  return { inW: Math.round(inp.clientWidth), phW: Math.round(cv.measureText(inp.placeholder).width + pad), no: n }; }"""
ACTS = """() => { const a = document.querySelector('.end-acts'); const m = document.querySelector('.end-more');
  return { prim: [...a.querySelectorAll('.primary')].map((x) => x.dataset.act), vis: [...a.children].length, acts: [...a.children].map((x) => x.dataset.act || x.id),
    moreIsDetails: !m || m.tagName === 'DETAILS', moreOpen: !!(m && m.open), more: m ? [...m.querySelectorAll('[data-act]')].map((x) => x.dataset.act) : [] }; }"""
async def run_end(b, fb, vp, tag):
    ctx, pg = await page(b, fb, vp)
    await home(pg)
    await pg.click('.map-card[data-id="w1"]'); await pg.wait_for_selector('.wv-chars')
    await started(pg, lambda: pg.click('.wv-char[data-c="teacher"]'))
    await pg.evaluate("(L) => window.__stubEnd('lost', 60, { progress: 0.1, learning: L })", LEARN)
    await pg.wait_for_selector('.lb-end'); await pg.wait_for_timeout(3500)
    why = await pg.inner_text('.end-learn .lr-why')
    check(f'[{tag}] T14 a lost game at 10 % (DQ 88): no "ככה בונים הצלחה" / "החלטות טובות"', 'ככה בונים הצלחה' not in why and 'החלטות טובות' not in why and 'לא הספיק' in why, why)
    A = await pg.evaluate(ACTS)
    check(f'[{tag}] T35 lost: one primary ("עוד פעם — אותו לוח") + ≤ 3 secondary, the rest under "עוד אפשרויות"', A['prim'] == ['end-same'] and A['vis'] <= 4 and A['moreIsDetails'] and not A['moreOpen'] and 'end-lobby' in A['acts'], A)
    check(f'[{tag}] T33 no "יאללה" on the end screen', 'יאללה' not in await pg.inner_text('#lobby-root'))
    await shot(pg, f'end_lost_{tag}')
    await pg.click('[data-act="end-again"]'); await pg.wait_for_selector('#start', state='hidden')
    await pg.evaluate("(L) => window.__stubEnd('won', 14, { learning: L })", LEARN)
    await pg.wait_for_selector('.lb-end'); await pg.wait_for_timeout(4200)
    why = await pg.inner_text('.end-learn .lr-why')
    check(f'[{tag}] T14 a won game keeps the engine sentence', 'ככה בונים הצלחה' in why, why)
    A = await pg.evaluate(ACTS)
    check(f'[{tag}] T35 won + next map opened: "למפה הבאה" is the only primary; ≤ 3 secondary', A['prim'] == ['end-next'] and A['vis'] <= 4 and 'end-same' in A['more'], A)
    t = await pg.inner_text('.end-acts .primary')
    check(f'[{tag}] T35 the primary names the next map', 'למפה הבאה' in t and 'העיר הגדולה' in t, t)
    await shot(pg, f'end_won_{tag}')
    await ctx.close()

async def run_open(b, fb, vp, tag):
    prog = {'v': 1, 'stars': {w: 1 for w in IDS[:24]}, 'best': {}, 'achievements': [], 'seenWorlds': IDS, 'onboarded': True, 'tutorialDone': True, 'gamesPlayed': 24, 'wins': 24}
    ctx, pg = await page(b, fb, vp, prog)
    await home(pg)
    await pg.click('.map-card[data-id="w25"]'); await pg.wait_for_selector('.wv-char[data-w="w25"]', timeout=60000)
    c = await pg.evaluate("() => document.querySelector('.wv-char[data-w=\"w25\"]').dataset.c")
    await started(pg, lambda: pg.click(f'.wv-char[data-c="{c}"]'))
    await pg.evaluate("window.__stubEnd('won', 30)"); await pg.wait_for_selector('.lb-end'); await pg.wait_for_timeout(3500)
    r = await pg.evaluate("() => ({ open: (document.querySelector('.end-open') || {}).textContent || '', prim: [...document.querySelectorAll('.end-acts .primary')].map((x) => x.dataset.act), stored: JSON.parse(localStorage.getItem('rr2-progress')).open })")
    check(f'[{tag}] T09 the win on the last map announces ∞ ("♾️ נפתחה הכלכלה הפתוחה") with the primary open-econ', 'נפתחה' in r['open'] and 'הכלכלה הפתוחה' in r['open'] and r['prim'] == ['open-econ'] and r['stored'] and r['stored'].get('unlocked'), r)
    await shot(pg, f'end_open_{tag}')
    await pg.click('.end-acts [data-act="open-econ"]'); await pg.wait_for_selector('.lb-open', timeout=15000)
    check(f'[{tag}] T09 the button opens the ∞ page', True)
    await pg.click('[data-act="home"]'); await pg.wait_for_selector('.lb-home')
    await pg.click('.map-card[data-id="w25"]'); await pg.wait_for_selector('.wv-char[data-w="w25"]', timeout=60000)
    await started(pg, lambda: pg.click(f'.wv-char[data-c="{c}"]'))
    await pg.evaluate("window.__stubEnd('won', 28)"); await pg.wait_for_selector('.lb-end'); await pg.wait_for_timeout(3000)
    check(f'[{tag}] T09 announced once: the next end has no ∞ line', not await pg.locator('.end-open').count() and not await pg.locator('.end-acts [data-act="open-econ"]').count())
    await ctx.close()

async def main():
    fb = FB.FakeBackend(verify='accept'); fb.set_daily('w1', 0)
    only = set(OPT['only'].split(',')) if OPT.get('only') else None
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=ARGS)
        for vp, tag in ((PHONE, '390'), (DESK, '1280')):
            for name, fn in (('home', run_home), ('profile', run_profile), ('join', run_join), ('ranked', run_ranked), ('challenge', run_challenge), ('end', run_end), ('open', run_open)):
                if only and name not in only: continue
                if name in ('ranked', 'open', 'join', 'challenge') and tag == '1280' and not OPT.get('all'): continue   # logic, not layout: one viewport
                try: await fn(b, fb, vp, tag)
                except Exception as e: check(f'[{tag}] {name} ran to the end', False, repr(e))
        await b.close()
    FB.assert_clean(fb)
    bad = [n for n, ok in RESULTS if not ok]
    log(f'{len(RESULTS) - len(bad)} passed, {len(bad)} failed')
    sys.exit(1 if bad else 0)
asyncio.run(main())
