/* Level Book: personal activation links, checked by Cloudflare Pages Functions.
   Everything lives in this one file so it can be tested in Node. Storage is one Workers KV namespace bound as LB_KV.
   Secrets: ADMIN_PASSWORD (environment variable). Nothing else to configure. */
import { ADMIN_HTML } from './_admin_page.js';

const COOKIE = 'lb', DAY = 86400000, HOUR = 3600000, MAXLOG = 100;
const CODE_ALPHA = 'ABCDEFGHJKMNPQRSTVWXYZ23456789';          // no 0/O/1/I/L: easy to read out loud
const PUBLIC_FILES = new Set(['/manifest.webmanifest', '/icon-192.png', '/icon-512.png', '/sw.js']);   // nothing secret; the browser asks for these without the cookie

export function rnd(n, alphabet) { const b = new Uint8Array(n); crypto.getRandomValues(b); let s = ''; for (const x of b) s += alphabet[x % alphabet.length]; return s; }
export const newCode = () => rnd(16, CODE_ALPHA);                 // about 78 bits
export const newDevice = () => rnd(32, '0123456789abcdef');       // 128 bits, only ever sent to the phone that was activated
export function safeEqual(a, b) { a = String(a); b = String(b); let d = a.length ^ b.length; const n = Math.max(a.length, b.length); for (let i = 0; i < n; i++) d |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0); return d === 0; }
export function parseCookie(h, name) { for (const part of (h || '').split(';')) { const i = part.indexOf('='); if (i > 0 && part.slice(0, i).trim() === name) return part.slice(i + 1).trim(); } return null; }
const setCookie = (v) => COOKIE + '=' + v + '; Path=/; Max-Age=34560000; Secure; HttpOnly; SameSite=Lax';
const esc = (s) => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const getP = (kv, code, ttl) => kv.get('p:' + code, ttl ? { type: 'json', cacheTtl: ttl } : { type: 'json' });
const putP = (kv, code, rec) => kv.put('p:' + code, JSON.stringify(rec));
const json = (o, status) => new Response(JSON.stringify(o), { status: status || 200, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
const BOT = /bot|crawl|spider|preview|facebookexternalhit|whatsapp|telegram|slack|curl|wget|python|monitor|headless/i;

export function uaShort(ua) {
  ua = String(ua || ''); const os = /Android/.test(ua) ? 'Android' : /iPhone|iPad|iPod/.test(ua) ? 'iPhone' : /Windows/.test(ua) ? 'Windows' : /Mac OS/.test(ua) ? 'Mac' : /Linux/.test(ua) ? 'Linux' : 'unknown';
  const br = /Edg\//.test(ua) ? 'Edge' : /Firefox\//.test(ua) ? 'Firefox' : /Chrome\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : 'browser'; return os + ' ' + br + (/Mobile/.test(ua) ? ' (phone)' : '');
}

/* the private page shown to anyone without a valid personal link */
function page(title, body, status) {
  const html = '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>Level Book</title>' +
    '<style>body{font:17px/1.5 system-ui,sans-serif;margin:0;padding:28px 20px;max-width:460px;margin:auto;color:#1a1a1a;background:#f5f4ef}h1{font-size:22px;margin:0 0 12px}.b{display:block;width:100%;margin-top:18px;padding:15px;font-size:18px;font-weight:700;border:0;background:#b4530a;color:#fff;border-radius:8px}p{margin:10px 0}.s{color:#666;font-size:14px}</style></head><body><h1>' + esc(title) + '</h1>' + body + '</body></html>';
  return new Response(html, { status: status || 200, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } });
}

/* a short, merged log of the things you want to know about (kept to the last 100) */
export async function logEvent(ctx, type, info) {
  try {
    const kv = ctx.env.LB_KV, h = ctx.request.headers, now = Date.now();
    const e = Object.assign({ t: now, type, country: h.get('CF-IPCountry') || '', ua: uaShort(h.get('User-Agent')) }, info || {});
    const arr = (await kv.get('meta:log', { type: 'json' })) || [], k = [type, e.code || '', e.country, e.ua].join('|');
    const prev = (type === 'locked' || type === 'bad-code') ? arr.find((x) => x.k === k && now - x.t < 12 * HOUR) : null;
    if (prev) { prev.n = (prev.n || 1) + 1; prev.t = now; } else arr.unshift(Object.assign({ k, n: 1 }, e));
    arr.sort((a, b) => b.t - a.t);
    await kv.put('meta:log', JSON.stringify(arr.slice(0, MAXLOG)));
  } catch (_) { /* logging must never stop the app */ }
}

/* who is this phone? (a cookie holding code.deviceId; the deviceId is a random secret stored in KV) */
export async function identify(ctx, fresh) {
  const kv = ctx.env.LB_KV; const raw = parseCookie(ctx.request.headers.get('Cookie'), COOKIE); if (!raw) return null;
  const i = raw.indexOf('.'); if (i < 1) return null; const code = raw.slice(0, i), dev = raw.slice(i + 1);
  const rec = await getP(kv, code, fresh ? 0 : 60); if (!rec) return null;
  const d = (rec.devices || []).find((x) => safeEqual(x.id, dev)); if (!d) return null;
  return { code, rec, dev: d, revoked: !!rec.revoked };
}

export function personalize(html, rec) {
  const lic = JSON.stringify({ name: rec.name, serial: rec.serial }).replace(/</g, '\\u003c');
  return html.replace('<head>', function () { return '<head><script>window.__LICENSEE=' + lic + ';</script>'; });
}

/* ---------------- the gate ---------------- */
export async function gate(ctx) {
  const url = new URL(ctx.request.url), p = url.pathname;
  if (!ctx.env.LB_KV) return page('Level Book is not set up yet', '<p>The storage space (LB_KV) has not been added to this site. See CLOUDFLARE_SETUP.txt.</p>', 503);
  if (p === '/admin' || p.indexOf('/admin/') === 0) return adminRoute(ctx, url);
  if (p.indexOf('/a/') === 0) return activationRoute(ctx, url);
  if (p === '/api/ping') return pingRoute(ctx, url);
  if (PUBLIC_FILES.has(p)) { const r = await ctx.next(); const h = new Headers(r.headers); h.set('Cache-Control', 'no-cache'); return new Response(r.body, { status: r.status, headers: h }); }
  const who = await identify(ctx, false);
  if (!who || who.revoked) {
    const nav = p === '/' || p === '/index.html';
    if (nav && !BOT.test(ctx.request.headers.get('User-Agent') || '')) await logEvent(ctx, who ? 'revoked-open' : 'locked', who ? { code: who.code, serial: who.rec.serial } : {});
    if (!nav) return new Response('Private', { status: 403, headers: { 'Cache-Control': 'no-store' } });
    return who ? page('This copy has been switched off', '<p>Please contact the person who gave you Level Book.</p>', 403)
      : page('Level Book is private', '<p>Open the personal link you were sent to set it up on this phone.</p><p class="s">If you do not have one, ask the person who owns Level Book.</p>', 403);
  }
  const res = await ctx.next(), h = new Headers(res.headers); h.set('Cache-Control', 'private, no-cache');
  if ((p === '/' || p === '/index.html') && res.status === 200 && /text\/html/.test(h.get('Content-Type') || '')) {
    h.delete('Content-Length'); h.delete('ETag'); return new Response(personalize(await res.text(), who.rec), { status: 200, headers: h });
  }
  return new Response(res.body, { status: res.status, headers: h });
}

/* ---------------- activation: /a/CODE ---------------- */
async function activationRoute(ctx, url) {
  const kv = ctx.env.LB_KV, req = ctx.request, code = decodeURIComponent(url.pathname.slice(3)).trim().toUpperCase();
  if (!/^[A-Z0-9]{8,32}$/.test(code)) return page('This link is not valid', '<p>Check that you opened the whole link.</p>', 404);
  const rec = await getP(kv, code);
  if (req.method === 'GET' || req.method === 'HEAD') {   // viewing the link never activates it: chat apps fetch links to make previews
    if (!rec) return page('This link is not valid', '<p>Check that you opened the whole link, or ask for a new one.</p>', 404);
    if (rec.revoked) return page('This link has been switched off', '<p>Please contact the person who gave it to you.</p>', 403);
    const raw = parseCookie(req.headers.get('Cookie'), COOKIE), mine = raw && raw.indexOf(code + '.') === 0 && (rec.devices || []).some((d) => safeEqual(d.id, raw.slice(code.length + 1)));
    return page('Level Book', '<p>Hello <b>' + esc(rec.name) + '</b>.</p>' + (mine ? '<p>This phone is already set up.</p><a class="b" style="text-decoration:none;text-align:center;box-sizing:border-box" href="/">Open Level Book</a>'
      : '<p>Tap the button to set up Level Book on <b>this phone</b>. The link then belongs to this phone only.</p><form method="post"><button class="b" type="submit">Set up this phone</button></form>') + '<p class="s">Serial ' + esc(rec.serial) + '</p>');
  }
  if (req.method !== 'POST') return new Response('Method not allowed', { status: 405 });
  if (!rec) { await logEvent(ctx, 'bad-code', { code: code.slice(0, 4) + '...' }); return page('This link is not valid', '<p>Check that you opened the whole link, or ask for a new one.</p>', 404); }
  if (rec.revoked) { await logEvent(ctx, 'revoked-activation', { code, serial: rec.serial, name: rec.name }); return page('This link has been switched off', '<p>Please contact the person who gave it to you.</p>', 403); }
  const raw = parseCookie(req.headers.get('Cookie'), COOKIE), devId = raw && raw.indexOf(code + '.') === 0 ? raw.slice(code.length + 1) : null;
  rec.devices = rec.devices || [];
  let mineDev = devId ? rec.devices.find((d) => safeEqual(d.id, devId)) : null;
  if (!mineDev) {
    if (rec.devices.length >= (rec.max || 1)) { await logEvent(ctx, 'extra-activation', { code, serial: rec.serial, name: rec.name }); return page('Already set up on another phone', '<p>This personal link has already been used on another phone, so it cannot be used here.</p><p>If you changed phones, ask the owner to reset your link.</p>', 403); }
    const now = Date.now(); mineDev = { id: newDevice(), at: now, last: now, ver: '', ua: uaShort(req.headers.get('User-Agent')), country: req.headers.get('CF-IPCountry') || '' };
    rec.devices.push(mineDev); await putP(kv, code, rec); await logEvent(ctx, 'activated', { code, serial: rec.serial, name: rec.name });
  }
  return new Response(null, { status: 303, headers: { Location: '/', 'Set-Cookie': setCookie(code + '.' + mineDev.id), 'Cache-Control': 'no-store' } });
}

/* ---------------- the app asks: am I still allowed? ---------------- */
async function pingRoute(ctx, url) {
  const kv = ctx.env.LB_KV, who = await identify(ctx, true);
  if (!who) return json({ ok: false, reason: 'unknown' }, 403);
  if (who.revoked) return json({ ok: false, reason: 'revoked' }, 403);
  const v = (url.searchParams.get('v') || '').slice(0, 12), now = Date.now();
  if (!who.dev.last || now - who.dev.last > HOUR || (v && who.dev.ver !== v)) { who.dev.last = now; who.dev.ver = v; who.dev.country = ctx.request.headers.get('CF-IPCountry') || who.dev.country || ''; await putP(kv, who.code, who.rec); }
  return json({ ok: true, name: who.rec.name, serial: who.rec.serial });
}

/* ---------------- your admin page: /admin ---------------- */
async function adminAuth(ctx) {
  const pw = ctx.env.ADMIN_PASSWORD;
  if (!pw) return page('Set the admin password', '<p>Add the variable ADMIN_PASSWORD in Cloudflare (see CLOUDFLARE_SETUP.txt), then redeploy.</p>', 503);
  const h = ctx.request.headers.get('Authorization') || ''; let u = '', p = '';
  if (h.indexOf('Basic ') === 0) { try { const d = atob(h.slice(6)), i = d.indexOf(':'); u = d.slice(0, i); p = d.slice(i + 1); } catch (_) { /* wrong */ } }
  const a = safeEqual(u, 'admin'), b = safeEqual(p, pw);
  if (a && b) return null;
  return new Response('Sign in with the user name admin and your admin password.', { status: 401, headers: { 'WWW-Authenticate': 'Basic realm="Level Book admin", charset="UTF-8"', 'Cache-Control': 'no-store' } });
}
export async function adminRoute(ctx, url) {
  const denied = await adminAuth(ctx); if (denied) return denied;
  const kv = ctx.env.LB_KV, req = ctx.request, p = url.pathname.replace(/\/+$/, '') || '/';
  if (p === '/admin') return new Response(ADMIN_HTML, { status: 200, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } });
  if (p === '/admin/api/people' && req.method === 'GET') {
    const l = await kv.list({ prefix: 'p:' }), out = [];
    for (const k of l.keys) { const rec = await kv.get(k.name, { type: 'json' }); if (rec) out.push({ code: k.name.slice(2), name: rec.name, serial: rec.serial, max: rec.max || 1, revoked: !!rec.revoked, created: rec.created, devices: (rec.devices || []).map((d) => ({ at: d.at, last: d.last, ver: d.ver, ua: d.ua, country: d.country })) }); }
    out.sort((a, b) => (a.created || 0) - (b.created || 0)); return json(out);
  }
  if (p === '/admin/api/log' && req.method === 'GET') return json((await kv.get('meta:log', { type: 'json' })) || []);
  if (req.method !== 'POST' || req.headers.get('X-LB') !== '1' || !/application\/json/.test(req.headers.get('Content-Type') || '')) return json({ error: 'bad request' }, 400);   // blocks cross-site form posts
  let body = {}; try { body = await req.json(); } catch (_) { return json({ error: 'bad json' }, 400); }
  const code = String(body.code || '').toUpperCase();
  if (p === '/admin/api/people') {
    const name = String(body.name || '').trim().slice(0, 60); if (!name) return json({ error: 'type a name' }, 400);
    const n = (parseInt(await kv.get('meta:n'), 10) || 0) + 1; await kv.put('meta:n', String(n));
    const rec = { name, serial: 'LB-' + String(n).padStart(3, '0'), max: Math.min(3, Math.max(1, parseInt(body.max, 10) || 1)), revoked: false, created: Date.now(), devices: [] }, c = newCode();
    await putP(kv, c, rec); return json({ code: c, serial: rec.serial, name: rec.name });
  }
  const rec = code ? await getP(kv, code) : null; if (!rec) return json({ error: 'not found' }, 404);
  if (p === '/admin/api/revoke') { rec.revoked = !!body.revoked; await putP(kv, code, rec); return json({ ok: true }); }
  if (p === '/admin/api/reset') { rec.devices = []; await putP(kv, code, rec); return json({ ok: true }); }
  if (p === '/admin/api/limit') { rec.max = Math.min(3, Math.max(1, parseInt(body.max, 10) || 1)); await putP(kv, code, rec); return json({ ok: true }); }
  if (p === '/admin/api/delete') { await kv.delete('p:' + code); return json({ ok: true }); }
  return json({ error: 'unknown' }, 404);
}
