"use strict";
// Teilen per Link (#32, Mockup docs/mockups/issue-32.html): Sheet #shSheet zum Teilen (Karte „Aktueller Beat“,
// ⋯ der Beat- und Song-Zeilen) und zum Öffnen eines geteilten Links (Laden als Entwurf mit Rückgängig, In Beats/Songs speichern).
const SH_IC={
  send:'<svg viewBox="0 0 24 24"><circle cx="18" cy="5" r="2.6"/><circle cx="6" cy="12" r="2.6"/><circle cx="18" cy="19" r="2.6"/><path d="M8.3 10.8l7.4-4.3M8.3 13.2l7.4 4.3"/></svg>',
  link:'<svg viewBox="0 0 24 24"><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/></svg>',
  play:'<svg viewBox="0 0 24 24"><path d="M8 5l11 7-11 7z" fill="currentColor" stroke="none"/></svg>',
  save:'<svg viewBox="0 0 24 24"><path d="M5 4h11l3 3v13H5z"/><path d="M8 4v5h7V4M8 20v-6h8v6"/></svg>'
};
const SH_LONG=8000; // ab hier kürzen manche Messenger den Link
const shSheet=$id('shSheet');
function shKb(n){ return (n/1024).toLocaleString('de-DE',{maximumFractionDigits:1})+' KB'; }
function shEl(tag, cls, txt){ const e=document.createElement(tag); if(cls) e.className=cls; if(txt!=null) e.textContent=txt; return e; }
function shHead(title){
  shSheet.innerHTML=''; const h=shEl('div','sh'); h.appendChild(shEl('span',null,title));
  const x=shEl('button','shx','✕'); x.setAttribute('aria-label','Schließen'); x.onclick=closeSheets; h.appendChild(x); shSheet.appendChild(h);
}
function shBtn(cls, ic, txt, fn){ const b=shEl('button','act'+(cls?' '+cls:'')); b.innerHTML=ic; b.appendChild(document.createTextNode(txt)); b.onclick=fn; return b; }
async function shCopy(text){
  try{ await navigator.clipboard.writeText(text); return true; }catch(e){}
  try{ const t=document.createElement('textarea'); t.value=text; t.style.position='fixed'; t.style.opacity='0'; document.body.appendChild(t); t.select();
    const r=document.execCommand('copy'); t.remove(); return r; }catch(e){ return false; }
}
// Teilen-Sheet für einen Beat oder Song (d = gespeicherte bzw. gesammelte Daten)
async function shareOpen(kind, d){
  const url=location.origin+location.pathname+await shareEncode(kind, d), song=kind==='song';
  shHead(song?'Song teilen':'Beat teilen');
  shSheet.appendChild(shEl('div','sh-nm', d.name || (song?'Song':'Neuer Beat')));
  const ch=shEl('div','sh-chips'); ch.appendChild(shEl('span','sh-chip ok','Link · '+shKb(url.length)));
  ch.appendChild(shEl('span','sh-chip','ohne Konto')); ch.appendChild(shEl('span','sh-chip','ohne Server')); shSheet.appendChild(ch);
  const l=shEl('div','sh-lnk'); l.innerHTML=SH_IC.link; l.appendChild(shEl('span',null,url)); shSheet.appendChild(l);
  if(shareHasOwnSamples(d)) shSheet.appendChild(shEl('div','sh-warn','Eigene Samples reisen nicht mit – beim Empfänger fehlen diese Klänge.'));
  else shSheet.appendChild(shEl('div','hl','Tempo, Spuren, Noten, Kit, Sounds und Mixer sind drin. Eigene Samples nicht.'));
  if(url.length>SH_LONG) shSheet.appendChild(shEl('div','sh-warn','Sehr langer Link – manche Messenger kürzen ihn. Dann lieber als Datei exportieren.'));
  const acts=shEl('div','acts');
  // Teilen-Menü wechselt in eine andere App; der Beat läuft weiter (App-Wechsel: transportBackground)
  if(navigator.share) acts.appendChild(shBtn('', SH_IC.send, 'Teilen …', async()=>{ try{ await navigator.share({title:d.name||'Drumstar', url}); }catch(e){} }));
  acts.appendChild(shBtn(navigator.share?'sec':'', SH_IC.link, 'Link kopieren', async()=>{ hmToast(await shCopy(url)?'Link kopiert':'Kopieren nicht möglich'); }));
  shSheet.appendChild(acts);
  openSheet('shSheet');
}
// Aktueller Beat (Karte im Beats-Fenster): Name aus dem Feld, sonst geladener Name
function shareCurrent(){
  const n=(pbName.value.trim() || (currentLoadedPatternName||'').replace(/^♫\s*/,'') || 'Neuer Beat').slice(0,40);
  shareOpen('beat', collectPatternData(n, null));
}
$id('patternShareBtn').addEventListener('click', shareCurrent);

