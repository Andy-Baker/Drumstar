// Prüfstand Stimmgerät (#97): synthetische Gitarrensaiten (Obertöne nach Anzupf-Position, Inharmonizität,
// Anschlag zieht kurz nach oben, Wirbel drehen = Gleiten) durch verschiedene Mikro-Simulationen
// (sauber, Handy: Hochpass + Rauschen + Raum, laute Umgebung). Vergleicht die alte Mockup-Kette
// (pitchYin + Median) mit js/tuner.js. Start: node tests/tuner-bench.js [neu|alt] [v]  (~1 min je Kette)

const fs=require('fs'), path=require('path');
const load=f=>require('vm').runInThisContext(fs.readFileSync(path.join(__dirname,'../js/'+f),'utf8').replace(/^"use strict";/,''));
load('pitch.js');
if(fs.existsSync(path.join(__dirname,'../js/tuner.js'))) load('tuner.js');
let seed=7; const rnd=()=>{ seed=(seed*16807)%2147483647; return seed/2147483647; }, rr=(a,b)=>a+(b-a)*rnd(), gauss=()=>{ let s=0; for(let i=0;i<6;i++) s+=rnd(); return (s-3)/1.4; };
const SR=48000, HOP=2205; // ~46 ms wie die Anzeige
const STR=[40,45,50,55,59,64];
const hz=m=>440*Math.pow(2,(m-69)/12);

// Eine Saite: Teiltöne h·f0·√(1+B·h²), Amplitude nach Anzupf-Position, hohe klingen schneller aus
function pluck(x, at, m0, o){
  const f0=hz(m0), B=o.B, p=o.pos, T60=o.t60, len=Math.min(x.length-at, Math.round(o.dur*SR));
  const H=Math.min(30, Math.floor(4000/f0));
  const amp=[], dec=[], ph=[];
  for(let h=1;h<=H;h++){ amp[h]=Math.abs(Math.sin(Math.PI*h*p))/Math.pow(h,0.9); dec[h]=6.91/(T60/(1+0.12*Math.pow(h,1.3))); ph[h]=rnd()*6.28; }
  let n=0; for(let h=1;h<=H;h++) n+=amp[h]; const g=o.amp/n*2.2;
  const truth=new Float64Array(len); // Grundton in Hz je Sample
  const fr=new Float64Array(H+1).fill(0);
  for(let i=0;i<len;i++){
    const t=i/SR;
    const cents=o.attack*Math.exp(-t/0.12) + (o.glide? o.glide*Math.min(1,Math.max(0,(t-o.gStart)/o.gLen)) : 0) + o.vib*Math.sin(2*Math.PI*4.8*t);
    const f=f0*Math.pow(2,cents/1200); truth[i]=f;
    let s=0;
    for(let h=1;h<=H;h++){ const fh=h*f*Math.sqrt(1+B*h*h); if(fh>SR/2.2) break; fr[h]+=2*Math.PI*fh/SR; s+=amp[h]*Math.exp(-dec[h]*t)*Math.sin(fr[h]+ph[h]); }
    let e=Math.min(1,t/0.003);
    if(t<0.012) s+=(rnd()-.5)*0.6*(1-t/0.012); // Plektrum-Geräusch
    x[at+i]+=g*e*s;
  }
  return truth;
}
// Biquad Hochpass (RBJ)
function hp(x, fc, q){ const w=2*Math.PI*fc/SR, a=Math.sin(w)/(2*q), c=Math.cos(w), b0=(1+c)/2, b1=-(1+c), b2=b0, a0=1+a, a1=-2*c, a2=1-a;
  let x1=0,x2=0,y1=0,y2=0; for(let i=0;i<x.length;i++){ const v=x[i], y=(b0*v+b1*x1+b2*x2-a1*y1-a2*y2)/a0; x2=x1;x1=v;y2=y1;y1=y; x[i]=y; } }
