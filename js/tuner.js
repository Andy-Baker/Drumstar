"use strict";
// =========================================================================
// STIMMGERÄT (#97) — Tonhöhe für Saiten, ohne DOM und ohne Audio-Knoten.
// tunerPitch: ein Block (am besten 8192 Samples, ~170 ms) → {hz, clarity, rms} | null.
//   1. Grob: auf ~12 kHz heruntergerechnet (Tiefpass-FIR), NSDF (McLeod) über 55–1100 Hz,
//      erster Gipfel ≥ 0,9 × höchster (kürzeste Periode, die fast so gut passt wie die beste).
//   2. Oktav-Prüfung: passt die doppelte Periode deutlich besser als halbe und anderthalbfache
//      Periode des Kandidaten, ist der Kandidat nur der 2. Oberton (Handy-Mikro schluckt Tiefen).
//   3. Fein: Tiefpass bei 3,5 × Grundton (Saiten-Obertöne sind gestreckt und ziehen sonst nach oben),
//      NSDF bei voller Rate rund um die gefundene Periode + Parabel → Bruchteil-Samples.
//   4. Spektral (TUNE_REFINE 'spec', Standard): letzte 4096 Samples, Hann, FFT 16384, Teiltöne 1–4
//      (Gauß-Interpolation), f0 = gewichtetes Mittel f_h/h. Idee aus dem Vergleich mit aubio „fcomb“
//      (tests/tuner-vergleich.js): genauer und schneller als 3., Notenwahl bleibt bei NSDF.
// TunerState.step: Glättung + Halten für die Anzeige. Hysterese (ein = Klarheit 0,85, weiter ab 0,6),
//   Median über 3, Cent gleitend (≈ 0,2 s) solange dieselbe Note, neue Note sofort,
//   Anzeige bleibt nach Ende des Tons 1,5 s stehen (live=false, gedimmt).
// Prüfstand: node tests/tuner-bench.js
// =========================================================================
const TUNE_STR=[40,45,50,55,59,64];             // E2 A2 D3 G3 H3 E4
let TUNE_FMIN=55, TUNE_FMAX=1100, TUNE_FS=6000;
const TUNE_LP_H=3.5, TUNE_WF=4096;
let TUNE_REFINE='spec', TUNE_SPW=4096, TUNE_SPN=16384;   // Feinmessung: 'spec' (Spektrum) | 'nsdf'
const TUNE_ON=0.85, TUNE_KEEP=0.6, TUNE_MIN_RMS=0.0008, TUNE_HOLD=1.5;
// Saite passt (Bestätigungston): ±TUNE_OK Cent, TUNE_DONE_T s lang nicht über ±TUNE_SLIP gewandert (kurze Aussetzer
// der Messung zählen nicht); erneut erst nach neuem Anschlag, anderer Note, Pause > TUNE_GAP s oder über ±TUNE_REARM Cent
const TUNE_OK=5, TUNE_SLIP=7, TUNE_DONE_T=0.4, TUNE_REARM=8, TUNE_GAP=0.35, TUNE_HIT=2.5;  // TUNE_HIT: Pegelsprung = neuer Anschlag

