// ===== Meine Samples (#78, Mockup docs/mockups/issue-78.html A) =====
// Regel „erst der Platz, dann die Quelle“: Pad, Sampler-Spur, Taste und Drum-Zeile öffnen dieselbe Auswahl
// (Aufnehmen · Datei laden · Meine Samples). Die Bibliothek wird nur dort verwaltet (⋯ je Sample:
// Bearbeiten · Umbenennen · Löschen, „benutzt: …“). Hier: Bausteine dafür + Pad-Sheet. Nur Oberfläche, keine Audio-Knoten
// außer dem Vorhören (eine BufferSource auf master, wie im Sample-Editor).
const MS_IC={ stop:'<svg class="uic" viewBox="0 0 24 24" aria-hidden="true"><rect x="7" y="7" width="10" height="10" fill="currentColor" stroke="none"/></svg>',
  rec:'<svg class="uic" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="6" fill="currentColor" stroke="none"/></svg>',
  file:'<svg class="uic" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20V9M7 14l5-5 5 5M5 4h14"/></svg>' };

// ---- Anhören (ein Sample zur Zeit) ----
let MS_PL=null;
function msHearing(id){ return !!MS_PL && MS_PL.id===id; }
function msHearStop(){ if(!MS_PL) return; const p=MS_PL; MS_PL=null; try{ p.src.stop(); }catch(_){} }
async function msHear(id, cb){
  const same=msHearing(id); msHearStop(); if(same){ if(cb) cb(); return; }
  try{
    const e=await loadSampleLibraryEntry(id); if(!e) return;
    await Promise.resolve(initAudio()); if(audioCtx.state!=='running') await audioCtx.resume();
    const buf=await audioCtx.decodeAudioData(await e.blob.arrayBuffer()), src=audioCtx.createBufferSource();
    src.buffer=buf; src.connect(master); src.start(audioCtx.currentTime+0.01, Math.min(e.offsetStart||0, buf.duration));
    MS_PL={id, src}; src.onended=()=>{ if(MS_PL && MS_PL.src===src){ MS_PL=null; if(cb) cb(); } };
  }catch(err){ console.warn('Anhören fehlgeschlagen', err); }
  if(cb) cb();
}

// ---- Wo wird ein Sample benutzt? (Pads, Sampler-Spuren/Tasten, Drum-Zeilen des geladenen Sets) ----
function msUsedOn(id){
  const u=[], k='lib:'+id;
  padSampleId.forEach((x,i)=>{ if(x===id) u.push('Pad '+(i+1)); });
  TRACKS.forEach(t=>{ if(trInstKey(t)!=='sampler') return;
    if(smpIsKeys(t) ? Object.values(t.smpKeys||{}).includes(k) : t.smp===k) u.push(trTitle(t)); });
  Object.keys(drumSet.voices||{}).forEach(r=>{ const v=drumSet.voices[r]; if(v && v.t==='smp' && v.sampleId===id){ const tr=TRACKS.find(t=>t.id===r); u.push(tr ? trLabel(tr) : r); } });
  if(typeof psUsing==='function') u.push(...psUsing(id)); // gespeicherte Pad-Sets (#117)
  return u;
}

