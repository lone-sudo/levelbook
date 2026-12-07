/* Level-book core: mirrors scripts/levelbook.py (no dependencies). */
var OFFS = ['4.5L', '3L', 'CL', '3R', '4.5R'];
var SEG_W = [1.5, 3, 3, 1.5];

function parseStation(v) {
  if (v === null || v === undefined) return null;
  if (typeof v === 'number') return v;
  var s = String(v).trim(); if (!s) return null;
  var m = /^(\d+)\s*\+\s*(\d{1,3}(?:\.\d+)?)$/.exec(s);
  if (m) return parseInt(m[1], 10) * 1000 + parseFloat(m[2]);
  var n = parseFloat(s.replace(/,/g, '')); return isNaN(n) ? null : n;
}
function fmtCh(m) { var k = Math.floor(m / 1000), r = Math.round(m % 1000); return k + '+' + ('00' + r).slice(-3); }
function divRound(a, b) { var s = a < 0 ? -1 : 1; return s * Math.floor((2 * Math.abs(a) + b) / (2 * b)); }   // half away from zero, integers
function num(x) { return typeof x === 'number' && isFinite(x); }
function rlMm(v) { var n = toNum(v); if (n === null) return null; return Math.abs(n) < 10000 ? Math.round(n * 1000000) / 1000 : n; }   // a typed RL is mm (1837345) or metres (1837.345)
function toNum(v) { if (v === null || v === undefined || v === '') return null; var n = Number(String(v).replace(/,/g, '').trim()); return isFinite(n) ? n : null; }

