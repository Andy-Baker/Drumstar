"use strict";
// =========================================================================
// TRANSPORT-AKTIONEN
// =========================================================================
// Generiert ein neues Zufalls-Pattern für EINE Spur — genutzt vom globalen
// Random-Button (über alle Nicht-Arp-Spuren) und vom Pro-Spur-🎲-Button.
function randomizeTrackPattern(tr, from=0, to=trCells(tr)){
  const km=trKeyMap(tr); // Tastenbelegung (#76): Treffer nur auf belegten Tasten, betonte Zählzeiten häufiger
  if(km){ const keys=Object.keys(km).map(Number); tr.events=tr.events.filter(e=>e.s<from || e.s>=to);
    if(keys.length) for(let s=from;s<to;s++){ const p=s%4===0 ? 0.7 : s%2===0 ? 0.35 : 0.2; if(Math.random()<p) tr.events.push({s, n:keys[Math.floor(Math.random()*keys.length)], l:1, v:s%4===0 ? 0.95 : 0.7, a:false}); }
    tr._idx=null; evTouch(tr); return; }
  if(tr.type==='arp'){ generateAcidBassline(tr, from, to); return; }
  if(gridN!==4){ randomizeGrid(tr, from, to); return; }
  for(let s=from;s<to;s++){
    const beatPos = s%16; // Rhythmus-Gewichtung bleibt pro Takt (16 Steps) gleich
    const role=trRole(tr); // nach Rolle statt fester ID (#2)
    const p = role==='kick'? (beatPos%4===0?0.85:0.12) :
              role==='snare'? (beatPos%8===4?0.9:0.05) :
              role==='hat'? 0.55 :
              role==='ride'? (beatPos%2===0?0.8:0.15) : 0.12;
    const hit=Math.random()<p;
    // gelegentlich ein Ghost-Note statt vollem Hit für lebendigere Zufalls-Patterns
    tr.steps[s]= hit ? (Math.random()<0.15 ? VEL_GHOST : VEL_NORMAL) : VEL_OFF;
    if(tr.notes) tr.notes[s]= (trVoice(tr)==='rd' && hit && beatPos%4===0 && Math.random()<0.25) ? 1 : 0; // Ride: ab und zu Bell auf der Zählzeit
  }
}
// Würfeln im Triolen-/Quintolen-Raster (#81): Hi-Hat/Ride ziehen je Wurf einen Puls (Triole: Achtel-Shuffle 1·5, 16tel-Shuffle 1·3·4·6
// oder durchlaufende Achteltriolen; Quintole: alle fünf oder 3+2), dazwischen selten; Kick/Snare auf den Schlägen, Ghosts dazwischen.
const RND_PULSE={6:[[0,4],[0,2,3,5],[0,2,4]], 5:[[0,1,2,3,4],[0,3]]};
function randomizeGrid(tr, from, to){
  const g=gridN, role=trRole(tr), P=RND_PULSE[g], pulse=P[Math.floor(Math.random()*P.length)];
  for(let s=from;s<to;s++){
    const k=s%g, b=Math.floor(s/g)%4, on=pulse.includes(k); let p, ghost=0.15;
    if(role==='kick'){ p=k===0 ? (b%2===0?0.85:0.3) : on ? 0.15 : 0.03; }
    else if(role==='snare'){ p=k===0 ? (b%2===1?0.9:0.03) : 0.1; if(k) ghost=0.8; }
    else if(role==='hat') p=on ? 0.9 : 0.05;
    else if(role==='ride') p=on ? 0.85 : 0.04;
    else p=on ? 0.14 : 0.04;
    const hit=Math.random()<p;
    tr.steps[s]=hit ? (Math.random()<ghost ? VEL_GHOST : VEL_NORMAL) : VEL_OFF;
    if(tr.notes) tr.notes[s]=(trVoice(tr)==='rd' && hit && k===0 && Math.random()<0.25) ? 1 : 0;
  }
}
// =========================================================================
// MIKROFON — Zugriff für Sample-Editor (Aufnahme) und Tempo erkennen. Die frühere SAMPLE-Spur
// ist seit #8 durch den Sampler ersetzt (js/sampler.js).
// =========================================================================
const MAX_REC_SECONDS=4;
let micStream=null;

async function ensureMicStream(){
  // Android beendet den Mikro-Track manchmal (Hintergrund, Rechte) → dann neu holen statt Stille aufzunehmen
  if(micStream && micStream.getAudioTracks().some(t=>t.readyState==='live')) return micStream;
  micStream = await navigator.mediaDevices.getUserMedia({
    audio:{ echoCancellation:false, noiseSuppression:false, autoGainControl:false }
  });
  return micStream;
}

