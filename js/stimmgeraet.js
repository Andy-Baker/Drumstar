"use strict";
// =========================================================================
// STIMMGERÄT — Oberfläche (#97, Mockups docs/mockups/stimmgeraet.html A+D, stimmgeraet-analog.html A „träge“)
// Einstieg: Einstellungen → Werkzeuge → Stimmgerät, Abkürzung: Beat-Anzeige oben 1 s halten.
// Zifferblatt: Variante A „Creme, beleuchtet“. Erkennung js/tuner.js (TunerState), Mikro über micTapOpen, Bing über playTuneBing (js/scheduler.js).
// Zeigerinstrument: Nadel als Feder-Masse-Dämpfer (VU: 99 % in ~0,3 s, ~1,5 % Überschwingen),
// ohne Ton am Anschlagstift links. Messung alle ~45 ms, Nadel jedes Bild.
// =========================================================================
const TUN={ on:false, stop:null, T:null, ring:null, w:0, filled:0, buf:new Float32Array(8192), raf:0, lastM:0, lastF:0,
  frozen:0, pick:-1, ref:440, snd:true, N:{th:0, v:0, tgt:0, jit:0} };
const TUN_NAMES=['C','C♯','D','D♯','E','F','F♯','G','G♯','A','B','H'];
const TUN_STRS=[['E','tief'],['A','A2'],['D','D3'],['G','G3'],['H','H3'],['E','hoch']];
const TUN_CX=160, TUN_CY=236, TUN_RS=176, TUN_DEG=48, TUN_PIN=-55, TUN_W=15.5, TUN_Z=0.8;
TUN.N.th=TUN.N.tgt=TUN_PIN;
try{ TUN.snd=localStorage.getItem('mrm44_tunSnd')!=='0'; const r=+localStorage.getItem('mrm44_tunRef'); if(r>=430&&r<=450) TUN.ref=r; }catch(e){}

