# T16 (A3 review 3+4) on the LOCAL staging stack: the draft supabase/migrations/20261128_datekey.sql applied on the production baseline
# (real PostgreSQL + PostgREST), driven by the REAL lobby (js/lobby.js + js/net.js, the stub game copy). Checks that the server now sends
# rr_begin.date_key / rr_group created_at and that the ranked cfg the lobby starts carries exactly the verifier's day (dateKey) for a daily,
# a weekly and a group challenge. Never contacts a hosted Supabase (the page's calls are relayed to 127.0.0.1; anything else is blocked).
# Setup (private ports):
#   RR_SRC=<checkout> RR_STAGING_DIR=/tmp/a3-staging RR_STAGING_PORT=14105 \
#   RR_STAGING_MIGRATIONS="20261123_admin.sql supabase/schema/production_supplement.sql 20261128_datekey.sql" \
#     bash tools/staging/setup.sh && bash tools/staging/start.sh && . /tmp/a3-staging/target.env
#   SRC=<checkout> COPY_DIR=/tmp/a3-copies PORT_BASE=14100 bash tests/serve_copies.sh
# The guard: LS.install calls FB.install(ctx, None) first (see online_localstack.py).
# Run: python3 tests/datekey_staging.py [http://localhost:14101/]
import asyncio, os, sys, time
from playwright.async_api import async_playwright
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import fakebackend as FB; import online_localstack as LS
BASE = FB.base_url(f"http://localhost:{int(os.environ.get('PORT_BASE', '14100')) + 1}/")
RESULTS = []
def log(*a): print(time.strftime('%H:%M:%S'), *a, flush=True)
def check(name, cond, detail=''):
    RESULTS.append(bool(cond)); log('PASS' if cond else 'FAIL', name, '' if cond else str(detail)[:500]); return bool(cond)
async def started(pg, action):
    n = await pg.evaluate('(window.__cfgs || []).length'); await action()
    await pg.wait_for_function(f'(window.__cfgs || []).length > {n}', timeout=30000); await pg.wait_for_selector('#start', state='hidden')
    return await pg.evaluate('window.__lastCfg')
async def main():
    ls = LS.LocalStack.from_env(); log('backend = LOCAL STAGING', ls.url)
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=FB.chrome_args('offline', ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']))
        ctx = await b.new_context(**FB.new_context_kwargs(), viewport={'width': 390, 'height': 844})
        # LS.install = FB.install(ctx, None) (the Supabase guard: anything not relayed to 127.0.0.1 is blocked) + the relay to the stack
        sink = await LS.install(ctx, ls); await ctx.add_init_script("localStorage.setItem('rr2-onboarded','1')")
        pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(BASE); await pg.wait_for_selector('.lb-home')
        await pg.evaluate("import('./js/net.js').then(({ net }) => net.register('טסט־תאריך' + Math.floor(Math.random() * 1e4)))")
        await pg.goto(BASE); await pg.wait_for_selector('[data-act="daily"]', timeout=30000)
        S = await pg.evaluate("""async () => { const { net } = await import('./js/net.js'); const { dayOf } = await import('./js/systems/rules.js');
          const d = await net.daily(); const w = await net.weekly(); return { dk: d.key, wk: w.key, dday: dayOf(d.key) }; }""")
        cfg = await started(pg, lambda: pg.click('[data-act="daily"]'))
        B = await pg.evaluate("import('./js/net.js').then(({ net }) => net.begin('daily', null))")
        check('staging: rr_begin(daily) returns date_key = the result row\'s daily key', B.get('date_key') == S['dk'], (B.get('date_key'), S))
        check('lobby daily cfg.dateKey = the server day (YYYY-MM-DD of the daily key)', cfg.get('dateKey') == S['dday'], (cfg.get('dateKey'), S))
        await pg.evaluate("window.__stubEnd('lost', 24, { progress: 0.4 })"); await pg.wait_for_selector('.lb-end'); await pg.wait_for_timeout(1500)
        await pg.click('[data-act="end-lobby"]'); await pg.wait_for_selector('[data-act="weekly"]', timeout=30000)
        cfg = await started(pg, lambda: pg.click('[data-act="weekly"]'))
        B = await pg.evaluate("import('./js/net.js').then(({ net }) => net.begin('weekly', null))")
        check('staging: rr_begin(weekly) date_key = the ISO week key', B.get('date_key') == S['wk'], B.get('date_key'))
        check('lobby weekly cfg.dateKey = the server week', cfg.get('dateKey') == S['wk'], cfg.get('dateKey'))
        await pg.evaluate("window.__stubEnd('lost', 24, { progress: 0.4 })"); await pg.wait_for_selector('.lb-end'); await pg.wait_for_timeout(1500)
        G = await pg.evaluate("""async () => { const { net } = await import('./js/net.js'); const P = await import('./js/progress.js');
          const g = await net.createGroup('טסט תאריך אתגר'); await net.createChallenge({ groupId: g.id, title: 'טסט אתגר תאריך', world: 'w1', charId: 'teacher', days: 2 });
          const full = await net.group(g.id); const c = full.challenges[0]; return { gid: g.id, c, day: P.israelDate(new Date(c.created_at || 0)) }; }""")
        check('staging: rr_group challenge rows carry created_at', bool(G['c'].get('created_at')), G['c'])
        await pg.evaluate("(g) => import('./js/lobby.js').then((m) => m.openLobby({ k: 'group', id: g }))", G['gid']); await pg.wait_for_selector('[data-act="chal"]', timeout=30000)
        cfg = await started(pg, lambda: pg.click('[data-act="chal"]'))
        B = await pg.evaluate("(c) => import('./js/net.js').then(({ net }) => net.begin('challenge', c))", G['c']['id'])
        check('staging: rr_begin(challenge) date_key = created_at\'s Israel day', B.get('date_key') == G['day'], (B.get('date_key'), G['day']))
        check('lobby challenge cfg.dateKey = created_at\'s Israel day', cfg.get('dateKey') == G['day'], (cfg.get('dateKey'), G['day']))
        check('no page errors', not errs, errs)
        check('guard: nothing left the machine', not sink.blocked, sink.blocked[:5])
        await b.close()
    log(f'{sum(RESULTS)} passed, {len(RESULTS) - sum(RESULTS)} failed'); sys.exit(0 if all(RESULTS) else 1)
asyncio.run(main())