// ---- ⋯ eines Samples: benutzt · Bearbeiten · Umbenennen · Löschen ----
function msActs(id, name, refresh){
  const a=document.createElement('div'); a.className='ms-acts';
  const u=msUsedOn(id), info=document.createElement('div'); info.className='ms-u'; info.textContent=u.length ? 'benutzt: '+u.join(', ') : 'nirgends benutzt';
  const row=document.createElement('div'); row.className='ms-ab';
  row.innerHTML='<button data-a="ed">'+UI_IC.trim+'Bearbeiten</button><button data-a="rn">'+UI_IC.ren+'Umbenennen</button><button class="del" data-a="del">'+UI_IC.del+'Löschen</button>';
  row.querySelector('[data-a=ed]').onclick=()=>{ smpPickClose(); closeSheets(); openSampleEditor({sampleId:id}); };
  row.querySelector('[data-a=del]').onclick=()=>msDelete(id, refresh);
  row.querySelector('[data-a=rn]').onclick=()=>{
    row.innerHTML='<input class="ms-in" maxlength="40" autocomplete="off" spellcheck="false" aria-label="Name"><button class="ok" data-a="ok">OK</button>';
    const inp=row.querySelector('input'), ok=row.querySelector('[data-a=ok]'); inp.value=name||'';
    const go=async()=>{ const n=inp.value.trim(); if(n && n!==name) await msRename(id, n); if(refresh) refresh(); };
    ok.onclick=go; inp.addEventListener('keydown', e=>{ if(e.key==='Enter') go(); });
    setTimeout(()=>{ inp.focus(); inp.select(); }, 30);
  };
  a.appendChild(info); a.appendChild(row);
  return a;
}
async function msRename(id, n){
  const e=await loadSampleLibraryEntry(id); if(!e) return;
  e.name=n; await saveSampleLibraryEntry(e);
  const S=SMPL['lib:'+id]; if(S) S.name=n;
  padSampleId.forEach((x,i)=>{ if(x===id){ padSamples[i].name=n; updatePadUI(i); } }); // Pads zeigen den Namen (#117)
  if(typeof trMenuRefresh==='function') trMenuRefresh();
}
// Löschen (früher smpLibDelete, #6): Pads mit dem Sample werden leer, Drum-Zeilen folgen wieder dem Kit,
// Sampler-Spuren zeigen „Sample fehlt“. Kein Rückfrage-Dialog, Rückgängig im Toast stellt alles wieder her.
async function msDelete(id, refresh){
  const e=await loadSampleLibraryEntry(id); if(!e) return;
  const used=Object.keys(drumSet.voices).filter(k=>{ const v=drumSet.voices[k]; return v && v.t==='smp' && v.sampleId===id; });
  const prev=used.map(k=>[k, drumSet.voices[k], drumSet.buffers[k]]), wasDirty=new Map(DRUM_TRACKS.map(d=>[d,d.set.dirty]));
  const pads=[]; padSampleId.forEach((x,i)=>{ if(x===id) pads.push(i); });
  msHearStop(); await deleteSampleLibraryEntry(id);
  used.forEach(k=>{ delete drumSet.voices[k]; delete drumSet.buffers[k]; dsMarkDirty(k); });
  pads.forEach(padClear); samplerInvalidate(id);
  const ref=()=>{ if(drumSetOverlay.classList.contains('open')) dsRender(); if(refresh) refresh(); };
  ref();
  hmToast('„'+(e.name||'Sample')+'“ gelöscht', true, async()=>{
    await saveSampleLibraryEntry(e);
    prev.forEach(([k,v,b])=>{ drumSet.voices[k]=v; if(b) drumSet.buffers[k]=b; });
    if(used.length){ wasDirty.forEach((w,d)=>{ d.set.dirty=w; }); updateKitLabel(); if(!dtActive().set.dirty) dsDirty.textContent=''; }
    for(const i of pads) await applySampleToPad(i, e);
    samplerInvalidate(id); ref();
  });
}

// ---- Aufnehmen · Datei laden: Sample-Editor für genau diesen Platz ----
// t = {pad:i} | {sampler:tr, key:n|null} | {drum:zeilenId}
function msEdit(t, file){
  smpPickClose(); closeSheets(); if(t.drum) dsSheet.classList.remove('open');
  openSampleEditor({sampleId:null, forPad:t.pad!=null ? t.pad : null, forSampler:t.sampler||null, forKey:t.key!=null ? t.key : null, forDrum:t.drum||null});
  if(file) seImportInput.click(); // Dateiauswahl gleich öffnen (Editor ist ohne await schon offen)
}
function msSrcRow(t){
  const d=document.createElement('div'); d.className='ms-src';
  d.innerHTML='<button class="rec" data-s="rec">'+MS_IC.rec+'Aufnehmen</button><button data-s="file">'+MS_IC.file+'Datei laden</button>';
  d.querySelectorAll('[data-s]').forEach(b=>b.onclick=()=>msEdit(t, b.dataset.s==='file'));
  return d;
}

