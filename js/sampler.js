"use strict";
// =========================================================================
// SAMPLER (#8, Mockup docs/mockups/issue-8.html Variante A): ein Sample über die Klaviatur spielen, mehrstimmig.
// Instrument-Eintrag INSTR.sampler (js/events.js), Spur nur über „Spur hinzufügen“ (zählt zu MEL_MAX). Ersetzt die
// frühere SAMPLE-Spur (id 'mc'); alte Stände werden beim Laden umgewandelt (mcMigrate).
//   tr.smp     Sample: Werk-Instrument (SMP_INSTR in js/sampler-werk.js: 'str' | 'piz' | 'kb' | 'kba', echte Aufnahmen, #61),
//              synthetisiertes Werksample ('vox' | 'glas' | 'bass') oder Bibliothekseintrag 'lib:<id>'
//   tr.smpAtk / tr.smpRel   Hüllkurve in Sekunden (Release nur bei „Halten“/„Schleife“)
// Grundton (MIDI) gehört zum Sample: Bibliothekseintrag.root (fehlt = 60 = C4; beim ersten Wählen im Klang-Sheet
// wird er erkannt und gespeichert). Wiedergabe-Art aus dem Sample-Editor (entry.playMode): „Einmal“ spielt bis zum
// Ende (Notenlänge egal, z. B. Drum-Hits), „Halten“ folgt der Notenlänge, „Schleife“ wiederholt die Schleife beim Halten.
// Tonhöhe = playbackRate (Länge ändert sich mit, kein Time-Stretch → #11). Noten: MIDI = 33 + Grundton der Spur + n + 12 (wie KEYS).
// Stimme = BufferSource → Gain → tr.bus (2 Knoten je Note), höchstens SMP_MAXV gleichzeitig, Stopp über tr._cosVoices.
// =========================================================================
const SMP_MAXV=8, SMP_ROOT_DEF=60;
// Werk-Instrumente (#61): mehrere Töne (Zonen) × Lautstärke-Stufen × Round Robin aus einer MP3 (Format: tools/build-instr.py).
// Ton → nächste Zone (bei Gleichstand die tiefere), Stufe → nächste Ziel-Velocity (log), Round Robin zufällig ohne Wiederholung.
const SMP_LVEL={1:[0.85],2:[0.4,1.1],3:[0.3,0.75,1.2],4:[0.15,0.35,0.85,1.3]}, SMP_IGAIN=0.3; // Pegel: Streicher-Dreiklang ≈ KEYS-Dreiklang (+2 dB), tests/test-audio.py
const SMP_NN=['C','C#','D','D#','E','F','F#','G','G#','A','A#','B'];
function midiName(m){ return SMP_NN[((m%12)+12)%12]+(Math.floor(m/12)-1); }
// Werksamples: beim ersten Gebrauch synthetisiert (kein Download), Grundton bekannt
const SMP_WERK={
  vox: {name:'VOX',  root:57, mode:'loop', loop:[0.45,1.25], sec:1.6, desc:'Chor „Ahh“'},
  glas:{name:'GLAS', root:72, mode:'oneshot', sec:2.2, desc:'Glocke'},
  bass:{name:'SYNTH-BASS', root:36, mode:'hold', sec:1.4, desc:'gezupft'},
};
function smpWerkBuf(k){
  const sr=audioCtx ? audioCtx.sampleRate : 44100, W=SMP_WERK[k], n=Math.round(sr*W.sec);
  const b=new AudioBuffer({length:n, numberOfChannels:1, sampleRate:sr}), d=b.getChannelData(0);
  if(k==='vox'){ // „Ahh“ auf A3: Teiltöne nach drei Formanten gewichtet, leichtes Vibrato
    const f0=220, F=[[750,1],[1200,.55],[2600,.25]], K=24, amp=[];
    for(let h=1;h<=K;h++){ let a=0; F.forEach(([c,g])=>a+=g*Math.exp(-Math.pow((f0*h-c)/180,2))); amp.push(a+0.02/h); }
    for(let i=0;i<n;i++){ const t=i/sr, vib=1+0.006*Math.sin(2*Math.PI*5.2*t)*Math.min(1,t/0.3); let s=0;
      for(let h=1;h<=K;h++) s+=amp[h-1]*Math.sin(2*Math.PI*f0*h*vib*t+h);
      d[i]=s*Math.min(1,t/0.06)*(t>1.45?Math.max(0,(1.6-t)/0.15):1); }
  } else if(k==='glas'){ // C5, unharmonische Teiltöne
    const f=523.25, P=[[1,1,1.4],[2.76,.5,.5],[5.4,.25,.25],[8.9,.12,.12]];
    for(let i=0;i<n;i++){ const t=i/sr; let s=0; P.forEach(([r,a,tau])=>s+=a*Math.exp(-t/tau)*Math.sin(2*Math.PI*f*r*t)); d[i]=s*Math.min(1,t/0.002); }
  } else { // C2, gezupfte Saite (Karplus-Strong, fester Startwert → immer gleich)
    const N=Math.round(sr/65.41), ring=new Float32Array(N); let z=12345;
    for(let i=0;i<N;i++){ z=(z*1103515245+12345)%2147483648; ring[i]=z/1073741824-1; }
    let p=0; for(let i=0;i<n;i++){ const a=ring[p], c=ring[(p+1)%N]; ring[p]=0.5*(a+c)*0.996; d[i]=a*(i>n-400?(n-i)/400:1); p=(p+1)%N; }
  }
  let pk=0; for(let i=0;i<n;i++) pk=Math.max(pk,Math.abs(d[i])); for(let i=0;i<n;i++) d[i]*=0.8/pk;
  return b;
}
// ---- Puffer-Cache je Sample (Schlüssel wie tr.smp) ----
// {name, buf, root, mode, loop:[a,b]|null, off, state:'load'|'ok'|'missing'|'err', id (Bibliothek)}
const SMPL={};
function samplerGet(key){
  if(!key) return null;
  let S=SMPL[key]; if(S) return S;
  if(typeof SMP_INSTR!=='undefined' && SMP_INSTR[key]){ const I=SMP_INSTR[key];
    S=SMPL[key]={name:I.name, multi:true, werk:true, I, mode:I.mode, state:'load', rr:{}}; S.p=samplerLoadInstr(S); return S; }
  if(SMP_WERK[key]){ const W=SMP_WERK[key]; S=SMPL[key]={name:W.name, root:W.root, mode:W.mode, loop:W.loop||null, off:0, state:'ok', werk:true, buf:smpWerkBuf(key)}; return S; }
  if(key.startsWith('lib:')){ S=SMPL[key]={name:'…', state:'load', id:key.slice(4)}; S.p=samplerLoadLib(S); return S; }
  return SMPL[key]={name:'?', state:'missing'};
}
async function samplerLoadInstr(S){
  try{
    const Ctor=window.OfflineAudioContext||window.webkitOfflineAudioContext, dc=new Ctor(1,1,44100); // nur Dekodieren, kein Tipp nötig
    const r=await fetch(S.I.file); if(!r.ok) throw new Error(r.status);
    const ab=await r.arrayBuffer(), b=await new Promise((res,rej)=>{ const q=dc.decodeAudioData(ab,res,rej); if(q && q.then) q.then(res,rej); });
    const d=b.getChannelData(0), sr=b.sampleRate; let c=0; while(c<d.length && c<sr*0.3 && Math.abs(d[c])<0.4) c++; // Sync-Klick, MP3-Vorlauf egal
    Object.assign(S, {buf:b, t0:c/sr+0.1, state:'ok'});
  }catch(err){ console.warn('Sampler: Instrument nicht ladbar', S.I.file, err); S.state='err'; S.offline=navigator.onLine===false || err instanceof TypeError; }
  samplerChanged();
}
// Slot für einen Ton: {root, s:[Start, Länge, Cent], l (Stufe), n (Stufen)}
function smpSlot(S, midi, vel){
  const Z=S.I.z; let zi=0; for(let i=1;i<Z.length;i++) if(Math.abs(Z[i][0]-midi)<Math.abs(Z[zi][0]-midi)) zi=i;
  const L=Z[zi][1], T=SMP_LVEL[L.length]||L.map((_,i)=>0.15+1.15*i/Math.max(1,L.length-1)); let l=0;
  for(let i=1;i<L.length;i++) if(Math.abs(Math.log(T[i]/vel))<Math.abs(Math.log(T[l]/vel))) l=i;
  const rr=L[l], k=zi+'_'+l, last=S.rr[k]; let r=0; if(rr.length>1) do{ r=Math.floor(Math.random()*rr.length); }while(r===last); S.rr[k]=r;
  return {root:Z[zi][0], l, s:rr[r], fine:Math.pow(Math.max(0.05,vel)/T[l],0.7)};
}
async function samplerLoadLib(S){
  try{
    const e=await loadSampleLibraryEntry(S.id);
    if(!e){ S.state='missing'; S.name='Sample fehlt'; samplerChanged(); return; }
    await Promise.resolve(initAudio());
    let buf=await audioCtx.decodeAudioData(await e.blob.arrayBuffer()); const off=e.offsetStart||0, mode=e.playMode||'oneshot';
    const loop=(e.loopStart!=null && e.loopEnd!=null && e.loopEnd>e.loopStart) ? [off+e.loopStart, off+e.loopEnd] : null;
    if(mode==='loop' && loop && e.loopXf>0) buf=loopXfBake(buf, loop[0], loop[1], e.loopXf, off); // #10
    const r=ptEntry(buf, e, off, loop); buf=r.buf; // #11 Tonhöhe/Tempo
    Object.assign(S, {name:e.name||'Sample', buf, off:r.off, loop:r.loop, root:e.root!=null ? e.root : null, mode, state:'ok'});
  }catch(err){ console.warn('Sampler: Sample nicht ladbar', S.id, err); S.state='err'; S.name='Sample fehlt'; }
  samplerChanged();
}
const smpRoot=S=>S && S.root!=null ? S.root : SMP_ROOT_DEF; // Werk-Instrumente: kein einzelner Grundton (Anhören auf C4)
// Nach dem Laden: Namen in Noteneditor, Spur-Menü und Klang-Sheet auffrischen
function samplerChanged(){
  if(typeof prIsOpen==='function' && prIsOpen() && prTr && trInstKey(prTr)==='sampler') prRenderChrome();
  if(typeof klTr!=='undefined' && klTr && trInstKey(klTr)==='sampler' && $id('klSheet').classList.contains('open')) renderKlang();
}
// Alle Samples der Sampler-Spuren laden; Promise erst fertig, wenn alle da sind (WAV-Export)
// Werk-Instrumente ohne Spur werden freigegeben (dekodiert 15–30 MB je Instrument), fehlgeschlagene neu versucht.
function samplerSync(){
  const used=new Set();
  TRACKS.forEach(t=>{ if(trInstKey(t)!=='sampler') return; if(smpIsKeys(t)) Object.values(t.smpKeys||{}).forEach(k=>used.add(k)); else used.add(t.smp); });
  Object.keys(SMPL).forEach(k=>{ const S=SMPL[k]; if(S.multi && S.state!=='load' && (!used.has(k) || S.state==='err')) delete SMPL[k]; });
  return Promise.all([...used].map(k=>{ const S=samplerGet(k); return S && S.p; }));
}
// Eintrag im Sample-Editor neu gespeichert: Puffer neu laden
function samplerInvalidate(id){ delete SMPL['lib:'+id]; samplerSync(); }
async function samplerSetRoot(S, m){
  S.root=Math.max(12, Math.min(108, m));
  if(S.id){ try{ const e=await loadSampleLibraryEntry(S.id); if(e){ e.root=S.root; await saveSampleLibraryEntry(e); } }catch(err){ console.warn('Sampler: Grundton nicht gespeichert', err); } }
}
// Tonhöhe erkennen: normierte Autokorrelation auf 80 ms kurz nach dem Anschlag, 50–1000 Hz → MIDI oder null
function smpDetect(S){
  if(!S || !S.buf) return null;
  const d=S.buf.getChannelData(0), sr=S.buf.sampleRate, a=Math.round(((S.off||0)+0.06)*sr), N=Math.min(Math.round(0.08*sr), d.length-a-Math.round(sr/50)); if(N<512) return null;
  const lo=Math.round(sr/1000), hi=Math.round(sr/50), r=new Float32Array(hi+2); let mx=0;
  for(let L=lo;L<=hi;L++){ let s=0,e1=0,e2=0; for(let i=0;i<N;i+=2){ const x=d[a+i], y=d[a+i+L]; s+=x*y; e1+=x*x; e2+=y*y; }
    r[L]=s/Math.sqrt(e1*e2+1e-12); if(r[L]>mx) mx=r[L]; }
  if(mx<0.6) return null;
  // Kürzeste Periode, deren Spitze fast so hoch ist wie die höchste (sonst Oktavfehler nach unten: 2×, 4× Periode passen auch)
  for(let L=lo+1;L<hi;L++) if(r[L]>=0.88*mx && r[L]>=r[L-1] && r[L]>=r[L+1]){
    const p=r[L-1]-2*r[L]+r[L+1], dl=p<0 ? 0.5*(r[L-1]-r[L+1])/p : 0; // Parabel durch die Spitze: genauere Periode
    return Math.round(69+12*Math.log2(sr/(L+dl)/440)); }
  return null;
}
// ---- Stimme ----
function samplerVoice(tr, time, n, vel, holdSec){
  if(!audioCtx || !tr.bus) return null;
  const keys=smpIsKeys(tr), S=samplerGet(keys ? (tr.smpKeys||{})[n] : tr.smp); if(!S || S.state!=='ok' || (keys && S.multi)) return null;
  const midi=33+(tr.rootNote||0)+n+12, src=audioCtx.createBufferSource(); src.buffer=S.buf;
  const oneshot=S.mode==='oneshot'; let peak, at0, dur=null;
  if(S.multi){ // Werk-Instrument: Zone/Stufe/Round Robin, Stimmung je Slot
    const z=smpSlot(S, midi, vel); src.playbackRate.value=Math.pow(2,(midi-z.root-z.s[2]/100)/12);
    at0=S.t0+z.s[0]; peak=Math.min(1.6, tr.vol*z.fine*SMP_IGAIN*(S.I.g||1));
    if(S.mode==='loop' && S.I.loop){ src.loop=true; src.loopStart=at0+S.I.loop[0]; src.loopEnd=at0+S.I.loop[1]-0.001; } else dur=z.s[1];
  } else {
    src.playbackRate.value=keys ? 1 : Math.pow(2,(midi-smpRoot(S))/12); at0=Math.min(S.off||0, Math.max(0, S.buf.duration-0.01)); peak=Math.min(1.2, vel*tr.vol); // Tastenbelegung: Originaltonhöhe
    if(S.mode==='loop' && S.loop){ src.loop=true; src.loopStart=S.loop[0]; src.loopEnd=S.loop[1]; }
  }
  const g=audioCtx.createGain(); peak=Math.max(0.0001, peak);
  const atk=Math.max(0.002, tr.smpAtk!=null ? tr.smpAtk : 0.005), rel=Math.max(0.02, tr.smpRel!=null ? tr.smpRel : 0.25);
  g.gain.setValueAtTime(0, time); g.gain.linearRampToValueAtTime(peak, time+atk);
  src.connect(g).connect(tr.bus); if(dur!=null) src.start(time, at0, dur); else src.start(time, at0);
  const voice={amp:g, oscs:[src], t0:time, rel(at){
    if(oneshot || voice.done) return; voice.done=true; // „Einmal“: spielt bis zum Ende
    const now=Math.max(time, at!=null ? at : audioCtx.currentTime), lvl=now<time+atk ? peak*(now-time)/atk : peak;
    try{ g.gain.cancelScheduledValues(now); g.gain.setValueAtTime(lvl, now); g.gain.setTargetAtTime(0, now, rel/5); src.stop(now+rel+0.03); }catch(e){} }};
  src.onended=()=>{ try{ g.disconnect(); }catch(e){} const l=tr._cosVoices; if(l){ const i=l.indexOf(voice); if(i>=0) l.splice(i,1); } };
  const isLive=!(typeof OfflineAudioContext!=='undefined' && audioCtx instanceof OfflineAudioContext);
  if(isLive){ const L=(tr._cosVoices=tr._cosVoices||[]); L.push(voice);
    while(L.length>SMP_MAXV){ const o=L.shift(); try{ o.amp.gain.cancelScheduledValues(time); o.amp.gain.setTargetAtTime(0, time, 0.01); o.oscs.forEach(x=>{ try{ x.stop(time+0.06); }catch(e){} }); }catch(e){} } }
  if(holdSec!=null) voice.rel(time+holdSec);
  return voice;
}
// Anhören im Klang-Sheet: Grundton des Samples (= Originaltonhöhe)
function samplerPreview(tr){
  Promise.resolve(initAudio()).then(()=>{ if(audioCtx.state!=='running') audioCtx.resume(); ensureTrackBuses();
    if(smpIsKeys(tr)){ const l=smpKeyList(tr); if(l.length) smpKeyHear(tr,l[0]); return; }
    const S=samplerGet(tr.smp); if(!S || S.state!=='ok') return;
    samplerVoice(tr, audioCtx.currentTime+0.01, (S.multi ? 60 : smpRoot(S))-45-(tr.rootNote||0), 0.9, S.multi ? 1.2 : 0.7); });
}
function samplerSub(tr){ if(smpIsKeys(tr)) return smpKeyList(tr).length+' Tasten';
  const S=samplerGet(tr.smp); return S ? (S.multi || !(S.state==='missing'||S.state==='err') ? S.name : 'Sample fehlt') : ''; }
