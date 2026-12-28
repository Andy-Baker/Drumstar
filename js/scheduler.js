"use strict";
// =========================================================================
// SCHEDULER (Lookahead-Pattern)
// =========================================================================
let isPlaying=false, currentStep=0, nextNoteTime=0;
const AHEAD_FG=0.12, AHEAD_BG=2.0, AHEAD_BG_LOW=0.4, lookahead=25;
let scheduleAheadTime=AHEAD_FG;
// #101: 2 s Vorlauf nur rund um den App-Wechsel. Läuft die Seite im Hintergrund danach regelmäßig weiter
// (Takt-Lücken < BG_GAP ms seit BG_CALM ms), nur noch AHEAD_BG_LOW voraus: jeder vorausgeplante Schlag liegt
// als Knoten im Audio-Graphen und kostet in jedem Audio-Block mit (Messung: +40 % Last bei 2 s).
// Wird die Seite wieder ausgebremst (Lücke), sofort zurück auf 2 s. BG = Messwerte für das Protokoll.
const BG_GAP=250, BG_CALM=4000;
const BG={on:false, t0:0, last:0, calm:0, gap:0, st:null, ct:0, low:0, fx:0, js:0};
// App im Hintergrund (App-Wechsel, #32): Android friert die Seite dabei kurz ein. Dann 2 s im Voraus planen,
// damit die Wiedergabe die Pause ohne Aussetzer überbrückt; sofort nachplanen, solange die Seite noch läuft.
// Zurück im Vordergrund wieder knapp planen (Änderungen sind dann nach höchstens 2 s hörbar).
function transportBackground(bg){
  const now=performance.now();
  if(bg && !BG.on){ if(typeof diagEnter==='function') diagEnter(); BG.on=true; BG.t0=BG.last=BG.calm=now; BG.gap=0; BG.low=0; BG.js=0;
    BG.st=audioCtx&&audioCtx.playbackStats ? audioCtx.playbackStats.toJSON() : null; BG.ct=audioCtx?audioCtx.currentTime:0; }
  else if(!bg && BG.on){ BG.on=false; if(isPlaying && typeof audLog==='function') audLog('bg', bgReport(now)); if(typeof diagLeave==='function') diagLeave(); fxIdleCheck(false); }
  scheduleAheadTime=bg ? AHEAD_BG : AHEAD_FG;
  if(bg && isPlaying && audioCtx) scheduler();
}
// Messwerte eines Hintergrund-Abschnitts: Dauer, größte Takt-Lücke, Aussetzer laut Chrome (playbackStats, ab Chrome 146),
// Gang der Audio-Uhr gegen die Wanduhr (ms; negativ = Audio hinkt hinterher), Zeit mit knappem Vorlauf.
function bgReport(now){
  const r={s:Math.round((now-BG.t0)/1000), gap:Math.round(BG.gap), low:Math.round(BG.low/1000), js:Math.round(BG.js/Math.max(1,(now-BG.t0)/1000))};
  if(typeof diagName==='function' && diagName()){ r.diag=diagName(); r.ctx=DIAG.ctx; r.nps=+(DIAG.notes/Math.max(1,(now-BG.t0)/1000)).toFixed(1); }
  if(audioCtx){ r.gang=Math.round(((audioCtx.currentTime-BG.ct)-(now-BG.t0)/1000)*1000);
    if(BG.st && audioCtx.playbackStats){ const s=audioCtx.playbackStats.toJSON(); r.und=s.underrunEvents-BG.st.underrunEvents; r.undMs=Math.round((s.underrunDuration-BG.st.underrunDuration)*1000); r.latMax=Math.round(s.maximumLatency*1000); } }
  return r;
}
function bgTick(){
  const now=performance.now(), g=now-BG.last; BG.last=now; if(g>BG.gap) BG.gap=g;
  if(now-BG.fx>500){ BG.fx=now; fxIdleCheck(true); } // Hall/Delay abhängen, wenn nichts hineingeht
  if(g>BG_GAP){ BG.calm=now; scheduleAheadTime=AHEAD_BG; return; }
  if(now-BG.calm>BG_CALM){ if(scheduleAheadTime!==AHEAD_BG_LOW) scheduleAheadTime=AHEAD_BG_LOW; BG.low+=g; }
}
// Stopp, während noch weit voraus geplant ist (kurz nach der Rückkehr): Ausgang kurz ausblenden, bis alle
// geplanten Töne begonnen haben, dann sanft wieder auf. Nutzt den vorhandenen Ausgangs-Gain (comp, sonst 1).
let gateEnd=0;
function transportGate(now){
  if(!comp || nextNoteTime-now <= AHEAD_FG+stepDuration()+0.05) return; // normaler Stopp: nichts tun
  const g=comp.gain; gateEnd=nextNoteTime;
  g.cancelScheduledValues(now); g.setValueAtTime(g.value, now); g.linearRampToValueAtTime(0, now+0.03);
  g.setValueAtTime(0, gateEnd); g.linearRampToValueAtTime(1, gateEnd+0.3);
  if(typeof fmHostsClear==='function') fmHostsClear(now+0.03); // vorausgeplante FM-Schläge gar nicht erst rechnen (#101)
}
let timerID=null;
// Takt-Geber im Web Worker: Timer im Hauptthread werden von Rendern/Layout
// blockiert und im Hintergrund-Tab gedrosselt. Der Worker schickt nur Ticks,
// die Planung selbst bleibt hier. Ohne Worker (alter Browser, CSP) → setTimeout.
let tickWorker=null;
try{
  const src="let t=null;onmessage=e=>{clearInterval(t);t=null;if(e.data>0)t=setInterval(()=>postMessage(0),e.data);};";
  tickWorker=new Worker(URL.createObjectURL(new Blob([src],{type:'text/javascript'})));
  tickWorker.onmessage=()=>{ if(isPlaying) scheduler(); };
}catch(e){ tickWorker=null; }

