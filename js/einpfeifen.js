"use strict";
// =========================================================================
// EINPFEIFEN (#55, Mockup docs/mockups/issue-55.html Variante A): Melodie pfeifen oder summen → Noten in der Piano Roll.
// Mikro-Knopf in der Werkzeugleiste öffnet #pfSheet unten im Noteneditor. Ablauf: Bereit → Vorzähler (1 Takt) →
// Aufnahme ab Takt 1 (1/2/4 Takte) → Ergebnis prüfen → Übernehmen. Mitspielen: Beat (nur Drums/Perc, −12 dB),
// Klick oder nichts; Melodiespuren sind stumm (recMute, js/scheduler.js; grpDuckSet, js/fx.js).
// Rechnung in js/pitch.js. Zeit eines Blocks = Kontext-Frame des Mikros − micLatency(), Noten auf den echten Step-Zeiten.
// Ergebnis liegt als Vorschau in tr.events (Kennung pf, roter Rahmen), das Original in PF.orig; Schließen stellt es
// zurück, Übernehmen setzt Rückgängig (bzw. hmConvert) und schreibt die Noten fest. Velocity immer Normal.
// =========================================================================
const PF_DUCK=Math.pow(10,-12/20), PF_LENS=[1,2,4];
const PF={st:'idle', acc:'beat', bars:2, grid:1, snap:true, oct:0, ins:'rep',
  tr:null, frames:[], steps:[], S:32, T0:0, lat:0, src:null, node:null, sink:null, prev:null, raf:0, orig:null, res:[], shift:0, hint:''};
const PF_MIC='<svg viewBox="0 0 24 24"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>';
function pfOpen(){ return $id('pfSheet').classList.contains('open'); }
function pfAvail(){ return !arrOn(); }
function pfBtnHtml(){ return pfAvail() ? '<button class="ib pf-btn'+(pfOpen()?' on':'')+'" data-pa="pf" aria-label="Einpfeifen" title="Einpfeifen">'+PF_MIC+'</button>' : ''; }
function pfMaxBars(){ return Math.max(1,Math.floor(PATTERN_LENGTH/16)); }

