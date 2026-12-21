// Wah-Pedal im Effekt-Gerät „Wah“ (#99, Mockup im Git-Verlauf): Pedal-Fläche, Play/Stopp, Kippen (Neigungssensor).
// Erzeugt keine Audio-Knoten; bewegt den Effekt nur über wahSet (js/fx.js). Eingebaut in fxRenderView (js/sheets.js) bei FXDEF[..].pedal.
const WAH_DEG=40;   // Neigung für den vollen Weg (±20° um die Mitte)
const WAHU={el:null, o:null, f:null, tilt:false, mid:null, now:null, finger:false, wl:null, tm:0};
const WAH_IC={
  play:'<svg class="uic" viewBox="0 0 24 24" aria-hidden="true"><polygon points="7,5 19,12 7,19" fill="currentColor"/></svg>', stop:'<svg class="uic" viewBox="0 0 24 24" aria-hidden="true"><rect x="7" y="7" width="10" height="10" fill="currentColor"/></svg>',
  tilt:'<svg class="uic" viewBox="0 0 24 24" aria-hidden="true"><rect x="8" y="4" width="8" height="16" rx="2" transform="rotate(18 12 12)"/><path d="M3 9a9 9 0 0 0 0 6M21 9a9 9 0 0 1 0 6"/></svg>',
  mid:'<svg class="uic" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="7"/><path d="M12 2v5M12 17v5M2 12h5M17 12h5"/></svg>'};
