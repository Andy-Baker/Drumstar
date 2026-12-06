// SYNTH-Spuren (#67, #93): Plugin-Instrumente über den eigenen WebCLAP-Host (js/wclap.js). Klang-Engine ohne DOM (Oberfläche: js/synth-ui.js).
// Plugin-Register SYN_PLUG: je Plugin Ordner, Art der Presets und Ladezustand. Welches Plugin eine Spur spielt, sagt ihr Instrument (INSTR[..].plug).
//   oxo   = Oxo Synth2 (Synth1-Nachbau, MIT): Presets patches.json, Preset geht als Oberflächen-Nachricht 8 ans Plugin (synPatchBuf),
//           Preset-Wert k = Parameter-ID k (k < 99). Oxo übernimmt clap.state nicht in den Klang und meldet nach einem Preset alte Werte → Werte führt Drumstar.
//   picoh = PICOH-101 (SH-101-Nachbau, MIT, clap-wrapper-Build): Presets presets.json = {Parameter-ID: Wert}, fehlende = Grundeinstellung; alles über Parameter-Ereignisse.
// Felder der Spur: synP = Preset-Nummer · synD = {Parameter-ID: Wert}, nur Abweichungen vom Preset (wird nur ersetzt, nie verändert).
// Pegel je Preset aus levels.json (tools/oxo-levels.js, tools/picoh-levels.js) + SYN_TRIM.
// Ein Worklet-Knoten (= eine Plugin-Instanz) je Spur und AudioContext in tr._syn; Anlegen im Audio-Thread → beim Laden/Anlegen der Spur (synSync).
const SYN_TRIM=-3;   // dB: Oxo-Median ≈ KEYS (Dreiklang, erste 0,55 s; tests/test-synth.py)
const SYN_PLUG={
  oxo:  {key:'oxo',   name:'Oxo Synth2', dir:'./plugins/oxo-synth2/', kind:'oxo'},
  picoh:{key:'picoh', name:'PICOH-101',  dir:'./plugins/picoh-101/',  kind:'param', fix:{30:0, 31:0}},   // Arpeggio/Hold immer aus (#96)
};
for(const k in SYN_PLUG) Object.assign(SYN_PLUG[k],{state:'', err:'', patches:null, levels:null, params:null, mod:null, info:null, loadP:null});
const SYN=SYN_PLUG.oxo;   // Kurzform für Oxo (Tests)
let synOnChange=null;   // Oberfläche meldet sich (neu zeichnen, wenn geladen)
function synChanged(){ if(synOnChange) synOnChange(); }
function synPlugKey(tr){ const I=tr && INSTR[tr.inst||tr.id]; return I && I.plug || null; }
function synIs(tr){ return !!synPlugKey(tr); }
function synRec(tr){ return SYN_PLUG[synPlugKey(tr)] || SYN; }
// Plugin + Presets + Pegel laden (einmal je Plugin). Hauptthread-Instanz R.info nur für Reglerliste und Wert-Texte.
function synLoad(k){
  const R=typeof k==='object' ? k : SYN_PLUG[k||'oxo']; if(R.loadP) return R.loadP;
  R.state='load'; R.err='';
  R.loadP=(async()=>{
    const [pj,lv,mod]=await Promise.all([fetch(R.dir+(R.kind==='oxo'?'patches.json':'presets.json')).then(r=>{ if(!r.ok) throw Error('Presets '+r.status); return r.json(); }),
      fetch(R.dir+'levels.json').then(r=>r.ok?r.json():{presets:[]}).catch(()=>({presets:[]})), wclapModule(R.dir+'module.wasm')]);
    R.patches=R.kind==='oxo' ? pj.banks.flatMap(b=>b.patches.map(p=>Object.assign({bank:b.name},p))) : pj.presets;
    R.levels=lv.presets||[]; R.mod=mod;
    R.info=new DsWclap(mod,{sampleRate:48000, mem:wclapMem(mod)}); R.params=R.info.params();
    R.state='ok'; synChanged();
  })().catch(e=>{ R.state='err'; R.err=String(e&&e.message||e); R.loadP=null; console.warn('SYNTH '+R.name+':',e); synChanged(); });
  return R.loadP;
}
function synIdx(tr){ const R=synRec(tr), n=R.patches?R.patches.length:1; const i=tr.synP|0; return i>=0 && i<n ? i : Math.min(1,n-1); }
function synPatch(tr){ const R=synRec(tr); return R.patches ? R.patches[synIdx(tr)] : null; }
function synName(tr){ const p=synPatch(tr); return p ? (p.name||'(ohne Namen)') : synRec(tr).name; }
function synDef(R,id){ const q=R.params && R.params.find(x=>x.id===id); return q ? q.def : 0; }
function synPVal(tr,id){ const R=synRec(tr), p=synPatch(tr);
  if(R.kind==='oxo') return p && id<99 ? p.values[id] : synDef(R,id);
  return p && p.v && p.v[id]!=null ? p.v[id] : synDef(R,id); }
