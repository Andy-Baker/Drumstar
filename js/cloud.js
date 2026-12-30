"use strict";
// =========================================================================
// ONLINE-SPEICHER (#127) — Zweitschrift aller gespeicherten Einträge bei Supabase. Ohne DOM, Anzeige in js/cloud-ui.js.
// Das Handy (IndexedDB) bleibt die Arbeitskopie. Abgleich = Vergleich aller Einträge über Prüfsummen, nicht einzelne Speicher-Haken:
//   nur hier → hoch · nur online → holen · hier geändert → hoch · online neuer → holen · beides geändert → neuere Fassung gilt, die andere bleibt online als Fassung.
// Regel: Fehlt hier etwas, ist das NIE ein Löschauftrag. Online gelöscht wird nur, was über cloudDel() (Löschen-Funktionen) vorgemerkt ist,
// und auch das nur als Markierung deleted_at (die App hat am Server kein Löschrecht). Schema: supabase/migrations/.
// Während der Wiedergabe ruht der Abgleich (Handy-Last). Unveränderte Demo-Beats bleiben draußen.
// =========================================================================
const CLOUD_URL='https://xcnghkvnuhcsackchmvs.supabase.co', CLOUD_KEY='sb_publishable_0Ex7sZIamDF5uWlTk-Ig_A_msevs-P1'; // öffentlicher Schlüssel, Zugriff regelt RLS
const CLOUD_LS='mrm44_cloud', CLOUD_AUTH='mrm44_cloudAuth', CLOUD_MAXSMP=50*1048576;
const CLOUD_STORE={pattern:IDB_PATTERNS, song:IDB_SONGS, beat:IDB_BEATS, rh:IDB_BEATS, hm:IDB_BEATS, pad:IDB_BEATS, drumset:IDB_DRUMSETS, sample:IDB_SAMPLES};
// st: out (abgemeldet) · up (läuft) · ok · off (kein Netz) · wait (Wiedergabe läuft) · err (Meldung in err)
const CLOUD={ st:'out', n:0, all:0, open:0, err:'', bad:[], ready:false, busy:null, again:false, t:0, retry:0, fns:[], pulled:0 };
let cloudS=null;   // {uid, base:{'kind/id':{h,r,s}}, del:{'store/id':1}, sha:{id:[sha,größe]}, last, noPull}
let cloudA=null;   // Anmeldung {at, rt, exp, uid, email}
function cloudLoad(){
  try{ cloudS=JSON.parse(localStorage.getItem(CLOUD_LS)||'null'); }catch(e){}
  try{ cloudA=JSON.parse(localStorage.getItem(CLOUD_AUTH)||'null'); }catch(e){}
  if(!cloudS || !cloudS.base) cloudS={uid:null, base:{}, del:{}, sha:{}, last:0};
}
function cloudKeep(){ try{ localStorage.setItem(CLOUD_LS, JSON.stringify(cloudS)); }catch(e){} }
function cloudKeepA(){ try{ if(cloudA) localStorage.setItem(CLOUD_AUTH, JSON.stringify(cloudA)); else localStorage.removeItem(CLOUD_AUTH); }catch(e){} }
cloudLoad();
function cloudOn(fn){ CLOUD.fns.push(fn); }
function cloudSet(st, x){ CLOUD.st=st; Object.assign(CLOUD, x||{}); CLOUD.fns.forEach(f=>{ try{ f(st); }catch(e){ console.warn('Cloud-Anzeige', e); } }); }
const cloudIn=()=>!!cloudA;

