
/* Minimal .xlsx writer (no libraries): zip with stored files + SpreadsheetML. */
var CRC_T = null;
function crc32(b) { if (!CRC_T) { CRC_T = []; for (var n = 0; n < 256; n++) { var c = n; for (var k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1); CRC_T[n] = c >>> 0; } }
  var c2 = 0xFFFFFFFF; for (var i = 0; i < b.length; i++) c2 = CRC_T[(c2 ^ b[i]) & 255] ^ (c2 >>> 8); return (c2 ^ 0xFFFFFFFF) >>> 0; }
function zipStore(files) {   // files: [{name, data: Uint8Array}]
  var enc = new TextEncoder(), parts = [], central = [], off = 0;
  function w16(a, v) { a.push(v & 255, (v >> 8) & 255); } function w32(a, v) { a.push(v & 255, (v >> 8) & 255, (v >> 16) & 255, (v >>> 24) & 255); }
  files.forEach(function (f) { var nm = enc.encode(f.name), crc = crc32(f.data), h = [];
    w32(h, 0x04034b50); w16(h, 20); w16(h, 0x0800); w16(h, 0); w16(h, 0); w16(h, 0x21); w32(h, crc); w32(h, f.data.length); w32(h, f.data.length); w16(h, nm.length); w16(h, 0);
    parts.push(new Uint8Array(h), nm, f.data);
    var c = []; w32(c, 0x02014b50); w16(c, 20); w16(c, 20); w16(c, 0x0800); w16(c, 0); w16(c, 0); w16(c, 0x21); w32(c, crc); w32(c, f.data.length); w32(c, f.data.length); w16(c, nm.length); w16(c, 0); w16(c, 0); w16(c, 0); w16(c, 0); w32(c, 0); w32(c, off);
    central.push(new Uint8Array(c), nm); off += h.length + nm.length + f.data.length; });
  var csz = 0; central.forEach(function (p) { csz += p.length; });
  var e = []; w32(e, 0x06054b50); w16(e, 0); w16(e, 0); w16(e, files.length); w16(e, files.length); w32(e, csz); w32(e, off); w16(e, 0);
  var all = parts.concat(central, [new Uint8Array(e)]), tot = 0; all.forEach(function (p) { tot += p.length; });
  var out = new Uint8Array(tot), pos = 0; all.forEach(function (p) { out.set(p, pos); pos += p.length; }); return out;
}
function xesc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, ''); }
function colName(i) { var s = ''; i++; while (i > 0) { var m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; }

/* sheets: [{name, widths:[..], rows:[[cell..]], freeze:[row,col], landscape:true}]
   cell: null | string | number | {v, bold, color, fill, nf, al, italic, size, border, wrap} */
function xlsxBuild(sheets) {
  var fonts = ['<font><sz val="10"/><name val="Arial"/></font>'], fills = ['<fill><patternFill patternType="none"/></fill>', '<fill><patternFill patternType="gray125"/></fill>'],
      nfs = [], xfs = ['<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>'], reg = {};
  var borders = ['<border><left/><right/><top/><bottom/><diagonal/></border>', '<border><left style="thin"><color rgb="FFBFBFBF"/></left><right style="thin"><color rgb="FFBFBFBF"/></right><top style="thin"><color rgb="FFBFBFBF"/></top><bottom style="thin"><color rgb="FFBFBFBF"/></bottom><diagonal/></border>'];
  function idx(arr, x) { var i = arr.indexOf(x); if (i < 0) { arr.push(x); i = arr.length - 1; } return i; }
  function style(c) {
    var key = JSON.stringify([c.bold, c.italic, c.color, c.fill, c.nf, c.al, c.size, c.border, c.wrap]); if (reg[key] !== undefined) return reg[key];
    var f = '<font>' + (c.bold ? '<b/>' : '') + (c.italic ? '<i/>' : '') + '<sz val="' + (c.size || 10) + '"/>' + (c.color ? '<color rgb="FF' + c.color + '"/>' : '') + '<name val="Arial"/></font>';
    var fi = idx(fonts, f), fl = c.fill ? idx(fills, '<fill><patternFill patternType="solid"><fgColor rgb="FF' + c.fill + '"/><bgColor indexed="64"/></patternFill></fill>') : 0;
    var nf = 0; if (c.nf) { var s = '<numFmt numFmtId="@" formatCode="' + xesc(c.nf) + '"/>'; var j = nfs.indexOf(c.nf); if (j < 0) { nfs.push(c.nf); j = nfs.length - 1; } nf = 164 + j; }
    var al = (c.al || c.wrap) ? '<alignment' + (c.al ? ' horizontal="' + c.al + '"' : '') + ' vertical="center"' + (c.wrap ? ' wrapText="1"' : '') + '/>' : '';
    xfs.push('<xf numFmtId="' + nf + '" fontId="' + fi + '" fillId="' + fl + '" borderId="' + (c.border ? 1 : 0) + '" xfId="0" applyFont="1"' + (fl ? ' applyFill="1"' : '') + (nf ? ' applyNumberFormat="1"' : '') + (c.border ? ' applyBorder="1"' : '') + (al ? ' applyAlignment="1">' + al + '</xf>' : '/>'));
    reg[key] = xfs.length - 1; return reg[key];
  }
  var sheetXml = sheets.map(function (sh) {
    var rows = '', maxc = 0;
    sh.rows.forEach(function (row, r) { var cells = ''; var ht = row && row.height ? ' ht="' + row.height + '" customHeight="1"' : ''; var arr = row && row.cells ? row.cells : row;
      (arr || []).forEach(function (cell, c) { if (cell === null || cell === undefined || cell === '') return; var o = (typeof cell === 'object') ? cell : { v: cell }, ref = colName(c) + (r + 1), s = style(o); if (c + 1 > maxc) maxc = c + 1;
        if (typeof o.v === 'number' && isFinite(o.v)) cells += '<c r="' + ref + '" s="' + s + '"><v>' + o.v + '</v></c>';
        else if (o.v === null || o.v === undefined || o.v === '') cells += '<c r="' + ref + '" s="' + s + '"/>';
        else cells += '<c r="' + ref + '" s="' + s + '" t="inlineStr"><is><t xml:space="preserve">' + xesc(o.v) + '</t></is></c>'; });
      rows += '<row r="' + (r + 1) + '"' + ht + '>' + cells + '</row>'; });
    var cols = sh.widths ? '<cols>' + sh.widths.map(function (w, i) { return '<col min="' + (i + 1) + '" max="' + (i + 1) + '" width="' + w + '" customWidth="1"/>'; }).join('') + '</cols>' : '';
    var fz = sh.freeze ? '<sheetViews><sheetView workbookViewId="0" showGridLines="0"><pane' + (sh.freeze[1] ? ' xSplit="' + sh.freeze[1] + '"' : '') + ' ySplit="' + sh.freeze[0] + '" topLeftCell="' + colName(sh.freeze[1] || 0) + (sh.freeze[0] + 1) + '" activePane="' + (sh.freeze[1] ? 'bottomRight' : 'bottomLeft') + '" state="frozen"/></sheetView></sheetViews>' : '<sheetViews><sheetView workbookViewId="0" showGridLines="0"/></sheetViews>';
    var merges = sh.merges && sh.merges.length ? '<mergeCells count="' + sh.merges.length + '">' + sh.merges.map(function (m) { return '<mergeCell ref="' + m + '"/>'; }).join('') + '</mergeCells>' : '';
    return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr>' + fz + '<sheetFormatPr defaultRowHeight="14"/>' + cols + '<sheetData>' + rows + '</sheetData>' + merges + '<pageSetup orientation="' + (sh.landscape ? 'landscape' : 'portrait') + '" fitToWidth="1" fitToHeight="0"/></worksheet>';
  });
  var styles = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
    (nfs.length ? '<numFmts count="' + nfs.length + '">' + nfs.map(function (f, i) { return '<numFmt numFmtId="' + (164 + i) + '" formatCode="' + xesc(f) + '"/>'; }).join('') + '</numFmts>' : '') +
    '<fonts count="' + fonts.length + '">' + fonts.join('') + '</fonts><fills count="' + fills.length + '">' + fills.join('') + '</fills><borders count="' + borders.length + '">' + borders.join('') + '</borders>' +
    '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="' + xfs.length + '">' + xfs.join('') + '</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>';
  var enc = new TextEncoder(), files = [];
  var ct = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' +
    sheets.map(function (s, i) { return '<Override PartName="/xl/worksheets/sheet' + (i + 1) + '.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>'; }).join('') + '</Types>';
  files.push({ name: '[Content_Types].xml', data: enc.encode(ct) });
  files.push({ name: '_rels/.rels', data: enc.encode('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>') });
  files.push({ name: 'xl/workbook.xml', data: enc.encode('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>' + sheets.map(function (s, i) { return '<sheet name="' + xesc(s.name) + '" sheetId="' + (i + 1) + '" r:id="rId' + (i + 1) + '"/>'; }).join('') + '</sheets></workbook>') });
  files.push({ name: 'xl/_rels/workbook.xml.rels', data: enc.encode('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' + sheets.map(function (s, i) { return '<Relationship Id="rId' + (i + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet' + (i + 1) + '.xml"/>'; }).join('') + '<Relationship Id="rId' + (sheets.length + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>') });
  files.push({ name: 'xl/styles.xml', data: enc.encode(styles) });
  sheetXml.forEach(function (x, i) { files.push({ name: 'xl/worksheets/sheet' + (i + 1) + '.xml', data: enc.encode(x) }); });
  return zipStore(files);
}
if (false) module.exports = { xlsxBuild: xlsxBuild };

