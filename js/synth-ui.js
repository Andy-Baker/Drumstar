// SYNTH-Spuren (#67, #93): Oberfläche – Reiter SOUND im Klang-Sheet (Variante B „Bereiche“, Mockup docs/mockups/issue-67.html) und Preset-Liste.
// Erzeugt keine Audio-Knoten; spricht die Engine (js/synth.js) über synSetPreset/synSetParam/synResetParams/synPreview an.
// Regler: deutsche Namen, Wert-Text vom Plugin selbst (R.info.fmt, z. B. „LP24“, „1/8“, „+12 st“). Standard des Reglers = Wert des Presets.
// Je Plugin ein Eintrag in SYN_UI (Bereiche, Kartennamen, Kurzinfo, Preset-Arten, deutsche Wert-Texte). Oxo = SYN_AREAS/SYN_NAME/SYN_SUM.
const SYN_AREAS=[
  ['Osz',[['Oszillatoren'],[0,'Osz 1 Form'],[1,'Osz 2 Form'],[5,'Mischung 1 ↔ 2'],[2,'Osz 2 Tonhöhe'],[3,'Osz 2 Feinstimmung'],[76,'Osz 1 Verstimmung'],[72,'Feinstimmung beide'],[9,'Transponieren'],[8,'Pulsbreite'],[4,'Osz 2 folgt Tasten'],[6,'Osz 2 Sync'],[7,'Ringmodulation'],[45,'Osz 1 FM'],[91,'Phasenversatz'],
    ['Sub-Oszillator'],[95,'Pegel'],[96,'Form'],[97,'Oktave'],
    ['Unison'],[73,'Unison'],[93,'Stimmen'],[75,'Verstimmung'],[84,'Stereo-Breite'],[85,'Tonhöhe'],[92,'Phase'],
    ['Mod-Hüllkurve'],[10,'An'],[71,'Ziel'],[11,'Stärke'],[12,'Anschlag'],[13,'Abfall']]],
  ['Filter',[['Filter'],[14,'Typ'],[19,'Helligkeit'],[20,'Resonanz'],[23,'Sättigung'],[22,'Folgt Tasten'],
    ['Filter-Hüllkurve'],[21,'Stärke'],[15,'Anschlag'],[16,'Abfall'],[17,'Halten'],[18,'Ausklang'],[24,'Anschlagsdynamik']]],
  ['Amp',[['Lautstärke-Hüllkurve'],[25,'Anschlag'],[26,'Abfall'],[27,'Halten'],[28,'Ausklang'],['Pegel'],[29,'Lautstärke'],[30,'Anschlagsdynamik'],[90,'Panorama']]],
  ['LFO',[['LFO 1'],[57,'An'],[41,'Ziel'],[42,'Form'],[43,'Tempo'],[44,'Stärke'],[67,'Tempo-Sync'],[68,'Neustart je Note'],
    ['LFO 2'],[58,'An'],[46,'Ziel'],[47,'Form'],[48,'Tempo'],[49,'Stärke'],[69,'Tempo-Sync'],[70,'Neustart je Note']]],
  ['Arp',[['Arpeggiator'],[59,'An'],[31,'Richtung'],[32,'Oktaven'],[33,'Notenwert'],[34,'Notenlänge']]],
  ['FX',[['Effekt'],[77,'An'],[78,'Art'],[79,'Regler 1'],[80,'Regler 2'],[81,'Mischung'],
    ['Chorus'],[66,'An'],[64,'Art'],[52,'Verzögerung'],[53,'Tiefe'],[54,'Tempo'],[55,'Rückkopplung'],[56,'Pegel'],
    ['Delay'],[65,'An'],[82,'Art'],[35,'Zeit'],[36,'Rückkopplung'],[37,'Mischung'],[83,'Stereo-Versatz'],[98,'Ton'],
    ['Equalizer'],[60,'Ton'],[61,'Frequenz'],[62,'Pegel'],[63,'Güte']]],
  ['Spiel',[['Spielweise'],[38,'Art'],[94,'Stimmen'],[39,'Portamento'],[74,'Portamento automatisch'],[40,'Pitch-Bend-Bereich']]],
];
let synArea='';   // offene Karte ('' = alle zu: Start mit Übersicht)
const SYN_NAME={Osz:'Oszillator',Filter:'Filter',Amp:'Lautstärke',LFO:'LFO',Arp:'Arpeggiator',FX:'Effekte',Spiel:'Spielweise'};
// Kurzinfo je Bereich im Kartenkopf
const SYN_SUM={Osz:tr=>synFmt(0,synVal(tr,0))+' + '+synFmt(1,synVal(tr,1)), Filter:tr=>synFmt(14,synVal(tr,14))+' · '+synVal(tr,19), Amp:tr=>'A '+synVal(tr,25)+' · R '+synVal(tr,28),
  LFO:tr=>'1 '+(synVal(tr,57)?'an':'aus')+' · 2 '+(synVal(tr,58)?'an':'aus'), Arp:tr=>synVal(tr,59)?'an · '+synFmt(33,synVal(tr,33)):'aus',
  FX:tr=>[[77,'Effekt'],[66,'Chorus'],[65,'Delay']].filter(x=>synVal(tr,x[0])).map(x=>x[1]).join(' · ')||'alle aus', Spiel:tr=>synFmt(38,synVal(tr,38))+' · '+synFmt(94,synVal(tr,94))};
