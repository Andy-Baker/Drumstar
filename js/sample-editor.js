"use strict";
// =========================================================================
// SAMPLE-EDITOR — zentrale Stelle zum Aufnehmen/Laden/Bearbeiten von Samples.
// Ersetzt den alten schwebenden Trim-Editor (nur Startpunkt, nur ein Ziel) durch
// ein Vollbild-Overlay mit Start+Ende-Trim, Normalisieren/Rückwärts/Fade, und
// Mehrfachzuweisung an Sample-Spur und/oder beliebige Pads über die Sample-
// Bibliothek (s. IndexedDB-Abschnitt oben: saveSampleLibraryEntry() etc.).
// =========================================================================
const sampleEditorOverlay=document.getElementById('sampleEditorOverlay');
const sampleEditorCloseBtn=document.getElementById('sampleEditorCloseBtn');
const seRecordBtn=document.getElementById('seRecordBtn');
const seImportBtn=document.getElementById('seImportBtn');
const seImportInput=document.getElementById('seImportInput');
const seStatus=document.getElementById('seStatus');
const seWaveWrap=document.getElementById('seWaveWrap');
const seWaveScroll=document.getElementById('seWaveScroll');
const seWaveInner=document.getElementById('seWaveInner');
const seWaveCanvas=document.getElementById('seWaveCanvas');
const seWaveCtx=seWaveCanvas.getContext('2d');
const seDimLeft=document.getElementById('seDimLeft');
const seDimRight=document.getElementById('seDimRight');
const seHandleStartEl=document.getElementById('seHandleStart');
const seHandleEndEl=document.getElementById('seHandleEnd');
const seZoomEl=document.getElementById('seZoom');
const seZoomValEl=document.getElementById('seZoomVal');
const seFieldStart=document.getElementById('seFieldStart');
const seFieldEnd=document.getElementById('seFieldEnd');
const seNormalizeBtn=document.getElementById('seNormalizeBtn');
const seReverseBtn=document.getElementById('seReverseBtn');
const seFadeInBtn=document.getElementById('seFadeInBtn');
const seFadeOutBtn=document.getElementById('seFadeOutBtn');
const seResetBtn=document.getElementById('seResetBtn');
const seAssignTrackChip=document.getElementById('seAssignTrackChip');
const sePadGrid=document.getElementById('sePadGrid');
const sePreviewBtn=document.getElementById('sePreviewBtn');
const seSaveBtn=document.getElementById('seSaveBtn');
const seModeTrimBtn=document.getElementById('seModeTrim'), seModeLoopBtn=document.getElementById('seModeLoop'), seModeSliceBtn=document.getElementById('seModeSlice');
const seCursorEl=document.getElementById('seCursor'), seLoopBand=document.getElementById('seLoopBand');
const seHandleL1El=document.getElementById('seHandleL1'), seHandleL2El=document.getElementById('seHandleL2');
const seFieldL1=document.getElementById('seFieldL1'), seFieldL2=document.getElementById('seFieldL2');
const sePlayOnceBtn=document.getElementById('sePlayOnce'), sePlayHoldBtn=document.getElementById('sePlayHold'), sePlayLoopBtn=document.getElementById('sePlayLoop'), seOverlapBtn=document.getElementById('seOverlapBtn'), sePlayHintEl=document.getElementById('sePlayHint'), seSnapBtn=document.getElementById('seSnapBtn'), seHintEl=document.getElementById('seHint');

// ---- Loop + Cursor (Loop-Punkte absolut in Sekunden im Arbeitspuffer; null = nicht gesetzt,
// dann gilt der Trim-Bereich. seLoopBuf bindet die Punkte an einen Puffer — neuer Puffer
// (Aufnahme, Import, Werkzeug, Zurücksetzen) verwirft sie automatisch.) ----
let seLoopStart=null, seLoopEnd=null, seLoopBuf=null, sePlayMode='oneshot', seOverlap=false, seEditMode='trim', seSnap=true;
let seCursorRAF=null, seCursorT0=0, seCursorG=1; // seCursorG = Zeitfaktor beim Vorhören mit Tonhöhe/Tempo
const SE_ICON_PLAY='<svg class="se-ico" viewBox="0 0 24 24" aria-hidden="true"><polygon points="6,4 20,12 6,20" fill="currentColor"/></svg>Vorhören', SE_ICON_STOP='<svg class="se-ico" viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="1" fill="currentColor"/></svg>Stopp';
// ---- Undo/Redo (5 Schritte): Zustände sind nur Referenzen auf unveränderliche Puffer + Trim/Loop-Werte ----
const SE_HIST_MAX=5;
let seUndoStack=[], seRedoStack=[], seHistLastKey=null, seHistLastTime=0;
const seUndoBtn=document.getElementById('seUndoBtn'), seRedoBtn=document.getElementById('seRedoBtn');
function seHistState(){ return {buf:seWorkingBuffer, ts:seTrimStart, te:seTrimEnd, ls:seLoopStart, le:seLoopEnd, lb:seLoopBuf}; }
function seHistSame(a,b){ return a.buf===b.buf && a.ts===b.ts && a.te===b.te && a.ls===b.ls && a.le===b.le; }
function seHistUI(){ seUndoBtn.disabled=!seUndoStack.length; seRedoBtn.disabled=!seRedoStack.length; }
function seHistPush(st, key){
  const now=performance.now();
  if(key && key===seHistLastKey && now-seHistLastTime<1500){ seHistLastTime=now; seRedoStack=[]; seHistUI(); return; } // Nudge-Serie = ein Schritt
  seHistLastKey=key||null; seHistLastTime=now;
  seUndoStack.push(st); if(seUndoStack.length>SE_HIST_MAX) seUndoStack.shift();
  seRedoStack=[]; seHistUI();
}
function seHistReset(){ seUndoStack=[]; seRedoStack=[]; seHistLastKey=null; seHistUI(); }
function seHistApply(st){
  seStopPreview();
  seWorkingBuffer=st.buf; seTrimStart=st.ts; seTrimEnd=st.te; seLoopStart=st.ls; seLoopEnd=st.le; seLoopBuf=st.lb;
  drawSEWave(); updateSETrimUI();
}
function seWithHist(fn, key){ const h=seHistState(); fn(); if(!seHistSame(h, seHistState())) seHistPush(h, key); }
seUndoBtn.addEventListener('click', ()=>{ if(!seUndoStack.length) return; seRedoStack.push(seHistState()); seHistLastKey=null; seHistApply(seUndoStack.pop()); seHistUI(); });
seRedoBtn.addEventListener('click', ()=>{ if(!seRedoStack.length) return; seUndoStack.push(seHistState()); seHistLastKey=null; seHistApply(seRedoStack.pop()); seHistUI(); });
function seLoopBounds(){
  if(!seWorkingBuffer) return [0,0];
  let a=seTrimStart, b=seTrimEnd;
  if(seLoopBuf===seWorkingBuffer && seLoopStart!=null && seLoopEnd!=null){ a=Math.max(seLoopStart,seTrimStart); b=Math.min(seLoopEnd,seTrimEnd); }
  if(b-a<0.02){ a=seTrimStart; b=seTrimEnd; }
  return [a,b];
}
function seSnapZero(t){
  if(!seSnap || !seWorkingBuffer) return t;
  const d=seWorkingBuffer.getChannelData(0), sr=seWorkingBuffer.sampleRate;
  const c=Math.round(t*sr), w=Math.round(sr*0.01);
  let best=c, bd=1e9;
  for(let i=Math.max(1,c-w); i<Math.min(d.length-1,c+w); i++){
    if((d[i-1]<=0&&d[i]>0)||(d[i-1]>=0&&d[i]<0)){ const dist=Math.abs(i-c); if(dist<bd){ bd=dist; best=i; } }
  }
  return best/sr;
}
// Überblendung (#10, A): automatisch mit „Knackfrei“, ¼ der Schleife, höchstens 0,3 s
function seXfWant(){ const [a,b]=seLoopBounds(); return seSnap ? loopXfWant(a,b) : 0; }
function seXfLen(){ const [a,b]=seLoopBounds(); return loopXfLen(a, b, seXfWant(), seTrimStart); }
function seXfBuffer(){ const [a,b]=seLoopBounds(); return loopXfBake(seWorkingBuffer, a, b, seXfWant(), seTrimStart); }
const seXfEl=$id('seXf'), seXfSrcEl=$id('seXfSrc'), seXfNoteEl=$id('seXfNote');
function updateSELoopUI(){
  const w=seInnerWidth(), dur=seWorkingBuffer ? seWorkingBuffer.duration : 1;
  const [a,b]=seLoopBounds(), xa=a/dur*w, xb=b/dur*w;
  seHandleL1El.style.left=xa+'px'; seHandleL2El.style.left=xb+'px';
  seLoopBand.style.left=xa+'px'; seLoopBand.style.width=Math.max(0,xb-xa)+'px';
  const X=seWorkingBuffer ? seXfLen() : 0, on=X>0.002, xw=X/dur*w;
  seXfEl.classList.toggle('on',on); seXfSrcEl.classList.toggle('on',on);
  if(on){ seXfEl.style.left=(xb-xw)+'px'; seXfEl.style.width=xw+'px'; seXfSrcEl.style.left=(xa-xw)+'px'; seXfSrcEl.style.width=xw+'px'; }
  seXfNoteEl.classList.toggle('on', !!seWorkingBuffer && seXfWant()>0.002 && !on);
  if(document.activeElement!==seFieldL1) seFieldL1.value=a.toFixed(2);
  if(document.activeElement!==seFieldL2) seFieldL2.value=b.toFixed(2);
}
function seSetMode(m){
  seEditMode=m;
  sampleEditorOverlay.classList.toggle('mode-loop', m==='loop'); sampleEditorOverlay.classList.toggle('mode-slice', m==='slice');
  seHintEl.textContent = m==='loop' ? 'Zieh L1 und L2 unten an der Leiste: Dieser Teil wird wiederholt.' : m==='slice' ? 'Tippen = Stück anhören. Schnitte unten an der Leiste ziehen.' : 'Zieh S und E unten an der Leiste: Nur dieser Teil wird übernommen.';
  seHintEl.style.color = m==='loop' ? '#ffc247' : m==='slice' ? '#8be86a' : '#8fd4ff';
  seModeTrimBtn.classList.toggle('on', m==='trim'); seModeLoopBtn.classList.toggle('on', m==='loop'); seModeSliceBtn.classList.toggle('on', m==='slice');
  $id('seAssignLabel').textContent = m==='slice' ? '5 · Stücke verwenden' : '5 · Verwenden als';
  if(m!=='slice') seCutStop();
  if(m==='slice' && seWorkingBuffer && seCutBuf!==seWorkingBuffer) seCutAutoRun();
  seCutDraw();
}
function seUpdatePlayModeUI(){
  [['oneshot',sePlayOnceBtn],['hold',sePlayHoldBtn],['loop',sePlayLoopBtn]].forEach(([m,b])=>b.classList.toggle('on', sePlayMode===m));
  seOverlapBtn.classList.toggle('on', seOverlap);
  const base={oneshot:'Spielt komplett durch, Loslassen wird ignoriert.', hold:'Pads: spielt nur, solange gedrückt. Spur: wie Einmal.', loop:'Wiederholt den Loop-Bereich (Pads: solange gedrückt, Spur: bis zum nächsten Treffer).'}[sePlayMode];
  sePlayHintEl.textContent=base+(seOverlap?' Treffer überlagern sich.':' Neuer Treffer schneidet den alten ab.');
}
seModeTrimBtn.addEventListener('click', ()=>seSetMode('trim'));
seModeLoopBtn.addEventListener('click', ()=>seSetMode('loop'));
seModeSliceBtn.addEventListener('click', ()=>seSetMode('slice'));
sePlayOnceBtn.addEventListener('click', ()=>{ sePlayMode='oneshot'; seUpdatePlayModeUI(); });
sePlayHoldBtn.addEventListener('click', ()=>{ sePlayMode='hold'; seUpdatePlayModeUI(); });
sePlayLoopBtn.addEventListener('click', ()=>{ sePlayMode='loop'; seUpdatePlayModeUI(); });
seOverlapBtn.addEventListener('click', ()=>{ seOverlap=!seOverlap; seUpdatePlayModeUI(); });
seSnapBtn.addEventListener('click', ()=>{ seSnap=!seSnap; seSnapBtn.classList.toggle('on', seSnap); if(seWorkingBuffer) updateSELoopUI(); });
function seCommitLoopField(which){
  if(!seWorkingBuffer) return;
  const v=parseFloat((which===1?seFieldL1:seFieldL2).value);
  if(isNaN(v)) { updateSETrimUI(); return; }
  const [a,b]=seLoopBounds(); seLoopBuf=seWorkingBuffer;
  if(which===1){ seLoopStart=Math.min(Math.max(seSnapZero(v),seTrimStart),b-0.02); seLoopEnd=b; }
  else { seLoopEnd=Math.max(Math.min(seSnapZero(v),seTrimEnd),a+0.02); seLoopStart=a; }
  updateSETrimUI();
}
seFieldL1.addEventListener('change', ()=>seWithHist(()=>seCommitLoopField(1)));
seFieldL2.addEventListener('change', ()=>seWithHist(()=>seCommitLoopField(2)));
function seCursorFrame(){
  if(!sePreviewSrc || !seWorkingBuffer) return;
  const dur=seWorkingBuffer.duration, [la,lb]=seLoopBounds();
  let pos=seTrimStart+(audioCtx.currentTime-seCursorT0)/seCursorG;
  if(sePlayMode==='loop' && pos>lb && lb>la) pos=la+((pos-la)%(lb-la));
  const w=seInnerWidth(), px=Math.min(w,pos/dur*w);
  seCursorEl.style.left=px+'px'; seCursorEl.style.display='block';
  if(seZoomFactor>1 && (px<seWaveScroll.scrollLeft+20 || px>seWaveScroll.scrollLeft+seWaveScroll.clientWidth-20))
    seWaveScroll.scrollLeft=Math.max(0, px-seWaveScroll.clientWidth/2);
  seCursorRAF=requestAnimationFrame(seCursorFrame);
}
function seStopPreview(){
  if(sePreviewSrc){ const s0=sePreviewSrc; sePreviewSrc=null; try{ s0.stop(); }catch(e){} }
  cancelAnimationFrame(seCursorRAF); seCursorRAF=null;
  seCursorEl.style.display='none'; sePreviewBtn.innerHTML=SE_ICON_PLAY;
}

