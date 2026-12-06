// Vergleich Stimmgerät (#97): freie Tonhöhen-Verfahren gegen js/tuner.js auf dem Prüfstand
// (tests/tuner-bench.js: gleiche Saiten, gleiche Mikro-Simulationen, gleiche Anzeige-Logik TunerState).
// Jedes Verfahren liefert nur die Tonhöhe je Block; Glättung/Halten/Saitenwahl sind für alle gleich,
// gemessen wird also das Verfahren selbst. Fremde Bibliotheken liegen NICHT im Repo:
//   mkdir /tmp/tvgl && cd /tmp/tvgl && npm i pitchy pitchfinder aubiojs
//   TUNER_LIBS=/tmp/tvgl/node_modules node tests/tuner-vergleich.js [Filter]
// Lizenzen: pitchy MIT · pitchfinder GPL-3 · aubio GPL-3 (aubiojs-Hülle MIT) — GPL nur vergleichen, nicht übernehmen.
const path=require('path');
const B=require('./tuner-bench.js');
const LIB=process.env.TUNER_LIBS||path.join(__dirname,'node_modules');
const SR=48000, HOP=2205;
const filt=process.argv[2]||'';

async function main(){
  const est={}; // Name → Fabrik, die je Fall ein frisches est(buf,sr) liefert
  est['Drumstar neu (NSDF + Feinmessung)']=()=>null;
  try{
    const {PitchDetector}=await import(path.join(LIB,'pitchy/index.js'));
    for(const n of [4096,8192]) est[`pitchy MPM ${n}`]=()=>{ const d=PitchDetector.forFloat32Array(n); d.minVolumeDecibels=-60;
      return b=>{ const [f,c]=d.findPitch(b.subarray(b.length-n), SR); return {hz:f>0?f:null, clarity:c}; }; };
  }catch(e){ console.log('pitchy fehlt:', e.message); }
  try{
    const P=require(path.join(LIB,'pitchfinder'));
    const one=(name,mk,n)=>{ est[`pitchfinder ${name} ${n}`]=()=>{ const f=mk(); return b=>{ const r=f(b.subarray(b.length-n)); const hz=r&&typeof r==='object'?r.freq:r; const c=r&&typeof r==='object'?r.probability:1;
      return {hz:hz>0&&isFinite(hz)?hz:null, clarity:hz>0?c:0}; }; }; };
    one('YIN', ()=>P.YIN({sampleRate:SR}), 4096);
    one('AMDF', ()=>P.AMDF({sampleRate:SR, minFrequency:55, maxFrequency:1100}), 4096);
    one('Macleod', ()=>P.Macleod({sampleRate:SR, bufferSize:4096}), 4096);
    one('DynamicWavelet', ()=>P.DynamicWavelet({sampleRate:SR}), 4096);
    one('ACF2PLUS', ()=>P.ACF2PLUS({sampleRate:SR}), 4096);
  }catch(e){ console.log('pitchfinder fehlt:', e.message); }
  try{
    const aubio=require(path.join(LIB,'aubiojs'));
    const {Pitch}=await aubio();
    for(const m of ['yin','yinfft','yinfast','mcomb','fcomb','schmitt','specacf']) for(const n of [4096,8192]){
      if(n===8192&&!['yinfft','yinfast'].includes(m)) continue;
      est[`aubio ${m} ${n}`]=()=>{ const p=new Pitch(m, n, HOP, SR); const f=b=>{ const v=p.do(b.subarray(b.length-HOP)); return {hz:v>40&&v<1500?v:null, clarity:v>0?1:0}; }; f.free=()=>p.delete&&p.delete(); return f; };
    }
  }catch(e){ console.log('aubio fehlt:', e.message); }

  const CASES=B.allCases(), rows=[];
  for(const [name,mk] of Object.entries(est)){
    if(filt&&!name.toLowerCase().includes(filt.toLowerCase())) continue;
    const t0=Date.now(), per={};
    for(const c of CASES){
      const e=mk(), T=new TunerState(e||undefined);
      const chain=()=> (buf,ref,t)=>{ const r=T.step(buf,SR,t,{ref}); return r&&r.live?r:null; };
      const s=B.score(B.run(chain,c),c); (per[c.mic]=per[c.mic]||[]).push(s);
      if(e&&e.free) e.free();
    }
    const ms=(Date.now()-t0)/CASES.length;
    const sum={};
    for(const [mic,a] of Object.entries(per)){
      const avg=k=>a.reduce((s,r)=>s+(r[k]==null||isNaN(r[k])?0:r[k]),0)/a.length;
      sum[mic]={cov:avg('cov'), wrong:avg('wrong'), med:avg('med'), p90:avg('p90'), first:avg('first'), nie:a.filter(r=>r.first==null).length, jit:avg('jit')};
    }
    rows.push({name, sum, ms}); console.error(name, JSON.stringify(sum));
  }
  console.log('\n\nVerfahren                              | Mikro  | Abdeckung | falsche Note | Fehler med/p90 ct | bis ±5 ct | nie | Zittern');
  for(const r of rows){ for(const [mic,s] of Object.entries(r.sum))
    console.log(`${(mic==='sauber'?r.name:'').padEnd(38)} | ${mic.padEnd(6)} | ${(s.cov*100).toFixed(0).padStart(6)} %  | ${(s.wrong*100).toFixed(1).padStart(8)} %  | ${s.med.toFixed(1).padStart(5)} / ${s.p90.toFixed(1).padStart(5)}    | ${s.first.toFixed(2)} s    | ${String(s.nie).padStart(2)}  | ${s.jit.toFixed(2)}`);
  }
  // Rangliste: Handy + laut zählen, Falsche Noten schwer
  const sc=r=>['handy','laut'].reduce((a,m)=>{ const s=r.sum[m]; return a + s.p90 + 200*s.wrong + 30*(1-s.cov) + 5*s.nie; },0);
  console.log('\nRangliste (Handy + laut; p90 + falsche Noten×200 + Lücken×30 + nie×5, kleiner = besser):');
  rows.slice().sort((a,b)=>sc(a)-sc(b)).forEach((r,i)=>console.log(`${String(i+1).padStart(2)}. ${r.name.padEnd(38)} ${sc(r).toFixed(1).padStart(7)}`));
}
main();
