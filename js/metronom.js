"use strict";
// =========================================================================
// METRONOM — Oberfläche (#100, Mockup docs/mockups/issue-100.html A „Zeiger-Pendel“ v2)
// Einstieg: Einstellungen → Werkzeuge → Metronom. Engine js/metro.js (MET).
// Pendel/Lampen folgen dem gehörten Schlag (MET.q), Schlag = Ausschlag am Rand; ohne Lauf federt die Nadel zur Mitte.
// Einstellungen bleiben gespeichert (localStorage mrm44_met).
// =========================================================================
const MTU={ raf:0, lastF:0, ang:0, v:0, cb:-1, tb:0, sync:true, gi:0, taps:[], rep:0 };
const MET_TERMS=[[0,'GRAVE'],[40,'LARGO'],[60,'LARGHETTO'],[66,'ADAGIO'],[76,'ANDANTE'],[108,'MODERATO'],[120,'ALLEGRO'],[168,'PRESTO'],[200,'PRESTISSIMO']];
const metTerm=b=>MET_TERMS.filter(t=>b>=t[0]).pop()[1];
const MTU_CX=160, MTU_CY=236, MTU_RS=176, MTU_AMP=40;
const MET_METERS=[[2,'2/4'],[3,'3/4'],[4,'4/4'],[5,'5/4'],[6,'6/8'],[7,'7/4'],[9,'9/4'],[12,'12/8']];
const MET_KLANG=[['klick','Klick'],['holz','Holz'],['glocke','Glocke'],['cow','Cowbell']];
try{ const s=JSON.parse(localStorage.getItem('mrm44_met')||'null');
  if(s){ if(s.bpm) MET.bpm=Math.max(MET_MIN,Math.min(MET_MAX,+s.bpm)); if(MET_GRP[s.beats]){ MTU.gi=+s.gi||0; metMeter(+s.beats,MTU.gi); } if(MET_KLANG.some(k=>k[0]===s.klang)) MET.klang=s.klang; MTU.sync=s.sync!==false; } }catch(e){}
function metSave(){ try{ localStorage.setItem('mrm44_met',JSON.stringify({bpm:MET.bpm, beats:metMeterKey(), gi:MTU.gi, klang:MET.klang, sync:MTU.sync})); }catch(e){} }
function metMeterKey(){ for(const k in MET_GRP) if(MET_GRP[k].some(g=>g.join()===MET.grp.join())) return +k; return 4; }

