const { chromium } = require('playwright');
const { staticServer } = require('./servers'); const fs = require('fs');
const ROOT = process.argv[2], OUT = process.argv[3] || '/tmp/lvout';
fs.mkdirSync(OUT, { recursive: true });
const R = []; const rec = (n, ok, note) => { R.push(ok); console.log((ok ? 'PASS ' : 'FAIL ') + n + (note ? '  -> ' + note : '')); };
// realistic design: chainage 2+640..2+760, every 20 m, falling road, crossfall -2.5% both sides
const DESIGN = 'Station,Slope L,CL,Slope R\n2+640,-0.025,1837.100,-0.025\n2+660,-0.025,1836.980,-0.025\n2+680,-0.025,1836.860,-0.025\n2+700,-0.025,1836.740,-0.025\n2+720,-0.025,1836.620,-0.025\n2+740,-0.025,1836.500,-0.025\n2+760,-0.025,1836.380,-0.025\n';
(async () => {
  const srv = await staticServer(ROOT, 8821, ''); const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 412, height: 915 }, acceptDownloads: true }); const page = await ctx.newPage(); const errs = [];
  page.on('pageerror', (e) => errs.push('PAGEERROR ' + e.stack.split('\n').slice(0,3).join(' <- '))); page.on('dialog', (d) => d.accept());
  await page.goto(srv.url + '/'); await page.waitForTimeout(500);
  await page.click('[data-mode=lv]'); await page.fill('#title', 'Test Road'); await page.click('[data-lay=TSG]'); await page.fill('#start', '2+640'); await page.fill('#interval', '20');
  await page.fill('#designText', DESIGN); await page.click('#applyDesign'); await page.waitForTimeout(200);
  rec('design loaded (7 stations)', /7 stations/.test(await page.textContent('#designInfo')), await page.textContent('#designInfo'));
  await page.click('#toEntry');
  // TBM RL 1837.345 m, BS 1500 mm  -> HI = 1838845
  await page.click('[data-ev=tbm]'); await page.fill('#tbmName', 'IKR02'); await page.fill('#tbmBs', '1500'); await page.fill('#tbmRl', '1837.345'); await page.click('#okTbm');
  // chainage 2+640: design TSG = 1837.100+0.150 = 1837.250 CL ; 3L/3R = 1837.250-0.075=1837.175 ; 4.5 = 1837.1375
  // readings (mm): 4.5L 1700 3L 1660 CL 1590 3R 1665 4.5R 1705  => RED = 1838845 - r
  await page.click('#mBatch');
  await page.fill('#batchIn', '1700 1660 1590 1665 1705  1710 1670 1600 1675 1715'); await page.click('#addBatch');
  const calc = await page.evaluate(() => JSON.parse(JSON.stringify(window.__lb.calc().rows.map((r) => ({ m: r.m, pos: r.pos, red: r.red, design: r.design, diff: r.diffMm, label: r.label })))));
  // oracle
  const HI = 1837345 + 1500; const dl = (cl, off) => cl + off + 0.150;
  const o = [];
  [[2640, 1837.100, [1700, 1660, 1590, 1665, 1705]], [2660, 1836.980, [1710, 1670, 1600, 1675, 1715]]].forEach(([m, cl, rd]) => {
    const lv = [cl - 0.1125, cl - 0.075, cl, cl - 0.075, cl - 0.1125];
    rd.forEach((r, i) => { const red = HI - r, des = Math.round((lv[i] + 0.150) * 1e6) / 1e6; o.push({ m, pos: i + 1, red, design: des, diff: (()=>{const v=des*1000-red; return v<0?-Math.floor(-v+0.5+1e-9):Math.floor(v+0.5+1e-9);})() }); });
  });
  let bad = 0; o.forEach((x, i) => { const c = calc.filter((r) => r.pos)[i]; if (!c || c.m !== x.m || c.pos !== x.pos || c.red !== x.red || Math.abs(c.design - x.design) > 1e-9 || c.diff !== x.diff) { bad++; console.log('   mismatch', JSON.stringify(x), JSON.stringify(c)); } });
  rec('10 readings match independent calculation', bad === 0, bad + ' mismatches');
  // CP then more, then FS check on TBM
  await page.click('[data-ev=cp]'); await page.fill('#cpFs', '1800'); await page.fill('#cpBs', '1400'); await page.click('#okCp');
  await page.fill('#batchIn', '1500 1450 1380 1455 1505'); await page.click('#addBatch');
  await page.click('[data-ev=fs]'); await page.fill('#fsFs', '1495'); await page.fill('#fsRl', '1837.345'); await page.click('#okFs');
  const msg = await page.textContent('#msg'); rec('FS check message shown', /TBM check/.test(msg), msg.replace(/\s+/g, ' ').slice(0, 120));
  // results
  await page.click('nav [data-t=res]'); await page.waitForTimeout(200);
  rec('results table has rows', (await page.$$eval('#chT tr', (t) => t.length)) >= 3);
  console.log('   totals:', (await page.textContent('#tot')).replace(/\s+/g, ' ').slice(0, 200));
  // log tap-to-edit
  await page.click('nav [data-t=log]'); await page.click('#logT tr[data-i="0"]'); await page.waitForTimeout(100);
  rec('edit panel opens', await page.$eval('#edit', (e) => e.className.includes('on')));
  await page.click('#edCancel');
  // exports
  await page.click('nav [data-t=exp]');
  for (const [id, nm] of [['#dlXlsx', 'lv.xlsx'], ['#dlCsv', 'lv.csv'], ['#dlJson', 'backup.json']]) {
    const [dlh] = await Promise.all([page.waitForEvent('download', { timeout: 8000 }).catch(() => null), page.click(id)]);
    if (dlh) { await dlh.saveAs(OUT + '/' + nm); rec('download ' + nm, fs.statSync(OUT + '/' + nm).size > 100, fs.statSync(OUT + '/' + nm).size + ' bytes'); } else rec('download ' + nm, false, 'no download event');
  }
  // new section + undo
  await page.fill('#rsCh', '').catch(() => {});
  const before = await page.evaluate(() => window.__lb.S.rows.length);
  await page.click('#newSec'); const mid = await page.evaluate(() => window.__lb.S.rows.length); await page.click('nav [data-t=exp]'); await page.click('#undoSec'); const after = await page.evaluate(() => window.__lb.S.rows.length);
  rec('start new section clears, undo restores', mid === 0 && after === before, before + '/' + mid + '/' + after);
  // restore backup
  await page.click('nav [data-t=exp]'); await page.click('#reset'); const cleared = await page.evaluate(() => window.__lb.S.rows.length);
  await page.setInputFiles('#upJson', OUT + '/backup.json'); await page.waitForTimeout(300); const restored = await page.evaluate(() => window.__lb.S.rows.length);
  rec('clear then restore backup', cleared === 0 && restored === before, cleared + '/' + restored);
  rec('no page errors', errs.length === 0, errs.join(' | '));
  await b.close(); srv.server.close(); console.log('\n' + R.length + ' checks, failures ' + R.filter((x) => !x).length);
})().catch((e) => { console.error('HARNESS ERROR', e); process.exit(1); });
