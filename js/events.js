"use strict";
// =========================================================================
// ARRANGEMENT (Beta, Schritt a) — Clips pro Spur statt eines gemeinsamen Patterns.
// arr.clips[trackId] = [{start, bars, steps[], notes[], slides[]}] (start/bars in Takten à 16 Steps; Clip = KOPIE der Spurdaten).
// Aus (Standard): Verhalten exakt wie bisher. An: Sequenzlänge = arr.bars*16, jede Spur liest ihre Clips.
// drumSrc() ist die EINZIGE Stelle, die Step-Daten der Drum-Spuren für Wiedergabe UND Export liefert (Melodiespuren: evCtx).
// =========================================================================
const arr={enabled:false, bars:8, clips:{}, secs:[], loop:null};
// #103: Länge automatisch (arrFit) bis ARR_MAX Takte; secs = Abschnitte [{n,b}] lückenlos ab Takt 0; loop = [von,bis) in Takten.
// enabled folgt dem Tab (Song-Tab = Song, Pattern-Tab = Pattern), gewechselt wird nur im Stillstand (arrModeWant).
const ARR_MAX=256;
let editClip=null; // Clip im Editor: dann spielen/exportieren Wiedergabe und Export das Arbeits-Pattern (Vorschau)
function arrOn(){ return arr.enabled && !editClip; }
// =========================================================================
// MELODIE-INSTRUMENTE (#24) — alles, was Acid, Cosmic, Keys und Sampler unterscheidet, steht NUR hier.
// trInst(tr) = Eintrag der Spur (null bei Drums/Perc). Schlüssel = Instrument; heute gleich der Spur-ID,
// mit #13 (mehrere Spuren gleichen Typs) setzt die Spur tr.inst und behält eine eigene ID.
//   name     Anzeige (Noteneditor, Klang-Sheet, Übersicht)   grp   Übersichts-Gruppe
//   poly     Akkorde, keine Slides                          oct   Oktavlage der Namen/Töne (Halbtöne)
//   trigger  Wiedergabe einer Note (time,tr,semis,vel,lenSteps,modPos,chordN); fehlt = Acid-Stimme in triggerArpStep
//   live     Live-Spiel im Noteneditor (tr,n,vel,legato) → Handle mit rel() bzw. null (einstimmig, liveAcidOff)
//   fields   eigene Klang-Felder mit Standard (werden gespeichert/geladen)   undo  Felder im Schritt-Rückgängig
//   sounds   Auswahl an Klängen (Kit-Taste, Klang-Sheet), Wert in tr.sound   knobs Zusatzregler [Label, Feld]
//   xy/accent  XY-Pad bzw. Accent-Regler im Klang-Sheet      arpStyle/bass  Harmonie-Standard
// Funktionen in Pfeilen, weil sie in späteren Dateien stehen (Aufruf erst zur Laufzeit).
// =========================================================================
// Abweichungen der Plugin-Spuren (synD): {Parameter-ID: Zahl} oder null
const SYN_DVALID=v=>v===null || (typeof v==='object' && !Array.isArray(v) && Object.keys(v).every(k=>/^\d+$/.test(k) && +k<10000 && typeof v[k]==='number' && isFinite(v[k])));
const INSTR={
  arp:   {name:'ACID',   grp:'acid',   poly:false, oct:0,  cls:'',    xy:true, accent:true, arpStyle:'classic', bass:'roll',
          live:(tr,n,v,lg)=>{ liveAcidOn(tr,n,v,lg); return null; }, fields:{}, undo:[]},
  cosmic:{name:'COSMIC', grp:'cosmic', poly:true,  oct:24, cls:'cos', arpStyle:'cosmic', bass:'hold',
          trigger:(t,tr,n,v,l,m,c)=>triggerCosmicArpStep(t,tr,n,v,m,l,c), live:(tr,n,v)=>liveCosmicOn(tr,n,v),
          fields:{cosmicWidth:0.62, cosmicMotion:0.46, cosmicWarmth:0.22, cosmicAir:0.18}, undo:['cosmicWidth','cosmicMotion','cosmicWarmth','cosmicAir'],
          knobs:[['Width','cosmicWidth'],['Motion','cosmicMotion'],['Warmth','cosmicWarmth'],['Air','cosmicAir']]},
  piano: {name:'KEYS',   grp:'piano',  poly:true,  oct:12, cls:'pno', arpStyle:'classic', bass:'hold',
          trigger:(t,tr,n,v,l)=>triggerPianoStep(t,tr,n,v,l), live:(tr,n,v)=>livePianoOn(tr,n,v),
          fields:{sound:'piano', tremolo:0}, undo:[], sounds:()=>KEY_SOUNDS},
  // Sampler (#8, js/sampler.js): Sample über die Klaviatur, mehrstimmig. extra = keine Spur ab Werk (nur über „Spur hinzufügen“),
  // tplOf = Vorlage aus einem anderen Instrument abgeleitet (tracks.js), klang = eigener Reiter Sound, sub = Zusatz zum Namen
  sampler:{name:'SAMPLER', grp:'sampler', poly:true, oct:12, cls:'smp', arpStyle:'classic', bass:'hold', extra:true, desc:'Sample auf Tasten',
          trigger:(t,tr,n,v,l)=>samplerVoice(tr,t,n,v,Math.max(0.08,stepDuration()*(l||1)*0.96)),
          live:(tr,n,v)=>samplerVoice(tr,audioCtx.currentTime+0.005,n,v,null)||{rel(){}},
          // Tastenbelegung (#76): smpArt 'keys' = jede Taste ihr eigenes Sample, smpKeys {Note: Sample-Schlüssel wie tr.smp}; tr.smp bleibt für „Ein Sample“.
          // smpKeys wird nie verändert, nur ersetzt (smpKeySet …), damit kopierte Spuren sich nichts teilen.
          fields:{smp:'str', smpAtk:0.005, smpRel:0.4, smpArt:'', smpKeys:null}, undo:[],
          valid:{smp:v=>typeof v==='string' && v.length>0, smpArt:v=>v===''||v==='keys',
            smpKeys:v=>typeof v==='object' && !Array.isArray(v) && Object.keys(v).every(k=>/^-?\d+$/.test(k) && typeof v[k]==='string' && v[k].length>0)},
          keyMap:tr=>smpIsKeys(tr) ? (tr.smpKeys||{}) : null, keyInfo:(tr,n)=>smpKeyInfo(tr,n),
          klang:(tr,box,grp)=>samplerKlang(tr,box,grp), sub:tr=>samplerSub(tr),
          tplOf:{base:'piano', del:['sound','tremolo'], set:{name:'SAMPLER', short:'SMP', color:'#8be86a', vol:0.85, reverbAmount:0.12, delaySend:0}}},
  // SYNTH (#67): Plugin Oxo Synth2 über den eigenen WebCLAP-Host (js/wclap.js, js/synth.js, Oberfläche js/synth-ui.js).
  // synP = Preset-Nummer, synD = {Parameter-ID: Wert} nur Abweichungen vom Preset (nur ersetzen, nie ändern).
  synth:{name:'SYNTH', grp:'synth', poly:true, oct:12, cls:'syn', arpStyle:'classic', bass:'hold', extra:true, desc:'Plugin · Oxo Synth2', plug:'oxo',
          trigger:(t,tr,n,v,l,m,c,h)=>synNote(tr,t,n,v,l,h), live:(tr,n,v)=>synLive(tr,n,v),
          fields:{synP:1, synD:null}, undo:[],
          valid:{synP:v=>Number.isInteger(v) && v>=0 && v<10000,
            synD:SYN_DVALID},
          klang:(tr,box,grp)=>synKlang(tr,box,grp), sub:tr=>synSub(tr),
          tplOf:{base:'piano', del:['sound','tremolo'], set:{name:'SYNTH', short:'SYN', color:'#ff7eb6', vol:0.85, reverbAmount:0.1, delaySend:0}}},
  // PICOH-101 (#93): SH-101-Nachbau als Plugin, einstimmig. Gleiche Engine wie SYNTH (plug = Eintrag in SYN_PLUG), eigene Presets plugins/picoh-101/presets.json.
  picoh:{name:'PICOH', grp:'picoh', poly:false, oct:12, cls:'syn', arpStyle:'classic', bass:'hold', extra:true, desc:'Plugin · SH-101-Nachbau', plug:'picoh',
          trigger:(t,tr,n,v,l,m,c,h)=>synNote(tr,t,n,v,l,h), live:(tr,n,v)=>synLive(tr,n,v),
          fields:{synP:1, synD:null}, undo:[],
          valid:{synP:v=>Number.isInteger(v) && v>=0 && v<10000, synD:SYN_DVALID},
          klang:(tr,box,grp)=>synKlang(tr,box,grp), sub:tr=>synSub(tr),
          tplOf:{base:'piano', del:['sound','tremolo'], set:{name:'PICOH', short:'101', color:'#ff7eb6', vol:0.85, reverbAmount:0.08, delaySend:0}}},
};
function trInst(tr){ return (tr && INSTR[tr.inst||tr.id]) || null; }
// Eigene Felder des Instruments: speichern (nur gesetzte), laden (fehlend/ungültig → Standard)
function instSave(tr){ const I=trInst(tr), o={}; if(I) for(const k in I.fields) if(tr[k]!==undefined) o[k]=tr[k]; return o; }
function instLoad(tr,sv){ const I=trInst(tr); if(!I) return;
  for(const k in I.fields){ let v=sv?sv[k]:null; if(k==='sound' && I.sounds && !I.sounds()[v]) v=null; if(v!=null && I.valid && I.valid[k] && !I.valid[k](v)) v=null; tr[k]=v!=null?v:I.fields[k]; } }