function metFaceSvg(){
  const CX=MTU_CX, CY=MTU_CY, RS=MTU_RS, D=MTU_AMP, f=v=>v.toFixed(1), P=(a,r)=>{ const x=a*Math.PI/180; return [CX+r*Math.sin(x), CY-r*Math.cos(x)]; };
  const arc=(a1,a2,r)=>{ const [x1,y1]=P(a1,r),[x2,y2]=P(a2,r); return `M${f(x1)} ${f(y1)} A${r} ${r} 0 0 1 ${f(x2)} ${f(y2)}`; };
  let s=`<svg viewBox="0 0 320 214" class="tun-face" aria-hidden="true"><defs>
   <radialGradient id="metFg" cx="50%" cy="85%" r="85%"><stop offset="0" stop-color="#fff3d6"/><stop offset=".6" stop-color="#f0d9a3"/><stop offset="1" stop-color="#c99a52"/></radialGradient>
   <linearGradient id="metGl" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".16"/><stop offset=".38" stop-color="#fff" stop-opacity=".05"/><stop offset=".39" stop-color="#fff" stop-opacity="0"/></linearGradient>
   <linearGradient id="metVg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity=".35"/><stop offset=".25" stop-color="#000" stop-opacity="0"/></linearGradient>
   <filter id="metSh" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="1.6"/></filter>
   <radialGradient id="metLed"><stop offset="0" stop-color="#fff" stop-opacity=".9"/><stop offset=".35" stop-color="currentColor"/><stop offset="1" stop-color="currentColor" stop-opacity="0"/></radialGradient>
  </defs><rect width="320" height="214" fill="url(#metFg)"/><rect class="met-fl" width="320" height="214" fill="rgba(255,190,90,.5)" opacity="0"/>`;
  s+=`<path d="${arc(-D,D,RS)}" class="tun-pr" stroke-width="1.4" fill="none"/>`;
  for(let i=-20;i<=20;i++){ const big=i%5===0, [x1,y1]=P(i*2,RS), [x2,y2]=P(i*2,RS+(big?12:5)); s+=`<line x1="${f(x1)}" y1="${f(y1)}" x2="${f(x2)}" y2="${f(y2)}" class="tun-pr" stroke-width="${big?1.8:.8}"/>`; }
  [[-D,'L'],[D,'R']].forEach(([a,k])=>{ const [x,y]=P(a,RS+22); s+=`<g class="met-side" data-s="${k}" style="color:#c4321e" opacity=".2"><circle cx="${f(x)}" cy="${f(y)}" r="10" fill="url(#metLed)"/><circle cx="${f(x)}" cy="${f(y)}" r="3.6" fill="currentColor"/></g>`; });
  s+=`<text class="met-term tun-tx" x="160" y="104" text-anchor="middle" font-size="15" letter-spacing="4"></text>`;
  s+=`<text class="tun-tx" x="160" y="124" text-anchor="middle" font-size="10" letter-spacing="4" opacity=".55">DRUMSTAR · METRONOM</text><g class="met-beats"></g>`;
  const L=RS+14, nd=`M${CX-1.6} ${CY} L${CX-.45} ${CY-L} L${CX+.45} ${CY-L} L${CX+1.6} ${CY} Z`;
  s+=`<g class="met-ns"><path d="${nd}" fill="rgba(60,30,0,.35)" filter="url(#metSh)" transform="translate(4 3)"/></g><g class="met-nn"><path d="${nd}" fill="#141210"/></g>`;
  s+=`<path d="M0 214 L0 182 Q160 150 320 182 L320 214 Z" fill="#17130f"/><path d="M0 182 Q160 150 320 182" stroke="#fff" stroke-opacity=".08" fill="none"/>`;
  s+=`<rect x="114" y="168" width="92" height="40" rx="5" fill="#1b140b"/><text class="met-num tun-nt" x="160" y="199" text-anchor="middle" font-size="32"></text>`;
  s+=`<rect width="320" height="214" fill="url(#metVg)"/><rect width="320" height="214" fill="url(#metGl)"/></svg>`;
  return s;
}
function metBuild(){
  const b=$id('metBody'); if(b.dataset.built) return; b.dataset.built=1;
  b.innerHTML=`<div class="tun-m met-m"><i class="scr a"></i><i class="scr b"></i><i class="scr c"></i><i class="scr d"></i>${metFaceSvg()}</div>
   <div class="met-row"><div class="tun-ref met-bpm"><button id="metM" aria-label="Langsamer">−</button><span><b id="metV"></b><small id="metT"></small></span><button id="metP" aria-label="Schneller">+</button></div>
    <button class="met-tap" id="metTap">TAP</button></div>
   <div class="met-lbl">TAKT</div><div class="met-chips" id="metTakt">${MET_METERS.map(([n,l])=>`<button data-n="${n}">${l}</button>`).join('')}</div>
   <div id="metGrpBox" hidden><div class="met-lbl">BETONUNG</div><div class="met-chips k3" id="metGrp"></div></div>
   <div class="met-lbl">KLANG</div><div class="met-chips" id="metKlang">${MET_KLANG.map(([k,l])=>`<button data-k="${k}">${l}</button>`).join('')}</div>
   <div class="met-sync"><span>Tempo vom Beat übernehmen</span><button class="met-tg" id="metSync" role="switch" aria-label="Tempo vom Beat übernehmen"></button></div>
   <button class="met-go" id="metGo"><svg viewBox="0 0 24 24"><path d="M7 4l13 8-13 8z"/></svg><span>START</span></button>`;
  const hold=(el,d)=>{ el.addEventListener('pointerdown',()=>{ metSetBpm(MET.bpm+d); let k=0; clearInterval(MTU.rep); MTU.rep=setInterval(()=>{ k++; metSetBpm(MET.bpm+d*(k>10?5:1)); },140); });
    ['pointerup','pointerleave','pointercancel'].forEach(ev=>el.addEventListener(ev,()=>clearInterval(MTU.rep))); };
  hold($id('metM'),-1); hold($id('metP'),1);
  $id('metTap').onclick=()=>{ const t=performance.now(); MTU.taps=MTU.taps.filter(x=>t-x<2500); MTU.taps.push(t); const e=$id('metTap'); e.classList.add('hit'); setTimeout(()=>e.classList.remove('hit'),90);
    if(MTU.taps.length>=2) metSetBpm(60000/((MTU.taps[MTU.taps.length-1]-MTU.taps[0])/(MTU.taps.length-1))); };
  $id('metTakt').onclick=e=>{ const t=e.target.closest('button'); if(!t) return; MTU.gi=0; metMeter(+t.dataset.n,0); metUi(); metSave(); };
  $id('metGrp').onclick=e=>{ const t=e.target.closest('button'); if(!t) return; MTU.gi=+t.dataset.i; metMeter(metMeterKey(),MTU.gi); metUi(); metSave(); };
  $id('metKlang').onclick=e=>{ const t=e.target.closest('button'); if(!t) return; metKlang(t.dataset.k); metUi(); metSave(); };
  $id('metSync').onclick=()=>{ MTU.sync=!MTU.sync; if(MTU.sync) metBpm(bpm); metUi(); metSave(); };
  $id('metGo').onclick=()=> MET.run? metUiStop() : metUiStart();
}
function metSetBpm(b){ metBpm(b); MTU.sync=false; metUi(); metSave(); }
function metUi(){
  const b=$id('metBody'), k=metMeterKey(), opts=MET_GRP[k];
  $id('metV').textContent=MET.bpm; $id('metT').textContent=metTerm(MET.bpm);
  b.querySelector('.met-num').textContent=MET.bpm; b.querySelector('.met-term').textContent=metTerm(MET.bpm);
  $id('metTakt').querySelectorAll('button').forEach(x=>x.classList.toggle('on',+x.dataset.n===k));
  $id('metGrpBox').hidden=opts.length<2;
  $id('metGrp').innerHTML=opts.map((g,i)=>`<button data-i="${i}" class="${i===MTU.gi?'on':''}">${g.join('+')}</button>`).join('');
  $id('metKlang').querySelectorAll('button').forEach(x=>x.classList.toggle('on',x.dataset.k===MET.klang));
  $id('metSync').classList.toggle('on',MTU.sync);
  const n=MET.beats, w=n>9?18:22; let g='';
  for(let i=0;i<n;i++){ const x=160-(n-1)*w/2+i*w, c=MET.lv[i]===2?'#c4321e':MET.lv[i]===1?'#d9801a':'#2e8b3e';
    g+=`<g class="met-bl" style="color:${c}" opacity=".18"><circle cx="${x}" cy="146" r="${n>9?7:8}" fill="url(#metLed)"/><circle cx="${x}" cy="146" r="3" fill="currentColor"/></g>`; }
  b.querySelector('.met-beats').innerHTML=g;
  const go=$id('metGo'); go.classList.toggle('on',MET.run); go.querySelector('span').textContent=MET.run?'STOPP':'START';
  go.querySelector('svg').innerHTML=MET.run?'<rect x="6" y="6" width="12" height="12" rx="1.5"/>':'<path d="M7 4l13 8-13 8z"/>';
}
async function metUiStart(){
  await Promise.resolve(initAudio()); if(audioCtx.state!=='running') await audioCtx.resume();
  if(!$id('metSheet').classList.contains('open')) return;
  if(isPlaying) stop();                                        // nicht gegen den Beat klicken
  MTU.cb=-1; metStart(); metUi(); metLoopStart();
}
function metUiStop(){ metStop(); MTU.cb=-1; metBeat(-1,0); if($id('metGo')) metUi(); }
function metBeat(i,side){ const b=$id('metBody'); if(!b.dataset.built) return;
  b.querySelectorAll('.met-bl').forEach((e,k)=>e.setAttribute('opacity',k===i?1:.18));
  b.querySelectorAll('.met-side').forEach(e=>e.setAttribute('opacity',(e.dataset.s==='L'?side<0:side>0)?1:.2));
  if(i===0){ const fl=b.querySelector('.met-fl'); let o=.6; const f=()=>{ o-=.06; fl.setAttribute('opacity',Math.max(0,o)); if(o>0) requestAnimationFrame(f); }; f(); } }