// ---- Pads ----
// Wahl aus „Meine Samples“: sofort aufs Pad, anspielen, Rückgängig im Toast
async function padPick(i, id){
  const e=await loadSampleLibraryEntry(id); if(!e) return;
  const prev=padSampleId[i]; await applySampleToPad(i, e); playPad(i);
  hmToast('Pad '+(i+1)+': „'+(e.name||'Sample')+'“', true, async()=>{
    const p=prev ? await loadSampleLibraryEntry(prev) : null; if(p) await applySampleToPad(i, p); else padClear(i); });
}
// Belegtes Pad, ⋯: Karte (antippen = hören) · Anderes Sample · Bearbeiten · Pad leeren (wie Taste-Sheet #76)
async function padSheetOpen(i){
  const id=padSampleId[i]; if(!id || !padSamples[i].buffer){ smpPickOpenPad(i); return; }
  const e=await loadSampleLibraryEntry(id).catch(()=>null), nm=(e && e.name) || 'Sample';
  $id('padShT').textContent='Pad '+(i+1);
  const B=$id('padShB'); B.innerHTML='';
  const w=document.createElement('button'); w.className='smp-kcard'; w.setAttribute('aria-label','Anhören');
  w.innerHTML='<div class="smp-kh"><b class="smp-tg">'+(i+1)+'</b><span class="smp-kn"></span><span class="smp-kp">'+UI_IC.play+'</span></div><canvas width="600" height="96"></canvas>';
  w.querySelector('.smp-kn').textContent=nm; w.onclick=()=>playPad(i); B.appendChild(w);
  msWave(w.querySelector('canvas'), padSamples[i].buffer, padSamples[i].offset);
  const a=document.createElement('div'); a.className='smp-krow';
  a.innerHTML='<button class="act" data-x="pick">'+UI_IC.swap+'Anderes Sample</button><button class="act" data-x="edit">'+UI_IC.trim+'Bearbeiten</button>';
  a.querySelector('[data-x=pick]').onclick=()=>{ closeSheets(); smpPickOpenPad(i); };
  a.querySelector('[data-x=edit]').onclick=()=>{ closeSheets(); openSampleEditor({sampleId:id, forPad:i}); };
  B.appendChild(a);
  const c=document.createElement('button'); c.className='smp-kclr'; c.innerHTML=UI_IC.del+'Pad leeren';
  c.onclick=()=>{ closeSheets(); padClear(i); hmToast('Pad '+(i+1)+' geleert', true, async()=>{ const p=await loadSampleLibraryEntry(id); if(p) await applySampleToPad(i, p); }); };
  B.appendChild(c);
  if(!$id('padSheet').classList.contains('open')) openSheet('padSheet');
}
$id('padShX').addEventListener('click', closeSheets);
function msWave(cv, buf, off){
  if(!buf || !cv) return;
  const x=cv.getContext('2d'), d=buf.getChannelData(0), W=cv.width, H=cv.height, a=Math.floor((off||0)*buf.sampleRate), L=Math.max(1, d.length-a);
  x.clearRect(0,0,W,H); x.fillStyle='#8be86a';
  for(let i=0;i<W;i++){ let m=0; const s0=a+Math.floor(i*L/W), s1=a+Math.floor((i+1)*L/W); for(let j=s0;j<s1;j+=2) m=Math.max(m,Math.abs(d[j]||0));
    const h=Math.max(1,m*H*0.95); x.fillRect(i,(H-h)/2,1,h); }
}
