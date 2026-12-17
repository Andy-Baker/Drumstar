"use strict";
// =========================================================================
// AKKORDFOLGEN (#109, Mockup docs/mockups/issue-109.html B) — Daten und Rechnen ohne DOM; Oberfläche in js/harmony.js.
// Folge = harmony.seq = {span, c:[{s,l,o,t}]}: s/l = Start/Länge in Steps, o = Halbtöne über dem Grundton der Tonart, t = Akkordtyp.
// harmony.chords (was gespielt wird) = die Folge, über die Beat-Länge wiederholt (hmLayout). Die Folge kennt auch Akkorde, die in
// einen kurzen Beat nicht passen: Verlängern zeigt sie wieder. Werden Akkorde einzeln bearbeitet, leitet hmSync die Folge neu ab.
// Eigene Folgen: Store "beats" als {id, kind:'hm', name, scale, seq, savedAt} (beatAll filtert sie raus, Backup nimmt sie mit).
// =========================================================================
const hmMod=(a,n)=>((a%n)+n)%n;
// Vorlagen: Halbtöne ab Grundton + Akkordtyp (siehe HM_TYPES), Anzeige der Stufen rechnet hmRns
const HM_PROGS=(T=>{ const out={}; for(const k in T) out[k]=T[k].map(z=>z.split(' ').map(x=>{ const [o,t]=x.split(':'); return [+o,t||'']; })); return out; })({
  minor:['0:m 8 3 10','0:m 10 8 10','0:m 5:m 10 3','0:m 8 10 0:m','0:m 3 10 8','0:m 7:m 8 5:m','8 10 0:m 0:m','0:m 10','0:m 5:m 7:m 0:m',
    '0:m 10 8 7','0:m 5:m 8 7','0:m 5','0:m 1'],
  major:['0 7 9:m 5','9:m 5 0 7','0 5 7 5','0 9:m 5 7','0 4:m 5 7','5 7 4:m 9:m','2:m7 7:7 0:maj7 9:m7','0 10 5 0','0 5']
});
const HM_DIA={major:['','m','m','','','m','dim'], minor:['m','dim','','m','m','','']}; // Dreiklänge auf den sieben Stufen
const HM_STUFEN={minor:['I','♭II','II','III','♮III','IV','♯IV','V','VI','♯VI','VII','♯VII'], major:['I','♭II','II','♭III','III','IV','♯IV','V','♭VI','VI','♭VII','VII']};
const hmIsMin=t=>/^m(?!aj)|^dim/.test(t);
function hmRn(o,t,scale){ const n=HM_STUFEN[scale][o]; return (hmIsMin(t)?n.toLowerCase():n)+(t==='dim'?'°':t==='madd9'?'add9':t.replace(/^m(?!aj)/,'')); }
const hmRns=(q,scale)=>q.c.map(c=>hmRn(c.o,c.t,scale)).join('–');
const hmSig=q=>q?q.c.map(c=>c.o+':'+c.t).join(' '):'';
const hmSeqTpl=(p,l)=>({span:p.length*l, c:p.map((x,i)=>({s:i*l,l,o:x[0],t:x[1]}))});
// Folge → Akkorde über L Steps
function hmLayout(q,root,L){
  const out=[]; if(!q || !q.c.length) return out;
  for(let k=0;k*q.span<L;k++) q.c.forEach(c=>{ const s=k*q.span+c.s; if(s<L) out.push({step:s,len:Math.min(c.l,L-s),root:hmMod(root+c.o,12),type:c.t}); });
  return out;
}
// Akkorde → Folge (kürzeste Wiederholung)
function hmDerive(chords,root,L){
  const cs=chords.filter(c=>c.step<L).slice().sort((a,b)=>a.step-b.step); if(!cs.length) return null;
  for(let span=8;span<=L;span*=2){
    if(span<L && L%span) continue;
    const q={span, c:cs.filter(c=>c.step<span).map(c=>({s:c.step,l:Math.min(c.len,L-c.step),o:hmMod(c.root-root,12),t:c.type}))};
    if(q.c.every(c=>c.s+c.l<=span) && hmSame(hmLayout(q,root,L),cs,L)) return q;
  }
  return {span:L, c:cs.map(c=>({s:c.step,l:Math.min(c.len,L-c.step),o:hmMod(c.root-root,12),t:c.type}))};
}
function hmSame(a,b,L){ return a.length===b.length && a.every((c,i)=>{ const d=b[i]; return c.step===d.step && Math.min(c.len,L-c.step)===Math.min(d.len,L-d.step) && c.root===d.root && c.type===d.type; }); }
// Alle Akkorde gleich lang und lückenlos → diese Länge, sonst 0
function hmUni(q){ if(!q || !q.c.length) return 0; const l=q.c[0].l; return q.span===l*q.c.length && q.c.every((c,i)=>c.l===l && c.s===i*l) ? l : 0; }
const hmRelay=(q,l)=>({span:q.c.length*l, c:q.c.map((c,i)=>({s:i*l,l,o:c.o,t:c.t}))});
function hmSanSeq(q){
  if(!q || !Array.isArray(q.c) || !q.c.length || q.c.length>64 || !(q.span>=1 && q.span<=2048)) return null;
  const c=q.c.map(x=>({s:Math.round(+x.s), l:Math.round(+x.l), o:hmMod(Math.round(+x.o),12), t:hmType(x.t).id}));
  return c.every(x=>x.s>=0 && x.l>=1 && x.s+x.l<=q.span && Number.isFinite(x.o)) ? {span:Math.round(q.span), c} : null;
}
// ---- Folge des Beats ----
// Passt harmony.seq nicht mehr zu den Akkorden (einzeln bearbeitet, altes Pattern), neu ableiten
function hmSync(){
  if(!harmony.seq || !hmSame(hmLayout(harmony.seq,harmony.key.root,PATTERN_LENGTH),hmSorted(),PATTERN_LENGTH)) harmony.seq=hmDerive(harmony.chords,harmony.key.root,PATTERN_LENGTH);
  return harmony.seq;
}
function hmPut(q){ harmony.seq=q?JSON.parse(JSON.stringify(q)):null; harmony.chords=hmLayout(harmony.seq,harmony.key.root,PATTERN_LENGTH); }
const hmRate=()=>hmUni(hmSync()) || (PATTERN_LENGTH>=32 ? 16 : 8); // Wechsel; ohne einheitliche Länge: 1 Takt, bei nur einem Takt ½
function hmSetRate(l){ const q=hmSync(); if(q) hmPut(hmRelay(q,l)); }
function hmSetRoot(r){ const q=hmSync(); harmony.key.root=r; hmPut(q); } // Folge wandert mit
// Dur/Moll: Vorlagen wechseln zur ersten Vorlage der anderen Tonleiter, eigene Akkorde bleiben
function hmSetScale(sc){
  const q=hmSync(), l=hmRate(), tpl=!q || HM_PROGS[harmony.key.scale].some(p=>hmSig(hmSeqTpl(p,l))===hmSig(q));
  harmony.key.scale=sc; if(tpl) hmPut(hmSeqTpl(HM_PROGS[sc][0],l));
}
// ---- Eigene Folgen ----
let HM_OWN=null;
async function hmOwnAll(){
  if(HM_OWN) return HM_OWN;
  const db=await idbOpen(), out=[];
  await new Promise((res,rej)=>{ const q=db.transaction(IDB_BEATS,'readonly').objectStore(IDB_BEATS).openCursor(); q.onsuccess=e=>{ const c=e.target.result; if(c){ const v=c.value; if(v && v.kind==='hm'){ const s=hmSanSeq(v.seq); if(s) out.push(Object.assign({},v,{seq:s, scale:v.scale==='major'?'major':'minor'})); } c.continue(); } else res(); }; q.onerror=()=>rej(q.error); });
  return HM_OWN=out.sort((a,b)=>b.savedAt-a.savedAt);
}
async function hmOwnPut(o){ await beatPut(o); HM_OWN=null; }
async function hmOwnDel(id){ await beatDelete(id); HM_OWN=null; }
const hmOwnNew=(name,scale,seq)=>({id:genId(), kind:'hm', name, scale, seq:JSON.parse(JSON.stringify(seq)), savedAt:Date.now()});
// ---- Rhythmus für Akkorde (#110, Mockup docs/mockups/issue-110.html B) ----
// Muster je Takt, Einträge [Step, Länge, Stärke] (Stärke 1 = Akzent): c = Akkord, b = Bass (nur Spielweise „Akkord + Bass“, 'hold' = liegt durch);
// wechsel = Bass und Akkord im Wechsel, ohne Bass sinnlos. Ab Akkordwechsel gilt der neue Akkord, das Muster läuft im Takt weiter.
const HM_RHY=(()=>{ const on=(a,l,v)=>a.map((s,i)=>[s,l,v[i%v.length]]), O=[2,6,10,14]; return [
  {id:'hold', n:'Gehalten', c:'hold', b:'hold', t:'liegt bis zum nächsten Akkord'},
  {id:'off', n:'Offbeat', c:on(O,1,[.85]), b:'hold', t:'zwischen den Schlägen'},
  {id:'alt', n:'Bass · Offbeat', wechsel:1, c:on(O,1,[.8]), b:on([0,4,8,12],2,[1,.85]), t:'im Wechsel'},
  {id:'bal', n:'Bass · Akkord', wechsel:1, c:on([4,12],3,[.75]), b:on([0,8],4,[1,.85]), t:'im Wechsel, ruhig'},
  {id:'stab', n:'Stabs', c:on([0,3,6,8,11,14],1,[1,.8,.8]), b:on([0,8],6,[1,.85]), t:'3 + 3 + 2'},
  {id:'sync', n:'House-Piano', c:on([0,3,6,10,13],2,[1,.8,.85,.85,.75]), b:on([0,6,10],3,[1,.8,.8]), t:'synkopiert'},
  {id:'eig', n:'Achtel', c:on([0,2,4,6,8,10,12,14],1,[.9,.55,.7,.55]), b:on([0,8],7,[1,.85]), t:'treibend'},
  {id:'skank', n:'Reggae', c:on([4,12],1,[.9]), b:on([0,6,10],3,[1,.8,.85]), t:'auf 2 und 4'}
]; })();
const hmRhyFor=mode=>HM_RHY.filter(r=>mode==='chordbass' || !r.wechsel);
const hmRhyOf=h=>hmRhyFor(h.mode).find(r=>r.id===h.rhy) || (h.rhy==='alt' || h.rhy==='bal' ? HM_RHY[1] : HM_RHY[0]);
// Treffer eines Musters zwischen den Steps a und e: f(step, länge, stärke)
function hmRhyRun(P,a,e,f){
  if(P==='hold') return f(a,e-a,.85);
  for(let b=Math.floor(a/16)*16;b<e;b+=16) P.forEach(([s,l,v])=>{ if(b+s>=a && b+s<e) f(b+s,Math.min(l,e-b-s),v); });
}
