"use strict";
// Oberflächen-Elemente je Spur (Übersicht, Mixer) liegen nicht an der Spur selbst,
// damit TRACKS ohne Oberfläche nutzbar bleibt (Vorbereitung freie Spuren, #13).
// Spur-ID → {ovRow, ovCells, ovLab, mixFaderEl, mixMeter, mixMuteBtn, mixSoloBtn}.
// Audio-Knoten (bus, _fxN, _arpAmp …) bleiben an der Spur.
const TR_UI=new Map();
function trUi(tr){ let u=TR_UI.get(tr.id); if(!u){ u={}; TR_UI.set(tr.id,u); } return u; }

// Globale Regler
let bpm=128, swing=0, masterVol=0.85, humanize=0;
let masterVolKnobRef=null, mixerMasterFaderEl=null; // für bidirektionale Sync mit dem Mixer-Master-Fader
let masterMuted=false, masterMuteBtnEl=null;
function setMasterVol(v){
  masterVol=v;
  if(master) master.gain.value = masterMuted ? 0 : v;
  if(masterVolKnobRef) masterVolKnobRef.setValue(v);
  if(mixerMasterFaderEl && Number(mixerMasterFaderEl.value)!==v) mixerMasterFaderEl.value=v;
}
function setMasterMuted(m){
  masterMuted=m;
  if(master) master.gain.value = masterMuted ? 0 : masterVol;
  if(masterMuteBtnEl) masterMuteBtnEl.classList.toggle('on', masterMuted);
}
masterVolKnobRef={setValue(){ syncSettingsUI(); }};

// =========================================================================
// TEMPO — digitale Anzeige statt Drehregler. Ersetzt den früheren TEMPO-Knob:
// kleine Kachel in der Transport-Leiste (zeigt nur die Zahl, öffnet per Klick
// ein Vollbild-Overlay), darin Tap-Tempo, ±1-Stepper, Slider (60–200) und
// Zifferneingabe. setBpm() ist die EINZIGE Stelle, die bpm ändert — von hier
// aus werden alle Anzeigen (LCD-Kopfzeile, Kachel, Overlay-Ziffer, Slider)
// synchron gehalten, egal ob Tap/Stepper/Slider/Keypad/Pattern-Load ausgelöst hat.
function setBpm(v){
  bpm=Math.min(200, Math.max(60, Math.round(v)));
  tempoChipVal.textContent=bpm;
  tempoOverlayNum.textContent=bpm;
  tempoOverlaySlider.value=bpm;
  if(audioCtx) updateDelayTime();
}
const tempoControl=document.getElementById('tempoControl');
const tempoChipVal=document.getElementById('tempoChipVal');
const tempoOverlay=document.getElementById('tempoOverlay');
const tempoOverlayCloseBtn=document.getElementById('tempoOverlayCloseBtn');
const tempoOverlayNum=document.getElementById('tempoOverlayNum');
const tempoOverlayNumInput=document.getElementById('tempoOverlayNumInput');
const tempoOverlayMinus=document.getElementById('tempoOverlayMinus');
const tempoOverlayPlus=document.getElementById('tempoOverlayPlus');
const tempoOverlayTap=document.getElementById('tempoOverlayTap');
const tempoOverlayTapFeedback=document.getElementById('tempoOverlayTapFeedback');
const tempoOverlaySlider=document.getElementById('tempoOverlaySlider');

function openTempoOverlay(){ tempoOverlay.classList.add('open'); syncBottomBarVisibility(); }
function closeTempoOverlay(){
  tempoOverlay.classList.remove('open');
  syncBottomBarVisibility();
  closeTempoNumInput(false);
}
tempoControl.addEventListener('click', openTempoOverlay);
tempoControl.addEventListener('keydown', e=>{ if(e.key==='Enter' || e.key===' ') openTempoOverlay(); });
tempoOverlayCloseBtn.addEventListener('click', closeTempoOverlay); // Schließen-Button: immer oben rechts im Overlay-Header

tempoOverlayMinus.addEventListener('click', ()=>setBpm(bpm-1));
tempoOverlayPlus.addEventListener('click', ()=>setBpm(bpm+1));
tempoOverlaySlider.addEventListener('input', ()=>setBpm(parseInt(tempoOverlaySlider.value,10)));

