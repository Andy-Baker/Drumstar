"use strict";
// =========================================================================
// PAD-SETS (#117, Mockup docs/mockups/issue-117.html Variante A)
// Ein Pad-Set = Belegung aller 12 Pads (Verweise auf Meine Samples) + Delay-Wert. Quantize gehört nicht dazu.
// Gespeichert im Store "beats" als {id, kind:'pad', name, pads:[12 × Sample-id|null], delay, savedAt}
// (beatAll filtert sie raus, Backup nimmt sie mit). Pads bleiben global: Beats/Songs merken sich kein Pad-Set.
// Geladenes Set: localStorage mrm44_padSet = {id, name} (id null = noch nicht gespeichert). Die Arbeitsbelegung
// liegt wie bisher in mrm44_padSampleIds, der Delay in mrm44_padDelay → „geändert“ überlebt das Neuladen.
// Speichern von Hand (A): Punkt bei Änderungen, Speichern-Knopf, Abfrage beim Wechseln wie beim Kit.
// Ein Wechsel ersetzt alle 12 Pads. Erster Start: vorhandene Belegung wird zum Set „MEINE PADS“.
// =========================================================================
const PS_KEY='mrm44_padSet';
let PS_LIST=[];                       // gespeicherte Sets (Cache, neueste zuerst nach Anlage)
let PADSET={id:null, name:'NEUES SET'}; // geladenes Set
let psBusy=true;                      // während ein Set geladen wird (und bis psInit): nicht neu zeichnen

// ---- Daten (ohne DOM) ----
async function psAll(){
  const db=await idbOpen(), out=[];
  await new Promise((res,rej)=>{ const q=db.transaction(IDB_BEATS,'readonly').objectStore(IDB_BEATS).openCursor();
    q.onsuccess=e=>{ const c=e.target.result; if(c){ const v=c.value; if(v && v.kind==='pad') out.push(psSan(v)); c.continue(); } else res(); };
    q.onerror=()=>rej(q.error); });
  return PS_LIST=out.sort((a,b)=>(a.created||a.savedAt)-(b.created||b.savedAt));
}
function psSan(v){
  const p=Array.isArray(v.pads) ? v.pads : [], pads=[];
  for(let i=0;i<PAD_COUNT;i++) pads.push(typeof p[i]==='string' && p[i] ? p[i] : null);
  const d=+v.delay; return Object.assign({}, v, {pads, delay:isFinite(d) ? Math.max(0, Math.min(1, d)) : 0, name:String(v.name||'SET')});
}
async function psPut(s){ await beatPut(s); const i=PS_LIST.findIndex(x=>x.id===s.id); if(i>=0) PS_LIST[i]=s; else PS_LIST.push(s); }
async function psDel(id){ await beatDelete(id); PS_LIST=PS_LIST.filter(x=>x.id!==id); }
const PS_WERK=(typeof PAD_WERK!=='undefined' ? PAD_WERK.sets : []).map(w=>({id:w.id, kind:'pad', werk:true, name:w.name, desc:w.desc, pads:w.pads.slice(), delay:w.delay})); // #118
const psCur=()=>PS_LIST.find(s=>s.id===PADSET.id)||PS_WERK.find(s=>s.id===PADSET.id)||null;
const psOwn=()=>PS_LIST.find(s=>s.id===PADSET.id)||null; // nur eigene Sets lassen sich überschreiben
const psNow=()=>({pads:padSampleId.slice(0, PAD_COUNT).map(x=>x||null), delay:Math.round(padDelayAmount*100)/100});
function psDirty(){
  const n=psNow(), s=psCur();
  if(!s) return n.pads.some(Boolean) || n.delay>0;
  return n.delay!==Math.round(s.delay*100)/100 || n.pads.some((x,i)=>x!==s.pads[i]);
}
function psRemember(){ try{ localStorage.setItem(PS_KEY, JSON.stringify(PADSET)); }catch(e){} }
function psNewName(){ const names=new Set(PS_LIST.map(s=>s.name)); let n=1; while(names.has('SET '+n)) n++; return 'SET '+n; }
async function psSaveCur(){ // ins geladene Set; ohne eigenes Set (oder Werk-Set) → als neues
  const s=psOwn(); if(!s) return psSaveAs();
  await psPut(Object.assign({}, s, psNow(), {savedAt:Date.now()})); psMark(); hmToast('„'+s.name+'“ gespeichert'); return true;
}
function psSaveAs(){
  return new Promise(res=>{
    rhNameSheet('Pad-Set speichern', psCur() ? uniqueName(psCur().name, new Set([...PS_LIST, ...PS_WERK].map(s=>s.name))) : (PADSET.id==null && PADSET.name!=='NEUES SET' ? PADSET.name : psNewName()), async v=>{
      const name=uniqueName(v, new Set([...PS_LIST, ...PS_WERK].map(s=>s.name))), t=Date.now(), s=Object.assign({id:genId(), kind:'pad', name, created:t, savedAt:t}, psNow());
      await psPut(s); PADSET={id:s.id, name}; psRemember(); psMark(); if(psOpen()) psRender(); hmToast('„'+name+'“ gespeichert'); res(true); });
  });
}
// Set laden: alle 12 Pads ersetzen (fehlende Samples → Pad leer), Delay setzen
async function psLoad(s){
  psBusy=true; let miss=0;
  try{
    PADSET={id:s.id, name:s.name}; psRemember();
    for(let i=0;i<PAD_COUNT;i++){
      const id=s.pads[i]; let e=null;
      if(id){ try{ e=await loadSampleLibraryEntry(id); }catch(err){} if(!e) miss++; }
      if(e){ if(padSampleId[i]!==id || !padSamples[i].buffer) await applySampleToPad(i, e); }
      else if(padSampleId[i] || padSamples[i].buffer) padClear(i);
    }
    padDelaySet(s.delay);
  } finally { psBusy=false; }
  psMark();
  hmToast('Pad-Set „'+s.name+'“ geladen'+(miss ? ' · '+miss+' Sample'+(miss>1?'s':'')+' fehl'+(miss>1?'en':'t') : ''));
}
function psClearAll(){ psBusy=true; try{ for(let i=0;i<PAD_COUNT;i++) if(padSampleId[i] || padSamples[i].buffer) padClear(i); padDelaySet(0); } finally { psBusy=false; } }
// Start (nach restoreSampleAssignments): Liste laden, geladenes Set merken; erster Start → „MEINE PADS“
async function psInit(){
  try{ await psAll(); }catch(e){ PS_LIST=[]; }
  let saved=null; try{ saved=JSON.parse(localStorage.getItem(PS_KEY)||'null'); }catch(e){}
  if(saved && typeof saved==='object'){ PADSET={id:saved.id||null, name:String(saved.name||'NEUES SET')}; if(PADSET.id && !psCur()) PADSET.id=null; }
  else if(padSampleId.some(Boolean)){
    const t=Date.now(), s=Object.assign({id:genId(), kind:'pad', name:'MEINE PADS', created:t, savedAt:t}, psNow());
    try{ await psPut(s); PADSET={id:s.id, name:s.name}; }catch(e){}
  }
  psBusy=false; psRemember(); psMark();
}
// Wo steckt ein Sample in gespeicherten Pad-Sets? (für „benutzt: …“)
const psUsing=id=>PS_LIST.filter(s=>s.pads.includes(id)).map(s=>'Pad-Set '+s.name);

