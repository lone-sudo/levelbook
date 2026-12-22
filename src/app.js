
var KEYS = { lv: 'levelbook_v1', dp: 'levelbook_dips_v1', cv: 'levelbook_culvert_v1' }, KEYM = 'levelbook_mode', M = 'lv';
function newState() { return { setup: { title: '', layer: '', offsetMm: 0, start: '', interval: 20, tbmTol: 10, tolK: null, jumpTol: 250, cutLow: 80, cutMedium: 100, cutHigh: 150, fillMedium: 100, fillHigh: 300, width: 9, length: 20, bulking: 1, truck: null, date: '', leveller: '', instrument: '', weather: '', keepOn: true },
          designText: '', stations: [], rows: [], pendingRestart: '', theme: '', basis: 'real', exported: 0, pg: [] }; }
function norm(x) { var d = newState(); if (x && x.setup) { for (var k in x) d[k] = x[k]; d.setup = Object.assign(newState().setup, x.setup); if (!d.pg) d.pg = []; } return d; }
function newCvState() { var d = newState(); d.cv = cvDefaults(); return d; }
function normCv(x) { var d = newCvState(); if (x && x.setup) { for (var k in x) d[k] = x[k]; d.setup = Object.assign(newState().setup, x.setup); var df = cvDefaults(), xc = x.cv || {}; d.cv = Object.assign(df, xc); ['p1', 'p2', 'a', 'b'].forEach(function (q) { d.cv[q] = Object.assign(cvDefaults()[q], xc[q] || {}); }); if (!xc.tbm && Array.isArray(xc.book) && xc.book.length) { var tb = xc.book.filter(function (r) { return r.t === 'tbm'; })[0]; if (tb) d.cv.tbm = { name: tb.name || '', rl: String(tb.rl), bs: String(tb.bs) }; d.cv.cps = xc.book.filter(function (r) { return r.t === 'cp'; }).slice(0, 3).map(function (r) { return { fs: String(r.fs), bs: String(r.bs) }; }); }
    if (!Array.isArray(d.cv.cps)) d.cv.cps = []; delete d.cv.book;
    if (!xc.ch && xc.p1 && xc.p1.ch) { d.cv.ch = xc.p1.ch; d.cv.side = xc.p1.side === 'R' ? 'R' : 'L'; d.cv.off = xc.p1.off || ''; }
    if (xc.cg === '0') d.cv.cg = ''; if (!Array.isArray(d.cv.hist)) d.cv.hist = []; } return d; }
var ST = { lv: newState(), dp: newState(), cv: newCvState() }, S = ST.lv;
var R = null, MODE = 'form';
function $(id) { return document.getElementById(id); }
function save() { try { localStorage.setItem(KEYS.lv, JSON.stringify(ST.lv)); localStorage.setItem(KEYS.dp, JSON.stringify(ST.dp)); localStorage.setItem(KEYS.cv, JSON.stringify(ST.cv)); localStorage.setItem(KEYM, M); } catch (e) {} }
function load() { try { ['lv', 'dp', 'cv'].forEach(function (k) { var t = localStorage.getItem(KEYS[k]); if (t) { var o = JSON.parse(t); if (o && o.setup) ST[k] = k === 'cv' ? normCv(o) : norm(o); } }); var m = localStorage.getItem(KEYM); if (m === 'dp' || m === 'cv') M = m; } catch (e) {} S = ST[M]; }
function recalc() { R = calc(S.rows, S.setup, S.stations); }
function theme(t) { ST.lv.theme = ST.dp.theme = t; document.documentElement.setAttribute('data-theme', t); $('theme').textContent = t === 'dark' ? 'Light' : 'Dark'; save(); }
function show(t) { try { localStorage.setItem('levelbook_tab', t + '|' + M); } catch (e) {} ['setup', 'entry', 'dip', 'cvc', 'cvs', 'log', 'res', 'exp'].forEach(function (k) { $('s-' + k).className = k === t ? 'on' : ''; });
  document.querySelectorAll('nav button').forEach(function (b) { b.className = b.getAttribute('data-t') === t ? 'on' : ''; });
  if (t === 'entry') renderEntry(); if (t === 'dip') renderDip(); if (t === 'cvc') renderCvc(); if (t === 'cvs') renderCvs(); if (t === 'log') renderLog(); if (t === 'res') renderRes(); if (t === 'exp') renderExp(); try { window.scrollTo(0, 0); } catch (e) {} }
function title() { var s = S.setup; $('ttl').innerHTML = (s.title || 'Level book') + (s.layer ? ' <span>' + s.layer + '</span>' : ''); }
function readSetup() { var s = S.setup; s.title = $('title').value; s.layer = $('layer').value; s.start = $('start').value;
  ['offsetMm', 'interval', 'tbmTol', 'jumpTol', 'width', 'length', 'bulking'].forEach(function (k) { var v = toNum($(k).value); if (v !== null) s[k] = v; }); s.truck = toNum($('truck').value); s.tolK = toNum($('tolK').value);
  ['date', 'leveller', 'instrument', 'weather'].forEach(function (k) { s[k] = $(k).value; }); s.keepOn = $('keepOn').checked; title(); save(); }
var MM_NOTE = 'Typed in metres: read as millimetres (1.249 = 1249 mm).';
function smm(raw) { var v = toNum(raw); if (v === null) return null; if (!metresLike(raw)) return v; var n = Number(String(raw).trim().replace(',', '.')); return Math.round(n * 1000 * 1e6) / 1e6; }   // staff readings: one unit, millimetres
function metresLike(raw) { var s = String(raw === null || raw === undefined ? '' : raw).trim(); if (!/[.,]/.test(s)) return false; var n = Number(s.replace(',', '.')); return isFinite(n) && Math.abs(n) < 15; }
var LIBK = 'levelbook_designs_v1', LIB = [], LIBNAME = '';
function resetDipRange() { ['dFrom', 'dTo'].forEach(function (id) { if ($(id)) $(id).value = ''; }); }   // a new design has a new range
function libLoad() { try { var t = localStorage.getItem(LIBK); if (t) LIB = JSON.parse(t) || []; } catch (e) { LIB = []; } }
function libSave() { try { localStorage.setItem(LIBK, JSON.stringify(LIB)); } catch (e) { alert('There is no more room on this phone to save designs. Delete an old saved design.'); } }
function libAuto() { var t = S.designText, st = S.stations; if (!t || !st || !st.length) return; var ex = LIB.filter(function (x) { return x.text === t; })[0];
  if (!ex) { LIB.unshift({ id: 'd' + Date.now().toString(36), name: LIBNAME || ((S.setup.title || 'Design') + ' ' + localDate()), text: t, n: st.length, from: st[0].m, to: st[st.length - 1].m }); LIB = LIB.slice(0, 12); } else if (LIBNAME) ex.name = LIBNAME;
  LIBNAME = ''; libSave(); libFill(); }
function libFill() { var el = $('libSel'); if (!el) return; el.innerHTML = '<option value="">' + (LIB.length ? 'Choose a saved design...' : 'None saved yet') + '</option>' + LIB.map(function (x) { return '<option value="' + x.id + '">' + x.name.replace(/</g, '&lt;') + ' (' + x.n + ' stations)</option>'; }).join('');
  var cur = LIB.filter(function (x) { return x.text === S.designText; })[0]; if (cur) el.value = cur.id; }
function libUse(id) { var x = LIB.filter(function (y) { return y.id === id; })[0]; if (!x) return; $('designText').value = x.text; applyDesign(); if (M === 'cv') renderCvc(); else if ($('designInfo')) fillSetup(); }
/* ---- field tools (Setup): design and set-out check, two-peg instrument test ---- */
function toolDesign() {
  var el = $('tkT'); if (!el) return; var m = parseStation($('tkCh').value), h = curHi(), typed = rlMm($('tkHi').value), hi = typed !== null ? typed : h.hi, off = S.setup.offsetMm || 0;
  $('tkHi').placeholder = h.hi === null ? 'type the HI' : 'now ' + Math.round(h.hi) + ' (level book)';
  if (m === null) { el.innerHTML = '<tr><td class="hint">Type a chainage like 2+645.</td></tr>'; return; }
  if (!S.stations || !S.stations.length) { el.innerHTML = '<tr><td class="hint bad">Load the design first.</td></tr>'; return; }
  var t = '<tr><th>Point</th><th>Design RL (m)</th><th>Staff (mm)</th></tr>', ip = false;
  for (var p = 1; p <= 5; p++) { var d = designAt(S.stations, m, p, off);
    if (d.level === null) { t += '<tr><td>' + OFFS[p - 1] + '</td><td colspan="2" class="bad">NO DESIGN</td></tr>'; continue; } if (d.kind === 'interpolated') ip = true;
    t += '<tr><td>' + OFFS[p - 1] + '</td><td>' + d.level.toFixed(3) + '</td><td>' + (hi === null ? '-' : (Math.round((hi - d.level * 1000) * 10) / 10).toFixed(1)) + '</td></tr>'; }
  el.innerHTML = t + '<tr><td colspan="3" class="hint">' + fmtCh(m) + (ip ? ', interpolated between stations' : ', a design station') + '. Design includes the layer (+' + off + ' mm on the BSG design). Staff = HI minus design' + (hi === null ? '; type an HI or add the TBM to see staff readings' : ' (HI ' + Math.round(hi) + ' mm)') + '.</td></tr>';
}
function toolTwoPeg() {
  var el = $('tpOut'); if (!el) return; var g = function (id) { return id === 'tpD' || id === 'tpTol' ? toNum($(id).value) : smm($(id).value); };
  var D = g('tpD'), a1 = g('tp1a'), b1 = g('tp1b'), a2 = g('tp2a'), b2 = g('tp2b'), tol = g('tpTol');
  if (D === null || D <= 0 || a1 === null || b1 === null || a2 === null || b2 === null) { el.innerHTML = '<div class="hint">Fill in the distance and the four readings.</div>'; return; }
  var e = (a2 - b2) - (a1 - b1), c = e / D, p100 = c * 100, abs = Math.abs(p100), f = function (x) { return (x > 0 ? '+' : '') + (Math.round(x * 100) / 100).toFixed(2); };
  var verdict = tol === null || tol <= 0 ? '' : (abs <= tol ? '<div class="note" style="border-color:var(--good)"><b>WITHIN</b> your tolerance of ' + tol + ' mm per 100 m.</div>' : '<div class="note" style="border-color:var(--bad)"><b class="bad">OUTSIDE</b> your tolerance of ' + tol + ' mm per 100 m. Have the instrument checked. Until then keep every back sight and fore sight the same length.</div>');
  el.innerHTML = '<div class="kv"><span>True difference A minus B (set-up 1)</span><b>' + (Math.round((a1 - b1) * 100) / 100) + ' mm</b></div><div class="kv"><span>Apparent difference (set-up 2)</span><b>' + (Math.round((a2 - b2) * 100) / 100) + ' mm</b></div>'
    + '<div class="kv"><span>Error over ' + D + ' m</span><b>' + f(e) + ' mm</b></div><div class="kv"><span>Per 100 m of sight</span><b>' + f(p100) + ' mm</b></div><div class="kv"><span>At a 30 m sight</span><b>' + f(c * 30) + ' mm</b></div>'
    + '<div class="hint">' + (Math.abs(e) < 1e-9 ? 'No collimation error.' : (e > 0 ? 'Readings are too big on a long sight: the line of sight points slightly downward.' : 'Readings are too small on a long sight: the line of sight points slightly upward.')) + ' Equal back sight and fore sight lengths cancel this error; it does not cancel when they differ.</div>' + verdict;
}
function fillSetup() { libFill(); try { toolDesign(); toolTwoPeg(); } catch (e) {} var s = S.setup; $('title').value = s.title; $('layer').value = s.layer; $('start').value = s.start;
  $('tolK').value = s.tolK === null || s.tolK === undefined ? '' : s.tolK; ['date', 'leveller', 'instrument', 'weather'].forEach(function (k) { $(k).value = s[k] || ''; }); if (!s.date) $('date').value = localDate(); $('keepOn').checked = s.keepOn !== false;
  ['offsetMm', 'interval', 'tbmTol', 'jumpTol', 'width', 'length', 'bulking'].forEach(function (k) { $(k).value = s[k]; }); $('truck').value = s.truck === null ? '' : s.truck; $('designText').value = S.designText;
  $('designInfo').textContent = S.stations.length ? S.stations.length + ' stations, ' + fmtCh(S.stations[0].m) + ' to ' + fmtCh(S.stations[S.stations.length - 1].m) : ''; title(); }
function applyDesign() { try { var d = parseDesign($('designText').value); S.designText = $('designText').value; S.stations = d.stations; save(); libAuto(); resetDipRange();
    $('designInfo').innerHTML = d.stations.length + ' stations, ' + fmtCh(d.stations[0].m) + ' to ' + fmtCh(d.stations[d.stations.length - 1].m) + (d.warnings.length ? '<div class="bad">' + d.warnings.join('<br>') + '</div>' : ''); }
  catch (e) { $('designInfo').innerHTML = '<div class="bad">' + e.message + '</div>'; } }