// Mikro mitlesen (Stimmgerät #97): onChunk(Float32Array) je Block; gibt eine Stopp-Funktion zurück.
// Voraussetzung: initAudio() und ensureMicStream() sind durch.
function micTapOpen(onChunk){
  const src=audioCtx.createMediaStreamSource(micStream), sink=audioCtx.createGain(); sink.gain.value=0;
  let node;
  if(useMicWorklet){ node=new AudioWorkletNode(audioCtx,'mic-tap',{numberOfInputs:1,numberOfOutputs:1,outputChannelCount:[1]}); node.port.onmessage=e=>onChunk(e.data.d); }
  else { node=audioCtx.createScriptProcessor(2048,1,1); node.onaudioprocess=ev=>onChunk(new Float32Array(ev.inputBuffer.getChannelData(0))); }
  src.connect(node).connect(sink).connect(audioCtx.destination);
  return ()=>{ try{ src.disconnect(); node.disconnect(); sink.disconnect(); }catch(e){} if(node.port) node.port.onmessage=null; else node.onaudioprocess=null; };
}

// Mikro-Eingang + Lautsprecher-Ausgang: um so viel kommt ein im Takt gespielter/gepfiffener Ton
// später im Mikro an, als der Klang geplant war (Tempo erkennen, Einpfeifen #55)
function micLatency(){
  let inp=0; try{ const st=micStream&&micStream.getAudioTracks()[0].getSettings(); if(st&&st.latency>0) inp=st.latency; }catch(e){}
  return (audioCtx.baseLatency||0)+(audioCtx.outputLatency||0)+inp;
}
function micErrorMessage(err){
  const inIframe = (()=>{ try{ return window.self!==window.top; }catch(e){ return true; } })();
  if(!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia){
    return inIframe ? 'Vorschau blockiert Mikro' : 'Browser unterstützt kein Mic-Recording';
  }
  switch(err && err.name){
    case 'NotAllowedError':
      return inIframe ? 'Vorschau blockiert Mikro' : 'Zugriff abgelehnt — Browser-Einstellungen prüfen';
    case 'NotFoundError':
      return 'Kein Mikrofon gefunden';
    case 'NotReadableError':
      return 'Mikro von anderer App belegt';
    case 'SecurityError':
      return 'Nur über HTTPS/localhost möglich';
    default:
      return inIframe ? 'Vorschau blockiert Mikro' : 'Mikro-Zugriff fehlgeschlagen';
  }
}

// ---- WAV-Encoding (für IndexedDB-Speicherung als Blob und WAV-Export) ----
// fmt: 16 (Standard) | 24 = PCM, gekürzt auf ±1 · 'f32' = 32-Bit-Float (Format 3), ungekürzt (Pegel über 0 dB bleiben, #124)
function audioBufferToWavBlob(buffer, fmt){
  const flt=fmt==='f32', bits=flt ? 32 : fmt===24 ? 24 : 16;
  const numCh=buffer.numberOfChannels, sr=buffer.sampleRate, len=buffer.length;
  const bytesPerSample=bits/8, blockAlign=numCh*bytesPerSample;
  const dataSize=len*blockAlign, head=flt ? 58 : 44; // Float: fmt-Block 18 Byte + fact-Block
  const ab=new ArrayBuffer(head+dataSize);
  const dv=new DataView(ab);
  const writeStr=(o,s)=>{ for(let i=0;i<s.length;i++) dv.setUint8(o+i,s.charCodeAt(i)); };
  writeStr(0,'RIFF'); dv.setUint32(4,head-8+dataSize,true); writeStr(8,'WAVE');
  writeStr(12,'fmt '); dv.setUint32(16,flt ? 18 : 16,true); dv.setUint16(20,flt ? 3 : 1,true);
  dv.setUint16(22,numCh,true); dv.setUint32(24,sr,true);
  dv.setUint32(28,sr*blockAlign,true); dv.setUint16(32,blockAlign,true); dv.setUint16(34,bits,true);
  let off=36;
  if(flt){ dv.setUint16(36,0,true); writeStr(38,'fact'); dv.setUint32(42,4,true); dv.setUint32(46,len,true); off=50; }
  writeStr(off,'data'); dv.setUint32(off+4,dataSize,true); off+=8;
  const chans=[]; for(let c=0;c<numCh;c++) chans.push(buffer.getChannelData(c));
  for(let i=0;i<len;i++){
    for(let c=0;c<numCh;c++){
      const v=chans[c][i];
      if(flt){ dv.setFloat32(off, Number.isFinite(v) ? v : 0, true); off+=4; continue; }
      const s=Math.max(-1,Math.min(1,v||0));
      if(bits===24){ const x=Math.round(s<0 ? s*0x800000 : s*0x7fffff); dv.setUint8(off,x&255); dv.setUint8(off+1,(x>>8)&255); dv.setUint8(off+2,(x>>16)&255); off+=3; }
      else { dv.setInt16(off, s<0? s*0x8000 : s*0x7fff, true); off+=2; }
    }
  }
  return new Blob([ab],{type:'audio/wav'});
}
