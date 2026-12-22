/* Second culvert test: every expected number was worked out by hand (the comment on each case shows how). Run: node tests/t_culvert2.js */
const K = require('./culvert.js'); const R = []; let n = 0;
const near = (a, b, tol) => a !== null && Math.abs(a - b) <= (tol || 1e-9);
function t(name, ok, note) { n++; R.push(ok); console.log((ok ? 'PASS ' : 'FAIL ') + name + (note ? '  -> ' + note : '')); }
const ST = []; for (let m = 2640; m <= 2760; m += 20) ST.push({ m, cl: 1837.100 - 0.006 * (m - 2640), sl: -0.025, sr: -0.025 });   // falls 0.6 % towards higher chainage, 2.5 % crossfall
const book = K.cvBook([{ t: 'tbm', name: 'TBM', rl: 1837.345, bs: 1500 }, { t: 'cp', name: 'CP1', fs: 1200, bs: 1400 }]);   // S1 HI 1838.845, CP 1837.645, S2 HI 1839.045
const S = book.setups;
t('book: two setups, HI 1838.845 and 1839.045', S.length === 2 && near(S[0].hi, 1838.845) && near(S[1].hi, 1839.045), S.map((s) => s.hi).join(' / '));
t('book arithmetic check: BS 1500 - FS 1200 = 300 = rise 300 mm', book.checks[0].n && near(book.checks[0].a, 300, 1e-6) && near(book.checks[0].b, 300, 1e-6) && book.checks[0].ok);
const base = () => { const c = K.cvDefaults(); c.ch = '2+680'; c.side = 'R'; c.length = '10'; c.cg = '1.5'; c.orient = 'along'; c.flow = 'inc'; c.p1 = { hiSel: 'S1', hiMan: '' }; c.p2 = { hiSel: 'S2', hiMan: '' }; return c; };
// Case 1  design(2+680,R,4.5) = 1837.100 - 0.24 - 0.1125 = 1836.7475 ; inlet = +0.475 -0.850 = 1836.3725 ; fall = 1.5% x 10 = 0.15 ; outlet = 1836.2225
let r = K.cvCompute(base(), S, ST); let A = r.A;
t('along/inc: inlet target 1836.3725, outlet 1836.2225', A.ok && near(A.pegs[0].target, 1836.3725) && near(A.pegs[1].target, 1836.2225), A.ok ? A.pegs.map((p) => p.target.toFixed(4)).join(' / ') : A.errors.join('|'));
t('along/inc: outlet chainage 2+690, same side R', A.pegs[1].ch === 2690 && A.pegs[1].side === 'R');
t('own HI per end: staff inlet 2.4725 (S1), outlet 2.8225 (S2)', near(A.pegs[0].staff, 2.4725) && near(A.pegs[1].staff, 2.8225), A.pegs.map((p) => p.staff.toFixed(4)).join(' / '));
// Case 2  flow towards lower chainage: outlet 10 m back
let c = base(); c.flow = 'dec'; r = K.cvCompute(c, S, ST);
t('along/dec: outlet chainage 2+670', r.A.pegs[1].ch === 2670, String(r.A.pegs[1].ch));
// Case 3  internal invert with 100 mm bed: +0.100
c = base(); c.ref = 'internal'; c.bed = '100'; r = K.cvCompute(c, S, ST);
t('internal invert, bed 100 mm: inlet 1836.4725', near(r.A.pegs[0].target, 1836.4725), r.A.pegs[0].target.toFixed(4));
// Case 4  culvert gradient taken from the design only when the road falls the way the water flows
c = base(); c.cg = ''; r = K.cvCompute(c, S, ST);
t('cg from design, flow inc (road falls to higher chainage): 0.6 %, fall 0.06 m, outlet 1836.3125', r.A.ok && r.common.cg.source === 'design' && near(r.common.cg.used, 0.6, 1e-9) && near(r.A.pegs[1].target, 1836.3725 - 0.06), r.A.ok ? r.A.pegs[1].target.toFixed(4) : r.A.errors.join('|'));
c = base(); c.cg = ''; c.flow = 'dec'; r = K.cvCompute(c, S, ST);
t('cg from design refused when the road falls AGAINST the flow', !r.A.ok && /opposite way/.test(r.common.cg.msg), r.common.cg.msg.slice(0, 80));
c = base(); c.cg = ''; c.orient = 'across'; r = K.cvCompute(c, S, ST);
t('across the road: road gradient is never used as culvert gradient', !r.A.ok && /Type the culvert gradient/.test(r.common.cg.msg));
c = base(); c.cg = '-2'; r = K.cvCompute(c, S, ST); t('negative culvert gradient refused', !r.A.ok && /positive/.test(r.common.cg.msg));
// Case 5  across: outlet on the opposite side, same chainage
c = base(); c.orient = 'across'; c.cg = '2'; c.length = '6'; r = K.cvCompute(c, S, ST);
t('across: outlet same chainage, side L; inlet 1836.3725; outlet 1836.2525', r.A.pegs[1].ch === 2680 && r.A.pegs[1].side === 'L' && near(r.A.pegs[0].target, 1836.3725) && near(r.A.pegs[1].target, 1836.2525));
// Case 6  one unit whatever is typed: metres or millimetres give the same answer
const mm = base(); mm.tbm = { name: 'T', rl: '1837345', bs: '1500' }; mm.adj = '475'; mm.height = '850'; mm.bed = '0';
const mt = base(); mt.tbm = { name: 'T', rl: '1837.345', bs: '1.5' }; mt.adj = '0.475'; mt.height = '0.85'; mt.bed = '0.0';
const rowsA = K.cvRowsFrom(mm), rowsB = K.cvRowsFrom(mt); const bA = K.cvBook(rowsA), bB = K.cvBook(rowsB);
const rA = K.cvCompute(Object.assign(mm, { p1: { hiSel: '', hiMan: '' }, p2: { hiSel: '', hiMan: '' } }), bA.setups, ST), rB = K.cvCompute(Object.assign(mt, { p1: { hiSel: '', hiMan: '' }, p2: { hiSel: '', hiMan: '' } }), bB.setups, ST);
t('mm and metres typed give identical targets and staff', near(rA.A.pegs[0].target, rB.A.pegs[0].target) && near(rA.A.pegs[0].staff, rB.A.pegs[0].staff) && near(rA.A.pegs[1].staff, rB.A.pegs[1].staff), rA.A.pegs[0].staff.toFixed(4) + ' vs ' + rB.A.pegs[0].staff.toFixed(4));
t('staff = 1838.845 - 1836.3725 = 2.4725 with the latest setup', near(rA.A.pegs[0].staff, 2.4725));
// Case 7  beyond the design table: extrapolated and flagged  (2+780 = 1837.1 - 0.84 = 1836.26 ; -0.1125 = 1836.1475)
c = base(); c.ch = '2+780'; r = K.cvCompute(c, S, ST);
t('extrapolated design 1836.1475 and a warning', near(r.common.designRl, 1836.1475) && r.warnings.some((w) => /EXTRAPOLATED/.test(w)), r.common.designRl.toFixed(4));
// Case 8  Method B
c = base(); c.method = 'B'; c.cg = '2'; c.length = '6'; c.b.mode = 'rl'; c.b.prevRl = '1836.60'; c.b.dist = '40'; c.b.grad = '1'; c.b.gdir = 'up'; r = K.cvCompute(c, S, ST);
t('B typed, uphill 1 % over 40 m: inlet 1837.000, outlet 1836.880', r.B.ok && near(r.B.pegs[0].target, 1837.000) && near(r.B.pegs[1].target, 1836.880), r.B.ok ? r.B.pegs.map((p) => p.target.toFixed(3)).join('/') : r.B.errors.join('|'));
c.b.gdir = 'down'; r = K.cvCompute(c, S, ST); t('B downhill: inlet 1836.200', near(r.B.pegs[0].target, 1836.200));
c = base(); c.cg = '2'; c.length = '6'; c.b.mode = 'staff'; c.b.prevHiSel = 'S1'; c.b.prevStaff = '2245'; c.b.dist = '40'; c.b.grad = '1'; c.b.gdir = 'up'; r = K.cvCompute(c, S, ST);
t('B from the previous staff reading: 1838.845 - 2.245 = 1836.600 -> inlet 1837.000', r.B.ok && near(r.B.pegs[0].target, 1837.000), r.B.ok ? r.B.pegs[0].target.toFixed(4) : r.B.errors.join('|'));
c = base(); c.cg = '2'; c.length = '6'; c.b.prevCh = '2+640'; c.b.prevRl = '1836.60'; c.b.mode = 'rl'; r = K.cvCompute(c, S, ST);   // gradient + direction + distance all from the design: 0.6 % down over 40 m = 0.24
t('B with nothing typed: design gives 0.6 % downhill over 40 m -> inlet 1836.360', r.B.ok && near(r.B.pegs[0].target, 1836.360) && r.B.info.dirUsed === 'down' && r.B.info.fromDesign, r.B.ok ? r.B.pegs[0].target.toFixed(4) : r.B.errors.join('|'));
c = base(); c.cg = '2'; c.length = '6'; c.b.prevRl = '1836.60'; c.b.dist = '40'; c.b.grad = '1'; r = K.cvCompute(c, S, ST);
t('B never guesses a direction: no gdir and no design delta -> asks', !r.B.ok && r.B.errors.some((e) => /uphill or downhill/.test(e)) || r.B.ok === false);
// Case 9  A and B compared: difference reported in mm
c = base(); c.cg = '2'; c.length = '6'; c.b.prevRl = '1836.60'; c.b.dist = '40'; c.b.grad = '1'; c.b.gdir = 'up'; r = K.cvCompute(c, S, ST);
t('A (1836.3725) vs B (1837.000): comparison 627.5 mm, B higher', r.compare && near(r.compare[0].mm, 627.5, 1e-6) && r.compare[0].higher === 'B', r.compare ? r.compare[0].mm.toFixed(1) + ' ' + r.compare[0].higher : 'no compare');
// Case 10  warnings on impossible staff readings
c = base(); c.tbm = { name: 'T', rl: '1830.000', bs: '1500' }; const b2 = K.cvBook(K.cvRowsFrom(c)); c.p1 = c.p2 = { hiSel: '', hiMan: '' }; r = K.cvCompute(c, b2.setups, ST);
t('target above the instrument: negative staff warned', r.warnings.some((w) => /negative/.test(w)), r.A.pegs[0].staff.toFixed(3));
c = base(); c.p1 = c.p2 = { hiSel: 'manual', hiMan: '1850.000' }; r = K.cvCompute(c, S, ST); t('staff over 5 m warned', r.warnings.some((w) => /over 5 m/.test(w)));
c = base(); c.p1 = c.p2 = { hiSel: 'manual', hiMan: '1838.845' }; r = K.cvCompute(c, S, ST); t('typed HI 1838.845 = same staff as S1', near(r.A.pegs[0].staff, 2.4725));
// Case 11  drainage continuity along one drain
c = base(); r = K.cvCompute(c, S, ST); const rec1 = K.cvMakeRecord(c, r, 'A');
c = base(); c.ch = '2+700'; r = K.cvCompute(c, S, ST); const rec2 = K.cvMakeRecord(c, r, 'A');   // inlet design 1837.1 - 0.36 - 0.1125 = 1836.6275 -> target 1836.2525 ; upstream outlet 1836.2225
t('record values: first outlet 1836.2225, second inlet 1836.2525', near(rec1.outlet, 1836.2225) && near(rec2.inlet, 1836.2525));
let cont = K.cvContinuity(rec2, [rec1]);
t('continuity: outlet 30.0 mm LOWER than the next inlet -> uphill issue', cont.length === 1 && !cont[0].ok && /UPHILL/.test(cont[0].issues[0]) && /30\.0 mm/.test(cont[0].issues[0]), (cont[0].issues[0] || cont[0].notes.join('|')).slice(0, 110));
c = base(); c.ch = '2+700'; c.cg = '3'; r = K.cvCompute(c, S, ST); const rec3 = K.cvMakeRecord(c, r, 'A'); const recX = Object.assign({}, rec1, { outlet: 1836.2825 });   // outlet now 30 mm higher than the inlet 1836.2525: water falls
cont = K.cvContinuity(rec2, [recX]); t('continuity: outlet 30 mm higher than next inlet -> falls 30.0 mm over 10 m, no issue', cont[0].ok && /falls 30\.0 mm over 10 m \(0\.3%\)/.test(cont[0].notes.join(' ')), cont[0].notes.join(' | ').slice(0, 150));
const rAcross = Object.assign({}, rec2, { orient: 'across' }); cont = K.cvContinuity(rAcross, [rec1]); t('continuity: across-the-road culvert is "not directly comparable"', !cont[0].reasons.length === false);
// Case 12  history keeps the last three
let h = []; [2640, 2660, 2680, 2700].forEach((m) => { h = K.cvAddRecord(h, Object.assign({}, rec1, { ch: m })); }); t('history keeps the last three, oldest dropped', h.length === 3 && h[0].ch === 2660 && h[2].ch === 2700);
h = K.cvAddRecord(h, Object.assign({}, rec1, { ch: 2700, inlet: 1 })); t('same chainage/side replaces instead of duplicating', h.length === 3 && h[2].inlet === 1);
// Case 13  chainage formats and the display helper
t('chainage "2+680" = 2680, "0+540" = 540, "1+020" = 1020, "540" = 540', K.cvCh('2+680') === 2680 && K.cvCh('0+540') === 540 && K.cvCh('1+020') === 1020 && K.cvCh('540') === 540);
t('cvFmtCh(2680) = 2+680, (540) = 0+540, (2680.5) = 2+680.5', K.cvFmtCh(2680) === '2+680' && K.cvFmtCh(540) === '0+540' && K.cvFmtCh(2680.5) === '2+680.5');
t('cvRd: 1.5 -> 1500, 2750 -> 2750, 2.750 -> 2750, 0.475 -> 475, 14.9 -> 14900, 15.0 -> 15', K.cvRd('1.5') === 1500 && K.cvRd('2750') === 2750 && K.cvRd('2.750') === 2750 && near(K.cvRd('0.475'), 475) && near(K.cvRd('14.9'), 14900) && K.cvRd('15.0') === 15);
t('cvLevel: 1837345 and 1837.345 both 1837.345 m', near(K.cvLevel('1837345'), 1837.345) && near(K.cvLevel('1837.345'), 1837.345));
console.log('\n' + n + ' checks, failures ' + R.filter((x) => !x).length);
