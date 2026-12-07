/* Culvert levels engine. No screen code in here, so it can be tested on its own.
   Levels and distances are in metres inside. Staff readings, BS, FS, IS and the road/culvert adjustments are TYPED in mm and converted here.
   Nothing is rounded until it is displayed. */

function cvNum(v) { if (v === null || v === undefined || v === '') return null; if (typeof v === 'number') return isFinite(v) ? v : null; var n = Number(String(v).replace(/,/g, '').trim()); return isFinite(n) ? n : null; }
/* One unit, whatever is typed. Levels: 1837345 (mm) and 1837.345 (m) both mean 1837.345 m. Readings and adjustments: 2750 or 2.750 both mean 2750 mm. */
function cvLevel(v) { var n = cvNum(v); if (n === null) return null; return Math.abs(n) >= 10000 ? n / 1000 : n; }
function cvRd(v) { var n = cvNum(v); if (n === null) return null; return (String(v).indexOf('.') >= 0 && Math.abs(n) < 15) ? n * 1000 : n; }
function cvCh(v) {   // '0+540' -> 540, '1+020' -> 1020, '540' -> 540
  if (typeof v === 'number') return isFinite(v) ? v : null;
  var s = String(v === null || v === undefined ? '' : v).trim(); if (!s) return null;
  var m = s.match(/^(\d+)\s*\+\s*(\d{1,3}(?:\.\d+)?)$/); if (m) return Number(m[1]) * 1000 + Number(m[2]);
  return cvNum(s);
}
function cvFmtCh(m) { if (m === null || m === undefined) return ''; var k = Math.floor(m / 1000), r = m - k * 1000; var t = (Math.round(r * 1000) / 1000).toString(); var p = t.split('.'); p[0] = ('00' + p[0]).slice(-3); return k + '+' + p.join('.'); }
function cvF3(x) { return x === null || x === undefined || !isFinite(x) ? '' : (Math.abs(x) < 0.0005 ? 0 : x).toFixed(3); }
function cvMm(x) { return x === null || x === undefined ? '' : Math.round(x * 1000 * 10) / 10; }   // metres -> mm, one decimal at most (display only)

/* Design RL at a chainage by straight-line interpolation or extrapolation between two known chainages. */
function cvInterp(ch1, rl1, ch2, rl2, ch) {
  if ([ch1, rl1, ch2, rl2, ch].some(function (v) { return v === null || v === undefined || !isFinite(v); })) return { error: 'Missing chainage or level.' };
  if (ch2 === ch1) return { error: 'The two known chainages are the same.' };
  var lo = Math.min(ch1, ch2), hi = Math.max(ch1, ch2), ex = ch < lo ? 'before' : (ch > hi ? 'after' : null);
  return { rl: rl1 + ((rl2 - rl1) * (ch - ch1) / (ch2 - ch1)), extrap: ex };
}
/* Culvert bottom from the design RL. adj and height are in metres. ref 'bottom' = underside with the bed included (the 850 mm
   already includes the bed); ref 'internal' = internal invert, which sits one bed thickness above the underside. */
function cvTarget(designRl, adj, height, ref, bed) { var t = designRl + adj - height; if (ref === 'internal') t += (bed || 0); return t; }
function cvGradDiff(gradPct, dist) { return (gradPct / 100) * dist; }
function cvTransfer(prevRl, gradPct, dist, dir) { var d = cvGradDiff(gradPct, dist); return dir === 'up' ? prevRl + d : prevRl - d; }   // 'down' = lower than the previous
function cvStaff(hi, rl) { return hi - rl; }
function cvEnds(inletRl, length, gradPct, dir) { var d = cvGradDiff(gradPct, length); return { diff: d, outletRl: dir === 'up' ? inletRl + d : inletRl - d }; }

/* Levelling book. rows: {t:'tbm',name,rl(m),bs(mm)} {t:'cp',name,fs(mm),bs(mm)} {t:'is',name,is(mm)} {t:'fs',name,fs(mm)}.
   Every instrument setup gets its own HI; a staff reading is only ever used with the HI of its own setup. */
