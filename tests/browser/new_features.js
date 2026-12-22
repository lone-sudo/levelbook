const { chromium } = require('playwright'); const { staticServer } = require('./servers');
const ROOT = process.argv[2]; const R = []; const rec = (n, ok, note) => { R.push(ok); console.log((ok ? 'PASS ' : 'FAIL ') + n + (note ? '  -> ' + note : '')); };
const DESIGN = 'Station,Slope L,CL,Slope R\n2+640,-0.025,1837.100,-0.025\n2+660,-0.025,1836.980,-0.025\n2+680,-0.025,1836.860,-0.025\n';
(async () => {
  const srv = await staticServer(ROOT, 8901, ''); const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 412, height: 915 } }); let page = await ctx.newPage(); page.setDefaultTimeout(4000); const errs = [];
  page.on('pageerror', (e) => errs.push(e.message)); let dlg = []; page.on('dialog', (d) => { dlg.push(d.message()); d.accept(); });
  await page.goto(srv.url + '/'); await page.waitForTimeout(300);
  // --- settings survive without tapping anything (page killed while typing)
  await page.click('summary:has-text("More settings")'); await page.fill('#title', 'Kisii Road'); await page.fill('#start', '3+100'); await page.fill('#leveller', 'Wanjiru'); await page.waitForTimeout(700);
  await page.reload(); await page.waitForTimeout(500);
  rec('typed settings survive a page kill', (await page.inputValue('#title')) === 'Kisii Road' && (await page.inputValue('#start')) === '3+100' && (await page.inputValue('#leveller')) === 'Wanjiru');
  // --- design + tools
  await page.click('[data-lay=TSG]'); await page.fill('#start', '2+640'); await page.fill('#designText', DESIGN); await page.click('#applyDesign');
  await page.click('summary:has-text("Field tools")'); await page.fill('#tkCh', '2+650'); await page.fill('#tkHi', '1838845');
  const t = (await page.textContent('#tkT')).replace(/\s+/g, ' '); console.log('   ', t.slice(0, 220));
  rec('design check 4.5L = 1837.078 (1837.0775) and staff 1767.5', /4\.5L 1837\.078 1767\.5/.test(t) || /1837\.078.*1767\.5/.test(t));
  rec('design check CL = 1837.190, staff 1655.0', /CL\s*1837\.190\s*1655\.0/.test(t));
  await page.fill('#tpD', '60'); await page.fill('#tp1a', '1500'); await page.fill('#tp1b', '1480'); await page.fill('#tp2a', '1560'); await page.fill('#tp2b', '1530'); await page.fill('#tpTol', '10');
  const tp = (await page.textContent('#tpOut')).replace(/\s+/g, ' '); console.log('   ', tp.slice(0, 300));
  rec('two-peg: error +10.00 mm over 60 m, +16.67 per 100 m, +5.00 at 30 m, OUTSIDE', /\+10\.00 mm/.test(tp) && /\+16\.67 mm/.test(tp) && /\+5\.00 mm/.test(tp) && /OUTSIDE/.test(tp));
  // --- RL echo and units guard
  await page.click('#toEntry'); await page.click('[data-ev=tbm]'); await page.fill('#tbmRl', '1837.345'); rec('TBM RL echo', /1837\.345 m/.test(await page.textContent('#tbmEcho')));
  await page.fill('#tbmBs', '1.5'); await page.click('#okTbm');
  const r0 = await page.evaluate(() => window.__lb.S.rows[0]); rec('BS typed 1.5 (metres) becomes 1500 mm', r0 && r0.bs === 1500, JSON.stringify(r0 && r0.bs)); rec('...and says so', /read as millimetres/.test(await page.textContent('#msg')));
  await page.click('#mBatch'); await page.fill('#batchIn', '1.249 1200 1300 1250 1.26'); await page.click('#addBatch');
  const is = await page.evaluate(() => window.__lb.S.rows.slice(1).map((r) => r.is)); rec('batch 1.249 ... 1.26 -> 1249 1200 1300 1250 1260', JSON.stringify(is) === JSON.stringify([1249, 1200, 1300, 1250, 1260]), JSON.stringify(is));
  await page.click('[data-ev=cp]'); await page.fill('#cpFs', '1.8'); await page.fill('#cpBs', '1400'); await page.click('#okCp'); const cp = await page.evaluate(() => window.__lb.S.rows.slice(-1)[0]); rec('CP FS 1.8 -> 1800, BS 1400 stays', cp.fs === 1800 && cp.bs === 1400);
  await page.click('[data-ev=fs]'); await page.fill('#fsFs', '1.495'); await page.click('#okFs'); const fsr = await page.evaluate(() => window.__lb.S.rows.slice(-1)[0]); rec('FS 1.495 -> 1495', fsr.fs === 1495);
  await page.fill('#batchIn', '1500.5 1,5'); const bi = (await page.textContent('#batchInfo')); console.log('   batch info:', bi.replace(/\s+/g,' '));
  await page.evaluate(() => { const S = window.__lb.S; S.rows.splice(6); });   // back to 6 rows for the rest of the test
  await page.fill('#batchIn', '');
  // --- two-peg accepts metres too
  await page.click('nav [data-t=setup]'); await page.fill('#tpD', '60'); await page.fill('#tp1a', '1.5'); await page.fill('#tp1b', '1.48'); await page.fill('#tp2a', '1.56'); await page.fill('#tp2b', '1.53');
  rec('two-peg with readings in metres gives the same +10.00 mm', /\+10\.00 mm/.test(await page.textContent('#tpOut')));
  // --- restore asks, keeps safety copy, can be undone
  await page.click('nav [data-t=exp]'); const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#dlJson')]); await dl.saveAs('/tmp/bk13.json');
  await page.click('#reset'); rec('clear this job -> 0 rows', (await page.evaluate(() => window.__lb.S.rows.length)) === 0);
  await page.click('nav [data-t=exp]'); rec('undo link appears after clear', await page.isVisible('#undoPrev'), await page.textContent('#undoPrev'));
  await page.click('#undoPrev'); rec('undo clear brings 6 rows back', (await page.evaluate(() => window.__lb.S.rows.length)) === 6);
  dlg = []; await page.setInputFiles('#upJson', '/tmp/bk13.json'); await page.waitForTimeout(300); rec('restore asked for confirmation', dlg.some((m) => /Restore this backup/.test(m)));
  await page.setInputFiles('#upJson', '/tmp/bk13.json'); await page.waitForTimeout(300); rec('same backup can be chosen twice', dlg.filter((m) => /Restore this backup/.test(m)).length === 2);
  // --- reopen on the last screen
  await page.click('nav [data-t=log]'); await page.reload(); await page.waitForTimeout(500); rec('reopens on the LOG screen', await page.$eval('#s-log', (e) => e.className === 'on'));
  // --- dippings: pegs follow the rows after a delete
  await page.click('[data-mode=dp]'); await page.fill('#designText', DESIGN); await page.click('#applyDesign'); await page.click('nav [data-t=entry]');
  await page.click('[data-ev=tbm]'); await page.fill('#tbmBs', '1500'); await page.fill('#tbmRl', '1837.345'); await page.click('#okTbm');
  await page.click('[data-ev=fs]'); await page.fill('#fsFs', '1500'); await page.fill('#fsRl', '1837.345'); await page.click('#okFs');
  await page.click('nav [data-t=dip]'); await page.fill('#dChn', '2+660'); await page.fill('#dL', '1520'); await page.fill('#dR', '1580'); await page.click('#dAdd');
  await page.click('nav [data-t=log]'); await page.click('#logT tr[data-i="1"]'); await page.click('#edDel');   // delete the FS row (row 2); peg was entered after it
  const pg = await page.evaluate(() => window.__lb.S.pg.map((g) => ({ n: g.n, rows: window.__lb.S.rows.length })));
  rec('peg stays inside the book after deleting a row', pg.length === 1 && pg[0].n <= pg[0].rows, JSON.stringify(pg));
  await page.click('nav [data-t=entry]'); await page.click('#undo'); const pg2 = await page.evaluate(() => window.__lb.S.pg.map((g) => g.n <= window.__lb.S.rows.length)); rec('peg stays inside the book after Undo', pg2.every(Boolean));
  rec('no page errors', errs.length === 0, errs.join('|'));
  await b.close(); srv.server.close(); console.log('\n' + R.length + ' checks, failures ' + R.filter((x) => !x).length);
})().catch((e) => { console.error('HARNESS ERROR', e.message.split('\n').slice(0,4).join(' | ')); process.exit(1); });
