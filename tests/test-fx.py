# Drumstar-Test (Playwright, headless): Effekte v79 – Spur-Kette (EQ + Inserts), Sends Hall/Delay, Master, Drums-Gruppe,
# Speichern/Laden, Klang → Mix & FX, Geräte-Ansichten, Mixer. Klang selbst ist headless nicht beurteilbar.
# Start über tests/run.py. Direkt: python3 test-fx.py URL AUSGABEORDNER
import asyncio, sys
from playwright.async_api import async_playwright
URL=sys.argv[1]; OUT=sys.argv[2]
res=[]
from fzscan import FzScan
def ok(n,c,extra=''): res.append(('PASS ' if c else 'FAIL ')+n+(' '+str(extra) if extra else '')); print(res[-1],flush=True)
# eine Spur allein mit einem Schlag auf Step 0 rendern; liefert Pegel links/rechts in Zeitfenstern
RENDER="""async(o)=>{ const tr=__T.find(t=>t.id===o.id); __T.forEach(t=>t.solo=(t===tr)); tr.steps=tr.steps.map((_,i)=>i===0?1:0); tr.feel=0;
  tr.reverbAmount=o.rev||0; tr.delaySend=o.dly||0; const b=await __ev('renderPatternToWav')(), L=b.getChannelData(0), R=b.getChannelData(1), sr=b.sampleRate;
  const win=(ch,a,z)=>{ let m=0; for(let i=Math.floor(a*sr);i<Math.min(ch.length,Math.floor(z*sr));i++) m=Math.max(m,Math.abs(ch[i])); return m; };
  const rms=ch=>{ let s=0; for(let i=0;i<ch.length;i++) s+=ch[i]*ch[i]; return Math.sqrt(s/ch.length); };
  return {rmsL:rms(L), rmsR:rms(R), w:(o.wins||[]).map(([a,z])=>[win(L,a,z),win(R,a,z)])}; }"""
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(args=['--autoplay-policy=no-user-gesture-required'])
    pg=await b.new_page(viewport={'width':390,'height':844}); errs=[]
    pg.on('pageerror',lambda e:errs.append(str(e)[:300])); pg.on('console',lambda m: m.type=='error' and errs.append(m.text[:200]))
    await pg.goto(URL,wait_until='domcontentloaded'); await pg.wait_for_timeout(1500)
    ev=lambda s: pg.evaluate("s=>__ev(s)",s)
    fz=FzScan()
    async def s(n): await pg.screenshot(path=f'{OUT}/{n}.png'); await fz(pg,n)
    await pg.evaluate("Promise.resolve(__ev('initAudio')())"); await pg.wait_for_timeout(300)
    # --- Standard = bisheriger Klang
    d=await ev("({div:fxDelay.div,md:fxDelay.md,fb:fxDelay.fb,lv:fxDelay.lv,sz:fxHall.sz,to:fxHall.to,mfx:masterFx.map(f=>f.t+':'+fxPreName(FXDEF[f.t].pre,f.p))})")
    ok('Delay-Standard wie bisher (1/4, mono, 34 %, 85 %)', d['div']=='4' and d['md']=='mono' and abs(d['fb']-.34)<1e-6 and abs(d['lv']-.85)<1e-6, d)
    ok('Hall-Standard wie bisher (2,4 s, offen)', abs(d['sz']-2.4)<1e-6 and d['to']==1, d)
    ok('Master ab Werk: nur Kompressor „Drumstar“ (= bisheriger Klang, #51)', d['mfx']==['comp:Drumstar'], d['mfx'])
    ok('EQ neutral = nicht im Signalweg', await ev("__T.every(t=>t._eqIn===false)"))
    await ev("(()=>{const t=__T.find(x=>x.id==='arp'); t.eqMidGain=6; eqApply(t);})()")
    ok('EQ verändert = im Signalweg', await ev("__T.find(x=>x.id==='arp')._eqIn===true"))
    await ev("(()=>{const t=__T.find(x=>x.id==='arp'); t.eqMidGain=0; eqApply(t);})()")
    ok('EQ wieder neutral = raus', await ev("__T.find(x=>x.id==='arp')._eqIn===false"))
    # --- Delay-Zeit nach Notenwert und Tempo
    await ev("(()=>{ setBpm(120); fxDelay.div='8d'; fxDelayUpdate(); })()"); await pg.wait_for_timeout(400)
    t=await ev("FXG.dl[0].delayTime.value"); ok('Delay 1/8· bei 120 BPM = 375 ms', abs(t-0.375)<0.01, round(t,4))
    await ev("setBpm(100)"); await pg.wait_for_timeout(400)
    t=await ev("FXG.dl[0].delayTime.value"); ok('Delay folgt dem Tempo (100 BPM = 450 ms)', abs(t-0.45)<0.01, round(t,4))
    # --- Export: Ping-Pong verteilt Echos links/rechts
    await ev("(()=>{ setBpm(120); Object.assign(fxDelay,{div:'8',md:'pp',fb:.6,to:1,lv:1}); fxDelayUpdate(); })()")
    st=0.125  # 1/8 bei 120 BPM = 250 ms
    w=[[0.05+st*2*k-0.02, 0.05+st*2*k+0.06] for k in range(1,4)]  # Schlag bei 0,05 s (nach dem Vorlauf), Echo k bei +k·250 ms
    r=await pg.evaluate(RENDER,{'id':'cb','dly':1,'wins':w})
    e1,e2,e3=r['w']
    ok('Ping-Pong: 1. Echo links', e1[0]>e1[1]*3, [round(x,4) for x in e1])
    ok('Ping-Pong: 2. Echo rechts', e2[1]>e2[0]*3, [round(x,4) for x in e2])
    ok('Ping-Pong: 3. Echo wieder links', e3[0]>e3[1]*3, [round(x,4) for x in e3])
    await ev("(()=>{ Object.assign(fxDelay,FX_SEND.delay.pre[0][1]); fxDelayUpdate(); })()")
    # --- Insert: Verzerrung hörbar im Export, aus = wie vorher
    await ev("(()=>{ const t=__T.find(x=>x.id==='sd'); t.fx=[]; trFxRebuild(t); })()")
    a=await pg.evaluate(RENDER,{'id':'sd'})
    await ev("(()=>{ const t=__T.find(x=>x.id==='sd'); t.fx=[fxNew('dist',2)]; trFxRebuild(t); })()")
    b2=await pg.evaluate(RENDER,{'id':'sd'})
    ok('Verzerrung verändert den Export', abs(b2['rmsL']-a['rmsL'])/max(a['rmsL'],1e-9)>0.1, [round(a['rmsL'],4),round(b2['rmsL'],4)])
    await ev("(()=>{ const t=__T.find(x=>x.id==='sd'); t.fx[0].on=false; trFxRebuild(t); })()")
    c=await pg.evaluate(RENDER,{'id':'sd'})
    ok('Effekt aus = nicht im Signalweg (Export wie ohne)', abs(c['rmsL']-a['rmsL'])/max(a['rmsL'],1e-9)<0.05, [round(a['rmsL'],4),round(c['rmsL'],4)])
    # --- Drums-Gruppe: stumm schaltet alle Drum-Spuren, nicht Perc
    await ev("(()=>{ grps.drums.muted=true; })()")
    g1=await pg.evaluate(RENDER,{'id':'bd'}); g2=await pg.evaluate(RENDER,{'id':'cb'})
    ok('Gruppe stumm: BD still', g1['rmsL']<1e-5, g1['rmsL']); ok('Gruppe stumm: Perc (CB) hörbar', g2['rmsL']>1e-4, g2['rmsL'])
    g5=await pg.evaluate(RENDER,{'id':'bd','rev':1,'dly':1})
    ok('Gruppe stumm: auch Hall/Delay der Spur still (#43)', g5['rmsL']<1e-5, g5['rmsL'])
    await ev("(()=>{ grps.drums.muted=false; grps.perc.muted=true; })()")
    g3=await pg.evaluate(RENDER,{'id':'cb'}); g4=await pg.evaluate(RENDER,{'id':'bd'})
    ok('Perc-Gruppe stumm: CB still, BD hörbar', g3['rmsL']<1e-5 and g4['rmsL']>1e-4, [g3['rmsL'],g4['rmsL']])
    g6=await pg.evaluate(RENDER,{'id':'bd','rev':1,'dly':1}); await ev("(()=>{ grps.drums.vol=0; })()"); g7=await pg.evaluate(RENDER,{'id':'bd','rev':1}); await ev("(()=>{ grps.drums.vol=1; })()")
    ok('Gruppe an: Sends hörbar; Gruppen-Lautstärke 0 lässt Sends stehen', g6['rmsL']>1e-4 and g7['rmsL']>1e-5, [g6['rmsL'],g7['rmsL']])
    await ev("(()=>{ grps.perc.muted=false; grpUpdate(); })()")
    # --- Gruppen-Effekte: wirken im Export auf die Gruppe, nicht auf andere Spuren
    a=await pg.evaluate(RENDER,{'id':'sd'}); ac=await pg.evaluate(RENDER,{'id':'cb'})
    await ev("(()=>{ grps.drums.fx=[fxNew('dist',2)]; grpFxRebuild('drums'); })()")
    b2=await pg.evaluate(RENDER,{'id':'sd'}); bc=await pg.evaluate(RENDER,{'id':'cb'})
    ok('Gruppen-Effekt (Drums) verändert SD', abs(b2['rmsL']-a['rmsL'])/max(a['rmsL'],1e-9)>0.1, [round(a['rmsL'],4),round(b2['rmsL'],4)])
    ok('Gruppen-Effekt (Drums) lässt Perc unberührt', abs(bc['rmsL']-ac['rmsL'])/max(ac['rmsL'],1e-9)<0.05, [round(ac['rmsL'],4),round(bc['rmsL'],4)])
    ok('Gruppen-Effekt live im Signalweg', await ev("FXG.g.drums.n.length===1"))
    await ev("(()=>{ grps.drums.fx=[]; grpFxRebuild('drums'); })()")
    # --- Gruppen-EQ: neutral nicht im Weg, verändert = im Weg und im Export hörbar; Limiter auf Gruppen erlaubt, auf Spuren nicht
    ok('Gruppen-EQ neutral = nicht im Signalweg', await ev("grps.drums._eqIn===false && grps.perc._eqIn===false"))
    a=await pg.evaluate(RENDER,{'id':'bd'})
    await ev("(()=>{ grps.drums.eqLowGain=-12; grps.drums.eqLc=.6; eqApply(grps.drums); })()")
    b2=await pg.evaluate(RENDER,{'id':'bd'})
    ok('Gruppen-EQ im Weg und im Export wirksam (BD leiser)', await ev("grps.drums._eqIn===true") and b2['rmsL']<a['rmsL']*.7, [round(a['rmsL'],4),round(b2['rmsL'],4)])
    await ev("(()=>{ grps.drums.eqLowGain=0; grps.drums.eqLc=0; eqApply(grps.drums); })()")
    ok('Gruppen-EQ wieder neutral = raus', await ev("grps.drums._eqIn===false"))
    r=await ev("({g:fxChainHTML(grps.perc).includes('data-new=\"limit\"'), t:fxChainHTML(__T.find(x=>x.id==='sd')).includes('data-new=\"limit\"'), eq:fxChainHTML(grps.perc).includes('data-eqopen')})")
    ok('Limiter: auf Gruppe wählbar, auf Spur nicht; EQ-Slot an der Gruppe', r['g'] and not r['t'] and r['eq'], r)
    # --- Acid: nach Stop wirklich still (vorher Dauerpegel −62 dB + Resonanz)
    await ev("(()=>{ const t=__T.find(x=>x.id==='arp'); ensureArpVoice(t); t.resonance=1; })()")
    await pg.click('#playBtn'); await pg.wait_for_timeout(900); await pg.click('#playBtn'); await pg.wait_for_timeout(600)
    g=await ev("__T.find(x=>x.id==='arp')._arpAmp.gain.value")
    ok('Acid nach Stop: Stimme auf 0', g<1e-5, g)
    # --- Takt-Geber im Worker: Hauptthread 500 ms blockiert → keine verspäteten Steps, kein Schwall
    r=await ev("""(async()=>{ const late=[]; const orig=window.scheduleStep;
      window.scheduleStep=(s,t)=>{ if(t<audioCtx.currentTime-0.005) late.push(+(audioCtx.currentTime-t).toFixed(3)); orig(s,t); };
      start(); await new Promise(r=>setTimeout(r,500));
      const a0=absStepCounter, t0=audioCtx.currentTime, e=performance.now()+500; while(performance.now()<e){}
      await new Promise(r=>setTimeout(r,500)); const da=absStepCounter-a0, dt=audioCtx.currentTime-t0;
      stop(); window.scheduleStep=orig;
      return {worker:!!tickWorker, late:late.length, maxLate:Math.max(0,...late), da, exp:Math.round(dt/stepDuration())}; })()""")
    ok('Worker-Takt: aktiv, nach Blockade keine verspäteten Steps, Position stimmt', r['worker'] and r['late']==0 and abs(r['da']-r['exp'])<=3, r)
    # --- Speichern/Laden
    await ev("(()=>{ const t=__T.find(x=>x.id==='arp'); t.fx=[fxNew('filter',1),fxNew('comp',0)]; t.fx[1].on=false; t.eqLc=.3; t.eqMf=.6; t.eqHighGain=-4; masterFx=[fxNew('limit',1)]; Object.assign(fxDelay,{div:'4t',md:'pp',fb:.5}); fxHall.sz=1.2; grps.drums.vol=.7; grps.perc.vol=.5; grps.perc.fx=[fxNew('comp',1),fxNew('limit',0)]; grps.perc.eqHighGain=3; })()")
    dat=await ev("JSON.parse(JSON.stringify(collectPatternData('fx-test',null)))")
    ok('schemaVersion 8', dat['schemaVersion']==8)
    await ev("(()=>{ const t=__T.find(x=>x.id==='arp'); t.fx=[]; t.eqLc=0; t.eqHighGain=0; masterFx=[]; Object.assign(fxDelay,FX_SEND.delay.pre[0][1]); fxHall.sz=2.4; grps.drums.vol=1; grps.perc.vol=1; grps.perc.fx=[]; grps.perc.eqHighGain=0; })()")
    await pg.evaluate("d=>__ev('applyPatternData')(d)",dat); await pg.wait_for_timeout(200)
    r=await ev("(()=>{ const t=__T.find(x=>x.id==='arp'); return {fx:t.fx.map(f=>f.t+(f.on?'':'-')), lc:t.eqLc, mf:t.eqMf, hi:t.eqHighGain, m:masterFx.map(f=>f.t), d:fxDelay.div+fxDelay.md, h:fxHall.sz, g:grps.drums.vol, gp:grps.perc.vol, gf:grps.perc.fx.map(f=>f.t), ge:grps.perc.eqHighGain}; })()")
    ok('Laden: Effekte der Spur samt an/aus', r['fx']==['filter','comp-'], r['fx'])
    ok('Laden: EQ-Werte', abs(r['lc']-.3)<1e-6 and abs(r['mf']-.6)<1e-6 and r['hi']==-4, r)
    ok('Laden: Master, Delay, Hall, Gruppe', r['m']==['limit'] and r['d']=='4tpp' and abs(r['h']-1.2)<1e-6 and abs(r['g']-.7)<1e-6 and abs(r['gp']-.5)<1e-6 and r['gf']==['comp','limit'] and r['ge']==3, r)
    old=await ev("(()=>{ const d=JSON.parse(JSON.stringify(collectPatternData('alt',null))); delete d.fxDelay; delete d.fxHall; delete d.masterFx; delete d.grps; d.grpDrums={vol:.6,muted:false}; d.tracks.forEach(t=>{ delete t.fx; delete t.eqLc; delete t.eqMf; delete t.eqOn; }); d.schemaVersion=7; return d; })()")
    await pg.evaluate("d=>__ev('applyPatternData')(d)",old); await pg.wait_for_timeout(200)
    r=await ev("({fx:__T.every(t=>!t.fx.length), d:fxDelay.div+fxDelay.md+fxDelay.fb, m:masterFx.length, g:grps.drums.vol, gp:grps.perc.vol})")
    ok('Altes Pattern (v7): neutral, Delay wie bisher', r['fx'] and r['d']=='4mono0.34' and r['m']==0, r)
    ok('Altes Pattern: grpDrums wird gelesen, Perc neutral', abs(r['g']-.6)<1e-6 and r['gp']==1, r)
    # --- Klang → Mix & FX
    await pg.click('#grpBtn'); await pg.click('#grpMenu button:has-text("ACID")'); await pg.wait_for_timeout(200)
    await pg.click('#tbSound'); await pg.wait_for_timeout(300); await pg.click('#klTabs [data-t=fx]'); await pg.wait_for_timeout(300)
    secs=await pg.evaluate("[...document.querySelectorAll('#klRows .fxsh span')].map(e=>e.textContent)")
    ok('Mix & FX: Sends über Effekten', secs[:2]==['Sends','Effekte'], secs)
    ok('Mix & FX: Laut, Pan, Sends mit Zurücksetzen-Wert', await pg.evaluate("[...document.querySelectorAll('#klRows > .srow label')].map(l=>l.textContent).join()==='Laut,Pan' && document.querySelectorAll('#klRows .fxsb .srow b').length===2"))
    ok('EQ fest als erstes Glied', await pg.evaluate("!!document.querySelector('#klRows .fxslot.fixed [data-eqopen]')"))
    for k in ['dist','filter','comp']:
        await pg.click('#klRows [data-add]'); await pg.click(f'#klRows [data-new="{k}"]'); await pg.wait_for_timeout(150)
    ok('Drei Effekte, Standard-Reihenfolge', await ev("__T.find(x=>x.id==='arp').fx.map(f=>f.t).join()")=='dist,filter,comp')
    rest=await pg.evaluate("[...document.querySelectorAll('#klRows [data-new]')].map(b=>b.dataset.new)")
    ok('Jeder Effekt nur einmal: übrig nur Wah (Limiter nur Master)', rest==['wah'], rest)
    await s('fx_01_mixfx')
    await pg.click('#klRows [data-ord]'); await pg.wait_for_timeout(100)
    await pg.click('#klRows [data-mv][data-d="1"] >> nth=0'); await pg.wait_for_timeout(400)
    ok('Ordnen: Verzerrung nach unten', await ev("__T.find(x=>x.id==='arp').fx.map(f=>f.t).join()")=='filter,dist,comp')
    ok('Ordnen: Signalweg folgt', await ev("(()=>{const t=__T.find(x=>x.id==='arp'); return t._fxN.map(n=>t.fx.find(f=>f.id===n.id).t).join();})()")=='filter,dist,comp')
    await pg.click('#klRows [data-ord]'); await pg.wait_for_timeout(100)
    await pg.click('#klRows [data-sl] >> nth=1'); await pg.wait_for_timeout(250)
    ok('Gerät: Zurück-Pfeil, Titel', await pg.evaluate("!document.getElementById('klBack').hidden && document.getElementById('klT').textContent.startsWith('Verzerrung')"))
    ok('Gerät: Regler ohne Zahlen', await pg.evaluate("document.querySelectorAll('#klRows .fxbare').length===3 && !document.querySelector('#klRows .fxbare b')"))
    await pg.evaluate("(()=>{const i=document.querySelector('#klRows .fxbare input'); i.value=.9; i.dispatchEvent(new Event('input'));})()")
    ok('Gerät: Zurücksetzen erscheint bei Abweichung', await pg.evaluate("!document.querySelector('#klRows .fxrz').classList.contains('def')"))
    ok('Gerät: Preset wird „Eigene“', (await pg.text_content('#klRows .fxdevtop .x')).strip()=='Eigene')
    await s('fx_02_device'); await pg.click('#klBack'); await pg.wait_for_timeout(200)
    await pg.click('#klRows [data-eqopen]'); await pg.wait_for_timeout(300)
    bx=await pg.locator('#fxEqCv').bounding_box()
    import math; fx=8+math.log(1000/20)/math.log(1000)*(bx['width']-16)  # Mitten-Punkt (1 kHz)
    await pg.mouse.move(bx['x']+fx,bx['y']+bx['height']/2); await pg.mouse.down(); await pg.mouse.move(bx['x']+fx+40,bx['y']+bx['height']*.25,steps=6); await pg.mouse.up()
    r=await ev("(()=>{const t=__T.find(x=>x.id==='arp'); return [t.eqMidGain,t.eqMf,t._eqIn];})()")
    ok('EQ-Kurve: Mitten-Punkt ziehen hebt an und verschiebt', r[0]>3 and r[1]>0.5 and r[2], r)
    await s('fx_03_eq'); await pg.click('#klBack'); await pg.wait_for_timeout(200)
    await pg.click('#klRows label.fxlk >> nth=1'); await pg.wait_for_timeout(300)
    ok('Delay-Gerät über den Namen', (await pg.text_content('#klT')).startswith('Delay'))
    await pg.click('#klRows .fxlsel >> nth=1 >> [data-op]'); await pg.click('#klRows .fxlsel .menu.open [data-v="8d"]'); await pg.wait_for_timeout(200)
    ok('Notenwert per LCD-Liste', await ev("fxDelay.div")=='8d')
    ok('Zeitleiste zeigt Echos', await pg.evaluate("document.querySelectorAll('#fxTl .m').length")>=3)
    await s('fx_04_delay'); await pg.click('#klX'); await pg.wait_for_timeout(300)
    # --- Master-Kette (#51, v95): Kompressor sichtbar ab Werk, alte Beats bekommen ihn, Notbremse im Ausgang
    r=await pg.evaluate("""(async()=>{ const nb=nbDefault.masterFx||[]; const d=collectPatternData('t',null);
      const a=JSON.parse(JSON.stringify(d)); delete a.mfxV; a.masterFx=[{t:'limit',on:true,p:{ce:-1,gn:0}}]; await applyPatternData(a); const old=masterFx.map(f=>f.t+':'+fxPreName(FXDEF[f.t].pre,f.p));
      const b=JSON.parse(JSON.stringify(d)); b.mfxV=2; b.masterFx=[]; await applyPatternData(b); const neu=masterFx.length;
      const c=JSON.parse(JSON.stringify(d)); delete c.mfxV; c.masterFx=[{t:'comp',on:true,p:{th:-20,ra:3,at:10,mk:2}}]; await applyPatternData(c); const lc=masterFx[1]?masterFx[1].p:null;
      await applyPatternData(d);
      return {def:nb.map(f=>f.t), save:d.mfxV, old, neu, lc}; })()""")
    ok('Master: ab Werk Kompressor in der Kette', r['def']==['comp'], r['def'])
    ok('Master: gespeichert mit mfxV 2', r['save']==2, r['save'])
    ok('Master: alter Beat bekommt „Drumstar“ vor seinen Effekten', r['old']==['comp:Drumstar','limit:Sicher'], r['old'])
    ok('Master: neuer Beat ohne Kompressor bleibt ohne', r['neu']==0, r['neu'])
    ok('Master: alter eigener Kompressor behält Knie 6 / Release 150', r['lc'] and r['lc'].get('kn')==6 and r['lc'].get('re')==150, r['lc'])
    await ev("(masterFx=mfxDefault(), fxMasterRebuild(), 1)")
    await pg.click('#mixerToggleBtn'); await pg.wait_for_timeout(500); await pg.click('#mixerMaster .mix-set'); await pg.wait_for_timeout(500)
    r=await pg.evaluate("({lamp:!!document.querySelector('#klRows [data-brake]'), gr:document.querySelectorAll('#klRows .fxgr[data-gr]').length, txt:document.querySelector('#klRows .fxchain').innerText})")
    ok('Master: Ausgang mit Notbremsen-Lampe', r['lamp'] and 'Schutz' in r['txt'], r['txt'][-60:])
    ok('Master: Kompressor-Zeile mit Absenkungs-Anzeige', r['gr']==1, r['gr'])
    await pg.click('#klX'); await pg.wait_for_timeout(300); await pg.click('#mixerToggleBtn'); await pg.wait_for_timeout(300)
    # --- Mixer
    await pg.click('#mixerToggleBtn'); await pg.wait_for_timeout(600)
    r=await pg.evaluate("(()=>{const ss=[...document.querySelectorAll('#mixerChannels .mix-strip, #mixerMaster .mix-strip')]; return {n:ss.map(s=>s.querySelector('.mix-name,.mix-grp').textContent.trim()), h:[...new Set(ss.map(s=>Math.round(s.getBoundingClientRect().height)))]};})()")
    ok('Mixer: Drums-Gruppe zugeklappt (kein BD)', r['n'][0].startswith('DRUMS') and 'BD' not in r['n'], r['n'])
    ok('Mixer: Perc-Gruppe zugeklappt (kein CB)', any(x.startswith('PERC') for x in r['n']) and 'CB' not in r['n'], r['n'])
    ok('Mixer: Hall/Delay am Ende, Master fest', r['n'][-3:]==['HALL','DELAY','MASTER'], r['n'][-3:])
    ok('Mixer: alle Kanäle gleich hoch', len(r['h'])==1, r['h'])
    ok('Mixer: keine Drehregler mehr im Kanal', await pg.evaluate("!document.querySelector('#mixerChannels .knob-dial')"))
    ok('Mixer: Effekt-Punkte am ACID-Knopf', await pg.evaluate("[...document.querySelectorAll('#mixerChannels .mix-strip')].find(s=>s.querySelector('.mix-name')&&s.querySelector('.mix-name').textContent==='ARP').querySelectorAll('.mx-dots i.on').length")==3)
    # v93 (#50): Pegel grün/gelb/rot, CLIP-LED rastet ein, Spitzenwert, Zurücksetzen per Tippen
    r=await pg.evaluate("""(()=>{ const s=[...document.querySelectorAll('#mixerChannels .mix-strip')].find(x=>x.querySelector('.mix-name')&&x.querySelector('.mix-name').textContent==='ARP');
      const tr=__T.find(t=>t.id==='arp'), m=trUi(tr).mixMeter, fake=v=>({fftSize:4,getFloatTimeDomainData(b){b.set([0,v,-v*0.5,0]);}});
      updateMeter(m,fake(0.5)); const ok1=!m.clipEl.classList.contains('on') && m.pkEl.textContent==='-6.0';
      updateMeter(m,fake(1.5)); const clip=m.clipEl.classList.contains('on'), txt=m.pkEl.textContent, red=m.pkEl.classList.contains('r');
      updateMeter(m,fake(0.1)); const latched=m.clipEl.classList.contains('on');
      m.clipEl.click(); updateMeter(m,fake(0.1)); const reset=!m.clipEl.classList.contains('on') && m.pkEl.textContent==='-20.0';
      return {ok1,clip,txt,red,latched,reset,marks:s.querySelectorAll('.mix-scale span').length}; })()""")
    ok('Mixer: Spitzenwert in dB (−6,0 bei 0,5)', r['ok1'], r)
    ok('Mixer: Übersteuerung > 0 dBFS → CLIP-LED + roter Spitzenwert', r['clip'] and r['red'] and r['txt']=='+3.5', r['txt'])
    ok('Mixer: CLIP-LED bleibt an, bis man sie antippt', r['latched'] and r['reset'])
    ok('Mixer: Skala mit 6 Marken', r['marks']==6, r['marks'])
    # v96: Solo am Gruppenkanal
    r=await pg.evaluate("""(()=>{ const g=document.querySelector('#mixerChannels .grp-strip.grp-drums .mix-solo'); if(!g) return {ok:false};
      g.click(); const allOn=grpTracks('drums').every(t=>t.solo) && !TRACKS.filter(t=>trGrp(t)!=='drums').some(t=>t.solo), lit=g.classList.contains('on');
      const one=grpTracks('drums')[0]; toggleTrackSolo(one); const partOff=!g.classList.contains('on');
      toggleTrackSolo(one); const back=g.classList.contains('on');
      g.click(); const clear=!TRACKS.some(t=>t.solo) && !g.classList.contains('on');
      return {ok:true, allOn, lit, partOff, back, clear, perc:!!document.querySelector('#mixerChannels .grp-strip.grp-perc .mix-solo')}; })()""")
    ok('Mixer: Gruppen-Solo soliert alle Drum-Spuren und leuchtet', r.get('ok') and r['allOn'] and r['lit'], r)
    ok('Mixer: Gruppen-Solo erlischt, wenn eine Spur nicht mehr soliert ist', r.get('partOff') and r.get('back'), r)
    ok('Mixer: Gruppen-Solo erneut tippen hebt alles auf', r.get('clear'), r)
    ok('Mixer: Perc-Gruppe hat auch Solo', r.get('perc'), r)
    await s('fx_05_mixer')
    await pg.click('#mixerChannels .mix-grp'); await pg.wait_for_timeout(300)
    ok('Mixer: Gruppe aufklappen zeigt BD', await pg.evaluate("[...document.querySelectorAll('#mixerChannels .mix-name')].some(e=>e.textContent==='BD')"))
    await pg.click('#mixerChannels .mix-grp'); await pg.wait_for_timeout(300)
    await pg.evaluate("[...document.querySelectorAll('#mixerChannels .mix-strip')].find(s=>s.querySelector('.mix-name')&&s.querySelector('.mix-name').textContent==='ARP').querySelector('.mix-set').click()"); await pg.wait_for_timeout(300)
    ok('Mixer-Knopf öffnet Kanal-Einstellungen (= Mix & FX)', (await pg.text_content('#klT')).startswith('Kanal') and 'Sends' in (await pg.evaluate("[...document.querySelectorAll('#klRows .fxsh span')].map(e=>e.textContent).join()")))
    await pg.click('#klX'); await pg.wait_for_timeout(300)
    await pg.click('#mixerMaster .mix-set'); await pg.wait_for_timeout(300)
    await pg.click('#klRows [data-add]'); await pg.click('#klRows [data-new="limit"]'); await pg.wait_for_timeout(200)
    ok('Master-Effekt Limiter im Signalweg (hinter dem Kompressor)', await ev("masterFx.map(f=>f.t).join()==='comp,limit' && FXG.mfxN.length===2"), await ev("masterFx.map(f=>f.t)"))
    await s('fx_06_master'); await pg.click('#klX')
    # --- Wah (#99): Mix 100 % = kein Originalton, Mix 0 % = Original; Pedal, Play, Kippen (künstliche Sensorwerte), Speichern
    r=await pg.evaluate("""async()=>{ const D=__ev('FXDEF').wah, out={}; for(const [n,P] of [['wet',{ty:'classic',q:4,mx:1}],['vok',{ty:'vocal',q:5,mx:1}],['dry',{ty:'classic',q:4,mx:0}]]){
      const c=new OfflineAudioContext(1,44100,44100), s=c.createBufferSource(), b=c.createBuffer(1,1,44100); b.getChannelData(0)[0]=1; s.buffer=b; const N=D.build(c); N.u(Object.assign({po:0},P)); s.connect(N.i); N.o.connect(c.destination); s.start();
      const d=(await c.startRendering()).getChannelData(0), m=q=>{ let x=0,y=0; for(let k=0;k<d.length;k++){ x+=d[k]*Math.cos(2*Math.PI*q*k/44100); y+=d[k]*Math.sin(2*Math.PI*q*k/44100); } return 20*Math.log10(Math.hypot(x,y)+1e-9); };
      out[n]=[m(n==='vok'?300:450),m(60),m(8000)].map(v=>+v.toFixed(1)); } return out; }""")
    ok('Wah: Mix 100 % ohne Originalton (Bass/Höhen ≥ 30 dB unter der Spitze, Vokal ≥ 25)', all(r[k][0]-max(r[k][1:])>=25 for k in ('wet','vok')) and r['wet'][0]-max(r['wet'][1:])>=30, r)
    ok('Wah: Mix 0 % = Original', all(abs(v)<.1 for v in r['dry']), r['dry'])
    await ev("(()=>{ const t=__T.find(x=>x.id==='bd'); t.fx=[]; openKanal(t); })()"); await pg.click('#klRows [data-add]')
    ok('Wah: Drum-Spuren bieten ihn (noch) nicht an', await pg.locator('#klRows [data-new="wah"]').count()==0); await pg.click('#klX')
    await ev("(()=>{ const t=__T.find(x=>x.id==='piano'); t.fx=[]; trFxRebuild(t); openKanal(t); })()"); await pg.click('#klRows [data-add]'); await pg.click('#klRows [data-new="wah"]'); await pg.click('#klRows .fxslot [data-sl]'); await pg.wait_for_timeout(200)
    F="__T.find(x=>x.id==='piano').fx[0]"
    bx=await pg.locator('.wh-pad').bounding_box(); await pg.mouse.click(bx['x']+bx['width']*.8,bx['y']+40); await pg.wait_for_timeout(250)
    po=await ev(F+'.p.po'); hz=await ev("__T.find(x=>x.id==='piano')._fxN[0].i.context && wahHz("+F+".p)"); ok('Wah: Pedal-Fläche setzt die Stellung', abs(po-.8)<.02, [po,hz])
    await s('fx_07_wah')
    await pg.click('.wh-play'); await pg.wait_for_timeout(400); a=[await ev('isPlaying'),await pg.text_content('.wh-play')]; await pg.click('.wh-play'); await pg.wait_for_timeout(200); a+=[await ev('isPlaying'),await pg.text_content('.wh-play')]
    ok('Wah: Play/Stopp im Gerät', a==[True,'Stopp',False,'Play'], a)
    TILT="v=>{ for(let k=0;k<25;k++) window.dispatchEvent(new DeviceOrientationEvent('deviceorientation',{beta:v,gamma:0})); }"
    await pg.click('.wh-tilt'); await pg.wait_for_timeout(300)   # ohne Erlaubnis (neues Chrome/iOS fragt): Hinweis, Kippen aus
    ok('Wah: Sensor nicht erlaubt = Hinweis, Kippen aus', await ev("WAHU.tilt===false") and 'nicht erlaubt' in await pg.text_content('.wh-msg'), await pg.text_content('.wh-msg'))
    await pg.context.grant_permissions(['accelerometer','gyroscope']); await pg.click('.wh-tilt'); await pg.wait_for_timeout(300); a=[]
    for v in (45,30,60): await pg.evaluate(TILT,v); a.append(round(await ev(F+'.p.po'),2))
    ok('Wah: Kippen – Haltung = Mitte, Oberkante weg = heller', abs(a[0]-.5)<.02 and a[1]>.8 and a[2]<.2, a)
    ok('Wah: Kippen springt im Querformat nicht (gamma +90 → −90)', await ev("[wahDiff(88,75),wahDiff(-89,75),wahDiff(45,45),wahDiff(60,45)].join()")=='13,16,0,15')
    await pg.click('#klX'); await pg.evaluate(TILT,20); ok('Wah: Fenster zu = Kippen aus, Pedal bleibt', await ev("WAHU.tilt===false && Math.abs("+F+".p.po-"+str(a[2])+")<.01"))
    ok('Wah: Preset-Name unabhängig vom Pedal', await ev("fxPreName(FXDEF.wah.pre,"+F+".p)")=='Klassisch')
    ok('Wah: Speichern/Laden behält Pedal und Klang', await ev("(()=>{ const f="+F+", g=fxClean(JSON.parse(JSON.stringify(fxSave([f]))))[0]; return g.t==='wah' && JSON.stringify(g.p)===JSON.stringify(f.p); })()"))
    ok('Schrift überall ≥ 11 px (#19)', not fz.bad, fz.bad)
    ok('Keine JS-Fehler', not errs, errs[:3])
    await b.close()
  fails=[r for r in res if r.startswith('FAIL')]
  print(f'\n{len(res)-len(fails)}/{len(res)} bestanden'); sys.exit(1 if fails else 0)
asyncio.run(main())