function cvBook(rows) {
  var lines = [], setups = [], checks = [], errors = [], hi = null, sid = 0, run = null;
  var setup = function (name, h, from) { sid++; setups.push({ id: 'S' + sid, hi: h, label: 'S' + sid + ' on ' + (from || ('row ' + sid)) + ', HI ' + cvF3(h) }); return 'S' + sid; };
  (rows || []).forEach(function (r, i) {
    var nm = r.name || ('Row ' + (i + 1));
    if (r.t === 'tbm') {
      var rl = cvNum(r.rl), bs = cvNum(r.bs); if (rl === null || bs === null) { errors.push(nm + ': type the TBM RL and the BS.'); return; }
      hi = rl + bs / 1000; var id = setup(nm, hi, nm);
      run = { first: rl, sbs: bs, sfs: 0, last: null, openBs: bs, name: nm }; checks.push(run);
      lines.push({ st: nm, bs: bs, hi: hi, rl: rl, rem: 'TBM, setup ' + id, setup: id });
    } else if (hi === null || !run) { errors.push(nm + ': add a TBM first.'); }
    else if (r.t === 'cp') {
      var fs = cvNum(r.fs), bs2 = cvNum(r.bs); if (fs === null || bs2 === null) { errors.push(nm + ': type the FS and the new BS.'); return; }
      var cp = hi - fs / 1000; lines.push({ st: nm, fs: fs, hi: hi, rl: cp, rem: 'CP, FS from the old setup', setup: 'S' + sid });
      hi = cp + bs2 / 1000; var id2 = setup(nm, hi, nm);
      lines.push({ st: nm, bs: bs2, hi: hi, rl: cp, rem: 'new setup ' + id2 + ' on this CP', setup: id2 });
      run.sbs += bs2; run.sfs += fs; run.last = cp; run.openBs = bs2;
    } else if (r.t === 'is') {
      var is = cvNum(r.is); if (is === null) { errors.push(nm + ': type the IS.'); return; }
      lines.push({ st: nm, is: is, hi: hi, rl: hi - is / 1000, rem: r.rem || '', setup: 'S' + sid });
    } else if (r.t === 'fs') {
      var f2 = cvNum(r.fs); if (f2 === null) { errors.push(nm + ': type the FS.'); return; }
      var rl2 = hi - f2 / 1000; lines.push({ st: nm, fs: f2, hi: hi, rl: rl2, rem: r.rem || 'FS', setup: 'S' + sid });
      run.sfs += f2; run.last = rl2; run.openBs = 0;
    }
  });
  var out = checks.map(function (k) { if (k.last === null) return { name: k.name, n: false }; var a = (k.sbs - k.openBs) - k.sfs, b = (k.last - k.first) * 1000; return { name: k.name, n: true, sbs: k.sbs - k.openBs, sfs: k.sfs, a: a, b: b, ok: Math.abs(a - b) < 0.5 }; });
  return { lines: lines, setups: setups, checks: out, errors: errors };
}

function cvHiOf(sel, man, setups) { if (sel === 'manual') return cvLevel(man); var su = setups || []; if (!sel) return su.length ? su[su.length - 1].hi : null; for (var i = 0; i < su.length; i++) if (su[i].id === sel) return su[i].hi; return null; }

/* ---- design table (stations with CL level and the slopes of each side) ---- */
function cvSorted(st) { return (st || []).slice().sort(function (a, b) { return a.m - b.m; }); }
function cvLevelAtStation(s, side, off, ov) {   // metres. Design slopes are m per m, negative = falls away from the centreline. ov = override in %, positive = falls away.
  if (side === 'C' || !off) return s.cl; var slope = (ov !== null && ov !== undefined) ? -ov / 100 : (side === 'L' ? s.sl : s.sr); return s.cl + slope * off; }
function cvPair(st, ch) { var a = cvSorted(st); if (a.length < 2) return null; for (var i = 0; i < a.length - 1; i++) if (ch >= a[i].m && ch <= a[i + 1].m) return [a[i], a[i + 1]]; return ch < a[0].m ? [a[0], a[1]] : [a[a.length - 2], a[a.length - 1]]; }
function cvDesignAt(st, ch, side, off, ov) {   // design RL at a chainage, on a side, a distance from the centreline; extrapolates (and says so) beyond the table
  var p = cvPair(st, ch); if (!p) return { error: 'No design loaded.' }; var l1 = cvLevelAtStation(p[0], side, off, ov), l2 = cvLevelAtStation(p[1], side, off, ov);
  var r = cvInterp(p[0].m, l1, p[1].m, l2, ch); r.st1 = p[0].m; r.st2 = p[1].m; r.lv1 = l1; r.lv2 = l2; return r; }
function cvSlopeAt(st, ch, side) {   // design cross slope at a chainage, % falling away from the centreline
  var p = cvPair(st, ch); if (!p || side === 'C') return null; var k = side === 'L' ? 'sl' : 'sr', r = cvInterp(p[0].m, p[0][k], p[1].m, p[1][k], ch); return r.error ? null : -r.rl * 100; }