function room(x, mix){ // einfacher Raum: verrauschte Impulsantwort 0,35 s
  const L=Math.round(0.35*SR), ir=new Float32Array(L); for(let i=0;i<L;i++) ir[i]=(rnd()-.5)*Math.exp(-i/SR/0.07);
  const y=new Float32Array(x.length); const step=4; // grob, reicht als Verschmierung
  for(let k=Math.round(0.008*SR);k<L;k+=step){ const g=ir[k]*mix*step*0.02; if(!g) continue; for(let i=k;i<x.length;i++) y[i]+=g*x[i-k]; }
  for(let i=0;i<x.length;i++) x[i]+=y[i]; }

const MICS={
  sauber:{hp:0, noise:0.0005, room:0},
  handy:{hp:160, noise:0.004, room:0.35},
  laut:{hp:120, noise:0.02, room:0.5, hum:0.01},
};
// Fälle: jede Saite, verstimmt; manche weit daneben (andere Note), manche mit Wirbel-Drehen
function makeCase(si, mic, kind){
  const m=STR[si];
  const off= kind==='stimmt'? rr(-2,2) : kind==='weit'? rr(1.6,3.2)*(rnd()<.5?-1:1)*100 : kind==='fein'? rr(-12,12) : rr(-45,45);
  const dur=4.0, x=new Float32Array(Math.round((dur+0.5)*SR)), at=Math.round(0.3*SR);
  const o={B:[1.6e-4,1.1e-4,8e-5,6e-5,4e-5,2.5e-5][si]*rr(.6,1.4), pos:rr(.1,.22), t60:[7,6,5,4.5,4,3.5][si]*rr(.6,1.1), dur,
    amp:rr(.1,.6), attack:rr(3,12), vib:rnd()<.2?rr(2,6):0, glide:kind==='dreh'?-off*rr(.7,1):0, gStart:1.0, gLen:1.6};
  const truth=pluck(x, at, m+off/100, o);
  const M=MICS[mic];
  if(M.room) room(x, M.room);
  if(M.hp){ hp(x, M.hp, .707); hp(x, M.hp*0.7, .707); }
  const clean=Float32Array.from(x);
  for(let i=0;i<x.length;i++) x[i]+=(rnd()-.5)*M.noise + (M.hum? M.hum*Math.sin(2*Math.PI*50*i/SR)+M.hum*0.5*Math.sin(2*Math.PI*150*i/SR):0);
  // Signal-Rauschabstand je Bild (nur werten, wo die Saite noch hörbar über dem Rauschen liegt)
  const nz=new Float32Array(x.length); for(let i=0;i<x.length;i++) nz[i]=x[i]-clean[i];
  return {x, clean, nz, at, truth, si, mic, kind, off};
}

// --- Alte Kette (Mockup v1): Analyser 4096, pitchYin, Median über 5, AUTO = nächste Saite ≤ 2,5 HT
function oldChain(){ let hist=[];
  return (buf, ref)=>{ const r=pitchYin(buf.subarray(buf.length-4096), SR); if(r.m==null){ hist=[]; return null; }
    hist.push(440*Math.pow(2,(r.m-69)/12)); if(hist.length>5) hist.shift(); const f=pitchMed(hist);
    const m=69+12*Math.log2(f/ref); let si=-1,best=1e9; STR.forEach((s,i)=>{ const d=Math.abs(m-s); if(d<best){best=d;si=i;} });
    const tgt=best<=2.5?STR[si]:Math.round(m); return {hz:f, tgt, cents:(m-tgt)*100}; }; }
function newChain(){ const T=new TunerState(); return (buf, ref, t)=>{ const r=T.step(buf, SR, t, {ref}); return r&&r.live? r : null; }; }

