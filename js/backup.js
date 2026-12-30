"use strict";
// =========================================================================
// BACKUP (#95, Mockup docs/mockups/issue-95.html A): alles, was nur im Browser liegt, in einer Datei.
// Inhalt: IndexedDB-Stores patterns (Beats), songs, beats (Spur-Beats + Rhythmen kind:'rh' + Akkordfolgen kind:'hm' + Pad-Sets kind:'pad'), drumsets (eigene Sets),
// sampleLibrary (Einträge mit Audio) + Pad-Belegung (localStorage mrm44_padSampleIds).
// Datei = ZIP ohne Kompression (WAV wird kaum kleiner): backup.json + samples/<n>.<ext>. Eigener Schreiber/Leser, kein Fremdcode.
// Wiederherstellen ergänzt nur: gleiche id = schon da (bleibt, wie es ist). Beats/Songs mit gleichem Namen und anderem
// Inhalt → „Name (2)“. Samples, Sets und Spur-Beats behalten ihre id (Sampler-Spuren, Tasten, Sets und Pads verweisen darauf).
// Pads: nur leere Pads werden belegt. Läuft nur auf Knopfdruck, keine Audio-Knoten.
// =========================================================================
const BK_KIND='mrm44-backup', BK_LAST='mrm44_bkLast';
const BK_CAT=[ // [Schlüssel im Backup, Store, Anzeige, Icon]
  ['patterns', IDB_PATTERNS, 'Beats', '<path d="M4 6h16M4 12h16M4 18h16"/><circle cx="8" cy="6" r="1.4" fill="currentColor"/><circle cx="15" cy="12" r="1.4" fill="currentColor"/><circle cx="10" cy="18" r="1.4" fill="currentColor"/>'],
  ['songs', IDB_SONGS, 'Songs', '<path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/>'],
  ['samples', IDB_SAMPLES, 'Samples', '<path d="M3 12h2l2-6 3 12 3-9 2 6 2-3h4"/>'],
  ['drumsets', IDB_DRUMSETS, 'Eigene Sets', '<circle cx="8" cy="15" r="4"/><circle cx="17" cy="9" r="3"/><path d="M4 5h6"/>'],
  ['rh', IDB_BEATS, 'Rhythmen', '<rect x="4" y="4" width="16" height="16" rx="3"/><circle cx="9" cy="9" r="1" fill="currentColor"/><circle cx="15" cy="15" r="1" fill="currentColor"/>'],
  ['hm', IDB_BEATS, 'Akkordfolgen', '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M9 5v14M15 5v14"/>'],
  ['pad', IDB_BEATS, 'Pad-Sets', '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>'],
  ['beats', IDB_BEATS, 'Spur-Beats', '<rect x="3" y="7" width="18" height="10" rx="2"/><path d="M7 7v10M11 7v10M15 7v10"/>']];
const BK_IC={save:'<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>', load:'<path d="M12 20V9M7 14l5-5 5 5M5 4h14"/>', file:'<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4"/>'};
const bkIc=p=>'<svg class="uic" viewBox="0 0 24 24" aria-hidden="true">'+p+'</svg>';
const bkEsc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const bkMB=n=>n<104858 ? '< 0,1 MB' : (n/1048576).toLocaleString('de-DE',{maximumFractionDigits:1})+' MB';