// ---- Tastenbelegung (#76, Mockup docs/mockups/issue-76.html): jede Taste ihr eigenes Sample in Originaltonhöhe ----
// Bearbeiten nur in der Piano Roll (Klaviatur links, js/sampler-tasten.js); Klang-Sheet = Überblick.
function smpIsKeys(tr){ return !!(tr && trInstKey(tr)==='sampler' && tr.smpArt==='keys'); }
function smpKeyList(tr){ return Object.keys(tr.smpKeys||{}).map(Number).sort((a,b)=>a-b); }
function smpKeyName(tr,n){ return pitchNoteName(tr,n).replace('#','♯'); }
function smpKeyC3(tr){ return 3-(tr.rootNote||0); } // Note, die als C3 heißt (erste Taste beim Belegen)
function smpKeyRange(tr){ const l=smpKeyList(tr); return l.length ? smpKeyName(tr,l[0])+'–'+smpKeyName(tr,l[l.length-1]) : ''; }
// Schild: Nummer des Stücks, sonst erster Buchstabe des Namens
function smpKeyTag(key){ const m=/\.s(\d+)$/.exec(key); if(m) return m[1]; const S=samplerGet(key), t=((S && S.name)||'?').replace(/[^0-9A-Za-zÄÖÜäöü]/g,''); return (t[0]||'?').toUpperCase(); }
function smpKeyInfo(tr,n){ const k=smpIsKeys(tr) && tr.smpKeys && tr.smpKeys[n]; if(!k) return null; const S=samplerGet(k);
  return {key:k, tag:smpKeyTag(k), name:S ? S.name : '?', state:S ? S.state : 'missing'}; }
