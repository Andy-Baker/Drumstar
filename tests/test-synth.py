# Drumstar-Test (Playwright, headless): SYNTH-Spur (#67) – Plugin Oxo Synth2 über den eigenen WebCLAP-Host.
# Anlegen über „Spur hinzufügen“, Klang-Sheet (Preset, Bereichs-Reiter), Klang im WAV-Export (Pegel ≈ KEYS, Preset/Regler wirken,
# deterministisch), Speichern/Laden (Preset + Abweichungen), Live-Wiedergabe, Freigeben beim Löschen.
# Host selbst (ohne Browser): node --expose-gc tests/wclap-host.js. Start über tests/run.py. Direkt: python3 test-synth.py URL AUSGABEORDNER
import asyncio, sys, math
from playwright.async_api import async_playwright
URL=sys.argv[1]; OUT=sys.argv[2] if len(sys.argv)>2 else '.'
res=[]
from fzscan import FzScan
def ok(n,c,extra=''): res.append(('PASS ' if c else 'FAIL ')+n+(' '+str(extra) if extra else '')); print(res[-1],flush=True)
# Spur allein rendern: Dreiklang auf Step 0 (ganzes Pattern lang); liefert RMS früh (0,05–0,6 s) in dB und eine Signatur
RENDER="""async(o)=>{ const tr=__T.find(t=>t.id===o.id); __T.forEach(t=>t.solo=(t===tr)); tr.reverbAmount=0; tr.delaySend=0; // Hall-Impuls ist zufällig
  tr.events=[]; if(o.ev) tr.events=o.ev.map(e=>Object.assign({v:.8,a:false},e)); else [12,15,19].forEach(n=>tr.events.push({s:0,n,l:__ev('PATTERN_LENGTH'),v:.75,a:false,sl:false})); __ev('evTouch')(tr);
  const b=await __ev('renderPatternToWav')(), d=b.getChannelData(0), sr=b.sampleRate; let s=0, sig=0; const a=Math.floor(sr*.05), e=Math.floor(sr*.6);
  for(let i=a;i<e;i++) s+=d[i]*d[i]; for(let i=0;i<d.length;i+=97) sig=(sig*31+Math.round(d[i]*1e6))%1000000007;
  return {db:20*Math.log10(Math.sqrt(s/(e-a))+1e-12), sig}; }"""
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
    # --- Anlegen
    ok('Kachel SYNTH in „Spur hinzufügen“', await ev("trTiles().some(o=>o.k==='synth')"))
    await ev("(()=>{ const t=trAddNew({k:'synth'}); window.__syn=t; })()")
    await pg.wait_for_function("()=>__ev('SYN').state==='ok'", timeout=20000)
    i=await ev("({id:__syn.id, inst:__syn.inst, p:__syn.synP, sub:instSub(__syn), n:SYN.patches.length, par:SYN.params.length})")
    ok('SYNTH-Spur angelegt, Plugin geladen (179 Presets, 100 Regler)', i['inst']=='synth' and i['n']==179 and i['par']==100, i)
    ok('Spurname zeigt Preset', i['sub']=='PAD PWM Chorus', i['sub'])
    # --- Klang-Sheet
    await ev("openKlang(__syn,'sound')"); await pg.wait_for_timeout(500)
    k=await ev("({fld:!!document.querySelector('#klRows .smp-fld'), btn:document.querySelectorAll('#klRows .syn-bar button').length, rst:document.querySelector('#klRows .syn-bar [data-x=r]').disabled, cards:[...document.querySelectorAll('#klRows .syn-acc>button b')].map(b=>b.textContent), open:[...document.querySelectorAll('#klRows .syn-acc.open')].map(c=>c.dataset.a), rows:document.querySelectorAll('#klRows .srow').length, cls:$id('klSheet').classList.contains('syn'), pegel:/Pegel angeglichen/.test($id('klRows').textContent)})")
    ok('Reiter SOUND: LCD + 4 Knöpfe (Zurück aus) + 7 Karten (alle zu), kein Pegel-Text', k['fld'] and k['btn']==4 and k['rst'] and k['cards']==['Oszillator','Filter','Lautstärke','LFO','Arpeggiator','Effekte','Spielweise'] and k['open']==[] and k['rows']==0 and k['cls'] and not k['pegel'], k)
    await ev("document.querySelector('#klRows .syn-acc[data-a=Filter]>button').click()"); await pg.wait_for_timeout(200)
    await s('synth-klang')
    lay=await ev("[...document.querySelectorAll('#klRows .srow')].filter(r=>{ const i=r.querySelector('input').getBoundingClientRect(), b=r.querySelector('b').getBoundingClientRect(), l=r.querySelector('label').getBoundingClientRect(); return i.right>b.left+1 || l.right>i.left+1; }).length")
    ok('Regler: Name, Schieber, Wert überlagern sich nicht', lay==0, lay)
    j=await ev("(()=>{ const b=[...document.querySelectorAll('#klRows .syn-acc>button')].find(x=>x.textContent.includes('Arpeggiator')); b.scrollIntoView({block:'end'}); const y=b.getBoundingClientRect().top; b.click(); const n=document.querySelector('#klRows .syn-acc[data-a=Arp]>button'); return {d:Math.abs(n.getBoundingClientRect().top-y), open:[...document.querySelectorAll('#klRows .syn-acc.open')].map(c=>c.dataset.a)}; })()")
    ok('Karte öffnen: nur eine offen, Kopf springt nicht', j['open']==['Arp'] and j['d']<2, j)
    t=await ev("[...document.querySelectorAll('#klRows .srow')].map(r=>r.querySelector('label').textContent+'='+r.querySelector('b').textContent)")
    ok('Arpeggiator: deutsche Namen, Werte als Text des Plugins', t[:2]==['An=aus','Richtung=up&down'], t)
    await ev("(()=>{ const i=document.querySelector('#klRows .syn-acc.open .srow input'); i.value=1; i.dispatchEvent(new Event('input',{bubbles:true})); })()")
    h=await ev("({sum:document.querySelector('#klRows .syn-acc.open .h span').textContent, c:document.querySelector('#klRows .syn-acc.open .c').textContent, rst:document.querySelector('#klRows .syn-bar [data-x=r]').disabled})")
    ok('Regler ändern: Kartenkopf + Zurück-Knopf ziehen mit', h['sum'].startswith('an ·') and h['c']=='1 geändert' and not h['rst'], h)
    await ev("(()=>{ synResetParams(__syn); renderKlang(); })()")
    await ev("document.querySelector('#klRows .smp-fld').click()"); await pg.wait_for_timeout(300)
    l=await ev("({open:$id('smpPick').classList.contains('open'), h:[...document.querySelectorAll('#smpPickList .sp-h')].length, cur:(document.querySelector('#smpPickList .cur span')||{}).textContent})")
    ok('Preset-Liste offen, nach Art gruppiert, aktuelles markiert', l['open'] and l['h']>=5 and l['cur']=='PAD PWM Chorus', l)
    await s('synth-presets')
    await ev("(()=>{ smpPickClose(); closeSheets(); })()")
    # --- Klang im Export
    keys=await pg.evaluate(RENDER,{'id':'piano'})
    a=await pg.evaluate(RENDER,{'id':i['id']})
    a2=await pg.evaluate(RENDER,{'id':i['id']})
    ok('SYNTH klingt im WAV-Export', a['db']>-50, round(a['db'],1))
    ok('Pegel ≈ KEYS (±8 dB, Dreiklang)', abs(a['db']-keys['db'])<8, [round(a['db'],1), round(keys['db'],1)])
    ok('Export deterministisch (zweimal gleich)', a['sig']==a2['sig'])
    await ev("synSetParam(__syn,19,5)")
    c=await pg.evaluate(RENDER,{'id':i['id']})
    ok('Regler wirkt (Helligkeit 5 → leiser/dumpfer)', c['sig']!=a['sig'] and c['db']<a['db'], [round(a['db'],1), round(c['db'],1)])
    # --- Speichern/Laden: Preset + Abweichung
    d=await ev("(()=>{ const d=collectPatternData('T',null); return JSON.parse(JSON.stringify(d)); })()")
    ent=[x for x in d['tracks'] if x.get('id')==i['id']][0]
    ok('Gespeichert: synP + synD', ent.get('synP')==1 and ent.get('synD')=={'19':5}, {k:ent.get(k) for k in ('synP','synD')})
    await ev("synSetPreset(__syn,24)")
    await pg.evaluate("d=>{ __ev('applyPatternData')(d); }", d); await pg.wait_for_timeout(800)
    r=await ev("(()=>{ const t=__T.find(x=>x.id==='"+i['id']+"'); window.__syn=t; return {p:t.synP, d:t.synD}; })()")
    ok('Geladen: Preset + Abweichung zurück', r['p']==1 and r['d']=={'19':5}, r)
    e=await pg.evaluate(RENDER,{'id':i['id']})
    ok('Nach Laden gleicher Klang (bitgleich)', e['sig']==c['sig'])
    await ev("synResetParams(__syn)")
    f=await pg.evaluate(RENDER,{'id':i['id']})
    ok('Preset-Werte zurück = Preset-Klang (bitgleich)', f['sig']==a['sig'])
    bad=await ev("(()=>{ const t=trAddNew({k:'synth'}); instLoad(t,{synP:'x', synD:{'abc':1}}); const o={p:t.synP,d:t.synD}; trDelete(t); return o; })()")
    ok('Ungültige Felder → Standard', bad['p']==1 and bad['d'] is None, bad)
    # --- Live
    await ev("(()=>{ __T.forEach(t=>t.solo=(t===__syn)); start(); })()"); await pg.wait_for_timeout(1800)
    pk=await ev("(()=>{ const a=new Float32Array(2048); let m=0; __syn.analyser.getFloatTimeDomainData(a); a.forEach(v=>m=Math.max(m,Math.abs(v))); return m; })()")
    ok('Live: SYNTH klingt beim Abspielen', pk>0.005, round(pk,4))
    # --- Stopp + Tempo kommen beim Plugin an (#102)
    await ev("(()=>{ const P=__syn._syn.node.port, o=P.postMessage.bind(P); window.__msg=[]; P.postMessage=m=>{ if(m.off||m.tp) __msg.push(m); o(m); }; window.__bpm=bpm; bpm=90; })()"); await pg.wait_for_timeout(400)
    ok('Tempo-Änderung beim Abspielen erreicht das Plugin (einmal)', await ev("__msg.length===1 && __msg[0].tp[0]===90 && __msg[0].tp[1]===1"), await ev("JSON.stringify(__msg)"))
    await ev("(()=>{ __msg.length=0; stop(); bpm=__bpm; })()"); await pg.wait_for_timeout(300)
    ok('Stopp erreicht das Plugin (Töne aus, Transport steht)', await ev("__msg.length===2 && !!__msg[0].off && __msg[1].tp[1]===0"), await ev("JSON.stringify(__msg)"))
    # Ablauf wie der WAV-Knopf: erst Stopp, dann Export. Ausklang nach dem letzten Step ist drin, Stopp davor ändert die Datei nicht.
    EXP="""async(play)=>{ if(play){ __ev('start')(); await new Promise(r=>setTimeout(r,400)); __ev('stop')(); }
      const b=await __ev('renderPatternToWav')(), d=b.getChannelData(0), sr=b.sampleRate, e=Math.round((0.05+__ev('PATTERN_LENGTH')*__ev('stepDuration')())*sr);
      const rms=(a,n)=>{ let s=0; for(let i=a;i<a+n;i++) s+=d[i]*d[i]; return Math.round(100*Math.log10(s/n+1e-12))/10; };
      let sig=0; for(let i=0;i<d.length;i+=97) sig=(sig*31+Math.round(d[i]*1e6))%1000000007;
      return {len:Math.round((d.length-e)/sr*10)/10, sig, tail:rms(e+Math.round(.1*sr),Math.round(.2*sr)), end:rms(d.length-Math.round(.05*sr),Math.round(.05*sr))}; }"""
    e1=await pg.evaluate(EXP,False); e2=await pg.evaluate(EXP,True)
    ok('WAV-Export: Plugin klingt nach dem letzten Step aus', e1['tail']>-60 and e1['end']<e1['tail']-6, e1)
    await ev("synSetPreset(__syn,2)"); e3=await pg.evaluate(EXP,False); await ev("synSetPreset(__syn,1)")
    ok('WAV-Export: langer Pad-Ausklang (PAD PWM Raw) wird nicht abgeschnitten', 2.6<e3['len']<=12 and e3['end']<-55, e3)
    ok('Stopp direkt vor dem WAV-Export: Datei bitgleich', e1['sig']==e2['sig'], e2)
    # --- Löschen gibt die Instanz frei
    await ev("trDelete(__syn)"); await pg.wait_for_timeout(300)
    e4=await pg.evaluate(EXP,False); ok('WAV-Export ohne Plugin-Spur: Länge wie bisher (2,6 s Ausklang)', 2.5<=e4['len']<=2.6, e4['len'])
    ok('Spur löschen gibt Plugin-Instanz frei', await ev("SYN_LIVE.size===0 && !__syn._syn"))
    # --- Zweites Plugin PICOH-101 (#93): gleiche Engine, eigene Presets/Bereiche
    ok('Kachel PICOH in „Spur hinzufügen“', await ev("trTiles().some(o=>o.k==='picoh')"))
    await ev("(()=>{ const t=trAddNew({k:'picoh'}); window.__pic=t; })()")
    await pg.wait_for_function("()=>__ev('SYN_PLUG').picoh.state==='ok'", timeout=20000)
    i=await ev("({id:__pic.id, inst:__pic.inst, n:SYN_PLUG.picoh.patches.length, par:SYN_PLUG.picoh.params.length, lv:SYN_PLUG.picoh.levels.length, sub:instSub(__pic), poly:isPoly(__pic)})")
    ok('PICOH-Spur angelegt (14 Presets, 32 Regler, Pegel je Preset, einstimmig, Start Acid Squelch)', i['sub']=='Acid Squelch' and i['inst']=='picoh' and i['n']==14 and i['par']==32 and i['lv']==14 and not i['poly'], i)
    await ev("openKlang(__pic,'sound')"); await pg.wait_for_timeout(400)
    k=await ev("({cards:[...document.querySelectorAll('#klRows .syn-acc>button b')].map(b=>b.textContent), sb:document.querySelector('#klRows .smp-fld .sb').textContent})")
    ok('PICOH: 5 Karten im SH-101-Aufbau, ohne Arpeggiator (#96)', k['cards']==['Oszillator','Filter','Hüllkurve','LFO','Spielweise'], k)
    await ev("document.querySelector('#klRows .syn-acc[data-a=Filter]>button').click()"); await pg.wait_for_timeout(200)
    await s('picoh-klang')
    t=await ev("[...document.querySelectorAll('#klRows .srow')].map(r=>r.querySelector('label').textContent+'='+r.querySelector('b').textContent)")
    ok('Stufenlose Regler mit Wert-Text (Hz, %)', t[0].startswith('Helligkeit=') and 'Hz' in t[0] and t[1].endswith('%'), t)
    lay=await ev("[...document.querySelectorAll('#klRows .srow')].filter(r=>{ const i=r.querySelector('input').getBoundingClientRect(), b=r.querySelector('b').getBoundingClientRect(), l=r.querySelector('label').getBoundingClientRect(); return i.right>b.left+1 || l.right>i.left+1; }).length")
    ok('PICOH-Regler überlagern sich nicht', lay==0, lay)
    w=await ev("(()=>{ const i=document.querySelector('#klRows .syn-acc.open .srow input'); i.value=200; i.dispatchEvent(new Event('input',{bubbles:true})); const v=__pic.synD[12]; i.value=i.dataset.def; i.dispatchEvent(new Event('input',{bubbles:true})); return {v, back:__pic.synD[12]===undefined}; })()")
    ok('Helligkeit logarithmisch (Schieber 20 % ≈ 80 Hz), zurück auf Standard = keine Abweichung', 60<w['v']<100 and w['back'], w)
    await ev("document.querySelector('#klRows .smp-fld').click()"); await pg.wait_for_timeout(300)
    l=await ev("[...document.querySelectorAll('#smpPickList .sp-h')].map(h=>h.textContent)")
    ok('PICOH-Presets nach Art (Init, Acid, Bass …)', l[:3]==['Init · 1','Acid · 3','Bass · 3'], l)
    await ev("(()=>{ smpPickClose(); closeSheets(); })()")
    await ev("synSetPreset(__pic,0)")
    pa=await pg.evaluate(RENDER,{'id':i['id']})
    ok('PICOH klingt im WAV-Export, Pegel ≈ KEYS (±8 dB, Grundklang gehalten)', pa['db']>-50 and abs(pa['db']-keys['db'])<8, [round(pa['db'],1), round(keys['db'],1)])
    v0=await pg.evaluate(RENDER,{'id':i['id']})
    await ev("setTrackVol(__pic,__pic.vol/2)")
    v1=await pg.evaluate(RENDER,{'id':i['id']})
    await ev("setTrackVol(__pic,__pic.vol*2)")
    ok('Mixer-Fader wirkt auf Plugin-Spur (halbe Lautstärke ≈ −6 dB, #98)', abs((v1['db']-v0['db'])+6)<1, round(v1['db']-v0['db'],1))
    await ev("synSetPreset(__pic,1)")
    pb=await pg.evaluate(RENDER,{'id':i['id']})
    pb2=await pg.evaluate(RENDER,{'id':i['id']})
    ok('Preset wechseln wirkt (Acid Squelch), deterministisch', pb['sig']!=pa['sig'] and pb['sig']==pb2['sig'] and pb['db']>-50, round(pb['db'],1))
    sl1=await pg.evaluate(RENDER,{'id':i['id'],'ev':[{'s':0,'n':12,'l':2,'sl':True},{'s':2,'n':24,'l':2,'sl':False}]})
    sl0=await pg.evaluate(RENDER,{'id':i['id'],'ev':[{'s':0,'n':12,'l':2,'sl':False},{'s':2,'n':24,'l':2,'sl':False}]})
    ok('Slide gleitet bei PICOH (Legato → Portamento, #94)', sl1['sig']!=sl0['sig'], [round(sl1['db'],1), round(sl0['db'],1)])
    ok('PICOH-Arpeggio bleibt aus, auch mit alter Abweichung', await ev("(()=>{ const k=__pic.synD; __pic.synD={30:2}; const v=synVal(__pic,30); __pic.synD=k; return v===0; })()"))
    await ev("synSetParam(__pic,13,0.1)")
    d=await ev("(()=>{ const d=collectPatternData('T',null); return JSON.parse(JSON.stringify(d)); })()")
    ent=[x for x in d['tracks'] if x.get('id')==i['id']][0]
    pc=await pg.evaluate(RENDER,{'id':i['id']})
    await ev("synSetPreset(__pic,5)")
    await pg.evaluate("d=>{ __ev('applyPatternData')(d); }", d); await pg.wait_for_timeout(800)
    r=await ev("(()=>{ const t=__T.find(x=>x.id==='"+i['id']+"'); window.__pic=t; return {inst:t.inst, p:t.synP, d:t.synD}; })()")
    pd=await pg.evaluate(RENDER,{'id':i['id']})
    ok('PICOH speichern/laden: Preset + Abweichung, gleicher Klang', r=={'inst':'picoh','p':1,'d':{'13':0.1}} and pd['sig']==pc['sig'] and pc['sig']!=pb['sig'], r)
    await ev("(()=>{ synSetPreset(__pic,0); __T.forEach(t=>t.solo=(t===__pic)); __pic.events=[{s:0,n:12,l:PATTERN_LENGTH,v:.8,a:false,sl:false}]; evTouch(__pic); start(); })()"); await pg.wait_for_timeout(700)
    PK="(()=>{ const a=new Float32Array(2048); let m=0; __pic.analyser.getFloatTimeDomainData(a); a.forEach(v=>m=Math.max(m,Math.abs(v))); return m; })()"
    p1=await ev(PK); await ev("stop()"); await pg.wait_for_timeout(500); p2=await ev(PK)
    ok('Stopp beendet eine lange Plugin-Note (#102)', p1>0.005 and p2<0.001, [round(p1,4), round(p2,5)])
    await ev("trDelete(__pic)"); await pg.wait_for_timeout(300)
    ok('PICOH löschen gibt Instanz frei', await ev("SYN_LIVE.size===0 && !__pic._syn"))
    ok('Schrift überall ≥ 11 px (#19)', not fz.bad, fz.bad)
    ok('Keine JS-Fehler', not errs, errs[:3])
    await b.close()
  fails=[r for r in res if r.startswith('FAIL')]
  print(f'\n{len(res)-len(fails)}/{len(res)} bestanden'); sys.exit(1 if fails else 0)
asyncio.run(main())
