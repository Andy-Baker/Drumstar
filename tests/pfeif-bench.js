// Prüfstand Einpfeifen (#55): synthetische, menschlich ungenaue Aufnahmen (Pfeifen/Summen, Klick-Übersprechen,
// Rauschen, Timing-/Intonationsfehler) durch dieselbe Kette wie js/einpfeifen.js → js/pitch.js. Start: node tests/pfeif-bench.js

const fs=require('fs'), path=require('path');
require('vm').runInThisContext(fs.readFileSync(path.join(__dirname,'../js/pitch.js'),'utf8').replace(/^"use strict";/,''));
let seed=1; const rnd=()=>{ seed=(seed*16807)%2147483647; return seed/2147483647; }, rr=(a,b)=>a+(b-a)*rnd(), gauss=()=>{ let s=0; for(let i=0;i<6;i++) s+=rnd(); return (s-3)/1.4; };
const SR=48000;
// Melodien in Steps (16tel) und MIDI relativ zu C-Dur, Pfeiflage
const SONGS={
  kuckuck:{bars:2, notes:[[0,2,79],[2,6,76],[8,2,79],[10,6,76],[16,4,77],[20,4,76],[24,8,74]]},
  alle:{bars:2, notes:[[0,2,72],[2,2,74],[4,2,76],[6,2,77],[8,4,79],[12,4,79],[16,2,81],[18,2,81],[20,2,81],[22,2,81],[24,8,79]]},
  sprung:{bars:1, notes:[[0,4,72],[4,4,79],[8,2,76],[10,2,84],[12,4,72]]},
};
function render(song, o){
  const sd=60/o.bpm/4, S=song.bars*16, PRE=16*sd+0.3, len=Math.ceil((PRE+S*sd+0.6)*SR), x=new Float32Array(len);
  const lag=o.lat+PRE; // Klang erreicht Mikro so viel später als geplant; Index 0 = PRE Sekunden vor Takt 1
  const notes=song.notes.map((n,i)=>{ const t0=n[0]*sd+gauss()*o.jit+o.bias, next=song.notes[i+1];
    let t1=(n[0]+n[1])*sd+gauss()*o.jit+o.bias-(o.voice==='hum'?rr(.02,.07):rr(.05,.14));
    if(next&&!o.legato) t1=Math.min(t1,next[0]*sd+o.bias-0.04);
    return {t0,t1,m:n[2]+(o.voice==='hum'?-24:0)+gauss()*o.det/100, sc:rr(.3,1.2)}; });
  let ph=0;
  for(const nt of notes){
    const a=Math.round((nt.t0+lag)*SR), b=Math.round((nt.t1+lag)*SR);
    for(let i=Math.max(0,a);i<b&&i<len;i++){ const t=(i-a)/SR, d=(b-i)/SR;
      const env=Math.min(1,t/0.025)*Math.min(1,d/0.03)*o.amp;
      const scoop=-nt.sc*Math.exp(-t/0.05), vib=0.25*Math.sin(2*Math.PI*5.5*t)*Math.min(1,t/0.3);
      const f=440*Math.pow(2,(nt.m+scoop+vib-69)/12); ph+=2*Math.PI*f/SR;
      let s; if(o.voice==='hum'){ s=0; for(let h=1;h<=8;h++) s+=Math.sin(h*ph)/Math.pow(h,1.2)*(h===2||h===3?1.4:1); s*=0.35; }
      else s=Math.sin(ph)+0.05*Math.sin(2*ph);
      x[i]+=env*s;
    }
    if(o.voice==='hum'){ const k=Math.round((nt.t0+lag-0.03)*SR); for(let i=0;i<0.025*SR;i++) if(k+i>=0) x[k+i]+=(rnd()-.5)*o.amp*0.6*(1-i/(0.025*SR)); } // „K“
  }
  const clicks=[]; for(let q=-4;q<(o.click?S/4:0);q++) clicks.push({t:q*4*sd, f:(q%4===0)?1800:1100});
  if(o.bleed) for(const c of clicks){ const t=c.t+lag, a=Math.round(t*SR), f=c.f, g=(f===1800?.5:.3)*o.bleed;
    for(let i=0;i<0.06*SR;i++){ const k=a+i; if(k<0||k>=len) continue; const s=Math.sin(2*Math.PI*f*i/SR)>0?1:-1; x[k]+=g*s*Math.exp(-i/SR/0.0105); }
    if(o.room) for(let i=0;i<0.4*SR;i++){ const k=a+Math.round(0.012*SR)+i; if(k>=len) break; x[k]+=g*o.room*Math.sin(2*Math.PI*f*i/SR+3*Math.sin(i/SR*40))*Math.exp(-i/SR/0.08)*(0.6+0.4*rnd()); } } // Raumhall
  for(let i=0;i<len;i++) x[i]+=(rnd()-.5)*o.noise;           // Raum + Atem
  return {x, sd, S, notes, PRE, clicks};
}
function analyse(r, o){ // wie js/einpfeifen.js: Zeit 0 = Takt 1; Latenz geschätzt (o.latErr daneben) oder aus den Klicks gemessen
  const fr=[]; let prev=null;
  for(let o2=0;o2+1024<=r.x.length;o2+=1024){ const cur=r.x.subarray(o2,o2+1024), ct=o2/SR-r.PRE;
    if(prev){ const w=new Float32Array(2048); w.set(prev.d); w.set(cur,1024); const y=pitchYin(w,SR);
      fr.push({t:prev.t, m:y.m, rms:y.rms}); }
    prev={d:cur, t:ct}; }
  const meas=o.useMeas===false?null:pitchClickLag(r.x, -r.PRE, SR, r.clicks), lat=meas!=null?meas:o.lat+o.latErr;
  fr.forEach(f=>{ f.p=f.t+800/SR-lat; }); pitchGate(fr, r.clicks, lat, 1800/SR);
  const st=[]; for(let i=0;i<=r.S;i++) st.push(i*r.sd);
  const C=[0,2,4,5,7,9,11], center=o.voice==='hum'?52:52;
  const toN=m=>{ let best=null,bd=99; for(let k=Math.floor(m)-6;k<=Math.ceil(m)+6;k++){ if(!C.includes(((k%12)+12)%12)) continue; const d=Math.abs(k-m); if(d<bd){bd=d;best=k;} } return best; };
  const sh=pitchShiftFor(fr,center);
  return {notes:pitchToNotes(fr,{st, grid:1, shift:sh, toN, align:!process.argv.includes('--ohne-ausgleich')}), sh, fr, meas};
}
function score(song, res, sh){ // Ton (ohne Oktave) und Start ±0 Steps
  const want=song.notes.map(n=>({s:n[0],pc:((n[2])%12+12)%12,l:n[1]}));
  let hit=0, pitchOk=0, timeOk=0; const used=new Set();
  for(const w of want){ const c=res.find((r,i)=>!used.has(i)&&Math.abs(r.s-w.s)<=1); if(!c) continue; used.add(res.indexOf(c));
    const pcOk=((c.n%12)+12)%12===w.pc, tOk=c.s===w.s; if(pcOk) pitchOk++; if(tOk) timeOk++; if(pcOk&&tOk) hit++; }
  return {hit, pitchOk, timeOk, want:want.length, extra:res.length-used.size};
}
// Rohdaten aus der App („Rohdaten sichern“): node tests/pfeif-bench.js einpfeifen-….json [-v]
const dumpF=process.argv.find(a=>a.endsWith('.json'));
if(dumpF){
  const D=JSON.parse(fs.readFileSync(dumpF,'utf8')), b=Buffer.from(D.audio,'base64'), i16=new Int16Array(b.buffer,b.byteOffset,b.length>>1);
  const x=new Float32Array(i16.length); for(let i=0;i<x.length;i++) x[i]=i16[i]/32768;
  const sr=D.sr, meas=pitchClickLag(x,D.audio0,sr,D.clicks), lat=meas!=null?meas:D.latEst, fr=[];
  for(let o=1024;o+1024<=x.length;o+=1024){ const t=D.audio0+(o-1024)/sr, y=pitchYin(x.subarray(o-1024,o+1024),sr); fr.push({t, p:t+800/sr-lat, m:y.m, rms:y.rms}); }
  pitchGate(fr,D.clicks,lat,1800/sr);
  const base=33+(D.track.root||0)+(D.track.oct||0), po={st:D.steps, grid:1, shift:pitchShiftFor(fr,base+7), toN:m=>Math.round(m-base), align:true};
  const notes=pitchToNotes(fr,po);
  console.log(`${D.ver} ${D.bpm} BPM ${D.acc}, Latenz geschätzt ${(D.latEst*1000).toFixed(0)} ms, gemessen ${meas==null?'–':(meas*1000).toFixed(0)+' ms'}, Ausgleich ${po.off.toFixed(2)} Steps`);
  console.log('App:  '+D.res.map(e=>e[0]+':'+e[2]).join(' '));
  console.log('Jetzt: '+notes.map(e=>e.s+'+'+e.l+':'+e.n).join(' '));
  if(process.argv.includes('-v')) for(const f of fr) if(f.p>-0.1) console.log((f.p).toFixed(3), f.skip?'skip':f.m==null?'-':f.m.toFixed(2), (20*Math.log10(f.rms+1e-9)).toFixed(0)+'dB');
  process.exit(0);
}
const CASES=[];
for(const song of Object.keys(SONGS)) for(const voice of ['whistle','hum']) for(const click of [0,1]) for(const bpm of [96,120])
  for(const bleed of [0,0.4,1.2]) // 0 = Kopfhörer, sonst Lautsprecher (Klick im Mikro)
  CASES.push({song, voice, click, bpm, bleed, room:bleed?rr(.05,.25):0, jit:.02, bias:rr(-.03,.04), det:30, amp:rr(.04,.25), noise:.012, lat:rr(.06,.25), latErr:gauss()*.06, legato:voice==='hum'&&rnd()<.5});