// Gewählter Klang eines Instruments mit Klang-Auswahl (Keys); Ersatz = Standardklang
function instSound(tr){ const I=trInst(tr), S=I&&I.sounds&&I.sounds(); return S ? (S[tr.sound]||S[I.fields.sound]) : null; }
// Zusatz zum Spurnamen (Noteneditor-Kopf, Spur-Menü): gewählter Klang (Keys) bzw. eigener Text des Instruments (Sampler: Sample-Name)
// Tastenbelegung (#76): Instrument mit eigenem Sample je Taste → {Note: …} bzw. null; Info je Taste {tag, name, key, state}
function trKeyMap(tr){ const I=tr && trInst(tr); return I && I.keyMap ? I.keyMap(tr) : null; }
function trKeyInfo(tr,n){ const I=tr && trInst(tr); return I && I.keyInfo ? I.keyInfo(tr,n) : null; }
function instSub(tr){ const I=trInst(tr); if(!I) return ''; if(I.sub) return I.sub(tr)||''; const s=instSound(tr); return s ? s.name : ''; }
// Übersichts-Gruppen: jede Gruppe ist eine Zeile in der Song-Übersicht; Clips liegen weiterhin pro Stimme/Spur.
// Melodiespuren sind frei (#13): ARR_GROUPS wird aus TRACKS neu gebaut (arrGroupsBuild), ARR_GROUPS_BASE = Werksaufbau
// (z. B. zum Aufteilen alter Gesamt-Beats). Gruppen-ID einer Melodiespur: Original-Spur (id = Instrument) → INSTR.grp
// (acid/cosmic/piano, wie Beat-Reiter und alte Stände), weitere Spuren → ihre Spur-ID.
const ARR_GROUPS_BASE=[
  ...DRUM_TRACKS.map(d=>({id:d.id, label:d.name, ids:d.rows})),
  ...Object.keys(INSTR).map(k=>({id:INSTR[k].grp, label:INSTR[k].name, ids:[k]})),
];
const ARR_GROUPS=ARR_GROUPS_BASE.map(g=>Object.assign({},g));
const MEL_MAX=7; // Melodiespuren gesamt (3 ab Werk + 4 zusätzliche; Handy-Last)
function trInstKey(tr){ return tr.inst||tr.id; }
function trGrpId(tr){ return tr.id===trInstKey(tr) ? INSTR[tr.id].grp : tr.id; }
function trTitle(tr){ const I=trInst(tr); return tr.label || (I ? I.name : tr.name); } // Anzeigename (Spur-Menü, Song, Noteneditor)
function instByGrp(g){ return Object.keys(INSTR).find(k=>INSTR[k].grp===g)||null; } // Beat-Reiter → Instrument
function arrGroupsBuild(){
  const mel=TRACKS.filter(t=>trInst(t)).map(t=>({id:trGrpId(t), label:trTitle(t), ids:[t.id]}));
  const base=ARR_GROUPS_BASE.filter(g=>!instByGrp(g.id)), drum=[];
  base.filter(g=>dtById(g.id)).forEach(g=>{ drum.push(g); DRUM_TRACKS.filter(d=>d.id!==g.id && d.kind===dtById(g.id).kind).forEach(d=>drum.push({id:d.id, label:d.name, ids:d.rows})); }); // #70: weitere Drum-Spuren hinter ihre Art
  ARR_GROUPS.length=0; ARR_GROUPS.push(...drum, ...base.filter(g=>!dtById(g.id)), ...mel);
  if(typeof TR_UI!=='undefined') TRACKS.forEach((t,i)=>{ const r=TR_UI.get(t.id); if(r && r.ovRow) r.ovRow.dataset.idx=i; }); // Zeilen-Index = Platz in TRACKS
}
// Spur einer Gruppe, deren Instrument eine Klang-Auswahl hat (Kit-Taste zeigt dann die Klänge), sonst null
function grpSoundTr(gid){ const g=ARR_GROUPS.find(x=>x.id===gid), tr=g && TRACKS.find(t=>g.ids.indexOf(t.id)>=0), I=trInst(tr); return I && I.sounds ? tr : null; }
// Polyphone Melodiespuren (Akkorde, keine Slides). trOct = Oktavlage der Namen/Töne
function isPoly(tr){ const I=trInst(tr); return !!(I && I.poly); }
function trOct(tr){ const I=trInst(tr); return I ? I.oct : 0; }
function seqLength(){ return arrOn() ? arr.bars*16 : PATTERN_LENGTH; }
// =========================================================================
// RASTER der Drum-/Perc-Spuren (#81): Felder je Schlag, gilt für den ganzen Beat. 4 = 16tel · 6 = 16tel-Triolen · 5 = Quintolen.
// Die Takt-Uhr bleibt auf 16tel-Steps (Scheduler, Song, Metronom, Melodiespuren); ein Feld liegt auf dem Step, in dem es
// beginnt, mit festem Versatz (GRID_HITS[g][Step im Schlag] = [{k: Feld im Schlag, off: Versatz in Steps}]).
// tr.steps/notes/slides der Drum-Spuren haben damit trCells(tr) Werte (bei 4 = PATTERN_LENGTH). Song-Clips tragen ihr
// Raster selbst (c.g, fehlt = 4). Swing gilt nur im geraden Raster.
// =========================================================================
let gridN=4;
const GRIDS=[4,6,5], GRID_NAME={4:'Gerade',6:'Triole',5:'Quintole'}, GRID_HITS={};
GRIDS.forEach(g=>{ GRID_HITS[g]=[[],[],[],[]]; for(let k=0;k<g;k++){ const p=k*4/g, s=Math.floor(p+1e-9); GRID_HITS[g][s].push({k, off:p-s}); } });
function gridOk(g){ return GRIDS.includes(g) ? g : 4; }
function trBar(tr){ return tr.type==='arp' ? 16 : gridN*4; }                    // Felder je Takt (= Seite)
function trCells(tr){ return tr.type==='arp' ? PATTERN_LENGTH : PATTERN_LENGTH/4*gridN; }
function drumBlank(tr){ const n=trCells(tr); tr.steps=new Array(n).fill(VEL_OFF); tr.notes=new Array(n).fill(0); tr.slides=new Array(n).fill(false); }
function clipG(c){ return gridOk(c&&c.g); }
// Umrechnen von Raster a nach b: jedes Feld auf das zeitlich nächste; fallen zwei zusammen, bleibt das lautere (lost = Anzahl verlorener)
function gridConv(steps, notes, a, b){
  const n=Math.round(steps.length/a*b), st=new Array(n).fill(VEL_OFF), no=new Array(n).fill(0); let lost=0;
  for(let i=0;i<steps.length;i++){ if(!(steps[i]>0)) continue;
    const j=Math.floor(i/a)*b+Math.floor((i%a)*b/a+0.5+1e-9);
    if(st[j]>0) lost++;
    if(!(st[j]>=steps[i])){ st[j]=steps[i]; no[j]=(notes&&notes[i])||0; } }
  return {steps:st, notes:no, lost};
}
// =========================================================================
// NOTEN-EVENTS (v51) — melodische Spuren (Acid, Cosmic): tr.events = [{s, n, l, v, a, sl}]
//   s = Start in 16tel-Steps, l = Länge in Steps, beide in Sechzigsteln eines Steps (#81: 1/32 = 0,5 · 1/8T = 4/3 · 1/16T = 2/3 · #107: Quintole = 0,8; immer über evQ runden,
//   dann sind gleiche Zeitpunkte auch gleiche Zahlen),
//   n = Halbtöne rel. zu tr.rootNote, l = Länge in Steps (>=1), v = Velocity 0.05..1, a = Accent, sl = Slide zum Ton bei s+l.
// Mehrere Events im selben Step = Akkord (nur Cosmic). tr.steps bleibt als abgeleiteter Cache (Velocity-Stufe je Start-Step) für Übersicht/Flash.
// Drums/Perc bleiben bei tr.steps (+ notes = Spielweise, unbenutzte slides).
// =========================================================================
function evStepVal(e){ return e.a?VEL_ACCENT:(e.v<=.2?VEL_GHOST_SOFT:(e.v<=.5?VEL_GHOST:VEL_NORMAL)); }
function evFromStepVal(sv){ return sv>=VEL_ACCENT?{v:.85,a:true}:sv>=VEL_NORMAL?{v:.85,a:false}:sv>=VEL_GHOST?{v:.35,a:false}:{v:.15,a:false}; }
const EV_MIN=1/12;
function evQ(x){ return Math.round(x*60)/60; }
// Melodie-Noten ins Raster g ziehen (#108): passt s schon (gerade: auch 32tel), bleibt es; sonst zeitlich nächstes Feld wie gridConv bei den Drums.
// Start und Ende getrennt, dadurch bleiben Anschlüsse (Slides) erhalten. lost = zusammengefallene Noten, die lautere bleibt.
function evFits(s, g){ const u=g===4 ? 0.5 : 4/g, x=s/u; return Math.abs(x-Math.round(x))<1e-6; }
function evGridConv(events, g, mono, N){
  const u=4/g, at=s=>evFits(s,g) ? s : evQ(Math.floor(s/u+0.5+1e-6)*u), out=[]; let lost=0;
  events.slice().sort((a,b)=>a.s-b.s||a.n-b.n).forEach(e=>{
    const s0=at(e.s), s=s0>=N ? evQ(N-u) : s0, end=Math.min(N, Math.max(at(e.s+e.l), s+Math.min(u,e.l))), n=Object.assign({}, e, {s, l:evQ(end-s)});
    const i=out.findIndex(o=>o.s===s && (mono || o.n===e.n));
    if(i<0) out.push(n); else { lost++; if(n.v>out[i].v) out[i]=n; } });
  if(mono) out.forEach((e,i)=>{ const nx=out[i+1]; if(nx && e.s+e.l>nx.s) e.l=evQ(nx.s-e.s); });
  return {events:out, lost};
}
function evFl(s){ return Math.floor(s+1e-6); } // Step, in dem die Note beginnt
function evStepsOf(events,N){ const a=new Array(N).fill(VEL_OFF); events.forEach(e=>{ if(e.s>=0&&e.s<N){ const v=evStepVal(e), k=evFl(e.s); if(v>a[k]) a[k]=v; } }); return a; }
function evTouch(tr){ tr.events.sort((x,y)=>x.s-y.s||x.n-y.n); tr.steps=evStepsOf(tr.events,PATTERN_LENGTH); tr._idx=null; }
function evIndex(events){ const m=new Map(); events.forEach(e=>{ const k=evFl(e.s); let l=m.get(k); if(!l){ l=[]; m.set(k,l); } l.push(e); }); return m; }
function evClip(events,start,bars,n){
  const evs=events.filter(e=>e.s<n).map(e=>Object.assign({},e,{l:Math.max(EV_MIN,Math.min(e.l,evQ(n-e.s)))}));
  return {start,bars,events:evs,steps:evStepsOf(evs,n)};
}
// Wiedergabe-Kontext eines absoluten Steps: Liste + relative Position (Arbeits-Pattern oder Clip im Arrangement)
function evCtx(tr,s){
  const L=seqLength(); s=((s%L)+L)%L;
  if(!arrOn()) return {list:tr.events, rel:s};
  const bar=Math.floor(s/16), list=arr.clips[tr.id]||[];
  for(let k=0;k<list.length;k++){ const c=list[k]; if(bar>=c.start && bar<c.start+c.bars) return {list:c.events||[], rel:s-c.start*16}; }
  return {list:[], rel:0};
}
function evStarts(tr,s){
  const c=evCtx(tr,s);
  if(!arrOn()){ if(!tr._idx) tr._idx=evIndex(tr.events); return tr._idx.get(c.rel)||[]; }
  return c.list.filter(e=>evFl(e.s)===c.rel);
}
// Slide-Note, die genau bei s endet (auch über die Clip-Grenze)
function evSlideIn(tr,s){ const c=evCtx(tr,s-EV_MIN); return c.list.some(e=>e.sl && Math.abs(e.s+e.l-EV_MIN-c.rel)<1e-6); }
// Beginnt genau bei p eine Note?
function evAt(tr,p){ const k=evFl(p), f=p-k; return evStarts(tr,k).some(e=>Math.abs(e.s-evFl(e.s)-f)<1e-6); }
// Spielt alle Noten, die in diesem Step beginnen (Acid mono: je Zeitpunkt nur die erste, sonst Akkord).
// hitTime = Zeit des Steps samt Swing. Noten zwischen den Steps (#81): 32tel liegen mittig im geswingten Step, Triolen und Quintolen bleiben gerade.
function evPlay(tr,step,hitTime,hum,modPos){
  const starts=evStarts(tr,step), mono=!isPoly(tr), sd=stepDuration(), odd=step%2===1; let last=-1;
  for(let i=0;i<starts.length;i++){
    const e=starts[i], fr=e.s-evFl(e.s), f=fr>1e-6 ? fr : 0; if(mono && last===e.s) continue; last=e.s;
    let chord=1; if(!mono){ chord=0; for(let j=0;j<starts.length;j++) if(starts[j].s===e.s) chord++; }
    const t=!f ? hitTime : Math.abs(f-0.5)<1e-6 ? hitTime+f*sd*(odd ? 1-swing : 1+swing) : hitTime+f*sd-(odd ? swing*sd : 0);
    const vel=Math.max(0.05,Math.min(1.5,e.v*(e.a&&!mono?1.53:1)*hum));
    const nx=mono && e.sl && evAt(tr,step+f+e.l);
    triggerArpStep(t,tr,e.n,vel,mono && evSlideIn(tr,step+f),nx,modPos==null ? modPos : modPos+f,!!e.a,e.l,chord);
  }
}
function evLoad(sv,tr){
  const N=PATTERN_LENGTH, out=[];
  if(Array.isArray(sv.events)){
    sv.events.forEach(e=>{
      if(!e || !Number.isFinite(e.s) || !Number.isFinite(e.n)) return;
      const s=evQ(e.s); if(s<0 || s>=N) return;
      out.push({s, n:Math.round(e.n), l:Math.max(EV_MIN,Math.min(evQ(N-s),evQ(+e.l||1))), v:Math.max(.05,Math.min(1,+e.v||.85)), a:!!e.a, sl:!!e.sl && !isPoly(tr)});
    });
  } else { // Altformat (steps/notes/slides je Step): Länge 1
    const nt=sv.notes||[], sl=sv.slides||[];
    for(let s=0;s<N;s++){ const sv2=tr.steps[s]; if(!(sv2>0)) continue; const f=evFromStepVal(sv2); out.push({s, n:nt[s]|0, l:1, v:f.v, a:f.a, sl:!!sl[s] && !isPoly(tr)}); }
  }
  return out;
}
// Übergang: Generatoren arbeiten in einem Block mit Step-Arrays; danach werden daraus Events.
function legacyEdit(tr,fn,keepLen){
  const N=PATTERN_LENGTH, orig=new Map();
  const steps=new Array(N).fill(VEL_OFF), notes=new Array(N).fill(0), slides=new Array(N).fill(false);
  tr.events.forEach(e=>{ if(e.s<N && !orig.has(e.s)){ orig.set(e.s,e); steps[e.s]=evStepVal(e); notes[e.s]=e.n; slides[e.s]=!!e.sl; } });
  tr.steps=steps; tr.notes=notes; tr.slides=slides; tr._scratch=true;
  try{ fn(); }
  finally{
    tr._scratch=false;
    const ev=[];
    for(let s=0;s<N;s++){
      const sv=tr.steps[s]; if(!(sv>0)) continue;
      const o=orig.get(s), n=tr.notes[s]|0, sl=!!tr.slides[s] && !isPoly(tr);
      if(o && evStepVal(o)===sv) ev.push({s, n, l:keepLen?o.l:1, v:o.v, a:!!o.a, sl});
      else { const f=evFromStepVal(sv); ev.push({s, n, l:keepLen&&o?o.l:1, v:f.v, a:f.a, sl}); }
    }
    tr.events=ev; delete tr.notes; delete tr.slides; evTouch(tr);
  }
}
// Noten zwischen den Steps kennt der Block nicht: außerhalb des Bereichs beiseitelegen, innerhalb ersetzt der Würfel sie
function generateAcidBassline(tr,from,to){ const a=from===undefined?0:from, b=to===undefined?PATTERN_LENGTH:to, keep=tr.events.filter(e=>e.s!==evFl(e.s) && (e.s<a || e.s>=b));
  tr.events=tr.events.filter(e=>e.s===evFl(e.s));
  legacyEdit(tr,()=>generateAcidBasslineCore(tr,from===undefined?0:from,to===undefined?PATTERN_LENGTH:to),false);
  if(keep.length){ tr.events=tr.events.concat(keep); evTouch(tr); } }