function cvRowsFrom(c) {   // one TBM and up to three CPs -> levelling book rows
  var rows = [], t = c.tbm || {}, has = function (v) { return v !== '' && v !== undefined && v !== null; };
  if (has(t.rl) || has(t.bs)) rows.push({ t: 'tbm', name: t.name || 'TBM', rl: cvLevel(t.rl), bs: cvRd(t.bs) });
  (c.cps || []).forEach(function (q, i) { if (rows.length && (has(q.fs) || has(q.bs))) rows.push({ t: 'cp', name: 'CP' + (i + 1), fs: cvRd(q.fs), bs: cvRd(q.bs) }); });
  return rows; }

function cvDefaults() {
  return { name: '', method: 'A', orient: 'across', ch: '', side: 'L', off: '', flow: 'inc', length: '', cg: '', ref: 'bottom', bed: '0', adj: '475', height: '850', inRl: '',
    slL: '', slR: '', tbm: { name: '', rl: '', bs: '' }, cps: [],
    p1: { hiSel: '', hiMan: '' }, p2: { hiSel: '', hiMan: '' },
    a: { src: 'design', ch1: '', rl1: '', ch2: '', rl2: '' },
    b: { prevCh: '', mode: 'rl', prevRl: '', prevStaff: '', prevHiSel: '', prevHiMan: '', dist: '', grad: '', gdir: '', pick: '', pickEnd: 'out' }, hist: [] };
}

var CV_EDGE = 4.5;   // m from the centreline: the outer design position (4.5L / 4.5R) used when only a side is given
var CV_TOL = 0.0005;   // 0.5 mm: a level difference smaller than this is treated as level
function cvDir(d) { return Math.abs(d) < CV_TOL ? 'level' : (d > 0 ? 'up' : 'down'); }   // d = signed change in level in metres, new minus previous
function cvRoad(st, ch, side, off, ov) {   // the road design gradient around a chainage, on a side: the design segment that holds the chainage
  var p = cvPair(st, ch); if (!p) return null; var l1 = cvLevelAtStation(p[0], side, off, ov), l2 = cvLevelAtStation(p[1], side, off, ov), dm = p[1].m - p[0].m; if (!dm) return null;
  return { m1: p[0].m, m2: p[1].m, rl1: l1, rl2: l2, grad: (l2 - l1) / dm * 100, dir: cvDir(l2 - l1) }; }
/* Where the two ends are. Across the road: same chainage, opposite sides. Along the road: same side, the outlet is one barrel length further along the flow. */
function cvGeometry(orient, ch, side, off, flow, len) {
  if (orient === 'across') return [{ n: 1, role: 'Inlet', ch: ch, side: side, off: off }, { n: 2, role: 'Outlet', ch: ch, side: side === 'L' ? 'R' : 'L', off: off }];
  return [{ n: 1, role: 'Inlet', ch: ch, side: side, off: off }, { n: 2, role: 'Outlet', ch: (ch === null || len === null) ? null : ch + (flow === 'dec' ? -len : len), side: side, off: off }]; }
function cvPos(g) { return (g.side === 'L' ? 'Left ' : 'Right ') + g.off + ' m'; }
function cvDirTxt(d) { return d === 'down' ? 'downhill' : d === 'up' ? 'uphill' : 'level'; }

/* Both methods for the same culvert. c = culvert settings (see cvDefaults), setups = cvBook(...).setups, stations = the loaded BSG design.
   The chainage and side are those of the INLET end. The outlet is always worked from the inlet and the culvert's own gradient over its barrel length,
   never from the road design again, so the road gradient and the culvert gradient are not counted twice. */