let tot={hit:0,want:0,extra:0,pitchOk:0,timeOk:0};
const verbose=process.argv.includes('-v');
const old=process.argv.includes('--ohne-messung'); let measOk=0, measN=0;
for(const c of CASES){ if(old) c.useMeas=false; const song=SONGS[c.song], r=render(song,c), a=analyse(r,c), sc=score(song,a.notes,a.sh);
  for(const k in tot) tot[k]+=sc[k];
  if(c.bleed){ measN++; if(a.meas!=null && Math.abs(a.meas-c.lat)<0.012) measOk++; }
  if(verbose||sc.hit<sc.want) console.log(`${c.song.padEnd(8)} ${c.voice.padEnd(7)} klick=${c.click} übersprechen=${c.bleed} ${c.bpm}bpm  ${sc.hit}/${sc.want} (Ton ${sc.pitchOk}, Zeit ${sc.timeOk}) +${sc.extra}  Latenz ${(c.lat*1000).toFixed(0)} gemessen ${a.meas==null?'–':(a.meas*1000).toFixed(0)}`+(verbose?'  '+a.notes.map(n=>n.s+':'+n.n).join(' '):''));
}
console.log(`Latenz aus Klicks gemessen: ${measOk}/${measN} Fälle mit Lautsprecher auf ±12 ms`);
console.log(`GESAMT ${tot.hit}/${tot.want} richtig = ${(100*tot.hit/tot.want).toFixed(0)} %  (Ton ${tot.pitchOk}, Zeit ${tot.timeOk}, zusätzlich ${tot.extra})`);