// Tap-Tempo: Mittelwert der letzten (max. 8) Tap-Intervalle, Pause >2s setzt zurück.
let tempoTaps=[];
let tempoTapResetTimer=null;
tempoOverlayTap.addEventListener('click', ()=>{
  const now=performance.now();
  tempoTaps.push(now);
  if(tempoTaps.length>1 && (now-tempoTaps[tempoTaps.length-2])>2000) tempoTaps=[now];
  if(tempoTaps.length>8) tempoTaps.shift();
  if(tempoTaps.length>=2){
    const intervals=[];
    for(let i=1;i<tempoTaps.length;i++) intervals.push(tempoTaps[i]-tempoTaps[i-1]);
    const avg=intervals.reduce((a,b)=>a+b,0)/intervals.length;
    setBpm(60000/avg);
    tempoOverlayTapFeedback.textContent=tempoTaps.length+' Taps erkannt';
  } else {
    tempoOverlayTapFeedback.textContent='nochmal tippen…';
  }
  clearTimeout(tempoTapResetTimer);
  tempoTapResetTimer=setTimeout(()=>{ tempoOverlayTapFeedback.textContent=''; tempoTaps=[]; }, 2200);
});

// Zifferneingabe: Tap auf die große Zahl blendet ein <input type="number"> ein und
// fokussiert es — auf dem Handy öffnet das die native Ziffern-Tastatur (inputmode="numeric"),
// statt ein eigenes Nummernfeld nachzubauen. Optisch identisch zur LCD-Ziffer gestylt,
// damit der Wechsel nicht auffällt.
function openTempoNumInput(){
  tempoOverlayNumInput.value=bpm;
  tempoOverlayNum.style.display='none';
  tempoOverlayNumInput.classList.add('open');
  tempoOverlayNumInput.focus();
  tempoOverlayNumInput.select();
}
let tempoNumIgnoreNextBlur=false;
function closeTempoNumInput(apply){
  if(apply && tempoOverlayNumInput.value!==''){
    setBpm(parseInt(tempoOverlayNumInput.value,10));
  } else if(!apply){
    tempoNumIgnoreNextBlur=true; // Escape/Abbruch: der folgende programmatische blur() darf NICHT nochmal übernehmen
  }
  tempoOverlayNumInput.classList.remove('open');
  tempoOverlayNum.style.display='';
  tempoOverlayNumInput.blur();
}
tempoOverlayNum.addEventListener('click', openTempoNumInput);
tempoOverlayNum.addEventListener('keydown', e=>{ if(e.key==='Enter' || e.key===' ') openTempoNumInput(); });
tempoOverlayNumInput.addEventListener('blur', ()=>{
  if(tempoNumIgnoreNextBlur){ tempoNumIgnoreNextBlur=false; return; }
  closeTempoNumInput(true);
});
tempoOverlayNumInput.addEventListener('keydown', e=>{
  if(e.key==='Enter'){ e.preventDefault(); closeTempoNumInput(true); }
  if(e.key==='Escape'){ e.preventDefault(); closeTempoNumInput(false); }
});
setBpm(bpm); // initiale Anzeige synchronisieren

// Geteilte Mute/Solo-Toggle-Funktionen: aktualisieren sowohl die Overview-Buttons
// als auch die (später gebauten) Mixer-Kanalzug-Buttons, damit beide Ansichten
// immer denselben Zustand zeigen, egal wo zuerst geklickt wurde.
function toggleTrackMute(tr){
  tr.muted=!tr.muted; syncTbMS();
  if(trUi(tr).ovRow) trUi(tr).ovRow.classList.toggle('muted', tr.muted);
  if(trUi(tr).mixMuteBtn) trUi(tr).mixMuteBtn.classList.toggle('on', tr.muted);
}
function toggleTrackSolo(tr){
  tr.solo=!tr.solo;
  if(trUi(tr).mixSoloBtn) trUi(tr).mixSoloBtn.classList.toggle('on', tr.solo);
  refreshSoloVisuals();
}
// Zentrale Stelle für Lautstärkeänderungen (egal ob per Track-Detail-Knob oder
// Mixer-Fader ausgelöst) — hält beide UIs synchron, ohne dass Duplizierung/
// Rundungs-Drift zwischen zwei separaten Zustandskopien entstehen kann.
function setTrackVol(tr, v){
  tr.vol=v; if(synIs(tr)) synGain(tr);   // Plugin-Spuren: Pegel am eigenen Gain (Stimmen lesen tr.vol nicht)
  if(trUi(tr).mixFaderEl && Number(trUi(tr).mixFaderEl.value)!==v) trUi(tr).mixFaderEl.value=v;
}