/* ---------- design import: paste from Excel / CSV ---------- */
function splitLine(l) { return l.indexOf('\t') >= 0 ? l.split('\t') : (l.indexOf(';') >= 0 ? l.split(';') : l.split(',')); }
function parseDesign(text) {
  if (/^PK/.test(text)) throw new Error('That is an Excel file, not text. Use Choose file to pick it.');
  var lines = text.split(/\r?\n/).filter(function (l) { return l.trim(); });
  return parseDesignRows(lines.map(function (l) { return splitLine(l).map(function (c) { return c.trim().replace(/^"|"$/g, ''); }); }));
}
function parseDesignRows(rows) {
  var warn = [];
  var hi = -1, map = null;
  for (var i = 0; i < Math.min(rows.length, 40); i++) {
    var low = rows[i].map(function (c) { return c.toLowerCase().replace(/[%()\[\]]/g, ' ').replace(/\s+/g, ' ').trim(); });
    var st = low.findIndex(function (c) { return /^(station|chainage|chain|sta|ch)/.test(c); });
    var cl = low.findIndex(function (c) { return /^(cl|centre ?line|center ?line|design (level|rl)|ffl|fgl|finished|formation)/.test(c); });
    if (st >= 0 && cl >= 0) {
      var sl = low.findIndex(function (c) { return /(slope|crossfall|cross fall|camber|fall|x-?fall|grade) ?(l|lt|left)\b/.test(c) || /\b(l|lt|left) (slope|crossfall|camber|fall)/.test(c); });
      var sr = low.findIndex(function (c) { return /(slope|crossfall|cross fall|camber|fall|x-?fall|grade) ?(r|rt|right)\b/.test(c) || /\b(r|rt|right) (slope|crossfall|camber|fall)/.test(c); });
      var sym = -1;
      if (sl < 0 && sr < 0) sym = low.findIndex(function (c) { return /(crossfall|cross fall|camber|slope|grade)/.test(c); });
      var ix = function (re) { return low.findIndex(function (c) { return re.test(c); }); };
      var l45 = ix(/^4\.5 ?(l|lt|left)$/), l3 = ix(/^3 ?(l|lt|left)$/), r3 = ix(/^3 ?(r|rt|right)$/), r45 = ix(/^4\.5 ?(r|rt|right)$/);
      if (l3 < 0 && r3 < 0) low.forEach(function (c, j) { var side = j < cl ? 'l' : (j > cl ? 'r' : ''); if (!side) return;       // headers that are just 4.5 and 3 either side of CL
        if (/^3(\.0+)?$/.test(c)) { if (side === 'l') l3 = j; else r3 = j; } else if (/^4\.50?$/.test(c)) { if (side === 'l') l45 = j; else r45 = j; } });
      hi = i; map = { st: st, cl: cl, sl: sl, sr: sr, sym: sym, l3: l3, r3: r3, l45: l45, r45: r45 }; break;
    }
  }
  if (hi < 0) throw new Error('No header row with a Station/Chainage column and a CL / design level column was found.');
  var out = [];
  for (var k = hi + 1; k < rows.length; k++) {
    var r = rows[k], m = parseStation(r[map.st]); if (m === null) continue;
    var d = { m: m, cl: toNum(r[map.cl]) };
    if (map.sl >= 0) d.sl = toNum(r[map.sl]); if (map.sr >= 0) d.sr = toNum(r[map.sr]);
    if (map.sym >= 0) { d.sl = toNum(r[map.sym]); d.sr = d.sl; d.sym = true; }
    if (map.sl < 0 && map.sr < 0 && map.sym < 0) {          // levels given at the offsets: slopes from the 3 m points
      var vl3 = map.l3 >= 0 ? toNum(r[map.l3]) : null, vr3 = map.r3 >= 0 ? toNum(r[map.r3]) : null;
      if (num(d.cl) && num(vl3)) d.sl = (vl3 - d.cl) / 3; if (num(d.cl) && num(vr3)) d.sr = (vr3 - d.cl) / 3;
      var v45l = map.l45 >= 0 ? toNum(r[map.l45]) : null, v45r = map.r45 >= 0 ? toNum(r[map.r45]) : null;
      if (num(d.cl) && num(v45l) && num(d.sl) && Math.abs((v45l - d.cl) - 4.5 * d.sl) > 0.003) d.off45 = true;
      if (num(d.cl) && num(v45r) && num(d.sr) && Math.abs((v45r - d.cl) - 4.5 * d.sr) > 0.003) d.off45 = true;
    }
    out.push(d);
  }
  if (out.some(function (d) { return d.off45; })) warn.push('Some 4.5 m levels are not on the same slope as the 3 m levels. The page uses one slope per side taken from the 3 m point, so the 4.5 m points can differ slightly from your table.');
  var all = []; out.forEach(function (d) { if (num(d.sl)) all.push(d.sl); if (num(d.sr)) all.push(d.sr); });
  if (all.some(function (v) { return Math.abs(v) > 0.3; })) { out.forEach(function (d) { if (num(d.sl)) d.sl /= 100; if (num(d.sr)) d.sr /= 100; }); warn.push('Slopes looked like percentages; divided by 100.'); }
  if (map.sym >= 0 && out.length && out.every(function (d) { return d.sl >= 0; })) { out.forEach(function (d) { d.sl = -d.sl; d.sr = -d.sr; }); warn.push('A single crossfall column of positive numbers was read as falling away from the centreline on both sides; check against the drawing.'); }
  out = out.filter(function (d) { return num(d.cl) && num(d.sl) && num(d.sr); });
  if (!out.length) throw new Error('No complete design rows (station, CL, slopes) were found.');
  out.sort(function (a, b) { return a.m - b.m; });
  return { stations: out.map(function (d) { return { m: d.m, cl: d.cl, sl: d.sl, sr: d.sr }; }), warnings: warn };
}
function offsetLevels(d) { return [d.cl + d.sl * 4.5, d.cl + d.sl * 3, d.cl, d.cl + d.sr * 3, d.cl + d.sr * 4.5]; }
function designAt(st, m, pos, offMm) {
  var lo = -1; for (var i = 0; i < st.length; i++) { if (st[i].m <= m) lo = i; else break; }
  if (lo < 0) return { level: null, kind: 'NO DESIGN' };
  var v = offsetLevels(st[lo])[pos - 1];
  if (st[lo].m === m) return { level: v + offMm / 1000, kind: 'exact' };
  if (lo >= st.length - 1) return { level: null, kind: 'NO DESIGN' };
  var v2 = offsetLevels(st[lo + 1])[pos - 1];
  return { level: v + (m - st[lo].m) / (st[lo + 1].m - st[lo].m) * (v2 - v) + offMm / 1000, kind: 'interpolated' };
}