function pfShow(tr){
  if(!pfAvail()) return;
  if(pfOpen()){ pfClose(); return; }
  PF.tr=tr; PF.st='idle'; PF.hint=''; PF.bars=Math.min(PF.bars,pfMaxBars());
  if(prRec){ prRec=false; } if(prMode!=='edit') prSetMode('edit');
  $id('pfSheet').classList.add('open'); prWin.classList.add('pf'); pfRender(); prRenderChrome();
}
function pfClose(){
  if(PF.st==='count'||PF.st==='rec') pfFinish(true);
  pfRestore(); if(isPlaying && PF.listen) stop();
  PF.st='idle'; PF.frames=[]; PF.res=[]; PF.tr=null;
  $id('pfSheet').classList.remove('open'); prWin.classList.remove('pf');
  if(prIsOpen()) prRenderChrome();
}
// ---- Aufnahme ----
async function pfRecStart(){
  const tr=PF.tr; if(!tr) return;
  pfRestore(); if(isPlaying) stop();
  try{
    await Promise.resolve(initAudio());
    if(audioCtx.state!=='running') await audioCtx.resume();
    await ensureMicStream();
  }catch(err){ PF.hint='<span class="err">'+micErrorMessage(err)+'</span>'; pfRender(); return; }
  if(!pfOpen() || PF.tr!==tr) return;
  PF.S=Math.min(PATTERN_LENGTH, PF.bars*16); PF.frames=[]; PF.steps=[]; PF.prev=null; PF.oct=0; PF.hint='';
  PF.lat=micLatency(); PF.live=null;
  const onChunk=(d,t)=>{ if(PF.st!=='count'&&PF.st!=='rec') return;
    const sr=audioCtx.sampleRate;
    for(let o=0;o+1024<=d.length;o+=1024){ const cur=d.subarray(o,o+1024), ct=t+o/sr;
      if(PF.prev){ const x=new Float32Array(2048); x.set(PF.prev.d); x.set(cur,1024);
        const r=pitchYin(x,sr), p=PF.prev.t+800/sr-PF.lat; // Mitte des YIN-Fensters
        if(p>=PF.T0-0.1) PF.frames.push({p, m:r.m, rms:r.rms}); PF.live=r; }
      PF.prev={d:cur.slice(), t:ct}; } };
  PF.src=audioCtx.createMediaStreamSource(micStream); PF.sink=audioCtx.createGain(); PF.sink.gain.value=0;
  if(useMicWorklet){
    PF.node=new AudioWorkletNode(audioCtx,'mic-tap',{numberOfInputs:1,numberOfOutputs:1,outputChannelCount:[1]});
    PF.node.port.onmessage=e=>onChunk(e.data.d, e.data.f/audioCtx.sampleRate);
  } else {
    PF.node=audioCtx.createScriptProcessor(2048,1,1);
    PF.node.onaudioprocess=ev=>onChunk(new Float32Array(ev.inputBuffer.getChannelData(0)), audioCtx.currentTime-2048/audioCtx.sampleRate);
  }
  PF.src.connect(PF.node).connect(PF.sink).connect(audioCtx.destination);
  recMute=PF.acc==='beat'?1:2; grpDuckSet(PF.acc==='beat'?PF_DUCK:1);
  const sd=stepDuration(); PF.T0=audioCtx.currentTime+0.15+16*sd;
  for(let k=0;k<4;k++) playMetronomeClick(PF.T0-(16-4*k)*sd, k===0); // 1 Takt Vorzähler
  PF.st='count'; pfRender(); start(PF.T0);
  const loop=()=>{ if(PF.st!=='count'&&PF.st!=='rec') return;
    const now=audioCtx.currentTime, ph=(now-PF.T0-(audioCtx.outputLatency||0))/stepDuration();
    if(PF.st==='count' && ph>=0){ PF.st='rec'; pfRender(); }
    pfLive(ph);
    const end=PF.steps[PF.S]||PF.T0+PF.S*stepDuration();
    if(now-PF.lat>end+0.12){ pfFinish(false); return; }
    PF.raf=requestAnimationFrame(loop); };
  PF.raf=requestAnimationFrame(loop);
}
transportOn('step', ev=>{
  if(PF.st!=='count'&&PF.st!=='rec') return;
  if(ev.abs<=PF.S) PF.steps[ev.abs]=ev.time;
  if(ev.abs>=PF.S) recMute=2;                       // nichts aus dem nächsten Durchlauf anspielen
  else if(PF.acc==='click' && ev.step%4===0) playMetronomeClick(ev.time, ev.step%16===0);
});
transportOn('stop', ()=>{ if(PF.st==='count'||PF.st==='rec') pfFinish(false); if(PF.listen){ PF.listen=false; pfRender(); } });
function pfFinish(cancel){
  const was=PF.st; PF.st='done'; cancelAnimationFrame(PF.raf);
  try{ PF.src.disconnect(); PF.node.disconnect(); PF.sink.disconnect(); }catch(e){}
  if(PF.node && PF.node.port) PF.node.port.onmessage=null;
  PF.src=PF.node=PF.sink=null;
  if(isPlaying) stop();
  recMute=0; grpDuckSet(1);
  if(cancel || was==='count'){ PF.st='idle'; PF.frames=[]; pfRender(); return; }
  // fehlende Step-Zeiten (Stopp vor dem Ende) gleichmäßig fortsetzen
  const sd=stepDuration(); if(PF.steps[0]==null) PF.steps[0]=PF.T0;
  for(let i=1;i<=PF.S;i++) if(PF.steps[i]==null) PF.steps[i]=PF.steps[i-1]+sd;
  PF.steps.length=PF.S+1;
  if(!PF.frames.some(f=>f.m!=null)){ PF.st='idle'; PF.hint='<span class="err">Nichts erkannt – lauter oder näher pfeifen</span>'; pfRender(); return; }
  PF.st='res'; pfCompute(); pfRender();
}
// ---- Ergebnis ----
function pfCenter(tr){ // Lage der Spur (MIDI): Mitte der vorhandenen Noten, sonst Standard
  const base=33+(tr.rootNote||0)+trOct(tr), own=(PF.orig||tr.events).filter(e=>!e.h).map(e=>e.n);
  return base+(own.length ? pitchMed(own) : (isPoly(tr)?12:7));
}
function pfToN(tr,m){
  let x=m-33-(tr.rootNote||0)-trOct(tr), n=Math.round(x);
  if(PF.snap){ let best=null, bd=99; for(let k=Math.floor(x)-6;k<=Math.ceil(x)+6;k++){ if(!pitchInScale(k,tr)) continue; const d=Math.abs(k-x); if(d<bd){ bd=d; best=k; } } if(best!=null) n=best; }
  return Math.max(PR_LO,Math.min(PR_HI,n));
}
function pfMerge(base,res,tr){ // Ersetzen = nur im aufgenommenen Bereich; einstimmige Spur: neue Noten gewinnen
  let b=PF.ins==='rep' ? base.filter(e=>e.s>=PF.S) : base;
  if(!isPoly(tr)) b=b.filter(o=>!res.some(n=>o.s<n.s+n.l && n.s<o.s+o.l));
  return b.concat(res);
}
function pfCompute(){
  const tr=PF.tr; if(!tr) return;
  $id('pfIdle').hidden=$id('pfRun').hidden=true; $id('pfRes').hidden=false; // Höhe des Sheets steht, bevor die Ansicht eingepasst wird
  if(!PF.orig) PF.orig=tr.events;
  PF.shift=pitchShiftFor(PF.frames,pfCenter(tr))+12*PF.oct;
  PF.res=pitchToNotes(PF.frames,{st:PF.steps, grid:PF.grid, shift:PF.shift, toN:m=>pfToN(tr,m)})
    .map(o=>({s:o.s, n:o.n, l:o.l, v:VEL_NORMAL, a:false, sl:false}));
  const prev=JSON.parse(JSON.stringify(PF.orig));
  tr.events=pfMerge(prev, PF.res.map(e=>Object.assign({pf:1},e)), tr);
  prSel=null; prFitView(PF.S>=PATTERN_LENGTH); prCommit(); prRenderGrid();
}
function pfRestore(){
  const tr=PF.tr; if(!tr || !PF.orig) return;
  tr.events=PF.orig; PF.orig=null; evTouch(tr); refreshTrackStepVisuals(tr); if(prIsOpen() && prTr===tr){ prDraw(); }
}
function pfTake(){
  const tr=PF.tr, res=PF.res; if(!tr || !res.length) return;
  if(isPlaying) stop();
  pfRestore();
  if(!hmConvert(tr)) taSnapshot();
  tr.events=pfMerge(tr.events, res.map(e=>Object.assign({},e)), tr);
  PF.res=[]; PF.frames=[]; pfClose(); prSel=null; prCommit();
  hmToast(res.length+' Noten übernommen',true);
}
function pfListen(){
  if(isPlaying){ stop(); return; }
  PF.listen=true; pfRender(); start();
}
// ---- Anzeige ----
function pfSegSet(id,val){ $id(id).querySelectorAll('button').forEach(b=>{ const on=b.dataset.v===String(val); b.classList.toggle('on',on); b.setAttribute('aria-pressed',on); }); }
function pfKeyLbl(tr){ return trKeyMap(tr) ? 'Nur belegte Tasten' : NOTE_NAMES[((9+(tr.rootNote||0))%12+12)%12]+'-'+((SCALES[tr.scale||'minor']||SCALES.minor).label)+' einrasten'; }
function pfRender(){
  const tr=PF.tr, st=PF.st; if(!tr) return;
  $id('pfIdle').hidden=st!=='idle'; $id('pfRun').hidden=st!=='count'&&st!=='rec'; $id('pfRes').hidden=st!=='res';
  $id('pfState').textContent=st==='count'?'Vorzähler':st==='rec'?'nimmt auf':st==='res'?'Ergebnis prüfen':'';
  if(st==='idle'){
    pfSegSet('pfAcc',PF.acc); pfSegSet('pfLen',PF.bars);
    const mx=pfMaxBars(); $id('pfLen').querySelectorAll('button').forEach(b=>{ b.disabled=+b.dataset.v>mx; });
    $id('pfHint').innerHTML=PF.hint || '<b>1 Takt Vorzähler</b>, dann ab Takt 1 im Takt pfeifen oder summen. '
      +(PF.acc==='beat'?'Nur Drums laufen (leiser), Melodiespuren bleiben stumm.':PF.acc==='click'?'Nur der Klick läuft.':'Danach ist es still.');
  }
  if(st==='res'){
    const ok=Math.round((PF.shift-12*PF.oct)/12)+PF.oct;
    $id('pfCnt').innerHTML=PF.res.length+' Noten erkannt <small>'+(ok?Math.abs(ok)+' Okt. '+(ok<0?'tiefer':'höher')+' gelegt':'Oktave wie gepfiffen')+'</small>';
    pfSegSet('pfGrid',PF.grid); pfSegSet('pfIns',PF.ins);
    const sb=$id('pfSnap'); sb.textContent=pfKeyLbl(tr); sb.classList.toggle('on',PF.snap); sb.setAttribute('aria-pressed',PF.snap);
    $id('pfOctA').textContent=PF.oct?('Auto '+(PF.oct>0?'+':'−')+Math.abs(PF.oct)):'Auto';
    const lb=$id('pfListen'); lb.classList.toggle('on',!!(PF.listen&&isPlaying)); lb.lastChild.textContent=PF.listen&&isPlaying?'Stopp':'Anhören';
    $id('pfTake').disabled=!PF.res.length;
  }
}
function pfLive(ph){
  const r=PF.live||{m:null,rms:0};
  $id('pfLv').style.width=Math.min(100,Math.max(0,(20*Math.log10(r.rms||1e-6)+60)/60*100))+'%';
  if(r.m!=null){
    const sh=pitchShiftFor(PF.frames,pfCenter(PF.tr)), d=r.m-Math.round(r.m), c=$id('pfCent');
    $id('pfNote').textContent=NOTE_NAMES[((Math.round(r.m)%12)+12)%12]+(Math.floor(Math.round(r.m)/12)-1);
    $id('pfTo').textContent='→ '+pitchNoteName(PF.tr,pfToN(PF.tr,r.m+sh));
    c.style.left=(50+d*90)+'%'; c.classList.toggle('off',Math.abs(d)>=.2);
  } else { $id('pfNote').textContent='–'; $id('pfTo').textContent=''; }
  const bars=PF.S/16;
  $id('pfPos').textContent=ph<0?('Vorzähler '+Math.max(1,Math.ceil(-ph/4))):('Takt '+Math.min(bars,Math.floor(ph/16)+1)+'/'+bars);
}
// ---- Bedienung ----
$id('pfSheet').addEventListener('click',e=>{
  const b=e.target.closest('button'); if(!b || b.disabled) return; const seg=b.parentElement.id;
  if(b.id==='pfX') pfClose();
  else if(b.id==='pfRec') pfRecStart();
  else if(b.id==='pfStop') pfFinish(false);
  else if(b.id==='pfAgain'){ if(isPlaying) stop(); pfRestore(); PF.st='idle'; PF.res=[]; pfRecStart(); }
  else if(b.id==='pfListen') pfListen();
  else if(b.id==='pfTake') pfTake();
  else if(b.id==='pfSnap'){ PF.snap=!PF.snap; pfCompute(); pfRender(); }
  else if(seg==='pfAcc'){ PF.acc=b.dataset.v; pfRender(); }
  else if(seg==='pfLen'){ PF.bars=+b.dataset.v; pfRender(); }
  else if(seg==='pfGrid'){ PF.grid=+b.dataset.v; pfCompute(); pfRender(); }
  else if(seg==='pfIns'){ PF.ins=b.dataset.v; pfCompute(); pfRender(); }
  else if(seg==='pfOct'){ const o=+b.dataset.o; PF.oct=o===0?0:PF.oct+o; pfCompute(); pfRender(); }
});
// Test-Hook: Rohdaten direkt auswerten (ohne Mikro). frames [{p,m,rms}] in Sekunden ab Takt 1, Step-Zeiten gleichmäßig.
function pfInject(frames, bars){
  const tr=prTr; if(!tr) return null; if(!pfOpen()) pfShow(tr);
  PF.bars=bars||PF.bars; PF.S=Math.min(PATTERN_LENGTH,PF.bars*16); PF.T0=0; const sd=stepDuration();
  PF.steps=[]; for(let i=0;i<=PF.S;i++) PF.steps.push(i*sd);
  PF.frames=frames.slice(); PF.oct=0; PF.st='res'; pfCompute(); pfRender();
  return PF.res.map(e=>({s:e.s,l:e.l,n:e.n}));
}