function metLoopStart(){ if(MTU.raf) return; MTU.lastF=performance.now(); MTU.raf=requestAnimationFrame(metLoop); }
function metLoop(now){
  if(!$id('metSheet').classList.contains('open')){ metUiStop(); MTU.raf=0; return; }      // Sheet zu = Metronom aus
  const dt=Math.min(.05,(now-MTU.lastF)/1000); MTU.lastF=now;
  if(MET.run){
    const t=metHeardTime(), sp=60/MET.bpm;
    while(MET.q.length&&MET.q[0][0]<=t){ const [tb,i]=MET.q.shift(); MTU.tb=tb; MTU.cb++; metBeat(i,MTU.cb%2?1:-1); }
    if(MTU.cb>=0){ MTU.ang=-MTU_AMP*Math.cos(Math.PI*(MTU.cb+Math.min(1,(t-MTU.tb)/sp))); MTU.v=0; }
  } else { MTU.v+=(-150*MTU.ang-14*MTU.v)*dt; MTU.ang+=MTU.v*dt; }
  const tr=`rotate(${MTU.ang.toFixed(2)} ${MTU_CX} ${MTU_CY})`, b=$id('metBody');
  b.querySelector('.met-nn').setAttribute('transform',tr); b.querySelector('.met-ns').setAttribute('transform',tr);
  if(!MET.run && Math.abs(MTU.ang)<.05 && Math.abs(MTU.v)<.05){ MTU.raf=0; return; }        // in Ruhe: Schleife aus
  MTU.raf=requestAnimationFrame(metLoop);
}
function metOpen(){
  metBuild(); closeSheets(); openSheet('metSheet');
  if(MTU.sync) metBpm(bpm);
  metUi(); metLoopStart();
}
transportOn('start',()=>{ if(MET.run) metUiStop(); });
$id('metToolBtn').addEventListener('click', metOpen);
$id('metX').addEventListener('click', closeSheets);
$id('metBack').addEventListener('click', ()=>{ closeSheets(); syncSettingsUI(); openSheet('setSheet'); });