// Quelle einer Drum-Spur im Step s: Raster g, Werte, i = Index des ersten Felds im Schlag (Objekt wird wiederverwendet)
const DSRC={g:4, steps:[], notes:null, i:0}, DSRC_NONE=[];
function drumSrc(tr, s){
  const L=seqLength(); s=((s%L)+L)%L;
  if(!arrOn()){ DSRC.g=gridN; DSRC.steps=tr.steps; DSRC.notes=tr.notes; DSRC.i=(s>>2)*gridN; return DSRC; }
  const bar=Math.floor(s/16), list=arr.clips[tr.id]||DSRC_NONE;
  for(let k=0;k<list.length;k++){ const c=list[k];
    if(bar>=c.start && bar<c.start+c.bars){ DSRC.g=clipG(c); DSRC.steps=c.steps; DSRC.notes=c.notes; DSRC.i=((s-c.start*16)>>2)*DSRC.g; return DSRC; } }
  DSRC.g=4; DSRC.steps=DSRC_NONE; DSRC.notes=null; DSRC.i=0; return DSRC;
}
function arrGroupTracks(gid){ const g=ARR_GROUPS.find(x=>x.id===gid); return g ? TRACKS.filter(t=>g.ids.indexOf(t.id)>=0) : []; }
function arrClipAt(gid, bar){ const first=arrGroupTracks(gid)[0]; return first ? (arr.clips[first.id]||[]).find(c=>bar>=c.start && bar<c.start+c.bars) : null; }
function clipV(trId, s){ const list=arr.clips[trId]||[], bar=Math.floor(s/16); for(let k=0;k<list.length;k++){ const c=list[k]; if(bar>=c.start && bar<c.start+c.bars){ if(c.events) return c.steps[s-c.start*16]||0;
  const g=clipG(c), r=s-c.start*16; return GRID_HITS[g][r&3].reduce((m,h)=>Math.max(m,c.steps[(r>>2)*g+h.k]||0),0); } } return 0; }
