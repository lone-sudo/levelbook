/* A small local copy of the Cloudflare gate, for trying the licence flow on your own computer or in tests.
   Run:  node tests/dev_server.js        then open http://localhost:8787/admin  (user admin, password test)
   It uses an in-memory store, so everything resets when you stop it. */
const http = require('http'), fs = require('fs'), os = require('os'), path = require('path'), { pathToFileURL } = require('url');
async function load() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lbdev-')), src = path.join(__dirname, '..', 'functions');
  fs.writeFileSync(path.join(dir, '_admin_page.mjs'), fs.readFileSync(path.join(src, '_admin_page.js'), 'utf8'));
  fs.writeFileSync(path.join(dir, '_lib.mjs'), fs.readFileSync(path.join(src, '_lib.js'), 'utf8').replace("'./_admin_page.js'", "'./_admin_page.mjs'"));
  return import(pathToFileURL(path.join(dir, '_lib.mjs')).href);
}
class KV { constructor() { this.m = new Map(); } async get(k, o) { const v = this.m.get(k); if (v === undefined) return null; const t = typeof o === 'string' ? o : (o && o.type) || 'text'; return t === 'json' ? JSON.parse(v) : v; } async put(k, v) { this.m.set(k, String(v)); } async delete(k) { this.m.delete(k); } async list(o) { const p = (o && o.prefix) || ''; return { keys: [...this.m.keys()].filter((k) => k.indexOf(p) === 0).map((name) => ({ name })) }; } }
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.webmanifest': 'application/manifest+json', '.txt': 'text/plain', '.ps1': 'text/plain' };
async function start(port, root, opts) {
  opts = opts || {}; const L = await load(), kv = opts.kv || new KV(), env = { LB_KV: kv, ADMIN_PASSWORD: opts.password || 'test' };
  const server = http.createServer(async (req, res) => {
    try {
      const chunks = []; for await (const c of req) chunks.push(c); const body = chunks.length ? Buffer.concat(chunks) : undefined;
      const headers = new Headers(); for (const [k, v] of Object.entries(req.headers)) headers.set(k, v); headers.set('CF-IPCountry', headers.get('x-test-country') || 'KE');
      const request = new Request('http://' + req.headers.host + req.url, { method: req.method, headers, body: ['GET', 'HEAD'].includes(req.method) ? undefined : body });
      const next = async () => { let p = new URL(request.url).pathname; if (p === '/') p = '/index.html'; const f = path.join(root, path.normalize(p)); if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) return new Response('Not found', { status: 404 }); return new Response(fs.readFileSync(f), { headers: { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' } }); };
      const r = await L.gate({ request, env, next });
      const out = {}; r.headers.forEach((v, k) => { out[k] = v; }); const sc = r.headers.get('Set-Cookie'); if (sc) out['set-cookie'] = [sc];
      res.writeHead(r.status, out); res.end(Buffer.from(await r.arrayBuffer()));
    } catch (e) { res.writeHead(500); res.end(String(e && e.stack || e)); }
  });
  await new Promise((ok) => server.listen(port, ok)); return { server, kv, env, url: 'http://localhost:' + port };
}
module.exports = { start, KV };
if (require.main === module) start(8787, path.join(__dirname, '..')).then((s) => console.log('Local gate running at ' + s.url + '/admin  (user: admin, password: test)'));
