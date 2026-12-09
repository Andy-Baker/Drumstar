"use strict";
// =========================================================================
// AUDIO-WÄCHTER (#88/#89, ohne DOM)
// Chrome auf Android vergrößert nach Aussetzern (lange im Hintergrund, Bildschirm aus)
// den Ausgabepuffer und behält ihn, bis der AudioContext neu angelegt wird: Pads und
// Live-Spiel reagieren dann spürbar später. Der Wächter merkt sich die Verzögerung beim
// Start, zählt Hänger im Scheduler und baut die Audio-Verbindung bei Bedarf neu auf —
// nur wenn nichts läuft (Stopp, Rückkehr in den Vordergrund ohne Wiedergabe).
// Protokoll der letzten Ereignisse in localStorage 'mrm44_audlog' (Testseite Latenz zeigt es).
// =========================================================================
const AUD={lat0:0, bad:'', p:null, n:0};
const AUD_GROW=0.04, AUD_HANG=0.25;
function audLat(){ return audioCtx ? (audioCtx.baseLatency||0)+(audioCtx.outputLatency||0) : 0; }
let APP_V='?'; // Version fürs Protokoll, setzt js/transport-ui.js
function audLog(ev, x){
  try{ const L=JSON.parse(localStorage.getItem('mrm44_audlog')||'[]');
    L.push(Object.assign({t:new Date().toLocaleString('sv-SE').slice(0,19), ev, lat:Math.round(audLat()*1000), lat0:Math.round(AUD.lat0*1000), bg:BG.on?1:0, v:APP_V}, x||{}));
    localStorage.setItem('mrm44_audlog', JSON.stringify(L.slice(-30))); }catch(e){}
}
// Ausgangswert: kleinster gemessener Wert seit dem Anlegen (outputLatency kommt erst nach dem Anlaufen)
function audSample(){ if(!audioCtx || audioCtx.state!=='running') return; const l=audLat(); if(l>0 && (!AUD.lat0 || l<AUD.lat0)) AUD.lat0=l; }
// Scheduler meldet übersprungene Zeit (Seite/Hauptthread hing)
function audHang(sec){ if(sec<AUD_HANG) return; AUD.bad=AUD.bad||'hang'; audLog('hang',{gap:Math.round(sec*1000)}); }
function audBusy(){
  return isPlaying || (typeof tdOn!=='undefined' && tdOn) || (typeof PF!=='undefined' && PF.st!=='idle')
    || (typeof seMicRecorderNode!=='undefined' && seMicRecorderNode);
}
// Prüfen und ggf. neu aufbauen. Aufruf: Rückkehr in den Vordergrund, nach dem Stopp.
function audioCheck(){
  if(!audioCtx || AUD.p) return AUD.p;
  audSample();
  if(!AUD.bad && AUD.lat0 && audLat()>AUD.lat0+AUD_GROW){ AUD.bad='lat'; audLog('lat'); }
  if(!AUD.bad || audBusy()) return null;
  return audioRebuild(AUD.bad);
}
// Neuer AudioContext mit demselben Aufbau (wie der WAV-Export, nur dauerhaft). Puffer (Samples, Kits) bleiben gültig.
const AUD_TRK_KEYS=['bus','eqHp','eqLow','eqMid','eqHigh','post','panner','analyser','sendGain','delaySendGain','_fxN','_eqIn',
  '_arpOsc','_arpFilter','_arpAmp','_arpLastFreq'];
function audioRebuild(why){
  if(AUD.p) return AUD.p;
  const old=audioCtx, wait=Math.max(0, (gateEnd+0.35-(old?old.currentTime:0))*1000); // Ausblenden nach Stopp mit Rückstau abwarten
  AUD.p=new Promise(r=>setTimeout(r, wait)).then(async()=>{
    if(audBusy()) return false;
    const before=audLat();
    try{ stopCosmicVoices(); }catch(e){}
    TRACKS.forEach(tr=>{ if(typeof synFree==='function') synFree(tr); AUD_TRK_KEYS.forEach(k=>tr[k]=null); tr._arpHeld=false; tr._cosVoices=[]; });
    lastOpenHatGain={}; lastOpenSample={}; gateEnd=0;
    workletReady=null; micWorkletReady=null; audioCtx=null;
    await initAudio();
    if(audioCtx.state!=='running') try{ await audioCtx.resume(); }catch(e){}
    master.gain.value=masterMuted ? 0 : masterVol;
    if(typeof synSync==='function') synSync();
    if(old) try{ await old.close(); }catch(e){}
    AUD.lat0=0; AUD.bad=''; AUD.n++;
    setTimeout(audSample, 400);
    audLog('neu',{why, vorher:Math.round(before*1000)});
    return true;
  }).catch(e=>{ console.warn('Audio-Neuaufbau fehlgeschlagen', e); audLog('fehler',{why, err:String(e)}); return false; })
    .finally(()=>{ AUD.p=null; });
  return AUD.p;
}
