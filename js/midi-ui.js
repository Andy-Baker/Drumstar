"use strict";
// =========================================================================
// MIDI-KEYBOARD – Oberfläche (#73, Teilung #79, Mockup docs/mockups/issue-79.html Variante B).
// Einstellungen → Werkzeuge → Sheet #midiSheet: Keyboard verwenden, Geräte, Tastatur teilen (Leiste, Teilungspunkt,
// „Taste drücken“, Links = feste Spur, Rechts = gewählte Spur, Oktave je Seite), Ausgleich fürs Einspielen.
// Lampe am Zahnrad (.midi-led). Einspielen nur in die Spur, die in der Piano Roll offen ist (Rec wie mit den
// Bildschirm-Tasten, Ausgleich + Alter der Nachricht zurückgerechnet). Gespeichert geräteweit: localStorage mrm44_midi.
// =========================================================================
const MIDI_LS='mrm44_midi', MIDI_LO=24, MIDI_HI=96; // Leiste C1–C7
const MIDI_NN=['C','C♯','D','D♯','E','F','F♯','G','G♯','A','A♯','H'];
const midiNm=m=>MIDI_NN[m%12]+(Math.floor(m/12)-1);
const midiEsc=t=>String(t).replace(/&/g,'&amp;').replace(/</g,'&lt;');
const midiBlack=m=>[1,3,6,8,10].indexOf(m%12)>=0;
let midiMenu=false;
function midiSave(){
  try{ localStorage.setItem(MIDI_LS, JSON.stringify({on:MIDI.on, lat:MIDI.lat, split:MIDI.split, cut:MIDI.cut, L:MIDI.L, Ro:MIDI.Ro})); }catch(e){}
}
function midiLoadCfg(){
  let c=null; try{ c=JSON.parse(localStorage.getItem(MIDI_LS)||'null'); }catch(e){}
  if(!c || typeof c!=='object') return false;
  const oct=v=>Math.max(-3,Math.min(3,v|0));
  if(isFinite(c.lat)) MIDI.lat=Math.max(0,Math.min(200,+c.lat));
  MIDI.split=!!c.split;
  if(isFinite(c.cut)) MIDI.cut=Math.max(MIDI_LO+1,Math.min(MIDI_HI,c.cut|0));
  if(c.L && typeof c.L==='object') MIDI.L={t:typeof c.L.t==='string'?c.L.t:'', o:oct(c.L.o)};
  MIDI.Ro=oct(c.Ro);
  return !!c.on;
}
// Name/Farbe/Zusatz eines Ziels ({tr} oder {dt})
function midiTDesc(T){
  if(!T) return {name:'–', c:'#3fa9ff', sub:''};
  if(T.tr) return {name:midiEsc(trTitle(T.tr)), c:T.tr.color||'#3fa9ff', sub:trKeyMap(T.tr)?'Tastenbelegung':T.tr.label?trInst(T.tr).name:isPoly(T.tr)?'mehrstimmig':'einstimmig'};
  const r=TRACKS.find(t=>ROW_DT[t.id]===T.dt); return {name:T.dt.name, c:(r&&r.color)||'#3fa9ff', sub:'GM-Belegung'};
}
function midiTId(T){ return !T ? '' : T.tr ? T.tr.id : T.dt.id; }
function midiStrip(){
  const W=[]; for(let m=MIDI_LO;m<=MIDI_HI;m++) if(!midiBlack(m)) W.push(m);
  const ww=100/W.length, L=midiTDesc(midiLeft()).c, R=midiTDesc(midiRight()).c; let h='';
  W.forEach((m,i)=>{ h+='<i class="w" data-m="'+m+'" style="left:'+(i*ww)+'%;width:'+ww+'%;background:'+(m<MIDI.cut?L:R)+'"></i>';
    if(m%12===0) h+='<span class="c" style="left:calc('+(i*ww)+'% + 2px)">C'+(m/12-1)+'</span>'; });
  for(let m=MIDI_LO;m<=MIDI_HI;m++) if(midiBlack(m)){ const i=W.indexOf(m-1); h+='<i class="b" data-m="'+m+'" style="left:'+((i+1)*ww-ww*.32)+'%;width:'+(ww*.64)+'%"></i>'; }
  const ci=W.indexOf(MIDI.cut)>=0 ? W.indexOf(MIDI.cut) : W.indexOf(MIDI.cut-1)+0.68;
  h+='<span class="lb" style="left:4px;background:'+L+'">LINKS</span><span class="lb" style="right:4px;background:'+R+'">RECHTS</span>';
  return h+'<div class="cut" style="left:'+(ci*ww)+'%"><b>'+midiNm(MIDI.cut)+'</b></div>';
}
function midiOctHtml(z){ const o=z==='L'?MIDI.L.o:MIDI.Ro;
  return '<div class="mi-oct"><button class="ib" data-mo="'+z+'-1" aria-label="Oktave tiefer"><svg viewBox="0 0 24 24"><path d="M6 12h12"/></svg></button>'
    +'<b class="'+(o?'':'def')+'">Okt '+(o>0?'+':'')+o+'</b><button class="ib" data-mo="'+z+'1" aria-label="Oktave höher"><svg viewBox="0 0 24 24"><path d="M6 12h12M12 6v12"/></svg></button></div>'; }
