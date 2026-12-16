"use strict";
// =========================================================================
// SONG-ÜBERSICHT (#103, Mockup docs/mockups/song-editor-mockup.html C „Kombi“)
// Zeitleiste waagerecht scrollbar mit Zoom, Spurnamen bleiben links stehen, Clips als Blöcke mit Buchstaben
// (gleicher Inhalt = gleicher Buchstabe, arrGroupClips), Abschnitte-Leiste TEIL + Übersicht oben (#sgMini),
// Loop-Bereich (arr.loop), Aktionsleiste unten (#ovActions). Datenmodell und Bearbeitung: js/events.js.
// =========================================================================
const SG_ZOOM=[6,10,16,26,40]; // px je Takt
let sgZoom=2; try{ const z=+localStorage.getItem('mrm44_sgZoom'); if(z>=0 && z<SG_ZOOM.length) sgZoom=z; }catch(e){}
const SG_LW=64; // Breite der Namensspalte
const ovRows=$id('ovRows'), ovActions=$id('ovActions'), sgMini=$id('sgMini');
let ovSel=null, ovSec=null; // gewählter Clip {gid,start} bzw. Abschnitt (Index)
const SG_IC={
  edit:'<svg class="uic" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16z"/></svg>',
  dup:'<svg class="uic" viewBox="0 0 24 24" aria-hidden="true"><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 4H6a2 2 0 0 0-2 2v10"/></svg>',
  del:'<svg class="uic" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>',
  len:'<svg class="uic" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h16M8 8l-4 4 4 4M16 8l4 4-4 4"/></svg>',
  loop:'<svg class="uic" viewBox="0 0 24 24" aria-hidden="true"><path d="M17 3l3 3-3 3"/><path d="M4 12V9a3 3 0 0 1 3-3h13"/><path d="M7 21l-3-3 3-3"/><path d="M20 12v3a3 3 0 0 1-3 3H4"/></svg>',
};
// Instrumentfarbe einer Gruppe (Drums blau, Perc türkis, Acid orange, Cosmic lila, Keys gelb, Sampler grün, Synth pink)
const SG_COL={'':'255,138,61', cos:'184,140,255', pno:'255,209,102', smp:'139,232,106', syn:'255,126,182'};
function sgCol(g){ const d=dtById(g.id); if(d) return d.kind==='perc' ? '45,212,191' : '63,169,255';
  const tr=TRACKS.find(t=>g.ids.indexOf(t.id)>=0), I=tr && trInst(tr); return I ? (SG_COL[I.cls]||SG_COL['']) : '63,169,255'; }
