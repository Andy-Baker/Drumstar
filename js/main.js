"use strict";
// Start: läuft als letzte Datei, wenn alle Funktionen geladen sind.
setPatternGroup(patternGroup,false);
transportOn('start', synOnStart); transportOn('start', ()=>setTimeout(audSample, 500)); // #88
transportOn('stop', synOnStop); transportOn('step', synOnStep); // SYNTH (#67)
restoreSampleAssignments().then(psInit, psInit); // Pad-Sets (#117) nach der Pad-Belegung
nbDefault=collectPatternData('Neuer Beat', null); // „Leer, Standard“ = Zustand beim ersten Start
storagePersist(); // dauerhafter Speicher: vor dem Laden der Beats anfordern
restoreLastOpenedOrSeed().then(()=>invTouch(false)).then(restoreLastSong).then(shareCheckHash).then(cloudStart, cloudStart); // #127: Abgleich erst, wenn die Beats geladen sind. // #32: geteilter Link → Sheet
midiUiInit(); // MIDI-Keyboard (#73/#79): Werkzeug zeigen, eingeschaltet → verbinden
// Versionsnummer im Fuß (aus dem ?v= der geladenen index.html = tatsächlich laufender Stand).
// Liegt eine neuere Version im Cache (Service Worker meldet „update-ready“), wird sie antippbar: neu laden.
(function(){
  const el=$id('appVer'); if(!el) return;
  const m=(document.querySelector('script[src*="?v="]')||{}).src; const v=m&&(m.match(/[?&]v=([^&]+)/)||[])[1];
  el.textContent=v?'v'+v:'';
  if(navigator.serviceWorker) navigator.serviceWorker.addEventListener('message',e=>{
    if(!e.data || e.data.type!=='update-ready') return;
    el.textContent=(v?'v'+v+' · ':'')+'Update da, antippen'; el.classList.add('upd'); el.setAttribute('role','button');
    el.onclick=()=>location.reload();
  });
})();
