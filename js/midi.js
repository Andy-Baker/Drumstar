"use strict";
// =========================================================================
// MIDI-KEYBOARD (#73, Teilung #79) — Engine ohne DOM. Web MIDI (Android-/Desktop-Chrome) → Live-Stimmen der Spuren.
// Ohne Teilung spielt alles die gewählte Spur; mit Teilung (MIDI.split) spielen Tasten unter MIDI.cut die linke Spur
// (MIDI.L.t = Spur-ID einer Melodiespur oder ID einer Drum-Spur, fehlt sie im Beat → midiLeftDef), ab MIDI.cut die
// gewählte Spur (#79 Variante B). Oktave je Seite (L.o / Ro). Drum-Spuren nach GM-Belegung auf ihre Zeilen.
// Noten sofort bei currentTime, nicht über den Scheduler. Haltepedal (CC64): ohne Teilung alles, mit Teilung nur rechts.
// Ereignisse: engineOn('midiNote',(info,on)=>…) mit info={m,z,tr|row,n,vel,age}, engineOn('midiState',()=>…).
// Einstellungen speichert die Oberfläche (js/midi-ui.js), die Engine hält nur den Zustand.
// =========================================================================
const MIDI={on:false, acc:null, inputs:[], err:'', lat:70, split:false, cut:60, L:{t:'',o:0}, Ro:0,
  act:new Map(), sus:false, susQ:[], learn:null, wake:false}; // wake = Audio pausiert, erst Bildschirm antippen
// GM-Schlagzeug → Zeile ab Werk (rowBase); Spielweise: Pedal-Hi-Hat, Ride-Bell
const MIDI_GM={35:'bd',36:'bd',37:'rs',38:'sd',40:'sd',39:'hc',42:'ch',44:'ch',46:'oh',41:'lt',43:'lt',45:'lt',47:'ht',48:'ht',50:'ht',
  49:'cy',52:'cy',55:'cy',57:'cy',51:'rd',59:'rd',53:'rd',56:'cb',75:'cl',69:'mr',70:'mr'};
const MIDI_GM_ART={44:2,53:1};