function wahPedal(o,f){
  const el=document.createElement('div'); el.className='wh';
  el.innerHTML='<div class="wh-pad" role="slider" tabindex="0" aria-label="Wah-Pedal" aria-valuemin="0" aria-valuemax="100"><div class="wh-fill"></div><div class="wh-knob"></div><span class="wh-hz"></span><span class="wh-l">DUMPF</span><span class="wh-r">HELL</span></div>'
    +'<div class="wh-row"><button class="g wh-play"></button><button class="g wh-tilt" aria-pressed="false">'+WAH_IC.tilt+'Kippen</button><button class="q wh-mid" aria-label="Jetzige Haltung = Mitte">'+WAH_IC.mid+'</button></div><div class="wh-msg" role="status"></div>';
  WAHU.el=el; WAHU.o=o; WAHU.f=f; WAHU.finger=false;
  const p=el.querySelector('.wh-pad'), at=e=>{ const r=p.getBoundingClientRect(); wahMove((e.clientX-r.left)/r.width); }, up=()=>{ WAHU.finger=false; };
  p.onpointerdown=e=>{ p.setPointerCapture(e.pointerId); WAHU.finger=true; at(e); }; p.onpointermove=e=>{ if(WAHU.finger) at(e); }; p.onpointerup=up; p.onpointercancel=up;
  p.onkeydown=e=>{ const d={ArrowRight:.05,ArrowUp:.05,ArrowLeft:-.05,ArrowDown:-.05}[e.key]; if(d){ e.preventDefault(); wahMove(wahPo(f.p)+d); } };
  el.querySelector('.wh-play').onclick=()=>$id('playBtn').click();
  el.querySelector('.wh-tilt').onclick=()=>wahTilt(!WAHU.tilt);
  el.querySelector('.wh-mid').onclick=()=>{ if(WAHU.now==null) return; WAHU.mid=WAHU.now; wahMove(.5); };
  wahPlayBtn(isPlaying); wahPaint(); return el;
}
function wahMove(x){ wahSet(WAHU.o,WAHU.f,x); wahPaint(); }
function wahPaint(){
  const el=WAHU.el; if(!el) return; const p=WAHU.f.p, x=wahPo(p), pad=el.querySelector('.wh-pad');
  el.classList.toggle('off',!WAHU.f.on); el.querySelector('.wh-fill').style.width=x*100+'%'; el.querySelector('.wh-knob').style.left='calc(5px + (100% - 10px) * '+x+')';
  el.querySelector('.wh-hz').textContent=fxHz(wahHz(p)); pad.setAttribute('aria-valuenow',Math.round(x*100));
  const t=el.querySelector('.wh-tilt'); t.classList.toggle('on',WAHU.tilt); t.setAttribute('aria-pressed',WAHU.tilt); el.querySelector('.wh-mid').disabled=!WAHU.tilt;
}
function wahPlayBtn(on){ const b=WAHU.el && WAHU.el.querySelector('.wh-play'); if(!b) return; b.innerHTML=(on?WAH_IC.stop:WAH_IC.play)+(on?'Stopp':'Play'); b.classList.toggle('on',on); }
// ---------- Kippen ----------
// Winkel vor/zurück in der aktuellen Bildschirm-Lage
function wahAngle(e){ const a=(((screen.orientation && screen.orientation.angle) ?? window.orientation ?? 0)+360)%360; return a===90 ? -e.gamma : a===270 ? e.gamma : a===180 ? -e.beta : e.beta; }
// Abstand zur Mitte, gefaltet auf ±90°: gamma (Querformat) springt bei aufrechter Haltung von +90 auf −90
function wahDiff(v,mid){ return ((v-mid+90)%180+180)%180-90; }
function wahOri(e){
  if(e.beta==null || e.gamma==null) return;
  if(!$id('klSheet').classList.contains('open') || !WAHU.el.isConnected){ wahTilt(false); return; }   // Fenster zu / andere Ansicht: aus, Pedal bleibt stehen
  const v=WAHU.now=wahAngle(e); if(WAHU.mid==null) WAHU.mid=v; if(WAHU.finger) return;
  const want=Math.max(0,Math.min(1,.5-wahDiff(v,WAHU.mid)/WAH_DEG)), x=wahPo(WAHU.f.p); if(Math.abs(want-x)>.004) wahMove(x+(want-x)*.4);
}
async function wahTilt(on){
  WAHU.tilt=on; clearTimeout(WAHU.tm); WAHU.mid=WAHU.now=null; wahMsg(''); wahPaint();
  window.removeEventListener('deviceorientation',wahOri);
  if(!on){ const w=WAHU.wl; WAHU.wl=null; if(w) w.release().catch(()=>{}); try{ screen.orientation.unlock(); }catch(e){} return; }
  const D=window.DeviceOrientationEvent;
  if(D && D.requestPermission){ let r=''; try{ r=await D.requestPermission(); }catch(e){} if(!WAHU.tilt) return;   // iOS fragt nach
    if(r!=='granted'){ wahTilt(false); wahMsg('Bewegungssensor nicht erlaubt – mit dem Finger geht es trotzdem.'); return; } }
  window.addEventListener('deviceorientation',wahOri);
  WAHU.tm=setTimeout(()=>{ if(WAHU.tilt && WAHU.now==null){ wahTilt(false); wahMsg('Kein Neigungssensor gefunden – bitte mit dem Finger spielen.'); } },1500);
  try{ screen.orientation.lock(screen.orientation.type).catch(()=>{}); }catch(e){}   // geht nur als installierte App, sonst ohne
  wahAwake();
}
// Bildschirm anlassen, solange gekippt wird; der Browser gibt die Sperre beim App-Wechsel frei → danach neu holen
async function wahAwake(){ try{ const w=await navigator.wakeLock.request('screen'); if(WAHU.tilt && (!WAHU.wl || WAHU.wl.released)) WAHU.wl=w; else w.release(); }catch(e){} }
document.addEventListener('visibilitychange',()=>{ if(!document.hidden && WAHU.tilt) wahAwake(); });
function wahMsg(s){ const m=WAHU.el && WAHU.el.querySelector('.wh-msg'); if(m) m.textContent=s; }
transportOn('start',()=>wahPlayBtn(true)); transportOn('stop',()=>wahPlayBtn(false));