let seEditingId=null;        // id des bearbeiteten Bibliothekseintrags, oder null = neues Sample
let seOriginalBuffer=null;   // unveränderte Fassung, für "Zurücksetzen"
let seWorkingBuffer=null;    // aktuelle Arbeitskopie, auf die Tools angewendet werden
let seTrimStart=0, seTrimEnd=0;
let seZoomFactor=1; // 1..8 — horizontaler Zoom der Wellenform, echte Breite (nicht nur optisch)
let seAssignTrack=false, seAssignPads=new Set(), seSmpTr=null, seKeyN=null, seDrumId=null, seSaved=false; // seDrumId = Drum-Zeile, für die geöffnet wurde (#78)
 // seKeyN = Taste der Tastenbelegung (#76), sonst null // seAssignTrack = Sampler-Spur seSmpTr bekommt das Sample (#8)
let seIsRecording=false, seRecStartTime=0, seRecTimerId=null;
let seMicSourceNode=null, seMicRecorderNode=null, seMicSilentGain=null;
let seMediaRecorder=null, seMediaChunks=[], seRecChunksFloat=[];
let sePreviewSrc=null;

// ---- Bearbeitungs-Werkzeuge: jedes erzeugt einen NEUEN AudioBuffer statt den
// bestehenden zu mutieren (Web-Audio-Konvention, hält seOriginalBuffer unangetastet). ----
function bufferReverse(buf){
  const out=audioCtx.createBuffer(buf.numberOfChannels, buf.length, buf.sampleRate);
  for(let c=0;c<buf.numberOfChannels;c++){
    const src=buf.getChannelData(c), dst=out.getChannelData(c);
    for(let i=0;i<buf.length;i++) dst[i]=src[buf.length-1-i];
  }
  return out;
}
function bufferNormalize(buf){
  let peak=0;
  for(let c=0;c<buf.numberOfChannels;c++){ const d=buf.getChannelData(c); for(let i=0;i<d.length;i++){ const a=Math.abs(d[i]); if(a>peak) peak=a; } }
  if(peak<0.0001) return buf; // Stille — nichts zu normalisieren
  const gain=0.98/peak;
  const out=audioCtx.createBuffer(buf.numberOfChannels, buf.length, buf.sampleRate);
  for(let c=0;c<buf.numberOfChannels;c++){
    const src=buf.getChannelData(c), dst=out.getChannelData(c);
    for(let i=0;i<src.length;i++) dst[i]=src[i]*gain;
  }
  return out;
}
// Vereinfachung, bewusst so belassen: Fade wirkt auf eine feste Dauer (150ms) am Anfang/Ende
// des GESAMTEN aktuellen Puffers, nicht nur auf den per Start/Ende markierten Ausschnitt —
// deckt den praktisch relevanten Fall ab (aufnehmen/laden, faden, danach zurechttrimmen).
// Ein Fade exakt auf den Trim-Ausschnitt wäre ein sinnvoller nächster Ausbauschritt.
function bufferFade(buf, direction){
  const out=audioCtx.createBuffer(buf.numberOfChannels, buf.length, buf.sampleRate);
  const fadeLen=Math.min(buf.length, Math.round(buf.sampleRate*0.15));
  for(let c=0;c<buf.numberOfChannels;c++){
    const src=buf.getChannelData(c), dst=out.getChannelData(c);
    dst.set(src);
    for(let i=0;i<fadeLen;i++){
      const t=i/fadeLen;
      const idx = direction==='in' ? i : (buf.length-1-i);
      dst[idx]*=t;
    }
  }
  return out;
}
function bufferSlice(buf, startSec, endSec){
  const sr=buf.sampleRate;
  const startFrame=Math.max(0, Math.floor(startSec*sr));
  const endFrame=Math.min(buf.length, Math.ceil(endSec*sr));
  const len=Math.max(1, endFrame-startFrame);
  const out=audioCtx.createBuffer(buf.numberOfChannels, len, sr);
  for(let c=0;c<buf.numberOfChannels;c++){
    out.getChannelData(c).set(buf.getChannelData(c).subarray(startFrame, startFrame+len));
  }
  return out;
}
function seApplyTransform(fn){
  if(!seWorkingBuffer) return;
  seHistPush(seHistState());
  seWorkingBuffer=fn(seWorkingBuffer);
  seTrimStart=0; seTrimEnd=seWorkingBuffer.duration; // Auswahl nach jeder Bearbeitung zurückgesetzt (volle Länge)
  seSetZoom(1); // Bearbeitung ändert oft die Länge/Struktur — Ansicht wieder auf volle Breite
  drawSEWave(); updateSETrimUI();
}
seNormalizeBtn.addEventListener('click', ()=> seApplyTransform(bufferNormalize));
seReverseBtn.addEventListener('click', ()=> seApplyTransform(bufferReverse));
seFadeInBtn.addEventListener('click', ()=> seApplyTransform(b=>bufferFade(b,'in')));
seFadeOutBtn.addEventListener('click', ()=> seApplyTransform(b=>bufferFade(b,'out')));
seResetBtn.addEventListener('click', ()=>{
  if(!seOriginalBuffer) return;
  seHistPush(seHistState());
  seWorkingBuffer=seOriginalBuffer;
  seTrimStart=0; seTrimEnd=seOriginalBuffer.duration;
  seSetZoom(1);
  drawSEWave(); updateSETrimUI();
});