function smpKeySet(tr,n,key){ const o={...(tr.smpKeys||{})}; if(key) o[n]=key; else delete o[n]; tr.smpKeys=o; samplerSync(); }
// Verschieben samt Noten; ist die Zieltaste belegt, tauschen beide
function smpKeyMove(tr,a,b){ const o={...(tr.smpKeys||{})}, ea=o[a], eb=o[b]; if(!ea || a===b) return;
  if(eb) o[a]=eb; else delete o[a]; o[b]=ea; tr.smpKeys=o;
  const sw=e=>{ if(e.n===a) e.n=b; else if(eb && e.n===b) e.n=a; }; tr.events.forEach(sw); if(tr.harmOwn && tr.harmOwn!==tr.events) tr.harmOwn.forEach(sw);
  evTouch(tr); }
// Belegung geändert: Anzeigen auffrischen
function smpKeysChanged(tr){
  if(typeof prIsOpen==='function' && prIsOpen() && prTr===tr){ prRender(); prRenderChrome(); }
  if(typeof klTr!=='undefined' && klTr===tr && $id('klSheet').classList.contains('open')) renderKlang();
  try{ prDrawPreview(tr); ovRender(); }catch(e){} trMenuRefresh();
}
function smpKeyHear(tr,n){ Promise.resolve(initAudio()).then(async()=>{ if(audioCtx.state!=='running') audioCtx.resume(); ensureTrackBuses();
  const S=samplerGet((tr.smpKeys||{})[n]); if(S && S.p) await S.p; samplerVoice(tr, audioCtx.currentTime+0.01, n, 0.9, 0.7); }); }