// Transport-Ereignisse: Die Engine (start/stop/scheduler/scheduleStep) kennt keine
// Oberfläche. UI-Teile (Play-Taste, Abspielkopf, Piano Roll) hängen sich hier ein
// (js/transport-ui.js). 'start' kommt vor dem ersten Planen, 'step' je geplantem Step
// ({step,time,isFill,abs}, time = Audio-Zeit, also im Voraus), 'stop' am Ende von stop().
const TRANSPORT_HOOKS={start:[],stop:[],step:[]};
function transportOn(ev,fn){ TRANSPORT_HOOKS[ev].push(fn); }
function transportEmit(ev,a){ const l=TRANSPORT_HOOKS[ev]; for(let i=0;i<l.length;i++) l[i](a); }

function stepDuration(){ return 60/bpm/4; }
// Hält die Delay-Zeit synchron zum Tempo (Viertelnoten-Delay = 4 Steps).
// setTargetAtTime statt hartem Sprung, damit Tempo-Änderungen während des
// Abspielens nicht als hörbarer Klick im Delay-Signal auftauchen.
function updateDelayTime(){ fxDelayUpdate(); }

// ---- Metronom-Klick (optional, unabhängig vom Pattern) ----
// Ein-/ausschaltbar über #tempoClickToggle im Tempo-Overlay. Klingt auf jeder
// Viertelnote (alle 4 Steps), die "1" jedes 4/4-Takts (Step % 16 === 0) wird
// heller/lauter betont. Bewusst NICHT über getBus()/Hall/Delay geroutet und
// NICHT von Humanize/Swing beeinflusst — ein Metronom-Klick soll als feste
// Referenz dienen, nicht Teil des musikalischen Signals sein. Läuft nur live
// (scheduleStep), nicht im Offline-WAV-Export, da renderPatternToWav() einen
// eigenen Trigger-Loop nutzt und scheduleStep() dafür nicht aufruft.
let metronomeClickEnabled=false;
// Einpfeifen (#55): vorübergehend stumm, nicht gespeichert, kein tr.muted. 1 = Melodiespuren, 2 = alle Spuren + Metronom.
let recMute=0;
function playMetronomeClick(time, accented){
  if(!audioCtx) return;
  const osc=audioCtx.createOscillator(); osc.type='square';
  osc.frequency.value = accented ? 1800 : 1100;
  const g=audioCtx.createGain();
  g.gain.setValueAtTime(accented ? 0.5 : 0.3, time);
  g.gain.exponentialRampToValueAtTime(0.001, time+0.045);
  osc.connect(g).connect(master); // direkt auf master, kein Hall/Delay-Send
  osc.start(time); osc.stop(time+0.06);
}
// Stimmgerät (#97): kurzer Glockenton „Saite passt“ (A6 + Glocken-Teiltöne, ~0,45 s), direkt auf master
function playTuneBing(){
  if(!audioCtx) return;
  const t=audioCtx.currentTime+0.01, out=audioCtx.createGain(); out.gain.value=0.25; out.connect(master);
  [[1760,1,0.45],[1760*2.76,0.25,0.18],[1760*5.4,0.08,0.08]].forEach(([f,a,d])=>{
    const o=audioCtx.createOscillator(), g=audioCtx.createGain(); o.frequency.value=f;
    g.gain.setValueAtTime(0,t); g.gain.linearRampToValueAtTime(a,t+0.003); g.gain.setTargetAtTime(0,t+0.006,d/4);
    o.connect(g).connect(out); o.start(t); o.stop(t+d+0.1); });
  setTimeout(()=>out.disconnect(), 900);
}