/* ---- read an .xlsx file in the browser (no libraries): zip + xml ---- */
function u16(b, o) { return b[o] | (b[o + 1] << 8); } function u32(b, o) { return (b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] << 24)) >>> 0; }
function utf8(b) { return new TextDecoder('utf-8').decode(b); }
async function inflateRaw(u8, limit) {
  var rd = new Blob([u8]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader(), parts = [], n = 0;
  for (;;) { var r = await rd.read(); if (r.done) break; parts.push(r.value); n += r.value.length; if (limit && n > limit) { try { rd.cancel(); } catch (e) {} break; } }
  var out = new Uint8Array(n), o = 0; parts.forEach(function (p) { out.set(p, o); o += p.length; }); return out;
}
async function unzip(buf) {
  var b = new Uint8Array(buf), i = b.length - 22; while (i >= 0 && u32(b, i) !== 0x06054b50) i--; if (i < 0) throw new Error('This is not a valid .xlsx file.');
  var cnt = u16(b, i + 10), p = u32(b, i + 16), files = {};
  for (var k = 0; k < cnt; k++) { if (u32(b, p) !== 0x02014b50) break; var nl = u16(b, p + 28), el = u16(b, p + 30), cl = u16(b, p + 32);
    files[utf8(b.subarray(p + 46, p + 46 + nl))] = { m: u16(b, p + 10), cs: u32(b, p + 20), lh: u32(b, p + 42) }; p += 46 + nl + el + cl; }
  return { names: Object.keys(files), get: async function (name, limit) { var f = files[name]; if (!f) return null; var nl2 = u16(b, f.lh + 26), el2 = u16(b, f.lh + 28), st = f.lh + 30 + nl2 + el2, data = b.subarray(st, st + f.cs);
    return f.m === 0 ? data : inflateRaw(data, limit); } };
}
function colIdx(ref) { var s = /^[A-Z]+/.exec(ref)[0], n = 0; for (var i = 0; i < s.length; i++) n = n * 26 + s.charCodeAt(i) - 64; return n - 1; }
function unesc(s) { return s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#(\d+);/g, function (_, d) { return String.fromCharCode(+d); }).replace(/&amp;/g, '&'); }
/* Reads only what a design table needs: the first 3000 rows and 80 columns of each sheet. Engineers' files often carry
   hundreds of thousands of empty formatted cells; a full XML parse of those froze the phone, so they are skipped here. */
async function readXlsx(buf, accept) {
  if (typeof DecompressionStream === 'undefined') throw new Error('This browser cannot open Excel files here. In Excel use Save As CSV, or copy the table and paste it.');
  var z = await unzip(buf), txt = async function (n, lim) { var d = await z.get(n, lim); return d ? utf8(d) : null; };
  var wb = await txt('xl/workbook.xml'); if (!wb) throw new Error('No workbook found in the file.');
  var rels = (await txt('xl/_rels/workbook.xml.rels')) || '', target = {};
  rels.replace(/<Relationship\b[^>]*>/g, function (t) { var id = /\bId="([^"]*)"/.exec(t), tg = /\bTarget="([^"]*)"/.exec(t); if (id && tg) target[id[1]] = tg[1]; return t; });
  var sst = [], ss = await txt('xl/sharedStrings.xml', 6000000);
  if (ss) { var sre = /<si\b[^>]*?(?:\/>|>([\s\S]*?)<\/si>)/g, mm; while ((mm = sre.exec(ss)) && sst.length < 200000) { var tx = '', tr = /<t\b[^>]*>([\s\S]*?)<\/t>/g, q; while ((q = tr.exec(mm[1] || ''))) tx += q[1]; sst.push(unesc(tx)); } }
  var sheets = []; wb.replace(/<sheet\b[^>]*>/g, function (t) { var nm = /\bname="([^"]*)"/.exec(t), id = /\br:id="([^"]*)"/.exec(t); sheets.push({ name: nm ? unesc(nm[1]) : 'Sheet', rid: id ? id[1] : null }); return t; });
  var out = []; sheets.sort(function (a, b) { return (/design/i.test(b.name) ? 1 : 0) - (/design/i.test(a.name) ? 1 : 0); }); if (sheets.length > 12) sheets.length = 12;
  for (var s = 0; s < sheets.length; s++) {
    var tg = target[sheets[s].rid] || ('worksheets/sheet' + (s + 1) + '.xml'), path = tg.charAt(0) === '/' ? tg.slice(1) : 'xl/' + tg.replace(/^\.\//, ''), xml = await txt(path, 6000000); if (!xml) continue;
    var rows = [], rre = /<row\b([^>]*?)(?:\/>|>([\s\S]*?)<\/row>)/g, rm;
    while ((rm = rre.exec(xml))) {
      var rn = /\br="(\d+)"/.exec(rm[1]); rn = rn ? +rn[1] : rows.length + 1; if (rn > 3000) break;
      var arr = [], cre = /<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g, cm;
      while ((cm = cre.exec(rm[2] || ''))) {
        var ref = /\br="([A-Z]+)\d+"/.exec(cm[1]), ty = /\bt="([^"]*)"/.exec(cm[1]); ty = ty ? ty[1] : '';
        var v = /<v>([\s\S]*?)<\/v>/.exec(cm[2] || ''), val = '';
        if (ty === 's' && v) val = sst[parseInt(v[1], 10)] || ''; else if (ty === 'inlineStr') { var tt = /<t\b[^>]*>([\s\S]*?)<\/t>/.exec(cm[2] || ''); val = tt ? unesc(tt[1]) : ''; } else if (v) val = unesc(v[1]);
        if (val === '') continue; var j = ref ? colIdx(ref[1]) : arr.length; if (j > 80) continue; while (arr.length < j) arr.push(''); arr[j] = val;
      }
      while (rows.length < rn - 1) rows.push([]); rows[rn - 1] = arr;
    }
    var shx = { name: sheets[s].name, rows: rows.map(function (r) { return r || []; }) }; out.push(shx); if (accept && accept(shx)) break; shx.rows = []; rows = null; xml = null;
  }
  return out;
}
async function loadDesignFile(f) {
  LIBNAME = f.name.replace(/\.[^.]+$/, ''); var info = $('designInfo'); info.textContent = 'Reading ' + f.name + '...'; await new Promise(function (r) { setTimeout(r, 40); });
  try {
    if (f.size > 20000000) throw new Error('That file is very large (over 20 MB). Open it in Excel, copy only the design table and paste it into the box above.');
    var buf = await f.arrayBuffer(), head = new Uint8Array(buf.slice(0, 2)), isZip = head[0] === 0x50 && head[1] === 0x4b;
    if (/\.xls$/i.test(f.name) && !isZip) throw new Error('Old .xls files cannot be read. In Excel use Save As .xlsx or CSV.');
    var h8 = new Uint8Array(buf.slice(0, 4000)), bad = 0; for (var q = 0; q < h8.length; q++) if (h8[q] === 0 || (h8[q] < 9) || (h8[q] > 13 && h8[q] < 32)) bad++;
    if (h8[0] === 0x25 && h8[1] === 0x50 && h8[2] === 0x44 && h8[3] === 0x46) throw new Error('This is a PDF. A PDF cannot be read here. Copy the table into the box, or save it as Excel (.xlsx) or CSV.');
    if (!isZip && (h8[0] === 0xD0 && h8[1] === 0xCF || bad > h8.length * 0.02)) throw new Error('That file is not a text or Excel (.xlsx) file. Open it in Excel and use Save As .xlsx or CSV.');
    if (!isZip) { $('designText').value = utf8(new Uint8Array(buf.slice(0, 600000))).split('\n').slice(0, 6000).join('\n'); applyDesign(); return; }
    var tried = [], hit = null;
    await readXlsx(buf, function (sh) { try { var d = parseDesignRows(sh.rows.map(function (r) { return r.map(function (c) { return String(c).trim(); }); })); hit = { sheet: sh, d: d }; return true; } catch (e) { tried.push(sh.name); return false; } });
    if (!hit) throw new Error('No design table found. Sheets looked at: ' + tried.join(', ') + '. The table needs a Station/Chainage column and a CL column, plus slopes or levels at 3 m left and right.');
    S.designText = 'Station\tSlope L\tCL\tSlope R\n' + hit.d.stations.map(function (d) { return d.m + '\t' + d.sl + '\t' + d.cl + '\t' + d.sr; }).join('\n'); $('designText').value = S.designText; S.stations = hit.d.stations; save(); libAuto(); resetDipRange();
    info.innerHTML = 'Sheet ' + hit.sheet.name + ': ' + hit.d.stations.length + ' stations, ' + fmtCh(hit.d.stations[0].m) + ' to ' + fmtCh(hit.d.stations[hit.d.stations.length - 1].m) + (hit.d.warnings.length ? '<div class="bad">' + hit.d.warnings.join('<br>') + '</div>' : '');
  } catch (e) { LIBNAME = ''; info.innerHTML = '<div class="bad">' + e.message + '</div>'; }
}
function cls(mm) { if (mm === null || mm === undefined) return ''; var s = S.setup;
  if (mm < 0) { var a = -mm; return a > s.cutHigh ? 't-h' : a > s.cutMedium ? 't-m' : a > s.cutLow ? 't-l' : 't-g'; }
  if (mm > 0) return mm > s.fillHigh ? 'f-h' : mm >= s.fillMedium ? 'f-m' : 'f-s'; return ''; }
function sg(v) { return v === null || v === undefined ? '' : (v > 0 ? '+' + v : String(v)); }
function nextInfo(extra) { var rows = S.rows.concat(extra || [{ is: 0, remarks: '', bs: null, fs: null, tbm: null, restart: S.pendingRestart || null }]);
  var t = calc(rows, S.setup, S.stations), o = t.rows[S.rows.length]; return { m: o.m, pos: o.pos, tail: t }; }
var PENDCONV = false;
function say(kind, html) { var m = $('msg'); m.className = kind; m.innerHTML = html + (PENDCONV && kind !== 'bad' ? '<div class="hint">' + MM_NOTE + '</div>' : ''); PENDCONV = false; if (kind === 'bad' && navigator.vibrate) { try { navigator.vibrate(150); } catch (e) {} } }

/* ---- entry: one chainage at a time (several inputs, one press) ---- */
function renderEntry() {
  recalc(); if (M === 'dp') { var hh = curHi(); $('dipHi2').innerHTML = hh.hi === null ? 'No instrument height yet. Add the TBM first.' : 'Instrument height (HI): <b>' + Math.round(hh.hi) + ' mm</b>'; $('unsavedE').textContent = ''; $('dipClose').innerHTML = closureHtml(); return; } var un = S.rows.length - (S.exported || 0); $('unsavedE').textContent = un > 0 ? un + ' entries not downloaded yet' : ''; var ready = S.rows.length && R.rows.some(function (o) { return o.hi !== null; });
  if (!S.rows.length) { $('chn').textContent = 'TBM'; $('chsub').textContent = 'add the benchmark first'; $('pts').innerHTML = ''; $('done').innerHTML = ''; return; }
  if (!S.setup.start) { $('chn').textContent = '-'; $('chsub').textContent = 'set the start chainage in SETUP'; $('pts').innerHTML = ''; return; }
  var ni = nextInfo(); $('chn').textContent = fmtCh(ni.m); $('chsub').textContent = ni.pos === 1 ? 'new chainage' : 'continuing, from ' + OFFS[ni.pos - 1];
  var cur = ni.pos === 1 ? null : ni.m, dh = '';
  if (cur !== null) R.rows.forEach(function (o) { if (o.n !== null && o.m === cur) dh += '<span>' + OFFS[o.pos - 1] + ' ' + o.is + '</span>'; });
  $('done').innerHTML = dh;
  var h = ''; for (var p = ni.pos; p <= 5; p++) h += '<div class="pt"><span class="lab">' + OFFS[p - 1] + '</span><input data-p="' + p + '" type="number" inputmode="numeric" enterkeyhint="' + (p === 5 ? 'done' : 'next') + '" placeholder="mm"><span class="pv" data-pv="' + p + '"></span></div>';
  $('pts').innerHTML = h; var first = $('pts').querySelector('input'); if (first && MODE === 'form') { try { first.focus(); } catch (e) {} }
  $('pts').querySelectorAll('input').forEach(function (inp) {
    inp.oninput = preview;
    inp.onkeydown = function (e) { if (e.key === 'Enter') { e.preventDefault(); var all = $('pts').querySelectorAll('input'), i = Array.prototype.indexOf.call(all, inp); if (i < all.length - 1) all[i + 1].focus(); else addForm(); } };
  });
}
function formValues() { var vals = [], gap = false, inputs = $('pts').querySelectorAll('input');
  inputs.forEach(function (inp) { var v = toNum(inp.value); if (v === null) { gap = true; return; } if (gap) vals.bad = true; var cv = metresLike(inp.value); if (cv) { vals.conv = true; v = Number(String(inp.value).trim().replace(',', '.')); } vals.push(Math.round(cv ? v * 1000 : v)); }); return vals; }
function preview() { var vals = formValues(); $('pts').querySelectorAll('.pv').forEach(function (e) { e.textContent = ''; e.className = 'pv'; }); if (!vals.length || vals.bad) return;
  var rows = S.rows.concat(vals.map(function (v, i) { return { is: v, remarks: '', bs: null, fs: null, tbm: null, restart: (i === 0 && S.pendingRestart) ? S.pendingRestart : null }; })), t = calc(rows, S.setup, S.stations);
  vals.forEach(function (v, i) { var o = t.rows[S.rows.length + i], e = document.querySelector('[data-pv="' + o.pos + '"]'); if (e && o.diffMm !== null && o.diffMm !== undefined) { e.textContent = sg(o.diffMm); e.className = 'pv ' + cls(o.diffMm); } }); }
function convNote() { var m = $('msg'); if (m) m.innerHTML += '<div class="hint">' + MM_NOTE + '</div>'; }
function addForm() { var vals = formValues(); if (vals.bad) { say('bad', 'Fill the points in order: a point is empty before a filled one.'); return; } if (!vals.length) { say('bad', 'Type at least one reading.'); return; } addReadings(vals); if (vals.conv) convNote(); }

/* ---- batch: many readings, one press ---- */
function batchValues() { var toks = $('batchIn').value.split(/[\s,;]+/).filter(Boolean), vals = [], badTok = [];
  toks.forEach(function (t) { var v = toNum(t); if (v === null) badTok.push(t); else { var cv = metresLike(t); if (cv) vals.conv = true; vals.push(Math.round(cv ? v * 1000 : v)); } }); vals.badTok = badTok; return vals; }
function batchPreview() { var vals = batchValues(), el = $('batchInfo');
  if (!vals.length) { el.textContent = '0 readings'; return; }
  if (!S.rows.length || !S.setup.start) { el.textContent = 'Add the TBM and set the start chainage first.'; return; }
  var ni = nextInfo(), rows = S.rows.concat(vals.map(function (v, i) { return { is: v, remarks: '', bs: null, fs: null, tbm: null, restart: (i === 0 && S.pendingRestart) ? S.pendingRestart : null }; })), t = calc(rows, S.setup, S.stations);
  var a = t.rows[S.rows.length], b = t.rows[t.rows.length - 1];
  el.innerHTML = vals.length + ' readings: ' + fmtCh(a.m) + ' ' + OFFS[a.pos - 1] + ' to ' + fmtCh(b.m) + ' ' + OFFS[b.pos - 1] + (b.pos < 5 ? ' <span class="bad">(ends part-way through a chainage)</span>' : '') + (vals.badTok.length ? '<br><span class="bad">Not numbers: ' + vals.badTok.slice(0, 5).join(' ') + '</span>' : ''); }
function addBatch() { var vals = batchValues(); if (vals.badTok.length) { say('bad', 'Remove the entries that are not numbers: ' + vals.badTok.slice(0, 5).join(' ')); return; } if (!vals.length) { say('bad', 'Type the readings first.'); return; } addReadings(vals); if (vals.conv) convNote(); $('batchIn').value = ''; batchPreview(); }

/* ---- add readings (both modes) ---- */
function addReadings(vals) {
  recalc(); if (!S.rows.length || !R.rows.some(function (o) { return o.hi !== null; })) { say('bad', 'Add the TBM first.'); return; }
  var base = S.rows.length, ni = nextInfo(); var firstIsNew = ni.pos === 1;
  vals.forEach(function (v, i) { S.rows.push({ remarks: '', bs: null, is: v, fs: null, tbm: null, restart: (i === 0 && firstIsNew && S.pendingRestart) ? S.pendingRestart : null }); });
  if (firstIsNew) S.pendingRestart = ''; save(); recalc();
  var alerts = [], fresh = R.rows.slice(base);
  fresh.forEach(function (o) { var prev = null; for (var i = base + (o.idx - base) - 1; i >= 0; i--) { var q = R.rows[i]; if (q.n !== null && q.pos === o.pos && q.m !== o.m) { prev = q; break; } }
    if (prev && num(prev.diffMm) && num(o.diffMm) && Math.abs(o.diffMm - prev.diffMm) > S.setup.jumpTol) alerts.push(fmtCh(o.m) + ' ' + OFFS[o.pos - 1] + ': ' + Math.abs(o.diffMm - prev.diffMm) + ' mm different from ' + fmtCh(prev.m));
    if (o.label === 'INVESTIGATE') alerts.push(fmtCh(o.m) + ' ' + OFFS[o.pos - 1] + ': difference over 0.7 m'); });
  var last = fresh[fresh.length - 1], chs = {}; fresh.forEach(function (o) { chs[o.m] = 1; });
  var line = vals.length === 1 ? fmtCh(last.m) + ' ' + OFFS[last.pos - 1] + ': RED ' + last.red + ', design ' + (last.design === null ? '-' : last.design.toFixed(3)) + ', ' + (num(last.diffMm) ? sg(last.diffMm) + ' mm' : 'no design')
    : vals.length + ' readings added (' + Object.keys(chs).length + ' chainage' + (Object.keys(chs).length > 1 ? 's' : '') + ')';
  var tint = ''; var lm = last.m; var cells = [null, null, null, null, null]; R.rows.forEach(function (o) { if (o.n !== null && o.m === lm) cells[o.pos - 1] = o.diffMm; });
  tint = '<table class="mini" style="margin-top:8px"><tr>' + OFFS.map(function (o) { return '<th>' + o + '</th>'; }).join('') + '</tr><tr>' + cells.map(function (c) { return '<td class="' + cls(c) + '" style="text-align:center">' + (c === null ? '' : sg(c)) + '</td>'; }).join('') + '</tr></table>';
  say(alerts.length ? 'bad' : 'ok', '<b>' + line + '</b>' + tint + (alerts.length ? '<div class="al" style="margin-top:8px">Check: ' + alerts.slice(0, 6).join('<br>') + (alerts.length > 6 ? '<br>and ' + (alerts.length - 6) + ' more' : '') + '</div>' : ''));
  renderEntry();
}
function setMode(m) { MODE = m; $('mForm').className = m === 'form' ? 'on' : ''; $('mBatch').className = m === 'batch' ? 'on' : ''; $('formBox').style.display = m === 'form' ? '' : 'none'; $('batchBox').style.display = m === 'batch' ? '' : 'none'; if (m === 'batch') { batchPreview(); try { $('batchIn').focus(); } catch (e) {} } else renderEntry(); }

/* ---- events ---- */
function openEv(k) { ['tbm', 'cp', 'fs', 'rs'].forEach(function (x) { $('ev-' + x).className = 'ev' + (x === k ? ' on' : ''); }); }
function evTbm() { var bs = smm($('tbmBs').value), rl = rlMm($('tbmRl').value); PENDCONV = metresLike($('tbmBs').value); if (bs === null || rl === null) { say('bad', 'Type the BS and the TBM RL.'); return; }
  S.rows.push({ remarks: ('TBM ' + $('tbmName').value).trim(), bs: bs, is: null, fs: null, tbm: rl, restart: null }); ['tbmBs', 'tbmRl', 'tbmName'].forEach(function (i) { $(i).value = ''; }); done('TBM added.'); }
function evCp() { var fs = smm($('cpFs').value), bs = smm($('cpBs').value); PENDCONV = metresLike($('cpFs').value) || metresLike($('cpBs').value); if (fs === null || bs === null) { say('bad', 'Type the FS and the new BS.'); return; }
  S.rows.push({ remarks: 'CP', bs: bs, is: null, fs: fs, tbm: null, restart: null }); $('cpFs').value = ''; $('cpBs').value = ''; done('Change point added.'); }
function evFs() { var fs = smm($('fsFs').value), rl = rlMm($('fsRl').value); PENDCONV = metresLike($('fsFs').value); if (fs === null) { say('bad', 'Type the FS.'); return; }
  S.rows.push({ remarks: 'FS check', bs: null, is: null, fs: fs, tbm: rl, restart: null }); $('fsFs').value = ''; $('fsRl').value = ''; save(); recalc(); openEv('');
  var l = R.rows[R.rows.length - 1];
  if (l.miss !== null) say(Math.abs(l.miss) <= S.setup.tbmTol ? 'ok' : 'bad', '<b>TBM check ' + sg(l.miss) + ' mm</b><br>RL at FS ' + l.rlFs + ' against TBM ' + l.tbmChecked + ' (tolerance \u00b1' + S.setup.tbmTol + ')');
  else say('info', 'Check added. RL at FS ' + l.rlFs + '. Add the TBM level on the BS row that follows to see the misclosure.'); renderEntry(); }
function evRs() { var t = $('rsCh').value.trim(); if (parseStation(t) === null) { say('bad', 'Type a chainage like 3+740.'); return; } S.pendingRestart = t; $('rsCh').value = ''; done('The next reading is at ' + t + '.'); }
function done(m) { save(); recalc(); openEv(''); say('info', m); renderEntry(); }
function undo() { if (!S.rows.length) return; var r = S.rows.pop(); if (r.restart) S.pendingRestart = r.restart; fixPegs(); save(); renderEntry(); say('info', 'Last entry removed.'); }

/* ---- other screens ---- */
function localDate() { var d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
function renderLog() { recalc(); var h = '<tr><th>#</th><th>Point</th><th>Entry</th><th>RED</th><th>Diff</th></tr>';
  R.rows.forEach(function (o, i) { var e = o.n !== null ? o.is : (o.remarks + (o.bs !== null ? ' BS ' + o.bs : '') + (o.fs !== null ? ' FS ' + o.fs : '') + (o.tbm !== null ? ' RL ' + o.tbm : ''));
    h += '<tr data-i="' + i + '"><td>' + (i + 1) + '</td><td>' + (o.n !== null ? fmtCh(o.m) + ' ' + OFFS[o.pos - 1] : '') + '</td><td>' + e + '</td><td>' + (o.red === null ? '' : o.red) + '</td><td class="' + cls(o.diffMm) + '">' + sg(o.diffMm) + '</td></tr>';
    if (o.pos === 5) h += '<tr class="sep"><td colspan="5"></td></tr>'; });
  $('logT').innerHTML = h; }
var EDIT = -1;
function openEdit(i) { var r = S.rows[i]; EDIT = i; $('edTitle').textContent = 'Row ' + (i + 1); $('edRem').value = r.remarks || '';
  ['Bs', 'Is', 'Fs', 'Tbm'].forEach(function (k) { var key = { Bs: 'bs', Is: 'is', Fs: 'fs', Tbm: 'tbm' }[k]; $('ed' + k).value = r[key] === null || r[key] === undefined ? '' : r[key]; }); $('edit').className = 'edit on'; }
function saveEdit() { var r = S.rows[EDIT]; if (!r) return; r.remarks = $('edRem').value; r.bs = smm($('edBs').value); r.is = smm($('edIs').value); r.fs = smm($('edFs').value); r.tbm = rlMm($('edTbm').value);
  $('edit').className = 'edit'; save(); renderLog(); }
function fixPegs() {   // Dippings: every peg belongs to the level-book row that was last when it was typed. Keep that true after a row is deleted or undone.
  if (M !== 'dp' || !S.pg || !S.pg.length) return; recalc();
  S.pg.forEach(function (g) { if (g.n > S.rows.length) g.n = S.rows.length; var q = R.rows[g.n - 1]; if (q && q.loop) g.loop = q.loop; }); }
function delEdit() { if (EDIT < 0) return; if (confirm('Delete row ' + (EDIT + 1) + '? Later chainages will renumber.')) { var k = EDIT; S.rows.splice(k, 1); (S.pg || []).forEach(function (g) { if (g.n > k) g.n--; }); fixPegs(); EDIT = -1; $('edit').className = 'edit'; save(); renderLog(); } }

function basisChains() { return S.basis === 'closure' ? R.chainagesCl : R.chainages; }
function renderRes() { recalc(); var s = S.setup, c = {}, f = {}, ch = basisChains();
  $('bReal').className = S.basis === 'closure' ? '' : 'on'; $('bCl').className = S.basis === 'closure' ? 'on' : '';
  $('basisNote').textContent = S.basis === 'closure' ? 'Levels after spreading each loop\'s TBM misclosure over its set-ups (adjusted). The real, surveyed results are the default and are in the Excel download.' : 'Real results from the readings as booked, nothing adjusted.';
  ch.forEach(function (x) { x.fl = flags(x.pts, s); c[x.fl.cut] = (c[x.fl.cut] || 0) + 1; f[x.fl.fill] = (f[x.fl.fill] || 0) + 1; });
  var kv = function (a, b) { return '<div class="kv"><span>' + a + '</span><b>' + b + '</b></div>'; };
  $('tot').innerHTML = kv('Chainages', ch.length) + kv('Cut  high / medium / low / good', (c.HIGH || 0) + ' / ' + (c.MEDIUM || 0) + ' / ' + (c.LOW || 0) + ' / ' + (c.GOOD || 0)) + kv('Fill  high / medium / small', (f.HIGH || 0) + ' / ' + (f.MEDIUM || 0) + ' / ' + (f.SMALL || 0)) + (c['NO DESIGN'] ? kv('No design', c['NO DESIGN']) : '');
  readSetup(); var v = volumes(ch, { width: s.width, length: s.length, bulking: s.bulking, truck: s.truck || 0 });
  $('vol').innerHTML = kv('To add (m3)', v.fill.toFixed(1)) + kv('To trim (m3)', v.cut.toFixed(1)) + kv('Net, + brings in (m3)', v.net.toFixed(1)) + (v.trucks !== null ? kv('Truck loads for the fill', v.trucks) : '');
  var k = '';
  R.loops.forEach(function (L) { k += kv('Loop ' + L.loop + ': misclosure over ' + L.n + ' set-up' + (L.n > 1 ? 's' : '') + ', tolerance \u00b1' + L.tol, '<span class="' + (L.result === 'OUTSIDE' ? 'bad' : '') + '">' + sg(L.e) + ' mm ' + L.result.toLowerCase() + '</span>'); });
  R.checks.filter(function (x) { return x.miss === null; }).forEach(function (x) { k += kv('Row ' + x.row + ': RL at FS ' + x.rlAtFs, 'no TBM level to compare'); });
  $('chk').innerHTML = k || '<div class="hint">No TBM checks yet.</div>';
  var nt = notes(R.rows, s, R.warnings), ph = ''; Object.keys(nt.by).forEach(function (i) { nt.by[i].forEach(function (t) { ph += '<div class="note"><b>Row ' + (+i + 1) + '</b> ' + t + '</div>'; }); }); nt.general.forEach(function (t) { ph += '<div class="note">' + t + '</div>'; });
  $('probs').innerHTML = ph || '<div class="hint">Nothing to check.</div>';
  var t = '<tr><th>Ch</th>' + OFFS.map(function (o) { return '<th>' + o + '</th>'; }).join('') + '<th>Flag</th></tr>';
  ch.forEach(function (x) { t += '<tr><td>' + fmtCh(x.m) + '</td>' + x.pts.map(function (p) { return '<td class="' + cls(p) + '">' + sg(p) + '</td>'; }).join('') + '<td>' + x.fl.cut + ' / ' + x.fl.fill + '</td></tr>'; }); $('chT').innerHTML = t; }

/* ---- downloads ---- */
function csvText() { var lastCh = null, rows = S.rows.map(function (r, i) { var o = R && R.rows[i] ? R.rows[i] : null, chn = null; if (o && o.n !== null && o.pos === 1) chn = fmtCh(o.m); return { remarks: r.remarks, bs: r.bs, is: r.is, fs: r.fs, tbm: r.tbm, chainage: chn }; }); return toCSV(rows); }
var TIER = { th: ['FF9999', null], tm: ['FFC37A', null], tl: ['FFEB84', null], tg: ['C6E0B4', null], fh: ['2E75B6', 'FFFFFF'], fm: ['9DC3E6', null], fs: ['DDEBF7', null] };
function tierOf(mm) { var c = cls(mm); return c ? TIER[c.replace('-', '')] : null; }
function H(t) { var i = t.indexOf('('), up = i < 0 ? t.toUpperCase() : t.slice(0, i).toUpperCase() + t.slice(i); return { v: up, bold: true, color: 'FFFFFF', fill: '1F3864', al: 'center', border: true, wrap: true }; }
function buildExcel() {
  recalc(); var s = S.setup, nt = notes(R.rows, s, R.warnings), BAND = 'EAF2FB', EV = 'EDEDED';
  // --- LEVEL BOOK
  var heads = ['No.', 'Chainage', 'Point', 'Remarks', 'BS', 'IS', 'FS', 'TBM RL', 'HI (COL)', 'RED', 'Design RL (m)', 'Difference (m)', 'Cut / Fill', 'RL at FS (HI - FS)', 'TBM RL checked', 'Misclosure (mm)', 'Closure correction (mm)', 'RED after closure', 'Difference after closure (mm)', 'Cut / Fill after closure', 'Note'];
  var rows = [{ cells: heads.map(H), height: 44 }], blk = 0;
  R.rows.forEach(function (o, i) {
    if (o.pos === 1) blk++;
    var bg = o.n === null ? EV : (blk % 2 === 0 ? BAND : null), b = function (v, extra) { var c = { v: v, fill: bg, border: true, al: 'center' }; for (var k in extra) c[k] = extra[k]; return c; };
    var dT = tierOf(o.diffMm), cT = tierOf(o.diffCl), n = (nt.by[i] || []).join('; ');
    var mis = null; if (o.miss !== null) { var ck = R.checks.filter(function (c) { return c.row === i + 1; })[0]; var okm = ck && ck.ok; mis = b(o.miss, { nf: '+0;-0;0', fill: okm ? 'C6E0B4' : 'FF9999', bold: true }); }
    rows.push([b(i + 1, { color: '808080' }), b(o.n !== null ? fmtCh(o.m) : null, { bold: true }), b(o.n !== null ? OFFS[o.pos - 1] : null), b(o.remarks), b(o.bs, { nf: '0' }), b(o.is, { nf: '0' }), b(o.fs, { nf: '0' }), b(o.tbm, { nf: '0' }), b(o.hi, { nf: '0' }),
      b(o.red, { nf: '0' }), b(o.design === null ? (o.kind === 'NO DESIGN' ? 'NO DESIGN' : null) : Math.round(o.design * 10000) / 10000, { nf: '0.000' }),
      b(o.diffM === undefined || o.diffM === null ? null : o.diffM, { nf: '+0.000;-0.000;0.000', fill: dT ? dT[0] : bg, color: dT && dT[1] }), b(o.label || null, { bold: true, fill: dT ? dT[0] : bg, color: dT && dT[1] }),
      b(o.rlFs, { nf: '0' }), b(o.tbmChecked, { nf: '0' }), mis || b(null), b(o.corr === null ? null : o.corr, { nf: '+0.0;-0.0;0.0' }), b(o.redCl, { nf: '0' }),
      b(o.diffCl === null ? null : o.diffCl, { nf: '+0;-0;0', fill: cT ? cT[0] : bg, color: cT && cT[1] }), b(o.labelCl || null, { bold: true, fill: cT ? cT[0] : bg, color: cT && cT[1] }), b(n || null, { al: 'left', color: n ? 'B3261E' : null })]);
    if (o.pos === 5) rows.push([]);                                  // blank row after each chainage
  });
  var sh1 = { name: 'LEVEL BOOK', widths: [6, 11, 7, 16, 8, 8, 8, 11, 11, 11, 12, 13, 11, 12, 12, 12, 12, 12, 14, 12, 46], rows: rows, freeze: [1, 3], landscape: true };
  // --- CHAINAGES
  var v1 = volumes(R.chainages, { width: s.width, length: s.length, bulking: s.bulking, truck: s.truck || 0 }), v2 = volumes(R.chainagesCl, { width: s.width, length: s.length, bulking: s.bulking, truck: s.truck || 0 });
  var h2 = ['Chainage', '4.5L (mm)', '3L (mm)', 'CL (mm)', '3R (mm)', '4.5R (mm)', 'Max cut (mm)', 'Max fill (mm)', 'Cut flag', 'Fill flag', 'Fill volume (m3)', 'Cut volume (m3)', 'Truck loads', '',
            '4.5L after closure', '3L after closure', 'CL after closure', '3R after closure', '4.5R after closure', 'Max cut after closure', 'Cut flag after closure', 'Fill flag after closure'];
  var r2 = [{ cells: h2.map(function (t) { return t ? H(t) : null; }), height: 44 }];
  var cut = { HIGH: 'FF9999', MEDIUM: 'FFC37A', LOW: 'FFEB84', GOOD: 'C6E0B4' }, fl = { HIGH: ['2E75B6', 'FFFFFF'], MEDIUM: ['9DC3E6', null], SMALL: ['DDEBF7', null] };
  R.chainages.forEach(function (x, i) {
    var f1 = flags(x.pts, s), y = R.chainagesCl[i], f2 = flags(y.pts, s), bg = i % 2 ? BAND : null, c = function (v, e) { var o = { v: v, fill: bg, border: true, al: 'center' }; for (var k in e) o[k] = e[k]; return o; };
    var pt = function (p) { var t = tierOf(p); return c(p, { nf: '+0;-0;0', fill: t ? t[0] : bg, color: t && t[1] }); };
    r2.push([c(fmtCh(x.m), { bold: true })].concat(x.pts.map(pt), [c(f1.mc, { nf: '0' }), c(f1.mf, { nf: '0' }), c(f1.cut, { bold: true, fill: cut[f1.cut] || bg }), c(f1.fill, { bold: true, fill: fl[f1.fill] ? fl[f1.fill][0] : bg, color: fl[f1.fill] && fl[f1.fill][1] }),
      c(x.fillVol === null || x.fillVol === undefined ? null : Math.round(x.fillVol * 10) / 10, { nf: '#,##0.0' }), c(x.cutVol === null || x.cutVol === undefined ? null : Math.round(x.cutVol * 10) / 10, { nf: '#,##0.0' }), c(x.trucks === undefined ? null : x.trucks, { nf: '0' }), null],
      y.pts.map(pt), [c(f2.mc, { nf: '0' }), c(f2.cut, { bold: true, fill: cut[f2.cut] || bg }), c(f2.fill, { bold: true, fill: fl[f2.fill] ? fl[f2.fill][0] : bg, color: fl[f2.fill] && fl[f2.fill][1] })]));
  });
  var sh2 = { name: 'CHAINAGES', widths: [11, 9, 9, 9, 9, 9, 10, 10, 10, 10, 12, 12, 9, 3, 11, 11, 11, 11, 11, 12, 12, 12], rows: r2, freeze: [1, 1], landscape: true };
  // --- TBM & CLOSURE
  var r3 = [{ cells: ['Loop', 'Misclosure (mm)', 'Set-ups', 'Chainages', 'Distance (km)', 'Tolerance (mm)', 'Result'].map(H), height: 34 }];
  R.loops.forEach(function (L) { var bad = L.result === 'OUTSIDE', c = function (v, e) { var o = { v: v, border: true, al: 'center' }; for (var k in e) o[k] = e[k]; return o; };
    r3.push([c(L.loop), c(L.e, { nf: '+0;-0;0' }), c(L.n), c(L.chainages), c(Math.round(L.km * 100) / 100, { nf: '0.00' }), c(L.tol, { nf: '0.0' }), c(L.result, { bold: true, fill: bad ? 'FF9999' : 'C6E0B4' })]); });
  r3.push([]); r3.push({ cells: ['Log row', 'RL at FS', 'TBM RL', 'Misclosure (mm)', 'Tolerance (mm)', 'Result'].map(H), height: 34 });
  R.checks.forEach(function (x) { var c = function (v, e) { var o = { v: v, border: true, al: 'center' }; for (var k in e) o[k] = e[k]; return o; }; r3.push([c(x.row), c(x.rlAtFs, { nf: '0' }), c(x.tbm, { nf: '0' }), c(x.miss, { nf: '+0;-0;0' }), c(x.tol, { nf: '0.0' }), c(x.miss === null ? 'no TBM level' : (x.ok ? 'WITHIN' : 'OUTSIDE'), { bold: true, fill: x.miss === null ? null : (x.ok ? 'C6E0B4' : 'FF9999') })]); });
  r3.push([]); r3.push([{ v: 'Closure adjustment: the misclosure of a loop is spread over its set-ups. Readings in set-up j of n are corrected by -misclosure x (j-1)/n. The LEVEL BOOK sheet shows both the surveyed and the after-closure values.', italic: true, color: '595959' }]);
  var sh3 = { name: 'TBM AND CLOSURE', widths: [10, 14, 10, 14, 14, 14, 14], rows: r3, landscape: true };
  // --- SUMMARY
  var c1 = {}, f1c = {}; R.chainages.forEach(function (x) { var f = flags(x.pts, s); c1[f.cut] = (c1[f.cut] || 0) + 1; f1c[f.fill] = (f1c[f.fill] || 0) + 1; });
  var kv = function (k, v, nf) { return [{ v: k, bold: true, border: true }, { v: v, border: true, al: 'left', nf: nf }]; };
  var r4 = [[{ v: (s.title || 'LEVEL BOOK').toUpperCase() + (s.layer ? ': ' + s.layer : ''), bold: true, size: 14, color: 'FFFFFF', fill: '1F3864' }, { v: '', fill: '1F3864' }], [],
    kv('Date', s.date), kv('Leveller', s.leveller), kv('Instrument', s.instrument), kv('Weather', s.weather), kv('Start chainage', s.start), kv('Interval (m)', s.interval), kv('Added to design (mm)', s.offsetMm), [],
    kv('Readings', R.rows.filter(function (o) { return o.n !== null; }).length), kv('Chainages', R.chainages.length),
    kv('Cut high / medium / low / good', (c1.HIGH || 0) + ' / ' + (c1.MEDIUM || 0) + ' / ' + (c1.LOW || 0) + ' / ' + (c1.GOOD || 0)), kv('Fill high / medium / small', (f1c.HIGH || 0) + ' / ' + (f1c.MEDIUM || 0) + ' / ' + (f1c.SMALL || 0)), [],
    kv('Road width (m)', s.width), kv('Length per chainage (m)', s.length), kv('Fill to add (m3), surveyed', Math.round(v1.fill * 10) / 10, '#,##0.0'), kv('Cut to trim (m3), surveyed', Math.round(v1.cut * 10) / 10, '#,##0.0'), kv('Net, + brings in (m3)', Math.round(v1.net * 10) / 10, '#,##0.0'),
    kv('Fill to add (m3), after closure', Math.round(v2.fill * 10) / 10, '#,##0.0'), kv('Cut to trim (m3), after closure', Math.round(v2.cut * 10) / 10, '#,##0.0')];
  if (v1.trucks !== null) r4.push(kv('Truck loads for the fill (surveyed)', v1.trucks));
  r4.push([]); r4.push([{ v: 'THINGS TO CHECK', bold: true }]);
  var any = false; Object.keys(nt.by).forEach(function (i) { nt.by[i].forEach(function (t) { any = true; r4.push([{ v: 'Row ' + (+i + 1), border: true }, { v: t, border: true, al: 'left' }]); }); }); nt.general.forEach(function (t) { any = true; r4.push([{ v: '', border: true }, { v: t, border: true, al: 'left' }]); }); if (!any) r4.push([{ v: 'Nothing to check.' }]);
  var sh4 = { name: 'SUMMARY', widths: [34, 70], rows: r4 };
  return xlsxBuild([sh1, sh2, sh3, sh4]);
}
function dl(name, data, type) { var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([data], { type: type })); a.download = name; document.body.appendChild(a); a.click(); setTimeout(function () { document.body.removeChild(a); }, 500); }
function stamp() { return (M === 'dp' ? 'dippings_' : M === 'cv' ? 'culvert_' : '') + (S.setup.layer || 'levels').replace(/\W+/g, '_') + '_' + localDate(); }
function marked() { S.exported = S.rows.length + (S.pg || []).length; save(); renderExp(); }
var PREVK = 'levelbook_prev';
function snapshotPrev(why) { try { localStorage.setItem(PREVK, JSON.stringify({ t: Date.now(), why: why, lv: ST.lv, dp: ST.dp, cv: ST.cv, lib: LIB })); return true; } catch (e) { return false; } }
function prevInfo() { try { var o = JSON.parse(localStorage.getItem(PREVK) || 'null'); return o && o.lv ? o : null; } catch (e) { return null; } }
function undoPrev() { var o = prevInfo(); if (!o) return; if (!confirm('Bring back what was on the phone before the ' + o.why + '? What is here now is replaced (and kept, so you can switch back).')) return;
  var now = { t: Date.now(), why: 'undo', lv: ST.lv, dp: ST.dp, cv: ST.cv, lib: LIB };
  ST.lv = norm(o.lv); ST.dp = norm(o.dp); if (o.cv) ST.cv = normCv(o.cv); LIB = Array.isArray(o.lib) ? o.lib : LIB; libSave();
  try { localStorage.setItem(PREVK, JSON.stringify(now)); } catch (e) {}
  S = ST[M]; save(); fillSetup(); theme(S.theme || 'light'); recalc(); layerSeg(); renderExp(); alert('Done. The earlier data is back.'); }
function renderExp() { var pv = prevInfo(), ub = $('undoPrev'); if (ub) { ub.style.display = pv ? '' : 'none'; if (pv) ub.textContent = 'Undo the last ' + pv.why + ' (' + new Date(pv.t).toLocaleString() + ')'; } if ($('undoSec')) $('undoSec').style.display = S.undo ? '' : 'none'; var n = S.rows.length + (S.pg || []).length - (S.exported || 0); if ($('unsavedD')) $('unsavedD').textContent = n > 0 ? n + ' entr' + (n === 1 ? 'y' : 'ies') + ' added since the last download.' : ((S.rows.length + (S.pg || []).length) ? 'Everything is downloaded.' : ''); $('unsaved').textContent = n > 0 ? n + ' entr' + (n === 1 ? 'y' : 'ies') + ' added since the last download.' : (S.rows.length ? 'Everything is downloaded.' : ''); }
function shareXlsx() { readSetup(); var data = buildExcel(), name = stamp() + '_level_book.xlsx', type = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', file;
  try { file = new File([data], name, { type: type }); } catch (e) { dl(name, data, type); marked(); return; }
  if (navigator.canShare && navigator.canShare({ files: [file] })) navigator.share({ files: [file], title: name }).then(marked).catch(function () {}); else { dl(name, data, type); marked(); } }

/* ================= DIPPINGS: peg markings and design dipping targets ================= */
var APP_VERSION = 'v13', DIPSRC = 'rd', DIPT = 'tape';
function curHi() { recalc(); var h = null, lp = 0; R.rows.forEach(function (o) { if (o.hi !== null) h = o.hi; if (o.loop) lp = o.loop; }); return { hi: h, loop: lp }; }
function dipLoops() {   // one summary per levelling run; distance for k*sqrt(km) comes from the pegs (a dippings job has no chainage readings)
  recalc(); var s = S.setup, L = {}, order = [];
  R.rows.forEach(function (o) { if (!o.loop) return; var l = L[o.loop]; if (!l) { l = L[o.loop] = { loop: o.loop, open: null, name: '', sbs: 0, sfs: 0, e: 0, checks: [], pegs: 0, lo: null, hi2: null }; order.push(l); }
    if (num(o.bs) && num(o.tbm)) { l.open = o.tbm; l.name = o.remarks || ''; }
    if (num(o.bs)) l.sbs += o.bs; if (num(o.fs)) l.sfs += o.fs;
    if (o.miss !== null) { l.checks.push({ calc: o.rlFs, known: o.tbmChecked, miss: o.miss }); l.e += o.miss; } });
  S.pg.forEach(function (g) { var l = L[g.loop]; if (!l) return; l.pegs++; l.lo = l.lo === null ? g.m : Math.min(l.lo, g.m); l.hi2 = l.hi2 === null ? g.m : Math.max(l.hi2, g.m); });
  order.forEach(function (l) { var span = l.pegs ? (l.hi2 - l.lo + Math.abs(s.interval || 20)) : 0; l.km = Math.max(0.05, span / 1000);
    l.tol = s.tolK ? Math.round(s.tolK * Math.sqrt(l.km) * 10) / 10 : s.tbmTol; l.state = !l.checks.length ? 'none' : (Math.abs(l.e) <= l.tol ? 'ok' : 'fail'); });
  return order;
}
function pegStat(g) { var l = null; dipLoops().forEach(function (x) { if (x.loop === g.loop) l = x; }); if (!l || l.state === 'none') return { s: 'unchecked' }; return { s: l.state === 'fail' ? 'failed' : 'ok', e: l.e, tol: l.tol }; }
function closureHtml() {
  var DL = dipLoops(), s = S.setup; if (!DL.length) return '<div class="hint">No levelling run yet. Add the TBM first.</div>';
  var h = DL.map(function (l) {
    var bg = l.state === 'ok' ? 'var(--tg)' : l.state === 'fail' ? 'var(--th)' : 'var(--panel)';
    var t = '<b>Run ' + l.loop + '</b> \u00b7 opening TBM ' + (l.name ? l.name + ' ' : '') + l.open + ' mm \u00b7 BS total ' + l.sbs + ' \u00b7 FS total ' + l.sfs + ' \u00b7 ' + l.pegs + ' chainage' + (l.pegs === 1 ? '' : 's') + ' pegged';
    if (l.state === 'none') t += '<br><b>No closing check yet.</b> End this run with an FS check on a known TBM.';
    else { l.checks.forEach(function (c) { t += '<br>Calculated closing RL ' + Math.round(c.calc) + ' \u00b7 known ' + c.known + ' \u00b7 misclosure <b>' + sg(c.miss) + ' mm</b>'; });
      t += '<br>Tolerance \u00b1' + l.tol + ' mm' + (s.tolK ? ' (k\u00d7\u221akm, ' + l.km.toFixed(2) + ' km)' : '') + ': <b>' + (l.state === 'ok' ? 'WITHIN' : 'OUTSIDE') + '</b>' + (l.state === 'fail' ? '. Pegs in this run are NOT approved.' : ''); }
    return '<div style="border:1px solid var(--line);background:' + bg + ';padding:8px 10px;margin:8px 0;font-size:13px">' + t + '</div>'; }).join('');
  var n = dipNotes(); if (n.length) h += '<div class="hint" style="margin:6px 0">' + n.slice(0, 8).map(function (x) { return '\u26a0 ' + x; }).join('<br>') + (n.length > 8 ? '<br>and ' + (n.length - 8) + ' more' : '') + '</div>';
  return h;
}
function dipNotes() {   // things worth checking against the book
  var out = [], prev = null;
  S.pg.forEach(function (g) { var d = dipAt(S.stations, g.m, S.setup.offsetMm);
    if (!d) { out.push(fmtCh(g.m) + ': no design at this chainage'); prev = null; return; }
    var x = dipCalc(d.cl, d.l3, d.r3, g.L, g.R);
    if (prev && Math.abs(x.dl - prev.dl) >= S.setup.jumpTol) out.push(fmtCh(g.m) + ': left peg changed ' + Math.round(Math.abs(x.dl - prev.dl)) + ' mm from ' + fmtCh(prev.m) + '; check the reading');
    if (prev && Math.abs(x.dr - prev.dr) >= S.setup.jumpTol) out.push(fmtCh(g.m) + ': right peg changed ' + Math.round(Math.abs(x.dr - prev.dr)) + ' mm from ' + fmtCh(prev.m) + '; check the reading');
    prev = { m: g.m, dl: x.dl, dr: x.dr }; });
  return out;
}
function nextPegCh() { var l = S.pg[S.pg.length - 1], st = parseStation(S.setup.start); return l ? l.m + (S.setup.interval || 20) : (st === null ? 0 : st); }
function pegCard(g, i) {
  var d = dipAt(S.stations, g.m, S.setup.offsetMm), st = pegStat(g), del = '<button class="link no-print" data-del="' + i + '">Delete</button>', hd = del + '<b>' + fmtCh(g.m) + '</b>' + (d ? ' <span class="hint">ref RL ' + r3d(d.ref) + (d.ip ? ' \u00b7 interpolated' : '') + '</span>' : '');
  if (!d) return '<div class="pegc">' + hd + '<div class="bad">NO DESIGN here. Check the design range in SETUP.</div></div>';
  if (st.s === 'failed') return '<div class="pegc">' + hd + '<div class="bad"><b>BLOCKED:</b> run failed closure (' + sg(Math.round(st.e)) + ' mm, \u00b1' + st.tol + '). Not approved.</div></div>';
  var x = dipCalc(d.cl, d.l3, d.r3, g.L, g.R);
  var side = function (n, mk, rl, df) { var ex = r3d(df / 10); return '<div class="pegb ' + (mk > 0 ? 'up' : mk < 0 ? 'dn' : 'zr') + '"><div class="hint">' + n + ' PEG \u00b7 RL ' + Math.round(rl) + '</div><div class="mk">' + markStr(mk) + (ex !== mk ? ' <span class="hint">(' + sg(ex) + ')</span>' : '') + '</div></div>'; };
  return '<div class="pegc">' + hd + (st.s === 'unchecked' ? '<div class="bad hint">\u26a0 closure not checked yet</div>' : '') + '<div class="pegg">' + side('LEFT', x.ml, g.L, x.dl) + side('RIGHT', x.mr, g.R, x.dr) + '</div></div>';
}
function renderDip() {
  recalc(); var s = S.setup, h = curHi();
  $('dipHi').innerHTML = h.hi === null ? 'No instrument height yet. Go to LEVELS and add the TBM first.' : 'Instrument height (HI): <b>' + Math.round(h.hi) + ' mm</b>';
  $('dipClose2').innerHTML = closureHtml();
  if (!$('dChn').value) $('dChn').value = fmtCh(nextPegCh());
  $('dRd').className = DIPSRC === 'rd' ? 'on' : ''; $('dRl').className = DIPSRC === 'rl' ? 'on' : ''; dipPrev();
  $('dipCards').innerHTML = S.pg.length ? S.pg.map(pegCard).join('') : '<div class="hint">No pegs entered yet.</div>';
  var st = S.stations, a = parseStation($('dFrom').value), z = parseStation($('dTo').value);
  if (a === null) { a = st.length ? st[0].m : null; if (a !== null) $('dFrom').value = fmtCh(a); } if (z === null) { z = st.length ? st[st.length - 1].m : null; if (z !== null) $('dTo').value = fmtCh(z); }
  $('tTape').className = DIPT === 'tape' ? 'on' : ''; $('tDev').className = DIPT === 'dev' ? 'on' : '';
  var dev = DIPT === 'dev', t = dev ? '<tr><th>Ch</th><th>4.5L</th><th>3L</th><th>CL</th><th>3R</th><th>4.5R</th></tr>' : '<tr><th>Ch</th><th>4.5L</th><th>Centre</th><th>4.5R</th></tr>', n = 0, iv = Math.abs(s.interval) || 20;
  if (a !== null && z !== null) for (var m = a; m <= z && n < 300; m += iv, n++) {
    if (dev) { var f = dipFive(st, m, s.offsetMm); t += f ? '<tr><td>' + fmtCh(m) + '</td>' + f.c.map(function (v, k) { return '<td>' + v + '<br><span class="hint">' + r3d(f.t[k] / 10) + '</span></td>'; }).join('') + '</tr>' : '<tr><td>' + fmtCh(m) + '</td><td colspan="5" class="bad">NO DESIGN</td></tr>'; continue; }
    var d = dipAt(st, m, s.offsetMm);
    t += d ? '<tr><td>' + fmtCh(m) + (d.ip ? '*' : '') + '</td><td>' + d.tlc + '<br><span class="hint">' + r3d(d.tl / 10) + '</span></td><td>30</td><td>' + d.trc + '<br><span class="hint">' + r3d(d.tr / 10) + '</span></td></tr>' : '<tr><td>' + fmtCh(m) + '</td><td colspan="3" class="bad">NO DESIGN</td></tr>'; }
  if (n >= 300 && a !== null && z !== null && m <= z) t += '<tr><td colspan="6" class="bad">Only the first 300 chainages are shown. Narrow From / To to see the rest.</td></tr>';
  $('dipTargets').innerHTML = n ? t : '<tr><td class="hint">Load the design in SETUP first.</td></tr>';
}
function dipPrev() {
  var h = curHi(), ch = parseStation($('dChn').value), pk = DIPSRC === 'rd' ? smm : toNum, l = pk($('dL').value), r = pk($('dR').value), e = $('dipPv'), rl = function (v) { return DIPSRC === 'rd' ? h.hi - v : rlMm(v); };
  if (ch === null) { e.textContent = 'Type a chainage like 2+640.'; return; }
  var d = dipAt(S.stations, ch, S.setup.offsetMm); if (!d) { e.textContent = 'No design at ' + fmtCh(ch) + '. Check the design range in SETUP.'; return; }
  if (DIPSRC === 'rd' && h.hi === null) { e.textContent = 'Add the TBM first (LEVELS), so the instrument height is known.'; return; }
  var x = dipCalc(d.cl, d.l3, d.r3, l === null ? null : rl(l), r === null ? null : rl(r));
  e.innerHTML = 'Reference RL ' + r3d(x.ref) + ' mm<br>LEFT <b>' + (x.ml === undefined ? '?' : markStr(x.ml)) + '</b> &nbsp; RIGHT <b>' + (x.mr === undefined ? '?' : markStr(x.mr)) + '</b>';
}
function addPeg() {
  var h = curHi(), ch = parseStation($('dChn').value), pk = DIPSRC === 'rd' ? smm : toNum, l = pk($('dL').value), r = pk($('dR').value), m = $('dMsg');
  if (ch === null || l === null || r === null) { m.innerHTML = '<span class="bad">Type the chainage and both pegs.</span>'; return; }
  if (DIPSRC === 'rd' && h.hi === null) { m.innerHTML = '<span class="bad">Add the TBM first in LEVELS.</span>'; return; }
  var rl = function (v) { return DIPSRC === 'rd' ? h.hi - v : rlMm(v); };
  S.pg = S.pg.filter(function (g) { return g.m !== ch; }); S.pg.push({ m: ch, L: rl(l), R: rl(r), Lin: l, Rin: r, src: DIPSRC, loop: h.loop, n: S.rows.length });
  S.pg.sort(function (a, b) { return a.m - b.m; }); save(); $('dL').value = ''; $('dR').value = ''; $('dChn').value = fmtCh(nextPegCh()); m.textContent = ''; renderDip();
}
function dipExcel() {
  recalc(); var s = S.setup, BAND = 'EAF2FB', cell = function (bg) { return function (v, e) { var o = { v: v, fill: bg, border: true, al: 'center' }; for (var k in e) o[k] = e[k]; return o; }; };
  var r1 = [[{ v: 'PEG MARKINGS: ' + (s.title || '') + ' | layer ' + (s.layer || 'BSG') + ' (+' + s.offsetMm + ' mm on BSG design)', bold: true, size: 12 }], [{ v: '+ number: ruler on top of the peg, measure that many cm UP (building line ABOVE the peg top).', color: '404040' }], [{ v: '- number: measure that many cm DOWN from the peg top (building line BELOW the peg top).  0: building line at the peg top.', color: '404040' }], [{ v: 'Reference RL = centre design RL + 300 mm. Mark = (reference RL - peg RL) in cm, rounded. Surveyed RLs only.', color: '404040' }], [], { cells: ['Chainage', 'Reference RL (mm)', 'Left peg RL (mm)', 'Left difference (mm)', 'LEFT MARK (cm)', 'Right peg RL (mm)', 'Right difference (mm)', 'RIGHT MARK (cm)', 'Closure status'].map(H), height: 44 }];
  S.pg.forEach(function (g, i) { var c = cell(i % 2 ? BAND : null), d = dipAt(S.stations, g.m, s.offsetMm), st = pegStat(g);
    if (!d) { r1.push([c(fmtCh(g.m), { bold: true }), c('NO DESIGN', { bold: true, fill: 'FF9999' })]); return; }
    var x = dipCalc(d.cl, d.l3, d.r3, g.L, g.R), mk = function (m) { return c(markStr(m), { bold: true, size: 12, fill: m > 0 ? 'DDEBF7' : m < 0 ? 'FFC7CE' : 'C6E0B4' }); };
    if (st.s === 'failed') { r1.push([c(fmtCh(g.m), { bold: true }), c(x.ref, { nf: '0.0' }), c(g.L, { nf: '0' }), c(null), c('BLOCKED', { bold: true, fill: 'FF9999' }), c(g.R, { nf: '0' }), c(null), c('BLOCKED', { bold: true, fill: 'FF9999' }), c('FAILED closure ' + sg(Math.round(st.e)) + ' mm', { fill: 'FF9999' })]); return; }
    r1.push([c(fmtCh(g.m), { bold: true }), c(x.ref, { nf: '0.0' }), c(g.L, { nf: '0' }), c(x.dl, { nf: '+0.0;-0.0;0' }), mk(x.ml), c(g.R, { nf: '0' }), c(x.dr, { nf: '+0.0;-0.0;0' }), mk(x.mr), c(st.s === 'ok' ? 'closure OK' : 'closure NOT CHECKED', { fill: st.s === 'ok' ? 'C6E0B4' : 'FFEB84' })]); });
  var sh1 = { name: 'PEG MARKINGS', widths: [11, 14, 14, 14, 13, 14, 14, 13, 24], rows: r1, landscape: true };
  var r2 = [[{ v: 'DIPPING TARGETS (cm): tape reading from the building line down to the surface. Centre is always 30 cm. Design only; not a cut or fill instruction.', bold: true }], [{ v: 'Target (mm) = 300 + (centre design RL - 3L or 3R design RL), rounded to the nearest cm.', color: '404040' }], [], { cells: ['Chainage', 'Centre design RL (mm)', '3L design RL (mm)', '3R design RL (mm)', 'Left target (mm)', 'LEFT 4.5L (cm)', 'CENTRE (cm)', 'Right target (mm)', 'RIGHT 4.5R (cm)'].map(H), height: 44 }];
  var a = parseStation($('dFrom') ? $('dFrom').value : ''), z = parseStation($('dTo') ? $('dTo').value : ''), st = S.stations; if (a === null && st.length) a = st[0].m; if (z === null && st.length) z = st[st.length - 1].m;
  var n = 0, iv = Math.abs(s.interval) || 20; if (a !== null && z !== null) for (var m = a; m <= z && n < 1000; m += iv, n++) { var c = cell(n % 2 ? BAND : null), d = dipAt(st, m, s.offsetMm);
    r2.push(d ? [c(fmtCh(m), { bold: true }), c(d.cl, { nf: '0.0' }), c(d.l3, { nf: '0.0' }), c(d.r3, { nf: '0.0' }), c(d.tl, { nf: '0.0' }), c(d.tlc, { nf: '0', bold: true }), c(30, { nf: '0', bold: true }), c(d.tr, { nf: '0.0' }), c(d.trc, { nf: '0', bold: true })] : [c(fmtCh(m), { bold: true }), c('NO DESIGN', { fill: 'FF9999' })]); }
  if (n >= 1000) r2.push([{ v: 'Only the first 1000 chainages are listed. Narrow From / To for the rest.', color: 'C00000' }]);
  var sh2 = { name: 'DIPPING TARGETS', widths: [11, 16, 15, 15, 14, 13, 12, 14, 13], rows: r2, landscape: true };
  var r2b = [[{ v: 'DEVICE TARGETS: true dip from the laser line (reference RL) down to the design surface at each of the five positions.', bold: true }], [{ v: 'Target (mm) = reference RL - design level at that position (centre = 300). No tape shortcut. Design only; not a cut or fill instruction.', color: '404040' }], [], { cells: ['Chainage', 'Reference RL (mm)', '4.5L (mm)', '3L (mm)', 'CL (mm)', '3R (mm)', '4.5R (mm)', '4.5L (cm)', '3L (cm)', 'CL (cm)', '3R (cm)', '4.5R (cm)'].map(H), height: 44 }], n2 = 0;
  if (a !== null && z !== null) for (var m2 = a; m2 <= z && n2 < 1000; m2 += iv, n2++) { var c2 = cell(n2 % 2 ? BAND : null), f = dipFive(st, m2, s.offsetMm);
    r2b.push(f ? [c2(fmtCh(m2), { bold: true }), c2(f.ref, { nf: '0.0' })].concat(f.t.map(function (v) { return c2(v, { nf: '0.0' }); }), f.c.map(function (v) { return c2(v, { nf: '0', bold: true }); })) : [c2(fmtCh(m2), { bold: true }), c2('NO DESIGN', { fill: 'FF9999' })]); }
  if (n2 >= 1000) r2b.push([{ v: 'Only the first 1000 chainages are listed. Narrow From / To for the rest.', color: 'C00000' }]);
  var sh2b = { name: 'DEVICE TARGETS', widths: [11, 16, 11, 11, 11, 11, 11, 11, 11, 11, 11, 11], rows: r2b, landscape: true };
  var r3 = [{ cells: ['Chainage / point', 'BS', 'IS', 'FS', 'CP', 'HI (mm)', 'RL (mm)', 'Remarks', 'Misclosure (mm)'].map(H), height: 34 }], BG = 'EDEDED';
  var pegRows = function (k) { S.pg.filter(function (g) { return g.n === k; }).forEach(function (g) { ['L', 'R'].forEach(function (sd) { var c = cell(null), rd = g.src === 'rd'; r3.push([c(fmtCh(g.m) + ' ' + (sd === 'L' ? 'LEFT PEG' : 'RIGHT PEG'), { bold: true }), c(null), c(rd ? (sd === 'L' ? g.Lin : g.Rin) : null, { nf: '0' }), c(null), c(null), c(null), c(sd === 'L' ? g.L : g.R, { nf: '0' }), c(rd ? '' : 'RL typed'), c(null)]); }); }); };
  for (var k = 0; k <= R.rows.length; k++) { pegRows(k); if (k === R.rows.length) break; var o = R.rows[k], c = cell(BG), mis = o.miss === null ? null : o.miss, rl = num(o.tbm) ? o.tbm : (num(o.rlFs) ? o.rlFs : null);
    r3.push([c(null), c(o.bs, { nf: '0' }), c(null), c(o.fs, { nf: '0' }), c(num(o.bs) && num(o.fs) ? 'CP' : null), c(o.hi, { nf: '0' }), c(rl, { nf: '0' }), c(o.remarks, { al: 'left' }), c(mis, { nf: '+0;-0;0', bold: true })]); }
  var sh3 = { name: 'FIELD BOOK', widths: [24, 9, 9, 9, 7, 11, 12, 22, 14], rows: r3, freeze: [1, 1], landscape: true };
  var r4 = [{ cells: ['Run', 'Opening TBM', 'Opening RL (mm)', 'BS total', 'FS total', 'Calculated closing RL', 'Known closing RL', 'Misclosure (mm)', 'Tolerance (mm)', 'Distance (km)', 'Pegged chainages', 'Result'].map(H), height: 44 }];
  dipLoops().forEach(function (l) { var c = cell(null), ch = l.checks[l.checks.length - 1];
    r4.push([c(l.loop), c(l.name || ''), c(l.open, { nf: '0' }), c(l.sbs, { nf: '0' }), c(l.sfs, { nf: '0' }), c(ch ? ch.calc : null, { nf: '0' }), c(ch ? ch.known : null, { nf: '0' }), c(ch ? l.e : null, { nf: '+0;-0;0', bold: true }), c(l.tol, { nf: '0.0' }), c(Math.round(l.km * 100) / 100, { nf: '0.00' }), c(l.pegs), c(l.state === 'none' ? 'NO CLOSING CHECK' : l.state === 'ok' ? 'WITHIN' : 'OUTSIDE', { bold: true, fill: l.state === 'ok' ? 'C6E0B4' : l.state === 'fail' ? 'FF9999' : 'FFEB84' })]); });
  dipNotes().forEach(function (n, i) { if (!i) { r4.push([]); r4.push([{ v: 'Checks to review', bold: true }]); } r4.push([{ v: n, color: 'C00000' }]); });
  r4.push([]); r4.push([{ v: 'Peg markings are only approved for runs that closed within tolerance. Surveyed RLs are used; no closure adjustment is applied to pegs.', italic: true, color: '595959' }]);
  r4.push([]); r4.push([{ v: (s.title || 'DIPPINGS') + ' | layer ' + (s.layer || 'BSG') + ' | added to BSG design ' + s.offsetMm + ' mm | ' + (s.date || '') + ' ' + (s.leveller || ''), color: '595959' }]);
  return xlsxBuild([sh1, sh2, sh2b, sh3, { name: 'CLOSURE', widths: [7, 14, 14, 10, 10, 16, 14, 14, 12, 12, 12, 20], rows: r4, landscape: true }]);
}
var XT = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
function shareData(data, name) { var file; try { file = new File([data], name, { type: XT }); } catch (e) { dl(name, data, XT); marked(); return; }
  if (navigator.canShare && navigator.canShare({ files: [file] })) navigator.share({ files: [file], title: name }).then(marked).catch(function () {}); else { dl(name, data, XT); marked(); } }

/* ---- modes ---- */
function setModeUI() { document.body.setAttribute('data-m', M); document.querySelectorAll('.modebar button').forEach(function (b) { b.className = b.getAttribute('data-mode') === M ? 'on' : ''; });
  document.querySelector('nav [data-t=entry]').textContent = M === 'dp' ? 'LEVELS' : 'ENTRY'; }
function layerSeg() { var o = toNum($('offsetMm').value); document.querySelectorAll('#layerSeg button').forEach(function (b) { b.className = (o !== null && +b.getAttribute('data-off') === o) ? 'on' : ''; }); }
function switchMode(m) { if (m === M) return; readSetup(); M = m; S = ST[m]; save(); setModeUI(); fillSetup(); recalc(); layerSeg();
  show(m === 'cv' ? 'cvc' : (S.rows.length || S.pg.length) ? (m === 'dp' ? 'dip' : 'entry') : 'setup'); }
function norm2(o) { return norm(o); }
function newSection() {
  if (M === 'cv') { var q0 = S.cv; if (!q0.tbm.rl && !q0.tbm.bs && !q0.cps.length && !q0.p1.ch && !q0.p2.ch && !q0.name) { alert('Nothing to clear yet.'); return; }
    if (!confirm('Start a new culvert? The levels, pegs and method inputs are cleared. The design, your 475 / 850 settings and the record of the last three culverts stay. You can undo this once.')) return;
    S.undo = { cv: JSON.parse(JSON.stringify(q0)) }; var nw = cvDefaults(); ['adj', 'height', 'ref', 'bed', 'orient', 'method', 'flow', 'side'].forEach(function (k) { nw[k] = q0[k]; }); nw.a.src = q0.a.src; nw.hist = q0.hist || []; S.cv = nw; save(); show('cvc'); return; }
  var n = S.rows.length + (S.pg || []).length; if (!n) { alert('Nothing to clear yet.'); return; }
  var un = n - (S.exported || 0);
  if (!confirm((un > 0 ? un + ' entr' + (un === 1 ? 'y has' : 'ies have') + ' not been downloaded yet. ' : '') + 'Start a new section? The design and settings stay. The readings are cleared. You can undo this once.')) return;
  var st = prompt('Start chainage of the new section (for example 3+400). Leave blank to keep ' + (S.setup.start || 'the current one') + '.', ''); if (st === null) return; st = st.trim();
  if (st && parseStation(st) === null) { alert('That chainage was not understood. Nothing was changed.'); return; }
  S.undo = { rows: S.rows, pg: S.pg || [], pendingRestart: S.pendingRestart, exported: S.exported || 0, start: S.setup.start };
  S.rows = []; S.pg = []; S.pendingRestart = ''; S.exported = 0; if (st) S.setup.start = fmtCh(parseStation(st));
  ['dChn', 'dL', 'dR', 'dFrom', 'dTo'].forEach(function (id) { if ($(id)) $(id).value = ''; });
  save(); fillSetup(); recalc(); show('entry');
}
function undoSection() {
  if (M === 'cv') { if (!S.undo || !S.undo.cv || !confirm('Bring back the culvert you cleared?')) return; S.cv = S.undo.cv; S.undo = null; save(); show('cvc'); return; }
  if (!S.undo || !confirm('Bring back the readings you cleared?')) return;
  var u = S.undo; S.rows = u.rows; S.pg = u.pg; S.pendingRestart = u.pendingRestart; S.exported = u.exported; S.setup.start = u.start; S.undo = null;
  ['dChn', 'dFrom', 'dTo'].forEach(function (id) { if ($(id)) $(id).value = ''; });
  save(); fillSetup(); recalc(); show('entry');
}
function updateApp() {   // gets the newest copy FIRST. Only if that works are the saved app files replaced, so with no signal nothing is lost. Entries are never touched.
  if (!confirm('Reload the app with the newest version? Your entries are kept. You need signal for this.')) return;
  var box = $('updBox'), note = function (t, bad) { var e = $('updMsg'); if (!e) { e = document.createElement('div'); e.id = 'updMsg'; box.appendChild(e); } e.className = bad ? 'hint bad' : 'hint'; e.textContent = t; };
  note('Checking for signal...');
  var ctl = typeof AbortController === 'function' ? new AbortController() : null, tm = setTimeout(function () { if (ctl) ctl.abort(); }, 15000);
  fetch(location.pathname, { cache: 'reload', credentials: 'same-origin', signal: ctl ? ctl.signal : undefined }).then(function (r) {
    clearTimeout(tm); if (!r.ok) throw new Error('status ' + r.status);
    return r.text().then(function (t) { if (t.indexOf('APP_VERSION') < 0) throw new Error('not the app'); });   // a hotel or mobile-data login page is not the app
  }).then(function () {
    var go = function () { location.reload(); };
    if (window.caches) caches.keys().then(function (ks) { return Promise.all(ks.map(function (k) { return caches.delete(k); })); }).then(go, go); else go();
  }).catch(function () { clearTimeout(tm); note('No signal, or the server did not answer. Nothing was changed and the app still opens offline. Try again where there is signal.', true); });
}
window.addEventListener('error', function (e) { var b = document.getElementById('errBar'); if (b) { b.style.display = 'block'; b.textContent = 'Problem: ' + (e.message || 'unknown') + ' (' + APP_VERSION + '). Please send me this message.'; } });
window.addEventListener('unhandledrejection', function (e) { var b = document.getElementById('errBar'); if (b) { b.style.display = 'block'; b.textContent = 'Problem: ' + ((e.reason && e.reason.message) || 'unknown') + ' (' + APP_VERSION + '). Please send me this message.'; } });
/* ================= LICENCE: the name shown on screen, in prints and in Excel, and the check-in with the server ================= */
var LICK = 'levelbook_licence', LICOK = 'levelbook_licence_ok', LIC_WARN_DAYS = 30, LIC_LOCK_DAYS = 60, LIC = null;
function licLoad() { var L = window.__LICENSEE; if (L && L.name) { try { localStorage.setItem(LICK, JSON.stringify(L)); } catch (e) {} return L; } try { return JSON.parse(localStorage.getItem(LICK) || 'null'); } catch (e) { return null; } }
function licText() { return LIC ? 'Licensed to ' + LIC.name + ' \u00b7 ' + LIC.serial : ''; }
function licShow() { var t = licText(), b = $('licBar'), f = $('licFoot'); if (b) { b.textContent = t; b.style.display = t ? '' : 'none'; } if (f) f.textContent = t ? t + ' \u00b7 ' + APP_VERSION : ''; }
function licLock(msg, retry) { var e = $('licLock'); e.innerHTML = '<h2 style="margin-top:0">Level Book is locked</h2><p>' + msg + '</p><p class="hint">Your entries are safe on this phone. You can download a backup first.</p><button class="btn" id="licBk">Download my backup</button>' + (retry ? '<button class="btn ghost" id="licRetry">Try again</button>' : ''); e.style.display = 'block'; $('licBk').onclick = function () { $('dlJson').click(); }; if (retry) $('licRetry').onclick = function () { licCheck(); }; }
function licUnlock() { var e = $('licLock'); if (e) e.style.display = 'none'; }
function licAgeCheck() { var ok = +localStorage.getItem(LICOK) || 0; if (!ok) { try { localStorage.setItem(LICOK, String(Date.now())); } catch (e) {} return; }
  var days = (Date.now() - ok) / 86400000; if (days > LIC_LOCK_DAYS) licLock('This copy has not been able to check its licence for ' + Math.floor(days) + ' days. Connect to the internet to renew it.', true);
  else if (days > LIC_WARN_DAYS) { var b = $('licBar'); if (b) { b.style.display = ''; b.innerHTML = licText() + ' &middot; <b>Connect to the internet soon to renew your licence (' + Math.floor(days) + ' days since the last check).</b>'; } } }
function licCheck() {
  if (!LIC || !/^https?:$/.test(location.protocol)) return;
  fetch('/api/ping?v=' + APP_VERSION, { credentials: 'same-origin', cache: 'no-store' }).then(function (r) { return r.json().then(function (j) { return { s: r.status, j: j }; }, function () { return { s: r.status, j: null }; }); }).then(function (x) {
    if (x.j && x.j.ok) { try { localStorage.setItem(LICOK, String(Date.now())); if (x.j.name) { LIC = { name: x.j.name, serial: x.j.serial }; localStorage.setItem(LICK, JSON.stringify(LIC)); } } catch (e) {} licUnlock(); licShow(); }
    else if (x.j && x.j.ok === false && (x.j.reason === 'revoked' || x.j.reason === 'unknown')) licLock(x.j.reason === 'revoked' ? 'This copy has been switched off by the owner. Please contact the person who gave it to you.' : 'This phone is not set up. Open your personal link again, or ask the owner for a new one.', true);
    else if (x.s >= 500) licAgeCheck();
  }).catch(function () { licAgeCheck(); });
}
function licInit() {
  LIC = licLoad(); licShow(); if (!LIC) return;
  var xb = xlsxBuild; xlsxBuild = function (sheets) { var line = licText() + ' | ' + APP_VERSION + ' | ' + new Date().toISOString().slice(0, 10), s0 = sheets[0];
    if (s0 && s0.rows) { s0.rows.push([]); s0.rows.push([{ v: line, italic: true, color: '808080' }]); }
    return xb(sheets.concat([{ name: 'LICENCE', widths: [80], rows: [[{ v: 'LEVEL BOOK', bold: true, size: 12 }], [], [{ v: line }], [{ v: 'Personal licence. Not to be shared or copied without the owner\'s knowledge.', italic: true, color: '808080' }]] }])); };
  window.addEventListener('online', licCheck); licCheck();
}
function pwa() {
  licInit();
  var web = /^https?:$/.test(location.protocol), had = !!(navigator.serviceWorker && navigator.serviceWorker.controller);
  $('ver').textContent = APP_VERSION; $('ver2').textContent = APP_VERSION; if (!web) $('updBox').style.display = 'none';
  if (web && 'serviceWorker' in navigator) {
    try { navigator.serviceWorker.register('sw.js').then(function (r) { try { r.update(); } catch (e) {} }); } catch (e) {}
    navigator.serviceWorker.addEventListener('controllerchange', function () { if (had) $('updBar').style.display = 'block'; });
  }
  if (web && navigator.storage && navigator.storage.persist) { try { navigator.storage.persist(); } catch (e) {} }
  if (!web) { var fw = $('fileWarn'); fw.style.display = 'block'; fw.innerHTML = '<b>Running from a file.</b> The phone may lose your entries when it closes this page. Download a backup in SAVE often, or use the installed app version.'; }
  window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); window._ip = e; $('install').style.display = ''; });
  $('install').onclick = function () { if (window._ip) window._ip.prompt(); };
  $('newSec').onclick = newSection; $('undoSec').onclick = undoSection;
  $('updApp').onclick = updateApp; $('updNow').onclick = function () { location.reload(); };
}

