const { chromium } = require('playwright');
const { staticServer } = require('./servers'); const fs = require('fs');
const ROOT = process.argv[2], OUT = process.argv[3] || '/tmp/dpout'; fs.mkdirSync(OUT, { recursive: true });
const R = []; const rec = (n, ok, note) => { R.push(ok); console.log((ok ? 'PASS ' : 'FAIL ') + n + (note ? '  -> ' + note : '')); };
const DESIGN = 'Station,Slope L,CL,Slope R\n2+640,-0.025,1837.100,-0.025\n2+660,-0.025,1836.980,-0.025\n2+680,-0.025,1836.860,-0.025\n2+700,-0.025,1836.740,-0.025\n';
const DESIGN_B = 'Station,Slope L,CL,Slope R\n5+000,-0.02,1790.000,-0.02\n5+020,-0.02,1789.900,-0.02\n5+040,-0.02,1789.800,-0.02\n';
const rha = (x) => x < 0 ? -Math.floor(-x + 0.5 + 1e-9) : Math.floor(x + 0.5 + 1e-9);
(async () => {
  const srv = await staticServer(ROOT, 8831, ''); const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 412, height: 915 }, acceptDownloads: true }); const page = await ctx.newPage(); const errs = [];
  page.on('pageerror', (e) => errs.push(e.message)); page.on('dialog', (d) => d.accept());
  await page.goto(srv.url + '/'); await page.waitForTimeout(400);
  await page.click('[data-mode=dp]'); await page.fill('#title', 'Dip Road'); await page.click('[data-lay=TSG]'); await page.fill('#start', '2+640');
  await page.fill('#designText', DESIGN); await page.click('#applyDesign');
  await page.click('nav [data-t=entry]');
  await page.click('[data-ev=tbm]'); await page.fill('#tbmName', 'IKR02'); await page.fill('#tbmBs', '1500'); await page.fill('#tbmRl', '1837.345'); await page.click('#okTbm');   // HI 1838845
  await page.click('[data-ev=fs]'); await page.fill('#fsFs', '1500'); await page.fill('#fsRl', '1837.345'); await page.click('#okFs');   // closes exactly
  await page.click('nav [data-t=dip]');
  await page.fill('#dChn', '2+660'); await page.fill('#dL', '1520'); await page.fill('#dR', '1580'); await page.click('#dAdd');
  // oracle at 2+660: CL design = 1836.980 + 0.150 = 1837.130 -> ref = 1837.130 + 0.300 = 1837.430 m = 1837430 mm
  const HI = 1838845, ref = 1837430; const pegL = HI - 1520, pegR = HI - 1580; const mL = rha((ref - pegL) / 10), mR = rha((ref - pegR) / 10);
  const txt = (await page.textContent('#dipCards')).replace(/\s+/g, ' ');
  console.log('   card:', txt.slice(0, 200)); console.log('   expect LEFT', mL, 'RIGHT', mR);
  const fmt = (m) => m > 0 ? '+' + m : String(m);
  rec('peg marks match oracle', txt.includes(fmt(mL)) && txt.includes(fmt(mR)));
  // tape targets at 2+660: left = 300 + (cl - l3) = 300 + 0.075*1000 = 375 -> 38 (rha 37.5 -> 38)
  const tgt = (await page.textContent('#dipTargets')).replace(/\s+/g, ' ');
  rec('tape targets row 2+660 = 38 / 30 / 38', /2\+660\*?\s*38.*30.*38/.test(tgt) || /2\+660 38 /.test(tgt), tgt.slice(0, 140));
  // failed closure blocks
  await page.click('nav [data-t=entry]'); await page.click('[data-ev=cp]'); await page.fill('#cpFs', '1600'); await page.fill('#cpBs', '1500'); await page.click('#okCp');
  await page.click('[data-ev=fs]'); await page.fill('#fsFs', '1500'); await page.fill('#fsRl', '1837.300'); await page.click('#okFs');
  await page.click('nav [data-t=dip]'); const cards = (await page.textContent('#dipCards')).replace(/\s+/g, ' ');
  console.log('   closure state:', (await page.textContent('#dipClose2')).replace(/\s+/g, ' ').slice(0, 260));
  // Excel
  await page.click('nav [data-t=exp]'); const [dlh] = await Promise.all([page.waitForEvent('download', { timeout: 8000 }).catch(() => null), page.click('#dlDip')]);
  if (dlh) { await dlh.saveAs(OUT + '/dp.xlsx'); rec('dippings Excel downloads', fs.statSync(OUT + '/dp.xlsx').size > 100); } else rec('dippings Excel downloads', false);
  // D12: load a second design with a different range; are From/To refreshed?
  await page.click('nav [data-t=setup]'); await page.fill('#designText', DESIGN_B); await page.click('#applyDesign');
  await page.click('nav [data-t=dip]'); const from = await page.inputValue('#dFrom'), to = await page.inputValue('#dTo');
  rec('From/To chainage follow a newly loaded design', from === '5+000' && to === '5+040', 'From=' + from + ' To=' + to + '  (design is 5+000..5+040)');
  rec('no page errors', errs.length === 0, errs.join('|'));
  await b.close(); srv.server.close(); console.log('\n' + R.length + ' checks, failures ' + R.filter((x) => !x).length);
})().catch((e) => { console.error('HARNESS ERROR', e); process.exit(1); });