function scheduleStep(step,time){
  if(typeof DIAG!=='undefined' && DIAG.mute){ transportEmit('step',{step,time,isFill:false,abs:curAbsStep}); return; } // Diagnose #101: keine Noten
  if(metronomeClickEnabled && recMute<2 && step%4===0) playMetronomeClick(time, step%16===0);
  const anySolo=TRACKS.some(t=>t.solo);
  const fillWindowStart=PATTERN_LENGTH-activeFillLength, sd=stepDuration(), odd=step%2===1;
  const inFillWindow = currentLoopIsFill && fillOverride && step>=fillWindowStart;
  transportEmit('step',{step,time,isFill:inFillWindow,abs:curAbsStep});
  TRACKS.forEach(tr=>{
    if(recMute && (recMute===2 || tr.type==='arp')) return;
    if(anySolo ? !tr.solo : tr.muted) return; // Solo sticht Mute: nur solierte Spuren; sonst gilt Mute
    // ---- Feel (systematischer Push/Pull pro Spur) + Humanize (zufälliger Jitter) ----
    // Feel: bewusster, fester Zeitversatz (ms) — z. B. Snare leicht hinter dem Beat für
    // ein "laid back"-Gefühl, oder Kick leicht davor für mehr Drive.
    // Humanize: kleine zufällige Timing- UND Lautstärke-Schwankung pro Hit, simuliert
    // die Unregelmäßigkeit eines echten Schlagzeugers. Wirkt nur auf die Wiedergabe,
    // nicht auf die im Pattern gespeicherte Velocity-Stufe (die bleibt unangetastet).
    const feelSec=(tr.feel||0)/1000;
    if(tr.type==='arp'){
      if(!evStarts(tr,step).length) return;
      if(typeof DIAG!=='undefined' && DIAG.cur) DIAG.notes++;
      evPlay(tr, step, time+feelSec+humJit(), humanize>0 ? (1+(Math.random()*2-1)*0.12*humanize) : 1, curAbsStep);
      return;
    }
    // Drums/Perc: alle Felder des Rasters, die in diesem Step beginnen (gerade = genau eins, #81)
    const fo=inFillWindow ? fillOverride[tr.id] : null, src=drumSrc(tr,step), g=src.g, i0=src.i, steps=src.steps, notes=src.notes;
    const hits=GRID_HITS[g][step&3], t0=g===4 ? time : time-(odd ? sd*swing : 0); // Swing nur im geraden Raster
    for(let h=0;h<hits.length;h++){
      const i=i0+hits[h].k; let v, art=0, rat=1, choke=false;
      const fi=fo ? i-fillFirst : -1;
      if(fi>=0){ v=fo.vel[fi]; if(fo.rat) rat=fo.rat[fi]||1; choke=!!(fo.chokeSteps && fo.chokeSteps[fi]); }
      else { v=steps[i]||0; const n=(notes&&notes[i])||0; art=stArt(n); rat=stRat(n); }
      if(!(v>0)) continue;
      if(typeof DIAG!=='undefined' && DIAG.cur) DIAG.notes++;
      const hitTime=t0+hits[h].off*sd+feelSec+humJit();
      const playVel=humanize>0 ? Math.max(0.05, Math.min(1.5, v*(1+(Math.random()*2-1)*0.12*humanize))) : v;
      if(choke) triggerChokedCrash(hitTime, tr, playVel); // kurz abgeschnittener statt lang ausklingender Crash
      // Wirbel (#46): Treffer verteilt über die Länge dieses Felds (mit Swing: gerade länger, ungerade kürzer)
      else if(rat>1) triggerRat(tr, hitTime, playVel, art, rat, g===4 ? sd*(odd ? 1-swing : 1+swing) : sd*4/g);
      else triggerTrack(tr, hitTime, playVel, art);
    }
  });
}
function humJit(){ return humanize>0 ? (Math.random()*2-1)*0.012*humanize : 0; } // bis zu ±12ms bei voller Stärke
function scheduler(){
  const tj=BG.on ? performance.now() : 0; if(BG.on) bgTick();
  // Hing der Hauptthread länger fest, liegen Steps schon in der Vergangenheit:
  // nicht als Schwall nachspielen, sondern still überspringen (Position bleibt).
  const skip0=nextNoteTime;
  while(nextNoteTime < audioCtx.currentTime - 0.03){
    const swingOffset = (currentStep%2===1) ? stepDuration()*swing : 0;
    if(nextNoteTime + swingOffset >= audioCtx.currentTime) break;
    absStepCounter++;
    nextNoteTime += stepDuration();
    currentStep=seqNext(currentStep);
    if(currentStep===0) onLoopRestart();
  }
  if(nextNoteTime>skip0) audHang(nextNoteTime-skip0); // Hänger merken (#88/#89): Neuaufbau beim nächsten Stopp
  while(nextNoteTime < audioCtx.currentTime + scheduleAheadTime){
    // Swing verschiebt NUR die Position der ungeraden (Off-Beat-)Steps nach
    // hinten — das Grund-Raster (nextNoteTime-Fortschritt) bleibt bei jedem
    // Step exakt gleich lang, damit sich die Gesamt-Pattern-Dauer/das Tempo
    // durch Swing nicht verändert (nur die Betonung innerhalb des Rasters).
    const swingOffset = (currentStep%2===1) ? stepDuration()*swing : 0;
    curAbsStep=absStepCounter;
    scheduleStep(currentStep, nextNoteTime + swingOffset);
    absStepCounter++;
    nextNoteTime += stepDuration();
    currentStep=seqNext(currentStep);
    if(currentStep===0) onLoopRestart();
  }
  if(tj) BG.js+=performance.now()-tj; // Hauptthread-Zeit im Hintergrund (ms je s im Protokoll)
  if(!tickWorker) timerID=setTimeout(scheduler, lookahead);
}
// at = Audio-Zeit des ersten Steps (z. B. nach einem Vorzähler), sonst sofort
function start(at){
  Promise.resolve(AUD.p ? AUD.p.then(()=>initAudio()) : initAudio()).then(()=>{ // läuft gerade ein Audio-Neuaufbau (#88): erst danach
    if(audioCtx.state!=='running') audioCtx.resume();
    if(gateEnd+0.3>audioCtx.currentTime) at=Math.max(at||0, gateEnd+0.3); // Ausgang noch zu (transportGate): danach starten
    isPlaying=true; currentStep=seqStart(); nextNoteTime=at>audioCtx.currentTime ? at : audioCtx.currentTime+0.06;
    TRACKS.forEach(t=>{ t._arpHeld=false; });
    absStepCounter=0;
    loopCount=0; currentLoopIsFill=false; fillOverride=null;
    transportEmit('start');
    scheduler();
    if(tickWorker) tickWorker.postMessage(lookahead);
  });
}
function stop(){
  isPlaying=false; clearTimeout(timerID); fxIdleCheck(false);
  if(audioCtx) transportGate(audioCtx.currentTime);
  if(tickWorker) tickWorker.postMessage(0);
  stopCosmicVoices();
  // Acid-Stimme: gehaltene (Slide-)Noten würden sonst weiterklingen; bereits eingeplante Events werden verworfen
  TRACKS.forEach(t=>{
    if(t._arpAmp && audioCtx){
      const n=audioCtx.currentTime;
      try{
        t._arpAmp.gain.cancelScheduledValues(n);
        t._arpAmp.gain.setValueAtTime(Math.max(0.0001, t._arpAmp.gain.value), n);
        t._arpAmp.gain.exponentialRampToValueAtTime(0.0008, n+0.05);
        t._arpAmp.gain.setTargetAtTime(0, n+0.05, 0.008);
      }catch(e){}
    }
    t._arpHeld=false;
  });
  transportEmit('stop');
  audioCheck(); // #88: nach Hänger oder gewachsener Verzögerung Audio neu aufbauen
}