// ---- Wellenform + zwei Trim-Handles (Start UND Ende) mit echtem horizontalem Zoom ----
// seWaveInner ist bei Zoom > 1 breiter als der sichtbare Ausschnitt (seWaveWrap) und liegt
// in einem nativ scrollbaren Container (seWaveScroll) — Handles/Dim-Overlays/Canvas leben
// alle IN seWaveInner, ihre Pixelposition ist also unabhängig vom aktuellen Scroll-Offset
// (getBoundingClientRect() von seWaveInner liefert die tatsächliche, bereits verschobene
// Position). Das ersetzt die vorherige "Zoom", der nur das Wellenform-Muster optisch
// verzerrt hat, ohne echten Ausschnitt/Scroll-Anker — dadurch wirkte er beim Ziehen des
// Reglers, als würde die Ansicht "springen".
function seInnerWidth(){ return Math.max(seWaveWrap.clientWidth, seWaveWrap.clientWidth*seZoomFactor); }
function seSetZoom(z, anchorTime){
  const dur=seWorkingBuffer ? seWorkingBuffer.duration : 1;
  // Ankerpunkt: die Zeitposition in der Mitte des aktuell sichtbaren Ausschnitts bleibt
  // beim Zoomen optisch an derselben Stelle stehen, statt dass die Ansicht auf den Anfang
  // zurückspringt oder sich unvorhersehbar verschiebt.
  if(anchorTime==null){
    const oldW=seWaveInner.clientWidth || seWaveWrap.clientWidth;
    const centerX=seWaveScroll.scrollLeft + seWaveScroll.clientWidth/2;
    anchorTime=(centerX/oldW)*dur;
  }
  seZoomFactor=Math.min(8, Math.max(1, z));
  seZoomEl.value=seZoomFactor;
  seZoomValEl.textContent=seZoomFactor.toFixed(1)+'×';
  drawSEWave();
  updateSETrimUI();
  const newW=seInnerWidth();
  const newCenterX=(anchorTime/dur)*newW;
  seWaveScroll.scrollLeft=Math.max(0, newCenterX - seWaveScroll.clientWidth/2);
}
seZoomEl.addEventListener('input', ()=> seSetZoom(parseFloat(seZoomEl.value)));