// Umschalten auf Tastenbelegung (Sound-Auswahl „Jede Taste eigenes Sample“); Harmonie passt nicht dazu und geht aus
function smpSetKeys(tr, quiet){
  tr.smpArt='keys'; if(hmOn(tr)) hmSetMode(tr,'off'); samplerSync(); smpKeysChanged(tr);
  if(quiet || smpKeyList(tr).length) return;
  closeSheets(); prOpen(tr); prSetMode('edit'); hmToast('Links eine Taste halten = Sample wählen',false);
}
// Für eine Taste gewählt (Sound-Auswahl): ein Sample oder „Alle Stücke ab hier“ (all:<Original-ID>)
function smpKeyPick(tr,n,key){
  if(key.startsWith('all:')){ const g=smpLibGroup(SMP_LIB).find(x=>x.e.id===key.slice(4)); if(!g) return;
    const o={...(tr.smpKeys||{})}; g.kids.forEach((k,i)=>o[n+i]='lib:'+k.id); tr.smpKeys=o; samplerSync(); smpKeysChanged(tr);
    hmToast(g.kids.length+' Stücke auf '+smpKeyName(tr,n)+'–'+smpKeyName(tr,n+g.kids.length-1),false); smpKeyHear(tr,n); return; }
  smpKeySet(tr,n,key); smpKeysChanged(tr); smpKeyHear(tr,n);
  if(typeof smpKeySheetRefresh==='function') smpKeySheetRefresh(tr,n);
}
// Klang → Sound bei Tastenbelegung: LCD-Feld, Mini-Klaviatur als Überblick, Weg in die Piano Roll
function smpKeysKlang(tr, box, grp){
  grp('Sample');
  const l=smpKeyList(tr), fld=document.createElement('button'); fld.className='smp-fld'; fld.setAttribute('aria-haspopup','dialog'); fld.setAttribute('aria-label','Sound wählen');
  fld.innerHTML='<span class="x"><span class="nm">Tastenbelegung</span><span class="sb"></span></span>'+FXI.dn;
  fld.querySelector('.sb').textContent=l.length ? l.length+' Samples · '+smpKeyRange(tr) : 'noch leer';
  fld.onclick=()=>smpPickOpen(tr); box.appendChild(fld);
  if(l.length){
    const pc=n=>(((9+(tr.rootNote||0)+n)%12)+12)%12, blk=n=>[1,3,6,8,10].includes(pc(n)), lo=l[0]-pc(l[0]), hi=l[l.length-1]+11-pc(l[l.length-1]);
    const wh=[]; for(let n=lo;n<=hi;n++) if(!blk(n)) wh.push(n);
    const W=100/wh.length, tag=n=>{ const i=smpKeyInfo(tr,n); return i ? '<b>'+i.tag+'</b>' : ''; }; let h='';
    wh.forEach((n,i)=>{ h+='<i class="w" style="left:'+(i*W)+'%;width:'+W+'%">'+tag(n)+'</i>'; });
    for(let n=lo;n<=hi;n++) if(blk(n)){ const i=wh.indexOf(n-1); h+='<i class="k" style="left:'+((i+1)*W-W*0.32)+'%;width:'+(W*0.64)+'%">'+tag(n)+'</i>'; }
    const kb=document.createElement('button'); kb.className='smp-kov'; kb.setAttribute('aria-label','In der Piano Roll bearbeiten'); kb.innerHTML=h;
    kb.onclick=()=>smpKeysEdit(tr); box.appendChild(kb);
  }
  const a=document.createElement('div'); a.className='acts';
  a.innerHTML='<button class="act">'+UI_IC.keys+'In der Piano Roll bearbeiten</button>'; a.querySelector('button').onclick=()=>smpKeysEdit(tr); box.appendChild(a);
  const h=document.createElement('div'); h.className='kl-note'; h.textContent='Dort an der Klaviatur links: Taste halten = ändern oder ziehen, leere Taste halten = Sample wählen.'; box.appendChild(h);
}
function smpKeysEdit(tr){ closeSheets(); if(!prIsOpen() || prTr!==tr) prOpen(tr); prSetMode('edit'); prV(tr).fit=true; prRender(); }
// Sample wählen. Bibliothek ohne Grundton: erkennen (sonst C4) und am Eintrag speichern.
async function samplerPick(tr, key, quiet){
  if(key==='keys:'){ smpSetKeys(tr); return; }
  if(smpIsKeys(tr)){ tr.smpArt=''; hmToast('Tastenbelegung bleibt gespeichert',false); }
  if(SMPL[key] && SMPL[key].state==='err') delete SMPL[key]; // erneut versuchen (z. B. wieder online)
  tr.smp=key; const S=samplerGet(key);
  if(S.multi){ tr.smpAtk=S.I.atk; tr.smpRel=S.I.rel; } // Hüllkurve passend zum Instrument
  samplerSync(); renderKlang();
  if(S.p) await S.p;
  if(S.state==='ok' && S.id && S.root==null) await samplerSetRoot(S, smpDetect(S) || SMP_ROOT_DEF);
  samplerChanged(); renderKlang(); if(typeof prIsOpen==='function' && prIsOpen()) prRenderChrome(); trMenuRefresh();
  if(!quiet) samplerPreview(tr);
}
function trMenuRefresh(){ if(typeof grpSelRender==='function') try{ grpSelRender(); }catch(e){} }