const _tuneFir={};
function tuneFir(ds){                          // Tiefpass für Faktor ds, Hann-gefensterter Sinc
  if(_tuneFir[ds]) return _tuneFir[ds];
  const N=ds*8+1, h=new Float32Array(N), fc=0.42/ds; let s=0;
  for(let i=0;i<N;i++){ const k=i-(N-1)/2, w=0.5-0.5*Math.cos(2*Math.PI*i/(N-1)); h[i]=(k?Math.sin(2*Math.PI*fc*k)/(Math.PI*k):2*fc)*w; s+=h[i]; }
  for(let i=0;i<N;i++) h[i]/=s;
  return (_tuneFir[ds]=h);
}
function tuneDown(x, ds){
  if(ds<=1) return x;
  const h=tuneFir(ds), N=h.length, n=Math.floor((x.length-N)/ds), y=new Float32Array(n);
  for(let j=0;j<n;j++){ let s=0; const o=j*ds; for(let k=0;k<N;k++) s+=x[o+k]*h[k]; y[j]=s; }
  return y;
}
// Tiefpass 4. Ordnung (2 × Butterworth-Biquad), Einschwingen vorn abgeschnitten
function tuneLp(x, sr, fc){
  const w=2*Math.PI*fc/sr, cw=Math.cos(w), y=new Float32Array(x.length);
  let src=x;
  for(const q of [0.5412, 1.3066]){
    const a=Math.sin(w)/(2*q), a0=1+a, b0=(1-cw)/2/a0, b1=(1-cw)/a0, a1=-2*cw/a0, a2=(1-a)/a0;
    let x1=0,x2=0,y1=0,y2=0;
    for(let i=0;i<x.length;i++){ const v=src[i], o=b0*v+b1*x1+b0*x2-a1*y1-a2*y2; x2=x1; x1=v; y2=y1; y1=o; y[i]=o; }
    src=y;
  }
  const cut=Math.min(x.length>>2, Math.round(3*sr/fc));
  return y.subarray(cut);
}
// Reelle FFT (Radix 2, in place auf re/im), Fenster + Nullen schon drin
function tuneFft(re, im){
  const n=re.length;
  for(let i=1,j=0;i<n;i++){ let b=n>>1; for(;j&b;b>>=1) j^=b; j^=b; if(i<j){ let t=re[i]; re[i]=re[j]; re[j]=t; t=im[i]; im[i]=im[j]; im[j]=t; } }
  for(let len=2;len<=n;len<<=1){ const a=-2*Math.PI/len, wr=Math.cos(a), wi=Math.sin(a), h=len>>1;
    for(let i=0;i<n;i+=len){ let cr=1, ci=0;
      for(let k=0;k<h;k++){ const p=i+k, q=p+h, tr=re[q]*cr-im[q]*ci, ti=re[q]*ci+im[q]*cr; re[q]=re[p]-tr; im[q]=im[p]-ti; re[p]+=tr; im[p]+=ti; const t=cr*wr-ci*wi; ci=cr*wi+ci*wr; cr=t; } } }
}
const _tuneSp={};
// Spektrale Feinmessung: Teiltöne 1–4 um h·f0 suchen, Gipfel per Gauß-Interpolation (log-Betrag, Hann),
// f0 = Mittel von f_h/h, gewichtet nach Stärke (fehlt der Grundton am Handy, zählen 2–4).
function tuneSpec(x, sr, f0){
  const L=Math.min(x.length, TUNE_SPW), N=TUNE_SPN;
  const S=_tuneSp[N+'_'+L]||(_tuneSp[N+'_'+L]={re:new Float64Array(N), im:new Float64Array(N), w:Float64Array.from({length:L},(_,i)=>0.5-0.5*Math.cos(2*Math.PI*i/(L-1)))});
  const re=S.re, im=S.im, o=x.length-L; re.fill(0); im.fill(0);
  let mean=0; for(let i=0;i<L;i++) mean+=x[o+i]; mean/=L;
  for(let i=0;i<L;i++) re[i]=(x[o+i]-mean)*S.w[i];
  tuneFft(re, im);
  const mag=k=>Math.log(re[k]*re[k]+im[k]*im[k]+1e-30);
  let sw=0, sf=0, top=0; const got=[];
  for(let h=1;h<=4;h++){
    const fh=h*f0; if(fh>sr*0.45) break;
    const a=Math.max(2,Math.floor(fh*0.97*N/sr)), b=Math.min(N/2-2,Math.ceil(fh*1.03*N/sr));
    let k=a, m=-1e9; for(let j=a;j<=b;j++){ const v=mag(j); if(v>m){ m=v; k=j; } }
    if(k===a||k===b) continue;
    const l=mag(k-1), r=mag(k+1), den=l-2*m+r, d=den<0?0.5*(l-r)/den:0;
    const amp=Math.exp(0.5*(m-0.25*(l-r)*d));
    got.push({h, f:(k+d)*sr/N/h, amp}); if(amp>top) top=amp;
  }
  for(const g of got){ if(g.amp<top*0.1) continue; const w=g.amp*g.amp/g.h; sw+=w; sf+=w*g.f; }
  return sw? sf/sw : null;
}
// NSDF für eine Verzögerung t über Fenster W
function tuneNs(y, t, W){ let r=0, m=0; for(let j=0;j<W;j++){ const a=y[j], b=y[j+t]; r+=a*b; m+=a*a+b*b; } return m?2*r/m:0; }
// bester Wert in [a,b] (ganzzahlig), mit Parabel
function tuneBest(y, a, b, W){
  a=Math.max(1,a); let bi=a, bv=-2; const v={};
  for(let t=a-1;t<=b+1;t++){ v[t]=tuneNs(y,t,W); }
  for(let t=a;t<=b;t++) if(v[t]>bv){ bv=v[t]; bi=t; }
  const l=v[bi-1], c=v[bi], r=v[bi+1], den=l-2*c+r, d=den<0?0.5*(l-r)/den:0;
  return {t:bi+Math.max(-.5,Math.min(.5,d)), v:c-0.25*(l-r)*d};
}