// ---- Empfangen: Drumstar mit #b=… / #s=… geöffnet ----
function shSnapshot(){
  if(currentSongId || pbKind()==='song') return {song:true, d:songCollect(currentSongName, currentSongId), id:currentSongId, name:currentSongName};
  return {song:false, d:collectPatternData(currentLoadedPatternName, currentLoadedPatternId), id:currentLoadedPatternId, name:currentLoadedPatternName};
}
function shRestore(p){
  if(p.song){ songApply(p.d); songSetCurrent(p.id, p.name); songRefreshList(); }
  else { applyPatternData(p.d); if(currentSongId) songSetCurrent(null,null); setCurrentLoadedPattern(p.id, p.name); }
}
function shareRecvOpen(kind, d){
  const song=kind==='song';
  shHead(song?'Geteilter Song':'Geteilter Beat');
  shSheet.appendChild(shEl('div','sh-nm', d.name));
  const ch=shEl('div','sh-chips');
  if(isFinite(+d.bpm)) ch.appendChild(shEl('span','sh-chip ok', Math.round(+d.bpm)+' BPM'));
  if(song) ch.appendChild(shEl('span','sh-chip','Song'));
  else ch.appendChild(shEl('span','sh-chip', (+d.patternLength||16)+' Steps'+(gridOk(d.grid)!==4 ? ' · '+GRID_NAME[d.grid] : '')));
  const names=['DRUMS','PERC'].concat((Array.isArray(d.drt)?d.drt:[]).map(x=>x&&(x.name||x.id)))
    .concat((Array.isArray(d.mel)?d.mel:[{inst:'arp'},{inst:'cosmic'},{inst:'piano'}]).map(m=>m&&(m.label||(INSTR[m.inst]&&INSTR[m.inst].name)||m.inst)));
  names.filter(Boolean).slice(0,12).forEach(n=>ch.appendChild(shEl('span','sh-chip',String(n).toUpperCase().slice(0,12))));
  shSheet.appendChild(ch);
  if(shareHasOwnSamples(d)) shSheet.appendChild(shEl('div','sh-warn','Enthält eigene Samples des Absenders – diese fehlen hier.'));
  shSheet.appendChild(shEl('div','hl', 'Dein aktueller '+(song?'Song':'Beat')+' bleibt erhalten: Laden lässt sich rückgängig machen.'));
  const acts=shEl('div','acts');
  acts.appendChild(shBtn('', SH_IC.play, 'Laden', ()=>{
    const prev=shSnapshot();
    closeSheets(); closeAllOverlays();
    if(song){ songApply(d); songSetCurrent(null, d.name); songRefreshList(); switchTab('song'); }
    else { applyPatternData(d); if(currentSongId) songSetCurrent(null,null); setCurrentLoadedPattern(null, d.name); switchTab('pattern'); }
    syncBottomBarVisibility();
    hmToast('„'+d.name+'“ geladen', true, ()=>shRestore(prev));
  }));
  acts.appendChild(shBtn('sec', SH_IC.save, song?'In Songs speichern':'In Beats speichern', async()=>{
    closeSheets(); let name;
    if(song){ const names=new Set((await songAll()).map(s=>s.name)); name=uniqueName(d.name,names);
      await songPut(Object.assign({}, d, {id:genId(), name, kind:'song', savedAt:Date.now()})); songRefreshList(); }
    else { const names=new Set((await listPatternsFromIndexedDB()).map(p=>p.name)); name=uniqueName(d.name,names);
      await savePatternToIndexedDB(Object.assign({}, d, {id:genId(), name, savedAt:Date.now()})); refreshPatternList(); }
    hmToast('Gespeichert als „'+name+'“');
  }));
  shSheet.appendChild(acts);
  openSheet('shSheet');
}
// Prüft die Adresse auf einen Teilen-Link; entfernt ihn sofort (Neuladen lädt ihn nicht erneut).
async function shareCheckHash(){
  const h=location.hash; if(!/^#[bs]=/.test(h)) return;
  try{ history.replaceState(null, '', location.pathname+location.search); }catch(e){}
  try{ const r=await shareDecode(h); if(r) shareRecvOpen(r.kind, r.data); }
  catch(err){ console.warn('Teilen-Link ungültig:', err); hmToast('Link ungültig oder unvollständig'); }
}
window.addEventListener('hashchange', shareCheckHash);