async function bkStoreAll(store){
  const db=await idbOpen();
  return new Promise((res,rej)=>{ const q=db.transaction(store,'readonly').objectStore(store).getAll(); q.onsuccess=()=>res(q.result||[]); q.onerror=()=>rej(q.error); });
}
async function bkPut(store, v){
  const db=await idbOpen();
  return new Promise((res,rej)=>{ const tx=db.transaction(store,'readwrite'); tx.objectStore(store).put(v, v.id); tx.oncomplete=()=>res(); tx.onerror=()=>rej(tx.error); });
}
// Alles lesen: {patterns, songs, samples, drumsets, rh, hm, beats} (Spur-Beats, Rhythmen, Akkordfolgen liegen im selben Store)
async function bkCollect(){
  const beats=await bkStoreAll(IDB_BEATS);
  return { patterns:await bkStoreAll(IDB_PATTERNS), songs:await bkStoreAll(IDB_SONGS), samples:await bkStoreAll(IDB_SAMPLES),
    drumsets:await bkStoreAll(IDB_DRUMSETS), rh:beats.filter(b=>b && b.kind==='rh'), hm:beats.filter(b=>b && b.kind==='hm'), pad:beats.filter(b=>b && b.kind==='pad'), beats:beats.filter(b=>b && b.kind!=='rh' && b.kind!=='hm' && b.kind!=='pad') };
}
function bkPads(){ try{ const a=JSON.parse(localStorage.getItem('mrm44_padSampleIds')||'[]'); return Array.isArray(a) ? a : []; }catch(e){ return []; } }
function bkLastGet(){ try{ return +localStorage.getItem(BK_LAST)||0; }catch(e){ return 0; } }

// ---- ZIP (nur „stored“, Methode 0) ----
const BK_CRC=(()=>{ const t=new Uint32Array(256); for(let n=0;n<256;n++){ let c=n; for(let k=0;k<8;k++) c=c&1 ? 0xEDB88320^(c>>>1) : c>>>1; t[n]=c>>>0; } return t; })();
function bkCrc(u8){ let c=0xFFFFFFFF; for(let i=0;i<u8.length;i++) c=BK_CRC[(c^u8[i])&255]^(c>>>8); return (c^0xFFFFFFFF)>>>0; }
// files = [{name, blob}] → Blob. Audio bleibt als Blob-Teil (wird nur für die Prüfsumme einzeln gelesen).
async function bkZip(files, onStep){
  const enc=new TextEncoder(), parts=[], cd=[]; let off=0;
  const d=new Date(), time=(d.getHours()<<11)|(d.getMinutes()<<5)|(d.getSeconds()>>1), date=((d.getFullYear()-1980)<<9)|((d.getMonth()+1)<<5)|d.getDate();
  for(let i=0;i<files.length;i++){
    const f=files[i], name=enc.encode(f.name), crc=bkCrc(new Uint8Array(await f.blob.arrayBuffer())), size=f.blob.size;
    const h=new DataView(new ArrayBuffer(30));
    h.setUint32(0,0x04034b50,true); h.setUint16(4,20,true); h.setUint16(6,0x0800,true); h.setUint16(8,0,true); h.setUint16(10,time,true); h.setUint16(12,date,true);
    h.setUint32(14,crc,true); h.setUint32(18,size,true); h.setUint32(22,size,true); h.setUint16(26,name.length,true); h.setUint16(28,0,true);
    parts.push(h.buffer, name, f.blob);
    const c=new DataView(new ArrayBuffer(46));
    c.setUint32(0,0x02014b50,true); c.setUint16(4,20,true); c.setUint16(6,20,true); c.setUint16(8,0x0800,true); c.setUint16(10,0,true); c.setUint16(12,time,true); c.setUint16(14,date,true);
    c.setUint32(16,crc,true); c.setUint32(20,size,true); c.setUint32(24,size,true); c.setUint16(28,name.length,true); c.setUint32(42,off,true);
    cd.push(c.buffer, name); off+=30+name.length+size;
    if(onStep) onStep(i+1, files.length);
  }
  const cdSize=cd.reduce((s,p)=>s+p.byteLength,0), e=new DataView(new ArrayBuffer(22));
  e.setUint32(0,0x06054b50,true); e.setUint16(8,files.length,true); e.setUint16(10,files.length,true); e.setUint32(12,cdSize,true); e.setUint32(16,off,true);
  return new Blob([...parts, ...cd, e.buffer], {type:'application/zip'});
}
// ZIP lesen → Map(Name → Blob-Ausschnitt). Nur Methode 0 (so schreibt bkZip).
async function bkUnzip(file){
  const tailLen=Math.min(file.size, 65557), tail=new DataView(await file.slice(file.size-tailLen).arrayBuffer());
  let p=-1; for(let i=tailLen-22;i>=0;i--) if(tail.getUint32(i,true)===0x06054b50){ p=i; break; }
  if(p<0) throw new Error('Kein ZIP');
  const n=tail.getUint16(p+10,true), cdSize=tail.getUint32(p+12,true), cdOff=tail.getUint32(p+16,true);
  const cd=new DataView(await file.slice(cdOff, cdOff+cdSize).arrayBuffer()), dec=new TextDecoder(), out=new Map();
  for(let k=0, q=0;k<n;k++){
    if(cd.getUint32(q,true)!==0x02014b50) throw new Error('ZIP-Verzeichnis kaputt');
    const meth=cd.getUint16(q+10,true), size=cd.getUint32(q+20,true), nl=cd.getUint16(q+28,true), xl=cd.getUint16(q+30,true), cl=cd.getUint16(q+32,true), lo=cd.getUint32(q+42,true);
    const name=dec.decode(new Uint8Array(cd.buffer, cd.byteOffset+q+46, nl));
    const lh=new DataView(await file.slice(lo, lo+30).arrayBuffer()), start=lo+30+lh.getUint16(26,true)+lh.getUint16(28,true);
    if(meth===0) out.set(name, file.slice(start, start+size));
    q+=46+nl+xl+cl;
  }
  return out;
}