const SYN_CATS=[['Pad',/\bPAD\b|pad\b|Choir|Vox|Voice|Angel|Atmos|Ambience|Universe|Dream|Lush|Cinema|Soundtrack/i],['Bass',/\bBAS\b|bass/i],['Lead',/lead|solo|Theramin|Hornz|Brass|Fanfare|Horns/i],['Strings',/string|cello|viola|Pizzicato/i],['Keys',/piano|organ|clav|harpsi|bell|chime|marimba|music box|dulcimer|koto|harp\b|Fender|Melotron/i],['Arp & Pluck',/\bARP\b|pluck|stab|short|seq/i],['Synth',/\bSYN\b|\bDUB\b|saw|pwm|sync|sweep/i],['Drums',/hat|drum|snare/i]];
function synCat(n){ if(n==='INIT') return 'Init'; for(const [c,r] of SYN_CATS) if(r.test(n)) return c; return 'Sonstige'; }
// PICOH-101 (#93): SH-101-Aufbau (Modulator · VCO/Mischer · VCF · ENV/VCA · Arpeggio). Bender-Regler fehlen (Drumstar hat kein Pitch-Bend).
const PICOH_AREAS=[
  ['Osz',[['Oszillator'],[4,'Lage'],[0,'Stimmung'],[3,'LFO auf Tonhöhe'],[5,'Pulsbreite'],[6,'Pulsbreite von'],
    ['Mischer'],[8,'Sägezahn'],[7,'Puls'],[9,'Sub-Oszillator'],[10,'Sub-Form'],[11,'Rauschen']]],
  ['Filter',[['Filter'],[12,'Helligkeit'],[13,'Resonanz'],[14,'Hüllkurve'],[15,'LFO'],[16,'Folgt Tasten']]],
  ['Amp',[['Hüllkurve'],[19,'Anschlag'],[20,'Abfall'],[21,'Halten'],[22,'Ausklang'],[18,'Auslösung'],['Pegel'],[17,'Lautstärke folgt'],[23,'Lautstärke']]],
  ['LFO',[['LFO'],[2,'Form'],[1,'Tempo']]],
  ['Arp',[['Arpeggiator'],[30,'Richtung'],[31,'Halten']]],
  ['Spiel',[['Spielweise'],[25,'Portamento'],[24,'Portamento-Zeit'],[29,'Oktave']]],
];
const PICOH_TXT={Triangle:'Dreieck',Square:'Rechteck',Random:'Zufall',Noise:'Rauschen',Off:'aus',On:'an',OFF:'aus',ON:'an',AUTO:'auto',
  '-1 oct':'−1 Okt','-2 oct':'−2 Okt','-2 oct pulse':'−2 Okt Puls',L:'tief',M:'mittel',H:'hoch',ENV:'Hüllkurve',MAN:'Regler',LFO:'LFO',GATE:'Taste','GATE+TRIG':'Taste + Anschlag'};
