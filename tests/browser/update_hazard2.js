const { chromium } = require('playwright');
const { staticServer } = require('./servers');
const ROOT = process.argv[2]; const stop = (s) => new Promise((ok) => { s.closeAllConnections && s.closeAllConnections(); s.close(ok); });
(async () => {
  const srv = await staticServer(ROOT, 8871, ''); const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 412, height: 915 } }); const page = await ctx.newPage(); page.on('dialog', (d) => d.accept());
  await page.goto(srv.url + '/'); await page.waitForTimeout(2500); await page.reload(); await page.waitForTimeout(1500);
  await page.evaluate(() => { localStorage.setItem('probe', 'my entries'); });
  await stop(srv.server);                                   // the surveyor is in the field: no signal
  await page.click('#updApp').catch(() => {}); await page.waitForTimeout(2500);   // taps "Update to the newest version"
  const p2 = await ctx.newPage(); let opened = false, note = ''; try { await p2.goto(srv.url + '/', { timeout: 6000 }); opened = await p2.evaluate(() => !!document.getElementById('ttl')); } catch (e) { note = e.message.split('\n')[0]; }
  console.log(opened ? 'RESULT: app still opens offline' : 'RESULT: *** APP NO LONGER OPENS OFFLINE *** (' + note + ')');
  await b.close();
})();