function midiEnable(on){
  MIDI.on=!!on;
  if(!MIDI.on){ midiAllOff(); MIDI.learn=null; engineEmit('midiState'); return Promise.resolve(); }
  if(MIDI.acc){ midiBind(); return Promise.resolve(); }
  if(typeof navigator==='undefined' || !navigator.requestMIDIAccess){ MIDI.err='nomidi'; engineEmit('midiState'); return Promise.resolve(); }
  return navigator.requestMIDIAccess().then(acc=>{ MIDI.acc=acc; acc.onstatechange=midiBind; midiBind(); },
    ()=>{ MIDI.err='denied'; engineEmit('midiState'); });
}
// Eingänge (neu) verbinden: alle gleichzeitig hören; beim Abstecken klingende Noten beenden
function midiBind(){
  const n0=MIDI.inputs.length; MIDI.inputs=[]; MIDI.err='';
  if(MIDI.acc) MIDI.acc.inputs.forEach(i=>{ if(i.state==='disconnected') return;
    i.onmidimessage=e=>midiMsg(e.data, typeof performance!=='undefined' && e.timeStamp ? performance.now()-e.timeStamp : 0);
    MIDI.inputs.push({id:i.id, name:i.name||'MIDI-Gerät'}); });
  if(MIDI.inputs.length<n0) midiAllOff();
  engineEmit('midiState');
}
// age = Alter der Nachricht in ms (Zeitstempel des Geräts), zählt beim Einspielen zum Ausgleich
function midiMsg(d, age){
  if(!MIDI.on || !d || d.length<2) return; const c=d[0]&0xf0;
  if(c===0x90 && d[2]>0) midiNoteOn(d[1], d[2]/127, age);
  else if(c===0x80 || c===0x90) midiNoteOff(d[1]);
  else if(c===0xB0 && d[1]===64) midiSustain(d[2]>=64);
  else if(c===0xB0 && (d[1]===120 || d[1]===123)) midiAllOff();
}
// Seite einer Taste: null = keine Teilung
function midiZone(m){ return MIDI.split ? (m<MIDI.cut ? 'L' : 'R') : null; }
function midiOct(z){ return z==='L' ? MIDI.L.o|0 : z==='R' ? MIDI.Ro|0 : 0; }
// Linke Seite ab Werk: Sampler mit Tastenbelegung, sonst Sampler, sonst DRUMS
function midiLeftDef(){
  const s=TRACKS.filter(t=>t.type==='arp' && trInstKey(t)==='sampler');
  const k=s.find(t=>t.smpArt==='keys')||s[0]; return k ? k.id : 'drums';
}
// Ziel einer Seite: {tr} Melodiespur bzw. {dt} Drum-Spur
function midiTarget(id){
  const tr=TRACKS.find(t=>t.id===id && t.type==='arp'); if(tr) return {tr};
  const dt=dtById(id); return dt ? {dt} : null;
}
function midiLeft(){ return midiTarget(MIDI.L.t) || midiTarget(midiLeftDef()); }
function midiRight(){ const tr=TRACKS[activeTrackIdx]; if(!tr) return null; return tr.type==='arp' ? {tr} : {dt:dtOfRow(tr.id)}; }
function midiTargetOf(z){ return z==='L' ? midiLeft() : midiRight(); }
// GM-Taste → Zeile der Drum-Spur (gleiche Zeile ab Werk, sonst gespielte Stimme, sonst Rolle; sonst DRUMS/PERC ab Werk)
function midiDrumRow(dt, m){
  const b=MIDI_GM[m]; if(!b) return null;
  const rows=dt.rows.map(id=>TRACKS.find(t=>t.id===id)).filter(Boolean);
  return rows.find(t=>rowBase(t.id)===b) || rows.find(t=>trVoice(t)===b) || rows.find(t=>trRole(t)===VOICE_ROLE[b])
    || TRACKS.find(t=>t.id===b && ROW_DT[b]) || null;
}
// Halbton der Spur zur MIDI-Taste (passt zu den Tastennamen der Piano Roll, pitchNoteName)
function midiNoteN(tr, m){ return m-33-(tr.rootNote||0)-trOct(tr); }
function midiNoteOn(m, v, age){
  if(!MIDI.on) return;
  if(MIDI.learn){ const f=MIDI.learn; MIDI.learn=null; f(m); return; }
  // Ohne Tipp auf den Bildschirm startet Chrome kein Audio: Note verwerfen statt stauen (sonst alle auf einmal beim Start)
  if(!audioCtx) initAudio();
  if(audioCtx.state!=='running'){ audioCtx.resume(); if(!MIDI.wake){ MIDI.wake=true; engineEmit('midiState'); } return; }
  if(MIDI.wake){ MIDI.wake=false; engineEmit('midiState'); }
  if(MIDI.act.has(m)) midiNoteOff(m);
  const z=midiZone(m), T=midiTargetOf(z), mm=m+12*midiOct(z), vel=Math.max(0.05,Math.min(1,v)); if(!T) return;
  const info={m, z, vel, age:age>0 && age<=250 ? age : 0}; // unplausibler Zeitstempel → 0
  if(T.dt){
    const row=midiDrumRow(T.dt, mm); if(!row) return;
    triggerTrack(row, audioCtx.currentTime+0.005, VEL_GHOST_SOFT+vel*(VEL_ACCENT-VEL_GHOST_SOFT), MIDI_GM_ART[mm]|0);
    info.row=row;
  } else {
    const tr=T.tr, n=midiNoteN(tr, mm); let held=false; MIDI.act.forEach(o=>{ if(o.tr===tr) held=true; });
    if(!tr.bus) return;
    info.tr=tr; info.n=n; info.t0=++midiSeq; info.h=trInst(tr).live(tr, n, vel, held && !isPoly(tr)); // Acid: null (einstimmig, aus über liveAcidOff)
  }
  MIDI.act.set(m, info); engineEmit('midiNote', info, true);
}
let midiSeq=0;
function midiNoteOff(m){
  const c=MIDI.act.get(m); if(!c) return; MIDI.act.delete(m); engineEmit('midiNote', c, false);
  if(!c.tr) return;
  if(MIDI.sus && (!c.z || c.z==='R')) MIDI.susQ.push(c); else midiRel(c, false);
}
// Note loslassen. Einstimmig ohne Griff (Acid): zur zuletzt noch gehaltenen Taste zurückgleiten, sonst aus.
function midiRel(c, fromSus){
  if(c.h){ c.h.rel(); return; }
  let last=null; MIDI.act.forEach(o=>{ if(o.tr===c.tr) last=o; });
  if(!last) liveAcidOff(c.tr);
  else if(!fromSus && c.t0>last.t0) liveAcidOn(c.tr, last.n, last.vel, true); // nur wenn die losgelassene Taste klang
}
function midiSustain(on){ MIDI.sus=!!on; if(!on) MIDI.susQ.splice(0).forEach(c=>midiRel(c, true)); }
function midiAllOff(){ Array.from(MIDI.act.keys()).forEach(midiNoteOff); midiSustain(false); }