function synVal(tr,id){ const F=synRec(tr).fix; if(F && F[id]!=null) return F[id]; return tr.synD && tr.synD[id]!=null ? tr.synD[id] : synPVal(tr,id); }
function synLevelDb(tr){ const R=synRec(tr), l=R.levels && R.levels[synIdx(tr)]; return (l ? l.db : 0)+SYN_TRIM; }
function synPatchBuf(p){ const name=new TextEncoder().encode(p.name||''), b=new ArrayBuffer(4+name.length+99*4+2), v=new DataView(b);
  v.setUint8(0,8); v.setUint16(2,name.length,true); new Uint8Array(b,4,name.length).set(name);
  for(let k=0;k<99;k++) v.setInt32(4+name.length+4*k, p.values[k]??0, true); v.setUint16(4+name.length+99*4, p.ver||0, true); return b; }
// ---------- Knoten je Spur ----------
const SYN_LIVE=new Set();
function synEnsure(tr){
  if(!audioCtx || !synIs(tr)) return null;
  if(tr._syn && tr._syn.ctx===audioCtx) return tr._syn;
  const S={ctx:audioCtx, node:null, g:null, q:[], bus:null}; tr._syn=S; SYN_LIVE.add(tr);
  S.ready=(async()=>{
    const R=synRec(tr); await synLoad(R); if(R.state!=='ok') throw Error(R.err||'Plugin nicht geladen');
    const node=await wclapNode(S.ctx, R.mod);
    if(tr._syn!==S){ node.port.postMessage({destroy:1}); return; }
    if(!tr.bus) ensureTrackBuses();
    const g=S.ctx.createGain(); node.connect(g); g.connect(tr.bus); S.node=node; S.g=g; S.bus=tr.bus;
    synApply(tr); node.port.postMessage({tp:[bpm, isPlaying?1:0, 0]});
    const q=S.q; S.q=null; q.forEach(m=>node.port.postMessage(m));
  })().catch(e=>{ console.warn('SYNTH-Knoten:',e); S.q=null; });
  return S;
}
function synPost(tr,m){ const S=synEnsure(tr); if(!S) return; if(S.node) S.node.port.postMessage(m); else if(S.q) S.q.push(m); }
function synFree(tr){ const S=tr._syn; if(!S) return; tr._syn=null; SYN_LIVE.delete(tr);
  if(S.node){ try{ S.g.disconnect(); }catch(e){} S.node.port.postMessage({destroy:1}); } }
// Nach Laden/Spuränderung: Plugin laden, Knoten für SYNTH-Spuren anlegen, verwaiste freigeben
function synSync(){
  const any=TRACKS.some(synIs); TRACKS.forEach(t=>{ if(synIs(t)) synLoad(synPlugKey(t)); });
  SYN_LIVE.forEach(t=>{ if(!TRACKS.includes(t) || !synIs(t)) synFree(t); });
  if(any && audioCtx) TRACKS.forEach(t=>{ if(synIs(t)){ const S=synEnsure(t); if(S && S.g && S.bus!==t.bus){ try{ S.g.disconnect(); }catch(e){} S.g.connect(t.bus); S.bus=t.bus; }
    if(S && S.node && S.sig!==synSig(t)) synApply(t); } });   // geladener Beat mit anderem Preset/Reglern
}
// Preset + Abweichungen + Pegel an das Plugin
function synSig(tr){ return synIdx(tr)+':'+JSON.stringify(tr.synD||{}); }
function synApply(tr){ const S=tr._syn, R=synRec(tr); if(!S || !S.node || !R.patches) return; S.sig=synSig(tr);
  if(R.kind==='oxo'){ S.node.port.postMessage({web:synPatchBuf(synPatch(tr))}); for(const id in (tr.synD||{})) S.node.port.postMessage({p:[+id, tr.synD[id]]}); }
  else R.params.forEach(q=>S.node.port.postMessage({p:[q.id, synVal(tr,q.id)]}));   // alle Regler: Preset bzw. Abweichung
  S.gv=null; synGain(tr); }