// ---- Sichern ----
function bkExt(type){ return /wav/.test(type||'') ? 'wav' : /mpeg|mp3/.test(type||'') ? 'mp3' : /ogg/.test(type||'') ? 'ogg' : /mp4|aac|m4a/.test(type||'') ? 'm4a' : /webm/.test(type||'') ? 'webm' : 'bin'; }
async function bkBuild(onStep){
  const A=await bkCollect(), files=[];
  const samples=A.samples.map((e,i)=>{ const m=Object.assign({}, e); delete m.blob;
    if(e.blob instanceof Blob){ m.file='samples/'+(i+1)+'.'+bkExt(e.blob.type); m.type=e.blob.type||''; files.push({name:m.file, blob:e.blob}); }
    return m; });
  const appVer=(document.querySelector('script[src*="js/main.js"]')||{}).src||'', v=(appVer.match(/[?&]v=(\d+)/)||[])[1]||'';
  const meta={app:'MRM-44', kind:BK_KIND, formatVersion:1, appVer:v, exportedAt:Date.now(),
    patterns:A.patterns, songs:A.songs, beats:[...A.beats, ...A.rh, ...A.hm, ...A.pad], drumsets:A.drumsets, samples, pads:bkPads()};
  files.unshift({name:'backup.json', blob:new Blob([JSON.stringify(meta)], {type:'application/json'})});
  const blob=await bkZip(files, onStep);
  const counts={}; BK_CAT.forEach(([k])=>counts[k]=A[k].length);
  return {blob, counts, name:'drumstar-backup-'+new Date().toISOString().slice(0,10)+'.zip'};
}

