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

// frames [{p (Sekunden), m|null, rms, skip?}] zeitlich sortiert → [{t0,t1,ms:[...]}]
// skip = Block vom Klick überdeckt: zählt weder als Ton noch als Pause; beginnt direkt danach ein Ton, gilt der Klick als Anfang
function pitchSegments(fr){
  const out=[]; let cur=null, pend=[], gap=0, sk=null, psk=null, last=0;
  const end=()=>{ if(cur && cur.t1-cur.t0>=PITCH_MIN_NOTE) out.push(cur); cur=null; pend=[]; };
  const neu=f=>({t0:(sk!=null&&f.p-sk<0.15)?sk:f.p, t1:f.p, ms:[f.m], pk:f.rms, dip:false});
  for(const f of fr){
    if(f.skip){ if(sk==null) sk=f.p; continue; }
    if(f.m==null){ sk=null; gap++; if(cur && f.rms<cur.pk*0.5) cur.dip=true; if(gap>2) end(); continue; }
    if(cur && sk!=null && last<f.rms*0.5) cur.dip=true;       // vor dem Klick leiser als danach = neu angesetzt
    gap=0; last=f.rms;
    if(!cur){ cur=neu(f); sk=null; continue; }
    const ref=pitchMed(cur.ms.slice(-4));
    if(cur.dip && f.rms>cur.pk*0.6){ end(); cur=neu(f); sk=null; continue; }  // kurz abgesetzt und neu angesetzt („tü-tü“)
    if(f.rms<cur.pk*0.35) cur.dip=true;
    if(Math.abs(f.m-ref)>0.7){ if(!pend.length) psk=sk; pend.push(f); sk=null;   // Tonsprung erst nach 2 Blöcken glauben
      if(pend.length>=2){ const nf=pend, t0=(psk!=null&&nf[0].p-psk<0.15)?psk:nf[0].p; end(); cur={t0, t1:nf[nf.length-1].p, ms:nf.map(o=>o.m), pk:Math.max(...nf.map(o=>o.rms)), dip:false}; }
      continue; }
    pend=[]; cur.ms.push(f.m); cur.t1=f.p; if(f.rms>cur.pk) cur.pk=f.rms; sk=null;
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
// Gleichbleibender Versatz aller Einsätze gegen das Achtel-Raster (Latenz daneben, früh/spät gesungen), in Steps.
// Nur kleine Versätze (0,2–0,6 Step) und nur, wenn die Einsätze sich einig sind — durchgehend synkopiert bleibt, wie es ist.
function pitchAlign(pos){
  if(pos.length<3) return 0; let c=0, s=0;
  for(const p of pos){ const a=Math.PI*p; c+=Math.cos(a); s+=Math.sin(a); }   // Periode 2 Steps
  const R=Math.hypot(c,s)/pos.length, off=Math.atan2(s,c)/Math.PI;
  return (R>0.6 && Math.abs(off)>=0.2 && Math.abs(off)<=0.6) ? off : 0;
}
// o.align: Versatz automatisch ausgleichen (Ergebnis in o.off)
function pitchToNotes(frames, o){
  const st=o.st, S=st.length-1, g=o.grid||1, out=[], segs=pitchSegments(frames);
  const off=o.align ? pitchAlign(segs.map(sg=>pitchStepPos(sg.t0,st))) : 0; o.off=off;
  for(const seg of segs){
    let s=Math.round((pitchStepPos(seg.t0,st)-off)/g)*g, e=Math.round((pitchStepPos(seg.t1+0.03,st)-off)/g)*g;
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

// Echte Verzögerung Lautsprecher → Mikro aus den Klicks, die das Mikro hört (Vorzähler ohne Kopfhörer).
// x: Aufnahme ab Kontext-Zeit x0, clicks [{t (geplant), f (Hz)}]. Ergebnis Sekunden oder null (zu unsicher, z. B. Kopfhörer).
function pitchClickLag(x, x0, sr, clicks){
  const N=256, hop=48, lags=[];
  const pw=(i,f)=>{ const w=2*Math.cos(2*Math.PI*f/sr); let a=0,b=0; for(let k=0;k<N;k++){ const c=x[i+k]+w*a-b; b=a; a=c; } return (a*a+b*b-w*a*b)/(N*N); };
  for(const c of clicks){
    const i0=Math.round((c.t-x0)*sr); if(i0-2400<0 || i0+0.6*sr+N>x.length) continue;
    const base=[]; for(let i=i0-2400;i<i0-N;i+=hop) base.push(pw(i,c.f));
    const b=pitchMed(base), thr=Math.max(b*30, 1e-6);
    let hitI=-1, top=0; for(let i=i0;i<i0+0.6*sr;i+=hop){ const v=pw(i,c.f); if(v>top) top=v; if(hitI<0 && v>thr) hitI=i; }
    if(hitI<0 || top<b*100) continue;
    let j=hitI; while(j>hitI-hop && j>i0 && pw(j-8,c.f)>thr) j-=8; // genauer zurückgehen
    lags.push((j+N*0.5)/sr+x0-c.t);
  }
  if(lags.length<3) return null;
  const m=pitchMed(lags), near=lags.filter(l=>Math.abs(l-m)<0.012);
  if(near.length<3 || m<0.003 || m>0.6) return null;
  return near.reduce((a,b)=>a+b,0)/near.length;
}
// Blöcke, in die ein Klick hineinklingt, als skip markieren (fr[i].t = Fensteranfang, win = Fensterlänge in s)
function pitchGate(fr, clicks, lag, win){
  for(const f of fr){ f.skip=false; for(const c of clicks){ const a=c.t+lag-0.005, b=c.t+lag+0.07; if(f.t<b && f.t+win>a){ f.skip=true; break; }
    // Nachhall im Raum: Ton des Klicks (Grundton, 3. Harmonische) noch eine Weile danach
    if(f.m!=null && f.t>=a && f.t<c.t+lag+0.3){ const cm=69+12*Math.log2(c.f/440); if(Math.abs(f.m-cm)<0.6 || Math.abs(f.m-cm-19.02)<0.6){ f.skip=true; break; } } } }
  return fr;
}
