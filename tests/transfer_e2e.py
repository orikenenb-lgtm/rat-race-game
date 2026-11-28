# A1 T01 / T06 (R1-01, R3-S11): moving a player to another device with the recovery code — offline, one FakeBackend shared by the
# browser contexts (the fake keeps w1–w4 only, like the live server before T02).
#   1. device A (★ on w1–w6, w7 escaped in PRACTICE only → w8 open, a kept map, ∞ open) registers; its code is a v2 code that the live
#      parser (arr[0..2]) still reads;
#   2. a clean device B restores the code through the lobby's restore form → unlockedWorlds / totalStars / cleared / best / ∞ exactly A's;
#   3. an old 3-field code still restores the account;
#   4. device C already holds another account (C): restoring A's code there keeps C in rr2-id-bak (recoverable) and the
#      restored account's server stars are not raised by C's local progress when the caller adopts without merging (progress.adoptRestore).
# Run: bash tests/serve_copies.sh  then  python3 tests/transfer_e2e.py [lobby base url, default http://localhost:8771/]
import asyncio, json, os, sys, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import fakebackend as FB
from playwright.async_api import async_playwright
BASE = (sys.argv[1] if len(sys.argv) > 1 and sys.argv[1].startswith('http') else 'http://localhost:8771/')
ARGS = FB.chrome_args('offline', ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
IDS = ['w%d' % i for i in range(1, 26)]
results = []
def log(*a): print(time.strftime('%H:%M:%S'), *a, flush=True)
def check(c, msg): results.append((bool(c), msg)); log(('PASS ' if c else 'FAIL ') + msg)
PROG = {'v': 1, 'stars': {w: (2 if w in ('w1', 'w2', 'w3', 'w4', 'w5', 'w6') else 0) for w in IDS}, 'best': {'w1': 40, 'w2': 50, 'w3': 50, 'w4': 50, 'w5': 55, 'w6': 60},
        'cleared': {'w7': True}, 'achievements': ['explorer'], 'pawn': 'classic', 'seenWorlds': IDS, 'onboarded': True, 'tutorialDone': True,
        'gamesPlayed': 6, 'wins': 6, 'groupsV': 1, 'kept': ['w12'], 'open': {'v': 1, 'unlocked': True}}
Q = ("() => import('./js/progress.js').then(P => ({open: P.unlockedWorlds(), total: P.totalStars(), cleared: P.getProgress().cleared, "
     "best: P.getProgress().best, inf: P.openUnlocked()}))")
LIVE = "(c) => { const a = JSON.parse(decodeURIComponent(escape(atob(String(c).trim())))); return [a[0], a[1], a[2]]; }"   # js/net.js:214 before v2
async def newctx(b, fb, init):
    ctx = await b.new_context(viewport={'width': 1280, 'height': 820}, **FB.new_context_kwargs()); await FB.install_mode(ctx, fb, 'offline')
    await ctx.add_init_script(init); pg = await ctx.new_page(); pg.set_default_timeout(90000)
    pg.on('pageerror', lambda e: log('PAGEERR', e)); return ctx, pg
def seed_init(tag, prog=None, player=None):
    s = f"if(!sessionStorage.getItem('{tag}')){{sessionStorage.setItem('{tag}','1');localStorage.setItem('rr2-onboarded','1');localStorage.setItem('rr2-tips-off','1');"
    if prog is not None: s += f"localStorage.setItem('rr2-progress',{json.dumps(json.dumps(prog))});"
    if player is not None: s += f"localStorage.setItem('rr-player',{json.dumps(json.dumps(player))});"
    return s + '}'
async def restore_via_form(pg, code):
    if await pg.query_selector('[data-act=welcome-restore]'): await pg.click('[data-act=welcome-restore]')
    else: await pg.evaluate("() => document.querySelector('[data-act=profile]').click()")
    await pg.wait_for_selector('#pfRestore'); await pg.fill('#pfRestore', code); await pg.click('form[data-form=restore] button')
    await pg.wait_for_function("() => /שוחזר|לא תקין/.test(document.body.innerText)", timeout=20000); await pg.wait_for_timeout(1500)
async def main():
    fb = FB.FakeBackend()
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=ARGS)
        # ---- 1. device A
        ctxA, A = await newctx(b, fb, seed_init('a', PROG))
        await A.goto(BASE + 'index.html'); await A.wait_for_selector('.lb-home', timeout=120000); await A.wait_for_timeout(800)
        await A.evaluate("() => document.querySelector('[data-act=profile]').click()"); await A.wait_for_selector('.lb-profile')
        await A.fill('.lb-profile form[data-form=nick] input[name=nick]', 'טסט־העברה'); await A.click('.lb-profile form[data-form=nick] button')
        await A.wait_for_function("() => import('./js/net.js').then(n => n.net.hasMe())", timeout=20000); await A.wait_for_timeout(2500)
        code = await A.evaluate("() => import('./js/net.js').then(n => n.net.recoveryCode())")
        a1 = await A.evaluate(Q); log('A', a1)
        check('w8' in a1['open'] and 'w12' in a1['open'] and a1['inf'], 'A: w8 (practice clear), kept w12 and ∞ open')
        ver = await A.evaluate("(c) => import('./js/net.js').then(n => n.net.parseRecoveryCode(c).v)", code)
        live = await A.evaluate(LIVE, code); me = await A.evaluate("() => import('./js/net.js').then(n => n.net.me())")
        check(ver == 2 and live == [me['id'], me['secret'], me['nickname']], 'A: the code is v2 and the live parser reads id / secret / nickname from it')
        # ---- 2. clean device B
        ctxB, B = await newctx(b, fb, seed_init('b'))
        await B.goto(BASE + 'index.html'); await B.wait_for_selector('.lb-home, .lb-welcome, [data-act=welcome-restore]', timeout=120000); await B.wait_for_timeout(800)
        await restore_via_form(B, code)
        b1 = await B.evaluate(Q); log('B', b1)
        check(b1['open'] == a1['open'], f"B: unlockedWorlds identical ({len(b1['open'])} / {len(a1['open'])})")
        check(b1['total'] == a1['total'] and b1['cleared'] == a1['cleared'] and b1['best'] == a1['best'] and b1['inf'] == a1['inf'],
              f"B: totalStars {b1['total']}/{a1['total']}, cleared, best and ∞ identical")
        await ctxB.close()
        # ---- 3. an old 3-field code (the site before v2) on another clean device
        ctxO, O = await newctx(b, fb, seed_init('o'))
        await O.goto(BASE + 'index.html'); await O.wait_for_selector('.lb-home, .lb-welcome, [data-act=welcome-restore]', timeout=120000)
        old = await O.evaluate("(m) => btoa(unescape(encodeURIComponent(JSON.stringify([m.id, m.secret, m.nickname]))))", me)
        await restore_via_form(O, old)
        o1 = await O.evaluate("() => import('./js/net.js').then(n => n.net.me())"); oq = await O.evaluate(Q)
        check(o1 and o1['id'] == me['id'] and oq['total'] >= 8, f"old 3-field code: the account restores (w1–w4 ★ from the server: {oq['total']})")
        await ctxO.close()
        # ---- 4. device C holds ANOTHER account: restoring A's code keeps C recoverable; adopting without merge does not touch A's stars
        CP = {'v': 1, 'stars': {'w1': 3, 'w2': 3, 'w3': 3, 'w4': 3}, 'best': {'w1': 12}, 'onboarded': True, 'tutorialDone': True, 'groupsV': 1, 'kept': []}
        ctxC, C = await newctx(b, fb, seed_init('c', CP))
        await C.goto(BASE + 'index.html'); await C.wait_for_selector('.lb-home', timeout=120000)
        await C.evaluate("() => document.querySelector('[data-act=profile]').click()"); await C.wait_for_selector('.lb-profile')
        await C.fill('.lb-profile form[data-form=nick] input[name=nick]', 'טסט־אחר'); await C.click('.lb-profile form[data-form=nick] button')
        await C.wait_for_function("() => import('./js/net.js').then(n => n.net.hasMe())", timeout=20000); await C.wait_for_timeout(2500)
        cme = await C.evaluate("() => import('./js/net.js').then(n => n.net.me())")
        a_srv = dict((fb.P.get(me['id']) or {}).get('stars') or {})
        pk = await C.evaluate("(c) => import('./js/net.js').then(n => n.net.parseRecoveryCode(c))", code)
        check(pk['differentId'] and not pk['same'] and pk['id'] == me['id'], 'C: parseRecoveryCode says "another account" before anything changes (the UI asks first)')
        r = await C.evaluate("""async (c) => { const { net } = await import('./js/net.js'); const P = await import('./js/progress.js');
            const prof = await net.restore(c); P.adoptRestore(prof, { keepLocal: false }); await P.pushNow();
            return { diff: prof.differentId, prev: prof.previous, baks: net.identityBackups(), raw: localStorage.getItem('rr2-id-bak'), w1: P.getProgress().stars.w1, me: net.me().id }; }""", code)
        bak = json.loads(r['raw'] or '{"items":[]}')['items']
        check(r['diff'] and r['prev']['id'] == cme['id'] and r['me'] == me['id'], 'C: restore switched to A and reported the previous account')
        check(len(bak) == 1 and json.loads(bak[0]['raw'])['secret'] == cme['secret'] and json.loads(bak[0]['progress'])['stars']['w1'] == 3,
              'C: the previous identity (secret + its local progress) is kept in rr2-id-bak')
        check([x['id'] for x in r['baks']] == [cme['id']] and all('secret' not in x for x in r['baks']), 'C: identityBackups lists it without the secret')
        a_after = dict((fb.P.get(me['id']) or {}).get('stars') or {})
        check(a_after == a_srv, f'C: A\'s server stars unchanged by C\'s local ★★★ ({a_srv} → {a_after})')
        back = await C.evaluate("""async () => { const { net } = await import('./js/net.js'); const P = await import('./js/progress.js');
            const prof = await net.restoreBackup(0); P.adoptRestore(prof); return { me: net.me().id, w1: P.getProgress().stars.w1, best: P.getProgress().best.w1 }; }""")
        check(back['me'] == cme['id'] and back['w1'] == 3 and back['best'] == 12, 'C: the previous account comes back whole from the device backup')
        await b.close()
    bad = [m for c, m in results if not c]
    log(f'{len(results) - len(bad)} passed, {len(bad)} failed')
    sys.exit(1 if bad else 0)
asyncio.run(main())