function drawSEWave(){
  const w=seInnerWidth(), h=Math.max(10, seWaveWrap.clientHeight-seGripEl.offsetHeight);
  seWaveInner.style.width=w+'px';
  seWaveCanvas.width=w*devicePixelRatio; seWaveCanvas.height=h*devicePixelRatio;
  seWaveCanvas.style.width=w+'px'; seWaveCanvas.style.height=h+'px';
  seWaveCtx.setTransform(devicePixelRatio,0,0,devicePixelRatio,0,0);
  seWaveCtx.clearRect(0,0,w,h);
  if(!seWorkingBuffer) return;
  const data=seWorkingBuffer.getChannelData(0);
  const step=Math.max(1, Math.floor(data.length/w));
  seWaveCtx.strokeStyle='#3fa9ff'; seWaveCtx.lineWidth=1; seWaveCtx.beginPath();
  const mid=h/2;
  for(let x=0;x<w;x++){
    let min=1,max=-1; const start=x*step;
    for(let i=0;i<step;i++){ const s=data[start+i]; if(s===undefined) break; if(s<min)min=s; if(s>max)max=s; }
    seWaveCtx.moveTo(x, mid+min*mid*0.9); seWaveCtx.lineTo(x, mid+max*mid*0.9);
  }
  seWaveCtx.stroke();
  seCutDraw();
}
function updateSETrimUI(){
  const w=seInnerWidth();
  const dur=seWorkingBuffer ? seWorkingBuffer.duration : 1;
  const xs=Math.min(w,(seTrimStart/dur)*w), xe=Math.min(w,(seTrimEnd/dur)*w);
  seHandleStartEl.style.left=xs+'px'; seHandleEndEl.style.left=xe+'px';
  seDimLeft.style.left='0px'; seDimLeft.style.width=xs+'px';
  seDimRight.style.left=xe+'px'; seDimRight.style.width=(w-xe)+'px';
  // Zahlenfelder nur aktualisieren, wenn sie nicht gerade fokussiert/editiert werden —
  // sonst würde ein Tipp-Vorgang durch das Drag-Update wieder überschrieben.
  if(document.activeElement!==seFieldStart) seFieldStart.value=seTrimStart.toFixed(2);
  if(document.activeElement!==seFieldEnd) seFieldEnd.value=seTrimEnd.toFixed(2);
  updateSELoopUI();
  seGripPlace();
  seCutDraw();
}
// ---- Griff-Leiste (#9, Mockup docs/mockups/issue-9.html A): unter der Welle je Griff eine Taste, S/L1 hängt links
// an seiner Linie, E/L2 rechts — überdecken sich nie, auch am Rand oder bei S≈E nicht. Ziehen ist relativ (Griff
// springt nicht unter den Finger); Finger nach unten aus der Welle = Feinmodus ¼ bzw. 1/10; Lupe zeigt den
// verdeckten Ausschnitt; gezoomt schiebt der Griff am Rand die Ansicht mit. S/E rasten wie L1/L2 auf
// Nulldurchgänge ein (Schalter „Knackfrei einrasten“). Ein Zug = ein Undo-Schritt. Nur Pointer-Events. ----
const seGripEl=document.getElementById('seGrip'), SE_TAB_W=46;
const SE_TABS={}; seGripEl.querySelectorAll('.se-tab').forEach(t=>{ SE_TABS[t.dataset.h]={t, st:t.previousElementSibling}; });
const SE_HCOL={start:'#3fa9ff', end:'#ff6fa8', l1:'#ffc247', l2:'#ffc247'}, SE_HNAME={start:'S', end:'E', l1:'L1', l2:'L2'};
const SE_HEL={start:seHandleStartEl, end:seHandleEndEl, l1:seHandleL1El, l2:seHandleL2El};
const seLoupe=document.createElement('div'); seLoupe.id='seLoupe';
seLoupe.innerHTML='<canvas width="480" height="148"></canvas><div class="lb"><span></span><i>FEIN</i></div>';
document.body.appendChild(seLoupe);
const seLoupeCx=seLoupe.firstChild.getContext('2d'), seLoupeLb=seLoupe.querySelector('span'), seLoupeTag=seLoupe.querySelector('i');
function seDur(){ return seWorkingBuffer ? seWorkingBuffer.duration : 1; }
function seHT(h){ if(h==='start') return seTrimStart; if(h==='end') return seTrimEnd; const [a,b]=seLoopBounds(); return h==='l1'?a:b; }
// Griff auf Zeit t setzen (Rohwert; Einrasten hier, damit sich die Fingerbewegung nicht am Raster aufhängt)
function seSetHandle(h, t){
  const d=seDur();
  if(h==='start'){ const v=t<=0 ? 0 : seSnapZero(t); seTrimStart=Math.min(Math.max(0,v), seTrimEnd-0.02); }
  else if(h==='end'){ const v=t>=d ? d : seSnapZero(t); seTrimEnd=Math.max(Math.min(d,v), seTrimStart+0.02); }
  else { const [a,b]=seLoopBounds(), sn=seSnapZero(t); seLoopBuf=seWorkingBuffer;
    if(h==='l1'){ seLoopStart=Math.min(Math.max(sn,seTrimStart),b-0.02); seLoopEnd=b; }
    else { seLoopEnd=Math.max(Math.min(sn,seTrimEnd),a+0.02); seLoopStart=a; } }
  updateSETrimUI();
}
function seGripPlace(){
  const w=seInnerWidth(), d=seDur();
  const place=(p,q)=>{ const xp=seHT(p)/d*w, xq=seHT(q)/d*w;
    let lp=Math.max(0, Math.min(w-2*SE_TAB_W, xp-SE_TAB_W)), lq=Math.min(w-SE_TAB_W, Math.max(0, xq));
    if(lq<lp+SE_TAB_W){ lq=Math.min(w-SE_TAB_W, lp+SE_TAB_W); lp=Math.min(lp, lq-SE_TAB_W); }
    SE_TABS[p].t.style.left=lp+'px'; SE_TABS[q].t.style.left=lq+'px'; SE_TABS[p].st.style.left=xp+'px'; SE_TABS[q].st.style.left=xq+'px'; };
  place('start','end'); place('l1','l2');
}
function seFollow(h){
  if(seZoomFactor<=1) return;
  const x=seHT(h)/seDur()*seInnerWidth(), sl=seWaveScroll.scrollLeft, vw=seWaveScroll.clientWidth, m=28;
  if(x<sl+m) seWaveScroll.scrollLeft=Math.max(0, x-m); else if(x>sl+vw-m) seWaveScroll.scrollLeft=x-vw+m;
}
function seMark(h, on){ SE_HEL[h].classList.toggle('dragging', on); SE_TABS[h].t.classList.toggle('on', on); }
let seDrag=null; // {h, id, lx, x0, t (roh), st (Undo-Zustand), moved}
function seDragStart(e){
  const h=e.currentTarget.dataset.h;
  if(!seWorkingBuffer || seDrag) return;
  e.preventDefault(); e.stopPropagation();
  try{ e.currentTarget.setPointerCapture(e.pointerId); }catch(err){}
  seDrag={h, id:e.pointerId, lx:e.clientX, x0:e.clientX, t:seHT(h), st:seHistState(), moved:false};
  seMark(h, true);
}
function seFineFactor(clientY){ const dy=clientY-seWaveWrap.getBoundingClientRect().bottom; return dy>110 ? 0.1 : dy>30 ? 0.25 : 1; }
function seDragMove(e){
  const D=seDrag; if(!D || e.pointerId!==D.id) return;
  const dx=e.clientX-D.lx; D.lx=e.clientX;
  if(!D.moved && Math.abs(e.clientX-D.x0)<3) return; // Antippen verschiebt nichts
  D.moved=true; e.preventDefault();
  const f=seFineFactor(e.clientY), d=seDur();
  D.t=Math.min(d, Math.max(0, D.t+dx*f*d/seInnerWidth()));
  seSetHandle(D.h, D.t); seFollow(D.h); seLoupeShow(D.h, e.clientX, f);
}
function seDragEnd(e){
  const D=seDrag; if(!D || (e && e.pointerId!==D.id)) return;
  seMark(D.h, false); seDrag=null; seLoupe.style.display='none';
  if(!seHistSame(D.st, seHistState())) seHistPush(D.st);
}
Object.values(SE_TABS).forEach(({t})=>t.addEventListener('pointerdown', seDragStart));
window.addEventListener('pointermove', seDragMove, {passive:false});
window.addEventListener('pointerup', seDragEnd);
window.addEventListener('pointercancel', seDragEnd);
// Lupe: 50 ms um den Griff, abgeschnittene Seite dunkel, anderer Griff falls im Ausschnitt
function seLoupeShow(h, cx, fine){
  const wr=seWaveWrap.getBoundingClientRect(), W=240, H=96;
  let top=wr.top-H-8; if(top<6) top=wr.bottom+8;
  seLoupe.style.left=Math.min(innerWidth-W-8, Math.max(8, cx-W/2))+'px'; seLoupe.style.top=top+'px';
  seLoupe.style.setProperty('--hc', SE_HCOL[h]); seLoupe.style.display='block';
  seLoupe.classList.toggle('fine', fine<1); seLoupeTag.textContent=fine<=0.1 ? 'FEIN 1/10' : 'FEIN ¼';
  const c=seLoupeCx, cw=c.canvas.width, ch=c.canvas.height, mid=ch/2, t=seHT(h), span=0.05;
  const data=seWorkingBuffer.getChannelData(0), sr=seWorkingBuffer.sampleRate;
  c.clearRect(0,0,cw,ch); c.fillStyle='rgba(255,255,255,.035)'; c.fillRect(0,0,cw,ch);
  c.strokeStyle='rgba(255,255,255,.08)'; c.lineWidth=1; c.beginPath(); c.moveTo(0,mid); c.lineTo(cw,mid); c.stroke();
  c.strokeStyle='#3fa9ff'; c.lineWidth=2; c.beginPath();
  const i0=(t-span/2)*sr, per=span*sr/cw;
  for(let x=0;x<cw;x++){ let mn=1, mx=-1; const a=Math.floor(i0+x*per), b=Math.max(a+1, Math.floor(i0+(x+1)*per));
    for(let i=a;i<b;i++){ const v=(i>=0 && i<data.length) ? data[i] : 0; if(v<mn) mn=v; if(v>mx) mx=v; }
    c.moveTo(x, mid-mx*mid*.9); c.lineTo(x, mid-mn*mid*.9+1); }
  c.stroke();
  c.fillStyle='rgba(0,0,0,.5)'; if(h==='start'||h==='l1') c.fillRect(0,0,cw/2,ch); else c.fillRect(cw/2,0,cw/2,ch);
  const o={start:'end', end:'start', l1:'l2', l2:'l1'}[h], to=seHT(o);
  if(Math.abs(to-t)<span/2){ c.fillStyle=SE_HCOL[o]; c.fillRect(cw/2+(to-t)/span*cw-1, 0, 3, ch); }
  c.fillStyle=SE_HCOL[h]; c.fillRect(cw/2-2, 0, 4, ch);
  seLoupeLb.textContent=SE_HNAME[h]+'  '+t.toFixed(3).replace('.',',')+' s';
}
// ---- Zahlenfelder (exakte Eingabe) + Nudge ±10ms — Alternative zum Ziehen, wenn das zu
// ungenau ist. Feld-Änderung übernimmt sofort, geklammert an Puffergrenzen/Mindestabstand.
function seCommitFieldStart(){
  const dur=seWorkingBuffer ? seWorkingBuffer.duration : 0;
  const v=parseFloat(seFieldStart.value)||0;
  seTrimStart=Math.min(Math.max(0, v>0 ? seSnapZero(v) : 0), seTrimEnd-0.02);
  updateSETrimUI();
}
function seCommitFieldEnd(){
  const dur=seWorkingBuffer ? seWorkingBuffer.duration : 0;
  const v=parseFloat(seFieldEnd.value)||dur;
  seTrimEnd=Math.max(Math.min(dur, v<dur ? seSnapZero(v) : dur), seTrimStart+0.02);
  updateSETrimUI();
}
seFieldStart.addEventListener('change', ()=>seWithHist(seCommitFieldStart));
seFieldEnd.addEventListener('change', ()=>seWithHist(seCommitFieldEnd));
document.querySelectorAll('.se-nudge').forEach(b=>b.addEventListener('click', ()=>{
  if(!seWorkingBuffer) return;
  const h0=seHistState();
  const dur=seWorkingBuffer.duration, d=parseInt(b.dataset.d,10)*0.01; // 10ms-Schritt
  if(b.dataset.t==='start') seTrimStart=Math.min(Math.max(0, seTrimStart+d), seTrimEnd-0.02);
  else seTrimEnd=Math.max(Math.min(dur, seTrimEnd+d), seTrimStart+0.02);
  updateSETrimUI();
  if(!seHistSame(h0, seHistState())) seHistPush(h0, 'nudge-'+b.dataset.t);
}));