// =========================================================================
// STANDARD-PATTERN
// =========================================================================
(function seedPattern(){
  const bd=TRACKS.find(t=>t.id==='bd'), sd=TRACKS.find(t=>t.id==='sd');
  const ch=TRACKS.find(t=>t.id==='ch'), oh=TRACKS.find(t=>t.id==='oh');
  [0,8].forEach(s=>bd.steps[s]=VEL_ACCENT); // Kick auf 1 und 3 als Accent, wie vorher
  [4,12].forEach(s=>sd.steps[s]=VEL_NORMAL);
  [0,2,4,6,8,10,12,14].forEach(s=>ch.steps[s]=VEL_NORMAL);
  ch.steps[6]=VEL_GHOST; // Beispiel-Ghost-Note zur Demonstration der neuen Stufen
  oh.steps[15]=VEL_NORMAL;
  TRACKS.forEach(tr=> trUi(tr).ovCells.forEach((c,s)=>updateStepVisual(c, tr.steps[s])));
  selectTrack(0);
  renderPageNav();
  renderLengthChips();
})();

// =========================================================================
// STANDARD-BEATS (optional, per default-beats.json) + "ZULETZT GEÖFFNET"
// =========================================================================
// localStorage statt IndexedDB für diese beiden kleinen Zustände — synchron
// verfügbar, kein eigener DB-Store nötig für zwei simple Werte.
const LAST_PATTERN_KEY='mrm44_lastPatternId';
function rememberLastPattern(id){
  try{ localStorage.setItem(LAST_PATTERN_KEY, id);
    // Zuletzt geöffnet gewinnt: Beat nach einem Song → Start mit dem Beat. Der Song bleibt im Song-Tab offen (nur der Start-Merker geht).
    // Ausnahme: Clip aus dem Song als Beat gespeichert = weiter Arbeit am Song.
    if(!editClip) localStorage.removeItem('mrm44_lastSongId');
  } catch(err){ /* z.B. privater Modus ohne localStorage */ }
}

