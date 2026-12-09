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
  ['stumm','Keine Noten (Stille – nur als Vergleich)'],
  ['hall','Hall + Delay ab'],
  ['raum','Raumklang der Sample-Kits ab'],
  ['master','Master-Effekte ab (Kompressor …)'],
  ['fx','Alle Effekte ab (Hall, Delay, Raum, Master)'],
  ['wl','FM-Drums + Synth-Plugins ab']];
const DIAG={on:false, st:0, cur:null, mute:false, undo:[], notes:0, ctx:''};
function diagRead(){ let v=null; try{ v=localStorage.getItem('mrm44_diag'); }catch(e){} DIAG.on=v!=null; DIAG.st=(+v||0)%DIAG_ST.length; }
function diagName(){ return DIAG.cur ? DIAG.cur[0] : ''; }
function diagCut(a,b){ try{ b ? a.disconnect(b) : a.disconnect(); }catch(e){ return; } DIAG.undo.push(()=>{ if(b) a.connect(b); }); }
function diagCutAll(n,to){ try{ n.disconnect(); }catch(e){ return; } DIAG.undo.push(()=>n.connect(to)); }
function diagEnter(){
  diagRead(); if(!DIAG.on || !audioCtx || !isPlaying) return;
  const S=DIAG_ST[DIAG.st]; DIAG.cur=S; DIAG.undo=[]; DIAG.notes=0; const k=S[0];
  // Kontext: was lief überhaupt (Kits, Sends, Räume, Master-Effekte, Plugins)
  const rs=smpRooms.get(audioCtx), I=FXG.idle||{};
  DIAG.ctx='kits '+DRUM_TRACKS.map(d=>d.kit).join('+')+', hall '+(I.rev?'ab':'an')+', delay '+(I.dl?'ab':'an')+', räume '+(rs?rs.size:0)
    +', master '+(masterFx.filter(f=>f.on).map(f=>f.t).join('+')||'–')+', synth '+TRACKS.filter(t=>t._syn).length+', fm '+[...(FM_HOSTS.get(audioCtx)||new Map()).values()].reduce((a,m)=>a+m.size,0);
  if(k==='stumm') DIAG.mute=true;
  if(k==='hall'||k==='fx'){ fxIdleSet('rev',true); fxIdleSet('dl',true); DIAG.undo.push(()=>fxIdleCheck(false)); }
  if(k==='raum'||k==='fx'){ const rs=smpRooms.get(audioCtx); if(rs) rs.forEach(r=>{ if(r.conv) diagCutAll(r.conv,r.dest); }); }
  if(k==='master'||k==='fx'){ try{ FXG.mfxIn.disconnect(); FXG.mfxIn.connect(comp); }catch(e){} DIAG.undo.push(()=>fxMasterRebuild()); }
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
  if(k==='klick_alt'){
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
  DIAG.rs=[]; DIAG.st=(DIAG.st+1)%DIAG_ST.length; try{ localStorage.setItem('mrm44_diag', String(DIAG.st)); }catch(e){}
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
  el.innerHTML='<div style="flex:1">DIAGNOSE '+(DIAG.st+1)+'/'+DIAG_ST.length+': '+S[1]+'<br><span id="diagRdy" style="opacity:.85">…</span></div><button style="min-height:36px;padding:0 10px;border-radius:8px;border:1px solid #ff6b6b;background:transparent;color:#ffd0d0;font:700 13px Rajdhani">Beenden</button>';
  el.querySelector('button').onclick=()=>{ try{ localStorage.removeItem('mrm44_diag'); }catch(e){} diagPanel(); };
  if(!DIAG.tm) DIAG.tm=setInterval(diagReady, 500); DIAG.rs=[]; diagReady();
}
// Bereit-Anzeige: Chrome holt nach einem Hintergrund-Ausflug den Rückstand auf (Audio-Uhr läuft schneller).
// Erst wenn die Uhr 3 s lang gleichmäßig läuft, ist die nächste Messung unverfälscht.
function diagReady(){
  const el=document.getElementById('diagRdy'); if(!el){ if(DIAG.tm){ clearInterval(DIAG.tm); DIAG.tm=null; } return; }
  if(document.hidden) return;
  if(!audioCtx || !isPlaying){ DIAG.rs=[]; el.textContent='Beat starten …'; el.style.color='#ffd0d0'; return; }
  const R=DIAG.rs; R.push([performance.now(), audioCtx.currentTime]); if(R.length>7) R.shift();
  if(R.length<7){ el.textContent='Warten, Uhr wird gemessen …'; el.style.color='#ffc247'; return; }
  const dw=(R[6][0]-R[0][0])/1000, dc=R[6][1]-R[0][1], rate=(dc-dw)/dw;
  if(Math.abs(rate)<0.015){ el.textContent='Bereit → App wechseln, 15 s hinhören, zurück'; el.style.color='#8be86a'; }
  else { el.textContent='Warten, Chrome holt noch auf ('+(rate>0?'+':'')+Math.round(rate*100)+' %) …'; el.style.color='#ffc247'; }
}
transportOn('step', a=>diagClick(a.step, a.time));
diagPanel();