// Drum-Clip ab Takt b aus den Daten von c (ab Takt off darin); Raster nur gespeichert, wenn nicht gerade
function drumClip(c,b,bars,off){ const g=clipG(c), n=bars*4*g, i=off*4*g, o={start:b, bars, steps:(c.steps||[]).slice(i,i+n), notes:(c.notes||[]).slice(i,i+n), slides:(c.slides||[]).slice(i,i+n)}; if(g!==4) o.g=g; return o; }
// Stempeln: kopiert das aktuelle Arbeits-Pattern der Gruppe ab Takt b (überschreibt überlappende Clips der Gruppe)
function arrStamp(gid, b, barsOverride){
  const patBars=barsOverride||Math.max(1, PATTERN_LENGTH/16), bars=Math.min(patBars, ARR_MAX-b), n=bars*16;
  if(bars<=0) return;
  arrGroupTracks(gid).forEach(tr=>{
    const list=(arr.clips[tr.id]||[]).filter(c=>!(c.start<b+bars && c.start+c.bars>b));
    list.push(tr.type==='arp' ? evClip(tr.events,b,bars,n) : drumClip({steps:tr.steps,notes:tr.notes,slides:tr.slides,g:gridN},b,bars,0));
    list.sort((x,y)=>x.start-y.start); arr.clips[tr.id]=list;
  });
  arrFit();
}
// #105: gespeicherten Beat in den Song ab Takt b (nur Noten, eigenständige Clips; Bibliothek und Arbeits-Pattern bleiben unberührt).
// d = ganzer Beat (Store patterns) oder Spur-Beat (kind 'beat'), gids = Gruppen. Gruppen, für die der Beat keine Spur hat, bleiben stehen.
// Melodien klingen so hoch wie im Beat (Grundton-Unterschied wird ausgeglichen). Rückgabe {n: gesetzte Gruppen, miss: Melodiespuren ohne Platz im Song}
function beatBars(d){ return Math.max(1, Math.round((d.patternLength||d.length||16)/16)); }
function arrBeatMel(d, tr, used){ // gespeicherte Spur des Beats für eine Melodiespur: gleiche id, sonst gleiches Instrument
  if(d.kind==='beat') return instByGrp(d.group)===trInstKey(tr) && !used.has('*') ? (used.add('*'), d.tracks[0]||null) : null;
  const k=trInstKey(tr), inst=id=>{ const m=Array.isArray(d.mel) && d.mel.find(x=>x.id===id); return m ? m.inst : id; };
  const sv=d.tracks.find(t=>t.id===tr.id && inst(t.id)===k && !used.has(t.id)) || d.tracks.find(t=>INSTR[inst(t.id)] && inst(t.id)===k && !used.has(t.id));
  if(sv) used.add(sv.id); return sv||null;
}
function arrBeatEvents(d, tr, sv, L){
  const root=sv.rootNote!=null ? sv.rootNote : tr.rootNote||0, sh=root-(tr.rootNote||0);
  let ev=Array.isArray(sv.events) ? sv.events : [];
  if(!Array.isArray(sv.events) && Array.isArray(sv.steps)){ const nt=sv.notes||[], sl=sv.slides||[]; // Altformat (Steps/Noten je Step, Länge 1) wie evLoad
    sv.steps.forEach((v,s)=>{ if(v>0 && s<L){ const f=evFromStepVal(v); ev.push({s, n:nt[s]|0, l:1, v:f.v, a:f.a, sl:!!sl[s]}); } }); }
  if(sv.harm && sv.harm.mode && sv.harm.mode!=='off' && d.kind!=='beat' && d.harmony && Array.isArray(d.harmony.chords)){ // folgt der Harmonie: mit der Akkordfolge des Beats erzeugen
    const h=hmSanTrack(tr, sv.harm); if(h.mode!=='off') ev=hmGen({id:tr.id, inst:trInstKey(tr), type:'arp', rootNote:root, harm:h, harmOwn:ev}, d.harmony, L); }
  return ev.filter(e=>e && Number.isFinite(e.s) && Number.isFinite(e.n) && e.s>=0 && e.s<L)
    .map(e=>({s:evQ(e.s), n:Math.round(e.n)+sh, l:Math.max(EV_MIN,evQ(+e.l||1)), v:Math.max(.05,Math.min(1,+e.v||.85)), a:!!e.a, sl:!!e.sl && !isPoly(tr)}));
}
function arrStampBeat(d, gids, b){
  const bars=Math.min(beatBars(d), ARR_MAX-b), n=bars*16, used=new Set(), res={n:0, miss:0};
  if(bars<=0 || !d || !Array.isArray(d.tracks)) return res;
  gids.forEach(gid=>{
    const trs=arrGroupTracks(gid), out=[], dd=dtById(gid);
    if(dd){
      const id=tr=>d.kind==='beat' ? rowBase(tr.id) : tr.id;
      if(d.kind==='beat' ? !(d.group===dd.kind && trs.length) : !trs.some(tr=>d.tracks.some(t=>t.id===tr.id))) return;
      trs.forEach(tr=>{ const sv=d.tracks.find(t=>t.id===id(tr))||{}; // Zeile fehlt im Beat = leer
        out.push([tr, drumClip({steps:sv.steps||[], notes:sv.notes||[], slides:sv.slides||[], g:gridOk(sv.g||d.grid)}, b, bars, 0)]); });
    } else trs.forEach(tr=>{ if(tr.type!=='arp') return; const sv=arrBeatMel(d,tr,used); if(sv) out.push([tr, evClip(arrBeatEvents(d,tr,sv,beatBars(d)*16),b,bars,n)]); });
    if(!out.length) return; res.n++;
    trs.forEach(tr=>{ arr.clips[tr.id]=(arr.clips[tr.id]||[]).filter(c=>!(c.start<b+bars && c.start+c.bars>b)); });
    out.forEach(([tr,c])=>{ arr.clips[tr.id].push(c); arrSort(tr.id); });
  });
  if(d.kind!=='beat') res.miss=d.tracks.filter(t=>!used.has(t.id) && (Array.isArray(d.mel) ? d.mel.some(m=>m.id===t.id) : INSTR[t.id]) && ((t.events&&t.events.length) || (t.harm&&t.harm.mode&&t.harm.mode!=='off'))).length;
  arrFit(); return res;
}
// #122: Clip der Gruppe bei Takt from nach Takt to verschieben (alle Zeilen der Gruppe). Am Ziel liegende Clips werden
// überschrieben (nur der überdeckte Teil, Rest bleibt über clipSlice). Rückgabe = neuer Start bzw. false (nichts geändert)
function arrMoveClip(gid, from, to){
  const c0=arrClipAt(gid, from); if(!c0) return false; const st=c0.start, n=c0.bars;
  to=Math.max(0, Math.min(ARR_MAX-n, Math.round(to))); if(to===st) return false;
  arrGroupTracks(gid).forEach(tr=>{ const L=arr.clips[tr.id]||[], me=L.find(c=>c.start===st), out=[];
    L.forEach(c=>{ if(c===me) return; const e=c.start+c.bars;
      if(e<=to || c.start>=to+n){ out.push(c); return; }
      const l=clipSlice(c,c.start,to), r=clipSlice(c,to+n,e); if(l) out.push(l); if(r) out.push(r); });
    if(me) out.push(clipMoved(me,to-st));
    arr.clips[tr.id]=out; arrSort(tr.id); });
  arrFit(); return to;
}
function arrRemove(gid, b){ arrGroupTracks(gid).forEach(tr=>{ arr.clips[tr.id]=(arr.clips[tr.id]||[]).filter(c=>!(b>=c.start && b<c.start+c.bars)); }); arrFit(); }
function arrFillAll(){ const patBars=Math.max(1, PATTERN_LENGTH/16); ARR_GROUPS.forEach(g=>{ for(let b=0;b<arr.bars;b+=patBars) arrStamp(g.id,b); }); }
function arrHasClips(){ return Object.keys(arr.clips).some(k=>arr.clips[k].length>0); }
function arrResize(nb){
  Object.keys(arr.clips).forEach(k=>{
    arr.clips[k]=arr.clips[k].filter(c=>c.start<nb).map(c=>{ const bars=Math.min(c.bars, nb-c.start), n=bars*16; return c.events ? evClip(c.events,c.start,bars,n) : drumClip(c,c.start,bars,0); });
  });
  arr.bars=nb;
}
// ---- #103: Song-Länge, Abschnitte, Loop (reines Datenmodell, ohne DOM) ----
function arrEnd(){ let e=0; Object.keys(arr.clips).forEach(k=>(arr.clips[k]||[]).forEach(c=>{ if(c.start+c.bars>e) e=c.start+c.bars; })); return e; }
function arrSecTotal(){ return (arr.secs||[]).reduce((a,x)=>a+x.b,0); }
function arrSecStart(i){ let b=0; for(let k=0;k<i;k++) b+=arr.secs[k].b; return b; }
function arrFit(){
  Object.keys(arr.clips).forEach(k=>{ arr.clips[k]=(arr.clips[k]||[]).filter(c=>c.start<ARR_MAX).map(c=>c.start+c.bars>ARR_MAX ? clipSlice(c,c.start,ARR_MAX) : c); });
  arr.bars=Math.max(1, Math.min(ARR_MAX, Math.max(arrEnd(), arrSecTotal())));
  if(arr.loop && (arr.loop[0]>=arr.bars || arr.loop[1]<=arr.loop[0])) arr.loop=null;
  else if(arr.loop && arr.loop[1]>arr.bars) arr.loop=[arr.loop[0], arr.bars];
}
// Teil eines Clips zwischen den Takten a..b (absolut), mit seinen Daten; null = keine Überlappung
function clipSlice(c,a,b){
  const s=Math.max(a,c.start), e=Math.min(b,c.start+c.bars); if(e<=s) return null;
  const off=(s-c.start)*16, n=(e-s)*16;
  if(c.events){ const evs=c.events.filter(x=>x.s>=off && x.s<off+n).map(x=>Object.assign({},x,{s:evQ(x.s-off)})); return evClip(evs,s,e-s,n); }
  return drumClip(c,s,e-s,s-c.start);
}
function clipMoved(c,d){ const o=JSON.parse(JSON.stringify(c)); o.start+=d; return o; }
function arrSort(k){ arr.clips[k].sort((x,y)=>x.start-y.start); }
// n leere Takte ab Takt at einfügen (Clips dahinter rutschen, Clips über der Stelle werden geteilt)
function arrInsertGap(at,n){
  Object.keys(arr.clips).forEach(k=>{ const out=[];
    (arr.clips[k]||[]).forEach(c=>{ const e=c.start+c.bars;
      if(c.start>=at) out.push(clipMoved(c,n)); else if(e<=at) out.push(c);
      else { out.push(clipSlice(c,c.start,at)); out.push(clipMoved(clipSlice(c,at,e),n)); } });
    arr.clips[k]=out; arrSort(k); });
}
// Takte a..b entfernen, alles dahinter rückt auf
function arrCutRange(a,b){
  const n=b-a;
  Object.keys(arr.clips).forEach(k=>{ const out=[];
    (arr.clips[k]||[]).forEach(c=>{ const e=c.start+c.bars, l=clipSlice(c,c.start,a), r=clipSlice(c,b,e); if(l) out.push(l); if(r) out.push(clipMoved(r,-n)); });
    arr.clips[k]=out; arrSort(k); });
}
// Inhalt der Takte a..b nach Takt to kopieren (überschreibt dort)
function arrCopyRange(a,b,to){
  const n=b-a;
  Object.keys(arr.clips).forEach(k=>{ const L=arr.clips[k]||[], parts=L.map(c=>clipSlice(c,a,b)).filter(Boolean).map(c=>clipMoved(c,to-a));
    if(!parts.length) return;
    const keep=[]; L.forEach(c=>{ const e=c.start+c.bars, l=clipSlice(c,c.start,to), r=clipSlice(c,to+n,e); if(c.start>=to+n || e<=to) keep.push(c); else { if(l) keep.push(l); if(r) keep.push(r); } });
    arr.clips[k]=keep.concat(parts); arrSort(k); });
}
const ARR_SEC_NAMES=['Intro','Strophe','Refrain','Bridge','Break','Outro'];
function arrSecNext(){ const l=arr.secs.length ? arr.secs[arr.secs.length-1].n : null; return !l ? 'Intro' : ({Intro:'Strophe',Strophe:'Refrain',Refrain:'Strophe',Bridge:'Refrain',Break:'Refrain',Outro:'Outro'})[l]||'Strophe'; }
function arrSecAdd(n,b){ b=b||8; if(arrSecTotal()+b>ARR_MAX) return false; arr.secs.push({n:n||arrSecNext(), b}); arrFit(); return arr.secs.length-1; }
function arrSecDup(i){ const x=arr.secs[i], s=arrSecStart(i), e=s+x.b; if(arr.bars+x.b>ARR_MAX) return false; arrInsertGap(e,x.b); arrCopyRange(s,e,e); arr.secs.splice(i+1,0,{n:x.n,b:x.b}); arrFit(); return i+1; }
function arrSecGrow(i,n){ const x=arr.secs[i], e=arrSecStart(i)+x.b; if(arr.bars+n>ARR_MAX) return false; arrInsertGap(e,n); x.b+=n; arrFit(); return true; }
function arrSecDel(i){ const s=arrSecStart(i), e=s+arr.secs[i].b; arrCutRange(s,e); arr.secs.splice(i,1); arr.loop=null; arrFit(); }
function arrSnap(){ return JSON.parse(JSON.stringify({clips:arr.clips, secs:arr.secs, loop:arr.loop})); }
function arrRestore(sn){ arr.clips=sn.clips; arr.secs=sn.secs; arr.loop=sn.loop; arrFit(); }
// Clips einer Gruppe mit gleichem Inhalt bekommen denselben Buchstaben (A, B, C …). Der Buchstabe bleibt am Clip
// (Feld m am Clip der ersten Spur der Gruppe), damit er sich beim Umsortieren nicht ändert; neuer Inhalt = nächster freier.
function arrGroupClips(gid){
  const trs=arrGroupTracks(gid), first=trs[0]; if(!first) return [];
  const L=arr.clips[first.id]||[], out=L.map(c=>({c, start:c.start, bars:c.bars, key:c.bars+'|'+trs.map(t=>{ const x=(arr.clips[t.id]||[]).find(y=>y.start===c.start); if(!x) return '-'; const o=Object.assign({},x); delete o.start; delete o.m; return JSON.stringify(o); }).join('#')}));
  const byKey=new Map(), used=new Set();
  out.forEach(o=>{ const m=o.c.m; if(m && !byKey.has(o.key) && !used.has(m)){ byKey.set(o.key,m); used.add(m); } });
  let nx=0; const free=()=>{ while(used.has(String.fromCharCode(65+nx)) && nx<25) nx++; const l=String.fromCharCode(65+nx); used.add(l); return l; };
  out.forEach(o=>{ if(!byKey.has(o.key)) byKey.set(o.key, free()); o.letter=byKey.get(o.key); o.c.m=o.letter; delete o.c; });
  return out;
}
// Clip der Gruppe bei Takt start durch den Inhalt des Clips bei Takt src ersetzen (gleiches Muster)
function arrSetLike(gid,start,src){
  arrGroupTracks(gid).forEach(tr=>{ const L=arr.clips[tr.id]||[], c=L.find(x=>x.start===src); if(!c) return;
    const keep=L.filter(x=>!(x.start<start+c.bars && x.start+x.bars>start)); keep.push(clipMoved(c,start-src)); arr.clips[tr.id]=keep; arrSort(tr.id); });
  arrFit();
}
function arrDuplicate(gid, start){
  const first=arrGroupTracks(gid)[0], c=first && (arr.clips[first.id]||[]).find(x=>x.start===start); if(!c) return false;
  const ns=start+c.bars; if(ns>=ARR_MAX) return false;
  arrGroupTracks(gid).forEach(tr=>{ const src=(arr.clips[tr.id]||[]).find(x=>x.start===start); if(!src) return;
    const bars=Math.min(src.bars, ARR_MAX-ns), d=clipSlice(clipMoved(src,ns-start), ns, ns+bars);
    const list=(arr.clips[tr.id]||[]).filter(x=>!(x.start<ns+bars && x.start+x.bars>ns)); list.push(d); arr.clips[tr.id]=list; arrSort(tr.id); });
  arrFit(); return ns;
}
// Transport: Start-Step und nächster Step (Loop im Song)
function seqStart(){ return arrOn() && arr.loop ? arr.loop[0]*16 : 0; }
function seqNext(s){ s++; if(arrOn() && arr.loop){ const a=arr.loop[0]*16, b=arr.loop[1]*16; if(s>=b || s<a) return a; } return s%seqLength(); }
// Modus nach Tab: im Stillstand sofort, sonst beim nächsten Stopp
let arrWant=null;
function arrModeWant(on){ arrWant=on; if(!isPlaying) arr.enabled=!!on && arrHasClips(); }
// COSMIC ARP — polyphoner, schimmernder 90s-Trance-Arpeggiator:
// detunierte Sägezähne, weicher Filter-Pick und lange, über den Spur-Bus
// geroutete Hall-/Delay-Sends. Eigenständige Stimmen pro Step, daher keine
// Monophonie/Slides der Acid-Bass-Stimme.
function triggerCosmicArpStep(time, tr, degreeSemis, velocity, modPos, lenSteps, chordN){
  if(!audioCtx || !tr.bus) return;
  const freq=noteFreq(tr.rootNote + degreeSemis + 24); // Cosmic lead: zwei Oktaven über der Bass-Arp-Lage
  const dur=Math.max(0.075, stepDuration()*((lenSteps||1)-0.12));
  const decay=arpDecaySeconds(tr.decay!=null?tr.decay:0.42);
  const cutoff=700 + (tr.cutoff!=null?tr.cutoff:0.62)*7600;
  const envMod=tr.envMod!=null?tr.envMod:0.62;
  const width=Math.max(0,Math.min(1,tr.cosmicWidth!=null?tr.cosmicWidth:0.62));
  const motion=Math.max(0,Math.min(1,tr.cosmicMotion!=null?tr.cosmicMotion:0.46));
  const warmth=Math.max(0,Math.min(1,tr.cosmicWarmth!=null?tr.cosmicWarmth:0.22));
  const air=Math.max(0,Math.min(1,tr.cosmicAir!=null?tr.cosmicAir:0.18));
  const peak=Math.max(0.0001,Math.min(0.22,velocity*tr.vol*0.16));
  const filter=audioCtx.createBiquadFilter(); filter.type='lowpass';
  filter.Q.value=0.65 + (tr.resonance!=null?tr.resonance:0.22)*3.6;
  // LFO-artige Filterbewegung ist an die Step-Dauer gekoppelt und bleibt auch
  // bei unterschiedlichen Tempi musikalisch. Jede Note erhält eine weiche Rampe.
  // Phase an der Step-Position (modPos) statt an der Uhrzeit -> Live und WAV-Export klingen gleich
  const lfoPhase=(modPos!=null ? (modPos/8) : (time/Math.max(0.08,stepDuration()*8)))*Math.PI*2;
  const motionMul=1 + Math.sin(lfoPhase)*motion*0.32;
  const openCutoff=Math.min(15000,cutoff*(1.15+envMod*2.25)*motionMul);
  const floorCutoff=Math.max(280,cutoff*(0.42+motion*0.08));
  filter.frequency.setValueAtTime(Math.max(180,openCutoff),time);
  filter.frequency.exponentialRampToValueAtTime(floorCutoff,time+Math.max(0.09,decay));
  const amp=audioCtx.createGain();
  amp.gain.setValueAtTime(0.0001,time);
  amp.gain.linearRampToValueAtTime(peak,time+0.012);
  amp.gain.setTargetAtTime(peak*0.76,time+0.013,Math.max(0.07,decay*0.75));
  const end=time+Math.max(dur,Math.min(decay*1.65,dur*2.1))+0.16;
  amp.gain.setTargetAtTime(0.0001,end,0.11);

  // Unison-Saw: gegeneinander verstimmt und im Stereobild verteilt.
  // Triangle-Sub gibt Wärme/Körper; ein sehr leiser Sinus-Oberton bringt Luft.
  const left=audioCtx.createOscillator(), right=audioCtx.createOscillator();
  left.type='sawtooth'; right.type='sawtooth';
  left.frequency.setValueAtTime(freq,time); right.frequency.setValueAtTime(freq,time);
  const detune=3+width*15;
  left.detune.setValueAtTime(-detune,time); right.detune.setValueAtTime(detune,time);
  const lp=audioCtx.createStereoPanner(), rp=audioCtx.createStereoPanner();
  lp.pan.value=-(0.15+width*0.62); rp.pan.value=(0.15+width*0.62);
  left.connect(lp).connect(filter); right.connect(rp).connect(filter);

  const sub=audioCtx.createOscillator(), subGain=audioCtx.createGain();
  sub.type='triangle'; sub.frequency.setValueAtTime(freq/2,time);
  subGain.gain.setValueAtTime(0.015+warmth*0.095,time);
  sub.connect(subGain).connect(filter);

  const shimmer=audioCtx.createOscillator(), shimmerGain=audioCtx.createGain();
  shimmer.type='sine'; shimmer.frequency.setValueAtTime(Math.min(12000,freq*2),time);
  shimmerGain.gain.setValueAtTime((chordN||1)>1?0.0001:0.002+air*0.025,time); // Akkord: kein Shimmer-Layer (Last)
  shimmer.connect(shimmerGain).connect(amp);
  filter.connect(amp).connect(tr.bus);
  left.start(time); right.start(time); sub.start(time); shimmer.start(time);
  const oscs=[left,right,sub,shimmer];
  const isLive=!(typeof OfflineAudioContext!=='undefined' && audioCtx instanceof OfflineAudioContext);
  let voice=null;
  if(isLive){ voice={amp,oscs,t0:time}; (tr._cosVoices=tr._cosVoices||[]).push(voice);
    while(tr._cosVoices.length>8){ const old=tr._cosVoices.shift(); try{ old.amp.gain.cancelScheduledValues(time); old.amp.gain.setTargetAtTime(0.0001,time,0.03); old.oscs.forEach(x=>{ try{x.stop(time+0.15);}catch(e){} }); }catch(e){} } }
  oscs.forEach(o=>{ o.stop(end+0.4); o.onended=()=>{ try{o.disconnect();}catch(e){}
    if(voice && o===oscs[0] && tr._cosVoices){ const i=tr._cosVoices.indexOf(voice); if(i>=0) tr._cosVoices.splice(i,1); } }; });
  [lp,rp,filter,subGain,shimmerGain,amp].forEach(n=>{ /* Nodes are released with their oscillator graph. */ });
}
// ---- PIANO: additive Teiltöne, nach oben schneller abklingend, Härte = Anschlag-Helligkeit ----
// Obere Piano-Teiltöne 3..K (Amplitude 1/k^1.2) als eine Wellenform, je Kontext und K zwischengespeichert
function pianoWave(K){
  const c=audioCtx._pwv||(audioCtx._pwv={}); if(c[K]) return c[K];
  const re=new Float32Array(K+1), im=new Float32Array(K+1);
  for(let k=3;k<=K;k++) im[k]=1/Math.pow(k,1.2);
  return c[K]=audioCtx.createPeriodicWave(re,im,{disableNormalization:true});
}
// Keys-Sounds (pro Spur: tr.sound). def = Reglerwerte beim Umschalten
const KEY_SOUNDS={
  piano:{name:'PIANO', desc:'Hammer · Saiten · warm', def:{cutoff:0.55, envMod:0.5, decay:0.5, tremolo:0}},
  rhodes:{name:'RHODES', desc:'E-Piano · Glocke · Tremolo', def:{cutoff:0.5, envMod:0.45, decay:0.55, tremolo:0.35}}
};
// Wert der Rhodes-Hüllkurve dt Sekunden nach dem Anschlag (für den Release: amp.gain.value taugt bei vorausgeplanten Noten nicht)
function rhodesEnvAt(dt,peak,T){
  if(dt<0.003) return Math.max(0.0001,peak*dt/0.003);
  let v=peak; const t1=Math.min(dt,0.4); if(t1>0.01) v=peak*0.5+(peak-peak*0.5)*Math.exp(-(t1-0.01)/(T*0.22));
  if(dt>0.4) v=0.0001+(v-0.0001)*Math.exp(-(dt-0.4)/(T*0.55));
  return Math.max(0.0001,v);
}
function rhodesVoice(tr,time,n,vel,holdSec){
  const freq=noteFreq(tr.rootNote+n+12);
  const tone=tr.cutoff!=null?tr.cutoff:0.5, bite=tr.envMod!=null?tr.envMod:0.45, trem=tr.tremolo!=null?tr.tremolo:0.35;
  const v=Math.max(0.05,Math.min(1.2,vel));
  const T=0.6+arpDecaySeconds(tr.decay!=null?tr.decay:0.55)*1.6;
  const peak=Math.max(0.0001,Math.min(0.22,v*tr.vol*0.12));
  const lp=audioCtx.createBiquadFilter(); lp.type='lowpass'; lp.frequency.setValueAtTime(Math.min(15000,(1500+tone*6500)*(0.6+v*0.5)),time); lp.Q.value=0.5;
  const tm=audioCtx.createGain(); tm.gain.value=1-trem*0.18;
  const lfo=audioCtx.createOscillator(), lg=audioCtx.createGain(); lfo.frequency.value=5.2; lg.gain.value=trem*0.35; lfo.connect(lg).connect(tm.gain);
  const amp=audioCtx.createGain(); amp.gain.setValueAtTime(0.0001,time); amp.gain.linearRampToValueAtTime(peak,time+0.003);
  amp.gain.setTargetAtTime(peak*0.5,time+0.01,T*0.22); amp.gain.setTargetAtTime(0.0001,time+0.4,T*0.55);
  const pan=audioCtx.createStereoPanner(); pan.pan.value=Math.max(-0.4,Math.min(0.4,(n-20)/50));
  const car=audioCtx.createOscillator(), mod=audioCtx.createOscillator(), mg=audioCtx.createGain();
  car.frequency.setValueAtTime(freq,time); mod.frequency.setValueAtTime(freq,time);
  mg.gain.setValueAtTime(freq*(0.5+bite*4.5)*(0.5+v*0.5),time); mg.gain.setTargetAtTime(freq*0.22,time,0.25); mod.connect(mg).connect(car.frequency);
  const bell=audioCtx.createOscillator(), bg=audioCtx.createGain(); bell.frequency.setValueAtTime(Math.min(12000,freq*7.1),time);
  bg.gain.setValueAtTime(0.03+bite*0.09*v,time); bg.gain.setTargetAtTime(0.0001,time,0.05);
  car.connect(tm); tm.connect(lp); bell.connect(bg).connect(lp); lp.connect(amp).connect(pan).connect(tr.bus);
  const oscs=[car,mod,bell,lfo]; oscs.forEach(o=>o.start(time));
  const voice={amp,oscs,t0:time,
    rel(at){ const now=Math.max(time,at!=null?at:audioCtx.currentTime); try{ amp.gain.cancelScheduledValues(now); amp.gain.setValueAtTime(rhodesEnvAt(now-time,peak,T),now); amp.gain.setTargetAtTime(0.0001,now,0.12); oscs.forEach(o=>{ try{o.stop(now+0.8);}catch(e){} }); }catch(e){} }};
  car.onended=()=>{ try{ amp.disconnect(); }catch(e){} if(tr._cosVoices){ const i=tr._cosVoices.indexOf(voice); if(i>=0) tr._cosVoices.splice(i,1); } };
  const isLive=!(typeof OfflineAudioContext!=='undefined' && audioCtx instanceof OfflineAudioContext);
  if(isLive){ (tr._cosVoices=tr._cosVoices||[]).push(voice);
    while(tr._cosVoices.length>10){ const old=tr._cosVoices.shift(); try{ old.amp.gain.cancelScheduledValues(time); old.amp.gain.setTargetAtTime(0.0001,time,0.03); old.oscs.forEach(x=>{ try{x.stop(time+0.15);}catch(e){} }); }catch(e){} } }
  if(holdSec!=null) voice.rel(time+holdSec); else oscs.forEach(o=>{ try{o.stop(time+T*5);}catch(e){} });
  return voice;
}
function pianoVoice(tr,time,n,vel,holdSec){
  if(tr.sound==='rhodes') return rhodesVoice(tr,time,n,vel,holdSec);
  const freq=noteFreq(tr.rootNote+n+12);
  const hard=tr.envMod!=null?tr.envMod:0.5, tone=tr.cutoff!=null?tr.cutoff:0.55;
  const v=Math.max(0.05,Math.min(1.2,vel));
  // Tiefe Töne klingen länger, hohe kürzer (Saitenlänge/Dämpfung)
  const T=arpDecaySeconds(tr.decay!=null?tr.decay:0.5)*Math.max(0.4,Math.min(1.8,Math.pow(220/freq,0.45)))*2.4;
  const peak=Math.max(0.0001,Math.min(0.2,v*tr.vol*0.11));
  const lp=audioCtx.createBiquadFilter(); lp.type='lowpass'; lp.Q.value=0.4;
  // Helligkeit: Hammer trifft hell, Ton wird in ~0.5 s weicher (mehr Anschlag = länger hell)
  const open=Math.min(16000,(900+tone*8000)*(0.45+v*(0.5+hard*1.1))+freq*3), floor=Math.max(freq*1.5,Math.min(open,500+tone*1800));
  lp.frequency.setValueAtTime(open,time); lp.frequency.setTargetAtTime(floor,time+0.02,0.35+T*0.08);
  const amp=audioCtx.createGain(); amp.gain.setValueAtTime(0.0001,time); amp.gain.linearRampToValueAtTime(peak,time+0.003);
  const pan=audioCtx.createStereoPanner(); pan.pan.value=Math.max(-0.45,Math.min(0.45,(n-20)/45)); // tiefe Töne links, hohe rechts
  // Teiltöne (v90, #48): Grundton und 2. Teilton einzeln, alle höheren zusammen in EINEM Oszillator (PeriodicWave).
  // Vorher je Teilton ein Oszillator + Gain (bis 11 Paare pro Note, Akkord >100 Knoten) -> am Handy Aussetzer beim Anschlag.
  const oscs=[], K=Math.max(3,Math.min(8,Math.floor(7500/freq)));
  const part=(f,a,tau1,det,drop,wave)=>{
    const o=audioCtx.createOscillator(); if(wave) o.setPeriodicWave(wave); else o.type='sine';
    o.frequency.setValueAtTime(f,time); if(det) o.detune.setValueAtTime(det,time);
    const g=audioCtx.createGain(); g.gain.setValueAtTime(a,time);
    // Zweistufiges Ausklingen: schneller Anfangsabfall, dann lange Schwebung
    g.gain.setTargetAtTime(a*drop,time+0.005,tau1); g.gain.setTargetAtTime(0.0001,time+0.1+tau1*2,tau1*6+T*0.35);
    o.connect(g).connect(lp); oscs.push(o);
  };
  const tau=k=>T*0.07/(1+0.5*(k-1)), str=k=>Math.sqrt(1+0.0004*k*k); // Saitensteifheit: Teiltöne leicht gespreizt
  part(freq*str(1),1,tau(1),0,0.8);                 // Grundton fällt kaum ab (sonst Wumms wie eine Bassdrum beim Anschlag)
  part(freq*2*str(2),0.8/Math.pow(2,1.2),tau(2),0,0.6);
  if(freq>130) part(freq*str(1),0.55,tau(1)*1.1,-3.5,0.8); // Doppelchörigkeit (Schwebung) nur am Grundton
  const kTop=Math.min(K,Math.floor(11000/freq));
  if(kTop>=3) part(freq*str(4),(0.3+v*0.7*(0.45+hard)),tau(4),0,0.3,pianoWave(kTop)); // obere Teiltöne gemeinsam, Spreizung gemittelt
  lp.connect(amp).connect(pan).connect(tr.bus);
  // Kein Hammer-Rauschen mehr (v92, #48): lag bei 2,5–5 kHz, wo Handy-Lautsprecher am lautesten sind -> Plopp/Hi-Hat bei jedem Anschlag
  oscs.forEach(o=>o.start(time));
  const voice={amp,oscs,t0:time,
    rel(at){ const now=Math.max(time,at!=null?at:audioCtx.currentTime); try{ amp.gain.cancelScheduledValues(now); amp.gain.setValueAtTime(Math.max(0.0001,peak*Math.min(1,(now-time)/0.003)),now); amp.gain.setTargetAtTime(0.0001,now,0.11); oscs.forEach(o=>{ try{o.stop(now+0.8);}catch(e){} }); }catch(e){} }};
  oscs[0].onended=()=>{ try{ amp.disconnect(); }catch(e){} if(tr._cosVoices){ const i=tr._cosVoices.indexOf(voice); if(i>=0) tr._cosVoices.splice(i,1); } };
  const isLive=!(typeof OfflineAudioContext!=='undefined' && audioCtx instanceof OfflineAudioContext);
  if(isLive){ (tr._cosVoices=tr._cosVoices||[]).push(voice);
    while(tr._cosVoices.length>10){ const old=tr._cosVoices.shift(); try{ old.amp.gain.cancelScheduledValues(time); old.amp.gain.setTargetAtTime(0.0001,time,0.03); old.oscs.forEach(x=>{ try{x.stop(time+0.15);}catch(e){} }); }catch(e){} } }
  if(holdSec!=null) voice.rel(time+holdSec);
  else oscs.forEach(o=>{ try{o.stop(time+T*6);}catch(e){} });
  return voice;
}
function triggerPianoStep(time,tr,n,vel,lenSteps){
  if(!audioCtx || !tr.bus) return;
  pianoVoice(tr,time,n,vel,Math.max(0.08,stepDuration()*(lenSteps||1)*0.96));
}
function livePianoOn(tr,n,vel){ return pianoVoice(tr,audioCtx.currentTime+0.005,n,vel,null); }
// Live-Stimmen (Spielfläche, Piano Roll) – Engine, ohne DOM (#80). Acid einstimmig über tr._live (Saw→Lowpass→Gain→tr.bus),
// Cosmic/Piano polyphon mit Handle rel(). Die Oberfläche ruft nur liveAcidOn/Off/Filter/Reso, liveCosmicOn, livePianoOn.
function liveAcidVoice(tr){
  if(tr._live) return tr._live;
  const o=audioCtx.createOscillator(); o.type='sawtooth';
  const f=audioCtx.createBiquadFilter(); f.type='lowpass';
  const a=audioCtx.createGain(); a.gain.value=0;
  o.connect(f).connect(a).connect(tr.bus); o.start();
  return tr._live={o,f,a,held:false,baseY:0.5};
}
// n = Halbton über Grundton, cut = Grundhelligkeit 0…1 (fehlt = tr.cutoff). Legato bei gehaltener Note: nur gleiten, false zurück.
function liveAcidOn(tr,n,vel,legato,cut){
  const L=liveAcidVoice(tr), t=audioCtx.currentTime, freq=noteFreq(tr.rootNote+n);
  L.o.frequency.cancelScheduledValues(t);
  if(legato && L.held){ L.o.frequency.setTargetAtTime(freq,t,ARP_SLIDE_TC); return false; }
  L.o.frequency.setValueAtTime(freq,t);
  if(cut==null) cut=tr.cutoff!=null?tr.cutoff:0.5;
  L.baseY=cut;
  const base=300+cut*4000, envMod=tr.envMod!=null?tr.envMod:0.5, dec=arpDecaySeconds(tr.decay!=null?tr.decay:0.26);
  const fl=Math.max(60,base*0.35), pk=Math.min(12000,fl*Math.pow(2,envMod*3.03));
  L.f.detune.cancelScheduledValues(t); L.f.detune.setValueAtTime(0,t);
  L.f.frequency.cancelScheduledValues(t); L.f.frequency.setValueAtTime(pk,t); L.f.frequency.setTargetAtTime(fl,t,dec/3);
  L.f.Q.value=1+(tr.resonance!=null?tr.resonance:0.35)*20;
  const peak=Math.max(0.0001,Math.min(1,vel*tr.vol*1.1*ARP_LEVEL));
  L.a.gain.cancelScheduledValues(t); L.a.gain.setValueAtTime(Math.max(0.0001,L.a.gain.value),t); L.a.gain.exponentialRampToValueAtTime(peak,t+0.004);
  L.held=true; return true;
}
// Filter während der Note nachführen (Spielfläche Y): relativ zur Grundhelligkeit beim Anschlag
function liveAcidFilter(tr,cut){
  const L=tr._live; if(!L || !audioCtx) return;
  L.f.detune.setTargetAtTime(1200*Math.log2((300+cut*4000)/(300+L.baseY*4000)), audioCtx.currentTime, 0.02);
}
function liveAcidReso(tr){ if(tr._live) tr._live.f.Q.value=1+(tr.resonance!=null?tr.resonance:0.35)*20; }
function liveAcidOff(tr){
  const L=tr._live; if(!L || !audioCtx) return; const t=audioCtx.currentTime;
  L.a.gain.cancelScheduledValues(t); L.a.gain.setValueAtTime(Math.max(0.0001,L.a.gain.value),t); L.a.gain.setTargetAtTime(0,t,0.03); L.held=false;
}
function liveCosmicOn(tr,n,vel){
  const t=audioCtx.currentTime+0.005, freq=noteFreq(tr.rootNote+n+24);
  const cutoff=700+(tr.cutoff!=null?tr.cutoff:0.62)*7600, envMod=tr.envMod!=null?tr.envMod:0.62, decay=arpDecaySeconds(tr.decay!=null?tr.decay:0.42);
  const width=tr.cosmicWidth!=null?tr.cosmicWidth:0.62, warmth=tr.cosmicWarmth!=null?tr.cosmicWarmth:0.22, air=tr.cosmicAir!=null?tr.cosmicAir:0.18;
  const peak=Math.max(0.0001,Math.min(0.22,vel*tr.vol*0.16));
  const filter=audioCtx.createBiquadFilter(); filter.type='lowpass'; filter.Q.value=0.65+(tr.resonance!=null?tr.resonance:0.22)*3.6;
  filter.frequency.setValueAtTime(Math.min(15000,cutoff*(1.15+envMod*2.25)),t); filter.frequency.setTargetAtTime(Math.max(280,cutoff*0.5),t+0.02,Math.max(0.2,decay));
  const amp=audioCtx.createGain(); amp.gain.setValueAtTime(0.0001,t); amp.gain.linearRampToValueAtTime(peak,t+0.012); amp.gain.setTargetAtTime(peak*0.76,t+0.013,0.2);
  const left=audioCtx.createOscillator(), right=audioCtx.createOscillator(), sub=audioCtx.createOscillator(), shim=audioCtx.createOscillator();
  left.type='sawtooth'; right.type='sawtooth'; sub.type='triangle'; shim.type='sine';
  left.frequency.value=freq; right.frequency.value=freq; sub.frequency.value=freq/2; shim.frequency.value=Math.min(12000,freq*2);
  const det=3+width*15; left.detune.value=-det; right.detune.value=det;
  const lp=audioCtx.createStereoPanner(), rp=audioCtx.createStereoPanner(); lp.pan.value=-(0.15+width*0.62); rp.pan.value=0.15+width*0.62;
  left.connect(lp).connect(filter); right.connect(rp).connect(filter);
  const sg=audioCtx.createGain(); sg.gain.value=0.015+warmth*0.095; sub.connect(sg).connect(filter);
  const hg=audioCtx.createGain(); hg.gain.value=0.002+air*0.025; shim.connect(hg).connect(amp);
  filter.connect(amp).connect(tr.bus);
  const oscs=[left,right,sub,shim]; oscs.forEach(o=>o.start(t));
  let done=false;
  return { rel(){ if(done) return; done=true; const now=audioCtx.currentTime; amp.gain.cancelScheduledValues(now); amp.gain.setValueAtTime(Math.max(0.0001,amp.gain.value),now); amp.gain.setTargetAtTime(0.0001,now,0.12); oscs.forEach(o=>{ try{ o.stop(now+0.8); }catch(e){} }); } };
}
// Stopp: laufende Cosmic-/Piano-Stimmen kurz ausblenden, noch nicht gestartete verwerfen
function stopCosmicVoices(){
  if(!audioCtx) return;
  const now=audioCtx.currentTime;
  TRACKS.forEach(tr=>{
    const list=tr._cosVoices; if(!list || !list.length) return;
    tr._cosVoices=[];
    list.forEach(v=>{ try{
      v.amp.gain.cancelScheduledValues(now);
      if(v.t0>=now){ v.amp.gain.setValueAtTime(0.0001,now); v.oscs.forEach(o=>{ try{o.stop(now);}catch(e){} }); }
      else{
        v.amp.gain.setValueAtTime(Math.max(0.0001,v.amp.gain.value),now);
        v.amp.gain.linearRampToValueAtTime(0.0001,now+0.04);
        v.oscs.forEach(o=>{ try{o.stop(now+0.06);}catch(e){} });
      }
    }catch(e){} });
  });
}
function triggerArpStep(time, tr, degreeSemis, velocity, slide, holdNext, modPos, accent, lenSteps, chordN){
  lenSteps=lenSteps||1;
  const I=trInst(tr);
  if(I && I.trigger){ I.trigger(time,tr,degreeSemis,velocity,lenSteps,modPos,chordN,!!holdNext); return; }   // holdNext = Slide in die nächste Note (Legato)
  ensureArpVoice(tr); // ohne eigenen trigger: Acid-Stimme
  const freq=noteFreq(tr.rootNote + degreeSemis);
  const cutoffBase=300 + (tr.cutoff!=null?tr.cutoff:0.5)*4000;
  const envMod=tr.envMod!=null?tr.envMod:0.5;
  const decaySec=arpDecaySeconds(tr.decay!=null?tr.decay:0.26);
  const dur=stepDuration();
  const offline=(typeof OfflineAudioContext!=='undefined' && audioCtx instanceof OfflineAudioContext);
  let modC0=0, modC1=0;
  if(modPos!=null){
    modC0=autoLfo(modPos)*autoDepth*AUTO_CENTS;
    modC1=autoLfo(modPos+1)*autoDepth*AUTO_CENTS;
  }
  const hq=0;
  const resonance=1 + (tr.resonance!=null?tr.resonance:0.35)*20;
  const isAcc = accent!=null ? accent : velocity>=1.1, aAmt = tr.accentAmt!=null ? tr.accentAmt : 0.5;
  if(accent) velocity*=1+1.06*aAmt; // explizites Accent-Flag: Lautstärke-Anhebung nach Stärke (0,5 = bisher 1,53x)
  const accentBoost = isAcc ? 1+1.4*aAmt : 1; // Filterspitze: 1,7x bei Stärke 0,5 (klassisches 303-"Quack")
  // Gleicher Grund wie bei playMetallicSix: exponentialRampToValueAtTime darf nie 0 als
  // Ziel bekommen, sonst stoppt bei Vol=0 (Fader ganz runter) die komplette Wiedergabe.
  const peakGain = Math.max(0.0001, Math.min(1, velocity*tr.vol*1.1*ARP_LEVEL*(1-0.25*hq)));
  const sliding = !!(slide && tr._arpHeld && tr._arpLastFreq);

  tr._arpFilter.Q.value=resonance;
  tr._arpOsc.frequency.cancelScheduledValues(time);
  tr._arpOsc.detune.cancelScheduledValues(time);
  tr._arpOsc.frequency.setValueAtTime(freq, time); // Zielton; der Glide läuft komplett über detune

  if(sliding){
    // Restversatz eines noch laufenden Glides mitnehmen, damit Slide-Ketten ohne Sprung weiterlaufen
    const resid=(tr._arpOff||0)*Math.exp(-Math.max(0, time-(tr._arpOffT||0))/ARP_SLIDE_TC);
    const cents=1200*Math.log2(tr._arpLastFreq/freq) + resid;
    tr._arpOsc.detune.setValueAtTime(cents, time);
    tr._arpOsc.detune.setTargetAtTime(0, time, ARP_SLIDE_TC);
    tr._arpOff=cents; tr._arpOffT=time;
    // Amp läuft auf der Kurve der ursprünglichen Note weiter (Peak/Start bleiben erhalten)
    const lvl=Math.max(0.0001, tr._arpPeak*Math.exp(-(time-tr._arpEnvT0)/AMP_TAU));
    tr._arpAmp.gain.cancelScheduledValues(time);
    tr._arpAmp.gain.setValueAtTime(lvl, time);
    // Filter bewusst NICHT neu angeschlagen
  } else {
    tr._arpOsc.detune.setValueAtTime(0, time);
    tr._arpOff=0; tr._arpOffT=time;
    tr._arpPeak=peakGain; tr._arpEnvT0=time+0.004;
    tr._arpAmp.gain.cancelScheduledValues(time);
    tr._arpAmp.gain.setValueAtTime(0.0001, time);
    tr._arpAmp.gain.exponentialRampToValueAtTime(peakGain, time+0.004);

    // Filter-Hüllkurve: Sweep von der Spitze (Accent = höher/greller) zurück auf den Boden
    const floorF=Math.max(60, cutoffBase*0.35);
    const peakF=Math.min(12000, floorF*Math.pow(2, envMod*3.03)*accentBoost);
    tr._arpFilter.frequency.cancelScheduledValues(time);
    tr._arpFilter.frequency.setValueAtTime(peakF, time);
    tr._arpFilter.frequency.setTargetAtTime(floorF, time, decaySec/3);
  }
  tr._arpFilter.detune.cancelScheduledValues(time);
  tr._arpFilter.detune.setValueAtTime(modC0, time);
  tr._arpFilter.detune.linearRampToValueAtTime(modC1, time+dur);
  // Gate-Ende: bei gehaltener Note erst nach dem Sicherheitsfenster, sonst nach ARP_GATE
  const ge = holdNext ? time+dur*(lenSteps+0.5) : time+dur*(lenSteps<1 ? lenSteps*ARP_GATE : lenSteps-1+ARP_GATE);
  const lvlEnd=Math.max(0.0008, tr._arpPeak*Math.exp(-(ge-tr._arpEnvT0)/AMP_TAU));
  tr._arpAmp.gain.exponentialRampToValueAtTime(lvlEnd, ge);
  const rEnd=ge+(holdNext?0.02:ARP_REL);
  tr._arpAmp.gain.exponentialRampToValueAtTime(0.0008, rEnd);
  // exponentialRamp kann 0 nicht erreichen: danach sanft auf echte Stille, sonst bleibt die Säge mit −62 dB
  // (+ Resonanzspitze) dauerhaft am Ausgang hängen (Pegel nach Stop, Rauschteppich im Mix).
  if(!holdNext) tr._arpAmp.gain.setTargetAtTime(0, rEnd, 0.008);

  tr._arpLastFreq=freq;
  tr._arpHeld=!!holdNext;
}