// ---- Aufnahme (identisches Worklet/MediaRecorder-Muster wie zuvor bei der Spur, jetzt
// zentral hier) ----
async function seStartRecording(){
  try{
    await Promise.resolve(initAudio());
    if(audioCtx.state!=='running') await audioCtx.resume();
    await ensureMicStream();
  }catch(err){
    console.warn('Mikrofonzugriff (Sample-Editor) fehlgeschlagen:', err);
    seStatus.textContent=micErrorMessage(err); seStatus.classList.add('err');
    return;
  }
  seIsRecording=true;
  seRecStartTime=audioCtx.currentTime;
  seRecordBtn.textContent='■ Stop'; seRecordBtn.classList.add('recording');
  seStatus.classList.remove('err');
  seRecTimerId=setInterval(()=>{
    const el=audioCtx.currentTime-seRecStartTime;
    seStatus.textContent='Aufnahme läuft… '+el.toFixed(1)+'s';
    if(el>=MAX_REC_SECONDS) seStopRecording();
  }, 100);
  seMicSourceNode=audioCtx.createMediaStreamSource(micStream);
  if(useMicWorklet){
    seRecChunksFloat=[];
    seMicRecorderNode=new AudioWorkletNode(audioCtx,'mic-recorder',{numberOfInputs:1,numberOfOutputs:1,outputChannelCount:[1]});
    seMicRecorderNode.port.onmessage=(e)=>{ seRecChunksFloat.push(e.data); };
    seMicSilentGain=audioCtx.createGain(); seMicSilentGain.gain.value=0;
    seMicSourceNode.connect(seMicRecorderNode).connect(seMicSilentGain).connect(audioCtx.destination);
  } else {
    seMediaChunks=[];
    seMediaRecorder=new MediaRecorder(micStream);
    seMediaRecorder.ondataavailable=(e)=>{ if(e.data.size>0) seMediaChunks.push(e.data); };
    seMediaRecorder.start();
  }
}
async function seStopRecording(){
  if(!seIsRecording) return;
  seIsRecording=false;
  clearInterval(seRecTimerId);
  seRecordBtn.textContent='● Aufnehmen'; seRecordBtn.classList.remove('recording');
  if(useMicWorklet){
    seMicSourceNode.disconnect(); seMicRecorderNode.disconnect(); seMicSilentGain.disconnect();
    const totalLen=seRecChunksFloat.reduce((s,c)=>s+c.length,0);
    if(totalLen===0) return;
    const data=new Float32Array(totalLen);
    let off=0; for(const c of seRecChunksFloat){ data.set(c,off); off+=c.length; }
    const buf=audioCtx.createBuffer(1,totalLen,audioCtx.sampleRate);
    buf.copyToChannel(data,0);
    seOriginalBuffer=buf; seWorkingBuffer=buf; seTrimStart=0; seTrimEnd=buf.duration;
    seStatus.textContent='Aufgenommen — '+buf.duration.toFixed(1)+'s';
    seHistReset(); seSetZoom(1, 0);
  } else {
    await new Promise(resolve=>{ seMediaRecorder.onstop=resolve; seMediaRecorder.stop(); });
    seMicSourceNode.disconnect();
    const blob=new Blob(seMediaChunks,{type:seMediaChunks[0]?.type||'audio/webm'});
    const arr=await blob.arrayBuffer();
    try{
      const buf=await audioCtx.decodeAudioData(arr);
      seOriginalBuffer=buf; seWorkingBuffer=buf; seTrimStart=0; seTrimEnd=buf.duration;
      seStatus.textContent='Aufgenommen — '+buf.duration.toFixed(1)+'s';
      seHistReset(); seSetZoom(1, 0);
    }catch(err){
      console.warn('Sample konnte nicht dekodiert werden:', err);
      seStatus.textContent='Fehler beim Dekodieren'; seStatus.classList.add('err');
    }
  }
}
seRecordBtn.addEventListener('click', ()=> seIsRecording ? seStopRecording() : seStartRecording());

// ---- Datei-Import (neu — gab es im alten Trim-Editor nicht) ----
seImportBtn.addEventListener('click', ()=> seImportInput.click());
seImportInput.addEventListener('change', async (e)=>{
  const file=e.target.files[0]; seImportInput.value='';
  if(!file) return;
  try{
    await Promise.resolve(initAudio());
    const arr=await file.arrayBuffer();
    const buf=await audioCtx.decodeAudioData(arr);
    seOriginalBuffer=buf; seWorkingBuffer=buf; seTrimStart=0; seTrimEnd=buf.duration;
    seStatus.textContent=file.name+' geladen — '+buf.duration.toFixed(1)+'s';
    seStatus.classList.remove('err');
    seHistReset(); seSetZoom(1, 0);
  }catch(err){
    console.warn('Datei konnte nicht geladen werden:', err);
    seStatus.textContent='Datei konnte nicht gelesen werden — Format unterstützt?';
    seStatus.classList.add('err');
  }
});

// ---- Zuweisung: Sampler-Spur (ein Chip, nur wenn es eine gibt) + beliebige Pads (Mehrfachauswahl-Grid) ----
const sePadChips=[];
for(let i=0;i<PAD_COUNT;i++){
  const chip=document.createElement('div'); chip.className='se-pad-chip'; chip.textContent=i+1;
  chip.addEventListener('click', ()=>{
    if(seEditMode==='slice'){ seCutPadTap(i); return; } // Schneiden: Pad-Kachel spielt das Stück, das dorthin kommt
    if(seAssignPads.has(i)) seAssignPads.delete(i); else seAssignPads.add(i);
    chip.classList.toggle('on', seAssignPads.has(i));
  });
  sePadGrid.appendChild(chip); sePadChips.push(chip);
}
seAssignTrackChip.addEventListener('click', ()=>{
  seAssignTrack=!seAssignTrack;
  seAssignTrackChip.classList.toggle('on', seAssignTrack);
});
function renderSEAssignUI(){
  seAssignTrackChip.style.display=seSmpTr ? '' : 'none';
  if(seSmpTr) $id('seAssignTrackName').textContent=(trTitle(seSmpTr)==='SAMPLER' ? 'Sampler' : 'Sampler · '+trTitle(seSmpTr))+(seKeyN!=null ? ' · Taste '+smpKeyName(seSmpTr,seKeyN) : '');
  seKeysChipSync();
  seAssignTrackChip.classList.toggle('on', seAssignTrack);
  sePadChips.forEach((chip,i)=> chip.classList.toggle('on', seAssignPads.has(i)));
}

// ---- Vorhören: spielt exakt den aktuell markierten Start/Ende-Ausschnitt ----
sePreviewBtn.addEventListener('click', ()=>{
  if(sePreviewSrc){ seStopPreview(); return; }
  if(!seWorkingBuffer || !audioCtx) return;
  const src=audioCtx.createBufferSource(); src.buffer=seWorkingBuffer; src.connect(master);
  const [la,lb]=seLoopBounds(), t0=audioCtx.currentTime; seCursorG=1;
  if(ptIsOn(sePT)){ // #11: mit Tonhöhe/Tempo nur der Ausschnitt, gerechnet (zwischengespeichert)
    const g=ptG(sePT), lp=sePlayMode==='loop'; src.buffer=sePTRegion(lp); seCursorG=g;
    if(lp){ src.loop=true; src.loopStart=(la-seTrimStart)*g; src.loopEnd=(lb-seTrimStart)*g; src.start(t0, 0); } else src.start(t0, 0);
  } else if(sePlayMode==='loop'){ src.buffer=seXfBuffer(); src.loop=true; src.loopStart=la; src.loopEnd=lb; src.start(t0, seTrimStart); }
  else src.start(t0, seTrimStart, Math.max(0.02, seTrimEnd-seTrimStart));
  seCursorT0=t0;
  src.onended=()=>{ if(sePreviewSrc===src) seStopPreview(); };
  sePreviewSrc=src; sePreviewBtn.innerHTML=SE_ICON_STOP;
  seCursorRAF=requestAnimationFrame(seCursorFrame);
});

function deriveSampleName(){
  const firstPad=[...seAssignPads][0];
  if(firstPad!=null) return 'Pad '+(firstPad+1);
  return 'Sample '+new Date().toLocaleTimeString('de-DE',{hour:'2-digit',minute:'2-digit'});
}
// ---- Übernehmen: schneidet final auf Start/Ende zu, speichert in der Bibliothek und
// gleicht die Zuweisungen ab (neu hinzugekommene UND entfernte, s. u.) ----
seSaveBtn.addEventListener('click', async ()=>{
  if(!seWorkingBuffer){ seStatus.textContent='Kein Sample zum Übernehmen'; seStatus.classList.add('err'); return; }
  if(seEditMode==='slice' && seCutBounds().length>2){ await seSaveSlices(); return; }
  const finalBuffer=bufferSlice(seWorkingBuffer, seTrimStart, seTrimEnd);
  const blob=audioBufferToWavBlob(finalBuffer, 'f32'); // #124: Bibliothek verlustfrei
  const entryId=seEditingId || genId();
  const old=seEditingId ? await loadSampleLibraryEntry(seEditingId).catch(()=>null) : null; // Name und Grundton bleiben beim Bearbeiten
  const hasLoop=seLoopBuf===seWorkingBuffer && seLoopStart!=null && seLoopEnd!=null;
  const [la,lb]=seLoopBounds();
  const entry={id:entryId, name:(old && old.name) || deriveSampleName(), root:old && old.root!=null ? old.root : undefined, blob, offsetStart:0, offsetEnd:null, savedAt:Date.now(),
    playMode:sePlayMode, overlap:seOverlap, loopStart:hasLoop ? la-seTrimStart : null, loopEnd:hasLoop ? lb-seTrimStart : null,
    loopXf:hasLoop && seSnap ? +loopXfWant(la,lb).toFixed(4) : 0, ...sePTSave()};
  if(old && old.src){ entry.src=old.src; entry.slice=old.slice; } // Stück bleibt Stück seines Originals
  if(entry.root===undefined) delete entry.root;
  await saveSampleLibraryEntry(entry);
  if(old) samplerInvalidate(entryId); // Sampler-Spuren mit diesem Sample laden neu
  if(seAssignTrack && seSmpTr && TRACKS.indexOf(seSmpTr)>=0){
    if(seKeyN!=null && smpIsKeys(seSmpTr)){ smpKeySet(seSmpTr, seKeyN, 'lib:'+entryId); smpKeysChanged(seSmpTr); } // Tastenbelegung: nur diese Taste
    else await samplerPick(seSmpTr, 'lib:'+entryId, true); }
  if(seDrumId && TRACKS.some(t=>t.id===seDrumId)) await dsPickSmp(seDrumId, entryId); // #78: Drum-Zeile, für die aufgenommen wurde
  for(let i=0;i<PAD_COUNT;i++){
    if(seAssignPads.has(i)) await applySampleToPad(i, entry);
    else if(padSampleId[i]===entryId) padClear(i);
  }
  seSaved=true; closeSampleEditor();
});

