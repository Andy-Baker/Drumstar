// SYNTH-Spur (#67, Mockup docs/mockups/issue-67.html, Variante B): Plugin-Instrument Oxo Synth2 über den eigenen WebCLAP-Host (js/wclap.js).
// Klang-Engine ohne DOM (Oberfläche: js/synth-ui.js). Felder der Spur (INSTR.synth.fields):
//   synP = Preset-Nummer in plugins/oxo-synth2/patches.json · synD = {Parameter-ID: Wert}, nur Abweichungen vom Preset (wird nur ersetzt, nie verändert).
// Preset-Wert k = Parameter-ID k (k < 99, geprüft in tests/wclap-host.js). Oxo übernimmt clap.state-Laden nicht in den Klang
// und meldet nach einem Preset alte Werte → Drumstar führt die Werte selbst: Preset über die Plugin-Oberfläche + Abweichungen als Ereignisse.
// Pegel je Preset aus levels.json (tools/oxo-levels.js) + SYN_TRIM (gegen KEYS abgeglichen, tests/test-audio.py).
// Ein Worklet-Knoten (= eine Plugin-Instanz) je Spur und AudioContext in tr._syn; Anlegen ~50 ms im Audio-Thread → beim Laden/Anlegen der Spur (synSync).
const SYN_DIR='./plugins/oxo-synth2/', SYN_TRIM=-3;   // dB: Median der Presets ≈ KEYS (Dreiklang, erste 0,55 s; tests/test-synth.py)
const SYN={state:'', err:'', patches:null, levels:null, params:null, mod:null, info:null};
let synLoadP=null, synOnChange=null;   // synOnChange: Oberfläche meldet sich (neu zeichnen, wenn geladen)
function synChanged(){ if(synOnChange) synOnChange(); }
// Plugin + Presets + Pegel laden (einmal). Hauptthread-Instanz SYN.info nur für Reglerliste und Wert-Texte.
function synLoad(){
  if(synLoadP) return synLoadP;
  SYN.state='load'; SYN.err='';
  synLoadP=(async()=>{
    const [pj,lv,mod]=await Promise.all([fetch(SYN_DIR+'patches.json').then(r=>{ if(!r.ok) throw Error('patches '+r.status); return r.json(); }),
      fetch(SYN_DIR+'levels.json').then(r=>r.ok?r.json():{presets:[]}).catch(()=>({presets:[]})), wclapModule(SYN_DIR+'module.wasm')]);
    SYN.patches=pj.banks.flatMap(b=>b.patches.map(p=>Object.assign({bank:b.name},p))); SYN.levels=lv.presets||[]; SYN.mod=mod;
    SYN.info=new DsWclap(mod,{sampleRate:48000, mem:wclapMem(mod)}); SYN.params=SYN.info.params();
    SYN.state='ok'; synChanged();
  })().catch(e=>{ SYN.state='err'; SYN.err=String(e&&e.message||e); synLoadP=null; console.warn('SYNTH:',e); synChanged(); });
  return synLoadP;
}
function synIs(tr){ return !!tr && (tr.inst||tr.id)==='synth'; }
function synIdx(tr){ const n=SYN.patches?SYN.patches.length:1; const i=tr.synP|0; return i>=0 && i<n ? i : 1; }
function synPatch(tr){ return SYN.patches ? SYN.patches[synIdx(tr)] : null; }
function synName(tr){ const p=synPatch(tr); return p ? (p.name||'(ohne Namen)') : 'Oxo Synth2'; }
function synPVal(tr,id){ const p=synPatch(tr); return p && id<99 ? p.values[id] : (SYN.params ? (SYN.params.find(x=>x.id===id)||{def:0}).def : 0); }
function synVal(tr,id){ return tr.synD && tr.synD[id]!=null ? tr.synD[id] : synPVal(tr,id); }
function synLevelDb(tr){ const l=SYN.levels && SYN.levels[synIdx(tr)]; return (l ? l.db : 0)+SYN_TRIM; }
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
    await synLoad(); if(SYN.state!=='ok') throw Error(SYN.err||'Plugin nicht geladen');
    const node=await wclapNode(S.ctx, SYN.mod);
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
  const any=TRACKS.some(synIs); if(any) synLoad();
  SYN_LIVE.forEach(t=>{ if(!TRACKS.includes(t) || !synIs(t)) synFree(t); });
  if(any && audioCtx) TRACKS.forEach(t=>{ if(synIs(t)){ const S=synEnsure(t); if(S && S.g && S.bus!==t.bus){ try{ S.g.disconnect(); }catch(e){} S.g.connect(t.bus); S.bus=t.bus; }
    if(S && S.node && S.sig!==synSig(t)) synApply(t); } });   // geladener Beat mit anderem Preset/Reglern
}
// Preset + Abweichungen + Pegel an das Plugin
function synSig(tr){ return synIdx(tr)+':'+JSON.stringify(tr.synD||{}); }
function synApply(tr){ const S=tr._syn; if(!S || !S.node || !SYN.patches) return; S.sig=synSig(tr);
  S.node.port.postMessage({web:synPatchBuf(synPatch(tr))});
  for(const id in (tr.synD||{})) S.node.port.postMessage({p:[+id, tr.synD[id]]});
  S.g.gain.setTargetAtTime(Math.pow(10,synLevelDb(tr)/20), S.ctx.currentTime, 0.02); }
function synSetPreset(tr,i){ const n=SYN.patches?SYN.patches.length:1; tr.synP=((i%n)+n)%n; tr.synD={}; synApply(tr); }
function synSetParam(tr,id,v){ const d=Object.assign({},tr.synD); if(v===synPVal(tr,id)) delete d[id]; else d[id]=v; tr.synD=d; synPost(tr,{p:[id,v]}); }
function synResetParams(tr){ tr.synD={}; synApply(tr); }
// ---------- Noten ----------
function synKey(tr,n){ return Math.max(0,Math.min(127,33+(tr.rootNote||0)+n+12)); }
function synNote(tr,t,n,v,l){ const k=synKey(tr,n), dur=Math.max(0.08, stepDuration()*Math.max(1,l||1)*0.96), vel=Math.max(0.05,Math.min(1,v||0.8));
  synPost(tr,{n:[1,k,vel],t}); synPost(tr,{n:[0,k,0],t:t+dur}); }
function synLive(tr,n,v){ const k=synKey(tr,n); synPost(tr,{n:[1,k,Math.max(0.05,Math.min(1,v||0.8))]}); return {rel(){ synPost(tr,{n:[0,k,0]}); }}; }
function synPreview(tr){ if(!audioCtx) initAudio(); const t=audioCtx.currentTime+0.05; [12,15,19].forEach(n=>synNote(tr,t,n,0.8,4)); }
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