function midiRender(){
  const b=$id('midiBody'); if(!b) return;
  const on=MIDI.on, devs=MIDI.inputs, R=midiTDesc(midiRight());
  const chev='<svg viewBox="0 0 24 24"><path d="M6 9l6 6 6-6"/></svg>', dot=c=>'<i class="dot" style="background:'+c+'"></i>';
  let h='<div class="pr-orow"><div class="tx"><b>Keyboard verwenden</b><span>USB-Kabel (OTG) oder Bluetooth</span></div><div class="am-seg" id="midiOn"><button data-v="0" class="'+(on?'':'on')+'">AUS</button><button data-v="1" class="'+(on?'on':'')+'">AN</button></div></div>';
  if(on){
    h+=devs.length ? devs.map(d=>'<div class="mi-dev ok"><i></i><div><b>'+midiEsc(d.name)+'</b><span>verbunden</span></div></div>').join('')
      : '<div class="mi-dev"><i></i><div><b>Kein Gerät gefunden</b><span>'+(MIDI.err==='denied'?'Kein Zugriff – Erlaubnis in Chrome verweigert?':MIDI.err==='nomidi'?'Dieser Browser kann kein MIDI.':'Kabel anstecken. Bluetooth: erst in Android koppeln.')+'</span></div></div>';
    if(MIDI.wake) h+='<div class="mi-wake">Bildschirm einmal antippen, dann klingt das Keyboard.</div>';
    if(!MIDI.split) h+='<div class="mi-tr">Spielt <b>'+dot(R.c)+R.name+'</b>&nbsp;= gewählte Spur</div>';
    h+='<div class="grp">Tastatur teilen</div>'
      +'<div class="pr-orow"><div class="tx"><b>Zwei Bereiche</b><span>links eine feste Spur, rechts die gewählte</span></div><div class="am-seg" id="midiSplit"><button data-v="0" class="'+(MIDI.split?'':'on')+'">AUS</button><button data-v="1" class="'+(MIDI.split?'on':'')+'">AN</button></div></div>';
    if(MIDI.split){
      const L=midiTDesc(midiLeft()), lid=midiTId(midiLeft());
      h+='<div class="mi-strip" id="midiStrip" aria-label="Teilungspunkt (antippen oder ziehen)">'+midiStrip()+'</div>'
        +'<div class="mi-cut"><button class="ib" data-mc="-1" aria-label="Teilung einen Halbton tiefer"><svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg></button>'
        +'<div class="mi-lcd"><small>rechts ab</small>'+midiNm(MIDI.cut)+'</div>'
        +'<button class="ib" data-mc="1" aria-label="Teilung einen Halbton höher"><svg viewBox="0 0 24 24"><path d="M9 5l7 7-7 7"/></svg></button>'
        +'<button class="mi-learn'+(MIDI.learn?' wait':'')+'" id="midiLearn"><svg viewBox="0 0 24 24"><rect x="3" y="6" width="18" height="12" rx="2"/><path d="M8 6v7M12 6v7M16 6v7"/></svg><span>'+(MIDI.learn?'Jetzt Taste am Keyboard …':'Taste drücken')+'</span></button></div>'
        +'<div class="mi-zones"><div class="mi-zone" id="midiZL" style="--zc:'+L.c+'"><div class="zh"><span>Links</span><i class="led"></i></div>'
        +'<button class="mi-tsel" id="midiLSel" aria-haspopup="listbox">'+dot(L.c)+'<span>'+L.name+'<small>'+L.sub+'</small></span>'+chev+'</button>'+midiOctHtml('L')+'</div>'
        +'<div class="mi-zone" id="midiZR" style="--zc:'+R.c+'"><div class="zh"><span>Rechts</span><i class="led"></i></div>'
        +'<div class="mi-tsel fol">'+dot(R.c)+'<span>'+R.name+'<small>folgt der gewählten Spur</small></span></div>'+midiOctHtml('R')+'</div></div>';
      if(midiMenu){
        const opts=TRACKS.filter(t=>t.type==='arp').map(t=>({tr:t})).concat(DRUM_TRACKS.map(d=>({dt:d})));
        h+='<div class="mi-menu" role="listbox">'+opts.map(T=>{ const d=midiTDesc(T), id=midiTId(T);
          return '<button data-mt="'+id+'" class="'+(id===lid?'cur':'')+'">'+dot(d.c)+d.name+'<small>'+d.sub+'</small></button>'; }).join('')+'</div>';
      }
      h+='<div class="hl">Links spielt '+L.name+', rechts '+R.name+'. Rec in der Piano Roll nimmt nur die Spur auf, die dort offen ist.</div>';
    }
    h+='<div class="grp">Einspielen</div>'
      +'<div class="srow"><label>Ausgleich</label><input type="range" min="0" max="200" step="5" id="midiLat" value="'+MIDI.lat+'"><b id="midiLatV">'+MIDI.lat+' ms</b></div>'
      +'<div class="hl">Beim Einspielen rücken Noten um diese Zeit nach vorn. Testgerät ≈ 70 ms.</div>';
  }
  b.innerHTML=h; midiLamp();
}
function midiLamp(){ const l=$id('midiLed'); if(l){ l.hidden=!MIDI.on; l.classList.toggle('on', MIDI.on && MIDI.inputs.length>0); } }
function midiOpen(){ closeSheets(); midiMenu=false; MIDI.learn=null; midiRender(); openSheet('midiSheet'); }
function midiSet(fn){ fn(); midiSave(); midiRender(); }
function midiStripPick(e){
  const r=$id('midiStrip').getBoundingClientRect(), W=[]; for(let m=MIDI_LO;m<=MIDI_HI;m++) if(!midiBlack(m)) W.push(m);
  const i=Math.round((e.clientX-r.left)/r.width*W.length), c=W[Math.max(1,Math.min(W.length-1,i))];
  if(c!==MIDI.cut) midiSet(()=>{ MIDI.cut=c; });
}
let midiDrag=false;
$id('midiBody').addEventListener('pointerdown',e=>{ if(!e.target.closest('#midiStrip')) return; midiDrag=true; midiStripPick(e); });
window.addEventListener('pointermove',e=>{ if(midiDrag && $id('midiStrip')) midiStripPick(e); });
['pointerup','pointercancel'].forEach(t=>window.addEventListener(t,()=>{ midiDrag=false; }));
$id('midiBody').addEventListener('click',e=>{
  const t=e.target, q=s=>t.closest(s);
  if(q('#midiOn [data-v]')){ midiEnable(q('#midiOn [data-v]').dataset.v==='1').then(midiRender); midiSave(); midiRender(); }
  else if(q('#midiSplit [data-v]')) midiSet(()=>{ midiAllOff(); MIDI.split=q('#midiSplit [data-v]').dataset.v==='1'; MIDI.learn=null; midiMenu=false; });
  else if(q('[data-mc]')) midiSet(()=>{ MIDI.cut=Math.max(MIDI_LO+1,Math.min(MIDI_HI,MIDI.cut+ +q('[data-mc]').dataset.mc)); });
  else if(q('[data-mo]')){ const s=q('[data-mo]').dataset.mo, z=s[0], d=+s.slice(1); midiSet(()=>{ midiAllOff();
    if(z==='L') MIDI.L.o=Math.max(-3,Math.min(3,MIDI.L.o+d)); else MIDI.Ro=Math.max(-3,Math.min(3,MIDI.Ro+d)); }); }
  else if(q('#midiLearn')) midiSet(()=>{ MIDI.learn = MIDI.learn ? null : (m=>{ MIDI.cut=Math.max(MIDI_LO+1,Math.min(MIDI_HI,m)); midiSave(); midiRender(); }); });
  else if(q('#midiLSel')){ midiMenu=!midiMenu; midiRender(); }
  else if(q('[data-mt]')) midiSet(()=>{ midiAllOff(); MIDI.L={t:q('[data-mt]').dataset.mt, o:MIDI.L.o}; midiMenu=false; });
});
$id('midiBody').addEventListener('input',e=>{ if(e.target.id!=='midiLat') return; MIDI.lat=+e.target.value; $id('midiLatV').textContent=MIDI.lat+' ms'; midiSave(); });
$id('midiToolBtn').addEventListener('click', midiOpen);
$id('midiX').addEventListener('click', closeSheets);
// Sheet zu (✕, Zurück, Hintergrund) = „Taste drücken“ abbrechen, sonst schluckt später eine Taste unbemerkt
new MutationObserver(()=>{ if(!$id('midiSheet').classList.contains('open')) MIDI.learn=null; }).observe($id('midiSheet'),{attributes:true,attributeFilter:['class']});
$id('midiBack').addEventListener('click', ()=>{ closeSheets(); syncSettingsUI(); openSheet('setSheet'); });
// Engine-Ereignisse: Lampe, Seiten-Lampe, Leiste, Bildschirm-Klaviatur der Piano Roll, Einspielen in die offene Spur
let midiHitT=0;
engineOn('midiState', ()=>{ midiLamp(); if($id('midiSheet').classList.contains('open')) midiRender(); });
engineOn('midiNote', (c,on)=>{
  if(on){ const l=$id('midiLed'); if(l){ l.classList.add('hit'); clearTimeout(midiHitT); midiHitT=setTimeout(()=>l.classList.remove('hit'),90); }
    if(c.z && $id('midiSheet').classList.contains('open')){ const z=$id('midiZ'+c.z), k=document.querySelector('#midiStrip [data-m="'+c.m+'"]');
      if(z){ const d=z.querySelector('.led'); d.classList.add('hit'); setTimeout(()=>d.classList.remove('hit'),120); }
      if(k){ k.classList.add('hit'); setTimeout(()=>k.classList.remove('hit'),150); } } }
  if(!c.tr || !prIsOpen() || c.tr!==prTr) return;
  if(prMode==='play'){ const k=prKb.querySelector('[data-n="'+c.n+'"]'); if(k) k.classList.toggle('down',on); }
  const lag=(MIDI.lat+c.age)/1000;
  if(on){ if(c.n>=PR_LO && c.n<=PR_HI) c.rc=prRecStart(c.tr,c.n,c.vel,lag); }
  else if(c.rc) prRecEnd(c.rc,lag);
});
// Start (aus js/main.js): Werkzeug nur, wo der Browser MIDI kann (nicht iPhone/iPad); eingeschaltet → gleich verbinden
function midiUiInit(){
  const led=document.createElement('i'); led.id='midiLed'; led.className='midi-led'; led.hidden=true; $id('settingsBtn').appendChild(led);
  if(!navigator.requestMIDIAccess) return;
  $id('midiToolBtn').hidden=false;
  if(midiLoadCfg()) midiEnable(true).then(midiLamp);
}
