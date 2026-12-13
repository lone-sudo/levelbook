/* The admin page (served at /admin after the password). Plain HTML and JavaScript, no outside files. */
export const ADMIN_HTML = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>Level Book: people</title>
<style>
body{font:16px/1.45 system-ui,sans-serif;margin:0;padding:16px;max-width:720px;margin:auto;background:#f5f4ef;color:#1a1a1a}
h1{font-size:21px;margin:0 0 4px}h2{font-size:16px;margin:22px 0 8px}.s{color:#666;font-size:13px}
input,select{font:inherit;padding:10px;border:1px solid #bbb;border-radius:8px;background:#fff;width:100%;box-sizing:border-box}
button{font:inherit;padding:9px 12px;border:1px solid #bbb;border-radius:8px;background:#fff;margin:4px 4px 0 0}
button.p{background:#b4530a;color:#fff;border:0;font-weight:700;width:100%;padding:13px;margin-top:10px}
.card{background:#fff;border:1px solid #ddd;border-radius:10px;padding:12px;margin:10px 0}.row{display:grid;grid-template-columns:1fr 90px;gap:8px}
.tag{display:inline-block;padding:2px 8px;border-radius:10px;font-size:12px;font-weight:700}.ok{background:#d6efd6}.wait{background:#ffe9b3}.off{background:#f5c6c6}
.box{background:#eaf2fb;border:1px solid #9bbbe0;border-radius:8px;padding:10px;word-break:break-all;margin-top:10px}
table{border-collapse:collapse;width:100%;font-size:13px}td,th{border-bottom:1px solid #ddd;padding:5px 4px;text-align:left;vertical-align:top}
</style></head><body>
<h1>Level Book: people</h1><div class="s">Only people with their own link can open the app. Each link works on the number of phones you allow.</div>
<h2>1. Add a person</h2>
<div class="card"><div class="row"><input id="nm" placeholder="Name, for example John Mwangi" maxlength="60"><select id="mx"><option value="1">1 phone</option><option value="2">2 phones</option><option value="3">3 phones</option></select></div>
<button class="p" id="add">Create their personal link</button><div id="made"></div></div>
<h2>2. People and phones</h2><div id="list" class="s">Loading...</div>
<h2>3. Things to look at</h2><div class="s">Refused links, people opening the app without a link, and new activations. The latest first.</div><div id="log" class="card s">Loading...</div>
<script>
function esc(s){return String(s==null?'':s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');}
function api(path,body){var o=body===undefined?{}:{method:'POST',headers:{'Content-Type':'application/json','X-LB':'1'},body:JSON.stringify(body)};return fetch('/admin/api/'+path,o).then(function(r){return r.json();});}
function link(c){return location.origin+'/a/'+c;}
function ago(t){if(!t)return 'never';var m=Math.round((Date.now()-t)/60000);if(m<2)return 'just now';if(m<90)return m+' min ago';var h=Math.round(m/60);if(h<36)return h+' h ago';return Math.round(h/24)+' days ago';}
function when(t){return new Date(t).toLocaleString();}
function wa(name,c){var msg='Hello '+name+'. Open this link on your phone and tap the button to set up Level Book. It works on your phone only, so please do not forward it: '+link(c);return 'https://wa.me/?text='+encodeURIComponent(msg);}
function copy(c){var t=link(c);if(navigator.clipboard){navigator.clipboard.writeText(t).then(function(){alert('Link copied');});}else{prompt('Copy this link',t);}}
function shown(name,c,serial){document.getElementById('made').innerHTML='<div class="box"><b>'+esc(name)+'</b> ('+esc(serial)+')<br>'+esc(link(c))+'<br><button onclick="copy(\\''+c+'\\')">Copy link</button> <a href="'+wa(name,c)+'" target="_blank"><button>Send by WhatsApp</button></a></div>';}
var PEOPLE=[];
function load(){api('people').then(function(p){PEOPLE=p;draw();});api('log').then(drawLog);}
function draw(){var h='';if(!PEOPLE.length)h='<div class="card s">Nobody yet. Add the first person above.</div>';
PEOPLE.forEach(function(p,i){var n=p.devices.length,st=p.revoked?'<span class="tag off">Switched off</span>':n?'<span class="tag ok">Active</span>':'<span class="tag wait">Not set up yet</span>';
var last=0,ver='';p.devices.forEach(function(d){if((d.last||0)>=last){last=d.last||0;ver=d.ver||'';}});
h+='<div class="card"><b>'+esc(p.name)+'</b> <span class="s">'+esc(p.serial)+'</span> '+st+'<div class="s">Phones: '+n+' of '+p.max+' &middot; Last seen: '+ago(last)+(ver?' &middot; Version '+esc(ver):'')+'</div>';
p.devices.forEach(function(d){h+='<div class="s">&bull; '+esc(d.ua||'phone')+(d.country?' ('+esc(d.country)+')':'')+', set up '+when(d.at)+'</div>';});
h+='<button onclick="copy(\\''+p.code+'\\')">Copy link</button><a href="'+wa(p.name,p.code)+'" target="_blank"><button>WhatsApp</button></a>';
h+='<button onclick="rev('+i+')">'+(p.revoked?'Switch back on':'Switch off')+'</button><button onclick="rst('+i+')">Reset phones</button><button onclick="lim('+i+')">Phones allowed</button><button onclick="del('+i+')">Delete</button></div>';});
document.getElementById('list').innerHTML=h;}
var LABEL={'activated':'Phone set up','extra-activation':'REFUSED: link used on another phone','revoked-activation':'Refused: switched-off link','bad-code':'Unknown link tried','locked':'Someone opened the app without a link','revoked-open':'Switched-off copy opened'};
function drawLog(l){if(!l.length){document.getElementById('log').innerHTML='Nothing yet.';return;}var h='<table>';l.slice(0,40).forEach(function(e){h+='<tr><td>'+when(e.t)+'</td><td>'+esc(LABEL[e.type]||e.type)+(e.n>1?' (x'+e.n+')':'')+'</td><td>'+esc((e.name?e.name+' '+e.serial+'. ':'')+(e.country?e.country+', ':'')+(e.ua||''))+'</td></tr>';});document.getElementById('log').innerHTML=h+'</table>';}
function rev(i){var p=PEOPLE[i];if(p.revoked||confirm('Switch off '+p.name+'? Their app locks the next time their phone is online.'))api('revoke',{code:p.code,revoked:!p.revoked}).then(load);}
function rst(i){var p=PEOPLE[i];if(confirm('Reset the phones of '+p.name+'? The same link can then be set up on a new phone, and the old phone stops working when it is next online.'))api('reset',{code:p.code}).then(load);}
function lim(i){var p=PEOPLE[i],v=prompt('How many phones may '+p.name+' use? (1 to 3)',p.max);if(v)api('limit',{code:p.code,max:v}).then(load);}
function del(i){var p=PEOPLE[i];if(confirm('Delete '+p.name+' for good? Their link stops working.'))api('delete',{code:p.code}).then(load);}
document.getElementById('add').onclick=function(){var n=document.getElementById('nm').value.trim();if(!n){alert('Type a name first');return;}api('people',{name:n,max:document.getElementById('mx').value}).then(function(r){if(r.error){alert(r.error);return;}document.getElementById('nm').value='';shown(r.name,r.code,r.serial);load();});};
load();
</script></body></html>`;
