# A2 (audit 2026-11-28, review round) — in-game UI layers and keys, on the game-only test copy (no lobby, built-in picker):
#   L-1  the recovery bar sits above the loading screen (showLoading then showRecover → #recover is topmost and focusable)
#   K-E1 Escape on the tutorial intro card does nothing (skipping the tutorial is permanent)
#   K-E2 a held Escape (auto-repeat) never passes a deal; one Escape passes it ("לוותר")
#   K-E3 Escape on a non-money card (a course offer with a "לא עכשיו" that costs) does nothing
#   K-E4 Enter right after a deal opens never buys (focus is on the title)
#   T-1  the skip link "לדלג לקוביות" is the first Tab stop of the game screen and lands on #roll; Tabs from the top to #roll
# Usage: SRC=<checkout> COPY_DIR=/tmp/a2-copies PORT_BASE=14050 bash tests/serve_copies.sh
#        python3 tests/a2_ui_e2e.py [--base=http://localhost:14050/index.html] [--shots=DIR]
import asyncio, json, os, sys, time
from playwright.async_api import async_playwright
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import fakebackend as FB
MODE = FB.mode_from_argv()
OPT = dict(a[2:].split('=', 1) if '=' in a else (a[2:], '1') for a in sys.argv[1:] if a.startswith('--'))
BASE = OPT.get('base') or f"http://localhost:{int(os.environ.get('PORT_BASE', '14050'))}/index.html"
SHOTS = OPT.get('shots')
ARGS = FB.chrome_args(MODE, ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
SEED = "localStorage.setItem('rr2-onboarded','1'); localStorage.setItem('rr2-coach', JSON.stringify({w1:true,w2:true,w3:true,w4:true}));"
RES = []; ERRS = []
def log(*a): print(time.strftime('%H:%M:%S'), *a, flush=True)
def check(name, cond, detail=''):
    RES.append((name, bool(cond))); log('PASS' if cond else 'FAIL', name, '' if cond else str(detail)[:300]); return bool(cond)

# a synthetic card through the REAL ui.openEvent; every choice is recorded in window.__ch
OPEN = """async (ev) => { const ui = await import('./js/ui.js'); window.__ch = [];
  ui.closeEvent(); const ctl = ui.openEvent(ev, { world: { goal: { type: 'passive' }, mechanic: '' }, st: { month: 1 } }, (id) => { window.__ch.push(id); ui.closeEvent(); });
  return !!ctl; }"""
DEAL = {'id': 901, 'type': 'deal', 'tag': 'הזדמנות · עסק', 'title': 'מכבסה בבדיקה', 'text': 'כרטיס בדיקה', 'mentor': '',
        'data': {'kind': 'biz', 'name': 'מכבסה בבדיקה', 'cost': 52000, 'down': 10400, 'debt': 41600, 'value': 50000, 'discount': -2000, 'cf': 1330, 'roi': 150, 'cash': 20875, 'debtLabel': 'הלוואה', 'loanNeeded': 0},
        'options': [{'id': 'buy', 'label': 'לקנות ב־₪10,400', 'enabled': True, 'kind': 'buy', 'net': 1260, 'netLabel': 'לפי המוכר: +₪1,330 בחודש', 'primary': True},
                    {'id': 'pass', 'label': 'לוותר', 'enabled': True}]}
INTRO = {'id': 902, 'type': 'intro', 'tag': 'הדרכה', 'title': 'המשכורת נכנסה', 'text': 'כרטיס בדיקה', 'data': {},
         'options': [{'id': 'next', 'label': 'הבא', 'enabled': True, 'primary': True}, {'id': 'skip', 'label': 'דלג על ההדרכה', 'enabled': True}]}
EDU = {'id': 903, 'type': 'edu', 'tag': 'לימודים', 'title': 'קורס ערב', 'text': 'כרטיס בדיקה', 'data': {},
       'options': [{'id': 'study', 'label': 'להירשם', 'enabled': True, 'kind': 'life'}, {'id': 'skip', 'label': 'לא עכשיו (−3 🔋)', 'enabled': True}]}

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=ARGS)
        ctx = await b.new_context(viewport={'width': 1280, 'height': 800}, device_scale_factor=1, **FB.new_context_kwargs())
        await FB.install_mode(ctx, FB.FakeBackend() if MODE == 'offline' else None, MODE)
        await ctx.add_init_script(SEED)
        pg = await ctx.new_page(); pg.set_default_timeout(120000)
        pg.on('pageerror', lambda e: (ERRS.append(str(e)), log('PAGEERR', e)))
        await pg.goto(BASE); await pg.wait_for_selector('.fbworld', timeout=120000)
        await pg.click('.fbworld[data-w=w1]'); await pg.wait_for_timeout(300); await pg.locator('.prof').nth(0).click(); await pg.click('#fbGo')
        await pg.wait_for_selector('#start', state='hidden', timeout=60000)
        await pg.wait_for_function("() => !document.querySelector('#roll').disabled || !document.querySelector('#evm').hidden", timeout=180000)
        for _ in range(12):   # answer whatever the game opened, so the board is idle
            st = await pg.evaluate("() => ({ ev: !document.querySelector('#evm').hidden, gm: !document.querySelector('#gm').hidden, coach: !!document.querySelector('#coach') && !document.querySelector('#coach').hidden, roll: !document.querySelector('#roll').disabled })")
            if st['coach']: await pg.evaluate("() => document.querySelector('#coach [data-c]')?.click()"); await pg.wait_for_timeout(300); continue
            if st['gm']: await pg.evaluate("() => document.querySelector('#gm .acts button').click()"); await pg.wait_for_timeout(400); continue
            if st['ev']: await pg.evaluate("() => { const c = document.querySelector('#evCard'); (c.querySelector('button[data-o=pass]') || c.querySelector('button[data-o=skip]') || c.querySelector('button[data-o]:not(:disabled)'))?.click(); }"); await pg.wait_for_timeout(900); continue
            if st['roll']: break
            await pg.wait_for_timeout(500)

        # T-1 skip link + Tab count
        await pg.evaluate("() => { document.activeElement && document.activeElement.blur(); window.scrollTo(0, 0); }")
        await pg.evaluate("() => { const a = document.createElement('div'); a.tabIndex = -1; a.id = '__top'; document.body.prepend(a); a.focus(); }")
        await pg.keyboard.press('Tab'); first = await pg.evaluate("() => document.activeElement.id")
        vis = await pg.evaluate("() => { const r = document.activeElement.getBoundingClientRect(); return r.width > 0 && r.top >= 0 && getComputedStyle(document.activeElement).opacity !== '0'; }")
        check('T-1 the first Tab stop of the game screen is the skip link, visible while focused', first == 'skipRoll' and vis, f'{first} {vis}')
        await pg.keyboard.press('Enter'); await pg.wait_for_timeout(200)
        check('T-1 the skip link lands on #roll', await pg.evaluate("() => document.activeElement.id") == 'roll', await pg.evaluate("() => document.activeElement.id"))
        await pg.evaluate("() => { document.getElementById('__top').focus(); }")
        n = None
        for i in range(80):
            await pg.keyboard.press('Tab')
            if await pg.evaluate("() => document.activeElement.id === 'roll'"): n = i + 1; break
        check('T-1 Tabs from the top of the page to #roll without the skip link ≤ 30 (base 28)', n is not None and n <= 30, n); log('  tabs to #roll:', n)
        await pg.evaluate("() => document.getElementById('__top').remove()")

        # K-E1 intro: Escape does nothing
        await pg.evaluate(OPEN, INTRO); await pg.wait_for_timeout(500)
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300)
        r = await pg.evaluate("() => ({ ch: window.__ch, open: !document.querySelector('#evm').hidden })")
        check('K-E1 Escape on the tutorial intro card does nothing', r['open'] and not r['ch'], r)
        # K-E3 course offer: Escape does nothing
        await pg.evaluate(OPEN, EDU); await pg.wait_for_timeout(500)
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300)
        r = await pg.evaluate("() => ({ ch: window.__ch, open: !document.querySelector('#evm').hidden })")
        check('K-E3 Escape on a non-money card (a course offer) does nothing', r['open'] and not r['ch'], r)
        # K-E4 Enter right after a deal opens never buys; K-E2 held Escape never passes, one Escape passes
        await pg.evaluate(OPEN, DEAL); await pg.wait_for_timeout(80)
        await pg.keyboard.press('Enter'); await pg.wait_for_timeout(500)
        r = await pg.evaluate("() => ({ ch: window.__ch, open: !document.querySelector('#evm').hidden, focus: document.activeElement.id })")
        check('K-E4 Enter right after a deal opens: no purchase, focus on the title', r['open'] and not r['ch'] and r['focus'] == 'evTitle', r)
        await pg.evaluate("() => { const t = document.querySelector('#evTitle'); t.addEventListener('keydown', function f(e) { if (e.key === 'Escape') { window.__firstEsc = true; } }, { once: true }); }")
        # a held key: the first keydown is real, the browser's auto-repeats carry repeat=true → dispatch repeats only
        await pg.evaluate("() => { for (let i = 0; i < 5; i++) document.querySelector('#evTitle').dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', repeat: true, bubbles: true, cancelable: true })); }")
        await pg.wait_for_timeout(300)
        r = await pg.evaluate("() => ({ ch: window.__ch, open: !document.querySelector('#evm').hidden })")
        check('K-E2 a held Escape (auto-repeat) never passes the deal', r['open'] and not r['ch'], r)
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300)
        r = await pg.evaluate("() => ({ ch: window.__ch, open: !document.querySelector('#evm').hidden })")
        check('K-E2 one Escape passes the deal ("לוותר")', r['ch'] == ['pass'] and not r['open'], r)

        # L-1 recovery bar above the loading screen
        r = await pg.evaluate("""async () => { const ui = await import('./js/ui.js'); const OV = await import('./js/render/overlay.js');
          ui.showLoading('בדיקה'); OV.showRecover({ title: 'בדיקה', body: 'בדיקה', actions: [{ label: 'להמשיך מהשמירה', primary: true, fn: () => {} }] });
          await new Promise((res) => setTimeout(res, 300));
          const rc = document.querySelector('#recover'); const b = rc.querySelector('button'); const r = b.getBoundingClientRect();
          const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
          const ok = !!hit && rc.contains(hit); const focus = document.activeElement === b;
          const z = [getComputedStyle(rc).zIndex, getComputedStyle(document.querySelector('#loading')).zIndex];
          OV.hideRecover(); ui.hideLoading(); return { ok, focus, z }; }""")
        check('L-1 showLoading + showRecover: the recovery bar is topmost and its button has focus', r['ok'] and r['focus'], r)
        if SHOTS: os.makedirs(SHOTS, exist_ok=True); await pg.screenshot(path=f'{SHOTS}/a2_ui_end.png')
        await b.close()
    check('no page errors', not ERRS, ERRS[:3])
    ok = sum(1 for _, c in RES if c)
    log(f'{ok} passed, {len(RES) - ok} failed')
    sys.exit(0 if ok == len(RES) else 1)
asyncio.run(main())