// ---- Wiederherstellen: lesen, Vorschau, übernehmen ----
const bkSig=o=>{ const c=Object.assign({}, o); delete c.id; delete c.savedAt; delete c.name; return JSON.stringify(c); };
async function bkRead(file){
  const Z=await bkUnzip(file), j=Z.get('backup.json'); if(!j) throw new Error('backup.json fehlt');
  const M=JSON.parse(await j.text()); if(!M || M.kind!==BK_KIND) throw new Error('Kein Drumstar-Backup');
  const L=await bkCollect(), plan=[], rows={};
  const add=(k, st, neu)=>{ const r=rows[k]||(rows[k]={neu:0, da:0}); if(neu) r.neu++; else r.da++; };
  // Samples, Sets, Spur-Beats/Rhythmen: über die id (Verweise bleiben gültig)
  const have=(arr)=>new Set(arr.map(x=>x && x.id));
  const sIds=have(L.samples), dIds=have(L.drumsets), bIds=have([...L.beats, ...L.rh, ...L.hm, ...L.pad]);
  (M.samples||[]).forEach(m=>{ if(!m || !m.id) return;
    if(sIds.has(m.id)){ add('samples',0,false); return; }
    const b=m.file && Z.get(m.file); if(!b) return; // Audio fehlt in der Datei
    const e=Object.assign({}, m); delete e.file; delete e.type; e.blob=new Blob([b], {type:m.type||'audio/wav'});
    plan.push({store:IDB_SAMPLES, v:e, smp:m.id}); add('samples',0,true); });
  (M.drumsets||[]).forEach(d=>{ if(!d || !d.id) return; const neu=!dIds.has(d.id); if(neu) plan.push({store:IDB_DRUMSETS, v:d}); add('drumsets',0,neu); });
  (M.beats||[]).forEach(b=>{ if(!b || !b.id) return; const k=b.kind==='rh' || b.kind==='hm' || b.kind==='pad' ? b.kind : 'beats', neu=!bIds.has(b.id); if(neu) plan.push({store:IDB_BEATS, v:b}); add(k,0,neu); });
  // Beats/Songs: gleiche id + gleicher Inhalt oder gleicher Name + gleicher Inhalt = schon da; sonst neu (Name ggf. „(2)“)
  [['patterns', IDB_PATTERNS, p=>Array.isArray(p.tracks)], ['songs', IDB_SONGS, s=>Array.isArray(s.tracks) && s.arrangement]].forEach(([k, st, valid])=>{
    const loc=L[k], ids=new Set(loc.map(x=>x.id)), names=new Set(loc.map(x=>x.name)), sigs=new Set(loc.map(x=>x.name+'\u0000'+bkSig(x)));
    (M[k]||[]).forEach(x=>{ if(!x || !x.name || !valid(x)) return; const sg=bkSig(x);
      if(sigs.has(x.name+'\u0000'+sg) || (ids.has(x.id) && loc.some(y=>y.id===x.id && bkSig(y)===sg))){ add(k,0,false); return; }
      const name=uniqueName(x.name, names); names.add(name);
      plan.push({store:st, v:Object.assign({}, x, {id:x.id && !ids.has(x.id) ? x.id : genId(), name})}); add(k,0,true); });
  });
  const P=Array.isArray(M.pads) ? M.pads : [], smpAfter=new Set([...sIds, ...plan.filter(p=>p.smp).map(p=>p.smp)]);
  const pads=P.slice(0, PAD_COUNT).filter((id,i)=>id && !padSampleId[i] && smpAfter.has(id)).length; // leere Pads, die belegt würden
  return {M, plan, rows, pads, size:file.size};
}
async function bkApply(R){
  const newSmp=new Set();
  for(const p of R.plan){ await bkPut(p.store, p.v); if(p.smp) newSmp.add(p.smp); }
  RH_OWN=null; HM_OWN=null; if(typeof psAll==='function') try{ await psAll(); psMark(); }catch(e){}
  // Pads: nur leere belegen, wenn das Sample jetzt da ist
  let pads=0; const P=Array.isArray(R.M.pads) ? R.M.pads : [];
  for(let i=0;i<PAD_COUNT;i++){ const id=P[i]; if(!id || padSampleId[i]) continue;
    try{ const e=await loadSampleLibraryEntry(id); if(e){ await applySampleToPad(i, e); pads++; } }catch(err){ console.warn('Backup: Pad', i+1, err); } }
  // Verweise auf eben wiederhergestellte Samples neu laden (Sampler-Spuren, Set-Zeilen)
  if(newSmp.size){ newSmp.forEach(id=>{ delete SMPL['lib:'+id]; }); samplerSync();
    if(Object.values(drumSet.voices||{}).some(v=>v && v.t==='smp' && newSmp.has(v.sampleId))) drumSetLoadBuffers(); }
  refreshPatternList(); songRefreshList();
  return pads;
}