// ---- Anfragen ----
class CloudErr extends Error{ constructor(kind, msg, status){ super(msg||kind); this.kind=kind; this.status=status||0; } } // kind: net · auth · http · pause
async function cloudFetch(path, o){
  let r; try{ r=await fetch(CLOUD_URL+path, Object.assign({cache:'no-store'}, o, {headers:Object.assign({apikey:CLOUD_KEY}, o && o.headers)})); }catch(e){ throw new CloudErr('net'); }
  return r;
}
async function cloudErrText(r){ try{ const j=await r.clone().json(); return {code:j.error_code||j.code||j.error||'', msg:j.msg||j.message||j.error_description||''}; }catch(e){ return {code:'',msg:''}; } }
async function cloudAuthPost(path, body){
  return cloudFetch('/auth/v1/'+path, {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(body)});
}
function cloudTakeAuth(j, email){ cloudA={at:j.access_token, rt:j.refresh_token, exp:Date.now()+(j.expires_in||3600)*1000, uid:(j.user && j.user.id)||(cloudA && cloudA.uid), email:(j.user && j.user.email)||email||(cloudA && cloudA.email)||''}; cloudKeepA(); }
let cloudRefP=null; // nie zwei Erneuerungen gleichzeitig (der Schlüssel gilt nur einmal)
function cloudToken(force){
  if(!cloudA) return Promise.reject(new CloudErr('auth'));
  if(!force && cloudA.exp-Date.now()>60000) return Promise.resolve(cloudA.at);
  return cloudRefP || (cloudRefP=(async()=>{
    const r=await cloudAuthPost('token?grant_type=refresh_token', {refresh_token:cloudA.rt});
    if(r.ok){ cloudTakeAuth(await r.json()); return cloudA.at; }
    if(r.status===400 || r.status===401 || r.status===403){ cloudA=null; cloudKeepA(); throw new CloudErr('auth'); }
    throw new CloudErr('http', '', r.status);
  })().finally(()=>{ cloudRefP=null; }));
}
async function cloudReq(path, o, again){
  const at=await cloudToken(), r=await cloudFetch(path, Object.assign({}, o, {headers:Object.assign({Authorization:'Bearer '+at}, o && o.headers)}));
  if(r.status===401 && !again){ await cloudToken(true); return cloudReq(path, o, true); }
  return r;
}
async function cloudJson(path, o){ const r=await cloudReq(path, o); if(!r.ok) throw new CloudErr('http', (await cloudErrText(r)).msg, r.status); return r.status===204 ? null : r.json(); }

// ---- Anmelden: Code per E-Mail ----
async function cloudSendCode(email){ // → '' oder Fehlertext
  let r; try{ r=await cloudAuthPost('otp', {email, create_user:true}); }catch(e){ return 'Kein Netz. Bitte später noch einmal.'; }
  if(r.ok) return '';
  const e=await cloudErrText(r);
  if(r.status===429 || /rate_limit/.test(e.code)) return 'Gerade wurden zu viele Codes verschickt. Bitte in einer Stunde noch einmal.';
  if(/not_authorized|signup_disabled|otp_disabled|not_allowed/.test(e.code) || /not allowed|not authorized/i.test(e.msg)) return 'Der Online-Speicher ist für diese Adresse nicht freigeschaltet.';
  if(/email.*invalid|validation/.test(e.code)) return 'Diese E-Mail-Adresse wird nicht angenommen.';
  return 'Der Code konnte nicht verschickt werden. Bitte später noch einmal.';
}
async function cloudVerify(email, token){ // → '' oder Fehlertext
  let r; try{ r=await cloudAuthPost('verify', {type:'email', email, token}); }catch(e){ return 'Kein Netz. Bitte später noch einmal.'; }
  if(!r.ok) return r.status===429 ? 'Zu viele Versuche. Bitte kurz warten.' : 'Der Code stimmt nicht oder ist abgelaufen.';
  const j=await r.json(); if(!j.access_token || !j.user) return 'Anmelden hat nicht geklappt. Bitte neuen Code anfordern.';
  cloudTakeAuth(j, email);
  if(cloudS.uid!==cloudA.uid) cloudS={uid:cloudA.uid, base:{}, del:{}, sha:cloudS.sha||{}, last:0}; // anderes Konto: Vergleich von vorn
  delete cloudS.noPull; cloudKeep(); CLOUD.ready=true; return '';
}
async function cloudLogout(){
  const a=cloudA; cloudA=null; cloudKeepA(); clearTimeout(CLOUD.t); cloudSet('out', {err:'', bad:[]});
  if(a) try{ await cloudFetch('/auth/v1/logout?scope=local', {method:'POST', headers:{Authorization:'Bearer '+a.at}}); }catch(e){}
}

