// TRUE offline: the server is shut down, so neither the page nor its service worker can reach anything.
const { chromium } = require('playwright');
const { staticServer, cfServer } = require('./servers');
const ROOT = process.argv[2], LIB = ROOT + '/functions';
const R = []; const rec = (n, ok, note) => { R.push(ok); console.log((ok ? 'PASS ' : 'FAIL ') + n + (note ? '  -> ' + note : '')); };
const stop = (s) => new Promise((ok) => { s.closeAllConnections && s.closeAllConnections(); s.close(ok); });
async function open(ctx, url, label) { const p = await ctx.newPage(); let ok = false, note = ''; try { const r = await p.goto(url, { waitUntil: 'load', timeout: 8000 }); ok = await p.evaluate(() => !!document.getElementById('ttl')); note = 'status ' + (r && r.status()); } catch (e) { note = e.message.split('\n')[0]; } rec(label, ok, note); await p.close(); return ok; }
async function warm(page, url) { await page.goto(url, { waitUntil: 'load' }); await page.waitForTimeout(2500); await page.reload({ waitUntil: 'load' }); await page.waitForTimeout(1500); return page.evaluate(() => !!navigator.serviceWorker.controller); }
(async () => {
  const b = await chromium.launch();
  for (const kind of ['GH-like', 'CF-like']) {
    const ctx = await b.newContext({ viewport: { width: 412, height: 915 } }); const page = await ctx.newPage(); page.on('dialog', (d) => d.accept());
    let srv, base; if (kind === 'GH-like') { srv = await staticServer(ROOT, 8861, ''); base = srv.url; } else {
      srv = await cfServer(ROOT, LIB, 8862); base = srv.url; const code = 'TESTCODE23456789';
      await srv.kv.put('p:' + code, JSON.stringify({ name: 'Test Surveyor', serial: 'LB-001', max: 1, revoked: false, created: Date.now(), devices: [] }));
      await page.goto(base + '/a/' + code); await page.click('button[type=submit]'); await page.waitForLoadState('load'); }
    const ctrl = await warm(page, base + '/'); rec(kind + ': SW controls the page', ctrl);
    await stop(srv.server);   // ---- no signal ----
    await open(ctx, base + '/', kind + ' OFFLINE open /');
    await open(ctx, base + '/index.html', kind + ' OFFLINE open /index.html (the installed icon\'s start_url)');
    await ctx.close();
  }
  console.log('\n' + R.length + ' checks, failures ' + R.filter((x) => !x).length); await b.close();
})();