// ---- Oberfläche: Sheet #bkSheet (Einstieg Kachel „Backup“ im Beats-Fenster) ----
const bkBody=$id('bkBody'), bkTitle=$id('bkT');
let bkFileOpen=false; // Backup-Datei aufgeklappt?
let bkBusyNow=false, bkLastFile=null;
function bkOpt(ic, cls, b, s, id){ return '<button class="nb-opt '+cls+'" id="'+id+'">'+bkIc(ic)+'<span><b>'+b+'</b><small>'+s+'</small></span></button>'; }
function bkSince(t){ const d=Math.floor((Date.now()-t)/86400000); return d<=0 ? 'heute' : d===1 ? 'gestern' : 'vor '+d+' Tagen'; }
async function bkHome(){
  bkTitle.textContent='Backup';
  const A=await bkCollect(), last=bkLastGet(), size=A.samples.reduce((s,e)=>s+(e.blob instanceof Blob ? e.blob.size : 0),0);
  const since=last ? BK_CAT.reduce((s,[k])=>s+A[k].filter(x=>(x.savedAt||0)>last).length,0) : 0;
  const ok=last && !since;
  const safe=await storagePersist(), app=matchMedia('(display-mode: standalone),(display-mode: fullscreen)').matches;
  const info=!last ? 'Noch kein Backup' : 'Letztes Backup: '+bkSince(last)+(since ? ' · seitdem '+since+' neu oder geändert' : ' · alles drin');
  bkBody.innerHTML='<div id="clCard"></div>'+ // Online-Speicher (#127), js/cloud-ui.js
    '<details id="bkFileBox"'+(bkFileOpen ? ' open' : '')+'><summary>'+bkIc(BK_IC.file)+'<span><b>Backup-Datei</b><small>'+info+'</small></span>'+bkIc('<path d="M6 9l6 6 6-6"/>')+'</summary><div>'+
    '<div class="bk-safe'+(safe?'':' no')+'">'+bkIc('<path d="M12 3l8 3v6c0 4.5-3.4 8-8 9-4.6-1-8-4.5-8-9V6z"/>'+(safe ? '<path d="M9 12l2 2 4-4"/>' : '<path d="M12 8v5M12 16v.5"/>'))+
      (safe ? '<span><b>Speicher geschützt</b>Der Browser räumt deine Beats nicht von selbst weg.</span>'
        : '<span><b>Speicher nicht geschützt</b>Bei wenig Platz kann der Browser alles löschen. '+(app ? 'Drumstar fragt bei jedem Start erneut nach dem Schutz.' : 'Drumstar auf den Startbildschirm legen und von dort öffnen hilft oft.')+'</span>')+'</div>'+
    '<div class="bk-last'+(ok?' ok':'')+'"><i></i><span>'+info+'</span></div>'+
    '<div class="bk-inv">'+BK_CAT.map(([k,,n,ic])=>'<div>'+bkIc(ic)+'<span>'+n+(k==='samples' && size ? ' · '+bkMB(size) : '')+'</span><b>'+A[k].length+'</b></div>').join('')+'</div>'+
    bkOpt(BK_IC.save,'pri','Alles sichern','Eine Datei mit allem oben: Beats, Songs, Samples mit Schnitten und Grundton, Sets, Rhythmen, Akkordfolgen, Pad-Belegung.','bkSave')+
    bkOpt(BK_IC.load,'','Wiederherstellen …','Backup-Datei wählen. Vorhandenes bleibt, nur Fehlendes kommt dazu.','bkLoad')+
    '<div class="hl">'+(cloudIn() ? 'Die Datei ist die zweite, unabhängige Kopie. Ab und zu eine reicht.' : 'Ohne Backup liegt alles nur in diesem Browser. Chrome-Daten löschen = weg.')+'</div></div></details>';
  $id('bkFileBox').ontoggle=e=>{ bkFileOpen=e.target.open; }; clCard();
  $id('bkSave').onclick=bkDoSave; $id('bkLoad').onclick=()=>$id('bkFile').click();
}
function bkBusy(t){ bkBody.innerHTML='<div class="hl bk-l"></div><div class="bk-busy"><i></i></div>'; bkBody.querySelector('.bk-l').textContent=t; }
function bkProg(f,t){ const i=bkBody.querySelector('.bk-busy i'); if(i) i.style.width=Math.round(100*f)+'%'; if(t!=null){ const l=bkBody.querySelector('.bk-l'); if(l) l.textContent=t; } }
function bkErr(msg){ bkBody.innerHTML='<div class="bk-err"></div><div class="acts"><button class="act" id="bkBack">Zurück</button></div>'; bkBody.querySelector('.bk-err').textContent=msg; $id('bkBack').onclick=bkHome; }
async function bkDoSave(){
  if(bkBusyNow) return; bkBusyNow=true; bkTitle.textContent='Alles sichern'; bkBusy('Wird eingepackt …');
  try{
    const r=await bkBuild((i,n)=>bkProg(i/n, n>1 ? 'Samples werden eingepackt … '+Math.max(0,i-1)+' / '+(n-1) : null));
    bkLastFile=new File([r.blob], r.name, {type:'application/zip'});
    await offerFileToViewer(r.name, r.blob);
    try{ localStorage.setItem(BK_LAST, String(Date.now())); }catch(e){}
    bkRemind();
    const c=r.counts, parts=BK_CAT.filter(([k])=>c[k]).map(([k,,n])=>c[k]+' '+n);
    const canShare=!!(navigator.canShare && navigator.canShare({files:[bkLastFile]}));
    bkBody.innerHTML='<div class="bk-file">'+bkIc(BK_IC.file)+'<div><span class="bk-fn"></span><small></small></div></div>'+
      '<div class="hl bk-l">Liegt in „Downloads“. Am besten zusätzlich in Google Drive o. Ä. ablegen.</div>'+
      '<div class="acts">'+(canShare ? '<button class="act" id="bkShare">Teilen …</button>' : '')+'<button class="act" id="bkOk">Fertig</button></div>';
    bkBody.querySelector('.bk-fn').textContent=r.name; bkBody.querySelector('small').textContent=bkMB(r.blob.size)+(parts.length ? ' · '+parts.join(' · ') : '');
    $id('bkOk').onclick=bkHome;
    if(canShare) $id('bkShare').onclick=()=>navigator.share({files:[bkLastFile], title:'Drumstar-Backup'}).catch(()=>{});
  }catch(err){ console.warn('Backup fehlgeschlagen:', err); bkErr('Sichern fehlgeschlagen: '+(err && err.message || err)); }
  finally{ bkBusyNow=false; }
}
async function bkDoRead(file){
  if(bkBusyNow) return; bkBusyNow=true; bkTitle.textContent='Wiederherstellen'; bkBusy(file.name+' wird gelesen …'); bkProg(0.5);
  try{
    const R=await bkRead(file), M=R.M, d=new Date(M.exportedAt||0);
    const keys=BK_CAT.map(c=>c[0]).filter(k=>R.rows[k]);
    bkBody.innerHTML='<div class="bk-file">'+bkIc(BK_IC.file)+'<div>Backup vom '+d.toLocaleDateString('de-DE')+'<small>'+(M.appVer ? 'aus Drumstar v'+bkEsc(M.appVer)+' · ' : '')+bkMB(R.size)+'</small></div></div>'+
      '<div class="bk-tbl"><div class="h"><span></span><span>neu</span><span>schon da</span></div>'+
      (keys.length ? keys.map(k=>{ const r=R.rows[k]; return '<div><span>'+BK_CAT.find(c=>c[0]===k)[2]+'</span><em>'+(r.neu ? '+'+r.neu : '–')+'</em><s>'+r.da+'</s></div>'; }).join('') : '<div><span>Leeres Backup</span><em>–</em><s>–</s></div>')+'</div>'+
      '<div class="hl bk-l">Schon vorhandene Einträge bleiben, wie sie sind. Gleicher Name, anderer Inhalt → neuer Eintrag „Name (2)“. Pads: nur leere Pads werden belegt.</div>'+
      '<div class="acts"><button class="act bk-no" id="bkNo">Abbrechen</button><button class="act" id="bkGo"'+(R.plan.length || R.pads ? '' : ' disabled')+'>Übernehmen</button></div>';
    $id('bkNo').onclick=bkHome;
    $id('bkGo').onclick=async()=>{ if(bkBusyNow) return; bkBusyNow=true; bkBusy('Wird übernommen …'); bkProg(0.6);
      try{ const pads=await bkApply(R), da=keys.reduce((s,k)=>s+R.rows[k].da,0);
        if(LOSS){ try{ if(!bkLastGet()) localStorage.setItem(BK_LAST, String(M.exportedAt||0)); }catch(e){} lossDone('restore'); }
        invSoon(); closeSheets(); hmToast(R.plan.length+' Einträge wiederhergestellt'+(pads ? ' · '+pads+' Pad'+(pads>1?'s':'')+' belegt' : '')+(da ? ' · '+da+' schon da' : ''));
      }catch(err){ console.warn('Wiederherstellen fehlgeschlagen:', err); bkErr('Wiederherstellen fehlgeschlagen: '+(err && err.message || err)); }
      finally{ bkBusyNow=false; } };
  }catch(err){ console.warn('Backup lesen fehlgeschlagen:', err); bkErr('Datei ist kein gültiges Drumstar-Backup.'); }
  finally{ bkBusyNow=false; }
}
// ---- Erinnerung im Beats-Fenster (v173, #125, Mockup docs/mockups/issue-125.html A) ----
// Zeile #bkRem ab BK_REM_N Beats/Songs, die neuer sind als das letzte Backup; „Später“ = BK_REM_D Tage Ruhe. Punkt an der Kachel bleibt.
const BK_REM_N=3, BK_REM_D=7, BK_SNOOZE='mrm44_bkSnooze';
const bkN=(n,a,b)=>n+' '+(n===1 ? a : b);
const bkList=a=>a.length<2 ? a.join('') : a.slice(0,-1).join(', ')+' und '+a[a.length-1];
async function bkRemind(){
  const box=$id('bkRem'), dot=$id('pbBackupBtn'); let b=0, s=0, zz=0; const last=bkLastGet();
  try{ const since=Math.max(last, DEMO_LAST), neu=x=>(x.savedAt||0)>since; // Demo-Beats zählen nie
    b=(await bkStoreAll(IDB_PATTERNS)).filter(neu).length; s=(await bkStoreAll(IDB_SONGS)).filter(neu).length; zz=+localStorage.getItem(BK_SNOOZE)||0; }catch(e){}
  const due=b+s>=BK_REM_N && !(typeof cloudIn==='function' && cloudIn() && Date.now()-(cloudS.last||0)<BK_REM_D*86400000); /* online gesichert (#127): keine Erinnerung */ dot.classList.toggle('due', due); box.hidden=!(due && Date.now()>zz);
  if(box.hidden) return;
  box.querySelector('b span').textContent=bkList([b && bkN(b,'Beat','Beats'), s && bkN(s,'Song','Songs')].filter(Boolean))+' ohne Backup';
  box.querySelector('p').textContent=last ? 'Letztes Backup: '+bkSince(last)+'.' : 'Noch kein Backup. Alles liegt nur in diesem Browser.';
}
$id('bkRemGo').addEventListener('click', ()=>bkOpen());
$id('bkRemNo').addEventListener('click', ()=>{ try{ localStorage.setItem(BK_SNOOZE, String(Date.now()+BK_REM_D*86400000)); }catch(e){} $id('bkRem').hidden=true; hmToast('Erinnerung in '+BK_REM_D+' Tagen', false); });