// ---- Klang-Sheet · Reiter Sound ----
let SMP_LIB=[]; // Bibliothek (id, name) für die Auswahl; neu gelesen beim Öffnen
async function samplerLibRefresh(){ try{ SMP_LIB=(await listSampleLibrary()).map(e=>({id:e.id, name:e.name||'Sample', src:e.src, slice:e.slice})); }catch(e){ SMP_LIB=[]; } }
// Einträge der Sound-Auswahl: h = Gruppe, k = Sample, t = Stücke auf-/zuklappen, r = Aufnehmen / Laden
// smpPickKey = Taste, für die gewählt wird (Tastenbelegung #76), sonst null = Sound der Spur
let smpPickKey=null;
// smpPickPad = Pad, für das gewählt wird (#78: gleiches Fenster, nur „Meine Samples“), sonst null
let smpPickPad=null, smpPickMore=null; // smpPickMore = Sample mit aufgeklapptem ⋯
function smpPickCur(tr){ if(smpPickPad!=null) return padSampleId[smpPickPad] ? 'lib:'+padSampleId[smpPickPad] : ''; return smpPickKey!=null ? (tr.smpKeys||{})[smpPickKey] : smpIsKeys(tr) ? 'keys:' : tr.smp; }
function smpPickItems(tr){
  const L=[], grps=new Map(), forPad=smpPickPad!=null, forKey=smpPickKey!=null, cur=smpPickCur(tr)||'';
  if(forPad){ L.push({h:'Meine Samples'}); smpLibGroup(SMP_LIB).forEach(({e,kids})=>{ L.push({k:'lib:'+e.id, lid:e.id, name:e.name}); if(!kids.length) return;
      const open=SMP_LIB_OPEN.has(e.id) || kids.some(k=>cur==='lib:'+k.id); L.push({t:e.id, open, name:(open?'▾ ':'▸ ')+kids.length+' Stücke'});
      if(open) kids.forEach(k=>L.push({k:'lib:'+k.id, lid:k.id, name:k.name, ind:1})); });
    if(!SMP_LIB.length) L.push({e:1, name:'Noch keine – oben aufnehmen oder laden'});
    return L; }
  if(!forKey){ const n=smpKeyList(tr).length;
    L.push({h:'Belegung'},{k:'keys:', name:'Jede Taste eigenes Sample', sub:smpIsKeys(tr) ? n+' Tasten belegt' : 'z. B. Stücke eines Loops'}); }
  if(!forKey && typeof SMP_INSTR!=='undefined') Object.keys(SMP_INSTR).forEach(k=>{ const g=SMP_INSTR[k].grp||'Orchester'; if(!grps.has(g)) grps.set(g,[]); grps.get(g).push({k, name:SMP_INSTR[k].name, sub:SMP_INSTR[k].desc}); });
  grps.forEach((v,g)=>{ L.push({h:g}); L.push(...v); });
  L.push({h:'Synth'}); Object.keys(SMP_WERK).forEach(k=>L.push({k, name:SMP_WERK[k].name, sub:SMP_WERK[k].desc}));
  L.push({h:'Meine Samples'});
  smpLibGroup(SMP_LIB).forEach(({e,kids})=>{ L.push({k:'lib:'+e.id, lid:e.id, name:e.name}); if(!kids.length) return; // Stücke (#11) eingeklappt unter dem Original
    const open=SMP_LIB_OPEN.has(e.id) || kids.some(k=>cur==='lib:'+k.id);
    L.push({t:e.id, open, name:(open?'▾ ':'▸ ')+kids.length+' Stücke'});
    if(open && forKey) L.push({k:'all:'+e.id, name:'Alle '+kids.length+' Stücke', sub:'ab '+smpKeyName(tr,smpPickKey), ind:1});
    if(open) kids.forEach(k=>L.push({k:'lib:'+k.id, lid:k.id, name:k.name, ind:1})); });
  if(!SMP_LIB.length) L.push({e:1, name:'Noch keine – oben aufnehmen oder laden'});
  if(cur.startsWith('lib:') && !SMP_LIB.some(e=>'lib:'+e.id===cur)) L.push({k:cur, name:samplerGet(cur).name}); // fehlt in der Bibliothek
  return L;
}
let smpPickTr=null;
function smpPickShow(title){
  $id('smpPick').querySelector('.sh span').textContent=title; smpPickMore=null;
  smpPickRender(); $id('smpPick').classList.add('open');
  const ls=$id('smpPickList'), c=ls.querySelector('.cur'); ls.scrollTop=c ? c.offsetTop-ls.clientHeight/2+c.offsetHeight/2 : 0; }