// =========================================================================
// UI: OVERVIEW — glanceable, Track-Auswahl + Volume-Regler pro Sound
// =========================================================================
const overviewEl=document.getElementById('overview');
// Zeile je Spur; Index erst beim Antippen bestimmen (Spuren kommen und gehen, #13). before = Zeile, vor der eingefügt wird
function ovRowMake(tr, before){
  const row=document.createElement('div'), sel=()=>selectTrack(TRACKS.indexOf(tr));
  row.className='ov-row'; row.style.setProperty('--tc', tr.color);
  const lab=document.createElement('div'); lab.className='ov-label'; lab.textContent=trShort(tr); trUi(tr).ovLab=lab;
  lab.addEventListener('click', sel);
  row.appendChild(lab);
  trUi(tr).ovRow=row; ovCellsMake(tr);
  row.addEventListener('click', (e)=>{ if(e.target===row) sel(); });
  overviewEl.insertBefore(row, before||null);
}
// Zellen der Zeile im Raster der Spur (Drums: Felder je Schlag × 4, Melodiespuren immer 16, #81)
function ovCellsMake(tr){
  const u=trUi(tr), n=trBar(tr), g=n/4; (u.ovCells||[]).forEach(c=>c.remove()); u.ovCells=[];
  u.ovRow.style.setProperty('--n', n);
  for(let s=0;s<n;s++){ const c=document.createElement('div'); c.className='ov-cell'+(g!==4 && s && s%g===0 ? ' bt' : ''); c.addEventListener('click', ()=>selectTrack(TRACKS.indexOf(tr)));
    u.ovRow.appendChild(c); u.ovCells.push(c); }
}
// Seite der Spur in der Übersicht zeichnen
function ovPaint(tr){
  const u=trUi(tr), n=trBar(tr), o=currentPage*n; if(u.ovCells.length!==n) ovCellsMake(tr);
  for(let s=0;s<n;s++){ updateStepVisual(u.ovCells[s], tr.steps[o+s]); ratMark(u.ovCells[s],tr,o+s); }
}
TRACKS.forEach(tr=>ovRowMake(tr)); arrGroupsBuild(); // setzt data-idx
// Zeigt an, welche Spuren durch aktive Solo-Schaltung(en) gerade stummgeschaltet
// sind (alle nicht-solierten, sobald mindestens eine Spur soliert ist).
function refreshSoloVisuals(){
  const anySolo=TRACKS.some(t=>t.solo); syncTbMS(); if(typeof mixerSyncGrpSolo==='function') mixerSyncGrpSolo();
  TRACKS.forEach(tr=>{
    trUi(tr).ovRow.classList.toggle('solo-dim', anySolo && !tr.solo); trUi(tr).ovRow.classList.toggle('solo', !!tr.solo);
  });
}
// Aktualisiert nur die Step-Anzeige einer einzelnen Spur (Overview-Zeile +
// großes Grid, falls diese Spur gerade aktiv ausgewählt ist) — genutzt vom
// Pro-Spur-Random-Button, damit nicht das ganze UI neu gerendert werden muss.
function refreshTrackStepVisuals(tr){
  ovPaint(tr);
  if(tr===TRACKS[activeTrackIdx]) renderBigGrid();
}