// ---- Speicher leer (v173, #125): Fenster #lossSheet beim Start, wenn invLost() (js/storage.js) einen Verlust meldet ----
// Nur über eine Wahl zu schließen; bricht man das Wiederherstellen ab, holt closeSheets() es über lossBack() zurück.
let LOSS=null;
function lossShow(){ $id('sheetVeil').style.display='block'; $id('lossSheet').classList.add('open'); }
function lossBack(){ if(LOSS) lossShow(); }
function lossDone(how){ const f=LOSS; LOSS=null; $id('lossSheet').classList.remove('open'); $id('sheetVeil').style.display='none'; if(how!=='restore'){ invClear(); if(cloudIn()){ cloudS.noPull=true; cloudKeep(); } } if(f) f(how); }
function lossAsk(I){ // → 'restore' | 'demo' | 'leer'
  const last=bkLastGet(), parts=[I.p && bkN(I.p,'Beat','Beats'), I.s && bkN(I.s,'Song','Songs'), I.m && bkN(I.m,'Sample','Samples')].filter(Boolean);
  $id('lossTxt').innerHTML='Zuletzt '+(parts.length===1 && /^1 /.test(parts[0]) ? 'war' : 'waren')+' hier <b>'+(bkList(parts)||'eigene Sets und Rhythmen')+'</b>. Jetzt ist der Speicher im Browser leer.';
  $id('lossBody').innerHTML=bkOpt(CL_IC.ok,'pri','Online zurückholen',cloudIn() ? 'Beats, Songs und Samples aus dem Online-Speicher.'+(cloudS.last ? ' Zuletzt gesichert '+clAgo(cloudS.last)+'.' : '') : 'Mit E-Mail und Passwort anmelden, dann kommt alles zurück.','lossCloud')+
    bkOpt(BK_IC.load,'','Backup wiederherstellen …',(last ? 'Letztes Backup: '+new Date(last).toLocaleDateString('de-DE')+'. ' : 'Hier wurde noch keins gemacht. Vielleicht hast du eins von einem anderen Gerät. ')+'Die Datei „drumstar-backup-….zip“ liegt meist in „Downloads“.','lossRest')+
    bkOpt(BK_CAT[0][3],'','Mit Demo-Beats starten','Beats zum Ausprobieren. Wiederherstellen geht auch später.','lossDemo')+
    bkOpt('<path d="M12 5v14M5 12h14"/>','','Leer starten','Ohne Beats in der Liste.','lossNone');
  return new Promise(res=>{ LOSS=res; lossShow(); $id('lossCloud').onclick=clLoss;
    $id('lossRest').onclick=()=>$id('bkFile').click();
    $id('lossDemo').onclick=()=>{ try{ localStorage.removeItem('mrm44_noDemo'); }catch(e){} lossDone('demo'); };
    $id('lossNone').onclick=()=>{ try{ localStorage.setItem('mrm44_noDemo','1'); }catch(e){} lossDone('leer'); }; });
}
function bkOpen(){ openSheet('bkSheet'); bkHome(); }
$id('pbBackupBtn').addEventListener('click', bkOpen);
$id('bkX').addEventListener('click', closeSheets);
$id('bkFile').addEventListener('change', e=>{ const f=e.target.files[0]; e.target.value=''; if(f){ $id('lossSheet').classList.remove('open'); if(!$id('bkSheet').classList.contains('open')) openSheet('bkSheet'); bkDoRead(f); } });