function tunerPitch(x, sr, opt){
  opt=opt||{};
  const fmin=opt.fmin||TUNE_FMIN, fmax=opt.fmax||TUNE_FMAX;
  let rms=0; for(let i=0;i<x.length;i++) rms+=x[i]*x[i]; rms=Math.sqrt(rms/(x.length||1));
  if(rms<TUNE_MIN_RMS) return {hz:null, clarity:0, rms};
  const ds=Math.max(1,Math.round(sr/TUNE_FS)), fs=sr/ds, y=tuneDown(x,ds), n=y.length;
  const tMin=Math.max(2,Math.floor(fs/fmax)), tMaxW=Math.ceil(fs/fmin);
  const W=n-Math.min(n>>1, 3*tMaxW);           // Platz für 3-fache Periode (Oktav-Prüfung)
  const tMax=Math.min(tMaxW, n-W-2);
  if(W<64||tMax<=tMin) return {hz:null, clarity:0, rms};
  // Kurve + Gipfel je positivem Bogen
  const c=new Float32Array(tMax+2);
  for(let t=tMin-1;t<=tMax+1;t++) c[t]=tuneNs(y,t,W);
  const pk=[]; let inPos=false, bi=-1;
  for(let t=tMin;t<=tMax;t++){
    if(c[t]>0&&c[t-1]<=0){ inPos=true; bi=-1; }
    if(inPos&&c[t]>0){ if(bi<0||c[t]>c[bi]) bi=t; }
    if(inPos&&(c[t]<=0||t===tMax)){ if(bi>0&&c[bi]>=c[bi-1]&&c[bi]>=c[bi+1]) pk.push(bi); inPos=false; }
  }
  // Bogen, der schon bei tMin positiv beginnt (Anfang vom Nullgipfel), nicht werten
  if(!pk.length) return {hz:null, clarity:0, rms};
  let mx=0; for(const t of pk) if(c[t]>mx) mx=c[t];
  let t0=pk.find(t=>c[t]>=0.9*mx);
  // Oktav-Prüfung: Kandidat t0, echte Periode vielleicht 2·t0
  const look=(t)=>{ if(t<tMin||t>tMax-1) return null; const a=Math.floor(t*0.97), b=Math.ceil(t*1.03); let m=-2; for(let k=a;k<=b&&k<=tMax;k++) if(c[k]>m) m=c[k]; return m; };
  for(let it=0;it<2;it++){
    const v1=c[t0], v2=look(2*t0), vh=look(1.5*t0);
    if(v2==null||vh==null) break;
    // Gegenprobe: bei echter Periode t0 passt 1,5·t0 schlecht und 2·t0 nicht besser als t0
    if(v2>v1+0.06 && vh<v2-0.25){ const b=tuneBest(y, Math.round(2*t0)-2, Math.round(2*t0)+2, W); t0=Math.round(b.t); } else break;
  }
  // Fein bei voller Rate, nur Grundton + erste Obertöne (hohe Obertöne sind gestreckt → zu hoch)
  const fc=Math.min(sr*0.4, TUNE_LP_H*fs/t0), xl=tuneLp(x, sr, fc);
  const Wf=Math.min(x.length-(t0+2)*ds-4, TUNE_WF);
  const b=tuneBest(xl, Math.round(t0*ds)-ds-1, Math.round(t0*ds)+ds+1, Wf);
  const clar=Math.min(c[t0], b.v);
  let hz=sr/b.t;
  if(TUNE_REFINE==='spec'){ const f=tuneSpec(x, sr, hz); if(f&&Math.abs(1200*Math.log2(f/hz))<60) hz=f; }
  if(hz<fmin*0.97||hz>fmax*1.03) return {hz:null, clarity:clar, rms};
  return {hz, clarity:clar, rms};
}