// ---- Öffnen/Schließen — öffnet mit dem übergebenen Bibliothekseintrag (oder leer für ein
// neues Sample) und erkennt bestehende Zuweisungen automatisch (Spur/Pads, die diesen
// Eintrag bereits nutzen, sind beim Öffnen schon als Chip markiert). ----
async function openSampleEditor({sampleId=null, forSampler=null, forPad=null, forKey=null, forDrum=null, buffer=null, label=''}={}){
  closeAllOverlays(); seDrumId=forDrum; seSaved=false;
  seEditingId=sampleId;
  if(sampleId){
    const entry=await loadSampleLibraryEntry(sampleId);
    if(entry){
      await Promise.resolve(initAudio());
      const arr=await entry.blob.arrayBuffer();
      seOriginalBuffer=await audioCtx.decodeAudioData(arr);
      seWorkingBuffer=seOriginalBuffer;
      seTrimStart=0; seTrimEnd=seOriginalBuffer.duration;
      sePlayMode=entry.playMode||'oneshot'; seOverlap=!!entry.overlap;
      if(entry.loopStart!=null && entry.loopEnd!=null){ seLoopStart=entry.loopStart; seLoopEnd=entry.loopEnd; seLoopBuf=seWorkingBuffer; } else { seLoopStart=seLoopEnd=null; seLoopBuf=null; }
      if(entry.loopStart!=null && entry.loopXf!=null){ seSnap=entry.loopXf>0; seSnapBtn.classList.toggle('on', seSnap); } // Überblendung aus = Schalter aus
      // Migrations-Altlast: alte Einträge tragen ihren Start-Offset noch separat statt
      // bereits "eingebrannt" — beim ersten erneuten Übernehmen wird das bereinigt.
      if(entry.offsetStart) seTrimStart=Math.min(entry.offsetStart, seTrimEnd-0.02);
      seCutRestore(entry); sePTSet(ptOf(entry));
      seStatus.textContent=(entry.name||'Sample')+' geladen — '+seOriginalBuffer.duration.toFixed(1)+'s';
      seStatus.classList.remove('err');
    }
  } else if(buffer){ // fertige Aufnahme von außen (Tempo erkennen, #53) = neues Sample
    seOriginalBuffer=buffer; seWorkingBuffer=buffer; seTrimStart=0; seTrimEnd=buffer.duration;
    seLoopStart=seLoopEnd=null; seLoopBuf=null; sePlayMode='oneshot'; seOverlap=false;
    seStatus.textContent=(label||'Aufnahme')+' — '+buffer.duration.toFixed(1)+'s';
    seStatus.classList.remove('err');
  } else {
    seOriginalBuffer=null; seWorkingBuffer=null; seTrimStart=0; seTrimEnd=0;
    seLoopStart=seLoopEnd=null; seLoopBuf=null; sePlayMode='oneshot'; seOverlap=false;
    seStatus.textContent='Kein Sample geladen — aufnehmen oder Datei laden';
    seStatus.classList.remove('err');
  }
  { const a=TRACKS[activeTrackIdx], isS=t=>t && trInstKey(t)==='sampler';
    seSmpTr=isS(forSampler) ? forSampler : isS(a) ? a : TRACKS.find(isS)||null; }
  seAssignTrack = !!forSampler || (sampleId!=null && !!seSmpTr && !smpIsKeys(seSmpTr) && seSmpTr.smp==='lib:'+sampleId);
  seKeyN = forKey!=null && forSampler && smpIsKeys(forSampler) ? forKey : null;
  seCutToKeys = seKeyN!=null || (!!forSampler && smpIsKeys(forSampler)); // Stücke → Tasten: an, wenn aus einer Tastenbelegung geöffnet
  seAssignPads = new Set(sampleId!=null ? padSampleId.map((id,idx)=> id===sampleId ? idx : null).filter(x=>x!=null) : []);
  if(forPad!=null) seAssignPads.add(forPad);
  renderSEAssignUI(); seForSync(forPad, forSampler, forKey, forDrum);
  sampleEditorOverlay.classList.add('open');
  if(!sampleId){ seCutRestore(null); sePTSet(ptOf(null)); }
  seSetMode('trim'); seUpdatePlayModeUI(); seHistReset(); seFxClose(); // Effekte (js/sample-fx.js, #16)
  syncBottomBarVisibility();
  seZoomFactor=1; seZoomEl.value=1; seZoomValEl.textContent='1.0×';
  requestAnimationFrame(()=>{ seWaveScroll.scrollLeft=0; drawSEWave(); updateSETrimUI(); });
}
// Ziel oben im Kopf (#78, Mockup issue-78.html A): „für Pad 3“ / „für SAMPLER“ / „für Snare“; ohne Ziel leer (nur Meine Samples)
function seForSync(pad, smp, key, drum){
  let t='';
  if(drum){ const tr=TRACKS.find(x=>x.id===drum); t=tr ? trLabel(tr) : ''; }
  else if(smp) t=trTitle(smp)+(seKeyN!=null ? ' · '+smpKeyName(smp,seKeyN) : '');
  else if(pad!=null) t='Pad '+(pad+1);
  const el=$id('seFor'); el.textContent=t ? 'für '+t : ''; el.hidden=!t;
}
function closeSampleEditor(){
  const back=seDrumId && sampleEditorOverlay.classList.contains('open');
  if(seDrumId && !seSaved && typeof dxPending!=='undefined' && dxPending===seDrumId) dxCancel(); // neue Drum-Zeile ohne Sound wieder weg
  seDrumId=null;
  if(seIsRecording) seStopRecording();
  seStopPreview(); seCutStop(); seFxClose();
  sampleEditorOverlay.classList.remove('open');
  syncBottomBarVisibility();
  if(back) openSetEditor(); // aus dem Set-Editor gekommen (#78): dorthin zurück
}
sampleEditorCloseBtn.addEventListener('click', closeSampleEditor);