function smpPickOpen(tr, key){ smpPickTr=tr; smpPickPad=null; smpPickKey=key!=null ? key : null;
  smpPickShow(smpPickKey!=null ? 'Sample für Taste '+smpKeyName(tr,smpPickKey) : 'Sound wählen'); }
// Pad (#78): gleiches Fenster, Wahl = sofort aufs Pad (Rückgängig im Toast)
async function smpPickOpenPad(i){ await samplerLibRefresh(); smpPickTr=null; smpPickKey=null; smpPickPad=i; smpPickShow('Sample für Pad '+(i+1)); }
function smpPickClose(){ const o=$id('smpPick'); if(o) o.classList.remove('open'); smpPickTr=null; smpPickKey=null; smpPickPad=null; smpPickMore=null; msHearStop();
  const sr=$id('smpPickSrc'); if(sr) sr.hidden=true; }
function smpPickTarget(){ return smpPickPad!=null ? {pad:smpPickPad} : {sampler:smpPickTr, key:smpPickKey}; }
async function smpPickRefresh(){ smpPickMore=null; await samplerLibRefresh(); if(smpPickTr || smpPickPad!=null) smpPickRender(); }
function smpPickRender(){
  const tr=smpPickTr, ls=$id('smpPickList'); if(!tr && smpPickPad==null) return; ls.innerHTML=''; const cur=smpPickCur(tr);
  $id('smpPickSrc').hidden=false; // Aufnehmen · Datei laden (#78) — nicht bei den SYNTH-Presets
  smpPickItems(tr).forEach(it=>{
    if(it.h){ const h=document.createElement('div'); h.className='sp-h'; h.textContent=it.h; ls.appendChild(h); return; }
    if(it.e){ const d=document.createElement('div'); d.className='sp-e'; d.textContent=it.name; ls.appendChild(d); return; }
    const b=document.createElement('button'); b.setAttribute('role','option');
    b.className=(it.t?'sp-t':'')+(it.ind?' sp-ind':'')+(it.k&&it.k===cur?' cur':'');
    if(it.k) b.setAttribute('aria-selected', it.k===cur ? 'true':'false');
    b.innerHTML='<span></span>'+(it.sub?'<small></small>':''); b.querySelector('span').textContent=it.name; if(it.sub) b.querySelector('small').textContent=it.sub;
    if(it.k) b.dataset.k=it.k;
    b.onclick=()=>{ if(it.t){ if(it.open) SMP_LIB_OPEN.delete(it.t); else SMP_LIB_OPEN.add(it.t); smpPickRender(); return; }
      const key=smpPickKey, pad=smpPickPad;
      smpPickClose(); if(pad!=null) padPick(pad, it.k.slice(4)); else if(key!=null) smpKeyPick(tr, key, it.k); else samplerPick(tr, it.k); };
    if(!it.lid){ ls.appendChild(b); return; }
    // Eigenes Sample: Zeile mit ▶ (anhören) und ⋯ (Bearbeiten · Umbenennen · Löschen), #78
    const r=document.createElement('div'); r.className='sp-row'+(it.k===cur?' cur':''); r.appendChild(b);
    const pl=document.createElement('button'); pl.className='sp-ic'; pl.innerHTML=msHearing(it.lid) ? MS_IC.stop : UI_IC.play; pl.setAttribute('aria-label','Anhören');
    pl.onclick=()=>msHear(it.lid, smpPickRender);
    const mo=document.createElement('button'); mo.className='sp-ic'; mo.innerHTML=UI_IC.more; mo.setAttribute('aria-label','Mehr zu '+it.name);
    mo.onclick=()=>{ smpPickMore=smpPickMore===it.lid ? null : it.lid; smpPickRender(); };
    r.appendChild(pl); r.appendChild(mo); ls.appendChild(r);
    if(smpPickMore===it.lid) ls.appendChild(msActs(it.lid, it.name, smpPickRefresh)); });
}
$id('smpPickSrc').querySelectorAll('[data-s]').forEach(b=>b.addEventListener('click', ()=>msEdit(smpPickTarget(), b.dataset.s==='file')));
$id('smpPick').querySelector('.sp-bd').addEventListener('click', smpPickClose);
$id('smpPickX').addEventListener('click', smpPickClose);
function samplerKlang(tr, box, grp){
  if(smpIsKeys(tr)){ smpKeysKlang(tr, box, grp); smpEnvRows(tr, box, grp); return; }
  const S=samplerGet(tr.smp);
  grp('Sample');
  // Auswahl (#71, Mockup issue-71.html H): ruhiges LCD-Feld, Liste im eigenen Fenster #smpPick
  const fld=document.createElement('button'); fld.className='smp-fld'; fld.setAttribute('aria-haspopup','dialog'); fld.setAttribute('aria-label','Sound wählen');
  const cur=smpPickItems(tr).find(x=>x.k===tr.smp);
  fld.innerHTML='<span class="x"><span class="nm"></span><span class="sb"></span></span>'+FXI.dn;
  fld.querySelector('.nm').textContent=cur ? cur.name : S.name; fld.querySelector('.sb').textContent=cur && cur.sub || '';
  fld.onclick=()=>smpPickOpen(tr);
  box.appendChild(fld);
  const hint=t=>{ const h=document.createElement('div'); h.className='kl-note'; h.textContent=t; box.appendChild(h); };
  if(S.multi){
    const Z=S.I.z, nl=Math.max(...Z.map(z=>z[1].length)), nr=Math.max(...Z.map(z=>Math.max(...z[1].map(l=>l.length))));
    const info='Echte Aufnahme: '+Z.length+' Töne ('+midiName(Z[0][0])+'–'+midiName(Z[Z.length-1][0])+') × '+nl+' Lautstärken'+(nr>1?' × '+nr+' Varianten':'')+'. ';
    if(S.state==='load') hint(info+'Wird geladen …');
    else if(S.state==='err') hint(S.offline ? 'Offline: Instrument noch nicht auf dem Gerät. Mit Internet einmal antippen, danach geht es offline.' : 'Laden fehlgeschlagen. Zum erneuten Versuch antippen.');
    else { hint(info+(S.mode==='loop' ? 'Klingt so lang wie die Note.' : S.mode==='hold' ? 'Klingt aus, endet mit der Note.' : 'Klingt aus, Notenlänge egal.'));
      const a=document.createElement('div'); a.className='acts'; a.innerHTML='<button class="act">'+'<svg class="uic" viewBox="0 0 24 24" aria-hidden="true"><polygon points="7,5 19,12 7,19" fill="currentColor"/></svg>Anhören (C4)</button>';
      a.querySelector('button').onclick=()=>samplerPreview(tr); box.appendChild(a); }
  }
  else if(S.state==='missing' || S.state==='err'){ hint('Dieses Sample gibt es auf diesem Gerät nicht (mehr). Die Spur bleibt stumm, bis du ein anderes wählst.'); }
  else if(S.state==='load'){ hint('Sample wird geladen …'); }
  else {
    grp('Grundton am Sample');
    const r=document.createElement('div'); r.className='smp-root';
    r.innerHTML='<button data-d="-1" aria-label="Grundton tiefer">−</button><b>'+midiName(smpRoot(S))+'</b><button data-d="1" aria-label="Grundton höher">+</button>'
      +'<button class="smp-det" data-x="det"><svg class="uic" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12h3l3-7 4 14 3-7h5"/></svg>Erkennen</button>'
      +'<button class="smp-det" data-x="hear" aria-label="Anhören"><svg class="uic" viewBox="0 0 24 24" aria-hidden="true"><polygon points="7,5 19,12 7,19" fill="currentColor"/></svg></button>';
    if(S.werk) r.querySelectorAll('[data-d],[data-x=det]').forEach(b=>b.disabled=true);
    r.querySelectorAll('[data-d]').forEach(b=>b.onclick=async()=>{ await samplerSetRoot(S, smpRoot(S)+(+b.dataset.d)); renderKlang(); samplerPreview(tr); });
    r.querySelector('[data-x=det]').onclick=async()=>{ const m=smpDetect(S); if(m==null){ hmToast('Keine klare Tonhöhe erkannt',false); return; } await samplerSetRoot(S, m); renderKlang(); samplerPreview(tr); };
    r.querySelector('[data-x=hear]').onclick=()=>samplerPreview(tr);
    box.appendChild(r);
    const M={oneshot:'Einmal: spielt bis zum Ende, Notenlänge egal.', hold:'Halten: klingt so lang wie die Note.', loop:S.loop?'Schleife: wiederholt beim Halten.':'Schleife ohne Bereich: klingt so lang wie die Note.'};
    hint(S.werk ? 'Werksample, richtig gestimmt. '+M[S.mode] : 'Gehört zum Sample, gilt in jeder Spur und jedem Beat. '+M[S.mode]+' Wiedergabe-Art im Sample-Editor.');
    if(S.id){ const ed=document.createElement('div'); ed.className='acts'; ed.innerHTML='<button class="act" data-x="edit">'+UI_IC.trim+'Im Sample-Editor bearbeiten</button>';
      ed.querySelector('button').onclick=()=>{ closeSheets(); openSampleEditor({sampleId:S.id, forSampler:tr}); }; box.appendChild(ed); }
  }
  smpEnvRows(tr, box, grp);
}
function smpEnvRows(tr, box, grp){
  grp('Hüllkurve');
  const ms=v=>v<1000 ? v+' ms' : (v/1000).toFixed(1)+' s';
  box.appendChild(soundRow('Attack',2,500,Math.round((tr.smpAtk!=null?tr.smpAtk:0.005)*1000),5,ms,v=>tr.smpAtk=v/1000));
  box.appendChild(soundRow('Release',20,2000,Math.round((tr.smpRel!=null?tr.smpRel:0.4)*1000),400,ms,v=>tr.smpRel=v/1000));
}