function ovSay(m){ hmToast(m,false); }
function sgDur(bars){ const s=Math.round(bars*4*60/bpm); return Math.floor(s/60)+':'+String(s%60).padStart(2,'0'); }
function sgW(){ return SG_ZOOM[sgZoom]; }
function sgHas(){ return arrHasClips() || arr.secs.length>0; }
function sgShown(){ // gezeigte Takte: Song + 8 freie zum Antippen, mindestens Bildschirmbreite
  const sc=ovRows.querySelector('.sg-tl'), vw=(sc ? sc.clientWidth : ovRows.clientWidth||340)-SG_LW;
  return Math.min(ARR_MAX, Math.max((sgHas()?arr.bars:0)+8, 16, Math.ceil(vw/sgW())));
}
function sgPreview(g, c){ // Step-Vorschau über den ganzen Clip
  const trs=arrGroupTracks(g.id), n=c.bars*16; let svg='<svg viewBox="0 0 '+n+' 10" preserveAspectRatio="none" aria-hidden="true">';
  for(let s=0;s<n;s++){ const k=trs.filter(t=>clipV(t.id,c.start*16+s)>0).length; if(k){ const hh=Math.max(2,Math.min(10,k/3*10)); svg+='<rect x="'+s+'" y="'+(10-hh)+'" width="0.7" height="'+hh+'"/>'; } }
  return svg+'</svg>';
}
function ovRender(){
  if(!isPlaying && switchTabIsSong()) arr.enabled=arrHasClips();
  if(ovSec!==null && ovSec>=arr.secs.length) ovSec=null;
  const W=sgW(), sc0=ovRows.querySelector('.sg-tl'), sx=sc0?sc0.scrollLeft:0;
  const N=sgShown(), full=N*W, has=sgHas();
  $id('sgInfo').textContent=bpm+' BPM · '+(has?arr.bars:0)+' Takte · '+sgDur(has?arr.bars:0);
  $id('sgLoop').classList.toggle('on', !!arr.loop);
  $id('sgZoomIn').disabled=sgZoom>=SG_ZOOM.length-1; $id('sgZoomOut').disabled=sgZoom<=0;
  // Übersicht der Abschnitte
  sgMini.innerHTML='';
  if(arr.secs.length){ const T=Math.max(arr.bars, arrSecTotal());
    arr.secs.forEach((x,i)=>{ const d=document.createElement('button'); d.className='sg-mp'+(ovSec===i?' on':''); d.style.flex=x.b; d.textContent=x.b/T>0.09 ? x.n : x.n[0]; d.onclick=()=>sgSecPick(i,true); sgMini.appendChild(d); });
    if(arr.bars>arrSecTotal()){ const r=document.createElement('span'); r.className='sg-mp rest'; r.style.flex=arr.bars-arrSecTotal(); sgMini.appendChild(r); }
  }
  sgMini.style.display=arr.secs.length?'':'none';
  // Zeitleiste
  let h='<div class="sg-tl"><div class="sg-w" style="width:'+(SG_LW+full)+'px;--bw:'+W+'px">';
  h+='<div class="sg-ruler"><div class="sg-lab">TAKT</div><div class="sg-lane" style="width:'+full+'px">';
  const step=W<10?8:4; for(let b=0;b<N;b+=step) h+='<span style="left:'+b*W+'px">'+(b+1)+'</span>';
  if(arr.loop) h+='<i class="sg-loop" style="left:'+arr.loop[0]*W+'px;width:'+(arr.loop[1]-arr.loop[0])*W+'px"></i>';
  h+='</div></div>';
  h+='<div class="sg-secs"><div class="sg-lab">TEIL</div><div class="sg-lane" style="width:'+full+'px">';
  arr.secs.forEach((x,i)=>{ const s=arrSecStart(i); h+='<button class="sg-sec'+(ovSec===i?' on':'')+'" data-i="'+i+'" style="left:'+(s*W+1)+'px;width:'+(x.b*W-2)+'px">'+(x.b*W>44?x.n:x.n[0])+'</button>'; });
  h+='<button class="sg-sec add" id="sgSecAdd" style="left:'+(arrSecTotal()*W+1)+'px" aria-label="Abschnitt hinzufügen">+'+(arr.secs.length?'':' Abschnitt')+'</button>';
  h+='</div></div>';
  ARR_GROUPS.forEach(g=>{
    const trs=arrGroupTracks(g.id), col=sgCol(g);
    h+='<div class="ar-row"><div class="ar-lab"><span>'+g.label+'</span><span class="ar-ms"><button class="m'+(trs.length && trs.every(t=>t.muted)?' on':'')+'" data-g="'+g.id+'">M</button><button class="s'+(trs.length && trs.every(t=>t.solo)?' on':'')+'" data-g="'+g.id+'">S</button></span></div>';
    h+='<div class="ar-tl" data-g="'+g.id+'" style="width:'+full+'px;--c:'+col+'">';
    // gleiche Clips direkt hintereinander = ein Block mit feinen Trennstrichen (wie im Mockup)
    const runs=[]; arrGroupClips(g.id).forEach(c=>{ const r=runs[runs.length-1]; if(r && r.letter===c.letter && r.start+r.bars===c.start){ r.cuts.push(c.bars+(r.cuts.length?r.cuts[r.cuts.length-1]:0)); r.bars+=c.bars; } else runs.push({start:c.start, bars:c.bars, letter:c.letter, cuts:[]}); });
    const selL=ovSel && ovSel.gid===g.id ? (arrGroupClips(g.id).find(c=>c.start===ovSel.start)||{}).letter : null;
    runs.forEach(r=>{ const inSec=ovSec!==null && r.start<arrSecStart(ovSec)+arr.secs[ovSec].b && r.start+r.bars>arrSecStart(ovSec);
      h+='<div class="sg-clip'+(inSec?' insec':'')+(selL && r.letter===selL && !(ovSel.start>=r.start && ovSel.start<r.start+r.bars && r.cuts.length===0)?' twin':'')+'" style="left:'+(r.start*W+1)+'px;width:'+(r.bars*W-2)+'px"><em>'+r.letter+'</em>'+(r.bars*W>=24?sgPreview(g,r):'');
      r.cuts.forEach(k=>{ if(k<r.bars) h+='<i class="rep" style="left:'+(k*W-1)+'px"></i>'; });
      h+='</div>'; });
    if(ovSel && ovSel.gid===g.id){ const c=arrClipAt(g.id, ovSel.start); if(c) h+='<i class="sg-selbox" style="left:'+(c.start*W+1)+'px;width:'+(c.bars*W-2)+'px"></i>'; }
    h+='</div></div>';
  });
  if(has) h+='<i class="sg-end" style="left:'+(SG_LW+arr.bars*W)+'px"></i>';
  h+='<i class="sg-ph" id="sgPh"></i></div></div>';
  ovRows.innerHTML=h;
  const sc=ovRows.querySelector('.sg-tl'); sc.scrollLeft=sx;
  sgWire(sc);
  if(typeof trSongDecorate==='function') trSongDecorate(ovRows); // #13: Spurname antippen = Aktionen, „+ Spur“
  ovActionsRender();
}
function sgWire(sc){
  sc.querySelectorAll('.ar-ms button').forEach(b=>b.onclick=e=>{ e.stopPropagation(); const trs=arrGroupTracks(b.dataset.g);
    if(b.classList.contains('m')){ const all=trs.every(t=>t.muted); trs.forEach(t=>{ if(!!t.muted===all) toggleTrackMute(t); }); }
    else { const all=trs.every(t=>t.solo); trs.forEach(t=>{ if(!!t.solo===all) toggleTrackSolo(t); }); }
    ovRender(); });
  sc.querySelectorAll('.ar-tl').forEach(tl=>tl.onclick=e=>{
    const gid=tl.dataset.g, b=Math.floor((e.clientX-tl.getBoundingClientRect().left)/sgW()); if(b<0 || b>=ARR_MAX) return;
    const c=arrClipAt(gid,b);
    if(c){ ovSel=(ovSel && ovSel.gid===gid && ovSel.start===c.start) ? null : {gid,start:c.start}; ovSec=null; ovRender(); return; }
    arrStamp(gid,b); ovSel={gid,start:b}; ovSec=null; ovRender();
  });
  sc.querySelectorAll('.sg-sec[data-i]').forEach(b=>b.onclick=()=>sgSecPick(+b.dataset.i,false));
  $id('sgSecAdd').onclick=()=>{ const i=arrSecAdd(); if(i===false){ ovSay('Song ist voll ('+ARR_MAX+' Takte)'); return; } ovSel=null; ovSec=i; ovRender(); sgScrollTo(arrSecStart(i)); };
}
function sgSecPick(i, scroll){ ovSec=ovSec===i ? null : i; ovSel=null; ovRender(); if(scroll && ovSec!==null) sgScrollTo(arrSecStart(i)); }
function sgScrollTo(bar){ const sc=ovRows.querySelector('.sg-tl'); if(sc) sc.scrollLeft=Math.max(0, bar*sgW()-16); }
// ---- Aktionsleiste ----
function clipLabel(g,c){ return g.label+' · Takt '+(c.start+1)+(c.bars>1?'–'+(c.start+c.bars):''); }
function sgBtn(id, ic, txt, fn, cls){ const b=document.createElement('button'); if(id) b.id=id; if(cls) b.className=cls; b.innerHTML=ic+(txt?'<span>'+txt+'</span>':''); b.onclick=fn; return b; }
function ovActionsRender(){
  if(ovSel && !arrClipAt(ovSel.gid, ovSel.start)) ovSel=null;
  ovActions.innerHTML=''; ovActions.className='';
  if(ovSel){
    const g=ARR_GROUPS.find(x=>x.id===ovSel.gid), list=arrGroupClips(g.id), me=list.find(c=>c.start===ovSel.start);
    const nm=document.createElement('div'); nm.className='sg-nm'; const nt=list.filter(c=>c.letter===me.letter).length;
    nm.innerHTML='<b>'+g.label+' · Muster '+me.letter+'</b><small>Takt '+(me.start+1)+(me.bars>1?'–'+(me.start+me.bars):'')+'</small><small class="sg-tw">'+(nt>1?nt+'× gleich (gestrichelt)':'einmalig')+'</small>'; ovActions.appendChild(nm);
    const pat=document.createElement('div'); pat.className='sg-pat'; const seen={};
    list.forEach(c=>{ if(seen[c.letter] || Object.keys(seen).length>=4) return; seen[c.letter]=1;
      const b=document.createElement('button'); b.textContent=c.letter; if(c.letter===me.letter) b.className='on';
      b.onclick=()=>{ if(c.letter===me.letter) return; const sn=arrSnap(); arrSetLike(g.id, me.start, c.start); ovRender(); hmToast('Muster '+c.letter+' eingesetzt', true, ()=>{ arrRestore(sn); ovRender(); }); };
      pat.appendChild(b); });
    ovActions.appendChild(pat);
    ovActions.appendChild(sgBtn('ovEdit', SG_IC.edit, '', clipEditStart));
    ovActions.appendChild(sgBtn('ovDup', SG_IC.dup, '', ()=>{ const ns=arrDuplicate(ovSel.gid, ovSel.start);
      if(ns===false) ovSay('Kein Platz hinter dem Clip'); else { ovSel={gid:ovSel.gid, start:ns}; ovSay('Clip kopiert'); } ovRender(); }));
    ovActions.appendChild(sgBtn('ovDel', SG_IC.del, '', ()=>{ const sn=arrSnap(); arrRemove(ovSel.gid, ovSel.start); ovSel=null; ovRender(); hmToast('Clip gelöscht', true, ()=>{ arrRestore(sn); ovRender(); }); }, 'del'));
    return;
  }
  if(ovSec!==null){
    const x=arr.secs[ovSec], s=arrSecStart(ovSec), i=ovSec; ovActions.className='sec';
    const nm=document.createElement('div'); nm.className='sg-nm'; nm.innerHTML='<b>'+x.n.toUpperCase()+'</b><small>Takt '+(s+1)+'–'+(s+x.b)+' · '+x.b+' Takte</small>'; ovActions.appendChild(nm);
    const lp=arr.loop && arr.loop[0]===s && arr.loop[1]===s+x.b;
    ovActions.appendChild(sgBtn('sgSecLoop', SG_IC.loop, 'Loop', ()=>{ arr.loop=lp ? null : [s, s+x.b]; ovRender(); }, lp?'on':''));
    ovActions.appendChild(sgBtn('sgSecDup', SG_IC.dup, 'Kopie', ()=>{ const sn=arrSnap(), r=arrSecDup(i); if(r===false){ ovSay('Song ist voll ('+ARR_MAX+' Takte)'); return; } ovSec=r; ovRender(); sgScrollTo(arrSecStart(r)); hmToast(x.n+' kopiert', true, ()=>{ arrRestore(sn); ovSec=i; ovRender(); }); }));
    ovActions.appendChild(sgBtn('sgSecGrow', SG_IC.len, '+4', ()=>{ if(!arrSecGrow(i,4)) ovSay('Song ist voll ('+ARR_MAX+' Takte)'); ovRender(); }));
    ovActions.appendChild(sgBtn('sgSecDel', SG_IC.del, '', ()=>{ const sn=arrSnap(); arrSecDel(i); ovSec=null; ovRender(); hmToast(x.n+' samt Inhalt gelöscht', true, ()=>{ arrRestore(sn); ovSec=i; ovRender(); }); }, 'del'));
    const names=document.createElement('div'); names.className='sg-names';
    ARR_SEC_NAMES.forEach(n=>{ const b=document.createElement('button'); b.textContent=n; if(n===x.n) b.className='on'; b.onclick=()=>{ x.n=n; ovRender(); }; names.appendChild(b); });
    ovActions.appendChild(names);
    return;
  }
  const hint=document.createElement('div'); hint.className='sg-hint';
  hint.textContent=arrHasClips() ? 'Clip oder Abschnitt antippen · leere Stelle = Pattern einsetzen' : 'Leere Stelle in einer Spur antippen = aktuelles Pattern dort einsetzen';
  ovActions.appendChild(hint);
}
// ---- Clip bearbeiten: Clip ins Arbeits-Pattern laden, im Pattern-Tab bearbeiten, zurückschreiben ----
const clipBanner=$id('clipBanner'), cbName=$id('cbName');
function clipEditStart(sure){
  if(!ovSel) return;
  const g=ARR_GROUPS.find(x=>x.id===ovSel.gid), trs=arrGroupTracks(g.id), c0=arrClipAt(g.id, ovSel.start); if(!c0) return;
  // #81: Das Pattern übernimmt das Raster des Clips. Fallen dabei Schläge anderer Drum-Spuren zusammen, erst fragen
  const loss=dtById(g.id) && sure!==true ? gridLoss(clipG(c0), trs) : 0;
  if(loss){ gridWarn('Der Clip steht im Raster „'+GRID_NAME[clipG(c0)]+'“. Im Pattern '+(loss===1 ? 'fällt dafür 1 Schlag' : 'fallen dafür '+loss+' Schläge')+' anderer Drum-Spuren mit einem Nachbarn zusammen. Der Song bleibt unverändert.', ()=>clipEditStart(true)); return; }
  if(isPlaying) stop();
  const n=c0.bars*16;
  if(n>PATTERN_LENGTH) setPatternLength(n); // erweitert nur, andere Spuren werden mit "aus" aufgefüllt
  if(dtById(g.id)) setGrid(clipG(c0)); // Raster des Clips (#81)
  trs.forEach(tr=>{
    const c=(arr.clips[tr.id]||[]).find(x=>x.start===c0.start)||{steps:[],notes:[],slides:[]};
    if(tr.type==='arp'){ hmReset(tr); tr.events=(c.events||[]).filter(e=>e.s<n).map(e=>Object.assign({},e,{l:Math.max(EV_MIN,Math.min(e.l,evQ(n-e.s)))})); evTouch(tr); return; }
    for(let i=0,m=n/4*gridN;i<tr.steps.length;i++){
      tr.steps[i]= i<m ? (c.steps[i]||0) : VEL_OFF;
      if(tr.notes) tr.notes[i]= i<m ? ((c.notes&&c.notes[i])||0) : 0;
      if(tr.slides) tr.slides[i]= i<m ? !!(c.slides&&c.slides[i]) : false;
    }
  });
  taResetUndo(); // sonst holt Rückgängig den Stand vor dem Clip und „Fertig“ schreibt ihn in den Song
  // #104: gleiche Clips nur auf ausdrücklichen Wunsch mit ändern; Ursprungs-Beat in der Bibliothek bleibt unberührt
  const list=arrGroupClips(g.id), me=list.find(c=>c.start===c0.start);
  editClip={gid:g.id, start:c0.start, bars:c0.bars, m:me.letter, twins:list.filter(c=>c.key===me.key && c.start!==c0.start).map(c=>c.start)};
  const nt=editClip.twins.length;
  cbName.textContent=clipLabel(g,c0);
  $id('cbInfo').textContent=nt ? 'Muster '+me.letter+' kommt noch '+nt+'× vor.' : 'Clip kommt nur einmal vor.';
  $id('cbSave').textContent=nt ? 'Nur diesen' : 'Fertig';
  const ca=$id('cbAll'); ca.style.display=nt?'':'none'; ca.textContent='Alle '+(nt+1)+'× '+me.letter;
  setCurrentLoadedPattern(null, clipLabel(g,c0)); pbBase=null; if(typeof pbRender==='function') pbRender(true); // Speichern = neuer Beat
  clipBanner.style.display='flex';
  switchTab('pattern'); selectTrack(TRACKS.indexOf(trs[0])); renderAllForPage();
}
function clipEditEnd(){ editClip=null; if(clipBanner) clipBanner.style.display='none'; }
$id('cbSave').addEventListener('click', ()=>{
  if(!editClip) return; if(isPlaying) stop();
  const e=editClip; arrStamp(e.gid, e.start, e.bars); // nur dieser Clip (Song bleibt Song, gleiche Clips ändern sich nicht mit)
  if(!e.twins.length) clipLetter(e.gid, e.start, e.m); // einmaliger Clip behält seinen Buchstaben; mit Zwillingen bekommt der geänderte einen neuen
  clipEditEnd(); ovSel={gid:e.gid, start:e.start}; ovSec=null;
  switchTab('song'); ovSay(e.twins.length ? 'Nur dieser Clip geändert' : 'Clip zurückgeschrieben');
});
function clipLetter(gid, s, m){ const ft=arrGroupTracks(gid)[0], c=ft && (arr.clips[ft.id]||[]).find(x=>x.start===s); if(c && m) c.m=m; }
$id('cbAll').addEventListener('click', ()=>{
  if(!editClip) return; if(isPlaying) stop();
  const e=editClip, sn=arrSnap(), all=[e.start].concat(e.twins);
  all.forEach(s=>{ arrStamp(e.gid, s, e.bars); clipLetter(e.gid, s, e.m); }); // Buchstabe bleibt
  clipEditEnd(); ovSel={gid:e.gid, start:e.start}; ovSec=null;
  switchTab('song'); hmToast(all.length+' gleiche Clips geändert', true, ()=>{ arrRestore(sn); arrStamp(e.gid, e.start, e.bars); ovRender(); ovSay('Nur dieser Clip geändert'); });
});
$id('cbCancel').addEventListener('click', ()=>{ clipEditEnd(); switchTab('song'); });
// ---- Abspielkopf: Linie, folgt beim Abspielen ----
function ovPlayhead(step){
  const ph=$id('sgPh'); if(!ph) return;
  if(step<0){ ph.style.display='none'; return; }
  const x=step/16*sgW(); ph.style.display='block'; ph.style.left=(SG_LW+x)+'px';
  const sc=ovRows.querySelector('.sg-tl'); if(sc && !sgTouch && (x<sc.scrollLeft || x>sc.scrollLeft+sc.clientWidth-SG_LW-12)) sc.scrollLeft=Math.max(0,x-16);
}
let sgTouch=false; // Nutzer scrollt gerade selbst: nicht mitziehen
ovRows.addEventListener('pointerdown', ()=>{ sgTouch=true; });
window.addEventListener('pointerup', ()=>{ setTimeout(()=>{ sgTouch=false; }, 1500); });
// ---- Kopfleiste ----
$id('sgZoomIn').addEventListener('click', ()=>sgZoomSet(sgZoom+1));
$id('sgZoomOut').addEventListener('click', ()=>sgZoomSet(sgZoom-1));
function sgZoomSet(z){
  z=Math.max(0, Math.min(SG_ZOOM.length-1, z)); if(z===sgZoom) return;
  const sc=ovRows.querySelector('.sg-tl'), mid=sc ? (sc.scrollLeft+(sc.clientWidth-SG_LW)/2)/sgW() : 0; // Mitte bleibt stehen
  sgZoom=z; try{ localStorage.setItem('mrm44_sgZoom', z); }catch(e){}
  ovRender(); const s2=ovRows.querySelector('.sg-tl'); if(s2) s2.scrollLeft=Math.max(0, mid*sgW()-(s2.clientWidth-SG_LW)/2);
}
$id('sgLoop').addEventListener('click', ()=>{
  if(arr.loop){ arr.loop=null; ovRender(); return; }
  if(ovSec!==null){ const s=arrSecStart(ovSec); arr.loop=[s, s+arr.secs[ovSec].b]; }
  else if(ovSel){ const c=arrClipAt(ovSel.gid, ovSel.start); if(c) arr.loop=[c.start, c.start+c.bars]; }
  else { ovSay('Erst Abschnitt oder Clip antippen, dann Loop'); return; }
  ovRender();
});
$id('sgFiles').addEventListener('click', ()=>{ songRefreshList(); openSheet('sgSheet'); });
$id('sgX').addEventListener('click', closeSheets);
transportOn('stop', ()=>{ if(arrWant!==null) arr.enabled=!!arrWant && arrHasClips(); ovPlayhead(-1); });
ovRender(); songRefreshList();