// Zustand für die Anzeige. step(buf, sr, t(Sekunden), {ref, string:-1|0..5}) →
// {hz, tgt (MIDI), cents, si (Saite|-1), live, ok, done (nur im Bild, in dem die Saite gerade passend wurde)} | null
function TunerState(est){ this.est=est||tunerPitch; this.reset(); }  // est: anderes Verfahren (Prüfstand)
TunerState.prototype.reset=function(){ this.lock=false; this.hist=[]; this.cents=null; this.tgt=null; this.si=-1; this.hz=null; this.lastT=-1e9; this.out=null; this.okT=null; this.done=false; this.rms=0; };
// Zeit vergeht ohne Messung (z. B. solange der Bestätigungston klingt, den das Mikro sonst mithört)
TunerState.prototype.skip=function(t){ if(this.lock) this.lastT=t; };
TunerState.prototype.step=function(buf, sr, t, o){
  o=o||{}; const ref=o.ref||440, fixed=o.string!=null&&o.string>=0;
  let opt=null;
  if(fixed){ const f=ref*Math.pow(2,(TUNE_STR[o.string]-69)/12); opt={fmin:f/1.45, fmax:f*1.45}; } // ± gut eine Quarte, keine Oktavfehler
  const r=this.est(buf, sr, opt);
  if(r.rms>TUNE_HIT*this.rms&&r.rms>4*TUNE_MIN_RMS){ this.done=false; this.okT=null; }   // neu angeschlagen
  this.rms=r.rms;
  const need=this.lock?TUNE_KEEP:TUNE_ON;
  let hz=r.hz&&r.clarity>=need ? r.hz : null;
  // Sprung um eine Oktave bei gehaltenem Ton = Ausrutscher, verwerfen
  if(hz&&this.lock&&this.hz){ const d=Math.abs(12*Math.log2(hz/this.hz)); if(d>10.5&&d<13.5&&r.clarity<0.93){ hz=null; } }
  if(!hz){
    this.lock=false; this.hist=[];
    if(this.out&&t-this.lastT<TUNE_HOLD) return Object.assign({}, this.out, {live:false});
    this.out=null; return null;
  }
  if(t-this.lastT>TUNE_GAP){ this.done=false; this.okT=null; }     // Pause = neuer Ton
  this.lock=true; this.lastT=t;
  this.hist.push(hz); if(this.hist.length>3) this.hist.shift();
  const s=this.hist.slice().sort((a,b)=>a-b), f=s[s.length>>1];
  const m=69+12*Math.log2(f/ref);
  let tgt, si=-1;
  if(fixed){ si=o.string; tgt=TUNE_STR[si]; }
  else {
    let best=1e9; TUNE_STR.forEach((sm,i)=>{ const d=Math.abs(m-sm); if(d<best){ best=d; si=i; } });
    // Hysterese: bei der bisherigen Zielnote bleiben, bis klar (> 0,6 HT) eine andere näher liegt
    const near=best<=1.5?TUNE_STR[si]:Math.round(m);
    if(best>1.5) si=-1;
    tgt=(this.tgt!=null&&Math.abs(m-this.tgt)<0.6)?this.tgt:near;
    if(tgt!==near) si=TUNE_STR.indexOf(tgt);
  }
  const raw=(m-tgt)*100;
  if(this.tgt!==tgt||this.cents==null||Math.abs(raw-this.cents)>25) this.cents=raw; // neue Note / großer Sprung: sofort
  else this.cents+=(raw-this.cents)*0.35;          // ~0,2 s bei 46 ms je Bild
  if(this.tgt!=null&&(this.tgt-tgt)%12!==0){ this.okT=null; this.done=false; }   // andere Note (Oktavsprung zählt nicht)
  this.tgt=tgt; this.si=si; this.hz=f;
  const ac=Math.abs(this.cents), ok=ac<TUNE_OK;
  let done=false;
  if(ac>TUNE_REARM) this.done=false;
  if(ac>TUNE_SLIP) this.okT=null; else if(ok&&this.okT==null) this.okT=t;
  if(ok&&!this.done&&this.okT!=null&&t-this.okT>=TUNE_DONE_T){ this.done=true; done=true; }
  this.out={hz:f, tgt, cents:this.cents, si, live:true, ok, clarity:r.clarity};
  if(done) return Object.assign({}, this.out, {done:true});
  return this.out;
};