// ---- Prüfsummen: gleiche Daten = gleiche Summe, unabhängig von der Reihenfolge der Felder (die Datenbank sortiert um) ----
function cloudCanon(v){
  if(v===null || typeof v!=='object') return JSON.stringify(v===undefined ? null : v);
  if(typeof v.toJSON==='function') return cloudCanon(v.toJSON());
  if(Array.isArray(v)) return '['+v.map(cloudCanon).join(',')+']';
  return '{'+Object.keys(v).filter(k=>v[k]!==undefined && typeof v[k]!=='function').sort().map(k=>JSON.stringify(k)+':'+cloudCanon(v[k])).join(',')+'}';
}
const cloudHex=b=>[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('');
async function cloudSha(buf){ return cloudHex(await crypto.subtle.digest('SHA-256', buf)); }
async function cloudHash(d){ return (await cloudSha(new TextEncoder().encode(cloudCanon(d)))).slice(0,32); }
function cloudSmpTouch(id){ if(cloudS && cloudS.sha[id]){ delete cloudS.sha[id]; cloudKeep(); } } // Audio evtl. geändert → neu rechnen
async function cloudSmpSha(e){
  const c=cloudS.sha[e.id]; if(c && c[1]===e.blob.size) return c[0];
  const sha=await cloudSha(await e.blob.arrayBuffer()); cloudS.sha[e.id]=[sha, e.blob.size]; return sha;
}

// ---- Bestand hier: Map 'kind/id' → {kind,id,name,data,s,h,blob} ----
const cloudKindOf=b=>b.kind==='rh' || b.kind==='hm' || b.kind==='pad' ? b.kind : 'beat';
let cloudDemoP=null;
function cloudDemo(){ // Demo-Beats an Name + Speicherzeit erkennen
  return cloudDemoP || (cloudDemoP=(async()=>{
    let r; try{ r=await fetch('./default-beats.json'); }catch(e){ throw new CloudErr('net'); }
    if(!r.ok) throw new CloudErr('http','',r.status);
    const j=await r.json(); return new Set((Array.isArray(j) ? j : j.patterns||[]).map(p=>p.name+'\u0000'+p.savedAt));
  })().catch(e=>{ cloudDemoP=null; throw e; }));
}
async function cloudEntry(kind, e){ // Store-Eintrag → Zeile (null = gehört nicht hinein)
  if(!e || !e.id || typeof e.id!=='string') return null;
  let data=e, blob=null;
  if(kind==='sample'){
    if(!(e.blob instanceof Blob)) return null;
    data=Object.assign({}, e); delete data.blob; data._a={sha:await cloudSmpSha(e), size:e.blob.size, type:e.blob.type||'audio/wav'}; blob=e.blob;
  }
  return {kind, id:e.id, name:String(e.name||''), data, s:Math.round(+e.savedAt||0), h:await cloudHash(data), blob};
}
function cloudPads(){ const p=bkPads(); return p.some(Boolean) ? {kind:'pads', id:'pads', name:'Pads', data:{pads:p.map(x=>x||null)}, s:0} : null; }
async function cloudLocal(){
  const M=new Map(), demo=await cloudDemo(), put=x=>{ if(x) M.set(x.kind+'/'+x.id, x); };
  for(const p of await bkStoreAll(IDB_PATTERNS)) if(p && !demo.has(p.name+'\u0000'+p.savedAt)) put(await cloudEntry('pattern', p));
  for(const s of await bkStoreAll(IDB_SONGS)) put(await cloudEntry('song', s));
  for(const b of await bkStoreAll(IDB_BEATS)) if(b) put(await cloudEntry(cloudKindOf(b), b));
  for(const d of await bkStoreAll(IDB_DRUMSETS)) put(await cloudEntry('drumset', d));
  for(const e of await bkStoreAll(IDB_SAMPLES)) put(await cloudEntry('sample', e));
  const P=cloudPads(); if(P){ P.h=await cloudHash(P.data); put(P); }
  return M;
}
async function cloudGet1(store, id){ const db=await idbOpen(); return new Promise((res,rej)=>{ const q=db.transaction(store,'readonly').objectStore(store).get(id); q.onsuccess=()=>res(q.result); q.onerror=()=>rej(q.error); }); }

// ---- Vormerken + Anstoßen ----
function cloudDel(store, id){ // aus den Löschen-Funktionen
  if(!cloudS || !cloudS.uid) return;
  cloudS.del[store+'/'+id]=1; Object.keys(CLOUD_STORE).forEach(k=>{ if(CLOUD_STORE[k]===store) delete cloudS.base[k+'/'+id]; }); cloudKeep(); cloudSoon();
}
function cloudSoon(ms){ if(!CLOUD.ready || !cloudIn()) return; clearTimeout(CLOUD.t); CLOUD.t=setTimeout(()=>cloudSync(), ms==null ? 900 : ms); }
function cloudStart(){ CLOUD.ready=true; if(cloudIn()){ cloudSet('up',{n:0,all:0}); cloudSoon(2500); } else cloudSet('out'); } // nach dem Laden der Beats (main.js)

// ---- Abgleich ---- → true, wenn alles fertig. o.pull = ausdrücklich zurückholen
function cloudSync(o){
  if(!cloudIn()) return Promise.resolve(false);
  if(o && o.pull){ delete cloudS.noPull; cloudKeep(); }
  if(CLOUD.busy){ CLOUD.again=true; return CLOUD.busy.then(()=>CLOUD.st==='ok' || !cloudIn() ? CLOUD.st==='ok' : false); }
  clearTimeout(CLOUD.t); CLOUD.again=false;
  const run=()=>cloudRun(), job=navigator.locks ? navigator.locks.request('mrm44-cloud', run) : run(); // nur ein Tab gleichzeitig
  CLOUD.busy=job.then(()=>{ CLOUD.retry=0; cloudS.last=Date.now(); cloudKeep(); cloudSet(CLOUD.bad.length ? 'err' : 'ok', {err:CLOUD.bad.length ? 'bad' : ''}); return !CLOUD.bad.length; }, e=>{
    cloudKeep(); const k=e && e.kind;
    if(k==='auth' || !cloudIn()){ cloudSet('out', {err:cloudA ? '' : 'Bitte neu anmelden.'}); return false; }
    if(k==='pause'){ cloudSet('wait'); return false; }                 // weiter bei Stopp
    if(k!=='net') console.warn('Online-Speicher:', e);
    CLOUD.retry=Math.min(6, CLOUD.retry+1); cloudSet(k==='net' ? 'off' : 'err', {err:k==='net' ? '' : 'server'});
    CLOUD.t=setTimeout(()=>cloudSync(), 15000*Math.pow(2, CLOUD.retry-1)); return false;
  }).finally(()=>{ CLOUD.busy=null; if(CLOUD.again && cloudIn() && CLOUD.st==='ok') cloudSoon(300); });
  return CLOUD.busy;
}
const cloudGate=()=>{ if(!cloudIn()) throw new CloudErr('auth'); if(isPlaying) throw new CloudErr('pause'); };
async function cloudIndex(){
  const out=new Map(), N=1000;
  for(let off=0;;off+=N){ const a=await cloudJson('/rest/v1/items?select=kind,id,rev,saved_at,deleted_at,hash&order=kind,id&limit='+N+'&offset='+off);
    a.forEach(r=>out.set(r.kind+'/'+r.id, r)); if(a.length<N) return out; }
}
async function cloudRun(){
  cloudGate(); if(cloudS.uid!==cloudA.uid){ cloudS={uid:cloudA.uid, base:{}, del:{}, sha:cloudS.sha||{}, last:0}; }
  CLOUD.bad=[]; if(CLOUD.st!=='up') cloudSet('up', {n:0, all:0, open:0});
  const R=await cloudIndex(), L=await cloudLocal(), B=cloudS.base, up=[], down=[];
  // Löschen (nur Vorgemerktes; ist der Eintrag wieder da, war es „Rückgängig“)
  for(const key of Object.keys(cloudS.del)){
    cloudGate(); const i=key.indexOf('/'), st=key.slice(0,i), id=key.slice(i+1), kinds=Object.keys(CLOUD_STORE).filter(k=>CLOUD_STORE[k]===st);
    if(!(await cloudGet1(st, id))) for(const k of kinds){ const r=R.get(k+'/'+id); if(!r || r.deleted_at) continue;
      await cloudJson('/rest/v1/items?kind=eq.'+k+'&id=eq.'+encodeURIComponent(id), {method:'PATCH', headers:{'Content-Type':'application/json', Prefer:'return=minimal'}, body:JSON.stringify({deleted_at:new Date().toISOString()})});
      r.deleted_at='x'; }
    delete cloudS.del[key]; cloudKeep();
  }
  for(const [key,l] of L){
    const r=R.get(key), b=B[key];
    if(!r){ up.push(l); continue; }
    if(r.hash===l.h && !r.deleted_at){ B[key]={h:l.h, r:r.rev, s:l.s}; continue; }
    if(r.deleted_at){ if(!b || b.h!==l.h) up.push(l); continue; }        // auf einem anderen Gerät gelöscht: hier stehen lassen
    if(b && b.h===l.h){ down.push({r, old:l.h}); continue; }              // nur online geändert
    if(b && b.r===r.rev || l.kind==='pads' || l.s>=r.saved_at){ up.push(l); continue; } // hier neuer; die alte Fassung hebt der Server auf
    up.push(Object.assign({}, l, {back:r})); down.push({r, old:l.h});     // online neuer: eigene Fassung in den Verlauf, dann holen
  }
  let open=0;
  for(const [key,r] of R){ if(r.deleted_at || L.has(key)) continue;
    if(r.kind==='pads' && B[key]) continue;                               // Pads selbst geleert
    if(cloudS.noPull) open++; else down.push({r, old:null}); }
  CLOUD.open=open; CLOUD.all=up.length+down.length; CLOUD.n=0; if(CLOUD.all) cloudSet('up');
  const step=n=>{ CLOUD.n+=n; cloudSet('up'); };
  // Fassungen für „online neuer“ zuerst sichern lassen: online-Stand merken, eigene Fassung hoch, Online-Stand wieder obenauf
  for(const l of up.filter(x=>x.back)){ cloudGate(); const row=(await cloudRows(l.kind, [l.id]))[0]; if(!row) continue;
    if(l.blob) await cloudUpBlob(l); await cloudPush([l]);
    await cloudPush([{kind:l.kind, id:l.id, name:row.name, data:row.data, s:row.saved_at, h:row.hash}]); step(1); }
  const rest=up.filter(x=>!x.back);
  for(const l of rest.filter(x=>x.kind==='sample')){ cloudGate(); // Audio vor den Beats, die es benutzen
    if(l.blob.size>CLOUD_MAXSMP){ CLOUD.bad.push(l.name+' (über 50 MB)'); step(1); continue; }
    await cloudUpBlob(l); await cloudPushSafe([l]); step(1); }
  const js=rest.filter(x=>x.kind!=='sample'); for(let i=0;i<js.length;i+=20){ cloudGate(); const c=js.slice(i,i+20); await cloudPushSafe(c); step(c.length); }
  // Holen: Samples zuerst, damit Beats beim Laden alles finden
  down.sort((a,b)=>(b.r.kind==='sample')-(a.r.kind==='sample'));
  let got=0; const pads=[];
  for(let i=0;i<down.length;){ const k=down[i].r.kind, c=[]; while(i<down.length && down[i].r.kind===k && c.length<20) c.push(down[i++]);
    cloudGate(); const rows=new Map((await cloudRows(k, c.map(x=>x.r.id))).map(x=>[x.id,x]));
    for(const x of c){ cloudGate(); const row=rows.get(x.r.id); if(row && !row.deleted_at){ if(k==='pads') pads.push(row); else if(await cloudTake(k, row, x.old)) got++; } step(1); } }
  CLOUD.pulled=got; cloudKeep();
  if(got || pads.length) await cloudApplied(pads[0], got);
}
async function cloudRows(kind, ids){
  const q='in.('+ids.map(i=>'"'+i.replace(/(["\\])/g,'\\$1')+'"').join(',')+')';
  return cloudJson('/rest/v1/items?select=id,name,data,saved_at,rev,hash,deleted_at&kind=eq.'+kind+'&id='+encodeURIComponent(q));
}
async function cloudPush(ls){
  const rows=ls.map(l=>({user_id:cloudA.uid, kind:l.kind, id:l.id, name:l.name, data:l.data, saved_at:l.s, hash:l.h, deleted_at:null}));
  const a=await cloudJson('/rest/v1/items?on_conflict=user_id,kind,id&select=kind,id,rev', {method:'POST', headers:{'Content-Type':'application/json', Prefer:'resolution=merge-duplicates,return=representation'}, body:JSON.stringify(rows)});
  const rev=new Map(a.map(r=>[r.kind+'/'+r.id, r.rev]));
  ls.forEach(l=>{ const k=l.kind+'/'+l.id; if(rev.has(k)) cloudS.base[k]={h:l.h, r:rev.get(k), s:l.s}; if(l.kind==='pattern' && cloudS.wait && !(cloudS.wait[l.id]>l.s)) delete cloudS.wait[l.id]; }); cloudKeep();
}
async function cloudPushSafe(ls){ // ein abgelehnter Eintrag darf die anderen nicht aufhalten
  try{ await cloudPush(ls); }catch(e){ if(e.kind!=='http' || e.status<400 || e.status>=500 || e.status===401 || e.status===403 || e.status===429) throw e;
    if(ls.length>1){ for(const l of ls) await cloudPushSafe([l]); } else { console.warn('Online-Speicher: abgelehnt', ls[0].kind, ls[0].name, e.message); CLOUD.bad.push(ls[0].name||ls[0].kind); } }
}
async function cloudUpBlob(l){
  const a=l.data._a, r=await cloudReq('/storage/v1/object/samples/'+cloudA.uid+'/'+a.sha, {method:'POST', headers:{'Content-Type':a.type, 'cache-control':'max-age=31536000'}, body:l.blob});
  if(r.ok) return; const j=await r.clone().json().catch(()=>({}));
  if(r.status===409 || String(j.statusCode)==='409' || /exists|duplicate/i.test((j.error||'')+(j.message||''))) return; // Audio liegt schon da
  throw new CloudErr('http', j.message, r.status);
}
// Eintrag übernehmen. old = Prüfsumme des hiesigen Stands beim Vergleich (null = gab es nicht); inzwischen geändert oder gelöscht → liegen lassen
async function cloudTake(kind, row, old){
  const st=CLOUD_STORE[kind], v=row.data; if(!st || !v || v.id!==row.id) return false;
  if(cloudS.del[st+'/'+row.id]) return false;
  let e=v;
  if(kind==='sample'){
    const a=v._a; if(!a) return false;
    const r=await cloudReq('/storage/v1/object/authenticated/samples/'+cloudA.uid+'/'+a.sha); if(!r.ok) throw new CloudErr('http','Sample fehlt online',r.status);
    const buf=await r.arrayBuffer().catch(()=>{ throw new CloudErr('net'); }); if(await cloudSha(buf)!==a.sha) throw new CloudErr('net');
    e=Object.assign({}, v); delete e._a; e.blob=new Blob([buf], {type:a.type});
  }
  const cur=await cloudGet1(st, row.id), ch=cur ? (await cloudEntry(kind, cur)||{}).h : null;
  if((ch||null)!==(old||null) || cloudS.del[st+'/'+row.id]) return false;
  if(kind==='sample') cloudS.sha[row.id]=[v._a.sha, v._a.size];
  await bkPut(st, e); cloudS.base[kind+'/'+row.id]={h:row.hash, r:row.rev, s:row.saved_at}; return true;
}
let cloudApplied=async()=>{}; // Listen, Pads und Puffer auffrischen: js/cloud-ui.js
// Ist dieser gespeicherte Beat online? → 'ok' | 'open' (gespeichert, noch nicht oben) | '' (abgemeldet oder Demo)
function cloudPatTouch(d){ if(cloudIn() && d && (d.savedAt||0)>DEMO_LAST){ (cloudS.wait||(cloudS.wait={}))[d.id]=d.savedAt; cloudKeep(); } }
function cloudBeatState(id){ return !cloudIn() ? '' : cloudS.wait && cloudS.wait[id] ? 'open' : cloudS.base['pattern/'+id] ? 'ok' : ''; }

// ---- Papierkorb und ältere Fassungen (Stufe 2, Mockup docs/mockups/issue-127-verlauf.html, Mischung: Papierkorb A, Fassungen B) ----
// Nur lesen + über die bestehenden Wege zurücklegen: Zurückgeholtes liegt danach hier, der nächste Abgleich lädt es hoch (deleted_at → null).
// Endgültig geleert wird am Server nach CLOUD_TRASH_DAYS (pg_cron, supabase/migrations/004_papierkorb_leeren.sql; Zahl dort gleich halten).
const CLOUD_TRASH_DAYS=90;
const cloudTrashLeft=t=>Math.max(0, CLOUD_TRASH_DAYS-Math.floor((Date.now()-new Date(t))/864e5)); // ganze Tage bis zum Leeren
const CLOUD_KNAME={pattern:'Beat', song:'Song', beat:'Spur-Beat', rh:'Rhythmus', hm:'Akkordfolge', pad:'Pad-Set', drumset:'Set', sample:'Sample'};
async function cloudTrash(){ // gelöschte Einträge, die hier nicht (wieder) liegen, zuletzt gelöschte zuerst
  const a=await cloudJson('/rest/v1/items?select=kind,id,name,deleted_at&deleted_at=not.is.null&order=deleted_at.desc&limit=500'), out=[];
  for(const r of a){ const st=CLOUD_STORE[r.kind]; if(st && !(await cloudGet1(st, r.id))) out.push(r); }
  CLOUD.trash=out.length; CLOUD.trashT=Date.now(); return out;
}
async function cloudRestore(kind, id){ // → true, wenn wieder hier
  const st=CLOUD_STORE[kind]; if(!st) return false;
  const row=(await cloudRows(kind, [id]))[0]; if(!row) return false;
  delete cloudS.del[st+'/'+id];
  if(!(await cloudTake(kind, row, null))) return false;
  delete cloudS.base[kind+'/'+id]; cloudKeep();                            // ohne Vergleichsstand lädt der Abgleich ihn hoch und hebt die Markierung auf
  if(CLOUD.trash) CLOUD.trash--; invSoon(); await cloudApplied(null, 1); return true;
}
// Frühere Stände (Server hebt die letzten 10 auf), neueste zuerst; gleiche Daten wie hier und Doppelte fallen weg
async function cloudVersions(kind, id, cur){
  const a=await cloudJson('/rest/v1/item_versions?select=rev,name,data,saved_at,replaced_at&kind=eq.'+kind+'&id=eq.'+encodeURIComponent(id)+'&order=rev.desc');
  const seen=new Set(cur ? [cloudCanon(cur)] : []);
  return a.filter(v=>{ if(!v.data || v.data.id!==id) return false; const c=cloudCanon(v.data); if(seen.has(c)) return false; seen.add(c); return true; });
}
const cloudHasVersions=(kind, id)=>cloudIn() && ((cloudS.base[kind+'/'+id]||{}).r||0)>1;
