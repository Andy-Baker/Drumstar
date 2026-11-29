"use strict";
// =========================================================================
// TONHÖHE (Einpfeifen #55, Mockup docs/mockups/issue-55.html A) — reine Rechnung, ohne DOM und ohne Audio-Knoten.
// pitchYin: Tonhöhe eines Blocks (YIN, 70–3000 Hz). pitchSegments: Rohdaten {p,m,rms} → Notenabschnitte
// (neue Note bei Tonsprung, Pause oder neuem Ansetzen). pitchToNotes: Abschnitte → Noten auf den echten
// Step-Zeiten (Swing zählt), gerundet auf Raster und Tonart, Oktave in die Lage der Spur.
// =========================================================================
const PITCH_MIN_HZ=70, PITCH_MAX_HZ=3000, PITCH_MIN_RMS=0.004, PITCH_MIN_NOTE=0.045;

// x: Block (am besten 2048 Samples), sr: Abtastrate. Ergebnis {m (MIDI, Kommazahl) | null, rms}
function pitchYin(x, sr){
  const ds=sr>32000?2:1, n=Math.floor(x.length/ds), y=new Float32Array(n);
  for(let i=0;i<n;i++){ let s=0; for(let k=0;k<ds;k++) s+=x[i*ds+k]; y[i]=s/ds; }
  const fs=sr/ds, W=Math.min(512,n>>1), tMin=Math.max(2,Math.floor(fs/PITCH_MAX_HZ)), tMax=Math.min(n-W-1,Math.floor(fs/PITCH_MIN_HZ));
  let rms=0; for(let i=0;i<n;i++) rms+=y[i]*y[i]; rms=Math.sqrt(rms/(n||1));
  if(rms<PITCH_MIN_RMS || tMax<=tMin) return {m:null, rms};
  const c=new Float32Array(tMax+2); c[0]=1; let run=0;
  for(let t=1;t<=tMax+1&&t<n-W;t++){ let s=0; for(let j=0;j<W;j++){ const v=y[j]-y[j+t]; s+=v*v; } run+=s; c[t]=run?s*t/run:1; }
  let tau=-1;
  for(let t=tMin;t<=tMax;t++){ if(c[t]<0.15){ while(t+1<=tMax&&c[t+1]<c[t]) t++; tau=t; break; } }
  if(tau<0){ let b=tMin; for(let t=tMin;t<=tMax;t++) if(c[t]<c[b]) b=t; if(c[b]<0.3) tau=b; }
  if(tau<0) return {m:null, rms};
  const a=c[tau-1], b=c[tau], e=c[tau+1], den=a-2*b+e, ft=tau+(den?0.5*(a-e)/den:0);
  return {m:69+12*Math.log2(fs/ft/440), rms};
}
function pitchMed(a){ const b=a.slice().sort((x,y)=>x-y); return b[b.length>>1]; }

// frames [{p (Sekunden), m|null, rms}] zeitlich sortiert → [{t0,t1,ms:[...]}]
function pitchSegments(fr){
  const out=[]; let cur=null, pend=[], gap=0;
  const end=()=>{ if(cur && cur.t1-cur.t0>=PITCH_MIN_NOTE) out.push(cur); cur=null; pend=[]; };
  const neu=f=>({t0:f.p, t1:f.p, ms:[f.m], pk:f.rms, dip:false});
  for(const f of fr){
    if(f.m==null){ gap++; if(gap>2) end(); continue; }
    gap=0;
    if(!cur){ cur=neu(f); continue; }
    const ref=pitchMed(cur.ms.slice(-4));
    if(cur.dip && f.rms>cur.pk*0.6){ end(); cur=neu(f); continue; }  // kurz abgesetzt und neu angesetzt („tü-tü“)
    if(f.rms<cur.pk*0.35) cur.dip=true;
    if(Math.abs(f.m-ref)>0.7){ pend.push(f);                        // Tonsprung erst nach 2 Blöcken glauben
      if(pend.length>=2){ const nf=pend; end(); cur={t0:nf[0].p, t1:nf[nf.length-1].p, ms:nf.map(o=>o.m), pk:Math.max(...nf.map(o=>o.rms)), dip:false}; }
      continue; }
    pend=[]; cur.ms.push(f.m); cur.t1=f.p; if(f.rms>cur.pk) cur.pk=f.rms;
  }
  end(); return out;
}
// Oktaven-Verschiebung (Halbtöne, Vielfaches von 12), damit die Mitte des Gepfiffenen bei center (MIDI) liegt
function pitchShiftFor(frames, center){
  const v=frames.filter(f=>f.m!=null).map(f=>f.m); if(!v.length) return 0;
  return 12*Math.round((center-pitchMed(v))/12);
}
// Zeit → Step als Kommazahl über die echten Step-Zeiten st[0..S] (st[S] = Ende)
function pitchStepPos(t, st){
  const S=st.length-1; if(t<=st[0]) return (t-st[0])/(st[1]-st[0]);
  for(let i=0;i<S;i++) if(t<st[i+1]) return i+(t-st[i])/(st[i+1]-st[i]);
  return S+(t-st[S])/(st[S]-st[S-1]);
}
// o: {st, grid, shift, toN(midi) → Note der Spur oder null}. Ergebnis [{s,l,n}] ohne Überlappung, Steps 0..S
function pitchToNotes(frames, o){
  const st=o.st, S=st.length-1, g=o.grid||1, out=[];
  for(const seg of pitchSegments(frames)){
    let s=Math.round(pitchStepPos(seg.t0,st)/g)*g, e=Math.round(pitchStepPos(seg.t1+0.03,st)/g)*g;
    if(e<=s) e=s+g; if(s<0) s=0; if(s>=S) continue; e=Math.min(e,S); if(e<=s) continue;
    const n=o.toN(pitchMed(seg.ms)+(o.shift||0)); if(n==null) continue;
    const prev=out[out.length-1];
    if(prev && prev.s===s){ if(e-s>prev.l){ prev.l=e-s; prev.n=n; } continue; }
    if(prev && prev.s+prev.l>s) prev.l=s-prev.s;
    out.push({s, l:e-s, n});
  }
  for(let i=0;i+1<out.length;i++){ const gp=out[i+1].s-(out[i].s+out[i].l); if(gp>0&&gp<=g) out[i].l+=gp; } // gepfiffen ist nie ganz legato
  return out;
}