const tunAng=c=>c/50*TUN_DEG;
function tunP(a,r){ const x=a*Math.PI/180; return [TUN_CX+r*Math.sin(x), TUN_CY-r*Math.cos(x)]; }
function tunArc(a1,a2,r){ const [x1,y1]=tunP(a1,r),[x2,y2]=tunP(a2,r); return `M${x1.toFixed(1)} ${y1.toFixed(1)} A${r} ${r} 0 0 1 ${x2.toFixed(1)} ${y2.toFixed(1)}`; }
function tunFaceSvg(){
  const RS=TUN_RS, f=v=>v.toFixed(1);
  let s=`<svg viewBox="0 0 320 214" class="tun-face" aria-hidden="true"><defs>
   <radialGradient id="tunFg" cx="50%" cy="85%" r="85%"><stop offset="0" stop-color="#fff3d6"/><stop offset=".6" stop-color="#f0d9a3"/><stop offset="1" stop-color="#c99a52"/></radialGradient>
   <linearGradient id="tunGl" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".16"/><stop offset=".38" stop-color="#fff" stop-opacity=".05"/><stop offset=".39" stop-color="#fff" stop-opacity="0"/></linearGradient>
   <linearGradient id="tunVg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity=".35"/><stop offset=".25" stop-color="#000" stop-opacity="0"/></linearGradient>
   <filter id="tunSh" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="1.6"/></filter>
   <radialGradient id="tunLed"><stop offset="0" stop-color="#fff" stop-opacity=".9"/><stop offset=".35" stop-color="currentColor"/><stop offset="1" stop-color="currentColor" stop-opacity="0"/></radialGradient>
  </defs><rect width="320" height="214" fill="url(#tunFg)"/><rect width="320" height="214" class="tun-flash" fill="rgba(255,190,90,.55)" opacity="0"/>`;
  s+=`<path d="${tunArc(-TUN_DEG,TUN_DEG,RS)}" class="tun-pr" stroke-width="1.4" fill="none"/>`;
  s+=`<path d="${tunArc(tunAng(-5),tunAng(5),RS-7)}" stroke="#2e8b3e" stroke-width="9" fill="none" opacity=".85"/>`;
  s+=`<path d="${tunArc(-TUN_DEG,tunAng(-30),RS-4)}" stroke="#c4321e" stroke-width="4" fill="none"/><path d="${tunArc(tunAng(30),TUN_DEG,RS-4)}" stroke="#c4321e" stroke-width="4" fill="none"/>`;
  for(let c=-50;c<=50;c++){
    if(c%2 && Math.abs(c)>10) continue;
    const big=c%10===0, mid=c%5===0, a=tunAng(c), [x1,y1]=tunP(a,RS), [x2,y2]=tunP(a,RS+(big?12:mid?8:4));
    s+=`<line x1="${f(x1)}" y1="${f(y1)}" x2="${f(x2)}" y2="${f(y2)}" class="tun-pr" stroke-width="${big?1.8:mid?1.3:.8}"/>`;
  }
  for(let c=-50;c<=50;c+=10){ const [x,y]=tunP(tunAng(c),RS+22); s+=`<text x="${f(x)}" y="${f(y+4)}" text-anchor="middle" font-size="${c?11:14}" class="tun-tx" transform="rotate(${f(tunAng(c)*.6)} ${f(x)} ${f(y)})">${Math.abs(c)}</text>`; }
  s+=`<text x="98" y="153" text-anchor="middle" font-size="20" class="tun-tx" opacity=".8">♭</text><text x="222" y="153" text-anchor="middle" font-size="20" class="tun-tx" opacity=".8">♯</text>`;
  s+=`<text x="160" y="96" text-anchor="middle" font-size="10" letter-spacing="3" class="tun-tx" opacity=".75">CENT</text><text x="160" y="128" text-anchor="middle" font-size="11" letter-spacing="4" class="tun-tx" opacity=".55">DRUMSTAR · TUNER</text>`;
  [['F',118,9,'#c4321e'],['O',160,11,'#2e8b3e'],['S',202,9,'#c4321e']].forEach(([k,x,r,c])=>{ s+=`<g class="tun-led" data-l="${k}" style="color:${c}" opacity=".15"><circle cx="${x}" cy="146" r="${r}" fill="url(#tunLed)"/><circle cx="${x}" cy="146" r="${r*.36}" fill="currentColor"/></g>`; });
  const [px,py]=tunP(TUN_PIN-1.6,RS-26); s+=`<circle cx="${f(px)}" cy="${f(py)}" r="2.6" class="tun-pin"/>`;
  const L=RS+14, nd=`M${TUN_CX-1.6} ${TUN_CY} L${TUN_CX-.45} ${TUN_CY-L} L${TUN_CX+.45} ${TUN_CY-L} L${TUN_CX+1.6} ${TUN_CY} Z`, rot=`rotate(${TUN_PIN} ${TUN_CX} ${TUN_CY})`;
  s+=`<g class="tun-ns" transform="${rot}"><path d="${nd}" fill="rgba(60,30,0,.35)" filter="url(#tunSh)" transform="translate(4 3)"/></g><g class="tun-nn" transform="${rot}"><path d="${nd}" fill="#141210"/></g>`;
  s+=`<path d="M0 214 L0 182 Q160 150 320 182 L320 214 Z" fill="#17130f"/><path d="M0 182 Q160 150 320 182" stroke="#fff" stroke-opacity=".08" fill="none"/>`;
  s+=`<rect x="122" y="170" width="76" height="38" rx="5" fill="#1b140b" stroke="#000" stroke-opacity=".6"/><text class="tun-nt" x="160" y="199" text-anchor="middle" font-size="30" opacity=".25">–</text>`;
  s+=`<rect width="320" height="214" fill="url(#tunVg)"/><rect width="320" height="214" fill="url(#tunGl)"/></svg>`;
  return s;
}