// ---- Modus Schneiden (v117, #11, Mockup docs/mockups/issue-11.html): Sample in Stücke teilen, jedes Stück wird ein
// eigener Bibliothekseintrag `<Quelle>.s<n>` mit Verweis `src` aufs Original (Entscheidung #11: kein Eintrag mit
// Schnittmarken — Pads, Sampler, Drum-Sets und Export bleiben unverändert). Das Original merkt sich die Schnitte
// (`cuts`, relativ zum Anfang), erneutes Schneiden ersetzt die Stücke desselben Originals (gleiche IDs, Überzählige
// werden gelöscht). Schnitte rasten knackfrei ein, jedes Stück bekommt zusätzlich 1,5 ms Ein- / 3 ms Ausblenden
// (Stereo: Nulldurchgang gilt nur für Kanal 1). Stücke → Pads 1…12. ----
let seCuts=[], seCutBuf=null, seCutSel=0, seCutTap=null, seCutAutoMode='hit', seCutSens=0.15, seCutToPads=true, seCutSrc=null, seCutDragS=null;
const seCutPanel=$id('seSlicePanel'), seCutSensEl=$id('seCutSens'), seCutCntEl=$id('seCutCnt'), seCutWarnEl=$id('seCutWarn'), seSlicePadsChip=$id('seSlicePadsChip');
const seCutBands=[], seCutTabs=[];
function seCutRestore(entry){
  seCutSel=0; seCutTap=null; seCutStop();
  if(entry && Array.isArray(entry.cuts) && entry.cuts.length && seWorkingBuffer){
    seCuts=entry.cuts.slice(); seCutBuf=seWorkingBuffer; seCutAutoMode=''; seCutSens=entry.cutSens!=null ? entry.cutSens : 0.15;
  } else { seCuts=[]; seCutBuf=null; seCutAutoMode='hit'; seCutSens=0.15; }
  seCutSensEl.value=seCutSens;
}
function seCutBounds(){
  if(!seWorkingBuffer) return [0,0];
  const c = seCutBuf===seWorkingBuffer ? seCuts.filter(t=>t>seTrimStart+0.01 && t<seTrimEnd-0.01) : [];
  return [seTrimStart, ...c, seTrimEnd];
}
function seOnsets(buf, a, b, s){ return smpOnsets(buf, a, b, s, seSnapZero); } // Logik in js/wav-export.js (auch für Tempo „Beats“)
function seCutAutoRun(){
  if(!seWorkingBuffer) return;
  const a=seTrimStart, b=seTrimEnd;
  if(seCutAutoMode==='hit') seCuts=seOnsets(seWorkingBuffer, a, b, seCutSens);
  else if(seCutAutoMode){ const n=+seCutAutoMode; seCuts=[]; for(let k=1;k<n;k++) seCuts.push(seSnapZero(a+(b-a)*k/n)); }
  seCutBuf=seWorkingBuffer; seCutSel=0; seCutDraw();
}
function seCutReplacedPads(n){ // Pads mit fremdem Sample, die Stücke bekommen würden
  const m=seCutToPads ? Math.min(n, PAD_COUNT) : 0, own=id=>seEditingId && (id===seEditingId || id.startsWith(seEditingId+'.s')), r=[];
  for(let i=0;i<m;i++) if(padSampleId[i] && !own(padSampleId[i])) r.push(i+1);
  return r;
}
function seCutDraw(){
  const slice=seEditMode==='slice' && !!seWorkingBuffer;
  if(slice && seCutBuf!==seWorkingBuffer){ seCutAutoRun(); return; }
  const B=slice ? seCutBounds() : [], n=Math.max(0, B.length-1);
  sePadChips.forEach((c,i)=>{ const has=slice && seCutToPads && i<n; c.classList.toggle('s', has); c.textContent=has ? 'S'+(i+1) : i+1; });
  if(!slice){ seCutBands.forEach(e=>e.remove()); seCutBands.length=0; seCutTabs.forEach(e=>e.remove()); seCutTabs.length=0; return; }
  if(seCutSel>=n) seCutSel=n-1;
  const d=seWorkingBuffer.duration, w=seInnerWidth();
  while(seCutBands.length<n){ const e=document.createElement('div'); e.className='se-cut-band'; e.innerHTML='<b></b>'; seWaveInner.insertBefore(e, seCursorEl); seCutBands.push(e); }
  while(seCutBands.length>n) seCutBands.pop().remove();
  seCutBands.forEach((e,i)=>{ e.style.left=B[i]/d*w+'px'; e.style.width=(B[i+1]-B[i])/d*w+'px'; e.querySelector('b').textContent=i+1; e.classList.toggle('sel', i===seCutSel); e.classList.toggle('first', i===0); });
  while(seCutTabs.length<n-1){ const t=document.createElement('div'); t.className='se-cut-tab'; t.addEventListener('pointerdown', seCutTabDown); seGripEl.appendChild(t); seCutTabs.push(t); }
  while(seCutTabs.length>n-1) seCutTabs.pop().remove();
  let minSp=1e9; for(let k=1;k<B.length;k++) minSp=Math.min(minSp, (B[k]-B[k-1])/d*w);
  const tw=Math.max(14, Math.min(34, minSp-3));
  seCutTabs.forEach((t,i)=>{ t.style.left=B[i+1]/d*w+'px'; t.style.width=tw+'px'; t.style.marginLeft=(-tw/2)+'px'; t.textContent=tw>=22 ? i+2 : ''; t.dataset.i=i; });
  seCutCntEl.textContent=n+(n===1 ? ' Stück' : ' Stücke');
  seCutPanel.querySelectorAll('[data-a]').forEach(b=>b.classList.toggle('on', b.dataset.a===seCutAutoMode));
  $id('seCutSensRow').style.opacity=seCutAutoMode==='hit' ? 1 : .4;
  const warn=[];
  if(n<2) warn.push('Noch keine Schnitte: Empfindlichkeit erhöhen, 4/8/16 wählen oder in die Welle tippen und + drücken.');
  if(seCutToPads && n>PAD_COUNT) warn.push('Nur '+PAD_COUNT+' Pads: '+(n===PAD_COUNT+1 ? 'Stück '+n+' kommt' : 'Stück '+(PAD_COUNT+1)+'–'+n+' kommen')+' nur in die Bibliothek.');
  const rp=n>1 ? seCutReplacedPads(n) : [];
  if(rp.length) warn.push('Ersetzt Pad '+rp.join(', ')+' (deren Samples bleiben in der Bibliothek).');
  seCutWarnEl.textContent=warn.join(' '); seCutWarnEl.classList.toggle('on', warn.length>0);
}
// Griffe der Schnitte ziehen (relativ, Feinmodus wie S/E, rastet knackfrei ein)
function seCutTabDown(e){
  e.preventDefault(); e.stopPropagation(); const i=+e.currentTarget.dataset.i, B=seCutBounds();
  try{ e.currentTarget.setPointerCapture(e.pointerId); }catch(_){}
  seCuts=B.slice(1,-1); seCutDragS={i, el:e.currentTarget, id:e.pointerId, lx:e.clientX, t:seCuts[i]}; seCutDragS.el.classList.add('on');
}
window.addEventListener('pointermove', e=>{
  const D=seCutDragS; if(!D || e.pointerId!==D.id) return; e.preventDefault();
  const d=seWorkingBuffer.duration, dx=e.clientX-D.lx; D.lx=e.clientX;
  D.t+=dx*seFineFactor(e.clientY)*d/seInnerWidth();
  const lo=(D.i ? seCuts[D.i-1] : seTrimStart)+0.02, hi=(D.i<seCuts.length-1 ? seCuts[D.i+1] : seTrimEnd)-0.02;
  seCuts[D.i]=Math.min(hi, Math.max(lo, seSnapZero(D.t))); seCutAutoMode=''; seCutDraw();
}, {passive:false});
function seCutDragEnd(e){ const D=seCutDragS; if(!D || (e && e.pointerId!==D.id)) return; D.el.classList.remove('on'); seCutDragS=null; seCutSel=D.i+1; seCutDraw(); seCutPlay(seCutSel); }
window.addEventListener('pointerup', seCutDragEnd); window.addEventListener('pointercancel', seCutDragEnd);
// Antippen der Welle = Stück wählen und anhören; die Stelle merkt sich + für einen neuen Schnitt
seWaveInner.addEventListener('pointerdown', e=>{
  if(seEditMode!=='slice' || !seWorkingBuffer || e.target.closest('#seGrip')) return;
  const r=seWaveInner.getBoundingClientRect(), t=(e.clientX-r.left)/r.width*seWorkingBuffer.duration; seCutTap=t;
  const B=seCutBounds(), i=B.findIndex((b,k)=>k<B.length-1 && t>=b && t<B[k+1]); if(i<0) return;
  seCutSel=i; seCutDraw(); seCutPlay(i);
});
seCutPanel.querySelectorAll('[data-a]').forEach(b=>b.addEventListener('click', ()=>{ seCutAutoMode=b.dataset.a; seCutAutoRun(); }));
seCutSensEl.addEventListener('input', ()=>{ seCutSens=+seCutSensEl.value; seCutAutoMode='hit'; seCutAutoRun(); });
$id('seCutAdd').addEventListener('click', ()=>{
  if(seCutTap==null || !seWorkingBuffer) return; const t=seSnapZero(seCutTap), B=seCutBounds();
  if(t<=seTrimStart+0.02 || t>=seTrimEnd-0.02 || B.some(c=>Math.abs(c-t)<0.02)) return;
  seCuts=[...B.slice(1,-1), t].sort((a,b)=>a-b); seCutBuf=seWorkingBuffer; seCutSel=seCuts.indexOf(t)+1; seCutAutoMode=''; seCutDraw();
});
$id('seCutDel').addEventListener('click', ()=>{
  const B=seCutBounds(); seCuts=B.slice(1,-1); if(!seCuts.length) return;
  const i=Math.max(0, seCutSel-1); seCuts.splice(i,1); seCutSel=Math.max(0,i); seCutAutoMode=''; seCutDraw();
});
seSlicePadsChip.addEventListener('click', ()=>{ seCutToPads=!seCutToPads; seSlicePadsChip.classList.toggle('on', seCutToPads); seCutDraw(); });
// Stücke → Tasten (#76): Ziel = Sampler-Spur, für die der Editor geöffnet wurde, sonst eine neue Sampler-Spur
let seCutToKeys=false;
const seKeysTarget=()=>seAssignTrack && seSmpTr && TRACKS.indexOf(seSmpTr)>=0 ? seSmpTr : null;
function seKeysChipSync(){ const c=$id('seSliceKeysChip'); if(!c) return; c.classList.toggle('on', seCutToKeys); const t=seKeysTarget(); $id('seSliceKeysTo').textContent=t ? trTitle(t) : 'neue Spur'; }
$id('seSliceKeysChip').addEventListener('click', ()=>{ seCutToKeys=!seCutToKeys; seKeysChipSync(); });
// Stücke auf Tasten legen: ab der gewählten Taste, sonst dort, wo Stücke desselben Originals lagen, sonst hinter die belegten Tasten (leer: ab C3)
function seSlicesToKeys(srcId, kids, name){
  let tr=seKeysTarget();
  if(!tr){ if(melCount()>=MEL_MAX){ hmToast('Höchstens '+MEL_MAX+' Melodiespuren – Stücke nur in der Bibliothek', false); return null; }
    tr=trCreate('sampler', {label:melSuggest(String(name||'LOOP').toUpperCase().replace(/[^A-Z0-9ÄÖÜ ]/g,'').trim().slice(0,8)||'LOOP')}); trAttach(tr, null); melChanged(tr); }
  const pre='lib:'+srcId+'.s', o={...(tr.smpKeys||{})}, own=Object.keys(o).map(Number).filter(n=>o[n].startsWith(pre)), all=Object.keys(o).map(Number);
  const a=seKeyN!=null ? seKeyN : own.length ? Math.min(...own) : all.length ? Math.max(...all)+1 : smpKeyC3(tr);
  own.forEach(n=>delete o[n]); kids.forEach((e,i)=>o[a+i]='lib:'+e.id); tr.smpKeys=o;
  smpSetKeys(tr, true); return {tr, a, b:a+kids.length-1};
}
function seCutPadTap(i){
  const n=seCutBounds().length-1; if(!seCutToPads || i>=n) return;
  seCutSel=i; seCutDraw(); seCutPlay(i);
  const c=sePadChips[i]; c.classList.add('pl'); setTimeout(()=>c.classList.remove('pl'), 180);
}
let seCutSrcNode=null;
function seCutStop(){ if(seCutSrcNode){ try{ seCutSrcNode.stop(); }catch(_){} seCutSrcNode=null; } }
function seCutPlay(i){
  const B=seCutBounds(); if(!seWorkingBuffer || !audioCtx || i>=B.length-1) return;
  seStopPreview(); seCutStop();
  const s=audioCtx.createBufferSource(); s.buffer=seWorkingBuffer; s.connect(master); s.start(audioCtx.currentTime+0.01, B[i], B[i+1]-B[i]); seCutSrcNode=s;
}
// Stück als eigener Puffer, mit kurzem Ein-/Ausblenden gegen Knacken (auch im 2. Kanal)
function seCutPiece(buf, a, b){
  const out=bufferSlice(buf, a, b), sr=out.sampleRate, L=out.length;
  const fi=Math.min(Math.round(sr*0.0015), L>>2), fo=Math.min(Math.round(sr*0.003), L>>2);
  for(let c=0;c<out.numberOfChannels;c++){ const d=out.getChannelData(c);
    for(let i=0;i<fi;i++) d[i]*=i/fi;
    for(let i=0;i<fo;i++) d[L-1-i]*=i/fo; }
  return out;
}
async function seSaveSlices(){
  const B=seCutBounds(), n=B.length-1, a0=seTrimStart, now=Date.now();
  const srcId=seEditingId || genId();
  const old=seEditingId ? await loadSampleLibraryEntry(seEditingId).catch(()=>null) : null;
  const name=(old && old.name) || 'Loop '+new Date().toLocaleTimeString('de-DE',{hour:'2-digit',minute:'2-digit'});
  const hasLoop=seLoopBuf===seWorkingBuffer && seLoopStart!=null && seLoopEnd!=null, [la,lb]=seLoopBounds();
  const src={id:srcId, name, blob:audioBufferToWavBlob(bufferSlice(seWorkingBuffer, seTrimStart, seTrimEnd), 'f32'), offsetStart:0, offsetEnd:null, savedAt:now,
    playMode:sePlayMode, overlap:seOverlap, loopStart:hasLoop ? la-a0 : null, loopEnd:hasLoop ? lb-a0 : null, loopXf:hasLoop && seSnap ? +loopXfWant(la,lb).toFixed(4) : 0,
    cuts:B.slice(1,-1).map(t=>+(t-a0).toFixed(5)), cutSens:seCutSens, ...sePTSave()};
  if(old && old.root!=null) src.root=old.root;
  if(old && old.src){ src.src=old.src; src.slice=old.slice; }
  await saveSampleLibraryEntry(src);
  const prev=(await listSampleLibrary()).filter(e=>e.src===srcId), kids=[];
  for(let k=0;k<n;k++){
    const e={id:srcId+'.s'+(k+1), name:name+' '+(k+1), src:srcId, slice:k+1, blob:audioBufferToWavBlob(seCutPiece(seWorkingBuffer, B[k], B[k+1]), 'f32'),
      offsetStart:0, offsetEnd:null, savedAt:now, playMode:'oneshot', overlap:false, loopStart:null, loopEnd:null, loopXf:0, ...sePTSave()};
    await saveSampleLibraryEntry(e); kids.push(e);
  }
  const kidIds=new Set(kids.map(e=>e.id)), gone=prev.filter(e=>!kidIds.has(e.id));
  for(const e of gone) await deleteSampleLibraryEntry(e.id);
  [src, ...kids, ...gone].forEach(e=>{ delete SMPL['lib:'+e.id]; }); samplerSync(); // Sampler-Spuren mit Original/Stücken laden neu
  const m=seCutToPads ? Math.min(n, PAD_COUNT) : 0, goneIds=new Set(gone.map(e=>e.id));
  for(let i=0;i<PAD_COUNT;i++){
    const id=padSampleId[i];
    if(i<m) await applySampleToPad(i, kids[i]);
    else if(!id) continue;
    else if(kidIds.has(id)) await applySampleToPad(i, kids.find(e=>e.id===id));
    else if(goneIds.has(id)) padClear(i);
    else if(id===srcId) await applySampleToPad(i, src);
  }
  const ds=Object.values(drumSet.voices).some(v=>v && v.t==='smp' && (kidIds.has(v.sampleId) || goneIds.has(v.sampleId) || v.sampleId===srcId));
  if(ds) await drumSetLoadBuffers();
  const tk=seCutToKeys && n ? seSlicesToKeys(srcId, kids, name) : null;
  closeSampleEditor();
  hmToast(n+' Stücke von „'+name+'“ angelegt'+(m ? ' · Pad 1–'+m : '')+(tk ? ' · Tasten '+smpKeyName(tk.tr,tk.a)+'–'+smpKeyName(tk.tr,tk.b) : ''), false);
  if(tk){ smpKeysChanged(tk.tr); setTimeout(()=>smpKeysEdit(tk.tr), 250); }
}