function run(chain, c){
  const step=chain(), BUFN=8192, out=[];
  for(let e=BUFN; e<=c.x.length; e+=HOP){
    const buf=c.x.subarray(e-BUFN, e), t=e/SR, r=step(buf, 440, t);
    const k=e-1-c.at; const tr= k>=0&&k<c.truth.length ? c.truth[k] : null;
    let ps=0, pn=0; for(let i=e-4096;i<e;i++){ ps+=c.clean[i]*c.clean[i]; pn+=c.nz[i]*c.nz[i]; }
    out.push({t, r, tr, snr:10*Math.log10(ps/(pn||1e-12))});
  }
  return out;
}
function score(fr, c){
  let n=0, cov=0, wrong=0, errs=[], first=null, jit=[], prev=null;
  for(const f of fr){
    if(f.tr==null || f.t-c.at/SR<0.15) continue;
    if(f.snr<10) continue; // Saite im Rauschen: kann keiner messen
    n++;
    if(!f.r){ prev=null; continue; }
    cov++;
    const mt=69+12*Math.log2(f.tr/440), mr=69+12*Math.log2(f.r.hz/440), ce=(mr-mt)*100;
    if(Math.abs(ce)>50){ wrong++; prev=null; continue; }
    // Angezeigte Cent gegen wahre Cent zur angezeigten Zielnote
    const shown=f.r.cents, want=(mt-f.r.tgt)*100, err=shown-want;
    errs.push(Math.abs(err));
    if(first==null && Math.abs(err)<5) first=f.t-c.at/SR;
    if(prev!=null) jit.push(Math.abs(shown-prev)); prev=shown;
  }
  errs.sort((a,b)=>a-b); jit.sort((a,b)=>a-b);
  const q=(a,p)=>a.length?a[Math.min(a.length-1,Math.floor(a.length*p))]:NaN;
  return {n, cov:cov/n, wrong:wrong/Math.max(1,cov), med:q(errs,.5), p90:q(errs,.9), first, jit:q(jit,.5)};
}

function allCases(){ seed=7; const C=[]; for(const mic of Object.keys(MICS)) for(let si=0;si<6;si++) for(const kind of ['normal','fein','weit','dreh']) C.push(makeCase(si,mic,kind)); return C; }
module.exports={makeCase, allCases, run, score, oldChain, newChain, MICS, setSeed:v=>{seed=v;}};
if(require.main===module){
const only=process.argv[2], verbose=process.argv.includes('v');
const chains={alt:oldChain}; if(typeof TunerState!=='undefined') chains.neu=newChain;
const CASES=allCases();
const agg={};
for(const [name,ch] of Object.entries(chains)){ if(only&&only!==name) continue;
  const rows={};
  for(const c of CASES){ const s=score(run(ch,c),c); const k=c.mic; (rows[k]=rows[k]||[]).push(s);
    if(verbose && (s.wrong>.05||s.cov<.8||s.p90>8)) console.log(name, c.mic, 'Saite', c.si+1, c.kind, (c.off|0)+'ct', JSON.stringify(Object.fromEntries(Object.entries(s).map(([a,b])=>[a,typeof b==='number'?+b.toFixed(3):b])))); }
  console.log(`\n== ${name} ==   Abdeckung | falsche Note | Fehler median/p90 (Cent) | Zittern median (Cent/Bild) | bis ±5 ct (s)`);
  for(const [mic,a] of Object.entries(rows)){
    const avg=k=>a.reduce((s,r)=>s+(isNaN(r[k])||r[k]==null?0:r[k]),0)/a.length;
    const fails=a.filter(r=>r.first==null).length;
    console.log(`${mic.padEnd(7)} ${(avg('cov')*100).toFixed(0).padStart(5)} % | ${(avg('wrong')*100).toFixed(1).padStart(6)} % | ${avg('med').toFixed(1).padStart(5)} / ${avg('p90').toFixed(1).padStart(5)} | ${avg('jit').toFixed(2).padStart(5)} | ${avg('first').toFixed(2)} (nie: ${fails}/${a.length})`);
  }
}
}
