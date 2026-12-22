const { chromium } = require('playwright'); const { staticServer } = require('./servers');
const ROOT = process.argv[2]; const R = []; const rec = (n, ok, note) => { R.push(ok); console.log((ok ? 'PASS ' : 'FAIL ') + n + (note ? '  -> ' + note : '')); };
(async () => {
  const srv = await staticServer(ROOT, 8881, ''); const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 412, height: 915 } });
  const cases = [['design_normal.xlsx', /41 stations/], ['design_heavy.xlsx', /30 stations/], ['design_levels.xlsx', /10 stations/], ['design_semicolon.csv', /2 stations/], ['design_bom.csv', /2 stations/], ['fake.pdf', /PDF/], ['fake.bin', /not a text or Excel/]];
  for (const [f, re] of cases) {
    const page = await ctx.newPage(); const errs = []; page.on('pageerror', (e) => errs.push(e.message)); await page.goto(srv.url + '/'); await page.waitForTimeout(300);
    const t0 = Date.now(); await page.setInputFiles('#designFile', '/tmp/xl/' + f);
    await page.waitForFunction(() => { const t = document.getElementById('designInfo').textContent; return t && !/^Reading/.test(t); }, null, { timeout: 20000 }).catch(() => {});
    const info = (await page.textContent('#designInfo')).replace(/\s+/g, ' '); const ms = Date.now() - t0;
    rec(f + ' (' + ms + ' ms)', re.test(info) && !errs.length, info.slice(0, 130) + (errs.length ? ' ERR ' + errs[0] : '')); await page.close();
  }
  console.log('\n' + R.length + ' checks, failures ' + R.filter((x) => !x).length); await b.close(); srv.server.close();
})();
