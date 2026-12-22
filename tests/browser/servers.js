// Two stand-ins: (1) GitHub-Pages-like static server, (2) Cloudflare-Pages-like server running the real gate,
// including Pages' behaviour of redirecting /index.html -> / (308).
const http = require('http'), fs = require('fs'), os = require('os'), path = require('path'), { pathToFileURL } = require('url');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
function staticServer(root, port, prefix) {
  prefix = prefix || '';
  return new Promise((ok) => { const s = http.createServer((req, res) => {
    let p = decodeURIComponent(req.url.split('?')[0]); if (prefix) { if (p.indexOf(prefix) !== 0) { res.writeHead(404); return res.end('nf'); } p = p.slice(prefix.length) || '/'; }
    if (p.endsWith('/')) p += 'index.html'; const f = path.join(root, path.normalize(p));
    if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end('nf'); }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-store' }); res.end(fs.readFileSync(f));
  }); s.listen(port, () => ok({ server: s, url: 'http://localhost:' + port + prefix })); });
}
async function loadLib(libDir) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lbh-'));
  fs.writeFileSync(path.join(dir, '_admin_page.mjs'), fs.readFileSync(path.join(libDir, '_admin_page.js'), 'utf8'));
  fs.writeFileSync(path.join(dir, '_lib.mjs'), fs.readFileSync(path.join(libDir, '_lib.js'), 'utf8').replace("'./_admin_page.js'", "'./_admin_page.mjs'"));
  return import(pathToFileURL(path.join(dir, '_lib.mjs')).href);
}
class KV { constructor() { this.m = new Map(); }
  async get(k, o) { const v = this.m.get(k); if (v === undefined) return null; const t = typeof o === 'string' ? o : (o && o.type) || 'text'; return t === 'json' ? JSON.parse(v) : v; }
  async put(k, v) { this.m.set(k, String(v)); } async delete(k) { this.m.delete(k); }
  async list(o) { const pre = (o && o.prefix) || ''; return { keys: [...this.m.keys()].filter((k) => k.startsWith(pre)).map((name) => ({ name })) }; } }
async function cfServer(root, libDir, port) {
  const L = await loadLib(libDir), kv = new KV(), env = { LB_KV: kv, ADMIN_PASSWORD: 'test' };
  const server = http.createServer(async (req, res) => { try {
    const chunks = []; for await (const c of req) chunks.push(c); const body = chunks.length ? Buffer.concat(chunks) : undefined;
    const headers = new Headers(); for (const [k, v] of Object.entries(req.headers)) headers.set(k, v); headers.set('CF-IPCountry', 'KE');
    const request = new Request('http://' + req.headers.host + req.url, { method: req.method, headers, body: ['GET', 'HEAD'].includes(req.method) ? undefined : body });
    const next = async () => { let p = new URL(request.url).pathname;
      if (p === '/index.html') return new Response(null, { status: 308, headers: { Location: '/' } });   // what Cloudflare Pages does
      if (p === '/') p = '/index.html'; const f = path.join(root, path.normalize(p));
      if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) return new Response('Not found', { status: 404 });
      return new Response(fs.readFileSync(f), { headers: { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' } }); };
    const r = await L.gate({ request, env, next }); const out = {}; r.headers.forEach((v, k) => { out[k] = v; }); const sc = r.headers.get('Set-Cookie'); if (sc) out['set-cookie'] = [sc];
    res.writeHead(r.status, out); res.end(Buffer.from(await r.arrayBuffer()));
  } catch (e) { res.writeHead(500); res.end(String(e && e.stack || e)); } });
  await new Promise((ok) => server.listen(port, ok)); return { server, kv, env, L, url: 'http://localhost:' + port };
}
module.exports = { staticServer, cfServer, KV };