const SYN_UI={
  oxo:{areas:SYN_AREAS, names:SYN_NAME, sum:SYN_SUM, cat:synCat, cats:['Init','Pad','Keys','Strings','Synth','Lead','Bass','Arp & Pluck','Drums','Sonstige'], txt:{on:'an',off:'aus'}},
  picoh:{areas:PICOH_AREAS, names:{Osz:'Oszillator',Filter:'Filter',Amp:'Hüllkurve',LFO:'LFO',Arp:'Arpeggiator',Spiel:'Spielweise'},
    sum:{Osz:tr=>synFmt(4,synVal(tr,4),tr)+' · '+([[8,'Säge'],[7,'Puls'],[9,'Sub'],[11,'Rauschen']].filter(x=>synVal(tr,x[0])>0.01).map(x=>x[1]).join(' + ')||'stumm'),
      Filter:tr=>synFmt(12,synVal(tr,12),tr)+' · Res '+synFmt(13,synVal(tr,13),tr), Amp:tr=>'A '+synFmt(19,synVal(tr,19),tr)+' · R '+synFmt(22,synVal(tr,22),tr),
      LFO:tr=>synFmt(2,synVal(tr,2),tr)+' · '+synFmt(1,synVal(tr,1),tr), Arp:tr=>synVal(tr,30)?synFmt(30,synVal(tr,30),tr):'aus', Spiel:tr=>'Portamento '+synFmt(25,synVal(tr,25),tr)},
    cat:null, cats:['Init','Acid','Bass','Lead','Arp','Pad','Effekt'], txt:PICOH_TXT},
};
function synUi(tr){ return SYN_UI[synPlugKey(tr)] || SYN_UI.oxo; }
function synPCat(tr,i){ const R=synRec(tr), U=synUi(tr), p=R.patches[i]; return p.cat || (U.cat ? U.cat(p.name) : 'Sonstige'); }
function synFmt(id,v,tr){ const R=tr ? synRec(tr) : SYN, U=tr ? synUi(tr) : SYN_UI.oxo; const t=R.info ? R.info.fmt(id,v) : String(v); return U.txt[t]!=null ? U.txt[t] : t; }
function synSub(tr){ return synRec(tr).patches ? synName(tr) : ''; }
// Regler-Abbildung: ganzzahlige Bereiche direkt, stufenlose auf 0…1000 (Frequenz/Zeit logarithmisch). Preset-Wert = genaue Stelle def.
function synMap(p,R){ const step=(p.flags&1) || R.kind==='oxo';   // Oxo: alle Regler ganzzahlig
  if(step) return {min:p.min, max:p.max, pos:v=>v, val:s=>s};
  const lg=p.min>0 && p.max/p.min>=50, a=lg?Math.log(p.min):p.min, b=lg?Math.log(p.max):p.max;
  return {min:0, max:1000, pos:v=>Math.round(((lg?Math.log(Math.max(p.min,v)):v)-a)/(b-a)*1000), val:s=>{ const x=a+(b-a)*s/1000; return lg?Math.exp(x):x; }}; }
