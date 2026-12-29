"use strict";
// =========================================================================
// ONLINE-SPEICHER, Oberfläche (#127, Mockup docs/mockups/issue-127.html A): Karte „Online“ oben im Backup-Fenster (bkHome), Punkt an der
// Kachel, Zusatz an „Gespeichert“, Zurückholen im Fenster „Speicher ist leer“. Rechnen und Abgleich in js/cloud.js.
// =========================================================================
const CL_P='<path d="M7 18.5h10.2a3.8 3.8 0 0 0 .6-7.55A6 6 0 0 0 6.3 9.6 4.5 4.5 0 0 0 7 18.5z"/>';
const CL_IC={ok:CL_P+'<path d="M9.3 13.6l2 2 3.6-3.8"/>', up:CL_P+'<path d="M12 16v-4.6M10 13.2l2-2 2 2"/>', off:CL_P+'<path d="M12 11v2.6M12 15.8v.2"/>', out:CL_P};
let clStep='mail', clMail='', clMsg='', clBusy=false;
function clAgo(t){ if(!t) return ''; const m=Math.floor((Date.now()-t)/60000); return m<1 ? 'gerade eben' : m<60 ? 'vor '+m+(m===1?' Minute':' Minuten') : bkSince(t)==='heute' || m<720 ? 'um '+new Date(t).toLocaleTimeString('de-DE',{hour:'2-digit',minute:'2-digit'})+' Uhr' : bkSince(t); }
function clText(){
  const s=CLOUD.st, last=cloudS.last ? 'Zuletzt '+clAgo(cloudS.last)+'.' : '';
  if(s==='up') return ['up','Wird abgeglichen …', CLOUD.all ? CLOUD.n+' von '+CLOUD.all : 'Vergleiche …'];
  if(s==='off') return ['off','Offline','Neues wartet und geht hoch, sobald wieder Netz da ist. '+last];
  if(s==='wait') return ['up','Pause, solange der Beat läuft','Danach geht es von selbst weiter. '+last];
  if(s==='err') return CLOUD.err==='bad' ? ['off','Nicht alles gesichert','Das ging nicht hoch: '+CLOUD.bad.slice(0,4).map(bkEsc).join(', ')+(CLOUD.bad.length>4 ? ' …' : '')+'.'] : ['off','Server antwortet nicht','Drumstar versucht es von selbst wieder. '+last];
  return ['ok','Alles online gesichert', CLOUD.open ? bkN(CLOUD.open,'Eintrag liegt','Einträge liegen')+' online, aber nicht auf diesem Handy.' : last];
}
function clHead(ic,b,t){ return '<div class="cl-hd">'+bkIc(CL_IC[ic])+'<span><b>'+b+'</b><em>'+t+'</em></span></div>'; }
function clCard(){
  const box=$id('clCard'); if(!box) return;
  if(!cloudIn()){
    const code=clStep==='code', key='out'+clStep; if(box.dataset.k===key){ clForm(box); return; } // Eingabe nicht neu aufbauen
    box.dataset.k=key; box.className='cl-card';
    box.innerHTML=(code ? clHead('out','Code eingeben','Eben per E-Mail an <span class="cl-m"></span> geschickt.') : clHead('out','Nicht online gesichert','Melde dich an, dann sichert Drumstar alles Gespeicherte von selbst.'))+
      '<form novalidate><input '+(code ? 'class="cd" id="clCode" inputmode="numeric" maxlength="10" autocomplete="one-time-code" placeholder="······" aria-label="Code"' : 'id="clMailIn" type="email" inputmode="email" autocomplete="email" placeholder="E-Mail-Adresse" aria-label="E-Mail-Adresse"')+'>'+
      '<div class="cl-er" role="alert"></div><button class="cl-go" type="submit"></button></form>'+(code ? '<button class="cl-lk" id="clBack">Andere E-Mail-Adresse</button>' : '');
    if(code){ box.querySelector('.cl-m').textContent=clMail; $id('clBack').onclick=()=>{ clStep='mail'; clMsg=''; clCard(); }; } else $id('clMailIn').value=clMail;
    box.querySelector('form').onsubmit=e=>{ e.preventDefault(); code ? clDoCode($id('clCode').value) : clDoMail($id('clMailIn').value); };
    clForm(box); return;
  }
  const [ic,b,t]=clText(); box.dataset.k='in'; box.className='cl-card '+ic;
  box.innerHTML=clHead(ic,b,t)+(CLOUD.st==='up' ? '<div class="bk-busy"><i style="width:'+(CLOUD.all ? Math.round(100*CLOUD.n/CLOUD.all) : 0)+'%"></i></div>' : '')+
    (CLOUD.st==='ok' && CLOUD.open ? '<button class="cl-go" id="clPull">Zurückholen</button>' : '')+
    '<div class="cl-ft"><span></span>'+(CLOUD.st==='ok' || CLOUD.st==='off' || CLOUD.st==='err' ? '<button class="cl-lk" id="clNow">Jetzt prüfen</button>' : '')+'<button class="cl-lk" id="clOut">Abmelden</button></div>';
  box.querySelector('.cl-ft span').textContent=cloudA.email;
  $id('clOut').onclick=()=>{ clStep='mail'; clMsg=''; cloudLogout(); hmToast('Abgemeldet. Deine Beats bleiben auf dem Handy.', false); };
  if($id('clNow')) $id('clNow').onclick=()=>cloudSync();
  if($id('clPull')) $id('clPull').onclick=()=>{ if(isPlaying) stop(); clPull(); };
}
function clForm(box){ box.querySelector('.cl-er').textContent=clMsg||CLOUD.err||''; const g=box.querySelector('.cl-go'); g.disabled=clBusy; g.textContent=clBusy ? 'Moment …' : clStep==='code' ? 'Anmelden' : 'Code schicken'; }
async function clDoMail(v){
  if(clBusy) return; clMail=v.trim(); CLOUD.err=''; if(!/^\S+@\S+\.\S+$/.test(clMail)){ clMsg='Bitte eine gültige E-Mail-Adresse eingeben.'; return clCard(); }
  clBusy=true; clMsg=''; clCard(); clMsg=await cloudSendCode(clMail); clBusy=false; if(!clMsg) clStep='code'; clCard(); if(clStep==='code' && $id('clCode')) $id('clCode').focus();
}
async function clDoCode(v){
  if(clBusy) return; const c=v.replace(/\D/g,''); if(c.length<6){ clMsg='Bitte den ganzen Code aus der E-Mail eingeben.'; return clCard(); }
  clBusy=true; clMsg=''; clCard(); clMsg=await cloudVerify(clMail, c); clBusy=false; if(clMsg) return clCard();
  clStep='mail'; if(isPlaying) stop(); clPull();
}
// Zurückholen bzw. erster Abgleich nach dem Anmelden
async function clPull(){
  const loss=!!LOSS, ok=await cloudSync({pull:true}), n=CLOUD.pulled;
  if(loss && LOSS){ if(ok && n){ lossDone('restore'); closeSheets(); hmToast(bkN(n,'Eintrag ist','Einträge sind')+' wieder da', false); } else if(ok) hmToast('Online liegt noch nichts', false); else clLossMsg(); return ok; }
  if(ok) hmToast(n ? bkN(n,'Eintrag','Einträge')+' zurückgeholt' : 'Alles online gesichert', false);
  return ok;
}
// Fenster „Speicher ist leer“: angemeldet = gleich holen (mit Balken), sonst erst anmelden
function clLoss(){
  if(!cloudIn()){ $id('lossSheet').classList.remove('open'); openSheet('bkSheet'); bkHome(); return; }
  const b=$id('lossCloud'); b.disabled=true; clLossMsg('Wird geholt …'); clPull().then(()=>{ if($id('lossCloud')) $id('lossCloud').disabled=false; });
}
function clLossMsg(t){ const s=$id('lossCloud') && $id('lossCloud').querySelector('small'); if(s) s.textContent=t || (cloudIn() ? clText()[1]+'. Noch einmal antippen.' : 'Bitte neu anmelden: hier antippen.'); }
cloudApplied=async function(pads, got){ // nach dem Holen: Zwischenspeicher, Listen, Pads
  RH_OWN=null; HM_OWN=null;
  if(pads && Array.isArray(pads.data.pads) && !bkPads().some(Boolean)){ // nur eine leere Belegung füllen
    for(let i=0;i<PAD_COUNT;i++){ const id=pads.data.pads[i]; if(!id || padSampleId[i]) continue; try{ const e=await loadSampleLibraryEntry(id); if(e) await applySampleToPad(i, e); }catch(e){ console.warn('Online: Pad', i+1, e); } }
  }
  else if(bkPads().some((id,i)=>id && !padSampleId[i])) await restoreSampleAssignments(); // Merkliste noch da, Samples waren weg
  try{ await psAll(); psMark(); }catch(e){}
  if(got){ Object.keys(SMPL).forEach(k=>{ if(k.startsWith('lib:')) delete SMPL[k]; }); samplerSync(); if(Object.values(drumSet.voices||{}).some(v=>v && v.t==='smp')) drumSetLoadBuffers(); }
  invTouch(false); refreshPatternList(); songRefreshList();
};
function clTile(){ const b=$id('pbBackupBtn'), s=!cloudIn() ? '' : CLOUD.st==='ok' ? 'cl-ok' : CLOUD.st==='up' || CLOUD.st==='wait' ? 'cl-up' : 'cl-off'; ['cl-ok','cl-up','cl-off'].forEach(c=>b.classList.toggle(c, c===s)); }
let clLast='';
cloudOn(st=>{ clCard(); clTile(); if(LOSS && st==='up' && $id('lossCloud') && $id('lossCloud').disabled) clLossMsg(CLOUD.all ? CLOUD.n+' von '+CLOUD.all : 'Wird geholt …'); if(st!==clLast){ clLast=st; pbRender(); bkRemind(); } });
transportOn('stop', ()=>{ if(CLOUD.st==='wait') cloudSoon(1500); });
window.addEventListener('online', ()=>cloudSoon(1000));
document.addEventListener('visibilitychange', ()=>{ if(!document.hidden && CLOUD.ready && Date.now()-(cloudS.last||0)>300000) cloudSoon(1500); });
