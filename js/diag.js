"use strict";
// =========================================================================
// HINTERGRUND-DIAGNOSE (#101) — Testwerkzeug, nicht für den Alltag.
// Eingeschaltet über die Latenz-Testseite (localStorage 'mrm44_diag' = nächste Stufe).
// Jeder Ausflug in den Hintergrund schaltet genau einen Verdächtigen ab; beim Zurückkommen
// wird alles wiederhergestellt, das Ergebnis mit Stufe protokolliert (bgReport → audLog 'bg')
// und die nächste Stufe gewählt. So lässt sich am Handy eingrenzen, was das Kratzen auslöst.
// =========================================================================
const DIAG_ST=[
  ['normal','Normal (nichts abgeschaltet)'],
  ['stumm','Keine Noten (Takt läuft, nichts wird gespielt)'],
  ['fx','Effekte ab (Hall, Delay, Raum, Master-Effekte)'],
  ['meter','Pegelmesser ab (alle Analyser)'],
  ['wl','Worklets ab (FM-Sammler, Synth-Plugins)'],
  ['klick','Nur Klick (Drumstar-Ausgang ab, einfacher Klick wie Testseite)']];
const DIAG={on:false, st:0, cur:null, mute:false, undo:[]};
function diagRead(){ let v=null; try{ v=localStorage.getItem('mrm44_diag'); }catch(e){} DIAG.on=v!=null; DIAG.st=(+v||0)%DIAG_ST.length; }
function diagName(){ return DIAG.cur ? DIAG.cur[0] : ''; }
function diagCut(a,b){ try{ b ? a.disconnect(b) : a.disconnect(); }catch(e){ return; } DIAG.undo.push(()=>{ if(b) a.connect(b); }); }
function diagCutAll(n,to){ try{ n.disconnect(); }catch(e){ return; } DIAG.undo.push(()=>n.connect(to)); }
function diagEnter(){
  diagRead(); if(!DIAG.on || !audioCtx || !isPlaying) return;
  const S=DIAG_ST[DIAG.st]; DIAG.cur=S; DIAG.undo=[]; const k=S[0];
  if(k==='stumm') DIAG.mute=true;
  if(k==='fx'){
    fxIdleSet('rev',true); fxIdleSet('dl',true); DIAG.undo.push(()=>fxIdleCheck(false));
    const rs=smpRooms.get(audioCtx); if(rs) rs.forEach(r=>{ if(r.conv){ try{ r.conv.disconnect(); }catch(e){} DIAG.undo.push(()=>r.conv.connect(r.dest)); } });
    try{ FXG.mfxIn.disconnect(); FXG.mfxIn.connect(comp); }catch(e){} DIAG.undo.push(()=>fxMasterRebuild());
  }
  if(k==='meter'){
    TRACKS.forEach(t=>{ if(t.panner&&t.analyser) diagCut(t.panner,t.analyser); });
    Object.values(FXG.g||{}).forEach(o=>diagCut(o.v,o.an));
    if(FXG.revAn) diagCut(FXG.revOut,FXG.revAn); if(FXG.dlAn) diagCut(FXG.dlOut,FXG.dlAn);
    if(masterAnalyser) diagCut(comp,masterAnalyser);
  }
  if(k==='wl'){
    const H=FM_HOSTS.get(audioCtx); if(H) H.forEach((m,bus)=>m.forEach(h=>diagCutAll(h.tail,bus)));
    TRACKS.forEach(t=>{ const o=t._syn; if(o&&o.g&&o.bus) diagCutAll(o.g,o.bus); });
  }
  if(k==='klick'){
    DIAG.mute=true;
    try{ master.disconnect(); }catch(e){} DIAG.undo.push(()=>master.connect(FXG.mfxIn));
    TRACKS.forEach(t=>{ if(t.panner&&t.analyser) diagCut(t.panner,t.analyser); });
    Object.values(FXG.g||{}).forEach(o=>diagCut(o.v,o.an));
    if(FXG.revAn) diagCut(FXG.revOut,FXG.revAn); if(FXG.dlAn) diagCut(FXG.dlOut,FXG.dlAn);
    if(masterAnalyser) diagCut(comp,masterAnalyser);
    DIAG.click=true;
  }
}
function diagLeave(){
  if(!DIAG.cur) return; DIAG.mute=false; DIAG.click=false;
  DIAG.undo.reverse().forEach(f=>{ try{ f(); }catch(e){} }); DIAG.undo=[]; DIAG.cur=null;
  DIAG.st=(DIAG.st+1)%DIAG_ST.length; try{ localStorage.setItem('mrm44_diag', String(DIAG.st)); }catch(e){}
  if(typeof diagPanel==='function') diagPanel();
}
// Klick-Stufe: einfacher Beat direkt auf den Ausgang (wie docs/test/hintergrund.html, „Keine Last“)
function diagClick(step,time){
  if(!DIAG.click || !audioCtx) return;
  if(step%4===0){ const o=audioCtx.createOscillator(), g=audioCtx.createGain(); o.frequency.setValueAtTime(step%16===0?110:180,time); o.frequency.exponentialRampToValueAtTime(45,time+0.12);
    g.gain.setValueAtTime(0.5,time); g.gain.exponentialRampToValueAtTime(0.001,time+0.25); o.connect(g).connect(audioCtx.destination); o.start(time); o.stop(time+0.26); }
}
// Kleine Anzeige (nur wenn eingeschaltet): nächste Stufe, Beenden
function diagPanel(){
  diagRead(); let el=document.getElementById('diagBox');
  if(!DIAG.on){ if(el) el.remove(); return; }
  if(!el){ el=document.createElement('div'); el.id='diagBox';
    el.style.cssText='position:fixed;left:8px;right:8px;bottom:calc(env(safe-area-inset-bottom) + 74px);z-index:9999;background:#2a1414;border:1px solid #ff6b6b;border-radius:10px;padding:8px 10px;color:#ffd0d0;font:600 13px Rajdhani,system-ui,sans-serif;display:flex;gap:8px;align-items:center';
    document.body.appendChild(el); }
  const S=DIAG_ST[DIAG.st];
  el.innerHTML='<div style="flex:1">DIAGNOSE '+(DIAG.st+1)+'/'+DIAG_ST.length+': '+S[1]+'<br><span style="opacity:.75">Beat läuft → App wechseln, 15 s hinhören → zurück</span></div><button style="min-height:36px;padding:0 10px;border-radius:8px;border:1px solid #ff6b6b;background:transparent;color:#ffd0d0;font:700 13px Rajdhani">Beenden</button>';
  el.querySelector('button').onclick=()=>{ try{ localStorage.removeItem('mrm44_diag'); }catch(e){} diagPanel(); };
}
transportOn('step', a=>diagClick(a.step, a.time));
diagPanel();
