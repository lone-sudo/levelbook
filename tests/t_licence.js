/* Tests for the Level Book licence gate (functions/_lib.js). Run: node tests/t_licence.js  (Node 18 or newer) */
const fs = require('fs'), os = require('os'), path = require('path'), { pathToFileURL } = require('url');
let f = 0, n = 0; const T = (name, a, b) => { n++; if (a !== b) { f++; console.log('FAIL', name, '\n   got ', JSON.stringify(a), '\n   want', JSON.stringify(b)); } };

(async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lb-')), src = path.join(__dirname, '..', 'functions');
  fs.writeFileSync(path.join(dir, '_admin_page.mjs'), fs.readFileSync(path.join(src, '_admin_page.js'), 'utf8'));
  fs.writeFileSync(path.join(dir, '_lib.mjs'), fs.readFileSync(path.join(src, '_lib.js'), 'utf8').replace("'./_admin_page.js'", "'./_admin_page.mjs'"));
  const L = await import(pathToFileURL(path.join(dir, '_lib.mjs')).href);

  class KV { constructor() { this.m = new Map(); } async get(k, o) { const v = this.m.get(k); if (v === undefined) return null; const t = typeof o === 'string' ? o : (o && o.type) || 'text'; return t === 'json' ? JSON.parse(v) : v; } async put(k, v) { this.m.set(k, String(v)); } async delete(k) { this.m.delete(k); } async list(o) { const p = (o && o.prefix) || ''; return { keys: [...this.m.keys()].filter((k) => k.indexOf(p) === 0).map((name) => ({ name })) }; } }
  const kv = new KV(), HOST = 'https://levelbook-x.pages.dev', PW = 'secret-pw';
  const APP = '<!doctype html><html><head><title>Level book</title></head><body>THE APP</body></html>';
  const ctx = (p, o) => { o = o || {}; const h = new Headers(o.headers || {}); return { request: new Request(HOST + p, { method: o.method || 'GET', headers: h, body: o.body }), env: Object.assign({ LB_KV: kv, ADMIN_PASSWORD: PW }, o.env || {}), next: async () => new Response(APP, { headers: { 'Content-Type': 'text/html' } }) }; };
  const auth = { Authorization: 'Basic ' + Buffer.from('admin:' + PW).toString('base64') };
  const adminPost = (p, body) => L.gate(ctx('/admin/api/' + p, { method: 'POST', headers: Object.assign({ 'Content-Type': 'application/json', 'X-LB': '1' }, auth), body: JSON.stringify(body) }));
  const adminGet = (p) => L.gate(ctx('/admin/api/' + p, { headers: auth }));
  const phone = (ua, cc) => ({ 'User-Agent': ua, 'CF-IPCountry': cc || 'KE' });
  const ANDROID = 'Mozilla/5.0 (Linux; Android 13; Redmi) AppleWebKit/537.36 Chrome/120 Mobile Safari/537.36';
  const cookieOf = (r) => { const c = r.headers.get('Set-Cookie') || ''; return c.split(';')[0]; };

  // ---- set-up problems fail closed ----
  T('no KV binding: closed', (await L.gate(ctx('/', { env: { LB_KV: null } }))).status, 503);
  T('no admin password: closed', (await L.gate(ctx('/admin', { env: { ADMIN_PASSWORD: '' } }))).status, 503);

  // ---- admin protection ----
  T('admin needs sign-in', (await L.gate(ctx('/admin'))).status, 401);
  T('sign-in prompt', /Basic/.test((await L.gate(ctx('/admin'))).headers.get('WWW-Authenticate')), true);
  T('wrong password', (await L.gate(ctx('/admin', { headers: { Authorization: 'Basic ' + Buffer.from('admin:nope').toString('base64') } }))).status, 401);
  T('wrong user', (await L.gate(ctx('/admin', { headers: { Authorization: 'Basic ' + Buffer.from('root:' + PW).toString('base64') } }))).status, 401);
  T('garbage header', (await L.gate(ctx('/admin', { headers: { Authorization: 'Basic %%%' } }))).status, 401);
  const ap = await L.gate(ctx('/admin', { headers: auth })); T('admin page', ap.status, 200); T('admin page text', /Level Book: people/.test(await ap.text()), true);
  T('admin api needs sign-in', (await L.gate(ctx('/admin/api/people'))).status, 401);
  T('create needs the X-LB header', (await L.gate(ctx('/admin/api/people', { method: 'POST', headers: Object.assign({ 'Content-Type': 'application/json' }, auth), body: '{"name":"x"}' }))).status, 400);
  T('create needs json', (await L.gate(ctx('/admin/api/people', { method: 'POST', headers: Object.assign({ 'Content-Type': 'text/plain', 'X-LB': '1' }, auth), body: '{"name":"x"}' }))).status, 400);
  T('a name is required', (await adminPost('people', { name: '  ' })).status, 400);

  // ---- create a person ----
  const made = await (await adminPost('people', { name: 'John Mwangi', max: 1 })).json();
  T('code is 16 chars', /^[A-HJKMNP-TV-Z2-9]{16}$/.test(made.code), true); T('first serial', made.serial, 'LB-001'); T('name kept', made.name, 'John Mwangi');
  const made2 = await (await adminPost('people', { name: 'Mary', max: 2 })).json(); T('second serial', made2.serial, 'LB-002'); T('codes differ', made.code !== made2.code, true);
  let people = await (await adminGet('people')).json(); T('two people listed', people.length, 2); T('not set up yet', people[0].devices.length, 0);
  T('the code is not shown in a name field', JSON.stringify(people[0]).indexOf('"id"') < 0, true);

  // ---- viewing the link must NOT activate it (chat apps open links to make previews) ----
  const link = '/a/' + made.code;
  for (let i = 0; i < 3; i++) { const g = await L.gate(ctx(link, { headers: phone('WhatsApp/2.23 preview') })); T('link page shows', g.status, 200); }
  T('HEAD does not activate', (await L.gate(ctx(link, { method: 'HEAD' }))).status, 200);
  const gp = await L.gate(ctx(link, { headers: phone(ANDROID) })), gtxt = await gp.text(); T('link page greets by name', /John Mwangi/.test(gtxt), true); T('link page has the button', /Set up this phone/.test(gtxt), true);
  people = await (await adminGet('people')).json(); T('still not activated after 4 views', people[0].devices.length, 0);
  T('lower case link works', (await L.gate(ctx('/a/' + made.code.toLowerCase(), { headers: phone(ANDROID) }))).status, 200);

  // ---- activation ----
  const act = await L.gate(ctx(link, { method: 'POST', headers: phone(ANDROID, 'KE') })); T('activation redirects', act.status, 303); T('to the app', act.headers.get('Location'), '/');
  const sc = act.headers.get('Set-Cookie'); T('cookie name and value', /^lb=[A-Z0-9]{16}\.[0-9a-f]{32};/.test(sc), true); T('cookie is HttpOnly', /HttpOnly/.test(sc), true); T('cookie is Secure', /Secure/.test(sc), true); T('cookie is SameSite', /SameSite=Lax/.test(sc), true); T('cookie lasts long', /Max-Age=34560000/.test(sc), true);
  const johnCookie = cookieOf(act); people = await (await adminGet('people')).json(); T('one phone now', people[0].devices.length, 1); T('phone type recorded', people[0].devices[0].ua, 'Android Chrome (phone)'); T('country recorded', people[0].devices[0].country, 'KE');

  // ---- the gate ----
  const app = await L.gate(ctx('/', { headers: { Cookie: johnCookie } })), html = await app.text();
  T('activated phone gets the app', app.status, 200); T('app is personalised', /window\.__LICENSEE=\{"name":"John Mwangi","serial":"LB-001"\}/.test(html), true); T('app text is intact', /THE APP/.test(html), true); T('app is not cached by shared caches', app.headers.get('Cache-Control'), 'private, no-cache');
  T('index.html path works', (await L.gate(ctx('/index.html', { headers: { Cookie: johnCookie } }))).status, 200);
  const asset = await L.gate(ctx('/tests/culvert.js', { headers: { Cookie: johnCookie } })); T('other files are served to the owner of a valid cookie', asset.status, 200);
  const nolink = await L.gate(ctx('/', { headers: phone('Mozilla/5.0 (iPhone) Mobile Safari', 'UG') })); T('no cookie: locked', nolink.status, 403); T('locked page says private', /Level Book is private/.test(await nolink.text()), true);
  T('no cookie, other file: refused', (await L.gate(ctx('/index.js'))).status, 403); T('no cookie, repo files refused', (await L.gate(ctx('/update_github.ps1'))).status, 403);
  for (const pth of ['/sw.js', '/manifest.webmanifest', '/icon-192.png', '/icon-512.png']) T('public file needs no cookie: ' + pth, (await L.gate(ctx(pth))).status, 200);
  T('a bot is not logged', (await L.gate(ctx('/', { headers: { 'User-Agent': 'WhatsApp/2.23 preview bot' } }))).status, 403);
  let log = await (await adminGet('log')).json(); T('opening without a link is logged', log.some((e) => e.type === 'locked' && e.country === 'UG'), true); T('bots are not in the log', log.some((e) => /bot/i.test(e.ua)), false);
  await L.gate(ctx('/', { headers: phone('Mozilla/5.0 (iPhone) Mobile Safari', 'UG') })); log = await (await adminGet('log')).json(); const lk = log.filter((e) => e.type === 'locked' && e.country === 'UG'); T('repeats are merged, not piled up', lk.length, 1); T('with a count', lk[0].n, 2);
  for (const bad of ['lb=garbage', 'lb=' + made.code + '.' + '0'.repeat(32), 'lb=ZZZZZZZZZZZZZZZZ.' + johnCookie.split('.')[1], 'lb=' + made.code, 'lb=.', 'other=1']) T('bad cookie refused: ' + bad.slice(0, 22), (await L.gate(ctx('/', { headers: { Cookie: bad } }))).status, 403);

  // ---- sharing: the same link on another phone ----
  const friend = await L.gate(ctx(link, { method: 'POST', headers: phone('Mozilla/5.0 (Windows NT 10.0) Chrome/120', 'US') })); T('another phone is refused', friend.status, 403); T('says already used', /already been used on another phone/.test(await friend.text()), true); T('no cookie given to the friend', friend.headers.get('Set-Cookie'), null);
  log = await (await adminGet('log')).json(); const ex = log.find((e) => e.type === 'extra-activation'); T('attempt is logged', !!ex, true); T('with whose link it was', ex.serial + '/' + ex.name, 'LB-001/John Mwangi'); T('with the country', ex.country, 'US'); T('and the device type', ex.ua, 'Windows Chrome');
  T('the owner is not affected', (await L.gate(ctx('/', { headers: { Cookie: johnCookie } }))).status, 200);
  const again = await L.gate(ctx(link, { method: 'POST', headers: Object.assign(phone(ANDROID), { Cookie: johnCookie }) })); T('same phone can re-tap', again.status, 303); T('same device id kept', cookieOf(again), johnCookie);
  people = await (await adminGet('people')).json(); T('still one phone', people[0].devices.length, 1);
  T('a copy of the page opened elsewhere has no cookie', (await L.gate(ctx('/', {}))).status, 403);

  // ---- ping ----
  const pg = await L.gate(ctx('/api/ping?v=v12', { headers: Object.assign(phone(ANDROID), { Cookie: johnCookie }) })), pj = await pg.json(); T('ping ok', pj.ok, true); T('ping gives the name', pj.name, 'John Mwangi'); T('ping gives the serial', pj.serial, 'LB-001');
  people = await (await adminGet('people')).json(); T('version recorded', people[0].devices[0].ver, 'v12');
  T('ping without cookie', (await (await L.gate(ctx('/api/ping'))).json()).reason, 'unknown'); T('ping refused status', (await L.gate(ctx('/api/ping'))).status, 403);

  // ---- switching someone off and on ----
  await adminPost('revoke', { code: made.code, revoked: true });
  const pr = await L.gate(ctx('/api/ping?v=v12', { headers: { Cookie: johnCookie } })); T('ping says revoked at once', (await pr.json()).reason, 'revoked'); T('revoked status', pr.status, 403);
  const rg = await L.gate(ctx('/', { headers: { Cookie: johnCookie } })); T('gate shows switched-off page', rg.status, 403); T('says switched off', /switched off/.test(await rg.text()), true);
  T('their link page says switched off', /switched off/.test(await (await L.gate(ctx(link))).text()), true); T('their link cannot activate', (await L.gate(ctx(link, { method: 'POST' }))).status, 403);
  await adminPost('revoke', { code: made.code, revoked: false }); T('switched back on', (await L.gate(ctx('/', { headers: { Cookie: johnCookie } }))).status, 200);
  const ping2 = await L.gate(ctx('/api/ping?v=v12', { headers: { Cookie: johnCookie } })); T('and ping ok again', (await ping2.json()).ok, true);

  // ---- a stale ping must not undo a revoke made in the meantime ----
  const before = await L.gate(ctx('/api/ping?v=v13', { headers: { Cookie: johnCookie } })); await before.json(); await adminPost('revoke', { code: made.code, revoked: true });
  await L.gate(ctx('/api/ping?v=v14', { headers: { Cookie: johnCookie } })); people = await (await adminGet('people')).json(); T('revoke survives pings', people[0].revoked, true); await adminPost('revoke', { code: made.code, revoked: false });

  // ---- reset and replace a phone ----
  await adminPost('reset', { code: made.code }); T('old phone stops after a reset', (await L.gate(ctx('/', { headers: { Cookie: johnCookie } }))).status, 403);
  const re = await L.gate(ctx(link, { method: 'POST', headers: phone('Mozilla/5.0 (Linux; Android 14) Chrome/121 Mobile', 'KE') })); T('new phone can activate', re.status, 303); const newCookie = cookieOf(re); T('new phone works', (await L.gate(ctx('/', { headers: { Cookie: newCookie } }))).status, 200); T('new cookie differs', newCookie !== johnCookie, true);

  // ---- two phones allowed ----
  const l2 = '/a/' + made2.code; const m1 = await L.gate(ctx(l2, { method: 'POST' })), m2 = await L.gate(ctx(l2, { method: 'POST' })), m3 = await L.gate(ctx(l2, { method: 'POST' }));
  T('phone 1 of 2', m1.status, 303); T('phone 2 of 2', m2.status, 303); T('phone 3 refused', m3.status, 403); T('two different cookies', cookieOf(m1) !== cookieOf(m2), true);
  await adminPost('limit', { code: made2.code, max: 3 }); T('limit raised', (await L.gate(ctx(l2, { method: 'POST' }))).status, 303); await adminPost('limit', { code: made2.code, max: 99 }); people = await (await adminGet('people')).json(); T('limit capped at 3', people[1].max, 3);

  // ---- delete ----
  await adminPost('delete', { code: made2.code }); T('deleted person cannot enter', (await L.gate(ctx('/', { headers: { Cookie: cookieOf(m1) } }))).status, 403); T('deleted link invalid', (await L.gate(ctx(l2))).status, 404); people = await (await adminGet('people')).json(); T('one person left', people.length, 1);
  T('unknown admin action', (await adminPost('nothing', { code: made.code })).status, 404); T('unknown person', (await adminPost('revoke', { code: 'NOSUCHCODE12345', revoked: true })).status, 404);

  // ---- bad input ----
  for (const bad of ['/a/short', '/a/' + 'A'.repeat(40), '/a/%00%00', '/a/<script>']) T('bad link ' + bad.slice(0, 20), (await L.gate(ctx(bad))).status, 404);
  T('unknown well-formed code, POST', (await L.gate(ctx('/a/AAAAAAAAAAAAAAAA', { method: 'POST' }))).status, 404); log = await (await adminGet('log')).json(); T('unknown code attempt logged', log.some((e) => e.type === 'bad-code'), true);
  T('DELETE method on a link', (await L.gate(ctx(link, { method: 'DELETE' }))).status, 405);

  // ---- names cannot inject code ----
  const evil = await (await adminPost('people', { name: '</script><img src=x onerror=alert(1)>', max: 1 })).json(); const ev = await L.gate(ctx('/a/' + evil.code)); const evHtml = await ev.text();
  T('link page escapes the name', evHtml.indexOf('<img src=x') < 0 && /&lt;img/.test(evHtml), true);
  const ec = cookieOf(await L.gate(ctx('/a/' + evil.code, { method: 'POST' }))); const eapp = await (await L.gate(ctx('/', { headers: { Cookie: ec } }))).text(); T('app injection is escaped', eapp.indexOf('</script><img') < 0 && /\\u003c/.test(eapp), true);
  T('personalize only touches the first head', L.personalize('<head>a</head><p><head></p>', { name: 'N', serial: 'S' }).split('__LICENSEE').length, 2);

  // ---- log stays small ----
  for (let i = 0; i < 130; i++) await L.logEvent(ctx('/'), 'activated', { code: 'C' + i }); log = await (await adminGet('log')).json(); T('log capped at 100', log.length, 100); T('newest first', log[0].t >= log[99].t, true);

  // ---- small helpers ----
  T('safeEqual same', L.safeEqual('abc', 'abc'), true); T('safeEqual different', L.safeEqual('abc', 'abd'), false); T('safeEqual different length', L.safeEqual('abc', 'abcd'), false); T('safeEqual empty', L.safeEqual('', ''), true);
  T('cookie parse', L.parseCookie('a=1; lb=XYZ.123; b=2', 'lb'), 'XYZ.123'); T('cookie missing', L.parseCookie('a=1', 'lb'), null); T('cookie empty header', L.parseCookie('', 'lb'), null);
  T('uaShort iPhone', L.uaShort('Mozilla/5.0 (iPhone; CPU iPhone OS 17) Mobile Safari/604'), 'iPhone Safari (phone)'); T('uaShort empty', L.uaShort(''), 'unknown browser');
  T('codes are unique', new Set(Array.from({ length: 500 }, () => L.newCode())).size, 500); T('device ids are 32 hex', /^[0-9a-f]{32}$/.test(L.newDevice()), true);

  console.log(n + ' checks, failures ' + f); process.exit(f ? 1 : 0);
})().catch((e) => { console.log('TEST CRASHED', e); process.exit(1); });