/* ================= CULVERT LEVELS ================= */
function cvEsc(x) { return String(x === null || x === undefined ? '' : x).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;'); }
function cvGet(p) { var k = p.split('.'), x = S.cv; for (var i = 0; i < k.length; i++) { if (x === undefined || x === null) return ''; x = x[k[i]]; } return x === undefined || x === null ? '' : x; }
function cvSet(p, v) { var k = p.split('.'), x = S.cv; for (var i = 0; i < k.length - 1; i++) x = x[k[i]]; x[k[k.length - 1]] = v; }
function cvEcho(v, u) { if (v === '' || v === null || v === undefined) return ''; if (u === 'rl') { var n = cvLevel(v); return n === null ? '' : '= ' + n.toFixed(3) + ' m'; } var m = cvRd(v); return m === null ? '' : '= ' + (Math.round(m * 10) / 10) + ' mm'; }
function cvFld(label, p, ph, ik, unit) { var v = cvGet(p); return '<label>' + label + (unit ? ' <span class="u">' + cvEcho(v, unit) + '</span>' : '') + '<input data-cv="' + p + '"' + (unit ? ' data-unit="' + unit + '"' : '') + ' value="' + cvEsc(v) + '" placeholder="' + cvEsc(ph || '') + '" inputmode="' + (ik || 'decimal') + '" autocomplete="off"></label>'; }
function cvSeg(p, opts) { return '<div class="seg2">' + opts.map(function (o) { return '<button data-cvset="' + p + '|' + o[0] + '"' + (String(cvGet(p)) === o[0] ? ' class="on"' : '') + '>' + o[1] + '</button>'; }).join('') + '</div>'; }
function cvHiSel(label, pSel, pMan, setups) { var sel = cvGet(pSel), last = setups.length ? setups[setups.length - 1] : null;
  var o = '<option value="">' + (last ? 'Latest (' + last.id + ', HI ' + cvF3(last.hi) + ')' : 'No setup yet') + '</option>' + setups.map(function (u) { return '<option value="' + u.id + '"' + (sel === u.id ? ' selected' : '') + '>' + u.id + ', HI ' + cvF3(u.hi) + '</option>'; }).join('') + '<option value="manual"' + (sel === 'manual' ? ' selected' : '') + '>Type an HI</option>';
  return '<div><label>' + label + '<select data-cv="' + pSel + '">' + o + '</select></label>' + (sel === 'manual' ? cvFld('HI (m or mm)', pMan, '102.345', 'decimal', 'rl') : '') + '</div>'; }
function cvRes() { var bk = cvBook(cvRowsFrom(S.cv)), st = (S.stations && S.stations.length >= 2) ? S.stations : null; return { bk: bk, r: cvCompute(S.cv, bk.setups, st) }; }
function cvSetupsTxt(bk) { return bk.setups.length ? bk.setups.map(function (u) { return cvEsc(u.label); }).join('<br>') + (bk.checks[0] && bk.checks[0].n ? '<br>Arithmetic check: ' + (bk.checks[0].ok ? 'OK' : 'CHECK') : '') : 'Type the TBM RL and the BS to get the HI.'; }
function cvSetupsLive() { var e = $('cvSetups'); if (e) e.innerHTML = cvSetupsTxt(cvBook(cvRowsFrom(S.cv))); }

var CVDMSG = '';
function cvDesignCard() {
  var st = S.stations || [], h = '<details class="cvd" open><summary>Design (BSG)</summary>';
  h += '<label>Saved designs<select data-lib="1"><option value="">' + (LIB.length ? 'Choose a saved design...' : 'None saved yet') + '</option>' + LIB.map(function (x) { return '<option value="' + x.id + '"' + (x.text === S.designText ? ' selected' : '') + '>' + cvEsc(x.name) + ' (' + x.n + ' stations)</option>'; }).join('') + '</select></label>';
  h += '<label>Upload a design (Excel, CSV or text)<input type="file" id="cvDesignFile" accept=".xlsx,.csv,.txt,.tsv"></label>';
  h += '<details class="cvd2"' + (st.length ? '' : ' open') + '><summary>Or paste the design table (no file needed)</summary><textarea id="cvPaste" rows="5" placeholder="Station, Slope L, CL, Slope R. One row per line."></textarea><button class="btn ghost" data-cvpaste="1">Load the pasted design</button></details>';
  if (CVDMSG) h += '<div class="' + (/could not|cannot|not a |no design|very large|pdf|problem/i.test(CVDMSG) ? 'bad' : 'hint') + '">' + cvEsc(CVDMSG) + '</div>';
  h += '<div class="hint">' + (st.length ? st.length + ' stations loaded, ' + fmtCh(st[0].m) + ' to ' + fmtCh(st[st.length - 1].m) + '. Every upload is saved here for all three jobs.' : 'No design loaded. Method A needs one, or you can type the levels yourself.') + '</div></details>';
  return h; }
function cvLevelsCard(bk) {
  var c = S.cv, h = '<details class="cvd" open><summary>Levels: one TBM and up to 3 CPs</summary><div class="cvg3">' + cvFld('TBM name', 'tbm.name', 'IKR 14', 'text') + cvFld('TBM RL', 'tbm.rl', '1837.345', 'decimal', 'rl') + cvFld('BS (mm)', 'tbm.bs', '1500', 'decimal', 'mm') + '</div>';
  c.cps.forEach(function (q, i) { h += '<div class="cvg3"><div class="cpl">CP' + (i + 1) + '</div>' + cvFld('FS to the CP (mm)', 'cps.' + i + '.fs', '', 'decimal', 'mm') + cvFld('New BS (mm)', 'cps.' + i + '.bs', '', 'decimal', 'mm') + '</div>'; });
  h += '<div style="margin-top:6px">' + (c.cps.length < 3 ? '<button class="sm" data-cvadd="1">+ Add a CP</button> ' : '') + (c.cps.length ? '<button class="sm" data-cvdel="1">Remove last CP</button>' : '') + '</div><div class="hint" id="cvSetups">' + cvSetupsTxt(bk) + '</div></details>';
  return h; }
function cvRoadTxt(r) { var rd = r.common.road; if (!rd) return 'Road design gradient: not available here (load the design, or type the levels in Method A).'; return 'Road design gradient (BSG, ' + (S.cv.side === 'L' ? 'left' : 'right') + '): <b>' + (Math.round(Math.abs(rd.grad) * 100) / 100) + '% ' + cvDirTxt(rd.dir) + '</b> towards higher chainage (stations ' + fmtCh(rd.m1) + ' to ' + fmtCh(rd.m2) + '). Information only: this is the ROAD, not the culvert.'; }
function cvGradInfoHtml(r) {
  var c = S.cv, cm = r.common, g = cm.cg, fl = c.orient === 'across' ? 'from the inlet to the outlet' : 'towards ' + (cm.flow === 'inc' ? 'higher' : 'lower') + ' chainage';
  var h = '<div class="cvbox">' + cvRoadTxt(r) + '</div><div class="cvbox cvbox2">Actual culvert gradient: ' + (g.used === null ? '<b>needed.</b> ' + cvEsc(g.msg) : '<b>' + (Math.round(g.used * 1000) / 1000) + '%</b> falling ' + fl + ' (' + (g.source === 'design' ? '<b>taken from the road design</b>, you have not typed one' : '<b>typed by you</b>') + ')');
  if (g.source === 'typed' && cm.road) h += '<br>The road design is ' + (Math.round(Math.abs(cm.road.grad) * 100) / 100) + '% ' + cvDirTxt(cm.road.dir) + '. Yours differs: that is fine when the ground needs it.' + ' <button class="sm" data-cvclear="cg">Use the road design gradient</button>';
  return h + '</div>'; }
function cvPegInfoTxt(r) { var gm = r.common.geom; return gm.map(function (g) { return '<b>' + g.role + '</b>: ' + cvPos(g) + (g.ch === null ? '' : ' at ' + fmtCh(g.ch)); }).join('<br>'); }
function cvCulvertCard(bk, r) {
  var c = S.cv, su = bk.setups, ac = c.orient === 'across', h = '<details class="cvd" open><summary>Culvert</summary>' + cvFld('Culvert name or number', 'name', 'Culvert 3', 'text') + cvSeg('orient', [['across', 'Across the road'], ['along', 'Along the road']]);
  h += '<div class="cvg3">' + cvFld('Inlet chainage', 'ch', '2+540', 'text') + '<div><label>Inlet side</label>' + cvSeg('side', [['L', 'Left'], ['R', 'Right']]) + '</div>' + cvFld('From CL (m)', 'off', '4.5') + '</div>';
  h += ac ? '<div class="hint">Across the road: the outlet is on the ' + (c.side === 'L' ? 'right' : 'left') + ' at the same chainage, so the water flows from the ' + (c.side === 'L' ? 'left to the right' : 'right to the left') + '.</div>' : '<label>The water flows</label>' + cvSeg('flow', [['inc', 'Towards higher chainage'], ['dec', 'Towards lower chainage']]);
  h += cvFld('Culvert barrel length, inlet to outlet (m)', 'length', 'e.g. 6') + '<div class="hint">Barrel length is the pipe. It is not the distance between culverts.</div><div id="cvPegInfo" class="hint">' + cvPegInfoTxt(r) + '</div>';
  h += '<div id="cvGradInfo">' + cvGradInfoHtml(r) + '</div>' + cvFld('Actual culvert gradient (%). Type it to override.', 'cg', r.common.cg.source === 'design' ? 'road design ' + (Math.round(r.common.cg.used * 100) / 100) : 'type it', 'decimal');
  h += '<div class="cvg2">' + cvHiSel('Inlet read from', 'p1.hiSel', 'p1.hiMan', su) + cvHiSel('Outlet read from', 'p2.hiSel', 'p2.hiMan', su) + '</div>';
  h += '<details class="cvd2"' + (c.ref === 'internal' ? ' open' : '') + '><summary>Target = design + ' + cvEsc(c.adj) + ' - ' + cvEsc(c.height) + ' mm (' + (c.ref === 'internal' ? 'internal invert' : 'bottom, bed included') + '). Tap to change.</summary><div class="cvg2">' + cvFld('Finished road adjustment (mm)', 'adj', '475', 'decimal', 'mm') + cvFld('Culvert height, top to bottom (mm)', 'height', '850', 'decimal', 'mm') + '</div>' + cvSeg('ref', [['bottom', 'Bottom, bed included'], ['internal', 'Internal invert']]) + (c.ref === 'internal' ? cvFld('Bed thickness (mm)', 'bed', '0', 'decimal', 'mm') : '') + '</details></details>';
  return h; }
function cvPickTxt(x) { return fmtCh(x.ch) + (x.side === 'L' ? ' left' : ' right') + (x.name ? ' ' + x.name : '') + ': inlet ' + cvF3(x.inlet) + ', outlet ' + cvF3(x.outlet); }
function cvMethodsCard(r) {
  var c = S.cv, sel = c.method === 'B' ? 'B' : 'A', design = !!(S.stations && S.stations.length >= 2), h = '<details class="cvd" open><summary>Method inputs</summary>' + cvSeg('method', [['A', 'A: BSG design'], ['B', 'B: Previous culvert + gradient']]);
  if (sel === 'A') {
    h += '<div class="hint">Method A needs only the inlet chainage and side above. The design levels and road gradient are picked up automatically.</div>' + cvSeg('a.src', [['design', 'From the loaded design'], ['typed', 'Type the levels']]);
    if (c.a.src !== 'typed' && design) { var key = c.side === 'L' ? 'slL' : 'slR', d = cvSlopeAt(S.stations, cvCh(c.ch), c.side); h += cvFld((c.side === 'L' ? 'Left' : 'Right') + ' slope used (%, falls away), optional', key, d === null ? '' : 'design ' + (Math.round(d * 100) / 100)) + '<div class="hint">Leave blank to use the design slope.</div>'; }
    else if (c.a.src !== 'typed') h += '<div class="hint bad">No design loaded. Load one above, or choose Type the levels.</div>';
    else h += '<div class="cvg2">' + cvFld('Previous chainage', 'a.ch1', '2+520', 'text') + cvFld('Previous design RL', 'a.rl1', '', 'decimal', 'rl') + cvFld('Next chainage', 'a.ch2', '2+560', 'text') + cvFld('Next design RL', 'a.rl2', '', 'decimal', 'rl') + '</div>';
  } else {
    var hs = c.hist || [];
    h += '<div class="hint">You chose Method B, so it is used for the sheet. Method A is not used unless you switch back.</div>';
    if (hs.length) h += '<label>Previous culvert from the record</label><select data-cv="b.pick"><option value="">Type it instead</option>' + hs.map(function (x, i) { return '<option value="' + i + '"' + (String(c.b.pick) === String(i) ? ' selected' : '') + '>' + cvEsc(cvPickTxt(x)) + '</option>'; }).join('') + '</select>' + (c.b.pick !== '' ? cvSeg('b.pickEnd', [['out', 'Use its outlet'], ['in', 'Use its inlet']]) : '');
    h += cvFld('Previous culvert chainage', 'b.prevCh', '2+520', 'text') + cvSeg('b.mode', [['rl', 'Previous invert RL'], ['staff', 'HI + staff reading']]);
    h += c.b.mode === 'staff' ? '<div class="cvg2">' + cvHiSel('Previous culvert read from', 'b.prevHiSel', 'b.prevHiMan', cvBook(cvRowsFrom(c)).setups) + cvFld('Previous staff reading (mm)', 'b.prevStaff', '2750', 'decimal', 'mm') + '</div>' : cvFld('Previous culvert invert RL', 'b.prevRl', '', 'decimal', 'rl');
    h += '<div class="cvg2">' + cvFld('Distance between the culverts (m)', 'b.dist', 'from chainages') + cvFld('Gradient between them (%)', 'b.grad', 'e.g. 2') + '</div>';
    h += '<label>The new culvert is</label>' + cvSeg('b.gdir', [['', 'Auto from design'], ['down', 'Downhill (lower)'], ['up', 'Uphill (higher)']]);
    h += '<div class="hint">The inlet above is the new culvert. The distance between culverts is not the barrel length.</div>'; }
  return h + '</details>'; }
function renderCvc() {
  var q = cvRes();
  $('cvForm').innerHTML = cvDesignCard() + cvLevelsCard(q.bk) + cvCulvertCard(q.bk, q.r) + cvMethodsCard(q.r) +
    '<details class="cvd"><summary>Inlet and outlet from an inlet level (optional)</summary>' + cvFld('Inlet invert RL', 'inRl', 'blank = inlet of the sheet method', 'decimal', 'rl') + '<div id="cvEnds"></div></details>';
  renderCvOut();
}
function cvRefBlock(r) {   // BSG design against Method B: a reference only, Method B's own result is not changed by it
  if (!r.B.ok) return ''; var h = '<div class="cvbox"><b>Reference: BSG design against Method B.</b> Method B is calculated from the previous culvert and is not changed by the design.';
  r.B.pegs.forEach(function (p) { h += '<br><b>' + p.role + '</b>: BSG design RL ' + (p.design === null ? 'n/a' : cvF3(p.design)) + ' &middot; design-derived target ' + (p.refTarget === null || p.refTarget === undefined ? 'n/a (Method A is not complete)' : cvF3(p.refTarget)) + ' &middot; previous-culvert target <b>' + cvF3(p.target) + '</b> &middot; difference ' + (p.refDiffMm === null || p.refDiffMm === undefined ? 'n/a' : (p.refDiffMm >= 0 ? '+' : '-') + Math.abs(p.refDiffMm).toFixed(1) + ' mm'); });
  return h + '</div>'; }
function cvHistHtml(r, sel) {
  var c = S.cv, hs = c.hist || [], rec = cvMakeRecord(c, r, sel), cont = rec ? cvContinuity(rec, hs) : [], h = '';
  if (cont.length) { h += '<h3 style="margin:12px 0 4px">Continuity with the last culverts</h3>'; cont.forEach(function (k) { var head = '<b>' + fmtCh(k.p.ch) + ' ' + (k.p.side === 'L' ? 'left' : 'right') + '</b> (' + (Math.round(Math.abs(k.dist) * 100) / 100) + ' m ' + (k.dist >= 0 ? 'back' : 'ahead') + '): ';
    if (!k.comparable) h += '<div class="cvbox" style="font-size:12px;margin:4px 0">' + head + '<b>Not directly comparable.</b>' + k.reasons.map(function (x) { return '<br><span class="hint">' + cvEsc(x) + '</span>'; }).join('') + '</div>';
    else h += '<div class="' + (k.ok ? 'cvbox' : 'bad') + '" style="font-size:12px;margin:4px 0">' + head + (k.ok ? 'OK' : '<b>CHECK</b>') + k.lines.map(function (l) { return l.k === 'issue' ? '<br>&#9888; ' + cvEsc(l.t) : '<br><span class="hint">' + cvEsc(l.t) + '</span>'; }).join('') + '</div>'; }); }
  h += rec ? '<button class="btn" data-cvrec="1">Record this culvert (Method ' + sel + ')</button>' : '<div class="hint">Complete the sheet method to record this culvert.</div>';
  h += '<h3 style="margin:14px 0 4px">Last three culverts</h3>';
  h += hs.length ? hs.map(function (x, i) { return '<div class="pegc" style="margin:6px 0;font-size:12px;line-height:1.5"><button class="link" data-delrec="' + i + '">Delete</button><b>' + fmtCh(x.ch) + ' ' + (x.side === 'L' ? 'left' : 'right') + (x.name ? ' ' + cvEsc(x.name) : '') + '</b> &middot; ' + (x.orient === 'across' ? 'across' : 'along') + ' &middot; Method ' + x.method + '<br>Road design ' + (x.roadGrad === null ? 'n/a' : (Math.round(Math.abs(x.roadGrad) * 100) / 100) + '% ' + cvDirTxt(x.roadDir)) + ' &middot; Culvert ' + (x.cg === null ? 'n/a' : (Math.round(x.cg * 1000) / 1000) + '%') + ' (' + (x.cgFrom === 'design' ? 'road design' : 'typed') + '), flows ' + (x.orient === 'across' ? 'from the ' + (x.side === 'L' ? 'left' : 'right') : 'towards ' + (x.flow === 'inc' ? 'higher' : 'lower') + ' chainage') + '<br>Design RL ' + (x.designRl === null ? 'n/a' : cvF3(x.designRl)) + ' &middot; Inlet <b>' + cvF3(x.inlet) + '</b> (staff ' + (x.staff1 === null ? 'n/a' : cvF3(x.staff1)) + ', HI ' + (x.hi1 === null ? 'n/a' : cvF3(x.hi1)) + ') &middot; Outlet <b>' + cvF3(x.outlet) + '</b> (staff ' + (x.staff2 === null ? 'n/a' : cvF3(x.staff2)) + ', HI ' + (x.hi2 === null ? 'n/a' : cvF3(x.hi2)) + ')</div>'; }).join('') + '<button class="sm" data-clearhist="1">Clear the record</button>' : '<div class="hint">None recorded yet. Tap Record this culvert after you calculate one.</div>';
  return h; }
function renderCvOut() {
  var q = cvRes(), r = q.r, c = S.cv, sel = c.method === 'B' ? 'B' : 'A', h = '<h2 style="margin:14px 0 6px">Results: both methods</h2>', cm = r.common;
  var gi = $('cvGradInfo'); if (gi) gi.innerHTML = cvGradInfoHtml(r); var pi = $('cvPegInfo'); if (pi) pi.innerHTML = cvPegInfoTxt(r);
  var cgi = document.querySelector('[data-cv="cg"]'); if (cgi) cgi.placeholder = cm.cg.source === 'design' ? 'road design ' + (Math.round(cm.cg.used * 100) / 100) : 'type it';
  var inf = r.B.info; if (sel === 'B' && inf && inf.slopeUsed !== null && inf.slopeUsed !== undefined) h += '<div class="cvbox">Gradient between the culverts: <b>' + (Math.round(inf.slopeUsed * 100) / 100) + '%</b> ' + (inf.dirUsed === 'up' ? 'uphill' : inf.dirUsed === 'down' ? 'downhill' : '') + (inf.fromDesign ? ' (from the design)' : ' (typed)') + (!inf.fromDesign && inf.designSlope !== null ? '. The design says ' + (Math.round(inf.designSlope * 100) / 100) + '% ' + cvDirTxt(inf.designDir) + '.' : '') + ' Distance between the culverts ' + (inf.dist === null ? '' : inf.dist + ' m') + '.</div>';
  [['A', r.A, 'Method A'], ['B', r.B, 'Method B']].forEach(function (m) { if (!m[1].ok && m[1].errors.length && (m[0] === sel || r[sel].ok)) h += '<div class="hint" style="margin:3px 0">' + m[2] + ' still needs: ' + cvEsc(m[1].errors.join(' ')) + '</div>'; });
  if (r.A.ok || r.B.ok) {
    var A = r.A.ok ? r.A.pegs : [null, null], B = r.B.ok ? r.B.pegs : [null, null], cp = r.compare, ord = [A[0], B[0], A[1], B[1]];
    var pc = function (f) { return ord.map(function (p) { return '<td>' + (p ? f(p) : '') + '</td>'; }).join(''); };
    h += '<div style="overflow-x:auto"><table class="cvt"><tr><th></th><th colspan="2">Inlet (Peg 1)</th><th colspan="2">Outlet (Peg 2)</th></tr><tr><th></th><th>A</th><th>B</th><th>A</th><th>B</th></tr>' +
      '<tr><td>Position</td>' + pc(function (p) { return p.pos; }) + '</tr><tr><td>Chainage</td>' + pc(function (p) { return cvFmtCh(p.ch); }) + '</tr><tr><td>Design RL</td>' + pc(function (p) { return p.design === null ? 'n/a' : cvF3(p.design) + (p.designUsed ? '' : ' &dagger;'); }) + '</tr>' +
      '<tr><td>Target RL</td>' + pc(function (p) { return '<b>' + cvF3(p.target) + '</b>'; }) + '</tr><tr><td>HI</td>' + pc(function (p) { return p.hi === null ? 'none' : cvF3(p.hi); }) + '</tr>' +
      '<tr><td>Staff</td>' + pc(function (p) { return p.staff === null ? 'no HI' : '<b>' + cvF3(p.staff) + '</b><br><span class="hint">' + cvMm(p.staff) + ' mm</span>'; }) + '</tr>' +
      (cp ? '<tr><td>Diff (mm)</td>' + cp.map(function (x) { return '<td colspan="2"><b>' + x.mm.toFixed(1) + '</b><br><span class="hint">' + (x.higher === 'equal' ? 'same level' : x.higher + ' is higher') + '</span></td>'; }).join('') + '</tr>' : '') + '</table></div><div class="hint">&dagger; BSG design RL for reference only. It is not used for that target.</div>' + cvRefBlock(r); }
  var w = r.warnings.filter(function (x, i, a) { return a.indexOf(x) === i; }); if (w.length) h += '<div class="bad" style="margin:8px 0;font-size:12px">' + w.map(function (x) { return '&#9888; ' + cvEsc(x); }).join('<br>') + '</div>';
  h += '<div class="note" style="margin-top:10px">The field sheet uses <b>Method ' + sel + '</b>. <button class="link" data-go="cvs">Open the field sheet</button></div>' + cvHistHtml(r, sel);
  $('cvOut').innerHTML = h;
  var en = $('cvEnds'); if (en) { var M2 = r[sel], len = cvNum(c.length), cgu = cm.cg.used === null ? 0 : cm.cg.used, inl = cvLevel(c.inRl); if (inl === null && M2.ok) inl = M2.pegs[0].target;
    if (inl !== null && len !== null && len >= 0) { var e = cvEnds(inl, len, cgu, 'down'), h1 = cvHiOf(c.p1.hiSel, c.p1.hiMan, q.bk.setups), h2 = cvHiOf(c.p2.hiSel, c.p2.hiMan, q.bk.setups), st = function (hh, rl) { return hh === null ? 'no HI' : '<b>' + cvF3(hh - rl) + '</b> (' + cvMm(hh - rl) + ' mm)'; };
      en.innerHTML = '<table class="cvt"><tr><th></th><th>Inlet</th><th>Outlet</th></tr><tr><td>Invert RL</td><td>' + cvF3(inl) + '</td><td>' + cvF3(e.outletRl) + '</td></tr><tr><td>Fall over the barrel</td><td></td><td>' + cvF3(e.diff) + ' m (' + (Math.round(cgu * 1000) / 1000) + '% x ' + len + ' m)</td></tr><tr><td>Staff reading</td><td>' + st(h1, inl) + '</td><td>' + st(h2, e.outletRl) + '</td></tr></table>'; } else en.innerHTML = '<div class="hint">Type the barrel length and the culvert gradient first.</div>'; }
}
function cvFlowTxt(c, cm) { return c.orient === 'across' ? 'water flows from the ' + (c.side === 'L' ? 'left to the right' : 'right to the left') : 'water flows towards ' + (cm.flow === 'inc' ? 'higher' : 'lower') + ' chainage'; }
function renderCvs() {
  var q = cvRes(), r = q.r, c = S.cv, cm = r.common, sel = c.method === 'B' ? 'B' : 'A', M2 = r[sel], h = '<h2>Field setting-out sheet</h2><div class="no-print">' + cvSeg('method', [['A', 'A: BSG design'], ['B', 'B: Previous culvert + gradient']]) + '</div>';
  if (!M2.ok) { $('cvSheet').innerHTML = h + '<div class="bad">Method ' + sel + ' is not complete yet: ' + cvEsc(M2.errors.join(' ')) + '</div><button class="btn no-print" data-go="cvc">Go to CULVERT</button>'; return; }
  var pg = M2.pegs, g = function (f) { return '<td>' + f(pg[0]) + '</td><td>' + f(pg[1]) + '</td>'; };
  h += '<div class="pegc"><b>' + cvEsc(c.name || 'Culvert') + '</b> &middot; Method ' + sel + ' &middot; ' + (c.orient === 'across' ? 'across the road' : 'along the road') + ' &middot; ' + cvFlowTxt(c, cm) + (S.setup.date ? ' &middot; ' + cvEsc(S.setup.date) : '') + '</div>';
  h += '<div style="overflow-x:auto"><table class="cvt"><tr><th>Item</th><th>Inlet (Peg 1)</th><th>Outlet (Peg 2)</th></tr><tr><td>Position</td>' + g(function (p) { return p.pos; }) + '</tr><tr><td>Chainage</td>' + g(function (p) { return cvFmtCh(p.ch); }) + '</tr><tr><td>Design RL</td>' + g(function (p) { return p.design === null ? (p.n === 2 ? 'from the culvert fall' : 'n/a') : cvF3(p.design) + (p.designUsed ? '' : ' &dagger;'); }) + '</tr><tr><td>Target invert RL</td>' + g(function (p) { return '<b>' + cvF3(p.target) + '</b>'; }) + '</tr><tr><td>HI</td>' + g(function (p) { return p.hi === null ? 'none' : cvF3(p.hi) + '<br><span class="hint">' + cvEsc(p.hiTxt) + '</span>'; }) + '</tr><tr><td><b>Required staff reading</b></td>' + g(function (p) { return p.staff === null ? 'no HI' : '<span class="cvbig">' + cvF3(p.staff) + ' m</span><br><span class="hint">' + cvMm(p.staff) + ' mm</span>'; }) + '</tr></table></div><div class="hint">&dagger; BSG design RL for reference only. It is not used for that target.</div>' + (sel === 'B' ? cvRefBlock(r) : '');
  var inf = r.B.info || {}, g2 = cm.cg;
  h += '<div class="cvbox">' + cvRoadTxt(r) + '</div><div class="cvbox cvbox2">Actual culvert gradient: <b>' + (Math.round(g2.used * 1000) / 1000) + '%</b> falling inlet to outlet over a barrel length of ' + cvEsc(c.length) + ' m (' + (g2.source === 'design' ? 'taken from the road design' : 'typed') + ').</div>';
  var as = ['Method ' + sel + (sel === 'A' ? (r.A.useDesign ? ': loaded BSG design at the inlet chainage and side' + ((c.slL || c.slR) ? ' (typed slope ' + cvEsc(c.side === 'L' ? c.slL : c.slR) + '%)' : '') : ': typed design levels') : ': previous culvert level plus or minus the gradient between the culverts (' + (Math.round((inf.slopeUsed || 0) * 100) / 100) + '% ' + cvDirTxt(inf.dirUsed) + (inf.fromDesign ? ', from the design' : ', typed') + ') over ' + (inf.dist === null ? '' : inf.dist) + ' m between the culverts'),
    'Inlet target = ' + (sel === 'A' ? 'design RL + ' + cvEsc(c.adj) + ' mm - ' + cvEsc(c.height) + ' mm' : 'level carried from the previous culvert') + ' (' + (c.ref === 'internal' ? 'internal invert, bed ' + cvEsc(c.bed) + ' mm' : 'bottom of culvert, bed included') + '). Outlet = inlet - culvert gradient x barrel length; the road design is not used twice.', 'Staff reading = HI - target, with each end\'s own instrument setup. RLs in metres.'];
  h += '<div class="hint" style="line-height:1.5;margin-top:8px">' + as.map(function (x) { return '&bull; ' + x; }).join('<br>') + '</div>';
  var w = r.warnings.filter(function (x, i, a) { return a.indexOf(x) === i && (x.indexOf('Method ') !== 0 || x.indexOf('Method ' + sel) === 0); });
  var rec = cvMakeRecord(c, r, sel), cont = rec ? cvContinuity(rec, c.hist || []) : []; cont.forEach(function (k) { k.issues.forEach(function (x) { w.push(x); }); });
  if (w.length) h += '<div class="bad" style="margin:8px 0;font-size:12px">' + w.map(function (x) { return '&#9888; ' + cvEsc(x); }).join('<br>') + '</div>';
  h += '<details class="how" style="margin-top:10px"><summary>Calculation steps</summary><div class="hint" style="line-height:1.5">' + pg.map(function (p) { return '<b>' + p.role + ' (Peg ' + p.n + ')</b><br>' + p.steps.map(cvEsc).join('<br>'); }).join('<br><br>') + '</div></details>';
  h += '<button class="btn no-print" id="cvPrint">Print / Save as PDF</button>';
  $('cvSheet').innerHTML = h; $('cvPrint').onclick = function () { window.print(); };
}
function cvLive() { var on = document.querySelector('section.on'); if (!on) return; if (on.id === 's-cvc') renderCvOut(); else if (on.id === 's-cvs') renderCvs(); }
function cvRerender() { var on = document.querySelector('section.on'); if (!on) return; if (on.id === 's-cvc') renderCvc(); else if (on.id === 's-cvs') renderCvs(); }
function cvExcel() {
  var q = cvRes(), r = q.r, c = S.cv, cm = r.common, sel = c.method === 'B' ? 'B' : 'A', M2 = r[sel], BAND = 'EAF2FB';
  var cell = function (v, e) { var o = { v: v, border: true, al: 'center' }; for (var k in e) o[k] = e[k]; return o; }, T = function (t, e) { var o = { v: t }; for (var k in e) o[k] = e[k]; return [o]; }, f3 = { nf: '0.000' };
  var rg = cm.road ? (Math.round(Math.abs(cm.road.grad) * 100) / 100) + '% ' + cvDirTxt(cm.road.dir) + ' towards higher chainage' : 'not available';
  var r1 = [T('CULVERT SETTING-OUT SHEET: ' + (c.name || ''), { bold: true, size: 12 }), T('Method ' + sel + ' (' + (sel === 'A' ? 'BSG design' : 'previous culvert and gradient') + ') | ' + (c.orient === 'across' ? 'across the road' : 'along the road') + ' | ' + cvFlowTxt(c, cm) + ' | ' + (S.setup.date || ''), { color: '404040' }), T('Levels in metres. Staff reading = HI - target. Each end uses its own instrument setup.', { color: '404040' }), []];
  if (M2.ok) { var pg = M2.pegs; r1.push({ cells: ['Item', 'Inlet (Peg 1)', 'Outlet (Peg 2)'].map(H), height: 30 });
    r1.push([cell('Position', { bold: true }), cell(pg[0].pos), cell(pg[1].pos)]); r1.push([cell('Chainage', { bold: true }), cell(cvFmtCh(pg[0].ch)), cell(cvFmtCh(pg[1].ch))]);
    var dz = function (p) { return p.design === null ? (p.n === 2 ? 'from the culvert fall' : 'n/a') : (p.designUsed ? cell(p.design, f3) : cell(cvF3(p.design) + ' †')); }; r1.push([cell('Design RL', { bold: true }), typeof dz(pg[0]) === 'object' ? dz(pg[0]) : cell(dz(pg[0])), typeof dz(pg[1]) === 'object' ? dz(pg[1]) : cell(dz(pg[1]))]);
    r1.push([cell('Target invert RL', { bold: true }), cell(pg[0].target, { nf: '0.000', bold: true }), cell(pg[1].target, { nf: '0.000', bold: true })]);
    r1.push([cell('HI', { bold: true }), cell(pg[0].hi === null ? 'none' : pg[0].hi, f3), cell(pg[1].hi === null ? 'none' : pg[1].hi, f3)]);
    r1.push([cell('Required staff reading (m)', { bold: true }), cell(pg[0].staff === null ? 'no HI' : pg[0].staff, { nf: '0.000', bold: true, size: 12, fill: 'FFEB84' }), cell(pg[1].staff === null ? 'no HI' : pg[1].staff, { nf: '0.000', bold: true, size: 12, fill: 'FFEB84' })]);
    r1.push([cell('Required staff reading (mm)', { bold: true }), cell(pg[0].staff === null ? '' : Math.round(pg[0].staff * 1e6) / 1e3, { nf: '0' }), cell(pg[1].staff === null ? '' : Math.round(pg[1].staff * 1e6) / 1e3, { nf: '0' })]); }
  else r1.push(T('Method ' + sel + ' is not complete: ' + M2.errors.join(' '), { color: 'C00000' }));
  r1.push(T('† BSG design RL for reference only. It is not used for that target.', { color: '404040' })); if (sel === 'B' && M2.ok) M2.pegs.forEach(function (p) { r1.push(T(p.role + ': BSG design RL ' + (p.design === null ? 'n/a' : cvF3(p.design)) + ', design-derived target ' + (p.refTarget === null || p.refTarget === undefined ? 'n/a' : cvF3(p.refTarget)) + ', previous-culvert target ' + cvF3(p.target) + ', difference ' + (p.refDiffMm === null || p.refDiffMm === undefined ? 'n/a' : p.refDiffMm.toFixed(1) + ' mm') + '. Method B is not changed by the design.', { color: '404040' })); });
  r1.push([]); r1.push(T('Road design gradient (BSG): ' + rg + '. Information only: this is the road, not the culvert.', { color: '404040' }));
  r1.push(T('Actual culvert gradient: ' + (cm.cg.used === null ? 'not set' : (Math.round(cm.cg.used * 1000) / 1000) + '% (' + (cm.cg.source === 'design' ? 'taken from the road design' : 'typed') + ')') + ', barrel length ' + c.length + ' m.', { color: '404040', bold: true }));
  r1.push(T('Target = design RL + ' + c.adj + ' mm - ' + c.height + ' mm (' + (c.ref === 'internal' ? 'internal invert, bed ' + c.bed + ' mm' : 'bottom of culvert, bed included') + '). Outlet = inlet - culvert gradient x barrel length.', { color: '404040' }));
  var wl = r.warnings.filter(function (x, i, a) { return a.indexOf(x) === i && (x.indexOf('Method ') !== 0 || x.indexOf('Method ' + sel) === 0); }); var rec = cvMakeRecord(c, r, sel), cont = rec ? cvContinuity(rec, c.hist || []) : []; cont.forEach(function (k) { k.issues.forEach(function (x) { wl.push(x); }); });
  wl.forEach(function (x) { r1.push(T('Warning: ' + x, { color: 'C00000' })); });
  var sh1 = { name: 'FIELD SHEET', widths: [30, 18, 18], rows: r1 };
  var r2 = [T('COMPARISON of the two methods. Neither is chosen as correct; there is no tolerance.', { bold: true }), []];
  [0, 1].forEach(function (i) { var a = r.A.ok ? r.A.pegs[i] : null, b = r.B.ok ? r.B.pegs[i] : null, cp = r.compare ? r.compare[i] : null;
    r2.push({ cells: [(i ? 'Outlet (Peg 2)' : 'Inlet (Peg 1)'), 'Method A', 'Method B'].map(H), height: 28 });
    r2.push([cell('Chainage', { bold: true }), cell(a ? cvFmtCh(a.ch) : ''), cell(b ? cvFmtCh(b.ch) : '')]); r2.push([cell('Design RL (BSG)', { bold: true }), a && a.design !== null ? (a.designUsed ? cell(a.design, f3) : cell(cvF3(a.design) + ' †')) : cell(''), b ? (b.design === null ? cell('n/a') : cell(cvF3(b.design) + ' †')) : cell('')]);
    r2.push([cell('Target invert RL', { bold: true }), cell(a ? a.target : '', f3), cell(b ? b.target : '', f3)]); r2.push([cell('HI', { bold: true }), cell(a && a.hi !== null ? a.hi : '', f3), cell(b && b.hi !== null ? b.hi : '', f3)]);
    r2.push([cell('Staff reading (m)', { bold: true }), cell(a && a.staff !== null ? a.staff : '', f3), cell(b && b.staff !== null ? b.staff : '', f3)]);
    if (cp) r2.push([cell('Difference (mm)', { bold: true }), cell(Math.round(cp.mm * 10) / 10, { nf: '0.0', bold: true }), cell(cp.higher === 'equal' ? 'same level' : 'Method ' + cp.higher + ' is higher')]); r2.push([]); });
  r2.push(T('† BSG design RL for reference only. It is not used for that target. Method B is calculated from the previous culvert.', { color: '404040' })); var sh2 = { name: 'COMPARE', widths: [26, 18, 22], rows: r2 };
  var hs = c.hist || [], r5 = [T('LAST THREE CULVERTS RECORDED', { bold: true }), [], { cells: ['Chainage', 'Side', 'Method', 'Road gradient', 'Road direction', 'Culvert gradient', 'Design RL', 'Inlet RL', 'Outlet RL', 'Inlet staff', 'Outlet staff', 'HI (inlet)'].map(H), height: 34 }];
  hs.forEach(function (x, i) { var bg = i % 2 ? BAND : null, z = function (v, e) { var o = cell(v === null || v === undefined ? '' : v, e); o.fill = bg; return o; };
    r5.push([z(cvFmtCh(x.ch), { bold: true }), z(x.side === 'L' ? 'Left' : 'Right'), z(x.method), z(x.roadGrad === null ? '' : Math.round(Math.abs(x.roadGrad) * 100) / 100, { nf: '0.00' }), z(x.roadDir ? cvDirTxt(x.roadDir) : ''), z(x.cg === null ? '' : x.cg + '% ' + (x.cgFrom === 'design' ? '(road design)' : '(typed)')), z(x.designRl, f3), z(x.inlet, f3), z(x.outlet, f3), z(x.staff1, f3), z(x.staff2, f3), z(x.hi1, f3)]); });
  if (cont.length) { r5.push([]); r5.push(T('CONTINUITY of the current culvert with the record', { bold: true })); cont.forEach(function (k) { r5.push(T(fmtCh(k.p.ch) + ' ' + (k.p.side === 'L' ? 'left' : 'right') + ': ' + (!k.comparable ? 'Not directly comparable' : k.ok ? 'OK' : 'CHECK'), { bold: true, color: k.ok ? '404040' : 'C00000' })); k.lines.forEach(function (l) { r5.push(T(l.t, { color: l.k === 'issue' ? 'C00000' : '404040' })); }); }); }
  var sh5 = { name: 'RECORD', widths: [11, 8, 8, 12, 12, 18, 11, 11, 11, 11, 11, 11], rows: r5, landscape: true };
  var bk = q.bk, r3 = [{ cells: ['Station', 'BS (mm)', 'IS (mm)', 'FS (mm)', 'HI (m)', 'RL (m)', 'Remarks'].map(H), height: 28 }];
  bk.lines.forEach(function (l, i) { var bg = i % 2 ? BAND : null, z = function (v, e) { var o = cell(v === undefined ? '' : v, e); o.fill = bg; return o; }; r3.push([z(l.st, { bold: true }), z(l.bs, { nf: '0' }), z(l.is, { nf: '0' }), z(l.fs, { nf: '0' }), z(l.hi, f3), z(l.rl, f3), z(l.rem, { al: 'left' })]); });
  r3.push([]); bk.checks.forEach(function (k) { r3.push(T(k.name + ': ' + (k.n ? 'sum BS - sum FS = ' + k.a + ' mm; last RL - first RL = ' + Math.round(k.b * 1000) / 1000 + ' mm; ' + (k.ok ? 'OK' : 'CHECK') : 'no closing FS, so no arithmetic check'), { color: '404040' })); });
  var sh3 = { name: 'LEVELLING BOOK', widths: [16, 10, 10, 10, 12, 12, 34], rows: r3, landscape: true };
  var r4 = [T('CALCULATION STEPS', { bold: true })]; [['A', r.A], ['B', r.B]].forEach(function (m) { r4.push([]); r4.push(T('Method ' + m[0], { bold: true })); if (!m[1].ok) r4.push(T('Not complete: ' + m[1].errors.join(' '), { color: 'C00000' })); else m[1].pegs.forEach(function (p) { r4.push(T(p.role + ' (Peg ' + p.n + ')', { bold: true })); p.steps.forEach(function (x) { r4.push(T(x)); }); }); });
  return xlsxBuild([sh1, sh2, sh5, sh3, { name: 'STEPS', widths: [120], rows: r4 }]);
}
function cvInput(e) { var t = e.target, p = t.getAttribute && t.getAttribute('data-cv'); if (!p || M !== 'cv' || t.tagName === 'SELECT') return; cvSet(p, t.value);
  var sp = t.parentNode && t.parentNode.querySelector && t.parentNode.querySelector('.u'); if (sp) sp.textContent = cvEcho(t.value, t.getAttribute('data-unit')); save(); cvSetupsLive(); cvLive(); }
function cvApplyPick() { var c = S.cv, i = c.b.pick === '' ? -1 : +c.b.pick, x = (c.hist || [])[i]; if (!x) return; var out = c.b.pickEnd !== 'in'; c.b.prevCh = cvFmtCh(out ? x.ch2 : x.ch); c.b.prevRl = cvF3(out ? x.outlet : x.inlet); c.b.mode = 'rl'; }
function cvChange(e) { if (M !== 'cv') return; var t = e.target;
  if (t.id === 'cvDesignFile') { var f = t.files && t.files[0]; if (f) { CVDMSG = 'Reading ' + f.name + '...'; renderCvc(); loadDesignFile(f).then(function () { CVDMSG = ($('designInfo').innerText || '').trim(); renderCvc(); }); } return; }
  if (t.getAttribute && t.getAttribute('data-lib')) { if (t.value) libUse(t.value); return; }
  var p = t.getAttribute && t.getAttribute('data-cv'); if (!p || t.tagName !== 'SELECT') return; cvSet(p, t.value); if (p === 'b.pick') cvApplyPick(); save(); cvRerender(); }
function cvClick(e) { if (M !== 'cv') return; var tg = e.target, b = tg.closest && tg.closest('[data-cvset]');
  if (b) { var a = b.getAttribute('data-cvset').split('|'); cvSet(a[0], a[1]); if (a[0] === 'b.pickEnd') cvApplyPick(); save(); cvRerender(); return; }
  if (tg.closest && tg.closest('[data-cvpaste]')) { var pt = $('cvPaste').value; if (!pt.trim()) { CVDMSG = 'Paste the table first.'; renderCvc(); return; } $('designText').value = pt.split('\n').slice(0, 6000).join('\n'); applyDesign(); CVDMSG = ($('designInfo').innerText || '').trim(); renderCvc(); return; }
  if (tg.closest && tg.closest('[data-cvadd]')) { if (S.cv.cps.length < 3) S.cv.cps.push({ fs: '', bs: '' }); save(); renderCvc(); return; }
  if (tg.closest && tg.closest('[data-cvdel]')) { S.cv.cps.pop(); save(); renderCvc(); return; }
  if (tg.closest && tg.closest('[data-cvclear]')) { S.cv[tg.closest('[data-cvclear]').getAttribute('data-cvclear')] = ''; save(); renderCvc(); return; }
  if (tg.closest && tg.closest('[data-cvrec]')) { var q = cvRes(), sel = S.cv.method === 'B' ? 'B' : 'A', rec = cvMakeRecord(S.cv, q.r, sel); if (!rec) return; S.cv.hist = cvAddRecord(S.cv.hist || [], rec); save(); renderCvc(); return; }
  var dr = tg.closest && tg.closest('[data-delrec]'); if (dr) { if (confirm('Delete this culvert from the record?')) { S.cv.hist.splice(+dr.getAttribute('data-delrec'), 1); save(); renderCvc(); } return; }
  if (tg.closest && tg.closest('[data-clearhist]')) { if (confirm('Clear the record of the last three culverts?')) { S.cv.hist = []; save(); renderCvc(); } return; }
  var g = tg.closest && tg.closest('[data-go]'); if (g) show(g.getAttribute('data-go')); }
var WL = null; function keepOn() { try { if (S.setup.keepOn !== false && navigator.wakeLock) navigator.wakeLock.request('screen').then(function (l) { WL = l; }).catch(function () {}); } catch (e) {} }
function init() {
  load(); libLoad(); setModeUI(); var dark = false; try { dark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches; } catch (e) {}
  theme(S.theme || (dark ? 'dark' : 'light')); fillSetup(); recalc(); keepOn(); document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') keepOn(); });
  var flushSetup = function () { try { readSetup(); } catch (e) {} }, soon = (function () { var t = null; return function () { clearTimeout(t); t = setTimeout(flushSetup, 400); }; })();   // typed settings are kept even if Android closes the page (for example while the file picker is open)
  ['title', 'layer', 'start', 'offsetMm', 'interval', 'tbmTol', 'jumpTol', 'tolK', 'date', 'leveller', 'instrument', 'weather', 'width', 'length', 'bulking', 'truck'].forEach(function (id) { if ($(id)) $(id).addEventListener('input', soon); });
  $('keepOn').addEventListener('change', soon);
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'hidden') flushSetup(); }); window.addEventListener('pagehide', flushSetup);
  document.querySelectorAll('.modebar button').forEach(function (b) { b.onclick = function () { switchMode(b.getAttribute('data-mode')); }; });
  document.querySelectorAll('#layerSeg button').forEach(function (b) { b.onclick = function () { $('layer').value = b.getAttribute('data-lay'); $('offsetMm').value = b.getAttribute('data-off'); readSetup(); layerSeg(); }; });
  $('offsetMm').oninput = layerSeg; layerSeg();
  $('dAdd').onclick = addPeg; ['dChn', 'dL', 'dR'].forEach(function (i) { $(i).oninput = dipPrev; }); $('dFrom').onchange = renderDip; $('dTo').onchange = renderDip;
  $('tTape').onclick = function () { DIPT = 'tape'; renderDip(); }; $('tDev').onclick = function () { DIPT = 'dev'; renderDip(); };
  $('dRd').onclick = function () { DIPSRC = 'rd'; renderDip(); }; $('dRl').onclick = function () { DIPSRC = 'rl'; renderDip(); };
  $('dipCards').onclick = function (e) { var b = e.target.closest('[data-del]'); if (!b) return; if (confirm('Delete these pegs?')) { S.pg.splice(+b.getAttribute('data-del'), 1); save(); renderDip(); } };
  $('dPrint').onclick = function () { window.print(); };
  $('dlDip').onclick = function () { readSetup(); dl(stamp() + '_pegs_dippings.xlsx', dipExcel(), XT); marked(); };
  $('shDip').onclick = function () { readSetup(); shareData(dipExcel(), stamp() + '_pegs_dippings.xlsx'); };
  $('libSel').onchange = function () { if (this.value) libUse(this.value); };
  $('libDel').onclick = function () { var id = $('libSel').value; if (id && confirm('Delete this saved design?')) { LIB = LIB.filter(function (x) { return x.id !== id; }); libSave(); libFill(); } };
  document.addEventListener('input', cvInput); document.addEventListener('change', cvChange); document.addEventListener('click', cvClick);
  $('dlCv').onclick = function () { dl(stamp() + '_culvert.xlsx', cvExcel(), XT); }; $('shCv').onclick = function () { shareData(cvExcel(), stamp() + '_culvert.xlsx'); };
  pwa();
  var lt = ''; try { lt = localStorage.getItem('levelbook_tab') || ''; } catch (e) {}
  var lp = lt.split('|'), tab = lp[1] === M ? lp[0] : '', okTabs = M === 'cv' ? ['cvc', 'cvs', 'exp'] : M === 'dp' ? ['entry', 'dip', 'log', 'exp'] : ['entry', 'log', 'res', 'exp'];   // reopen where you were (Android closes the page when it is in the background)
  if (M === 'cv') show(okTabs.indexOf(tab) >= 0 ? tab : 'cvc'); else if (okTabs.indexOf(tab) >= 0) show(tab);
  $('theme').onclick = function () { theme(S.theme === 'dark' ? 'light' : 'dark'); };
  document.querySelectorAll('nav button').forEach(function (b) { b.onclick = function () { readSetup(); show(b.getAttribute('data-t')); }; });
  $('applyDesign').onclick = function () { readSetup(); applyDesign(); };
  $('designFile').addEventListener('click', function () { try { readSetup(); } catch (e) {} });   // saved before the picker opens
  $('designFile').onchange = function (e) { var f = e.target.files[0]; if (f) { readSetup(); loadDesignFile(f); } };
  $('toEntry').onclick = function () { readSetup(); show('entry'); };
  $('mForm').onclick = function () { setMode('form'); }; $('mBatch').onclick = function () { setMode('batch'); };
  $('addForm').onclick = addForm; $('addBatch').onclick = addBatch; $('batchIn').oninput = batchPreview;
  document.querySelectorAll('[data-ev]').forEach(function (b) { b.onclick = function () { var k = b.getAttribute('data-ev'); openEv($('ev-' + k).className.indexOf('on') >= 0 ? '' : k); }; });
  [['tbmRl', 'tbmEcho'], ['fsRl', 'fsEcho']].forEach(function (p) { $(p[0]).addEventListener('input', function () { var n = rlMm($(p[0]).value); $(p[1]).textContent = n === null ? '' : '= ' + (n / 1000).toFixed(3) + ' m'; }); });
  ['tkCh', 'tkHi'].forEach(function (i) { $(i).addEventListener('input', toolDesign); }); ['tpD', 'tp1a', 'tp1b', 'tp2a', 'tp2b', 'tpTol'].forEach(function (i) { $(i).addEventListener('input', toolTwoPeg); }); toolDesign(); toolTwoPeg();
  $('okTbm').onclick = evTbm; $('okCp').onclick = evCp; $('okFs').onclick = evFs; $('okRs').onclick = evRs; $('undo').onclick = undo;
  $('logT').onclick = function (e) { var tr = e.target.closest('tr'); if (!tr || !tr.getAttribute('data-i')) return; openEdit(+tr.getAttribute('data-i')); };
  $('edSave').onclick = saveEdit; $('edDel').onclick = delEdit; $('edCancel').onclick = function () { $('edit').className = 'edit'; };
  $('bReal').onclick = function () { S.basis = 'real'; save(); renderRes(); }; $('bCl').onclick = function () { S.basis = 'closure'; save(); renderRes(); };
  $('dlXlsx').onclick = function () { readSetup(); dl(stamp() + '_level_book.xlsx', buildExcel(), 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'); marked(); };
  $('shXlsx').onclick = shareXlsx;
  $('dlCsv').onclick = function () { recalc(); dl(stamp() + '_readings.csv', csvText(), 'text/csv'); marked(); };
  $('dlJson').onclick = function () { dl(stamp() + '_backup.json', JSON.stringify({ v: 3, lv: ST.lv, dp: ST.dp, cv: ST.cv, lib: LIB }), 'application/json'); marked(); };
  $('upJson').onchange = function (e) { var inp = e.target, f = inp.files[0]; if (!f) return; var r = new FileReader(); r.onload = function () { try { var o = JSON.parse(r.result); if (!(o.v >= 2 || o.setup)) throw 0;
      if (!confirm('Restore this backup? It replaces the Cut / Fill, Dippings and Culvert data on this phone. A safety copy of what is here now is kept, so you can undo.')) { inp.value = ''; return; }
      if (!snapshotPrev('restore') && !confirm('There is no room for a safety copy on this phone. Restore anyway?')) { inp.value = ''; return; }
      if (o.v >= 2) { ST.lv = norm(o.lv); ST.dp = norm(o.dp); if (o.cv) ST.cv = normCv(o.cv); if (Array.isArray(o.lib)) { o.lib.forEach(function (x) { if (!LIB.some(function (y) { return y.id === x.id || y.text === x.text; })) LIB.push(x); }); libSave(); } } else { ST.lv = norm(o); }
      S = ST[M]; save(); fillSetup(); theme(S.theme || 'light'); recalc(); layerSeg(); inp.value = ''; renderExp(); alert('Backup restored.'); } catch (err) { inp.value = ''; alert('That is not a valid backup file.'); } }; r.readAsText(f); };
  $('reset').onclick = function () { var nm = M === 'dp' ? 'Dippings' : M === 'cv' ? 'Culverts' : 'Cut / Fill'; if (confirm('Clear all ' + nm + ' readings, design and settings? The other jobs are kept. A safety copy is kept, so you can undo.')) { snapshotPrev('clear'); var th = S.theme; ST[M] = M === 'cv' ? newCvState() : newState(); S = ST[M]; S.theme = th; save(); fillSetup(); recalc(); layerSeg(); show(M === 'cv' ? 'cvc' : 'setup'); } };
  $('undoPrev').onclick = undoPrev;
  ['width', 'length', 'bulking', 'truck'].forEach(function (k) { $(k).onchange = renderRes; });
}
window.__lb = { get S() { return S; }, calc: function () { recalc(); return R; }, csvText: csvText, addReadings: addReadings, buildExcel: buildExcel };
init();