function cvCompute(c, setups, stations) {
  var N = cvNum, W = [], res = { A: null, B: null, compare: null, warnings: W, common: {} };
  var orient = c.orient === 'along' ? 'along' : 'across', flow = c.flow === 'dec' ? 'dec' : 'inc', side = c.side === 'R' ? 'R' : 'L';
  var adj = cvRd(c.adj), ht = cvRd(c.height), bed = cvRd(c.bed), len = N(c.length), ch = cvCh(c.ch), offIn = N(c.off), off = offIn === null ? CV_EDGE : Math.abs(offIn);
  adj = adj === null ? null : adj / 1000; ht = ht === null ? null : ht / 1000; bed = (bed === null ? 0 : bed) / 1000; if (len !== null && len < 0) len = null;
  var geom = cvGeometry(orient, ch, side, off, flow, len), P = [c.p1, c.p2];
  var hiOf = function (sel, man) { return cvHiOf(sel, man, setups); };
  var hiTxt = function (sel, man) { var h = hiOf(sel, man); if (h === null) return 'not chosen'; return (sel === 'manual' ? 'typed' : sel ? sel : 'latest setup') + ', HI ' + cvF3(h); };
  var hi = [hiOf(P[0].hiSel, P[0].hiMan), hiOf(P[1].hiSel, P[1].hiMan)];
  var useDesign = !!(stations && stations.length >= 2 && c.a.src !== 'typed'), ov = side === 'L' ? N(c.slL) : N(c.slR);
  var ch1 = cvCh(c.a.ch1), ch2 = cvCh(c.a.ch2), rl1 = cvLevel(c.a.rl1), rl2 = cvLevel(c.a.rl2), road = null, designRl = null, dsi = null;
  if (ch !== null) {
    if (useDesign) { dsi = cvDesignAt(stations, ch, side, off, ov); if (!dsi.error) { designRl = dsi.rl; road = cvRoad(stations, ch, side, off, ov); } }
    else if (ch1 !== null && ch2 !== null && rl1 !== null && rl2 !== null && ch1 !== ch2) { dsi = cvInterp(ch1, rl1, ch2, rl2, ch); designRl = dsi.rl; var dg = (rl2 - rl1) / (ch2 - ch1); road = { m1: Math.min(ch1, ch2), m2: Math.max(ch1, ch2), rl1: rl1, rl2: rl2, grad: dg * 100, dir: Math.abs(rl2 - rl1) < 0.0005 ? 'level' : (dg > 0 ? 'up' : 'down') }; }
    if (dsi && dsi.extrap) W.push('The design RL at ' + cvFmtCh(ch) + ' is EXTRAPOLATED: it is ' + (dsi.extrap === 'before' ? 'before' : 'after') + ' the design stations used. Check it.');
  }
  /* BSG design RL at both peg positions: a REFERENCE for the tables. Method B never uses it for its own target. */
  var ovFor = function (sd) { return sd === 'L' ? N(c.slL) : N(c.slR); }, refD = [null, null];
  geom.forEach(function (g, i) { if (g.ch === null) return;
    if (stations && stations.length >= 2) { var dr = cvDesignAt(stations, g.ch, g.side, off, ovFor(g.side)); if (!dr.error) refD[i] = dr.rl; }
    else if (ch1 !== null && ch2 !== null && rl1 !== null && rl2 !== null && ch1 !== ch2 && (i === 0 || orient === 'along')) { var ipr = cvInterp(ch1, rl1, ch2, rl2, g.ch); if (!ipr.error) refD[i] = ipr.rl; } });
  /* the culvert's own gradient: typed, or the road design gradient only when it falls the same way as the water flows */
  var cgT = N(c.cg), cg = { used: null, source: null, msg: '' };
  if (cgT !== null) { if (cgT < 0) cg.msg = 'Type the culvert gradient as a positive number. It falls in the direction of flow.'; else { cg.used = cgT; cg.source = 'typed'; } }
  else if (road) {
    if (orient === 'across') cg.msg = 'The road design gradient runs along the road. It is not the fall of a culvert across the road. Type the culvert gradient.';
    else if (road.dir === 'level') cg.msg = 'The road design is level here. Type the culvert gradient.';
    else if ((flow === 'inc') !== (road.dir === 'down')) cg.msg = 'The road design ' + (road.dir === 'down' ? 'falls towards higher' : 'rises towards higher') + ' chainage, the opposite way to the flow, so it cannot be the culvert gradient. Type the culvert gradient.';
    else { cg.used = Math.abs(road.grad); cg.source = 'design'; } }
  else cg.msg = 'Type the culvert gradient.';
  var fall = (cg.used !== null && len !== null) ? cg.used / 100 * len : null;
  res.common = { orient: orient, flow: flow, side: side, off: off, ch: ch, len: len, geom: geom, designRl: designRl !== null ? designRl : refD[0], refD: refD, road: road, cg: cg, fall: fall, extrap: dsi && dsi.extrap ? dsi.extrap : null };
  var common = [];
  if (ch === null) common.push('Type the chainage of the inlet end.');
  if (len === null) common.push('Type the culvert barrel length.');
  if (cg.used === null) common.push(cg.msg || 'Type the culvert gradient.');
  var pegSteps = function (i, M) { var g = geom[i]; return 'Position: ' + g.role.toLowerCase() + ', ' + cvPos(g) + ' at ' + cvFmtCh(g.ch); };
  var finish = function (M, label) {
    M.pegs.forEach(function (p, i) {
      p.hi = hi[i]; p.hiTxt = hiTxt(P[i].hiSel, P[i].hiMan); p.staff = hi[i] === null ? null : cvStaff(hi[i], p.target);
      if (p.staff === null) W.push(label + ' ' + p.role + ': choose the instrument setup (HI) to get the staff reading.');
      else { p.steps.push('Staff reading = HI ' + cvF3(hi[i]) + ' - target ' + cvF3(p.target) + ' = ' + cvF3(p.staff) + ' m (' + cvMm(p.staff) + ' mm)');
        if (p.staff < 0) W.push(label + ' ' + p.role + ': the staff reading is negative, so the target is above the instrument. Raise the instrument.');
        if (p.staff > 5) W.push(label + ' ' + p.role + ': the staff reading is over 5 m. Check the HI and the target.'); } });
  };
  var outletSteps = function (inl) { return ['Culvert gradient ' + (Math.round(cg.used * 1000) / 1000) + '% (' + (cg.source === 'design' ? 'from the road design' : 'typed') + ') x barrel length ' + len + ' m = ' + cvF3(fall) + ' m fall from inlet to outlet', 'Outlet target = ' + cvF3(inl) + ' - ' + cvF3(fall) + ' = ' + cvF3(inl - fall)]; };
  /* ---- Method A: BSG design ---- */
  var A = { ok: false, errors: common.slice(), pegs: [], useDesign: useDesign }; res.A = A;
  if (!useDesign) { if (ch1 === null || ch2 === null || rl1 === null || rl2 === null) A.errors.push('Load a design, or type the previous and next chainage and their design RLs.'); else if (ch1 === ch2) A.errors.push('The previous and next chainage are the same, so the road gradient cannot be worked out.'); }
  else if (ch !== null && designRl === null) A.errors.push('No design at this chainage.');
  if (adj === null || ht === null) A.errors.push('Type the finished road adjustment and the culvert height.');
  if (!A.errors.length) {
    var st = [pegSteps(0)];
    if (useDesign) { st.push('Design RL (BSG) at ' + cvFmtCh(ch) + ', ' + cvPos(geom[0]) + (ov !== null ? ' (slope typed ' + ov + '%)' : '') + ': stations ' + cvFmtCh(dsi.st1) + ' (' + cvF3(dsi.lv1) + ') and ' + cvFmtCh(dsi.st2) + ' (' + cvF3(dsi.lv2) + ') = ' + cvF3(designRl)); }
    else st.push('Design RL = ' + cvF3(rl1) + ' + ((' + cvF3(rl2) + ' - ' + cvF3(rl1) + ') x (' + cvFmtCh(ch) + ' - ' + cvFmtCh(ch1) + ') / (' + cvFmtCh(ch2) + ' - ' + cvFmtCh(ch1) + ')) = ' + cvF3(designRl));
    if (road) st.push('Road design gradient here: ' + (Math.round(Math.abs(road.grad) * 1000) / 1000) + '% ' + cvDirTxt(road.dir) + ' towards higher chainage (information only)');
    var t1 = cvTarget(designRl, adj, ht, c.ref, bed); st.push('Inlet target ' + (c.ref === 'internal' ? 'internal invert' : 'bottom of culvert') + ' = ' + cvF3(designRl) + ' + ' + cvF3(adj) + ' - ' + cvF3(ht) + (c.ref === 'internal' ? ' + bed ' + cvF3(bed) : '') + ' = ' + cvF3(t1));
    A.pegs.push({ n: 1, role: 'Inlet', ch: ch, side: geom[0].side, off: off, pos: cvPos(geom[0]), design: designRl, designUsed: true, extrap: dsi.extrap || null, target: t1, steps: st });
    var so = [pegSteps(1)].concat(outletSteps(t1));
    if (useDesign && geom[1].ch !== null) { var d2 = cvDesignAt(stations, geom[1].ch, geom[1].side, off, geom[1].side === 'L' ? N(c.slL) : N(c.slR)); if (!d2.error) { var t2 = cvTarget(d2.rl, adj, ht, c.ref, bed); so.push('For information: the design at the outlet position would give ' + cvF3(t2) + ', the culvert fall gives ' + cvF3(t1 - fall) + ' (' + cvMm(Math.abs(t2 - (t1 - fall))) + ' mm apart). The culvert fall is used, so the road gradient is not counted twice.'); } }
    A.pegs.push({ n: 2, role: 'Outlet', ch: geom[1].ch, side: geom[1].side, off: off, pos: cvPos(geom[1]), design: refD[1], designUsed: false, extrap: null, target: t1 - fall, steps: so });
    A.ok = true; finish(A, 'Method A'); }
  /* ---- Method B: previous culvert and the gradient between the culverts (only when chosen) ---- */
  var B = { ok: false, errors: common.slice(), pegs: [] }; res.B = B; var b = c.b, bst = [], prevRl = null;
  if (b.mode === 'staff') { var ph = hiOf(b.prevHiSel, b.prevHiMan), ps = cvRd(b.prevStaff);
    if (ph === null || ps === null) B.errors.push('Choose the previous culvert\'s HI and type its staff reading (mm).'); else { prevRl = ph - ps / 1000; bst.push('Previous invert RL = previous HI ' + cvF3(ph) + ' - staff ' + cvF3(ps / 1000) + ' = ' + cvF3(prevRl)); } }
  else { prevRl = cvLevel(b.prevRl); if (prevRl === null) B.errors.push('Type the previous culvert invert RL.'); }
  var gr = N(b.grad), dist = N(b.dist), pc = cvCh(b.prevCh), info = { designSlope: null, designDelta: null, designDir: null, slopeUsed: null, dirUsed: null, fromDesign: false, dist: null }; B.info = info;
  if (stations && stations.length >= 2 && pc !== null && ch !== null && pc !== ch) {   // the road's own gradient between the two culverts, on the inlet's side
    var d1 = cvDesignAt(stations, pc, side, off, ov), d3 = cvDesignAt(stations, ch, side, off, ov);   // delta = NEW minus PREVIOUS, whichever way the chainages run
    if (!d1.error && !d3.error) { info.designDelta = d3.rl - d1.rl; info.designSlope = Math.abs(info.designDelta) / Math.abs(ch - pc) * 100; info.designDir = cvDir(info.designDelta); if (d1.extrap || d3.extrap) W.push('Method B: the design gradient is extrapolated beyond the design table; check it.'); } }
  if (gr === null && info.designSlope !== null) { gr = info.designSlope; info.fromDesign = true; }   // as in v10: a level design gives a gradient of about 0; the DIRECTION is still never guessed
  info.slopeUsed = gr; var gdir = (b.gdir === 'up' || b.gdir === 'down') ? b.gdir : ((info.designDir === 'up' || info.designDir === 'down') ? info.designDir : null); info.dirUsed = gdir;   // never invent a direction when the design is level
  if (gr === null) B.errors.push('Type the gradient between the culverts (%), or load a design.'); else if (gr < 0) B.errors.push('Type the gradient as a positive number and choose uphill or downhill.');
  if (gdir === null) B.errors.push(info.designDir === 'level' ? 'The design is level between these two chainages. Choose uphill or downhill yourself.' : 'Choose uphill or downhill for the gradient between the culverts.');
  if (dist === null) { if (pc !== null && ch !== null) { dist = Math.abs(ch - pc); bst.push('Distance between the culverts taken from the chainages: ' + dist + ' m'); } else B.errors.push('Type the distance between the culverts (not the barrel length).'); }
  if (dist !== null && dist < 0) B.errors.push('The distance cannot be negative.'); info.dist = dist;
  if (!B.errors.length && prevRl !== null) {
    var diff = cvGradDiff(gr, dist), nw = cvTransfer(prevRl, gr, dist, gdir);
    bst.push('Gradient between the culverts ' + (Math.round(gr * 1000) / 1000) + '%' + (info.fromDesign ? ' (from the design)' : ' (typed)') + '. Level difference = (' + (Math.round(gr * 1000) / 1000) + ' / 100) x ' + dist + ' m = ' + cvF3(diff) + ' m (' + cvMm(diff) + ' mm)');
    bst.push('New culvert inlet = ' + cvF3(prevRl) + (gdir === 'up' ? ' + ' : ' - ') + cvF3(diff) + ' = ' + cvF3(nw) + '  (' + (gdir === 'up' ? 'uphill' : 'downhill') + ')');
    B.pegs.push({ n: 1, role: 'Inlet', ch: ch, side: geom[0].side, off: off, pos: cvPos(geom[0]), design: refD[0], designUsed: false, extrap: null, target: nw, steps: [pegSteps(0)].concat(bst) });
    B.pegs.push({ n: 2, role: 'Outlet', ch: geom[1].ch, side: geom[1].side, off: off, pos: cvPos(geom[1]), design: refD[1], designUsed: false, extrap: null, target: nw - fall, steps: [pegSteps(1)].concat(outletSteps(nw)) });
    B.ok = true; finish(B, 'Method B'); }
  if (B.ok) B.pegs.forEach(function (p, i) { var a = A.ok ? A.pegs[i].target : null; p.refTarget = a; p.refDiffMm = a === null ? null : (p.target - a) * 1000; });   // reference only: Method B's own target is not changed
  if (A.ok && B.ok) res.compare = A.pegs.map(function (p, i) { var q = B.pegs[i], d = p.target - q.target; return { n: i + 1, a: p.target, b: q.target, diff: d, mm: Math.abs(d) * 1000, higher: Math.abs(d) < 1e-9 ? 'equal' : (d > 0 ? 'A' : 'B') }; });
  return res;
}

