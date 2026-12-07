// Prüfstand Bestätigungston Stimmgerät (#97): Wann meldet TunerState „Saite passt“ (done)?
// Gleiche synthetische Saiten wie tests/tuner-bench.js. Prüft:
//  - falsch: Ton kommt, obwohl die Saite in Wahrheit > 6 Cent daneben liegt
//  - doppelt: mehr als ein Ton pro Anschlag
//  - verpasst: Saite liegt ≥ 1 s am Stück innerhalb ±3 Cent (hörbar), aber kein Ton
//  - Nachanschlag: dieselbe gestimmte Saite zweimal angeschlagen → zwei Töne
// Start: node tests/tuner-bing.js   (Exit-Code 1 bei Fehlern)
const B=require('./tuner-bench.js');
const SR=48000, HOP=2205, BUFN=8192;

// drop: Anteil Bilder, in denen die Messung aussetzt (echte Mikros: Raum, Schaben, Griffgeräusche)
let DROP=0, dseed=3; const drnd=()=>{ dseed=(dseed*16807)%2147483647; return dseed/2147483647; };
function bings(x){
  const T=new TunerState(DROP? (b,sr,o)=>{ const r=tunerPitch(b,sr,o); return drnd()<DROP? Object.assign({},r,{hz:null}) : r; } : undefined), out=[];
  for(let e=BUFN; e<=x.length; e+=HOP){ const r=T.step(x.subarray(e-BUFN,e), SR, e/SR, {ref:440}); if(r&&r.done) out.push({e, r}); }
  return out;
}
const tc=(c,e)=>{ const k=e-1-c.at; return k>=0&&k<c.truth.length? c.truth[k] : null; };
const ct=(f,m)=>(69+12*Math.log2(f/440)-m)*100;

for(const D of [0,0.25]){ DROP=D; dseed=3;
let n=0, fals=0, dbl=0, miss=0, want=0, got=0; const bad=[];
for(const c of B.allCases()){
  n++;
  const m=[40,45,50,55,59,64][c.si], b=bings(c.x);
  for(const x of b){ const f=tc(c,x.e); const d=f? Math.abs(ct(f, x.r.tgt)) : 99; if(d>6){ fals++; bad.push(`falsch ${c.mic} S${c.si+1} ${c.kind} ${d.toFixed(1)}ct`); } }
  if(b.length>1){ dbl++; bad.push(`doppelt ${c.mic} S${c.si+1} ${c.kind} ×${b.length}`); }
  // hörbar im Ton? (≥ 1 s am Stück innerhalb ±3 Cent, Signal über dem Rauschen)
  let run=0, best=0;
  for(let e=BUFN; e<=c.x.length; e+=HOP){
    const f=tc(c,e); let ps=0,pn=0; for(let i=e-4096;i<e;i++){ ps+=c.clean[i]*c.clean[i]; pn+=c.nz[i]*c.nz[i]; }
    const ok=f&&e-c.at>0.15*SR&&10*Math.log10(ps/(pn||1e-12))>10&&Math.abs(ct(f,m))<3;
    run=ok?run+HOP/SR:0; best=Math.max(best,run);
  }
  if(best>=1){ want++; if(b.length) got++; else { miss++; bad.push(`verpasst ${c.mic} S${c.si+1} ${c.kind}`); } }
}
// Nachanschlag: gestimmte Saite, 2,5 s später nochmal angeschlagen
let re=0, reN=0;
for(let si=0; si<6; si++) for(const mic of Object.keys(B.MICS)){
  B.setSeed(100+si); const a=B.makeCase(si,mic,'stimmt'); const b=B.makeCase(si,mic,'stimmt');
  const off=Math.round(2.5*SR), x=new Float32Array(off+b.x.length); x.set(a.x); for(let i=0;i<b.x.length;i++) x[off+i]+=b.x[i];  // erste klingt weiter
  reN++; const k=bings(x).length; if(k===2) re++; else bad.push(`Nachanschlag ${mic} S${si+1}: ${k} Töne`);
}
console.log(`Aussetzer ${D*100} %: Fälle ${n} · Ton erwartet ${want}, gekommen ${got} · falsch ${fals} · doppelt ${dbl} · verpasst ${miss} · Nachanschlag ${re}/${reN}`);
if(bad.length) console.log(bad.slice(0,30).join('\n'));
if(fals>0 || dbl>0 || miss>Math.ceil(want*0.1) || re<reN-(D?Math.ceil(reN*0.1):0)) process.exitCode=1;   // mit Aussetzern darf mal einer fehlen
}