// =========================================================================
// UI: TRACK-DETAIL-BAR
// =========================================================================
const tbName=document.getElementById('tbName'), tbDot=document.getElementById('tbDot');
const tbPreview=document.getElementById('tbPreview');
const lcdKit=document.getElementById('lcdKit');
const kitPickerList=document.getElementById('kitPickerList');
const kitPickerOverlay=document.getElementById('kitPickerOverlay');
const soundPickerOverlay=document.getElementById('soundPickerOverlay');
function soundPickerRefresh(){
  const tr=grpSoundTr(patternGroup), S=trInst(tr).sounds(), box=document.getElementById('soundPickerList'); box.innerHTML='';
  Object.keys(S).forEach(id=>{
    const k=S[id], chip=document.createElement('div'); chip.className='kit-chip'+(tr.sound===id?' active':'');
    chip.innerHTML='<div class="kn">'+k.name+'</div><div class="kd">'+k.desc+'</div>';
    chip.addEventListener('click', ()=>{ keysSetSound(tr,id); soundPickerRefresh(); });
    box.appendChild(chip);
  });
}
function keysSetSound(tr,id){
  if(tr.sound!==id){ tr.sound=id; Object.assign(tr,KEY_SOUNDS[id].def); }
  updateKitLabel();
  Promise.resolve(initAudio()).then(()=>{ if(audioCtx.state!=='running') audioCtx.resume(); if(isPlaying) return;
    const t=audioCtx.currentTime+0.02; [0,4,7].forEach((n,i)=>pianoVoice(tr,t+i*0.015,n+12,0.8,0.9)); });
}
document.getElementById('soundPickerCloseBtn').addEventListener('click', ()=>{ soundPickerOverlay.classList.remove('open'); syncBottomBarVisibility(); });
Object.keys(KITS).forEach(kitId=>{
  const kit=KITS[kitId]; // welche Kits eine Drum-Spur anbietet: kitPickerRefresh (kitFits)
  const chip=document.createElement('div');
  chip.className='kit-chip';
  chip.innerHTML='<div class="kn">'+kit.name+'</div><div class="kd">'+kit.desc+'</div>';
  if(kit.samples){
    chip.classList.add('smp');
    chip.innerHTML='<div class="kt"><div class="grow"><div class="kn">'+kit.name+'</div><div class="kd">'+kit.desc+'</div></div>'
      +'<button class="kit-kl" aria-expanded="false" aria-label="Klang dieses Kits">KLANG<svg class="uic" viewBox="0 0 24 24"><path d="M6 9l6 6 6-6"/></svg></button></div><div class="kit-opts" hidden></div>';
    chip.querySelector('.kit-kl').addEventListener('click', e=>{ e.stopPropagation(); smpOptToggle(chip); });
    chip.querySelector('.kit-opts').addEventListener('click', e=>e.stopPropagation());
  }
  chip.addEventListener('click', ()=>kitChooseGuarded(()=>applyStandardKit(kitId)));
  kit._chip=chip;
  kitPickerList.appendChild(chip);
});
smpChipIdle(); smpCheckCache();
const lcdKitBtn=document.getElementById('lcdKitBtn');
const kitPickerCloseBtn=document.getElementById('kitPickerCloseBtn');
lcdKitBtn.addEventListener('click', ()=>{ closeAllOverlays(); if(grpSoundTr(patternGroup)){ soundPickerOverlay.classList.add('open'); syncBottomBarVisibility(); soundPickerRefresh(); return; } kitPickerOverlay.classList.add('open'); syncBottomBarVisibility(); smpOptCollapse(); kitPickerRefresh(); });
kitPickerCloseBtn.addEventListener('click', ()=>{ kitPickerOverlay.classList.remove('open'); syncBottomBarVisibility(); });
const lcdPatternBtn=document.getElementById('lcdPatternBtn');
const lcdPatternName=document.getElementById('lcdPatternName');
lcdPatternBtn.addEventListener('click', ()=>{
  closeAllOverlays();
  patternsOverlay.classList.add('open');
  syncBottomBarVisibility();
  pbRender(true);
  refreshPatternList();
});
// Zentrale Stelle, die currentLoadedPatternId setzt UND die LCD-Anzeige synchron hält —
// ersetzt direkte Zuweisungen von currentLoadedPatternId an allen Aufrufstellen.
// Blendet außerdem den ↻-Button ein/aus: nur sichtbar, solange ein gespeicherter Beat
// geladen ist (bei einem frischen/neuen Pattern gibt es noch nichts zu überschreiben).
function setCurrentLoadedPattern(id, name){
  currentLoadedPatternId=id;
  currentLoadedPatternName=name;
  lcdPatternName.textContent=name||'—';
  if(typeof pbRender==='function') pbRender(true);
}

