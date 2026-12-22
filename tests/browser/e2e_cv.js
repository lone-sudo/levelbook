const { chromium } = require('playwright');
const { staticServer } = require('./servers'); const fs = require('fs');
const ROOT = process.argv[2], OUT = process.argv[3] || '/tmp/cvout'; fs.mkdirSync(OUT, { recursive: true });
const R = []; const rec = (n, ok, note) => { R.push(ok); console.log((ok ? 'PASS ' : 'FAIL ') + n + (note ? '  -> ' + note : '')); };
const DESIGN = 'Station,Slope L,CL,Slope R\n2+640,-0.025,1837.100,-0.025\n2+660,-0.025,1836.980,-0.025\n2+680,-0.025,1836.860,-0.025\n2+700,-0.025,1836.740,-0.025\n2+720,-0.025,1836.620,-0.025\n';
(async () => {
  const srv = await staticServer(ROOT, 8841, ''); const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 412, height: 915 }, acceptDownloads: true }); const page = await ctx.newPage(); const errs = [];
  page.on('pageerror', (e) => errs.push(e.message)); page.on('dialog', (d) => d.accept());
  await page.goto(srv.url + '/'); await page.waitForTimeout(400);
  await page.click('[data-mode=cv]'); await page.waitForTimeout(200);
  await page.fill('#cvPaste', DESIGN); await page.click('[data-cvpaste]'); await page.waitForTimeout(200);
  const setv = async (p, v) => { await page.fill('[data-cv="' + p + '"]', v); };
  await setv('tbm.name', 'IKR 14'); await setv('tbm.rl', '1837.345'); await setv('tbm.bs', '1500');
  await setv('ch', '2+680'); await page.click('[data-cvset="side|R"]'); await setv('length', '6'); await setv('cg', '2');
  await page.waitForTimeout(300);
  const out = (await page.textContent('#cvOut')).replace(/\s+/g, ' ');
  console.log('   out:', out.slice(0, 700));
  rec('Method A inlet staff 2472.5 mm shown', /2472\.5|2\.4725|2,472\.5/.test(out));
  rec('Method A outlet staff 2592.5 mm shown', /2592\.5|2\.5925|2,592\.5/.test(out));
  // record + export
  const rb = await page.$('[data-cvrec]'); if (rb) { await rb.click(); rec('culvert recorded', true); } else rec('culvert recorded', false, 'no Record button');
  await page.click('nav [data-t=cvs]'); await page.waitForTimeout(200);
  console.log('   sheet:', (await page.textContent('#cvSheet')).replace(/\s+/g, ' ').slice(0, 300));
  await page.click('nav [data-t=exp]'); const [dlh] = await Promise.all([page.waitForEvent('download', { timeout: 8000 }).catch(() => null), page.click('#dlCv')]);
  if (dlh) { await dlh.saveAs(OUT + '/cv.xlsx'); rec('culvert Excel downloads', fs.statSync(OUT + '/cv.xlsx').size > 100); } else rec('culvert Excel downloads', false);
  // method B
  await page.click('nav [data-t=cvc]'); await page.click('[data-cvset="method|B"]'); await page.waitForTimeout(200);
  await setv('b.prevCh', '2+640'); await setv('b.prevRl', '1836.60'); await setv('b.dist', '40'); await setv('b.grad', '1');
  await page.waitForTimeout(300);
  const outB = (await page.textContent('#cvOut')).replace(/\s+/g, ' '); console.log('   B out:', outB.slice(0, 500));
  rec('no page errors', errs.length === 0, errs.join('|'));
  await b.close(); srv.server.close(); console.log('\n' + R.length + ' checks, failures ' + R.filter((x) => !x).length);
})().catch((e) => { console.error('HARNESS ERROR', e); process.exit(1); });