/* ---- the record of the last three culverts, and the continuity check ---- */
function cvMakeRecord(c, res, sel) {
  var M = res[sel]; if (!M || !M.ok) return null; var cm = res.common, a = M.pegs[0], b = M.pegs[1];
  return { t: Date.now(), name: c.name || '', method: sel, orient: cm.orient, flow: cm.flow, side: cm.side, off: cm.off, ch: cm.ch, ch2: b.ch, side2: b.side, length: cm.len,
    designRl: cm.designRl, roadGrad: cm.road ? cm.road.grad : null, roadDir: cm.road ? cm.road.dir : null, cg: cm.cg.used, cgFrom: cm.cg.source,
    inlet: a.target, outlet: b.target, hi1: a.hi, hi2: b.hi, staff1: a.staff, staff2: b.staff, bDir: sel === 'B' && res.B.info ? res.B.info.dirUsed : null, bPrevCh: sel === 'B' ? cvCh(c.b.prevCh) : null }; }
function cvAddRecord(hist, rec) { var h = (hist || []).filter(function (x) { return !(x.ch === rec.ch && x.side === rec.side && x.orient === rec.orient); }); h.push(rec); return h.slice(-3); }
/* Two separate checks, each only where the two culverts are geometrically comparable:
   (1) road-design progression: same side and same distance from the centreline, different chainage, so the design RL difference is a true rise or fall along the road;
   (2) drainage continuity: both along the road, same side, same distance, same flow direction. The upstream OUTLET must not be lower than the downstream INLET.
   Anything else is reported as "not directly comparable" with the reason, never as a rise or fall. */