// Generiert eine zufällige Acid-Bassline: Random-Walk innerhalb einer
// natürlichen Moll-Tonleiter um die letzte Tonstufe, mit gelegentlichen
// Oktavsprüngen, Accents und Slides — klassisches 303-Feeling.
function generateAcidBasslineCore(tr, from=0, to=PATTERN_LENGTH){
  const scale=(SCALES[tr.scale]||SCALES.minor).semis, sn=scale.length; // Skala der Spur (Standard Moll)
  let lastDegree=0;
  for(let s=from;s<to;s++){
    const beatPos=s%16;
    const p = (beatPos%4===0) ? 0.85 : (beatPos%2===0 ? 0.55 : 0.32);
    if(Math.random()<p){
      const walk=Math.floor(Math.random()*3)-1; // -1, 0, +1 Tonleiterschritt
      lastDegree=Math.max(-sn, Math.min(sn, lastDegree+walk));
      const octaveJump = Math.random()<0.15 ? (Math.random()<0.5?-sn:sn) : 0;
      const degree=lastDegree+octaveJump;
      const scaleIdx=((degree%sn)+sn)%sn;
      const octave=Math.floor(degree/sn);
      tr.notes[s]=scale[scaleIdx]+octave*12;
      tr.steps[s]= Math.random()<0.25 ? VEL_ACCENT : VEL_NORMAL;
      tr.slides[s]=false;
    } else {
      tr.steps[s]=VEL_OFF;
      tr.slides[s]=false;
    }
  }
  // Slide-Flag liegt am Quellton: nur sinnvoll, wenn Quelle UND Folgestep aktiv sind
  for(let s=from;s<to;s++){
    const nx=(s+1)%PATTERN_LENGTH;
    tr.slides[s]= !isPoly(tr) && tr.steps[s]>0 && tr.steps[nx]>0 && Math.random()<0.25;
  }
}