// ---- Pattern-Länge (16/32/48/64 Steps) ----
const lengthRow=document.getElementById('lengthRow');
const LENGTH_OPTIONS=[16,32,48,64];
const lengthChips={};
LENGTH_OPTIONS.forEach(len=>{
  const chip=document.createElement('div');
  chip.className='len-chip'+(len===PATTERN_LENGTH?' active':'');
  chip.textContent=len;
  chip.addEventListener('click', ()=> setPatternLength(len));
  lengthChips[len]=chip;
  lengthRow.appendChild(chip);
});
function renderLengthChips(){
  LENGTH_OPTIONS.forEach(len=> lengthChips[len].classList.toggle('active', len===PATTERN_LENGTH));
  GRIDS.forEach(g=>{ const on=g===gridN; gridChips[g].classList.toggle('active', on); gridChips[g].setAttribute('aria-pressed', on); });
}
// ---- Raster (#81, Mockup docs/mockups/issue-81.html A): Gerade · Triole · Quintole für den ganzen Beat ----
const gridChips={};
GRIDS.forEach(g=>{
  const b=document.createElement('button'); b.className='len-chip'+(g===gridN?' active':''); b.dataset.g=g; b.setAttribute('aria-pressed', g===gridN);
  b.innerHTML='<span class="gr-ic" aria-hidden="true">'+'<i></i>'.repeat(g)+'</span>'+GRID_NAME[g];
  b.addEventListener('click', ()=>gridPick(g)); gridChips[g]=b; $id('gridRow').appendChild(b);
});
// Warnung nur, wenn beim Umrechnen Schläge verloren gehen; Frage nach den Melodien nur, wenn Noten neben dem neuen Raster liegen (#108)
function gridPick(g){
  if(g===gridN) return;
  const go=mel=>{ setGrid(g); if(mel) gridMelConv(mel, g); hmToast('Raster: '+GRID_NAME[g]+(mel ? ' · mit Melodien' : ''), true); };
  const n=gridLoss(g), mel=gridMel(g);
  const loss=n ? (n===1 ? 'Bei den Drums fällt 1 Schlag' : 'Bei den Drums fallen '+n+' Schläge')+' mit einem Nachbarn zusammen, der lautere bleibt. ' : '';
  if(!mel.length){ if(!n) go(); else gridWarn('Raster „'+GRID_NAME[g]+'“: '+loss+'Rückgängig holt alles zurück.', ()=>go()); return; }
  const ml=mel.reduce((a,t)=>a+evGridConv(t.events, g, !isPoly(t), PATTERN_LENGTH).lost, 0);
  $id('hmToast').classList.remove('on');
  trSheetOpen('Melodien mitziehen?', '<div class="trs-hint gr-warn">'+mel.map(trTitle).map(escHtmlRh).join(', ')+(mel.length===1 ? ' hat' : ' haben')+' Noten, die nicht ins Raster „'+GRID_NAME[g]+'“ passen. '
    +(ml ? 'Beim Mitziehen '+(ml===1 ? 'fällt 1 Note' : 'fallen '+ml+' Noten')+' mit einer anderen zusammen. ' : '')+loss+'Rückgängig holt alles zurück.</div>'
    +'<button class="trs-go" id="grMel">Ja, mitziehen</button><button class="trs-go gr-no" id="grGo">Nein, nur Drums</button><button class="trs-go gr-no" id="grNo">Abbrechen</button>');
  $id('grMel').onclick=()=>{ closeSheets(); go(mel); }; $id('grGo').onclick=()=>{ closeSheets(); go(); }; $id('grNo').onclick=closeSheets;
}
function gridWarn(txt, go){
  $id('hmToast').classList.remove('on'); // sonst verdeckt ein alter Toast die Tasten
  trSheetOpen('Wirklich umschalten?', '<div class="trs-hint gr-warn">'+txt+'</div>'
    +'<button class="trs-go" id="grGo">Umschalten</button><button class="trs-go gr-no" id="grNo">Abbrechen</button>');
  $id('grGo').onclick=()=>{ closeSheets(); go(); }; $id('grNo').onclick=closeSheets;
}