function tunBuild(){
  const b=$id('tunBody'); if(b.dataset.built) return; b.dataset.built=1;
  b.innerHTML=`<div class="tun-m"><i class="scr a"></i><i class="scr b"></i><i class="scr c"></i><i class="scr d"></i>
    <span class="tun-tag" id="tunTag"></span>
    <button class="tun-snd" id="tunSnd" aria-label="Ton bei passender Saite"><svg class="uic" viewBox="0 0 24 24"><path d="M4 9v6h4l5 4V5L8 9z"/><path class="w" d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/><path class="x" d="M17 9l5 6M22 9l-5 6"/></svg></button>
    ${tunFaceSvg()}</div>
   <div class="tun-st" id="tunSt">Saite anschlagen</div><div class="tun-hz" id="tunHz"></div>
   <div class="tun-strs" id="tunStrs"><button data-s="-1" class="on">AUTO<small>alle</small></button>${TUN_STRS.map(([n,s],i)=>`<button data-s="${i}">${n}<small>${s}</small></button>`).join('')}</div>
   <div class="tun-bot"><div class="tun-ref" id="tunRef"><button data-d="-1" aria-label="Kammerton tiefer">−</button><span><b id="tunRefV"></b><small>KAMMERTON A</small></span><button data-d="1" aria-label="Kammerton höher">+</button></div>
    <button class="tun-mic" id="tunMic"><svg class="uic" viewBox="0 0 24 24"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg><span>MIKRO</span></button></div>
   <div class="tun-err" id="tunErr"></div>`;
  $id('tunSnd').classList.toggle('on',TUN.snd);
  $id('tunSnd').onclick=()=>{ TUN.snd=!TUN.snd; $id('tunSnd').classList.toggle('on',TUN.snd); try{ localStorage.setItem('mrm44_tunSnd',TUN.snd?'1':'0'); }catch(e){} if(TUN.snd&&audioCtx) playTuneBing(); };
  $id('tunStrs').onclick=e=>{ const t=e.target.closest('button'); if(!t) return; TUN.pick=+t.dataset.s; $id('tunStrs').querySelectorAll('button').forEach(x=>x.classList.toggle('on',x===t)); };
  $id('tunRef').onclick=e=>{ const t=e.target.closest('button'); if(!t) return; TUN.ref=Math.max(430,Math.min(450,TUN.ref+ +t.dataset.d)); try{ localStorage.setItem('mrm44_tunRef',TUN.ref); }catch(e){} tunRefUi(); };
  $id('tunMic').onclick=()=> TUN.on? tunStop() : tunStart();
  tunRefUi();
}
function tunRefUi(){ $id('tunRefV').textContent=TUN.ref; $id('tunRef').classList.toggle('off',TUN.ref!==440); }   // ≠ 440 auffällig (#97)