// ---- Oberfläche ----
const psOv=$id('psOverlay'), psConf=$id('psConfirm');
const psOpen=()=>psOv.classList.contains('open');
function psMark(){ // aus applySampleToPad/padClear/Delay: Name + Punkt aktualisieren
  if(psBusy) return;
  const d=psDirty();
  $id('psName').textContent=PADSET.name; $id('psBtn').classList.toggle('unsaved', d);
  $id('psSave').disabled=!d;
  if(psOpen()) psRender();
}
function psGuard(fn){
  if(!psDirty()){ fn(); return; }
  $id('psCfT').textContent='Änderungen an „'+PADSET.name+'“ speichern?'; psConf.classList.add('open');
  $id('psCfS').onclick=async()=>{ psConf.classList.remove('open'); if(await psSaveCur()) fn(); };
  $id('psCfD').onclick=()=>{ psConf.classList.remove('open'); fn(); };
  $id('psCfC').onclick=()=>psConf.classList.remove('open');
}
psConf.addEventListener('click', e=>{ if(e.target===psConf) psConf.classList.remove('open'); });
function psShow(){ closeAllOverlays(); psOv.classList.add('open'); syncBottomBarVisibility(); psRender(); psOv.scrollTop=0; }
function psHide(){ psOv.classList.remove('open'); syncBottomBarVisibility(); }
$id('psBtn').addEventListener('click', psShow);
$id('psSave').addEventListener('click', ()=>psSaveCur());
$id('psClose').addEventListener('click', psHide);
const psWerkName=id=>typeof id==='string' && id.startsWith('werk:') && typeof PAD_WERK!=='undefined' && PAD_WERK.smp[id.slice(5)] ? PAD_WERK.smp[id.slice(5)].n : '';
async function psSampleNames(){ const m=new Map(); try{ (await listSampleLibrary()).forEach(e=>m.set(e.id, e.name||'Sample')); }catch(e){} return m; }
async function psRender(){
  const names=await psSampleNames(), c=$id('psChg'), cur=psOwn();
  if(psDirty()){
    c.hidden=false;
    c.innerHTML='<div><b>Geändert:</b> <span></span> – noch nicht gespeichert</div><div class="kc-row">'+(cur ? '<button class="pri" id="psCs">Speichern</button>' : '')+'<button id="psCa"'+(cur ? '' : ' class="pri"')+'>Als neues Set</button></div>';
    c.querySelector('span').textContent='„'+PADSET.name+'“';
    if(cur) $id('psCs').onclick=()=>psSaveCur(); $id('psCa').onclick=()=>psSaveAs();
  } else { c.hidden=true; c.innerHTML=''; }
  const L=$id('psList'); L.innerHTML='';
  const now=psNow(), W=$id('psWerk'); W.innerHTML='';
  PS_WERK.forEach(s=>{ // Werk-Sets (#118): nur laden; geändert → „Als neues Set“
    const act=s.id===PADSET.id, r=document.createElement('div'); r.className='kit-chip'+(act ? ' active' : '');
    r.innerHTML='<div class="ps-mini" aria-hidden="true">'+(act ? now.pads : s.pads).map(x=>'<i'+(x ? ' class="f"' : '')+'></i>').join('')+'</div><div class="grow"><div class="kn"></div><div class="kd"></div></div>';
    r.querySelector('.kn').textContent=s.name; r.querySelector('.kd').textContent=s.desc;
    r.onclick=()=>{ if(act){ psHide(); return; } psGuard(async()=>{ psHide(); await psLoad(s); }); };
    W.appendChild(r); });
  PS_LIST.forEach(s=>{
    const act=s.id===PADSET.id, pads=act ? now.pads : s.pads, f=pads.filter(Boolean), nm=[...new Set(f.map(id=>names.get(id)||'fehlt'))];
    const r=document.createElement('div'); r.className='kit-chip'+(act ? ' active' : '');
    r.innerHTML='<div class="ps-mini" aria-hidden="true">'+pads.map(x=>'<i'+(x ? ' class="f"' : '')+'></i>').join('')+'</div>'
      +'<div class="grow"><div class="kn"></div><div class="kd"></div></div>'
      +'<button class="kib" data-a="ren" title="Umbenennen" aria-label="Umbenennen">'+UI_IC.ren+'</button>'
      +'<button class="kib" data-a="dup" title="Kopie" aria-label="Kopie">'+UI_IC.dup+'</button>'
      +'<button class="kib d" data-a="del" title="Löschen" aria-label="Löschen">'+UI_IC.del+'</button>';
    r.querySelector('.kn').textContent=s.name;
    r.querySelector('.kd').textContent=f.length ? f.length+' Pad'+(f.length>1?'s':'')+' · '+nm.slice(0,3).join(', ')+(nm.length>3 ? ' …' : '') : 'leer';
    r.onclick=()=>{ if(act){ psHide(); return; } psGuard(async()=>{ psHide(); await psLoad(s); }); };
    r.querySelector('[data-a=ren]').onclick=e=>{ e.stopPropagation();
      rhNameSheet('Pad-Set umbenennen', s.name, async v=>{ const name=uniqueName(v, new Set(PS_LIST.filter(x=>x.id!==s.id).map(x=>x.name)));
        await psPut(Object.assign({}, s, {name})); if(act){ PADSET.name=name; psRemember(); } psMark(); psRender(); }); };
    r.querySelector('[data-a=dup]').onclick=async e=>{ e.stopPropagation(); const t=Date.now();
      const y=Object.assign({}, s, act ? now : {}, {id:genId(), name:uniqueName(s.name+' KOPIE', new Set(PS_LIST.map(x=>x.name))), created:t, savedAt:t});
      await psPut(y); psRender(); hmToast('Kopie „'+y.name+'“ angelegt'); };
    r.querySelector('[data-a=del]').onclick=async e=>{ e.stopPropagation();
      await psDel(s.id); if(act){ PADSET={id:null, name:s.name}; psRemember(); } psMark(); psRender();
      hmToast('„'+s.name+'“ gelöscht'+(act ? ' · Pads bleiben belegt' : ''), true, async()=>{ await psPut(s); if(act){ PADSET={id:s.id, name:s.name}; psRemember(); } psMark(); if(psOpen()) psRender(); }); };
    L.appendChild(r);
  });
  const nw=document.createElement('div'); nw.className='kit-chip new'; nw.textContent='+ Neues leeres Set';
  nw.onclick=()=>psGuard(()=>{ psClearAll(); PADSET={id:null, name:'NEUES SET'}; psRemember(); psMark(); psHide(); hmToast('Neues leeres Set – leeres Pad antippen = Sample wählen'); });
  L.appendChild(nw);
}