// ---- Seiten-Navigation (nur sichtbar, wenn Pattern >16 Steps hat) ----
const pageNav=document.getElementById('pageNav');
const pageLabel=document.getElementById('pageLabel');
const pagePrevBtn=document.getElementById('pagePrevBtn');
const pageNextBtn=document.getElementById('pageNextBtn');
const pageCopyBtn=document.getElementById('pageCopyBtn');
let pagePinned=false;
const pinBtn=document.getElementById('pinBtn');
function renderPinChip(){ pinBtn.style.display = pagePinned && isPlaying ? 'block' : 'none'; }
function pinIfPlaying(){ if(isPlaying){ pagePinned=true; renderPinChip(); } }
pinBtn.addEventListener('click', ()=>{ pagePinned=false; renderPinChip(); if(isPlaying && lastDisplayStep>=0){ currentPage=Math.floor(lastDisplayStep/16); renderPageNav(); renderAllForPage(); } });
function renderPageNav(){
  const total=totalPages();
  pageNav.classList.toggle('show', total>1);
  pageLabel.textContent='Seite '+(currentPage+1)+'/'+total;
  pagePrevBtn.disabled = currentPage===0;
  pageNextBtn.disabled = currentPage===total-1;
  pageCopyBtn.disabled = currentPage===total-1;
  document.getElementById('taScope').style.display = total>1 ? 'flex' : 'none';
}
pagePrevBtn.addEventListener('click', ()=>{
  if(currentPage>0){ currentPage--; pinIfPlaying(); renderPageNav(); renderAllForPage(); }
});
pageNextBtn.addEventListener('click', ()=>{
  if(currentPage<totalPages()-1){ currentPage++; pinIfPlaying(); renderPageNav(); renderAllForPage(); }
});
// Dupliziert die 16 Steps (inkl. Noten/Slides für Acid Bass) der aktuellen Seite auf
// die direkt folgende Seite und springt dorthin — schnellster Weg, um z.B. aus einem
// 16-Step-Grundbeat per 32/64-Step-Verlängerung einen Vers/Chorus-Unterschied nur an
// den paar Steps zu bauen, die sich wirklich unterscheiden sollen.
// #69: nur die gewählte Spur (activeTrackIdx); alle anderen Spuren bleiben, Rückgängig im Toast.
function copyCurrentPageToNext(){
  const total=totalPages();
  if(currentPage>=total-1) return;
  const tr=TRACKS[activeTrackIdx];
  if(!tr) return;
  const n=trBar(tr), from=currentPage*n, to=from+n;
  taSnapshot();
  if(tr.type==='arp'){
    const src=tr.events.filter(e=>e.s>=from&&e.s<from+16);
    tr.events=tr.events.filter(e=>!(e.s>=to&&e.s<to+16)).map(e=>(e.s<to&&e.s+e.l>to)?Object.assign({},e,{l:evQ(to-e.s)}):e)
      .concat(src.map(e=>Object.assign({},e,{s:evQ(e.s+16),l:Math.max(EV_MIN,Math.min(e.l,evQ(from+16-e.s)))})));
    evTouch(tr);
  } else for(let i=0;i<n;i++){
    tr.steps[to+i]=tr.steps[from+i];
    if(tr.notes) tr.notes[to+i]=tr.notes[from+i];
    if(tr.slides) tr.slides[to+i]=tr.slides[from+i];
  }
  currentPage++; pinIfPlaying();
  renderPageNav();
  renderAllForPage();
  hmToast(trLabel(tr)+': Seite '+currentPage+' → '+(currentPage+1)+' kopiert', true, ()=>{ const p=currentPage-1; taUndoBtn.click(); currentPage=p; renderPageNav(); renderAllForPage(); });
}
pageCopyBtn.addEventListener('click', copyCurrentPageToNext);