function tunOpen(){
  tunBuild(); closeSheets(); openSheet('tunSheet'); tunShow(null);
  TUN.N.th=TUN_PIN; TUN.N.v=0; tunNeedle(0);
  tunStart();
}
async function tunStart(){
  $id('tunErr').textContent='';
  try{
    await Promise.resolve(initAudio());
    if(audioCtx.state!=='running') await audioCtx.resume();
    await ensureMicStream();
  }catch(err){ $id('tunErr').textContent=micErrorMessage(err); tunUi(); tunLoopStart(); return; }
  if(!$id('tunSheet').classList.contains('open')) return;
  if(isPlaying) stop();                                    // eigener Klang würde mitgehört
  const N=Math.round(audioCtx.sampleRate*2); TUN.ring=new Float32Array(N); TUN.w=0; TUN.filled=0; TUN.T=new TunerState();
  TUN.stop=micTapOpen(c=>{ const r=TUN.ring, n=r.length; for(let i=0;i<c.length;i++){ r[TUN.w]=c[i]; TUN.w=(TUN.w+1)%n; } TUN.filled=Math.min(n,TUN.filled+c.length); });
  TUN.on=true; tunUi(); tunLoopStart();
}
function tunStop(){
  if(TUN.stop) TUN.stop(); TUN.stop=null; TUN.on=false; tunUi(); tunShow(null);
}
function tunUi(){
  const m=$id('tunMic'); if(!m) return;
  m.classList.toggle('on',TUN.on); m.querySelector('span').textContent=TUN.on?'MIKRO AN':'MIKRO';
  $id('tunTag').textContent=TUN.on?'MIKRO':''; $id('tunTag').classList.toggle('on',TUN.on);
}
function tunLoopStart(){ if(TUN.raf) return; TUN.lastF=performance.now(); TUN.raf=requestAnimationFrame(tunLoop); }
function tunLoop(now){
  if(!$id('tunSheet').classList.contains('open')){ tunStop(); TUN.raf=0; return; }   // Sheet zu = Mikro aus
  if(TUN.on && now-TUN.lastM>45){ TUN.lastM=now;
    if(now<TUN.frozen) TUN.T.skip(now/1000);               // Bing klingt: nicht messen, das Mikro hört ihn sonst
    else if(TUN.filled>=8192){
      const b=TUN.buf, r=TUN.ring, n=r.length; let k=(TUN.w-8192+n)%n;
      for(let i=0;i<8192;i++){ b[i]=r[k]; k=(k+1)%n; }
      const res=TUN.T.step(b, audioCtx.sampleRate, now/1000, {ref:TUN.ref, string:TUN.pick});
      tunShow(res); if(res&&res.done) tunDone();
    } }
  tunNeedle(Math.min(0.05,(now-TUN.lastF)/1000)); TUN.lastF=now;
  TUN.raf=requestAnimationFrame(tunLoop);
}
// Nadel: θ'' = ω²(Ziel−θ) − 2ζω θ', Anschlagstift links/rechts mit kleinem Rückprall
function tunNeedle(dt){
  const N=TUN.N, n=Math.max(1,Math.ceil(dt/0.004)), h=dt/n;
  for(let i=0;i<n;i++){
    N.v+=(TUN_W*TUN_W*(N.tgt+N.jit-N.th) - 2*TUN_Z*TUN_W*N.v)*h; N.th+=N.v*h;
    if(N.th<TUN_PIN){ N.th=TUN_PIN; N.v=-N.v*0.32; }
    if(N.th>TUN_DEG+7){ N.th=TUN_DEG+7; N.v=-N.v*0.32; }
  }
  const t=`rotate(${N.th.toFixed(2)} ${TUN_CX} ${TUN_CY})`, b=$id('tunBody');
  b.querySelector('.tun-nn').setAttribute('transform',t); b.querySelector('.tun-ns').setAttribute('transform',t);
}
function tunShow(r){
  const b=$id('tunBody'), led=(k,on)=>b.querySelector(`.tun-led[data-l="${k}"]`).setAttribute('opacity',on?1:.15), nt=b.querySelector('.tun-nt'), st=$id('tunSt');
  b.querySelectorAll('.tun-strs .hit').forEach(x=>x.classList.remove('hit'));
  if(!r){ TUN.N.tgt=TUN_PIN; TUN.N.jit=0; led('F',0); led('O',0); led('S',0); nt.textContent='–'; nt.setAttribute('opacity',.25);
    st.textContent=TUN.on?'Saite anschlagen':'Mikro antippen'; st.classList.remove('ok'); $id('tunHz').textContent=''; return; }
  TUN.N.tgt=tunAng(Math.max(-56,Math.min(56,r.cents)));
  TUN.N.jit=r.live?(Math.random()-.5)*0.5:0;              // Drehspule zittert minimal mit dem Signal
  nt.textContent=TUN_NAMES[((r.tgt%12)+12)%12]+(Math.floor(r.tgt/12)-1); nt.setAttribute('opacity',r.live?1:.55);
  led('O',r.ok); led('F',!r.ok&&r.cents<0); led('S',!r.ok&&r.cents>0);
  st.classList.toggle('ok',r.ok);
  st.textContent=!r.live?'nochmal anschlagen':r.ok?'PASST':Math.abs(r.cents)>50?(r.cents<0?'viel zu tief':'viel zu hoch'):(r.cents<0?'zu tief · höher drehen':'zu hoch · lockerer');
  $id('tunHz').textContent=r.hz.toFixed(1).replace('.',',')+' Hz · '+(r.cents>=0.5?'+':r.cents<=-0.5?'−':'±')+Math.abs(r.cents).toFixed(0)+' Cent';
  const sb=b.querySelector(`.tun-strs button[data-s="${r.si}"]`); if(sb&&r.si>=0) sb.classList.add('hit');
}
function tunDone(){
  const m=$id('tunBody').querySelector('.tun-m'); m.classList.remove('done'); void m.getBoundingClientRect(); m.classList.add('done');
  if(navigator.vibrate) navigator.vibrate(35);
  if(TUN.snd){ playTuneBing(); TUN.frozen=performance.now()+650; }
}

// Einstiege: Einstellungen → Werkzeuge, und Beat-Anzeige oben 1 s halten (Easter Egg)
$id('tunToolBtn').addEventListener('click', tunOpen);
$id('tunX').addEventListener('click', closeSheets);
$id('tunBack').addEventListener('click', ()=>{ closeSheets(); syncSettingsUI(); openSheet('setSheet'); });
(function tunEgg(){
  const el=$id('lcdPatternBtn'); let tm=null, fired=false, x0=0, y0=0;
  const cancel=()=>{ clearTimeout(tm); tm=null; el.classList.remove('egg'); };
  el.addEventListener('pointerdown',e=>{ fired=false; x0=e.clientX; y0=e.clientY; el.classList.add('egg');
    tm=setTimeout(()=>{ tm=null; fired=true; el.classList.remove('egg'); if(navigator.vibrate) navigator.vibrate(30); tunOpen(); },1000); });
  el.addEventListener('pointermove',e=>{ if(tm&&Math.hypot(e.clientX-x0,e.clientY-y0)>12) cancel(); });
  ['pointerup','pointercancel','pointerleave'].forEach(ev=>el.addEventListener(ev,cancel));
  el.addEventListener('click',e=>{ if(fired){ fired=false; e.stopImmediatePropagation(); e.preventDefault(); } },true);   // kein Beats-Fenster danach
  el.addEventListener('contextmenu',e=>e.preventDefault());
})();
