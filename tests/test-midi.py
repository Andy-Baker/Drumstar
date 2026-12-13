# Drumstar-Test (Playwright, headless): MIDI-Keyboard (#73) und Tastatur teilen (#79). Web MIDI wird simuliert
# (requestMIDIAccess-Attrappe mit einem Eingang, Nachrichten per window.__midi([…])). Prüft: Werkzeug/Sheet, Gerät,
# Lampe, Note → richtige Live-Stimme und Tonhöhe, Acid einstimmig, Drums nach GM, Haltepedal, Teilung (links feste
# Spur, rechts gewählte), Taste drücken = Teilungspunkt, Oktave je Seite, Einspielen nur in die offene Spur mit
# Ausgleich, Speichern/Laden der Einstellungen.
import asyncio, sys
from playwright.async_api import async_playwright
URL=sys.argv[1] if len(sys.argv)>1 else 'http://localhost:8768/index.html'; OUT=sys.argv[2] if len(sys.argv)>2 else '.'; res=[]
def ok(n,c,x=''): res.append(('PASS ' if c else 'FAIL ')+n+(' '+str(x) if x else '')); print(res[-1],flush=True)
FAKE="""
(()=>{ const inp={id:'k1', name:'Test-Keys 49', state:'connected', onmidimessage:null};
  const acc={inputs:new Map([['k1',inp]]), outputs:new Map(), onstatechange:null};
  navigator.requestMIDIAccess=()=>Promise.resolve(acc);
  window.__midi=(d,age)=>{ if(inp.onmidimessage) inp.onmidimessage({data:new Uint8Array(d), timeStamp:performance.now()-(age||0)}); };
})();
"""
SPY="""
window.__v=[]; window.__d=[]; window.__rel=0;
for(const k of Object.keys(INSTR)){ const I=INSTR[k], f=I.live; I.live=function(tr,n,v,lg){ __v.push([tr.id,n,+v.toFixed(2),!!lg]); const h=f.apply(this,arguments); return h&&h.rel ? {rel(){ __rel++; h.rel(); }} : h; }; }
const _t=triggerTrack; triggerTrack=function(tr,t,v,a){ __d.push([tr.id,a|0]); return _t.apply(this,arguments); };
const _off=liveAcidOff; liveAcidOff=function(tr){ __v.push([tr.id,'off']); return _off(tr); };
const _on=liveAcidOn; liveAcidOn=function(tr,n,v,lg){ __v.push([tr.id,'on',n,!!lg]); return _on.apply(this,arguments); };
1
"""
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(args=['--autoplay-policy=no-user-gesture-required'])
    ctx=await b.new_context(viewport={'width':360,'height':780},device_scale_factor=2)
    await ctx.add_init_script(FAKE)
    pg=await ctx.new_page(); errs=[]
    pg.on('pageerror',lambda e:errs.append(str(e)[:200]))
    await pg.goto(URL,wait_until='domcontentloaded'); await pg.wait_for_timeout(1800)
    await pg.evaluate("localStorage.removeItem('mrm44_midi'); initAudio()"); await pg.wait_for_timeout(300)
    await pg.evaluate(SPY)
    await pg.click('#settingsBtn'); await pg.wait_for_timeout(300)
    ok('Werkzeug „MIDI-Keyboard“ sichtbar', await pg.is_visible('#midiToolBtn'))
    await pg.click('#midiToolBtn'); await pg.wait_for_timeout(300)
    ok('MIDI-Sheet offen, Einstellungen zu', await pg.evaluate("$id('midiSheet').classList.contains('open') && !$id('setSheet').classList.contains('open')"))
    ok('aus: nur Schalter', await pg.evaluate("!MIDI.on && !$id('midiBody').querySelector('.mi-dev')"))
    await pg.evaluate("__midi([0x90,60,100])")
    ok('aus: Taste spielt nichts', await pg.evaluate("__v.length===0"))
    await pg.click('#midiOn [data-v="1"]'); await pg.wait_for_timeout(300)
    ok('an: Gerät in der Liste', await pg.evaluate("MIDI.on && $id('midiBody').querySelector('.mi-dev.ok b').textContent==='Test-Keys 49'"))
    ok('Lampe am Zahnrad an', await pg.evaluate("!$id('midiLed').hidden && $id('midiLed').classList.contains('on')"))
    ok('ohne Teilung: „Spielt … = gewählte Spur“', await pg.evaluate("!!$id('midiBody').querySelector('.mi-tr')"))
    # KEYS wählen, C4 → Halbton passend zu den Tastennamen der Piano Roll
    await pg.evaluate("selectTrack(TRACKS.findIndex(t=>t.id==='piano')); __v=[]")
    await pg.evaluate("__midi([0x90,60,100])"); await pg.wait_for_timeout(50)
    r=await pg.evaluate("[__v[0], pitchNoteName(TRACKS.find(t=>t.id==='piano'), __v[0]&&__v[0][1])]")
    ok('KEYS: C4 spielt Taste „C4“ der Spur', r[0] and r[0][0]=='piano' and r[1]=='C4', r)
    ok('Anschlag übernommen (100/127)', r[0] and abs(r[0][2]-0.79)<0.02, r)
    await pg.evaluate("__midi([0x80,60,0])"); await pg.wait_for_timeout(30)
    ok('Loslassen beendet die Note', await pg.evaluate("__rel===1 && MIDI.act.size===0"))
    # Haltepedal
    await pg.evaluate("__rel=0; __midi([0xB0,64,127]); __midi([0x90,64,90]); __midi([0x80,64,0])")
    ok('Pedal hält die Note', await pg.evaluate("__rel===0 && MIDI.susQ.length===1"))
    await pg.evaluate("__midi([0xB0,64,0])")
    ok('Pedal los → Note aus', await pg.evaluate("__rel===1 && MIDI.susQ.length===0"))
    # Acid einstimmig: zweite Taste gleitet, Loslassen der zweiten → zurück, beide los → aus
    await pg.evaluate("selectTrack(TRACKS.findIndex(t=>t.id==='arp')); __v=[]; __midi([0x90,48,100]); __midi([0x90,51,100]); __midi([0x80,51,0]); __midi([0x80,48,0])")
    v=await pg.evaluate("__v")
    on=[x for x in v if len(x)==4 and x[1]=='on']
    ok('Acid: Legato, zurückgleiten, aus', len(on)==3 and not on[0][3] and on[1][3] and on[2][3] and on[2][2]==on[0][2] and v[-1]==['arp','off'], v)
    ok('Acid: C3 = Halbton für Taste „C3“', await pg.evaluate("pitchNoteName(TRACKS.find(t=>t.id==='arp'), __v[0][1])==='C3'"))
    # Drums nach GM auf die Zeilen der gewählten Drum-Spur
    await pg.evaluate("selectTrack(TRACKS.findIndex(t=>t.id==='bd')); __d=[]; __v=[]; [36,38,42,44,46,51,53,49].forEach(m=>{ __midi([0x99,m,100]); __midi([0x89,m,0]); })")
    d=await pg.evaluate("__d")
    ok('Drums GM: Kick, Snare, Hi-Hat zu/Pedal/offen, Ride/Bell, Crash', d==[['bd',0],['sd',0],['ch',0],['ch',2],['oh',0],['rd',0],['rd',1],['cy',0]], d)
    ok('Drums: keine Melodie-Stimme', await pg.evaluate("__v.length===0"))
    await pg.evaluate("__d=[]; __midi([0x90,37,100]); __midi([0x90,60,100])")
    ok('Drums: Rimshot aus PERC, Taste ohne GM stumm', await pg.evaluate("JSON.stringify(__d)") == '[["rs",0]]')
    await pg.evaluate("midiAllOff()")
    # Teilung: links ohne Sampler-Spur = DRUMS, rechts = gewählte Spur (KEYS)
    await pg.evaluate("selectTrack(TRACKS.findIndex(t=>t.id==='piano'))")
    await pg.click('#midiSplit [data-v="1"]'); await pg.wait_for_timeout(200)
    ok('Teilung an: Leiste, Karten, kein „Spielt“', await pg.evaluate("MIDI.split && !!$id('midiStrip') && !!$id('midiZL') && !$id('midiBody').querySelector('.mi-tr')"))
    ok('Teilung C4, links ab Werk DRUMS, rechts KEYS', await pg.evaluate("MIDI.cut===60 && midiLeft().dt && midiLeft().dt.id==='drums' && $id('midiZR').textContent.indexOf('KEYS')>=0"))
    await pg.evaluate("__d=[]; __v=[]; __midi([0x90,36,100]); __midi([0x90,64,100]); midiAllOff()")
    ok('links Kick, rechts KEYS', await pg.evaluate("JSON.stringify(__d)==='[[\"bd\",0]]' && __v.length===1 && __v[0][0]==='piano'"), await pg.evaluate("[__d,__v]"))
    # rechts folgt der gewählten Spur
    await pg.evaluate("selectTrack(TRACKS.findIndex(t=>t.id==='cosmic')); __v=[]; __midi([0x90,64,100]); midiAllOff()")
    ok('rechts folgt der gewählten Spur (COSMIC)', await pg.evaluate("__v.length===1 && __v[0][0]==='cosmic'"))
    # Taste drücken = Teilungspunkt
    await pg.click('#midiLearn'); await pg.wait_for_timeout(100)
    ok('Lernen wartet', await pg.evaluate("!!MIDI.learn && $id('midiLearn').classList.contains('wait')"))
    await pg.evaluate("__v=[]; __d=[]; __midi([0x90,55,100]); __midi([0x80,55,0])"); await pg.wait_for_timeout(100)
    ok('Taste G3 → Teilung G3, spielt dabei nichts', await pg.evaluate("MIDI.cut===55 && !MIDI.learn && __v.length===0 && __d.length===0 && $id('midiBody').querySelector('.mi-lcd').textContent.indexOf('G3')>=0"))
    await pg.click('[data-mc="1"]'); await pg.wait_for_timeout(50)
    ok('› = ein Halbton höher', await pg.evaluate("MIDI.cut===56"))
    # Linke Spur wählen: ACID, Oktave +1
    await pg.click('#midiLSel'); await pg.wait_for_timeout(100)
    ok('Spurliste links', await pg.evaluate("$id('midiBody').querySelectorAll('.mi-menu [data-mt]').length===TRACKS.filter(t=>t.type==='arp').length+DRUM_TRACKS.length"))
    await pg.click('.mi-menu [data-mt="arp"]'); await pg.wait_for_timeout(100)
    await pg.click('[data-mo="L1"]'); await pg.wait_for_timeout(50)
    await pg.evaluate("__v=[]; __midi([0x90,36,100]); midiAllOff()")
    r=await pg.evaluate("[MIDI.L, __v[0], pitchNoteName(TRACKS.find(t=>t.id==='arp'), __v[0][1])]")
    ok('links ACID, Oktave +1: C2 spielt „C3“', r[0]=={'t':'arp','o':1} and r[1][0]=='arp' and r[2]=='C3', r)
    # Pedal mit Teilung nur rechts
    await pg.evaluate("__rel=0; __midi([0xB0,64,127]); __midi([0x90,70,100]); __midi([0x80,70,0]); __midi([0x90,40,100]); __midi([0x80,40,0])")
    ok('Pedal mit Teilung: nur rechts gehalten', await pg.evaluate("MIDI.susQ.length===1 && MIDI.susQ[0].z==='R'"))
    await pg.evaluate("__midi([0xB0,64,0])")
    await pg.screenshot(path=OUT+'/midi-teilen.png')
    # Speichern / Laden
    ok('gespeichert', await pg.evaluate("(c=>c.on && c.split && c.cut===56 && c.L.t==='arp' && c.L.o===1)(JSON.parse(localStorage.getItem('mrm44_midi')))"))
    await pg.reload(wait_until='domcontentloaded'); await pg.wait_for_timeout(1800)
    ok('nach Neuladen: an, verbunden, Teilung wie vorher', await pg.evaluate("MIDI.on && MIDI.inputs.length===1 && MIDI.split && MIDI.cut===56 && MIDI.L.t==='arp' && MIDI.L.o===1 && $id('midiLed').classList.contains('on')"))
    # Einspielen: nur in die offene Spur (KEYS), links (ACID) nur live; Ausgleich zurückgerechnet
    await pg.evaluate("initAudio()"); await pg.wait_for_timeout(300)
    await pg.evaluate(SPY)
    await pg.evaluate("MIDI.lat=0; const p=TRACKS.find(t=>t.id==='piano'), a=TRACKS.find(t=>t.id==='arp'); p.events=[]; evTouch(p); window.__a0=JSON.stringify(a.events); prOpen(p); 1")
    await pg.wait_for_timeout(300)
    await pg.evaluate("prRec=true; prSetMode('play'); $id('playBtn').click()"); await pg.wait_for_timeout(700)
    s=await pg.evaluate("__midi([0x90,72,100]); [prStepPos(), TRACKS.find(t=>t.id==='piano').events.map(e=>[e.s,e.n])]")
    n72=await pg.evaluate("midiNoteN(TRACKS.find(t=>t.id==='piano'),72)")
    ev=s[1]
    ok('Rec: Note in die offene Spur, Taste leuchtet', len(ev)==1 and ev[0][1]==n72 and await pg.evaluate(f"(k=>!k || k.classList.contains('down'))(prKb.querySelector('[data-n=\"{n72}\"]'))"), s)
    await pg.wait_for_timeout(600); await pg.evaluate("__midi([0x80,72,0])")
    ok('Rec: Länge beim Loslassen', await pg.evaluate("TRACKS.find(t=>t.id==='piano').events[0].l>=2"), await pg.evaluate("TRACKS.find(t=>t.id==='piano').events[0]"))
    await pg.evaluate("__midi([0x90,40,100]); __midi([0x80,40,0])")
    ok('Rec: linke Seite (ACID) nicht aufgenommen', await pg.evaluate("JSON.stringify(TRACKS.find(t=>t.id==='arp').events)===__a0"))
    # Ausgleich: 200 ms (+ Alter 0) → Step um 200 ms/Steplänge früher
    r=await pg.evaluate("""(()=>{ MIDI.lat=200; const p=TRACKS.find(t=>t.id==='piano'); p.events=[]; const pos=prStepPos(0.2), L=PATTERN_LENGTH;
      __midi([0x90,74,100]); const e=p.events.find(e=>e.n===midiNoteN(p,74)); __midi([0x80,74,0]);
      return [e&&e.s, Math.round(pos)%L]; })()""")
    ok('Rec: Ausgleich rückt die Note nach vorn', r[0] is not None and r[0]==r[1], r)
    r=await pg.evaluate("(()=>{ const L=seqLength(), d=stepDuration(), p0=prStepPos(0), q=prStepPos((p0+0.5)*d); return [p0,q,L]; })()")
    ok('Ausgleich über den Pattern-Anfang: läuft ans Ende um', abs(r[1]-(r[2]-0.5))<0.05, r)
    await pg.evaluate("$id('playBtn').click(); prClose()")
    # Audio pausiert (kein Tipp nach Neuladen): Note verwerfen statt stauen, Hinweis im Sheet
    await pg.evaluate("audioCtx.suspend()"); await pg.wait_for_timeout(200)
    await pg.evaluate("__v=[]; selectTrack(TRACKS.findIndex(t=>t.id==='piano')); midiOpen(); __midi([0x90,72,100]); __midi([0x80,72,0])"); await pg.wait_for_timeout(100)
    ok('Audio pausiert: keine gestaute Note, Hinweis', await pg.evaluate("__v.length===0 && MIDI.wake && !!$id('midiBody').querySelector('.mi-wake')"))
    await pg.evaluate("audioCtx.resume()"); await pg.wait_for_timeout(300)
    await pg.evaluate("__midi([0x90,72,100]); __midi([0x80,72,0])"); await pg.wait_for_timeout(100)
    ok('Audio läuft: Note klingt, Hinweis weg', await pg.evaluate("__v.length===1 && !MIDI.wake && !$id('midiBody').querySelector('.mi-wake')"))
    # „Taste drücken“ und Sheet zu → Lernen aus
    await pg.click('#midiLearn'); await pg.wait_for_timeout(50); await pg.evaluate("closeSheets()"); await pg.wait_for_timeout(50)
    ok('Sheet zu bricht „Taste drücken“ ab', await pg.evaluate("!MIDI.learn"))
    ok('ohne Web MIDI: Werkzeug ausgeblendet', await pg.evaluate("(b=>{ b.hidden=true; const n=getComputedStyle(b).display==='none'; b.hidden=false; return n; })($id('midiToolBtn'))"))
    # Aus = alles aus, Lampe weg
    await pg.evaluate("midiEnable(false)")
    ok('aus: Lampe aus', await pg.evaluate("$id('midiLed').hidden"))
    ok('keine Seitenfehler', not errs, errs)
    await b.close()
  fails=[r for r in res if r.startswith('FAIL')]
  print(f"\n{len(res)-len(fails)}/{len(res)} PASS"); sys.exit(1 if fails else 0)
asyncio.run(main())