/* ---------- calculation ---------- */
function calc(rows, setup, stations) {
  var res = [], warn = [], hi = null, n = 0, lastM = null, lastPos = null, startM = parseStation(setup.start);
  rows.forEach(function (r, k) {
    var o = { idx: k, remarks: r.remarks || '', bs: r.bs, is: r.is, fs: r.fs, tbm: r.tbm, restart: r.restart,
              hi: null, n: null, pos: null, m: null, red: null, design: null, kind: null, diffMm: null, label: '', rlFs: null, tbmChecked: null, miss: null, loop: null, setupJ: null, corr: null, redCl: null, diffCl: null, labelCl: '' };
    if (r.bs !== null && r.bs !== undefined) {
      if (r.tbm !== null && r.tbm !== undefined) hi = r.tbm + r.bs;
      else if (r.fs !== null && r.fs !== undefined && hi !== null) hi = hi - r.fs + r.bs;
      else { hi = null; warn.push('row ' + (k + 1) + ': a BS needs a TBM RL or a FS (CP row)'); }
      o.hi = hi;
    } else o.hi = ((r.is !== null && r.is !== undefined) || (r.fs !== null && r.fs !== undefined)) && hi !== null ? hi : null;
    if ((num(r.bs) || num(r.fs)) && lastPos !== null && lastPos < 5) warn.push('row ' + (k + 1) + ': instrument change before 5 readings of chainage ' + fmtCh(lastM));
    if (num(r.is)) {
      n++; var pos = (n - 1) % 5 + 1; o.n = n; o.pos = pos; var m;
      if (pos > 1) m = lastM; else if (r.restart) m = parseStation(r.restart); else if (lastM === null) m = startM; else m = lastM + setup.interval;
      o.m = lastM = m; lastPos = pos;
      if (o.hi === null) warn.push('row ' + (k + 1) + ': no instrument height (put a TBM row above)'); else o.red = o.hi - r.is;
      var d = designAt(stations, m, pos, setup.offsetMm); o.design = d.level; o.kind = d.kind;
      if (d.level !== null && o.red !== null) {
        var micro = Math.round(d.level * 1e6) - Math.round(o.red) * 1000;          // micro-metres, exact integers
        var d4 = divRound(micro, 100);                                              // 0.1 mm units
        o.diffM = d4 / 10000; o.diffMm = divRound(d4, 10);
        o.label = Math.abs(o.diffM) > 0.7 ? 'INVESTIGATE' : (o.diffM > 0 ? 'FILL' : (o.diffM < 0 ? 'CUT' : 'NO WORK'));
        if (o.diffM === 0) o.label = 'NO WORK';
      } else if (d.kind === 'NO DESIGN') o.label = 'NO DESIGN';
    }
    res.push(o);
  });
  if (lastPos !== null && lastPos < 5) warn.push('last chainage ' + fmtCh(lastM) + ' has only ' + lastPos + ' of 5 readings');
  var checks = [];
  res.forEach(function (o, k) {
    if (num(o.fs) && !num(o.bs) && o.hi !== null) {
      o.rlFs = o.hi - o.fs; var ref = o.tbm, nx = res[k + 1];
      if (!num(ref) && nx && num(nx.bs) && num(nx.tbm)) ref = nx.tbm;
      o.tbmChecked = num(ref) ? ref : null;
      if (o.tbmChecked !== null) {
        o.miss = o.rlFs - o.tbmChecked;
        var ok = Math.abs(o.miss) <= setup.tbmTol;
        checks.push({ row: k + 1, rlAtFs: o.rlFs, tbm: o.tbmChecked, miss: o.miss, ok: ok, tol: setup.tbmTol });
        if (!ok) warn.push('row ' + (k + 1) + ': TBM CHECK ' + (o.miss > 0 ? '+' : '') + o.miss + ' mm (tolerance ±' + setup.tbmTol + ')');
      } else checks.push({ row: k + 1, rlAtFs: o.rlFs, tbm: null, miss: null, ok: null });
    }
  });
  var loops = closureCalc(res, setup, checks);
  warn = warn.filter(function (w) { return w.indexOf('TBM CHECK') < 0; });
  checks.forEach(function (c) { if (c.miss !== null && !c.ok) warn.push('row ' + c.row + ': TBM CHECK ' + (c.miss > 0 ? '+' : '') + c.miss + ' mm (tolerance \u00b1' + c.tol + ')'); });
  return { rows: res, warnings: warn, checks: checks, loops: loops, chainages: groupChainages(res, 'diffMm'), chainagesCl: groupChainages(res, 'diffCl') };
}
function groupChainages(res, key) {
  var map = {}, order = [];
  res.forEach(function (o) { if (o.n === null) return; var k = o.m; if (!map[k]) { map[k] = { m: o.m, pts: [null, null, null, null, null], rows: [null, null, null, null, null] }; order.push(k); } var v = o[key]; map[k].pts[o.pos - 1] = v === undefined ? null : v; map[k].rows[o.pos - 1] = o; });
  return order.map(function (k) { return map[k]; });
}
/* TBM closure: a loop starts at a BS row that carries a TBM RL; a CP (BS and FS, no TBM RL) starts the next set-up.
   Readings in set-up j of n get -misclosure x (j-1)/n. Mirrors levelbook.py closure(). */