function synAreaN(tr,A){ return A[1].filter(x=>typeof x[0]==='number' && tr.synD && tr.synD[x[0]]!=null).length; }
// Reiter SOUND (v138, Mockup docs/mockups/issue-67-sound.html v3): LCD + 4 Icon-Knöpfe, darunter 7 aufklappbare Karten (eine offen, kein Springen)
function synKlang(tr,box,grp){
  box.classList.add('syn-ui');
  const R=synRec(tr), U=synUi(tr);
  if(R.state!=='ok'){ grp(R.name); synLoad(R); const h=document.createElement('div'); h.className='kl-note'; h.textContent=R.state==='err' ? 'Plugin konnte nicht geladen werden ('+R.err+'). Offline? Mit Internet einmal öffnen, danach geht es offline.' : 'Plugin wird geladen …'; box.appendChild(h); return; }
  grp('Preset · '+R.name);
  const fld=document.createElement('button'); fld.className='smp-fld'; fld.setAttribute('aria-haspopup','dialog'); fld.setAttribute('aria-label','Preset wählen');
  fld.innerHTML='<span class="x"><span class="nm"></span><span class="sb"></span></span>'+FXI.dn;
  fld.querySelector('.nm').textContent=synName(tr); fld.querySelector('.sb').textContent=synPCat(tr,synIdx(tr))+' · '+synIdx(tr)+' / '+(R.patches.length-1);
  fld.onclick=()=>synPickOpen(tr); box.appendChild(fld);
  const ic=d=>'<svg class="uic" viewBox="0 0 24 24" aria-hidden="true">'+d+'</svg>';
  const a=document.createElement('div'); a.className='syn-bar';
  a.innerHTML='<button class="act" aria-label="Vorheriges Preset">'+ic('<path d="M15 5l-7 7 7 7"/>')+'</button><button class="act" aria-label="Nächstes Preset">'+ic('<path d="M9 5l7 7-7 7"/>')+'</button>'
    +'<button class="act" aria-label="Anhören">'+ic('<polygon points="7,5 19,12 7,19" fill="currentColor"/>')+'</button><button class="act" data-x="r" aria-label="Preset-Werte zurück">'+ic('<path d="M4 12a8 8 0 1 0 3-6.2M4 4v4h4"/>')+'</button>';
  const bs=a.querySelectorAll('button'), step=d=>{ synSetPreset(tr,synIdx(tr)+d); synPreview(tr); synChangedUi(tr); };
  bs[0].onclick=()=>step(-1); bs[1].onclick=()=>step(1); bs[2].onclick=()=>synPreview(tr);
  bs[3].disabled=!Object.keys(tr.synD||{}).length;
  bs[3].onclick=()=>{ const keep=tr.synD; synResetParams(tr); synChangedUi(tr); hmToast('Preset-Werte zurückgesetzt',true,()=>{ tr.synD=keep; synApply(tr); synChangedUi(tr); }); };
  box.appendChild(a);
  const dn=ic('<path d="M6 9l6 6 6-6"/>');
  U.areas.forEach(A=>{
    const open=A[0]===synArea, c=document.createElement('div'); c.className='syn-acc'+(open?' open':''); c.dataset.a=A[0];
    c.innerHTML='<button aria-expanded="'+open+'"><span class="h"><b></b><span></span></span><span class="c"></span>'+dn+'</button>';
    c.querySelector('b').textContent=U.names[A[0]]; synAccHead(tr,c);
    c.querySelector('button').onclick=e=>{ const y=e.currentTarget.getBoundingClientRect().top; synArea=open?'':A[0]; renderKlang();
      synKeepAt(A[0],y); };
    if(open){ const bd=document.createElement('div'); bd.className='bd';
      A[1].forEach(x=>{ if(typeof x[0]!=='number'){ if(x[0]===U.names[A[0]]) return; const g=document.createElement('div'); g.className='grp'; g.textContent=x[0]; bd.appendChild(g); return; }
        const p=R.params.find(q=>q.id===x[0]); if(!p) return;
        const M=synMap(p,R), pv=synPVal(tr,p.id), dp=M.pos(pv), val=s=>s===dp ? pv : M.val(s);
        const r=soundRow(x[1], M.min, M.max, M.pos(synVal(tr,p.id)), dp, s=>synFmt(p.id,val(s),tr), s=>{ synSetParam(tr,p.id,val(s)); synAccHead(tr,c); bs[3].disabled=!Object.keys(tr.synD||{}).length; });
        bd.appendChild(r); });
      c.appendChild(bd); }
    box.appendChild(c); });
}
// Kopf der angetippten Karte bleibt an seiner Stelle (kein Springen): über scrollTop ausgleichen; reicht das nicht
// (Karte darüber geht zu, Sheet schon ganz oben), füllt ein Platzhalter oben die Lücke. Ist er aus dem Blick, verschwindet er ohne Ruck.
function synKeepAt(a,y){
  const sh=$id('klSheet'), box=$id('klRows'), n=box.querySelector('.syn-acc[data-a="'+a+'"]>button'); if(!n) return;
  const d=n.getBoundingClientRect().top-y, want=sh.scrollTop+d;
  if(want>=0){ sh.scrollTop=want; return; }
  const g=document.createElement('div'); g.className='syn-gap'; g.style.height=(-want)+'px'; box.insertBefore(g, box.firstChild); sh.scrollTop=0;
  const off=()=>{ if(!g.isConnected){ sh.removeEventListener('scroll',off); return; }
    if(g.getBoundingClientRect().bottom<=sh.getBoundingClientRect().top){ const h=g.offsetHeight; g.remove(); sh.scrollTop-=h; sh.removeEventListener('scroll',off); } };
  sh.addEventListener('scroll',off,{passive:true});
}
// Kartenkopf: Kurzinfo + „n geändert“ (ohne neu zu zeichnen, sonst reißt das Ziehen ab)
function synAccHead(tr,c){ const U=synUi(tr), A=U.areas.find(x=>x[0]===c.dataset.a), n=synAreaN(tr,A);
  c.querySelector('.h span').textContent=U.sum[A[0]](tr); c.querySelector('.c').textContent=n?n+' geändert':''; }