// Importiert ./default-beats.json (gleiches Format wie ein normaler Export)
// NUR, wenn noch überhaupt keine Beats gespeichert sind — also bei einer
// frischen Installation / einem neuen Gerät, nicht bei jedem Neustart.
// Bewusst so eingeschränkt: bei jedem Start neu zu importieren würde bei
// eigenen Änderungen an gleichnamigen Beats laufend Namenskonflikte /
// umbenannte Duplikate erzeugen. Wer die Datei später aktualisiert, nutzt
// weiterhin den bestehenden Import-Button im Beats-Fenster.
async function importDefaultBeatsIfEmpty(){
  try{
    const existing=await listPatternsFromIndexedDB();
    if(existing.length>0) return; // schon Beats vorhanden -> nichts tun
    const lost=await invLost(); // #125: Speicher verworfen → erst fragen, statt still Demo-Beats einzuspielen
    if(lost && await lossAsk(lost)==='restore') return;
    if(localStorage.getItem('mrm44_noDemo')==='1') return; // „Leer starten“ gewählt
    const res=await fetch('./default-beats.json', {cache:'no-store'});
    if(!res.ok) return; // Datei existiert nicht — kein Fehler, einfach überspringen
    const parsed=await res.json();
    const incoming = Array.isArray(parsed) ? parsed
      : Array.isArray(parsed.patterns) ? parsed.patterns
      : (parsed && Array.isArray(parsed.tracks)) ? [parsed]
      : null;
    if(!incoming || incoming.length===0) return;
    for(const p of incoming){
      if(!p || !p.name || !Array.isArray(p.tracks)) continue;
      await savePatternToIndexedDB(Object.assign({}, p, { id:genId(), savedAt: p.savedAt || Date.now() }));
    }
  } catch(err){ console.warn('Standard-Beats konnten nicht geladen werden:', err); }
}

// Lädt beim Start den zuletzt geöffneten Beat (falls vorhanden), NACHDEM die
// Standard-Beats ggf. eingespielt wurden. Bleibt beim eingebauten Seed-Pattern,
// wenn es keinen "zuletzt geöffneten" Beat gibt oder er nicht mehr existiert
// (z.B. zwischenzeitlich gelöscht).
async function restoreLastOpenedOrSeed(){
  setCurrentLoadedPattern(null, 'Neuer Beat');
  await importDefaultBeatsIfEmpty();
  let lastId=null;
  try{ lastId=localStorage.getItem(LAST_PATTERN_KEY); } catch(err){ /* ignore */ }
  if(!lastId) return;
  try{
    const data=await loadPatternFromIndexedDB(lastId);
    if(data){ applyPatternData(data); setCurrentLoadedPattern(lastId, data.name); pbMarkClean(); }
  } catch(err){ console.warn('Zuletzt geöffneter Beat konnte nicht geladen werden:', err); }
}