function cvContinuity(rec, hist) {
  var T = CV_TOL, f1 = function (x) { return (Math.round(Math.abs(x) * 10000) / 10).toFixed(1); }, sg = function (x) { return (x >= 0 ? '+' : '-') + f1(x); }, out = [];
  (hist || []).forEach(function (p) {
    if (p.ch === rec.ch && p.side === rec.side && p.orient === rec.orient) return;
    var dist = rec.ch - p.ch, inv = rec.inlet - p.inlet, lines = [], sd = function (x) { return x.side === 'L' ? 'left' : 'right'; }, where = cvFmtCh(p.ch) + ' (' + sd(p) + ')', here = cvFmtCh(rec.ch) + ' (' + sd(rec) + ')';
    var sameOff = Math.abs((rec.off || 0) - (p.off || 0)) < 0.01;
    /* (1) road design progression */
    var why = null;
    if (rec.designRl === null || rec.designRl === undefined || p.designRl === null || p.designRl === undefined) why = 'a BSG design RL is missing for one of them';
    else if (rec.side !== p.side) why = 'they are on different sides of the road, so the design RL difference includes the crossfall';
    else if (!sameOff) why = 'they are at different distances from the centreline';
    else if (dist === 0) why = 'they are at the same chainage';
    if (why) lines.push({ k: 'na', t: 'Road design progression: not directly comparable (' + why + ').' });
    else {
      var dd = rec.designRl - p.designRl, dr = cvDir(dd), eitherB = rec.method === 'B' || p.method === 'B', bad = (dr === 'down' && inv > T) || (dr === 'up' && inv < -T);
      if (bad) lines.push({ k: eitherB ? 'note' : 'issue', t: 'Road design progression: the road design ' + (dr === 'down' ? 'falls ' : 'rises ') + f1(dd) + ' mm from ' + where + ' to ' + here + ', so the new invert should be ' + (dr === 'down' ? 'lower' : 'higher') + ', but it is ' + f1(inv) + ' mm ' + (inv > 0 ? 'HIGHER' : 'LOWER') + '. ' + (eitherB ? 'Method B follows your gradient, not the road design, so this may be intended.' : 'Check the HI and the staff readings.') });
      else lines.push({ k: 'note', t: 'Road design progression: the road design ' + (dr === 'level' ? 'is level' : (dr === 'down' ? 'falls ' : 'rises ') + f1(dd) + ' mm') + ' from ' + where + ' to ' + here + '; the invert changes ' + sg(inv) + ' mm' + (Math.abs(inv - dd) > T ? ', which is ' + f1(inv - dd) + ' mm ' + (inv - dd > 0 ? 'higher' : 'lower') + ' than the road design change.' : ', following the road design.') }); }
    /* (2) drainage continuity along one drain */
    var dwhy = null;
    if (rec.orient !== 'along' || p.orient !== 'along') dwhy = 'a culvert across the road drains on its own, not along a shared drain';
    else if (rec.side !== p.side || !sameOff) dwhy = 'they are not on the same side and distance from the centreline';
    else if (rec.flow !== p.flow) dwhy = 'the water flows in opposite directions';
    else if (p.ch2 === null || p.ch2 === undefined || rec.ch2 === null || rec.ch2 === undefined) dwhy = 'an outlet chainage is not recorded';
    if (!dwhy) {
      var recDown = (rec.flow === 'inc') === (dist > 0), up = recDown ? p : rec, dn = recDown ? rec : p, gap = rec.flow === 'inc' ? dn.ch - up.ch2 : up.ch2 - dn.ch;
      if (gap < 0) dwhy = 'the two culverts overlap along the road';
      else { var drop = up.outlet - dn.inlet, gp = gap > 0 ? drop / gap * 100 : null, upW = cvFmtCh(up.ch2), dnW = cvFmtCh(dn.ch);
        if (drop < -T) lines.push({ k: 'issue', t: 'Drainage continuity: the water would have to flow UPHILL. The outlet of the upstream culvert (' + upW + ', RL ' + cvF3(up.outlet) + ') is ' + f1(drop) + ' mm LOWER than the inlet of the downstream culvert (' + dnW + ', RL ' + cvF3(dn.inlet) + ') over ' + (Math.round(gap * 100) / 100) + ' m. Check the levels, the culvert gradients, the HI and the staff readings.' });
        else lines.push({ k: 'note', t: 'Drainage continuity: from the outlet at ' + upW + ' to the inlet at ' + dnW + ' the water ' + (Math.abs(drop) < T ? 'stays level' : 'falls ' + f1(drop) + ' mm') + ' over ' + (Math.round(gap * 100) / 100) + ' m' + (gp === null || Math.abs(drop) < T ? '' : ' (' + (Math.round(gp * 100) / 100) + '%)') + '.' });
        [up, dn].forEach(function (x) { if (x.cgFrom === 'typed' && x.roadGrad !== null && x.roadGrad !== undefined) lines.push({ k: 'note', t: 'The culvert at ' + cvFmtCh(x.ch) + ' uses your typed culvert gradient (' + (Math.round(x.cg * 1000) / 1000) + '%), not the road design gradient (' + (Math.round(Math.abs(x.roadGrad) * 100) / 100) + '% ' + cvDirTxt(x.roadDir) + '). Its outlet level reflects that.' }); }); } }
    if (dwhy) lines.push({ k: 'na', t: 'Drainage continuity: not directly comparable (' + dwhy + ').' });
    var issues = lines.filter(function (l) { return l.k === 'issue'; }).map(function (l) { return l.t; }), notes = lines.filter(function (l) { return l.k === 'note'; }).map(function (l) { return l.t; });
    out.push({ p: p, dist: dist, mm: Math.round(inv * 10000) / 10, lines: lines, issues: issues, notes: notes, comparable: lines.some(function (l) { return l.k !== 'na'; }), ok: !issues.length,
      reasons: lines.filter(function (l) { return l.k === 'na'; }).map(function (l) { return l.t; }) }); });
  return out; }

if (typeof module !== 'undefined') module.exports = { cvNum: cvNum, cvCh: cvCh, cvFmtCh: cvFmtCh, cvF3: cvF3, cvInterp: cvInterp, cvTarget: cvTarget, cvGradDiff: cvGradDiff, cvTransfer: cvTransfer, cvStaff: cvStaff, cvEnds: cvEnds, cvHiOf: cvHiOf, cvLevel: cvLevel, cvRd: cvRd, cvDesignAt: cvDesignAt, cvSlopeAt: cvSlopeAt, cvRowsFrom: cvRowsFrom, cvBook: cvBook, cvDefaults: cvDefaults, cvCompute: cvCompute, cvRoad: cvRoad, cvGeometry: cvGeometry, cvDir: cvDir, cvMakeRecord: cvMakeRecord, cvAddRecord: cvAddRecord, cvContinuity: cvContinuity, CV_TOL: CV_TOL };