// ---- Spur-Aktionen: Random / Leeren für die aktive Spur, wahlweise nur die sichtbare
// Seite (16 Steps) oder das gesamte Pattern. Bei 16 Steps gibt es nur eine Seite, der
// Umschalter bleibt dann ausgeblendet (Seite == Alles). ----
const taRandBtn=document.getElementById('taRandBtn');
const taClearBtn=document.getElementById('taClearBtn');
const taUndoBtn=document.getElementById('taUndoBtn');
const taScopeEl=document.getElementById('taScope');
let taScope='page';
let taUndo=null; // ein Schritt: Snapshot der aktiven Spur (steps + notes + slides) vor der letzten Aktion
function taResetUndo(){ taUndo=null; taUndoBtn.disabled=true; }
function taSnapshot(){
  taUndo={ len:PATTERN_LENGTH, grid:gridN, tracks:TRACKS.map(t=>({steps:t.steps.slice(), notes:t.notes?t.notes.slice():null, slides:t.slides?t.slides.slice():null, events:t.events?JSON.parse(JSON.stringify(t.events)):null, cutoff:t.cutoff, resonance:t.resonance, envMod:t.envMod, decay:t.decay, inst:Object.fromEntries((trInst(t)||{undo:[]}).undo.map(k=>[k,t[k]])), harm:t.harm?JSON.parse(JSON.stringify(t.harm)):null, harmOwn:t.harmOwn?JSON.parse(JSON.stringify(t.harmOwn)):null})),
    harmony:JSON.parse(JSON.stringify(harmony)), hmTpl };
  taUndoBtn.disabled=false;
}
function taRange(tr=TRACKS[activeTrackIdx]){ // in Feldern der Spur (#81)
  const n=trBar(tr); return taScope==='all' || totalPages()===1 ? [0, trCells(tr)] : [currentPage*n, currentPage*n+n];
}
// #14: bei Drum-/Perc-Spuren fragt der Würfel (Neu erzeugen · Aus Bibliothek · Bibliothek …, js/rhythmen.js)
taRandBtn.addEventListener('click', ()=>{ const tr=TRACKS[activeTrackIdx]; if(typeof rhFor==='function' && rhFor(tr)) rhDiceMenu(); else taDiceNew(); });
function taDiceNew(){
  const tr=TRACKS[activeTrackIdx], [from,to]=taRange(tr);
  if(hmOn(tr)){ taSnapshot(); tr.harm.seed=1+Math.floor(Math.random()*1e6); hmRegen(tr); refreshTrackStepVisuals(tr); hmAfterChange(); hmToast('Harmonie aktiv · Variation gewürfelt',true); return; }
  taSnapshot(tr);
  randomizeTrackPattern(tr, from, to);
  refreshTrackStepVisuals(tr);
}
taClearBtn.addEventListener('click', ()=>{
  const tr=TRACKS[activeTrackIdx], [from,to]=taRange(tr);
  if(hmOn(tr)){ hmAskClear(tr); return; }
  taSnapshot(tr);
  if(tr.type==='arp'){ tr.events=tr.events.filter(e=>e.s<from||e.s>=to).map(e=>(e.s<from&&e.s+e.l>from)?Object.assign({},e,{l:evQ(from-e.s)}):e); evTouch(tr); }
  else for(let s=from;s<to;s++) tr.steps[s]=VEL_OFF;
  refreshTrackStepVisuals(tr);
});
taUndoBtn.addEventListener('click', ()=>{
  if(!taUndo) return;
  const u=taUndo; taResetUndo();
  if(isPlaying && u.len!==PATTERN_LENGTH) stop();
  if(gridN!==u.grid){ gridN=u.grid; currentLoopIsFill=false; fillOverride=null; }
  PATTERN_LENGTH=u.len; currentPage=Math.min(currentPage,totalPages()-1);
  TRACKS.forEach((tr,i)=>{ const d=u.tracks[i]; tr.steps=d.steps; if(d.events){ tr.events=d.events; delete tr.notes; delete tr.slides; tr._idx=null; } else { tr.notes=d.notes; tr.slides=d.slides; }
    if(tr.type==='arp'){ tr.harm=d.harm; if(d.harmOwn) tr.harmOwn=d.harmOwn; else delete tr.harmOwn; }
    if(tr.type==='arp' && d.cutoff!=null){ tr.cutoff=d.cutoff; tr.resonance=d.resonance; tr.envMod=d.envMod; tr.decay=d.decay; Object.assign(tr,d.inst); } });
  if(u.harmony){ harmony=u.harmony; hmTpl=u.hmTpl||0; }
  renderLengthChips(); renderPageNav(); renderAllForPage(); if(prIsOpen()) prRender();
});
taScopeEl.querySelectorAll('button').forEach(b=>b.addEventListener('click', ()=>{
  taScope=b.dataset.s;
  taScopeEl.querySelectorAll('button').forEach(x=>x.classList.toggle('on', x===b));
}));

const NOTE_NAMES=['C','C#','D','D#','E','F','F#','G','G#','A','A#','B'];
