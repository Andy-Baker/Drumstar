"use strict";
// =========================================================================
// METRONOM — Engine ohne DOM (#100). Eigener Übungs-Taktgeber, unabhängig vom Transport.
// Zeitplan 0,12 s voraus (alle 25 ms), Klänge direkt auf master. Takte mit Betonungs-Gruppen:
// MET.lv[i] = 2 Taktanfang · 1 Gruppenanfang · 0 normal. Gehörte Schläge landen in MET.q ([Zeit, Index]),
// die Oberfläche holt sie dort ab (Pendel/Lampen folgen dem, was zu hören ist).
// Klänge: klick · holz (Holz-Tick) · glocke (Tischglocke nur auf der 1, sonst Holz-Tick, wie ein echtes Metronom)
// · cow (echte gedämpfte Kuhglocke, samples/metronom/, tools/build-metronom.py).
// =========================================================================
const MET={ bpm:120, beats:4, grp:[4], lv:[2,0,0,0], klang:'glocke', run:false, next:0, n:0, timer:0, q:[], cow:null, cowP:null };
// Gruppen je Takt (erste = Standard); 6/8 und 12/8 in Achteln gezählt
const MET_GRP={2:[[2]],3:[[3]],4:[[4]],5:[[3,2],[2,3]],6:[[3,3]],7:[[4,3],[3,4],[2,2,3]],9:[[3,3,3],[2,2,2,3],[4,5]],12:[[3,3,3,3]]};
const MET_MIN=30, MET_MAX=250;

function metGroups(g){ MET.grp=g; MET.lv=[]; g.forEach((n,i)=>{ for(let k=0;k<n;k++) MET.lv.push(k?0:i?1:2); }); MET.beats=MET.lv.length; if(MET.run) MET.n-=MET.n%MET.beats; }
function metMeter(n,gi){ const o=MET_GRP[n]||MET_GRP[4]; metGroups(o[gi]||o[0]); }
// Tempowechsel im Lauf: die Phase bis zum nächsten Schlag bleibt erhalten
function metBpm(b){ b=Math.max(MET_MIN,Math.min(MET_MAX,Math.round(b))); if(b===MET.bpm) return;
  if(MET.run&&audioCtx){ const ph=(MET.next-audioCtx.currentTime)/(60/MET.bpm); MET.bpm=b; MET.next=audioCtx.currentTime+Math.max(0,ph)*60/b; } else MET.bpm=b; }

function metEnv(g,t,peak,att,dec){ g.gain.setValueAtTime(0,t); g.gain.linearRampToValueAtTime(peak,t+att); g.gain.setTargetAtTime(0,t+att,dec/4); }
function metNoise(len){ const c=audioCtx, b=c.createBuffer(1,Math.ceil(c.sampleRate*len),c.sampleRate), d=b.getChannelData(0); for(let i=0;i<d.length;i++) d[i]=Math.random()*2-1; const s=c.createBufferSource(); s.buffer=b; return s; }
function metTick(t,lv,out){ const c=audioCtx, o=c.createOscillator(), f=c.createBiquadFilter(), g=c.createGain();
  o.type='triangle'; o.frequency.setValueAtTime(lv?1500:1150,t); o.frequency.exponentialRampToValueAtTime(lv?1000:780,t+.03);
  f.type='bandpass'; f.frequency.value=lv?1600:1200; f.Q.value=4; metEnv(g,t,lv?.8:.55,.001,.05); o.connect(f).connect(g).connect(out); o.start(t); o.stop(t+.08);
  const n=metNoise(.012), h=c.createBiquadFilter(), ng=c.createGain(); h.type='highpass'; h.frequency.value=3000; metEnv(ng,t,.25,.0005,.008); n.connect(h).connect(ng).connect(out); n.start(t); }
function metCowLoad(){
  if(MET.cow||MET.cowP||!audioCtx) return MET.cowP;
  MET.cowP=fetch('samples/metronom/cowbell-1.wav').then(r=>r.arrayBuffer()).then(b=>audioCtx.decodeAudioData(b)).then(buf=>{ MET.cow=buf; MET.cowP=null; }).catch(()=>{ MET.cowP=null; });
  return MET.cowP;
}
function metClick(t,lv){
  const c=audioCtx, out=c.createGain(); out.connect(master); setTimeout(()=>out.disconnect(),(t-c.currentTime+2)*1000);
  const k=MET.klang;
  if(k==='klick'){ const o=c.createOscillator(), g=c.createGain(); o.type='square'; o.frequency.value=[1100,1450,1800][lv]; metEnv(g,t,[.28,.36,.45][lv],.001,.045); o.connect(g).connect(out); o.start(t); o.stop(t+.07); }
  else if(k==='holz' || (k==='glocke'&&lv<2)) metTick(t,lv,out);
  else if(k==='glocke'){
    // kleine Tischglocke: unharmonische Teiltöne, je zwei leicht verstimmt (Schweben), hohe klingen kürzer + Anschlag
    [[1,1,1.4],[2.01,.32,.8],[2.76,.42,.55],[4.12,.2,.3],[5.43,.12,.18],[6.8,.06,.1]].forEach(([r,a,d])=>[-0.6,0.6].forEach(dt=>{
      const o=c.createOscillator(), g=c.createGain(); o.frequency.value=1568*r+dt*r; metEnv(g,t,a*.16,.002,d); o.connect(g).connect(out); o.start(t); o.stop(t+d+.2); }));
    const n=metNoise(.02), h=c.createBiquadFilter(), ng=c.createGain(); h.type='bandpass'; h.frequency.value=6000; h.Q.value=1.2; metEnv(ng,t,.18,.0005,.012); n.connect(h).connect(ng).connect(out); n.start(t);
  }
  else if(k==='cow'){
    if(!MET.cow){ metTick(t,lv,out); return; }                 // lädt noch: Holz-Tick als Ersatz
    const s=c.createBufferSource(), g=c.createGain(); s.buffer=MET.cow; g.gain.value=[.42,.75,.9][lv];
    s.connect(g).connect(out); s.start(t, lv===2?0:0.5, 0.45);   // Slot 0 laut (Taktanfang), Slot 1 leise
  }
}
function metSched(){ const sp=60/MET.bpm;
  while(MET.next<audioCtx.currentTime+.12){ const i=MET.n%MET.beats; metClick(MET.next,MET.lv[i]); MET.q.push([MET.next,i]); MET.next+=sp; MET.n++; } }
function metStart(){
  if(!audioCtx||MET.run) return;
  if(MET.klang==='cow') metCowLoad();
  MET.run=true; MET.n=0; MET.q=[]; MET.next=audioCtx.currentTime+.08; metSched(); MET.timer=setInterval(metSched,25);
}
function metStop(){ MET.run=false; clearInterval(MET.timer); MET.timer=0; MET.q=[]; }
function metKlang(k){ MET.klang=k; if(k==='cow') metCowLoad(); }
// Zeit, die gerade aus dem Lautsprecher kommt
function metHeardTime(){ return audioCtx.currentTime-(audioCtx.outputLatency||0)-(audioCtx.baseLatency||0); }