function rh(x, places) { var f = Math.pow(10, places), s = x < 0 ? -1 : 1; return s * Math.floor(Math.abs(x) * f + 0.5 + 1e-9) / f; }
function closureCalc(res, setup, checks) {
  var loop = 0, cps = 0, loops = {};
  res.forEach(function (r) {
    if (num(r.bs) && num(r.tbm)) { loop++; cps = 0; } else if (num(r.bs) && num(r.fs)) cps++;
    r.loop = loop; r.setupJ = cps + 1;
    var L = loops[loop] || (loops[loop] = { loop: loop, e: 0, n: 0, chainages: 0 });
    if (r.miss !== null) { L.e += r.miss; L.n += cps + 1; }
    if (r.pos === 1) L.chainages++;
  });
  var out = [];
  Object.keys(loops).forEach(function (k) { var L = loops[k], km = Math.max(0.05, L.chainages * Math.abs(setup.interval) / 1000);
    L.km = km; L.tol = setup.tolK ? Math.round(setup.tolK * Math.sqrt(km) * 10) / 10 : setup.tbmTol;
    L.result = L.n === 0 ? 'no closure check' : (Math.abs(L.e) <= L.tol ? 'WITHIN' : 'OUTSIDE'); if (L.n) out.push(L); });
  checks.forEach(function (c) { var L = loops[res[c.row - 1].loop]; c.tol = L ? L.tol : setup.tbmTol; if (c.miss !== null) c.ok = Math.abs(c.miss) <= c.tol; });
  res.forEach(function (r) {
    r.corr = null; r.redCl = null; r.diffCl = null;
    if (r.n === null) return; var L = loops[r.loop]; r.corr = L.n === 0 ? 0 : rh(-L.e * (r.setupJ - 1) / L.n, 1);
    if (r.red === null) return; r.redCl = rh(r.red + r.corr, 0);
    if (r.design !== null) { var micro = Math.round(r.design * 1e6) - r.redCl * 1000; r.diffCl = divRound(divRound(micro, 100), 10);
      r.labelCl = r.diffCl > 0 ? 'FILL' : (r.diffCl < 0 ? 'CUT' : 'NO WORK'); }
  });
  return out;
}
/* per-row notes: things worth checking against the book */
function notes(res, setup, warnings) {
  var by = {}, add = function (i, t) { (by[i] = by[i] || []).push(t); }, all = [];
  warnings.forEach(function (w) { var m = /^row (\d+): (.*)$/.exec(w); if (m) add(+m[1] - 1, m[2]); else all.push(w); });
  var prevEv = null;
  res.forEach(function (o, i) {
    var isEv = o.n === null;
    if (isEv && num(o.bs) && num(o.fs) && prevEv && prevEv.cp) add(i, 'Second CP in a row: check it against the book');
    if (isEv && num(o.fs) && prevEv && num(prevEv.fs) && prevEv.fs === o.fs) add(i, 'Same FS as the row above: possible duplicate');
    if (isEv) prevEv = { cp: num(o.bs) && num(o.fs), fs: o.fs }; else prevEv = null;
    if (o.n !== null && num(o.diffMm)) {
      for (var k = i - 1; k >= 0; k--) { var q = res[k]; if (q.n !== null && q.pos === o.pos && q.m !== o.m) { if (num(q.diffMm) && Math.abs(o.diffMm - q.diffMm) > setup.jumpTol) add(i, 'Jump of ' + Math.abs(o.diffMm - q.diffMm) + ' mm from ' + fmtCh(q.m)); break; } }
      if (o.label === 'INVESTIGATE') add(i, 'Difference over 0.7 m');
    }
  });
  return { by: by, general: all };
}
function flags(pts, s) {
  var have = pts.filter(function (p) { return p !== null; }); if (!have.length) return { cut: 'NO DESIGN', fill: 'NO DESIGN', mc: 0, mf: 0 };
  var mc = Math.max.apply(null, [0].concat(have.filter(function (p) { return p < 0; }).map(function (p) { return -p; })));
  var mf = Math.max.apply(null, [0].concat(have.filter(function (p) { return p > 0; })));
  var cut = mc > s.cutHigh ? 'HIGH' : mc > s.cutMedium ? 'MEDIUM' : mc > s.cutLow ? 'LOW' : mc > 0 ? 'GOOD' : '-';
  var fill = mf > s.fillHigh ? 'HIGH' : mf >= s.fillMedium ? 'MEDIUM' : mf > 0 ? 'SMALL' : '-';
  return { cut: cut, fill: fill, mc: mc, mf: mf };
}
function posArea(pts) {   // cross-section area (m2) of the positive part of pts (mm)
  if (pts.some(function (p) { return p === null; })) return null;
  var a = 0;
  for (var i = 0; i < 4; i++) {
    var x = pts[i], y = pts[i + 1], seg;
    if (x >= 0 && y >= 0) seg = (x + y) / 2; else if (x <= 0 && y <= 0) seg = 0; else if (x > 0) seg = x * x / (2 * (x - y)); else seg = y * y / (2 * (y - x));
    a += SEG_W[i] * seg / 1000;
  }
  return a;
}
function volumes(chs, v) {   // v = {width, length, bulking, truck}
  var tf = 0, tc = 0;
  chs.forEach(function (c) {
    var fa = posArea(c.pts); if (fa === null) { c.fillVol = null; c.cutVol = null; return; }
    var ca = posArea(c.pts.map(function (p) { return -p; }));
    c.fillVol = fa / 9 * v.width * v.length; c.cutVol = ca / 9 * v.width * v.length;
    c.trucks = v.truck > 0 ? Math.ceil(c.fillVol * v.bulking / v.truck - 1e-9) : null;
    tf += c.fillVol; tc += c.cutVol;
  });
  return { fill: tf, cut: tc, net: tf - tc, trucks: v.truck > 0 ? Math.ceil(tf * v.bulking / v.truck - 1e-9) : null };
}
function toCSV(rows) {   // rows: [{remarks,bs,is,fs,tbm,chainage}]
  var esc = function (v) { return v === null || v === undefined ? '' : /[",\n]/.test(String(v)) ? '"' + String(v).replace(/"/g, '""') + '"' : String(v); };
  return 'REMARKS,BS,IS,FS,TBM_RL,CHAINAGE\n' + rows.map(function (r) { return [r.remarks, r.bs, r.is, r.fs, r.tbm, r.chainage].map(esc).join(','); }).join('\n') + '\n';
}

/* ---------- Dippings: peg markings and dipping targets (design only; no cut / fill instructions) ---------- */
function rha(x) { return x < 0 ? -Math.floor(-x + 0.5 + 1e-9) : Math.floor(x + 0.5 + 1e-9); }   // half away from zero
function r3d(x) { return Math.round(x * 1000) / 1000; }
function markStr(c) { return c > 0 ? '+' + c : (c < 0 ? String(c) : '0'); }
function dipCalc(cl, l3, r3, pegL, pegR) {   // all levels in mm
  var ref = r3d(cl + 300), o = { cl: cl, l3: l3, r3: r3, ref: ref, tl: r3d(300 + (cl - l3)), tr: r3d(300 + (cl - r3)), tc: 30 };
  o.tlc = rha(o.tl / 10); o.trc = rha(o.tr / 10);
  if (num(pegL)) { o.dl = r3d(ref - pegL); o.ml = rha(o.dl / 10); }
  if (num(pegR)) { o.dr = r3d(ref - pegR); o.mr = rha(o.dr / 10); }
  return o;
}
function dipAt(stations, m, offMm) {          // design levels at chainage m (offMm = layers added to the BSG design)
  var c = designAt(stations, m, 3, offMm), a = designAt(stations, m, 2, offMm), b = designAt(stations, m, 4, offMm);
  if (c.level === null || a.level === null || b.level === null) return null;
  var mm = function (v) { return Math.round(v * 1e6) / 1e3; };
  var o = dipCalc(mm(c.level), mm(a.level), mm(b.level)); o.ip = c.kind === 'interpolated'; return o;
}

function dipFive(stations, m, offMm) {   // true targets at all five positions for a level laser line at the reference RL (CL design + 300)
  var lv = [], i; for (i = 1; i <= 5; i++) { var d = designAt(stations, m, i, offMm); if (d.level === null) return null; lv.push(Math.round(d.level * 1e6) / 1e3); }
  var cl = lv[2], o = { ref: r3d(cl + 300), lv: lv, t: lv.map(function (v) { return r3d(cl + 300 - v); }) };
  o.c = o.t.map(function (v) { return rha(v / 10); }); return o;
}
if (typeof module !== 'undefined') module.exports = { rlMm: rlMm, dipFive: dipFive, dipCalc: dipCalc, dipAt: dipAt, rha: rha, markStr: markStr, parseDesignRows: parseDesignRows, parseStation: parseStation, fmtCh: fmtCh, parseDesign: parseDesign, designAt: designAt, calc: calc, flags: flags, volumes: volumes, toCSV: toCSV, posArea: posArea, notes: notes, closureCalc: closureCalc, groupChainages: groupChainages };