// ---- Tonhöhe / Tempo (v118, #11 Stufe 2, Variante B): Werte im Eintrag, Original bleibt; Rechnen in js/wav-export.js (ptRender).
// Plattenspieler: Tempo folgt der Tonhöhe (Zeile Tempo zeigt das Ergebnis); Beats/Töne: Tempo frei. ----
let sePT=ptOf(null), sePTCache={k:'', b:null}, sePTBufN=0;
const sePTBufId=new WeakMap();
function sePTSet(pt){ sePT=pt; sePTSync(); }
function sePTSave(){ return ptIsOn(sePT) ? {semi:sePT.semi, tempo:sePT.tempo, art:sePT.art} : {art:sePT.art}; }
function sePTSync(){
  const v=$id('sePTSemi'), t=$id('sePTTempo'), eff=sePT.art==='rate' ? Math.round(100*Math.pow(2,sePT.semi/12)) : sePT.tempo;
  v.textContent=(sePT.semi>0?'+':'')+sePT.semi+' HT'; v.classList.toggle('def', !sePT.semi);
  t.textContent=eff+' %'; t.classList.toggle('def', eff===100);
  $id('sePTTempoRow').classList.toggle('dis', sePT.art==='rate');
  $id('sePTArt').querySelectorAll('[data-art]').forEach(b=>b.classList.toggle('on', b.dataset.art===sePT.art));
  $id('sePTNote').textContent = sePT.art==='rate' ? 'Wie Plattenspieler: höher = schneller. Sauberster Klang.'
    : sePT.art==='beats' ? 'Anschläge bleiben unverändert, nur die Abstände ändern sich. Für Drums und Loops.'
    : 'Zeitdehnung für Flächen und Gesang. Schneller klingt meist besser als langsamer.';
}
// Ausschnitt S–E mit Tonhöhe/Tempo (Schleife: mit Überblendung); Beats nimmt die Schnitte aus dem Schneiden, sonst Anschläge
function sePTRegion(loop){
  if(!sePTBufId.has(seWorkingBuffer)) sePTBufId.set(seWorkingBuffer, ++sePTBufN);
  const cuts=seCutBuf===seWorkingBuffer ? seCuts.filter(t=>t>seTrimStart && t<seTrimEnd) : null;
  const k=[sePTBufId.get(seWorkingBuffer), seTrimStart, seTrimEnd, sePT.semi, sePT.tempo, sePT.art, loop ? seLoopBounds().join()+seXfWant() : '', cuts ? cuts.join() : ''].join('|');
  if(sePTCache.k!==k){
    const src=bufferSlice(loop ? seXfBuffer() : seWorkingBuffer, seTrimStart, seTrimEnd);
    sePTCache={k, b:ptRender(src, sePT, cuts && cuts.length ? cuts.map(t=>t-seTrimStart) : null)};
  }
  return sePTCache.b;
}
function sePTChanged(){ sePTSync(); if(sePreviewSrc){ seStopPreview(); sePreviewBtn.click(); } }
document.querySelectorAll('#sePT [data-pt]').forEach(b=>b.addEventListener('click', ()=>{
  const d=+b.dataset.d;
  if(b.dataset.pt==='semi') sePT.semi=Math.max(-12, Math.min(12, sePT.semi+d)); else sePT.tempo=Math.max(50, Math.min(200, sePT.tempo+d));
  sePTChanged();
}));
$id('sePTArt').querySelectorAll('[data-art]').forEach(b=>b.addEventListener('click', ()=>{ sePT.art=b.dataset.art; sePTChanged(); }));
sePTSync();