// ---- Umwandlung alter Stände: SAMPLE-Spur (id 'mc', ein Sample für alle Beats in localStorage) → Sampler-Spur ----
// Nur wenn die Spur Noten hat und ein Sample zugeordnet war (sonst war sie stumm). Noten auf dem Grundton des Samples
// (+ Tune der alten Spur in Halbtönen), Grundton fehlt am Eintrag → C4 wird gespeichert, damit es gleich klingt.
function mcSampleId(){ try{ return localStorage.getItem('mrm44_sampleTrackId'); }catch(e){ return null; } }
function mcEvents(steps, tune){
  const n=SMP_ROOT_DEF-45+Math.round(((tune!=null?tune:0.5)-0.5)*24), out=[];
  (steps||[]).forEach((v,s)=>{ const x=typeof v==='number' ? v : (v?VEL_NORMAL:0); if(x>0){ const f=evFromStepVal(x); out.push({s, n, l:1, v:f.v, a:f.a}); } });
  return out;
}
function mcTrack(sv, sid, id){
  const o=Object.assign({}, INSTR.sampler.tpl, sv, {id, rootNote:0, scale:'minor', smp:'lib:'+sid, events:mcEvents(sv.steps, sv.tune)});
  delete o.notes; delete o.slides; delete o.isSample; o.tune=0.5;
  return o;
}
function mcRootDefault(sid){ loadSampleLibraryEntry(sid).then(e=>{ if(e && e.root==null){ e.root=SMP_ROOT_DEF; return saveSampleLibraryEntry(e); } }).catch(()=>{}); }
function mcMigrate(data){
  if(!data || !Array.isArray(data.tracks)) return;
  const i=data.tracks.findIndex(t=>t && t.id==='mc'); if(i<0) return;
  const sv=data.tracks[i]; data.tracks.splice(i,1);
  const clips=data.arrangement && data.arrangement.clips ? data.arrangement.clips.mc : null;
  if(data.arrangement && data.arrangement.clips) delete data.arrangement.clips.mc;
  const sid=mcSampleId(), used=(sv.steps||[]).some(v=>v) || (clips||[]).some(c=>(c.steps||[]).some(v=>v));
  const mel=Array.isArray(data.mel) ? data.mel : MEL_BASE.map(e=>({id:e.id, inst:e.id}));
  if(!sid || !used || mel.length>=MEL_MAX) return;
  let id='sampler'; for(let n=2; mel.some(e=>e.id===id) || data.tracks.some(t=>t.id===id); n++) id='sampler'+n;
  data.mel=mel.concat([{id, inst:'sampler', label:'SAMPLE'}]);
  data.tracks.push(mcTrack(sv, sid, id));
  if(clips) data.arrangement.clips[id]=clips.map(c=>{ const evs=mcEvents(c.steps, sv.tune); return {start:c.start, bars:c.bars, events:evs, steps:evStepsOf(evs, c.bars*16)}; });
  mcRootDefault(sid);
}
// Alter Beat aus dem Reiter „Sample“ → Sampler-Beat
function mcBeat(d){
  if(!d || d.group!=='sample') return d;
  const sid=d.sampleId || mcSampleId(), sv=(d.tracks||[]).find(t=>t.id==='mc')||{steps:[]};
  const o=Object.assign({}, d, {group:'sampler', tracks:[mcTrack(sv, sid||'', 'sampler')]}); delete o.sampleId;
  if(sid) mcRootDefault(sid);
  return o;
}
