const { chromium } = require('playwright');
const { staticServer } = require('./servers');
const ROOT = process.argv[2];
(async () => {
  const srv = await staticServer(ROOT, 8811, ''); const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 412, height: 915 }, userAgent: 'Mozilla/5.0 (Linux; Android 14; 23129RN51X) AppleWebKit/537.36 Chrome/120 Mobile Safari/537.36', acceptDownloads: true });
  const page = await ctx.newPage(); const errs = [];
  page.on('pageerror', (e) => errs.push('PAGEERROR ' + e.message)); page.on('console', (m) => { if (m.type() === 'error') errs.push('CONSOLE ' + m.text()); });
  page.on('dialog', (d) => d.accept());
  await page.goto(srv.url + '/'); await page.waitForTimeout(800);
  for (const mode of ['lv', 'dp', 'cv']) {
    await page.click('[data-mode=' + mode + ']'); await page.waitForTimeout(200);
    const tabs = await page.$$eval('nav button', (bs) => bs.filter((x) => getComputedStyle(x).display !== 'none').map((x) => x.dataset.t));
    console.log(mode, 'tabs:', tabs.join(','));
    for (const t of tabs) { await page.click('nav [data-t=' + t + ']'); await page.waitForTimeout(200); const eb = await page.$eval('#errBar', (e) => e.style.display !== 'none' ? e.textContent : ''); if (eb) errs.push(mode + '/' + t + ' errBar: ' + eb); }
  }
  console.log('errors:', errs.length); errs.forEach((e) => console.log(' ', e));
  await b.close(); srv.server.close();
})();