function synChangedUi(tr){ if(klTr===tr && $id('klSheet').classList.contains('open')) renderKlang(); if(typeof prIsOpen==='function' && prIsOpen()) prRenderChrome(); }
// Preset-Liste: Fenster wie „Sound wählen“ beim Sampler (#smpPick), nach Art gruppiert; Antippen = wählen + anspielen, bleibt offen
function synPickOpen(tr){
  const o=$id('smpPick'), ls=$id('smpPickList'); o.querySelector('.sh span').textContent='Preset wählen'; ls.innerHTML='';
  const R=synRec(tr), U=synUi(tr), groups={}; R.patches.forEach((p,i)=>{ const c=synPCat(tr,i); (groups[c]=groups[c]||[]).push(i); });
  U.cats.concat(Object.keys(groups).filter(c=>!U.cats.includes(c))).forEach(c=>{ if(!groups[c]) return;
    const h=document.createElement('div'); h.className='sp-h'; h.textContent=c+' · '+groups[c].length; ls.appendChild(h);
    groups[c].forEach(i=>{ const b=document.createElement('button'); b.setAttribute('role','option'); const cur=i===synIdx(tr);
      b.className=cur?'cur':''; b.setAttribute('aria-selected',cur?'true':'false'); b.innerHTML='<span></span><small></small>';
      b.querySelector('span').textContent=R.patches[i].name||'(ohne Namen)'; b.querySelector('small').textContent='#'+i;
      b.onclick=()=>{ synSetPreset(tr,i); ls.querySelectorAll('.cur').forEach(x=>{ x.classList.remove('cur'); x.setAttribute('aria-selected','false'); }); b.classList.add('cur'); b.setAttribute('aria-selected','true'); synPreview(tr); synChangedUi(tr); };
      ls.appendChild(b); }); });
  o.classList.add('open'); const c=ls.querySelector('.cur'); if(c) ls.scrollTop=c.offsetTop-ls.clientHeight/2+c.offsetHeight/2;
}
synOnChange=()=>{ if(klTr && synIs(klTr) && $id('klSheet').classList.contains('open')) renderKlang(); };