// Pegel = Preset-Pegel × Spur-Lautstärke (Mixer-Fader, #98); ab Werk tr.vol 0,85 = gemessener Pegel
const SYN_VOL0=0.85;
function synGain(tr){ const S=tr._syn; if(!S || !S.g) return; const v=Math.pow(10,synLevelDb(tr)/20)*Math.max(0,tr.vol??SYN_VOL0)/SYN_VOL0;
  if(S.gv===v) return; S.gv=v; S.g.gain.setTargetAtTime(v, S.ctx.currentTime, 0.02); }
function synSetPreset(tr,i){ const R=synRec(tr), n=R.patches?R.patches.length:1; tr.synP=((i%n)+n)%n; tr.synD={}; synApply(tr); }
function synSetParam(tr,id,v){ const d=Object.assign({},tr.synD); if(v===synPVal(tr,id)) delete d[id]; else d[id]=v; tr.synD=d; synPost(tr,{p:[id,v]}); }
function synResetParams(tr){ tr.synD={}; synApply(tr); }
// ---------- Noten ----------
function synKey(tr,n){ return Math.max(0,Math.min(127,33+(tr.rootNote||0)+n+12)); }
// slide (#94): Note hält über den Anfang der nächsten hinaus (Legato) → Portamento „auto“ des Plugins gleitet. ½ Step Überlappung deckt Swing ab.
function synNote(tr,t,n,v,l,slide){ const L=Math.max(1,l||1), k=synKey(tr,n), dur=Math.max(0.08, stepDuration()*(slide ? L+0.5 : L*0.96)), vel=Math.max(0.05,Math.min(1,v||0.8));
  synGain(tr);
  synPost(tr,{n:[1,k,vel],t}); synPost(tr,{n:[0,k,0],t:t+dur}); }
function synLive(tr,n,v){ const k=synKey(tr,n); synGain(tr); synPost(tr,{n:[1,k,Math.max(0.05,Math.min(1,v||0.8))]}); return {rel(){ synPost(tr,{n:[0,k,0]}); }}; }
function synPreview(tr){ if(!audioCtx) initAudio(); const t=audioCtx.currentTime+0.05;
  if(isPoly(tr)) [12,15,19].forEach(n=>synNote(tr,t,n,0.8,4));
  else { const d=stepDuration(); [[0,12],[2,12],[3,24],[4,19],[6,12]].forEach(([s,n])=>synNote(tr,t+s*d,n,s===3?1:0.8,1)); } }   // einstimmig: kurze Bass-Figur
// Transport (Arpeggiator, LFO-/Delay-Sync)
let synBpmSent=0;
function synTransport(play,t){ synBpmSent=bpm; SYN_LIVE.forEach(tr=>{ if(TRACKS.includes(tr)) synPost(tr, t!=null ? {tp:[bpm,play?1:0,0],t} : {tp:[bpm,play?1:0,0]}); }); }
function synOnStart(){ synSync(); synTransport(true, nextNoteTime); }
function synOnStop(){ SYN_LIVE.forEach(tr=>{ synPost(tr,{off:1}); }); synTransport(false); }
function synOnStep(){ if(bpm!==synBpmSent && SYN_LIVE.size) synTransport(true); }
// ---------- WAV-Export (renderPatternToWav): eigene Instanzen im OfflineAudioContext ----------
async function synExportPrep(){
  const ts=TRACKS.filter(synIs); if(!ts.length) return null;
  const bak=ts.map(tr=>[tr,tr._syn]); ts.forEach(tr=>{ tr._syn=null; synEnsure(tr); });
  await Promise.all(ts.map(tr=>tr._syn.ready)); ts.forEach(tr=>synPost(tr,{tp:[bpm,1,0]}));
  return bak;
}
async function synExportFlush(bak){ if(!bak) return; await Promise.all(bak.map(([tr])=>tr._syn&&tr._syn.node ? wclapAsk(tr._syn.node,'ping') : null)); }
function synExportDone(bak){ if(!bak) return; bak.forEach(([tr,S])=>{ const o=tr._syn; if(o&&o.node) o.node.port.postMessage({destroy:1}); tr._syn=S; if(S) SYN_LIVE.add(tr); }); }
