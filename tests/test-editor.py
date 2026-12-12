# Drumstar-Test (Playwright, headless): Noteneditor, Klaviatur, Klang-Sheet, Harmonie, Querformat.
# Start über tests/run.py (bereitet index.html vor und startet den Server).
# Direkt: python3 test-editor.py URL AUSGABEORDNER
import asyncio, sys, json
from playwright.async_api import async_playwright
URL=sys.argv[1]; OUT=sys.argv[2]
res=[]
from fzscan import FzScan
def ok(n,c,extra=''): res.append(('PASS ' if c else 'FAIL ')+n+(' '+str(extra) if extra else '')); print(res[-1],flush=True)
PINCH="""([f,g])=>{const vp=document.getElementById('prView'),r=vp.getBoundingClientRect(),cx=r.left+r.width/2,cy=r.top+r.height/2;
const ev=(t,id,x,y)=>vp.dispatchEvent(new PointerEvent(t,{pointerId:id,clientX:x,clientY:y,bubbles:true}));
ev('pointerdown',11,cx-50,cy-40);ev('pointerdown',12,cx+50,cy+40);
for(let i=1;i<=5;i++){const kx=1+(f-1)*i/5,ky=1+(g-1)*i/5;ev('pointermove',11,cx-50*kx,cy-40*ky);ev('pointermove',12,cx+50*kx,cy+40*ky);}
ev('pointerup',11,0,0);ev('pointerup',12,0,0);return document.getElementById('prZoomL').textContent;}"""
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(args=['--autoplay-policy=no-user-gesture-required','--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream'])
    pg=await b.new_page(viewport={'width':390,'height':844}); errs=[]
    pg.on('pageerror',lambda e:errs.append(str(e)[:300])); pg.on('console',lambda m: m.type=='error' and errs.append(m.text[:200]))
    await pg.goto(URL,wait_until='domcontentloaded'); await pg.wait_for_timeout(1500)
    fz=FzScan()
    async def s(n): await pg.screenshot(path=f'{OUT}/{n}.png'); await fz(pg,n)
    async def grp(n):
        await pg.click('#grpBtn'); await pg.click(f'#grpMenu button:has-text("{n}")'); await pg.wait_for_timeout(200)
    ev=lambda: pg.evaluate("__T[__sel()].events.map(e=>[e.s,e.n,e.l,+e.v.toFixed(2),!!e.a,!!e.sl])")
    await grp('ACID')
    await pg.evaluate("document.getElementById('taClearBtn').click()"); await pg.wait_for_timeout(100)
    await s('00_pattern_acid')
    ok('Spur-Zeile: nur ein Klang-Button', await pg.evaluate("!document.getElementById('tbSynth') && !!document.getElementById('tbSound').offsetParent"))
    await pg.click('#prPv'); await pg.wait_for_timeout(500); await s('01_editor_empty')
    ok('Editor offen', await pg.evaluate("document.getElementById('prWin').classList.contains('open')"))
    # Klaviatur-Leiste (#57): Tasten statt Namen, 48 px, Name nur bei C, Tonart-Zeilen getönt
    kb=await pg.evaluate("""(()=>{ const L=document.getElementById('prLbl'), col=document.getElementById('prLblCol');
      const w=L.querySelectorAll('.pkl.w').length, b=L.querySelectorAll('.pkl.b').length, names=[...L.querySelectorAll('.pkn')].map(e=>e.textContent);
      const row=document.querySelector('#prCv .prr:not(.rt):not(.ox)'), bg=row?getComputedStyle(row).backgroundColor:'';
      return {w,b,names,cw:col.getBoundingClientRect().width,bg}; })()""")
    ok('Klaviatur: Tasten da', kb['w']>=5, kb)
    ok('Klaviatur: schwarze Tasten ab Werk (#59)', kb['b']>=3, kb['b'])
    ok('Klaviatur: 48 px breit', abs(kb['cw']-48)<1, kb['cw'])
    ok('Klaviatur: Namen nur bei C', len(kb['names'])>=1 and all(n.startswith('C') and not n.startswith('C#') for n in kb['names']), kb['names'])
    ok('Tonart-Zeilen getönt', kb['bg'] not in ('','rgba(0, 0, 0, 0)','transparent'), kb['bg'])
    w0=await pg.evaluate("document.getElementById('prLblCol').getBoundingClientRect().width")
    hh=await pg.evaluate("prV(prTr).rh")
    await pg.evaluate(PINCH,[1,0.6]); await pg.wait_for_timeout(150)
    w1=await pg.evaluate("document.getElementById('prLblCol').getBoundingClientRect().width"); h1=await pg.evaluate("prV(prTr).rh")
    k1=await pg.evaluate("Math.round(document.querySelector('#prLbl .pkl.w').getBoundingClientRect().width)")
    ok('Pinch: Tastenbreite bleibt, Höhe zoomt', w1==w0 and k1==48 and h1!=hh, (w0,w1,k1,hh,h1))
    pv=await pg.evaluate("""(()=>{ let got=null; const o=window.pitchPreview; window.pitchPreview=(t,n,v)=>{ got=n; };
      const k=document.querySelector('#prLbl .pkl.w'), r=k.getBoundingClientRect();
      k.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,clientX:r.right-4,clientY:r.top+r.height/2,pointerId:21}));
      window.pitchPreview=o; return [got, +k.dataset.n, k.classList.contains('on')]; })()""")
    ok('Taste antippen spielt Ton', pv[0] is not None and pv[0]==pv[1] and pv[2], pv)
    await pg.evaluate("prV(prTr).fit=true; prRender()"); await pg.wait_for_timeout(200)
    ok('Zoom 100%', (await pg.text_content('#prZoomL')).strip()=='100%', await pg.text_content('#prZoomL'))
    vb=await pg.locator('#prView').bounding_box()
    # Tippen: Note setzen (Step 3)
    cw=vb['width']/16
    await pg.mouse.click(vb['x']+cw*2.5, vb['y']+vb['height']*0.5); await pg.wait_for_timeout(150)
    e1=await ev(); ok('Tippen setzt Note', len(e1)==1 and e1[0][0]==2, e1)
    ok('Notenleiste zeigt Auswahl', await pg.evaluate("!!document.querySelector('#prFoot .pr-info')"))
    await s('02_note_selected')
    # leer tippen bei Auswahl = abwählen, nicht setzen
    await pg.mouse.click(vb['x']+cw*8.5, vb['y']+vb['height']*0.3); await pg.wait_for_timeout(150)
    ok('Mit Auswahl leer tippen = abwählen', len(await ev())==1 and not await pg.evaluate("!!document.querySelector('#prFoot .pr-info')"))
    await pg.mouse.click(vb['x']+cw*8.5, vb['y']+vb['height']*0.3); await pg.wait_for_timeout(150)
    ok('zweite Note gesetzt', len(await ev())==2)
    # Note ziehen: zweite Note um 2 Steps nach rechts
    n=pg.locator('#prNotes .prn.sel'); bb=await n.bounding_box()
    await pg.mouse.move(bb['x']+bb['width']/2,bb['y']+bb['height']/2); await pg.mouse.down(); await pg.mouse.move(bb['x']+bb['width']/2+cw*2,bb['y']+bb['height']/2,steps=6); await pg.mouse.up(); await pg.wait_for_timeout(150)
    e=await ev(); ok('Note verschieben', any(x[0]==10 for x in e), e)
    # Länge: Griff ziehen
    h=pg.locator('#prNotes .prn.sel .prhd'); hb=await h.bounding_box()
    await pg.mouse.move(hb['x']+12,hb['y']+12); await pg.mouse.down(); await pg.mouse.move(hb['x']+12+cw*2,hb['y']+12,steps=5); await pg.mouse.up(); await pg.wait_for_timeout(150)
    e=await ev(); ok('Länge per Griff', any(x[0]==10 and x[2]==3 for x in e), e)
    # Accent / Slide / Duplizieren
    await pg.click('#prFoot [data-pa=acc]'); await pg.click('#prFoot [data-pa=sld]'); await pg.wait_for_timeout(100)
    e=await ev(); ok('Accent+Slide', any(x[0]==10 and x[4] and x[5] for x in e), e)
    await pg.click('#prFoot [data-pa=dup]'); await pg.wait_for_timeout(100)
    e=await ev(); ok('Duplizieren', len(e)==3 and any(x[0]==13 for x in e), e)
    await pg.click('#prFoot [data-pa=del]'); await pg.wait_for_timeout(100)
    ok('Löschen', len(await ev())==2)
    await pg.click('#prTool [data-pa=undo]'); await pg.wait_for_timeout(150)
    ok('Rückgängig', len(await ev())==3)
    # Velocity
    vr=await pg.locator('#prVel').bounding_box()
    await pg.mouse.click(vr['x']+cw*2.5, vr['y']+vr['height']*0.8); await pg.wait_for_timeout(100)
    e=await ev(); ok('Velocity setzen', any(x[0]==2 and x[3]<0.4 for x in e), e)
    # Pinch Zoom + Pan
    z=await pg.evaluate(PINCH,[0.5,1]); ok('Pinch raus bleibt bei 16 Steps = 100% (Minimum)', z.strip()=='100%', z)
    z=await pg.evaluate(PINCH,[3,1.5]); ok('Pinch rein', int(z.strip('%'))>120, z)
    sx0=await pg.evaluate("__T[__sel()]._prv.sx")
    await pg.mouse.move(vb['x']+300,vb['y']+300); await pg.mouse.down(); await pg.mouse.move(vb['x']+100,vb['y']+250,steps=6); await pg.mouse.up(); await pg.wait_for_timeout(100)
    sx1=await pg.evaluate("__T[__sel()]._prv.sx"); ok('Ein Finger leer = scrollen', sx1>sx0, (sx0,sx1)); ok('Scrollen setzt keine Note', len(await ev())==3)
    await s('03_zoomed')
    await pg.click('#prTool [data-pa=fit]'); await pg.wait_for_timeout(150); await s('04_fit')
    # Abspielen + Playhead + Pos
    await pg.click('#prFoot [data-pa=play]'); await pg.wait_for_timeout(1500)
    ok('Playhead sichtbar', await pg.evaluate("getComputedStyle(document.getElementById('prPh')).display!=='none'"))
    ok('Position läuft', (await pg.text_content('#prPos'))!='1.1.1', await pg.text_content('#prPos'))
    await s('05_playing')
    await pg.click('#prFoot [data-pa=play]'); await pg.wait_for_timeout(200)
    # Solo
    await pg.click('#prFoot [data-pa=solo]'); ok('Solo an', await pg.evaluate("!!__T[__sel()].solo")); await pg.click('#prFoot [data-pa=solo]')
    # Klaviatur
    await pg.click('#prTool [data-pm=play]'); await pg.wait_for_timeout(400); await s('06_keys')
    nk=await pg.evaluate("document.querySelectorAll('#prKb .pkw').length"); ok('11 weiße Tasten', nk==11, nk)
    mw=await pg.locator('#prMw').bounding_box(); lab0=await pg.text_content('#prZoomL')
    await pg.mouse.move(mw['x']+mw['width']-4,mw['y']+15); await pg.mouse.down(); await pg.mouse.move(mw['x']+mw['width']+40,mw['y']+15,steps=4); await pg.mouse.up(); await pg.wait_for_timeout(150)
    nk2=await pg.evaluate("document.querySelectorAll('#prKb .pkw').length"); ok('Rand ziehen = mehr Tasten', nk2>nk, nk2)
    mw=await pg.locator('#prMw').bounding_box()
    await pg.mouse.move(mw['x']+mw['width']/2,mw['y']+15); await pg.mouse.down(); await pg.mouse.move(mw['x']+mw['width']/2+50,mw['y']+15,steps=4); await pg.mouse.up(); await pg.wait_for_timeout(150)
    ok('Fenster ziehen = Lage', (await pg.text_content('#prZoomL'))!=lab0, await pg.text_content('#prZoomL'))
    k=pg.locator('#prKb .pkw').nth(3); kb=await k.bounding_box(); await pg.mouse.click(kb['x']+kb['width']/2,kb['y']+kb['height']*0.8)
    ok('Taste spielbar (kein Fehler)', not errs, errs)
    # Rec: im Bearbeiten-Modus -> wechselt zu Spielen
    await pg.click('#prTool [data-pm=edit]'); await pg.wait_for_timeout(200)
    await pg.click('#prFoot [data-pa=rec]'); await pg.wait_for_timeout(200)
    ok('Rec schaltet auf Klaviatur', await pg.evaluate("document.getElementById('prWin').classList.contains('play')"))
    await pg.click('#prFoot [data-pa=rec]'); await pg.click('#prTool [data-pm=edit]'); await pg.wait_for_timeout(200)
    # Klang-Sheet
    await pg.click('#prTop [data-pa=klang]'); await pg.wait_for_timeout(350); await s('07_klang_sound')
    ok('Klang Sound: Filter-Regler', await pg.evaluate("document.querySelectorAll('#klRows .srow').length")==5)
    await pg.click('#klTabs [data-t=fx]'); await pg.wait_for_timeout(150); await s('08_klang_fx')
    await pg.click('#klTabs [data-t=key]'); await pg.wait_for_timeout(150); await s('09_klang_key')
    await pg.click('#klRows .kl-keys button:has-text("C")'); await pg.wait_for_timeout(150)
    ok('Grundton C', await pg.evaluate("__T[__sel()].rootNote")==3)
    await pg.click('#klRows .kl-scales button:has-text("Dorisch")'); await pg.wait_for_timeout(150)
    ok('Skala Dorisch', await pg.evaluate("__T[__sel()].scale")=='dorian')
    await pg.click('#klX'); await pg.wait_for_timeout(250)
    await pg.click('#prTop [data-pa=opt]'); await pg.wait_for_timeout(350); await s('10_opt')
    ok('Nur Skalentöne ab Werk aus (#59): alle Töne', await pg.evaluate("document.querySelectorAll('#prCv .prr').length")>60, await pg.evaluate("document.querySelectorAll('#prCv .prr').length"))
    await pg.click('#prShRows .pr-orow:nth-of-type(2) button:has-text("AN")'); await pg.wait_for_timeout(150)
    ok('Nur Skalentöne an -> weniger Zeilen', await pg.evaluate("document.querySelectorAll('#prCv .prr').length")<60, await pg.evaluate("document.querySelectorAll('#prCv .prr').length"))
    await pg.click('#prShRows .pr-orow:nth-of-type(2) button:has-text("AUS")'); await pg.wait_for_timeout(150)
    await pg.click('#prShX'); await pg.wait_for_timeout(250); await s('11_chromatic')
    # Cosmic + Harmonie: gestrichelt, anfassen = umwandeln
    await pg.click('#prIBtn'); await pg.click('#prMenu button:has-text("COSMIC")'); await pg.wait_for_timeout(300)
    await pg.click('#prBack'); await pg.wait_for_timeout(200)
    await pg.evaluate("document.querySelector('#hmPanel button')?.click()"); await pg.wait_for_timeout(200)
    await pg.evaluate("[...document.querySelectorAll('#hmModes button')].find(b=>b.textContent.trim()==='Akkord')?.click()"); await pg.wait_for_timeout(200)
    await pg.click('#prPv'); await pg.wait_for_timeout(500); await s('12_cosmic_harmony')
    g=await pg.evaluate("document.querySelectorAll('#prNotes .prn.gen').length"); ok('Harmonie-Noten gestrichelt', g>0, g)
    ok('Harmonie-Hinweis', await pg.evaluate("getComputedStyle(document.getElementById('prHmB')).display!=='none'"))
    n=pg.locator('#prNotes .prn').first; bb=await n.bounding_box(); await pg.mouse.click(bb['x']+bb['width']/2,bb['y']+bb['height']/2); await pg.wait_for_timeout(200)
    ok('Anfassen = eigene Noten', await pg.evaluate("document.querySelectorAll('#prNotes .prn.gen').length")==0)
    await s('13_cosmic_converted')
    # Keys: Klang-Sheet Instrument
    await pg.click('#prIBtn'); await pg.click('#prMenu button:has-text("KEYS")'); await pg.wait_for_timeout(300)
    await pg.click('#prTop [data-pa=klang]'); await pg.click('#klTabs [data-t=sound]'); await pg.wait_for_timeout(300); await s('14_keys_klang')
    await pg.click('#klRows .am-seg button:has-text("RHODES")'); await pg.wait_for_timeout(200)
    ok('Keys -> Rhodes', await pg.evaluate("__T.find(t=>t.id==='piano').sound")=='rhodes'); ok('Kopf zeigt RHODES', (await pg.text_content('#prSub'))=='RHODES')
    await pg.click('#klX'); await pg.wait_for_timeout(250)
    # Querformat
    await pg.set_viewport_size({'width':844,'height':390}); await pg.wait_for_timeout(600); await s('15_land_edit')
    ok('Quer: Kopfzeile enthält Werkzeug', await pg.evaluate("document.querySelectorAll('#prLand [data-pm]').length")==2)
    await pg.click('#prLand [data-pm=play]'); await pg.wait_for_timeout(400); await s('16_land_keys')
    nk=await pg.evaluate("document.querySelectorAll('#prKb .pkw').length"); ok('Quer: 15 Tasten', nk==15, nk)
    await pg.click('#prLand [data-pm=edit]'); await pg.wait_for_timeout(300)
    vb=await pg.locator('#prView').bounding_box(); await pg.mouse.click(vb['x']+vb['width']*0.3, vb['y']+vb['height']*0.5); await pg.wait_for_timeout(200); await s('17_land_sel')
    ok('Quer: Notenleiste in Kopfzeile', await pg.evaluate("!!document.querySelector('#prLand .pr-info')"))
    await pg.set_viewport_size({'width':390,'height':844}); await pg.wait_for_timeout(500)
    await pg.click('#prBack'); await pg.wait_for_timeout(300)
    # Drums: Klang-Sheet ohne Reiter
    await grp('DRUMS'); await pg.click('#tbSound'); await pg.wait_for_timeout(300); await s('18_drums_klang')
    ok('Drums: keine Reiter, Tune da', await pg.evaluate("getComputedStyle(document.getElementById('klTabs')).display==='none' && [...document.querySelectorAll('#klRows label')].some(l=>l.textContent==='Tune')"))
    await pg.click('#klX'); await pg.wait_for_timeout(250)
    # Seite kopieren (#69): nur die gewählte Spur, andere bleiben; Rückgängig im Toast
    r=await pg.evaluate("""(()=>{ setPatternLength(32); currentPage=0; renderPageNav(); renderAllForPage();
      const T=id=>TRACKS.find(t=>t.id===id), bd=T('bd'), sd=T('sd');
      for(let i=0;i<32;i++){ bd.steps[i]=i<16&&i%4===0?VEL_NORMAL:VEL_OFF; sd.steps[i]=i<16&&i%8===4?VEL_NORMAL:(i===20?VEL_NORMAL:VEL_OFF); }
      selectTrack(TRACKS.indexOf(bd)); renderAllForPage(); return 1; })()""")
    await pg.click('#pageCopyBtn'); await pg.wait_for_timeout(250)
    r=await pg.evaluate("""(()=>{ const T=id=>TRACKS.find(t=>t.id===id), bd=T('bd'), sd=T('sd');
      return {bd:bd.steps.slice(16,32).map(v=>v?1:0).join(''), sd:sd.steps.slice(16,32).map(v=>v?1:0).join(''), page:currentPage, toast:document.querySelector('#hmToast span').textContent}; })()""")
    ok('Seite kopieren: nur gewählte Spur (BD), SD bleibt', r['bd']=='1000100010001000' and r['sd']=='0000100000000000' and r['page']==1 and 'Seite 1 → 2' in r['toast'], r)
    await pg.click('#hmToast button'); await pg.wait_for_timeout(250)
    r=await pg.evaluate("({bd:TRACKS.find(t=>t.id==='bd').steps.slice(16,32).some(v=>v), page:currentPage})")
    ok('Seite kopieren: Rückgängig', not r['bd'] and r['page']==0, r)
    await pg.evaluate("setPatternLength(16); currentPage=0; renderPageNav(); renderAllForPage()")
    # Instrument-Register (#24): Eigenschaften, eigene Felder speichern/laden, Klang-Sheet nach Register
    r=await pg.evaluate("""(()=>{ const T=id=>TRACKS.find(t=>t.id===id), A=T('arp'), C=T('cosmic'), P=T('piano');
      const meta=[A,C,P].map(t=>[prName(t),isPoly(t),trOct(t),trInst(t).grp]).concat([[trInst(T('bd'))]]);
      C.cosmicWidth=.33; P.sound='rhodes'; P.tremolo=.4; const d=JSON.parse(JSON.stringify(collectPatternData('t','t')));
      const sv=id=>d.tracks.find(t=>t.id===id), foreign=('cosmicWidth' in sv('arp'))||('cosmicWidth' in sv('piano'))||('sound' in sv('cosmic'));
      C.cosmicWidth=.9; P.sound='piano'; P.tremolo=0; applyTrackAndFillData(d); const back=[C.cosmicWidth,P.sound,P.tremolo];
      const bad=JSON.parse(JSON.stringify(d)); bad.tracks.find(t=>t.id==='piano').sound='gibtsnicht'; delete bad.tracks.find(t=>t.id==='cosmic').cosmicAir; applyTrackAndFillData(bad); const fix=[P.sound, C.cosmicAir];
      const old=JSON.parse(JSON.stringify(d)); old.tracks=old.tracks.filter(t=>t.id!=='cosmic'); C.cosmicWidth=.1; C.vol=.2; applyTrackAndFillData(old);
      const sheet=id=>{ klTr=T(id); klTab='sound'; klView.length=0; klMode='klang'; renderKlang(); const s=$id('klSheet');
        return {cos:s.classList.contains('cos'), pno:s.classList.contains('pno'), xy:!!$id('klXy'), lab:[...document.querySelectorAll('#klRows label')].map(l=>l.textContent), seg:document.querySelectorAll('#klRows .am-seg button').length}; };
      return {meta, foreign, back, fix, fresh:[C.cosmicWidth, C.vol, C.events.length], a:sheet('arp'), c:sheet('cosmic'), p:sheet('piano'), grp:[!!grpSoundTr('piano'), !!grpSoundTr('cosmic'), !!grpSoundTr('drums')]}; })()""")
    ok('Register: Name/Akkorde/Oktave/Gruppe je Instrument, Drums ohne', r['meta']==[['ACID',False,0,'acid'],['COSMIC',True,24,'cosmic'],['KEYS',True,12,'piano'],[None]], r['meta'])
    ok('Register: nur eigene Felder gespeichert und zurückgeladen', not r['foreign'] and r['back']==[.33,'rhodes',.4], r)
    ok('Register: ungültiger Keys-Klang/fehlendes Cosmic-Feld → Standard', r['fix']==['piano',.18], r['fix'])
    ok('Register: Pattern ohne Cosmic → Cosmic leer mit Werksklang', r['fresh']==[.62,.68,0], r['fresh'])
    ok('Register: Klang-Sheet je Instrument (Acid XY+Accent, Cosmic Width, Keys Klangwahl)',
       r['a']['xy'] and 'Accent' in r['a']['lab'] and not r['a']['cos'] and r['c']['cos'] and not r['c']['xy'] and 'Width' in r['c']['lab'] and 'Accent' not in r['c']['lab']
       and r['p']['pno'] and r['p']['seg']>=3 and 'Ton' in r['p']['lab'], r)
    ok('Register: Klang-Auswahl an der Kit-Taste nur bei Keys', r['grp']==[True,False,False], r['grp'])
    # Spuren hinzufügen (#13): Kopieren/Anlegen, Umbenennen, Löschen + Rückgängig, Speichern/Laden (mel), alte Stände, Song-Clips, Beats je Instrument
    r=await pg.evaluate("""(async()=>{ const L=()=>TRACKS.filter(trInst).map(t=>t.id+':'+trTitle(t)).join(' ');
      const base=JSON.parse(JSON.stringify(collectPatternData('t0','t0'))); const P=TRACKS.find(t=>t.id==='piano');
      P.events=[{s:0,n:0,l:4,v:.9,a:false},{s:8,n:7,l:4,v:.8,a:false}]; P._idx=null; evTouch(P);
      const R=trAddNew({k:'piano',sound:'rhodes',label:'RHODES',src:P,notes:true}), C=trAddNew({k:'cosmic',label:'PAD'});
      const add=[L(), R.sound, R.events.length, TRACKS[activeTrackIdx]===C, ARR_GROUPS.map(g=>g.id).join(',')];
      trRename(R,'E-PIANO'); const ren=[trTitle(R), R.short, ARR_GROUPS.find(g=>g.id==='piano2').label, melNameFree('KEYS'), melNameFree('DRUMS'), melNameFree('keys 9')];
      arr.bars=8; arrStamp('piano2',0); const d=JSON.parse(JSON.stringify(songCollect('s','s')));
      trDelete(TRACKS.find(t=>t.id==='arp')); const del=[L(), ARR_GROUPS.some(g=>g.id==='acid')]; hmToastFn(); const und=L();
      trDelete(TRACKS.find(t=>t.id==='arp')); const d2=JSON.parse(JSON.stringify(collectPatternData('x','x')));
      const old=JSON.parse(JSON.stringify(d)); delete old.mel; applyPatternData(old); const lo=L();
      songApply(d); const ls=[L(), (arr.clips.piano2||[]).length, TRACKS.find(t=>t.id==='piano2').sound, TRACKS.find(t=>t.id==='piano2').events.length];
      applyPatternData(d2); const ld=L();
      selectTrack(TRACKS.findIndex(t=>t.id==='piano2')); const bt=beatCollect('piano','b'); selectTrack(TRACKS.findIndex(t=>t.id==='cosmic'));
      await beatApply(bt,false); const ba=TRACKS.find(t=>t.id==='piano').events.length;
      const ab=JSON.parse(JSON.stringify(bt)); ab.group='acid'; ab.tracks[0].events=[{s:0,n:0,l:1,v:.85,a:false,sl:false}]; await beatApply(ab,false); const ac=L();
      let full=0; while(melCount()<MEL_MAX){ trAddNew({k:'arp',label:melSuggest('ACID')}); full++; } trAddSheet(null); const go=$id('trGo').disabled; closeSheets();
      applyPatternData(base); const back=L();
      grpSelRender(); const menu=document.querySelectorAll('#grpMenu .grp-dots').length+'/'+!!document.querySelector('#grpMenu .grp-add');
      ovRender(); const song=document.querySelectorAll('#ovRows .ar-lab.tap').length+'/'+!!document.querySelector('#ovRows .ov-add');
      return {add,ren,del,und,lo,ls,ld,ba,ac,full,go,back,menu,song}; })()""")
    ok('#13 Spur kopieren/anlegen: hinter Original, Klang, Noten, Auswahl', r['add'][0]=='arp:ACID cosmic:COSMIC cosmic2:PAD piano:KEYS piano2:RHODES' and r['add'][1:4]==['rhodes',2,True]
       and r['add'][4]=='drums,perc,acid,cosmic,cosmic2,piano,piano2', r['add'])
    ok('#13 Umbenennen + Namensprüfung', r['ren']==['E-PIANO','E-P','E-PIANO',False,False,True], r['ren'])
    ok('#13 Original löschen + Rückgängig', r['del']==['cosmic:COSMIC cosmic2:PAD piano:KEYS piano2:E-PIANO',False] and r['und'].startswith('arp:ACID '), [r['del'],r['und']])
    ok('#13 alter Stand ohne mel → ACID, COSMIC, KEYS', r['lo']=='arp:ACID cosmic:COSMIC piano:KEYS', r['lo'])
    ok('#13 Song laden: Spuren, Clips, Klang, Noten', r['ls']==['arp:ACID cosmic:COSMIC cosmic2:PAD piano:KEYS piano2:E-PIANO',1,'rhodes',2], r['ls'])
    ok('#13 gelöschte Original-Spur bleibt beim Laden weg', r['ld']=='cosmic:COSMIC cosmic2:PAD piano:KEYS piano2:E-PIANO', r['ld'])
    ok('#13 Keys-Beat lädt in Keys-Spur, Acid-Beat legt fehlende Acid-Spur an', r['ba']==2 and r['ac'].endswith('arp:ACID'), [r['ba'],r['ac']])
    ok('#13 höchstens 7 Melodiespuren', r['go'] is True, r)
    ok('#13 Standard laden → 3 Melodiespuren; Menü/Song mit Aktionen', r['back']=='arp:ACID cosmic:COSMIC piano:KEYS' and r['menu']=='5/true' and r['song']=='5/true', [r['back'],r['menu'],r['song']])
    # Weitere Drum-/Perc-Spuren (#70): Zeilen wählen, Stimme ab Werk, eigenes Kit/Gruppe, Choke je Spur, Fill-Schichtung, Beats/Sets, Speichern/Laden, Löschen
    r=await pg.evaluate("""(async()=>{ const G=()=>ARR_GROUPS.map(g=>g.id+'('+g.ids.length+')').join(','), T=id=>TRACKS.find(t=>t.id===id);
      const base=JSON.parse(JSON.stringify(collectPatternData('t0','t0'))); const D=dtById('drums');
      const d2=dtAddNew({kind:'drums',name:'DRUMS 2',kit:'fm909',rows:['bd','sd','ch','oh'],src:D,notes:true});
      const add=[G(), d2.rows.map(r=>trVoice(T(r))+':'+trRole(T(r))+':'+trShort(T(r))+':'+voiceKitId(r)).join(' '), T('bd_2').steps.join()===T('bd').steps.join(), patternGroup, trGrp(T('sd_2')), GRP_KEYS.join(',')];
      setPatternGroup('drums2',true); applyStandardKit('fm808'); const kit=[D.kit,d2.kit]; updateKitLabel();
      const bt=beatCollect('drums','b'); const beat=[bt.tracks.map(x=>x.id).join(','), bt.kitId];
      fillIntensity=.7; const f=generateFillOverride(8); const fill=['bd_2','sd_2'].every(k=>f[k] && JSON.stringify(f[k])===JSON.stringify(f[rowBase(k)]));
      drumSet.voices.sd_2={t:'syn',kitId:'fm909',v:'rs'}; d2.set={id:null,name:null,dirty:false};
      const p2=dtAddNew({kind:'perc',name:'CONGA',kit:'latin',rows:['hc','cb']}); const perc=p2.rows.map(r=>trVoice(T(r))).join(',');
      arr.bars=8; arrStamp('drums2',4,4); const sd=JSON.parse(JSON.stringify(songCollect('s','s')));
      dtDelete(d2); const del=[G(), GRP_KEYS.indexOf('drums2'), Object.keys(drumSet.voices).filter(k=>/_2$/.test(k)&&!/^(hc|cb)/.test(k)).length]; hmToastFn(); const und=[G(), (dtById('drums2')||{}).kit, (T('bd_2')||{steps:[]}).steps.filter(v=>v>0).length];
      const old=JSON.parse(JSON.stringify(sd)); delete old.drt; applyPatternData(old); const lo=G();
      songApply(sd); const ls=[G(), dtById('drums2').kit, JSON.stringify(drumSet.voices.sd_2), (arr.clips.bd_2||[]).length, dtById('perc2').name];
      let n=0; while(dtExtras().length<DT_MAX_EXTRA){ dtAddNew({kind:'drums',name:'X'+(n++),rows:['bd']}); } dtAddSheet('drums'); const full=$id('trGo').disabled; closeSheets();
      grpSelRender(); const menu=[...document.querySelectorAll('#grpMenu > button')].filter(b=>b.querySelector('.grp-dots')).length;
      dtActSheet(dtById('drums')); const orig=!!trSheet.querySelector('[data-a=del][disabled]') && !trSheet.querySelector('[data-a=ren]'); closeSheets();
      // Choke nur innerhalb der Spur: Nachklang der offenen Hi-Hat (DRUMS) nach Closed Hat von DRUMS 2 bzw. DRUMS
      applyPatternData(base); const c2=dtAddNew({kind:'drums',name:'DRUMS 2',kit:'rock',rows:['ch']}); D.kit='rock';
      TRACKS.forEach(t=>{ if(t.steps) t.steps.fill(0); if(t.type==='arp'){ t.events=[]; t._idx=null; evTouch(t); } t.muted=false; t.solo=false; });
      const tail=async()=>{ const b=await renderPatternToWav(), L=b.getChannelData(0), sr=b.sampleRate; let e=0; for(let i=Math.floor(sr*.55);i<Math.floor(sr*1.2);i++) e+=L[i]*L[i]; return e; };
      T('oh').steps[0]=VEL_NORMAL; const oh=await tail(); T('ch_2').steps[2]=VEL_NORMAL; const other=await tail(); T('ch_2').steps[2]=0; T('ch').steps[2]=VEL_NORMAL; const same=await tail();
      applyPatternData(base); const back=[G(), GRP_KEYS.join(',')];
      return {add,kit,beat,fill,perc,del,und,lo,ls,full,menu,orig,choke:[oh,other,same],back}; })()""")
    # Zeilen hinzufügen (#2 Stufe 3, Variante A): Set-Editor, Sound wählen, Kit-Wechsel behält Sound, Set/Speichern/Laden, Entfernen + Rückgängig, max. 16
    rx=await pg.evaluate("""(async()=>{ const T=id=>TRACKS.find(t=>t.id===id), D=dtById('drums'), P=dtById('perc');
      const base=JSON.parse(JSON.stringify(collectPatternData('t0','t0')));
      setPatternGroup('drums',true); openSetEditor(); const btn=document.querySelector('#dsRows .ds-addrow'); btn.click();
      const pend=[dxPending, $id('dsSheet').classList.contains('open'), $id('dsShT').textContent, !!document.querySelector('#dsList .ds-it.base'), !$id('dsDelRow')];
      dsPick('x1',{t:'syn',kitId:'latin',v:'cgh'}); const x=T('x1');
      const add=[dxPending, $id('dsSheet').classList.contains('open'), trVoice(x), trShort(x), trGrp(x), D.rows.join(','), ARR_GROUPS.find(g=>g.id==='drums').ids.length, document.querySelectorAll('#dsRows .ds-row.ds-x').length];
      x.steps[0]=VEL_NORMAL; x.steps[6]=VEL_NORMAL;
      applyStandardKit('fm909'); const kit=[trVoice(x), voiceKitId('x1'), dtCustom(D)];
      dtActive().set.name='Conga Set'; await dsSaveCurrent(); const sets=await dsAll(); const st=sets.find(z=>z.name==='Conga Set'); const setx=JSON.stringify(st.x);
      const sd=JSON.parse(JSON.stringify(collectPatternData('s','s')));
      openSetEditor(); dsOpenSheet('x1'); const hasDel=!!$id('dsDelRow'); dxDelete('x1'); const del=[!T('x1'), D.rows.length]; hmToastFn(); const und=[!!T('x1'), T('x1') && T('x1').steps.filter(v=>v>0).length, trVoice(T('x1'))];
      applyPatternData(base); const lo=[!T('x1'), D.rows.length];
      applyPatternData(sd); const ls=[!!T('x1'), T('x1').steps.filter(v=>v>0).length, trVoice(T('x1')), T('x1').xb];
      applyPatternData(base); setPatternGroup('drums',true); await applyOwnSet(st); const fromSet=[D.rows.filter(rowIsX).length, trVoice(T(D.rows.filter(rowIsX)[0]))];
      applyPatternData(base); openSetEditor(); document.querySelector('#dsRows .ds-addrow').click(); const cid=dxPending; $id('dsShX').click(); const cancel=[!T(cid), dxPending, D.rows.length];
      setPatternGroup('perc',true); openSetEditor(); let n=0; while(!dxFull(P) && n<20){ dxAdd(P,{t:'syn',kitId:'rock',v:'cl'}); n++; } dsRender(); const full=[P.rows.length, document.querySelector('#dsRows .ds-addrow').disabled];
      applyPatternData(base); dxAdd(D,{t:'syn',kitId:'latin',v:'tb'}); T('x1').steps[2]=VEL_NORMAL; const d2=dtAddNew({kind:'drums',name:'DRUMS 2',rows:['bd'],src:D,notes:true}); const cp=[d2.rows.join(','), trVoice(T('x1_2')), T('x1_2').steps[2]>0];
      grpSelRender(); const lbl=[...document.querySelectorAll('#grpMenu > button')].find(b=>/^DRUMS/.test(b.textContent)).querySelector('small').textContent;
      applyPatternData(base); $id('dsCloseBtn').click(); setPatternGroup('drums',true);
      return {pend,add,kit,setx,del,hasDel,und,lo,ls,fromSet,cancel,full,cp,lbl}; })()""")
    ok('#2 Zeile hinzufügen: neue Zeile, Sound-Auswahl ohne Original/Entfernen', rx['pend'][0]=='x1' and rx['pend'][1] and 'Neue Zeile' in rx['pend'][2] and not rx['pend'][3] and rx['pend'][4], rx['pend'])
    ok('#2 Sound gewählt: Conga, eigene Zeile in DRUMS (Gruppe, Song, Set-Editor)', rx['add'][0] is None and not rx['add'][1] and rx['add'][2]=='cgh' and rx['add'][4]=='drums' and rx['add'][5].endswith(',x1') and rx['add'][6]==9 and rx['add'][7]==1, rx['add'])
    ok('#2 Kit-Wechsel: hinzugefügte Zeile behält Sound, zählt nicht als „angepasst“', rx['kit']==['cgh','latin',False], rx['kit'])
    ok('#2 eigenes Set merkt hinzugefügte Zeile, Set laden legt sie an', 'cgh' in rx['setx'] and rx['fromSet']==[1,'cgh'], [rx['setx'],rx['fromSet']])
    ok('#2 Entfernen (nur hinzugefügte) + Rückgängig mit Noten', rx['hasDel'] and rx['del']==[True,8] and rx['und']==[True,2,'cgh'], [rx['del'],rx['und']])
    ok('#2 Speichern/Laden: alter Stand ohne Zeile, eigener Stand mit Noten + Sound', rx['lo']==[True,8] and rx['ls']==[True,2,'cgh','cgh'], [rx['lo'],rx['ls']])
    ok('#2 ✕ ohne Wahl nimmt neue Zeile weg; höchstens 16 Zeilen', rx['cancel']==[True,None,8] and rx['full']==[16,True], [rx['cancel'],rx['full']])
    ok('#2 Spur kopieren nimmt hinzugefügte Zeile mit', rx['cp'][0]=='bd_2,x1_2' and rx['cp'][1]=='tb' and rx['cp'][2] is True, rx['cp'])
    ok('#70 Drum-Spur mit gewählten Zeilen: Stimme/Rolle/Name ab Werk, eigenes Kit, Noten kopiert, eigene Gruppe',
       r['add'][0]=='drums(8),drums2(4),perc(5),acid(1),cosmic(1),piano(1)' and r['add'][1]=='bd:kick:BD:fm909 sd:snare:SD:fm909 ch:hat:CH:fm909 oh:openhat:OH:fm909'
       and r['add'][2] is True and r['add'][3]=='drums2' and r['add'][4]=='drums2' and r['add'][5]=='drums,perc,drums2', r['add'])
    ok('#70 Kit-Taste wirkt nur auf die gewählte Drum-Spur', r['kit']==['rock','fm808'], r['kit'])
    ok('#70 DRUMS-Beat aus DRUMS 2 speichert Stimmen ab Werk + Kit', r['beat']==['bd,sd,ch,oh','fm808'], r['beat'])
    ok('#70 Fill von DRUMS auf DRUMS 2 geschichtet', r['fill'] is True, r)
    ok('#70 Perc-Spur mit Latin-Kit spielt Conga/Bongo', r['perc']=='cgh,bgh', r['perc'])
    ok('#70 Löschen räumt Gruppe/Tausch ab, Rückgängig stellt Kit + Noten her', r['del'][1]==-1 and r['del'][2]==0 and 'drums2' not in r['del'][0] and r['und'][1]=='fm808' and r['und'][2]>0, [r['del'],r['und']])
    ok('#70 alter Stand ohne drt → keine weiteren Drum-Spuren', r['lo']=='drums(8),perc(5),acid(1),cosmic(1),piano(1)', r['lo'])
    ok('#70 Song laden: Spuren, Kit, Tausch, Clips, Name', r['ls'][0]=='drums(8),drums2(4),perc(5),perc2(2),acid(1),cosmic(1),piano(1)' and r['ls'][1]=='fm808'
       and r['ls'][2]=='{"t":"syn","kitId":"fm909","v":"rs"}' and r['ls'][3]==1 and r['ls'][4]=='CONGA', r['ls'])
    ok('#70 höchstens 3 zusätzliche; DRUMS/PERC ab Werk nicht löschbar', r['full'] is True and r['orig'] is True, r)
    ok('#70 Hi-Hat-Choke nur innerhalb der Spur', r['choke'][0]>0 and r['choke'][1]>0.8*r['choke'][0] and r['choke'][2]<0.1*r['choke'][0], r['choke'])
    ok('#70 Standard laden → nur DRUMS/PERC', r['back']==['drums(8),perc(5),acid(1),cosmic(1),piano(1)','drums,perc'], r['back'])
    # Sampler (#8): Spur nur über „Spur hinzufügen“, Akkord, Grundton am Sample, Speichern/Laden, alte SAMPLE-Spur → Sampler, Beats
    r=await pg.evaluate("""(async()=>{ const L=()=>TRACKS.filter(trInst).map(t=>t.id+':'+trTitle(t)).join(' ');
      const base=JSON.parse(JSON.stringify(collectPatternData('t0','t0')));
      const def=[L(), TRACKS.some(t=>t.id==='mc'), ARR_GROUPS.some(g=>g.id==='sample'), trTiles().some(o=>o.k==='sampler')];
      const S=trAddNew({k:'sampler',label:melSuggest('SAMPLER')}); S.events=[0,4,7].map(n=>({s:0,n,l:4,v:.9,a:false})).concat([{s:8,n:12,l:2,v:.8,a:false}]); S._idx=null; evTouch(S);
      const add=[L(), isPoly(S), S.smp, prSubName(S), groupOfTrack(S), S.color];
      await samplerSync(); const kb0=samplerGet('kb'); await kb0.p; const st=samplerGet('str'); const werk=[st.state, Object.keys(SMP_INSTR).join(), smpSlot(st,60,0.2).l, smpSlot(st,60,1.3).l, smpSlot(st,61,0.85).root, smpSlot(samplerGet('kb'),40,0.15).l, samplerGet('kb').state];
      await samplerSync(); const freed=[!!SMPL.kb, !!SMPL.str];
      klTr=S; klTab='sound'; klView.length=0; klMode='klang'; renderKlang();
      const fld=document.querySelector('#klRows .smp-fld'); fld.click(); const pick=$id('smpPick').classList.contains('open');
      const rows=document.querySelectorAll('#smpPickList [data-k]').length, grpH=[...document.querySelectorAll('#smpPickList .sp-h')].map(h=>h.textContent).join(','), curK=(document.querySelector('#smpPickList .cur')||{}).dataset?.k;
      const sheet=[$id('klSheet').classList.contains('smp'), rows, [...document.querySelectorAll('#klRows label')].map(l=>l.textContent).join(','), !!document.querySelector('#klRows .smp-root'), fld.querySelector('.nm').textContent, pick, grpH, curK];
      document.querySelector('#smpPickList [data-k="piz"]').click(); sheet.push($id('smpPick').classList.contains('open'), S.smp, document.querySelector('#klRows .smp-fld .nm').textContent); await samplerGet('piz').p;
      // #71: neue Werk-Instrumente laden, Gruppe, Art, Slot-Wahl
      const NEW=['hrp','ep','vib','mar','glo','kal']; const nw=[];
      for(const k of NEW){ const X=samplerGet(k); await X.p; nw.push(k+':'+X.state+':'+(SMP_INSTR[k].grp||'Orchester')+':'+X.mode+':'+(X.buf?Math.round(X.buf.duration):0)); delete SMPL[k]; }
      sheet.push(nw.join('|'));
      S.smp='glas'; S.smpRel=.5; const d=JSON.parse(JSON.stringify(collectPatternData('s','s'))); const sv=d.tracks.find(t=>t.id===S.id);
      const saved=[d.mel.map(e=>e.inst).join(','), sv.smp, sv.smpRel, sv.events.length, 'sound' in sv];
      applyPatternData(base); const gone=L(); applyPatternData(d); const T=TRACKS.find(t=>t.id==='sampler');
      const back=[L(), T.smp, T.smpRel, T.events.length];
      const bad=JSON.parse(JSON.stringify(d)); bad.tracks.find(t=>t.id==='sampler').smp=7; applyPatternData(bad); const fix=TRACKS.find(t=>t.id==='sampler').smp;
      // Grundton am Sample: Note auf Grundton = Originaltonhöhe; Erkennen auf Werksample
      const W=samplerGet('vox'), Ba=samplerGet('bass'), sr=44100, tb=new AudioBuffer({length:sr,numberOfChannels:1,sampleRate:sr}), td=tb.getChannelData(0);
      for(let i=0;i<sr;i++){ const t=i/sr; let v=0; for(let k=1;k<=12;k++) v+=Math.sin(2*Math.PI*329.63*k*t)/k; td[i]=0.3*v*Math.exp(-t*2); } // E4 mit Obertönen (wie Saite)
      const det=[smpDetect(W), smpDetect({buf:tb,off:0}), smpDetect(Ba)];
      // alte SAMPLE-Spur: mit Sample-Zuordnung → Sampler-Spur „SAMPLE“, ohne → weg
      localStorage.setItem('mrm44_sampleTrackId','p_test');
      const old=JSON.parse(JSON.stringify(base)); delete old.mel; old.tracks.push({id:'mc',steps:[0,0,0.85,0,1.3,0,0,0,0,0,0,0,0,0,0,0],vol:.7,tune:.5,reverbAmount:.1});
      old.kind='song'; old.arrangement={enabled:true,bars:4,clips:{mc:[{start:1,bars:1,steps:[0.85,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0]}]}};
      songApply(old); const M=TRACKS.find(t=>t.id==='sampler');
      const mig=M ? [L(), M.smp, M.vol, M.events.map(e=>e.s+':'+(33+M.rootNote+e.n+12)+(e.a?'A':'')).join(' '), (arr.clips.sampler||[]).map(c=>c.start+':'+c.events.length).join(), !!arr.clips.mc] : null;
      localStorage.removeItem('mrm44_sampleTrackId');
      const old2=JSON.parse(JSON.stringify(base)); delete old2.mel; old2.tracks.push({id:'mc',steps:[0.85,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],vol:.9,tune:.5}); applyPatternData(old2); const nomig=L();
      const ob=mcBeat({id:'b1',kind:'beat',group:'sample',name:'alt',length:16,sampleId:'p_x',tracks:[{id:'mc',steps:[0.85,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],vol:.8,tune:.5}]});
      const beat=[ob.group, ob.tracks.length, ob.tracks[0].smp, ob.tracks[0].events.length, 'sampleId' in ob];
      applyPatternData(base);
      return {def,add,werk,freed,sheet,saved,gone,back,fix,det,mig,nomig,beat}; })()""")
    ok('#8 Sampler nicht ab Werk, keine SAMPLE-Spur mehr, Kachel in „Spur hinzufügen“', r['def']==['arp:ACID cosmic:COSMIC piano:KEYS',False,False,True], r['def'])
    ok('#8 Sampler-Spur: mehrstimmig, Standard STREICHER, eigene Gruppe, grün', r['add']==['arp:ACID cosmic:COSMIC piano:KEYS sampler:SAMPLER',True,'str','STREICHER','sampler','#8be86a'], r['add'])
    ok('#61 Werk-Instrumente geladen, Stufe nach Velocity, nächste Zone', r['werk']==['ok','str,piz,kb,kba,hrp,ep,vib,mar,glo,kal',0,1,62,0,'ok'], r['werk'])
    ok('#61 Instrument ohne Spur wird freigegeben', r['freed']==[False,True], r['freed'])
    ok('#8 Klang-Sheet: Attack/Release, kein Grundton bei Werk-Instrument', r['sheet'][0] and r['sheet'][2]=='Attack,Release' and not r['sheet'][3], r['sheet'])
    ok('#71 neue Instrumente laden (Harfe, E-Piano, Vibraphon, Marimba, Glockenspiel, Kalimba)', all(':ok:' in x for x in r['sheet'][11].split('|')) and ':hold:' in r['sheet'][11].split('|')[1] and 'Tasten & Mallets:oneshot' in r['sheet'][11].split('|')[3] and r['sheet'][11].split('|')[0].split(':')[2]=='Orchester', r['sheet'][11])
    ok('#71 Sound-Auswahl: LCD-Feld → Fenster mit Gruppen, aktuelles markiert, Wahl schließt', r['sheet'][4]=='STREICHER' and r['sheet'][5] and r['sheet'][1]>=13 and r['sheet'][6].startswith('Belegung,Orchester,Tasten & Mallets,Synth,Meine Samples') and r['sheet'][7]=='str' and r['sheet'][8] is False and r['sheet'][9]=='piz' and r['sheet'][10]=='PIZZICATO', r['sheet'])
    ok('#8 Speichern: mel + eigene Felder, kein Keys-Klang', r['saved']==['arp,cosmic,piano,sampler','glas',.5,4,False], r['saved'])
    ok('#8 Laden: Standard ohne Sampler, Beat mit Sampler stellt ihn her', r['gone']=='arp:ACID cosmic:COSMIC piano:KEYS' and r['back']==['arp:ACID cosmic:COSMIC piano:KEYS sampler:SAMPLER','glas',.5,4], [r['gone'],r['back']])
    ok('#8 ungültiges Sample → Standard STREICHER', r['fix']=='str', r['fix'])
    ok('#8 Tonhöhe erkennen: VOX A3 (ohne Grundton im Spektrum), Saite E4, BASS C2', r['det']==[57,64,36], r['det'])
    ok('#8 alte SAMPLE-Spur → Sampler „SAMPLE“: Sample, Laut, Noten auf C4, Song-Clips', r['mig'] is not None and r['mig'][0]=='arp:ACID cosmic:COSMIC piano:KEYS sampler:SAMPLE'
       and r['mig'][1:4]==['lib:p_test',.7,'2:60 4:60A'] and r['mig'][4]=='1:1' and r['mig'][5] is False, r['mig'])
    ok('#8 alte SAMPLE-Spur ohne Sample (war stumm) → entfällt', r['nomig']=='arp:ACID cosmic:COSMIC piano:KEYS', r['nomig'])
    ok('#8 Beat aus Reiter „Sample“ → Sampler-Beat', r['beat']==['sampler',1,'lib:p_x',1,False], r['beat'])
    # #76 Tastenbelegung: Sampler-Spur mit eigenem Sample je Taste (Originaltonhöhe), Piano Roll mit Schildern/Namen, Halten/Ziehen, Taste-Sheet, Auswahl für eine Taste
    r=await pg.evaluate("""(async()=>{ const wait=ms=>new Promise(r=>setTimeout(r,ms)); const base=JSON.parse(JSON.stringify(collectPatternData('t0','t0')));
      const S=trAddNew({k:'sampler',label:melSuggest('BREAK')}); smpSetKeys(S,true); const c3=smpKeyC3(S);
      smpKeySet(S,c3,'vox'); smpKeySet(S,c3+1,'glas'); smpKeySet(S,c3+4,'bass'); await samplerSync();
      S.events=[{s:0,n:c3,l:1,v:.9,a:false},{s:4,n:c3+1,l:1,v:.9,a:false}]; S._idx=null; evTouch(S);
      await Promise.resolve(initAudio()); ensureTrackBuses();
      const v1=samplerVoice(S,audioCtx.currentTime+0.05,c3+1,0.9,0.2), v2=samplerVoice(S,audioCtx.currentTime+0.05,c3+2,0.9,0.2);
      const basic=[smpIsKeys(S), smpKeyName(S,c3), samplerSub(S), pitchInScale(c3,S), pitchInScale(c3+2,S), !!v1 && v1.oscs[0].playbackRate.value, v2, smpKeyInfo(S,c3+1).tag, hmOn(S)];
      const sv=instSave(S), ld={}; Object.assign(ld,{inst:'sampler'}); instLoad(Object.assign(ld,{id:'x'}), sv);
      const bad={inst:'sampler',id:'y'}; instLoad(bad, Object.assign({}, sv, {smpKeys:{a:'vox'}, smpArt:'foo'}));
      const save=[sv.smpArt, JSON.stringify(sv.smpKeys)===JSON.stringify(S.smpKeys), ld.smpArt, bad.smpKeys, bad.smpArt];
      // Verschieben samt Noten, tauschen
      smpKeyMove(S,c3,c3+1); const mv=[S.smpKeys[c3], S.smpKeys[c3+1], S.events.map(e=>e.s+':'+(e.n-c3)).join(' ')]; smpKeyMove(S,c3+1,c3);
      // Piano Roll: Schilder, Namen, Einpassen auf die Belegung
      selectTrack(TRACKS.indexOf(S)); prOpen(S); prSetMode('edit'); prV(S).fit=true; prRender(); await wait(80);
      const bd=[...document.querySelectorAll('#prLbl .pk-bd')].map(e=>e.textContent).join(','), nm=[...document.querySelectorAll('#prKNames span')].map(e=>e.textContent).join(',');
      const vis=[c3,c3+4].every(n=>{ const i=prR.indexOf(n), v=prV(S); return i*v.rh>=v.sy-1 && (i+1)*v.rh<=v.sy+prVH()+1; });
      const sel=$id('prSel').getBoundingClientRect(), chev=$id('prIBtn').querySelector('svg').getBoundingClientRect();
      const pr={bd, nm, vis, chev:chev.right<=sel.right+1, sub:$id('prSub').textContent};
      // Halten → Taste-Sheet; Halten + Ziehen 2 Zeilen tiefer → verschoben (tauscht nicht, Ziel leer)
      const col=$id('prLblCol'), y0=n=>prLbl.getBoundingClientRect().top+(prR.indexOf(n)+0.5)*prV(S).rh, x=col.getBoundingClientRect().left+20;
      const P=(t,y)=>(t==='pointerdown'?col:window).dispatchEvent(new PointerEvent(t,{pointerId:7,clientX:x,clientY:y,bubbles:true,pointerType:'touch',isPrimary:true}));
      P('pointerdown',y0(c3+4)); await wait(520); P('pointerup',y0(c3+4)); await wait(50);
      const sheet=[$id('smpKeySheet').classList.contains('open'), $id('smpKeyT').textContent, !!document.querySelector('#smpKeyB .smp-kmv'), document.querySelectorAll('#smpKeyB .smp-krow .act').length];
      document.querySelector('#smpKeyB .smp-kmv [data-d="1"]').click(); await wait(30); const step=[S.smpKeys[c3+5], !S.smpKeys[c3+4], $id('smpKeyT').textContent];
      smpKeySheetClose(); smpKeyMove(S,c3+5,c3+4); prRender(); await wait(80);
      const yA=y0(c3+1), rh=prV(S).rh; P('pointerdown',yA); await wait(520);
      for(let k=1;k<=6;k++){ P('pointermove',yA+rh*2*k/6+2); await wait(16); }
      const bar=$id('smpKeyBar') ? $id('smpKeyBar').textContent : ''; P('pointerup',yA+rh*2+2); await wait(30);
      const drag=[bar, S.smpKeys[c3+1]||'-', S.smpKeys[c3-1], S.events.map(e=>e.s+':'+(e.n-c3)).join(' ')];
      // Auswahl für eine leere Taste: nur Einzel-Samples, Titel mit Taste, Wahl belegt die Taste
      smpPickOpen(S,c3+7); const pk=[$id('smpPick').querySelector('.sh span').textContent, [...document.querySelectorAll('#smpPickList [data-k]')].some(b=>SMP_INSTR[b.dataset.k]), !!document.querySelector('#smpPickList [data-k="keys:"]')];
      document.querySelector('#smpPickList [data-k="glas"]').click(); await wait(30); pk.push(S.smpKeys[c3+7], $id('smpPick').classList.contains('open'));
      smpPickOpen(S); pk.push(document.querySelector('#smpPickList .cur') && document.querySelector('#smpPickList .cur').dataset.k); smpPickClose();
      prClose(); openKlang(S); await wait(50);
      const kl=[document.querySelector('#klRows .smp-fld .nm').textContent, document.querySelectorAll('#klRows .smp-kov b').length, !!document.querySelector('#klRows .smp-root')];
      closeSheets();
      // Stücke → Tasten (Sample-Editor): neue Spur ab C3, erneut schneiden ersetzt an derselben Stelle
      seAssignTrack=false; seKeyN=null; const n0=TRACKS.length;
      const t1=seSlicesToKeys('t76',[{id:'t76.s1'},{id:'t76.s2'}],'Loop 1'), T=t1.tr;
      const sl=[TRACKS.length-n0, trTitle(T), smpIsKeys(T), smpKeyName(T,t1.a)+'-'+smpKeyName(T,t1.b), T.smpKeys[t1.a]];
      seAssignTrack=true; seSmpTr=T; const t2=seSlicesToKeys('t76',[{id:'t76.s1'},{id:'t76.s2'},{id:'t76.s3'}],'Loop 1'); seAssignTrack=false;
      sl.push(TRACKS.length-n0, t2.a===t1.a, Object.keys(T.smpKeys).length, T.smpKeys[t1.a+2]);
      randomizeTrackPattern(S); const dice=[S.events.length>0, S.events.every(e=>!!S.smpKeys[e.n])];
      // zurück auf ein Sample: Belegung bleibt gespeichert
      await samplerPick(S,'vox',true); const back=[smpIsKeys(S), Object.keys(S.smpKeys).length, S.smp];
      applyPatternData(base);
      return {basic,save,mv,pr,sheet,step,drag,pk,kl,sl,dice,back}; })()""")
    ok('#76 Tasten: Originaltonhöhe, belegte Tasten = Tonart, Untertitel, Schild', r['basic']==[True,'C3','3 Tasten',True,False,1,None,'G',False], r['basic'])
    ok('#76 Speichern/Laden der Belegung, ungültig → Standard', r['save'][:3]==['keys',True,'keys'] and r['save'][3] is None and r['save'][4]=='', r['save'])
    ok('#76 Verschieben tauscht samt Noten', r['mv']==['glas','vox','0:1 4:0'], r['mv'])
    ok('#76 Piano Roll: Schilder, Namen im Raster, Belegung sichtbar, Kopf ohne Überlauf', r['pr']['bd'].count(',')==2 and 'VOX' in r['pr']['nm'].upper() and r['pr']['vis'] and r['pr']['chev'] and r['pr']['sub']=='3 Tasten', r['pr'])
    ok('#76 Halten → Taste-Sheet mit Liegt auf ‹ ›, Anderes Sample | Bearbeiten', r['sheet']==[True,'Taste E3',True,2], r['sheet'])
    ok('#76 Taste-Sheet: › verschiebt eine Taste weiter', r['step']==['bass',True,'Taste F3'], r['step'])
    ok('#76 Halten + Ziehen: Balken zeigt Ziel, Sample und Noten wandern', '→ B2' in r['drag'][0] and r['drag'][1]=='-' and r['drag'][2]=='glas' and r['drag'][3]=='0:0 4:-1', r['drag'])
    ok('#76 Auswahl für eine Taste: Titel, keine Werk-Instrumente, Wahl belegt die Taste, Belegung markiert', r['pk'][0].startswith('Sample für Taste G3') and r['pk'][1] is False and r['pk'][2] is False and r['pk'][3]=='glas' and r['pk'][4] is False and r['pk'][5]=='keys:', r['pk'])
    ok('#76 Klang-Sheet: Tastenbelegung + Mini-Klaviatur, kein Grundton', r['kl'][0]=='Tastenbelegung' and r['kl'][1]==4 and r['kl'][2] is False, r['kl'])
    ok('#76 Stücke → Tasten: neue Spur ab C3, erneut schneiden ersetzt an derselben Stelle', r['sl'][:5]==[1,'LOOP 1',True,'C3-C♯3','lib:t76.s1'] and r['sl'][5:]==[1,True,3,'lib:t76.s3'], r['sl'])
    ok('#76 Würfeln: Treffer nur auf belegten Tasten', r['dice']==[True,True], r['dice'])
    ok('#76 Zurück auf ein Sample: Belegung bleibt gespeichert', r['back']==[False,4,'vox'], r['back'])
    # #9 Sample-Editor: Griff-Leiste (S links an der Linie, E rechts), relatives Ziehen, Feinmodus, Lupe, Einrasten, ein Undo je Zug
    await pg.evaluate("""(()=>{ const sr=44100, n=sr*2, b=new AudioBuffer({length:n,numberOfChannels:1,sampleRate:sr}), d=b.getChannelData(0);
      for(let i=0;i<n;i++) d[i]=0.6*Math.sin(2*Math.PI*100*i/sr+0.3); openSampleEditor({buffer:b,label:'Test'}); })()""")
    await pg.wait_for_timeout(400)
    await pg.evaluate("document.getElementById('seWaveWrap').scrollIntoView({block:'center'})"); await pg.wait_for_timeout(200)
    TABS="""(()=>{ const r=e=>{const q=e.getBoundingClientRect(); return {l:q.left,r:q.right,t:q.top,b:q.bottom,w:q.width,h:q.height,cx:q.left+q.width/2,cy:q.top+q.height/2};};
      const S=document.querySelector('.se-tab[data-h=start]'), E=document.querySelector('.se-tab[data-h=end]'), W=document.getElementById('seWaveWrap');
      const hit=t=>{const q=r(t); return document.elementFromPoint(q.cx,q.cy)?.closest('.se-tab')===t;};
      return {S:r(S),E:r(E),W:r(W),hitS:hit(S),hitE:hit(E),ts:seTrimStart,te:seTrimEnd,iw:seInnerWidth(),undo:seUndoStack.length,
        nud:document.querySelector('.se-nudge').getBoundingClientRect().width, snap:!!document.getElementById('seSnapBtn').offsetParent}; })()"""
    g=await pg.evaluate(TABS)
    ok('#9 Griff-Tasten groß, in der Welle, nicht übereinander', g['S']['w']>=44 and g['S']['h']>=38 and g['S']['l']>=g['W']['l']-1 and g['E']['r']<=g['W']['r']+1 and g['S']['r']<=g['E']['l']+.5 and g['hitS'] and g['hitE'], g)
    ok('#9 ±-Tasten 36 px, Knackfrei-Schalter auch beim Zuschneiden', abs(g['nud']-36)<1 and g['snap'], [g['nud'],g['snap']])
    await s('se_grip')
    # Antippen ohne Bewegung: nichts springt
    await pg.mouse.move(g['S']['cx'],g['S']['cy']); await pg.mouse.down(); await pg.mouse.up()
    g1=await pg.evaluate(TABS)
    ok('#9 Antippen verschiebt nichts', g1['ts']==0 and g1['undo']==0, g1['ts'])
    # Ziehen um 80 px (mehrere Schritte) → S ≈ 80/iw·dur, eingerastet auf Nulldurchgang, Lupe sichtbar, ein Undo-Schritt
    await pg.mouse.move(g['S']['cx'],g['S']['cy']); await pg.mouse.down()
    for i in range(1,9): await pg.mouse.move(g['S']['cx']+10*i,g['S']['cy'])
    lp=await pg.evaluate("(()=>{const l=document.getElementById('seLoupe'); return {vis:getComputedStyle(l).display!=='none', txt:l.querySelector('span').textContent, top:l.getBoundingClientRect().top};})()")
    await s('se_drag_loupe')
    await pg.mouse.up()
    g2=await pg.evaluate(TABS); want=80/g2['iw']*2
    zc=await pg.evaluate("(()=>{const d=seWorkingBuffer.getChannelData(0), i=Math.round(seTrimStart*44100); return (d[i-1]<=0&&d[i]>0)||(d[i-1]>=0&&d[i]<0);})()")
    ok('#9 Ziehen relativ (kein Sprung unter den Finger)', abs(g2['ts']-want)<0.012, [g2['ts'],want])
    ok('#9 S rastet auf Nulldurchgang ein', zc)
    ok('#9 Lupe beim Ziehen mit Zeit, danach weg', lp['vis'] and lp['txt'].startswith('S') and ' s' in lp['txt'] and lp['top']>=0
       and await pg.evaluate("getComputedStyle(document.getElementById('seLoupe')).display")=='none', lp)
    ok('#9 ein Undo-Schritt pro Zug', g2['undo']==1, g2['undo'])
    # Feinmodus: Finger 140 px unter die Welle → 1/10
    await pg.evaluate("document.getElementById('seSnapBtn').click()")
    t0=g2['ts']; E0=g2['E']
    await pg.mouse.move(E0['cx'],E0['cy']); await pg.mouse.down()
    await pg.mouse.move(E0['cx'],g2['W']['b']+140,steps=4); await pg.mouse.move(E0['cx']-100,g2['W']['b']+140,steps=10)
    fine=await pg.evaluate("document.getElementById('seLoupe').classList.contains('fine') && document.querySelector('#seLoupe i').textContent")
    await pg.mouse.up()
    g3=await pg.evaluate(TABS); wantE=2-100*0.1/g3['iw']*2
    ok('#9 Feinmodus: Finger nach unten = 1/10', abs(g3['te']-wantE)<0.004 and fine=='FEIN 1/10', [g3['te'],wantE,fine])
    # S und E fast übereinander: beide Tasten greifbar, E-Taste rechts von S
    await pg.evaluate("seTrimStart=1.0; seTrimEnd=1.03; updateSETrimUI()")
    g4=await pg.evaluate(TABS)
    ok('#9 S≈E: beide greifbar, S links, E rechts', g4['hitS'] and g4['hitE'] and g4['S']['r']<=g4['E']['l']+.5, [g4['S'],g4['E']])
    await s('se_grip_close')
    # Am Rand: Ende = Schluss → E-Taste bleibt in der Welle
    await pg.evaluate("seTrimStart=1.97; seTrimEnd=2; updateSETrimUI()")
    g5=await pg.evaluate(TABS)
    ok('#9 Griffe am Rand bleiben ganz in der Welle', g5['E']['r']<=g5['W']['r']+1 and g5['S']['l']>=g5['W']['l']-1 and g5['hitS'] and g5['hitE'], [g5['S'],g5['E']])
    # Loop-Modus: L1/L2-Tasten statt S/E
    await pg.evaluate("document.getElementById('seSnapBtn').click(); document.getElementById('seModeLoop').click()")
    lpm=await pg.evaluate("[...document.querySelectorAll('.se-tab')].filter(t=>t.offsetParent).map(t=>t.dataset.h).join()")
    ok('#9 Loop-Modus zeigt L1/L2-Tasten', lpm=='l1,l2', lpm)
    # #10 Loop-Überblendung (Mockup A): automatisch mit Knackfrei, ¼ Schleife ≤ 0,3 s, Original bleibt, Einstellung im Eintrag
    xf=await pg.evaluate("""(async()=>{ seTrimStart=0; seTrimEnd=2; seLoopBuf=seWorkingBuffer; seLoopStart=0.8; seLoopEnd=1.6; updateSETrimUI();
      const sr=44100, s=seWorkingBuffer.getChannelData(0), o=seXfBuffer().getChannelData(0), ia=Math.round(0.8*sr), ib=Math.round(1.6*sr);
      const r={len:+seXfLen().toFixed(3), zone:document.getElementById('seXf').classList.contains('on') && !!document.getElementById('seXf').offsetParent,
        end:Math.abs(o[ib-1]-s[ia-1])<0.01, before:o[ib-Math.round(0.2*sr)-5]===s[ib-Math.round(0.2*sr)-5], orig:seXfBuffer()!==seWorkingBuffer,
        lbl:document.querySelector('#seSnapBtn .se-snap-l').offsetParent!==null};
      seSnap=false; updateSETrimUI(); r.off=[seXfLen(), document.getElementById('seXf').classList.contains('on'), seXfBuffer()===seWorkingBuffer]; seSnap=true;
      seLoopStart=0; updateSETrimUI(); r.note=document.getElementById('seXfNote').classList.contains('on'); seLoopStart=0.8; updateSETrimUI();
      // Sampler + Pads: Eintrag mit loopXf → beim Laden überblendet, ohne → unverändert
      const blob=audioBufferToWavBlob(seWorkingBuffer), E={id:'xf10',name:'xf',blob,offsetStart:0,offsetEnd:null,savedAt:1,playMode:'loop',overlap:false,loopStart:0.8,loopEnd:1.6,loopXf:0.2};
      await saveSampleLibraryEntry(E);
      const S={id:'xf10'}; await samplerLoadLib(S); const d=S.buf.getChannelData(0);
      r.smp=[S.state, Math.abs(d[ib-1]-s[ia-1])<0.02];
      await saveSampleLibraryEntry({...E, loopXf:0}); const S2={id:'xf10'}; await samplerLoadLib(S2); const d2=S2.buf.getChannelData(0);
      r.smp0=Math.abs(d2[ib-1]-s[ib-1])<0.002;
      const oldPad=padSamples[0].buffer, oldId=padSampleId[0]; await applySampleToPad(0, E); const pd=padSamples[0].buffer.getChannelData(0);
      r.pad=Math.abs(pd[ib-1]-s[ia-1])<0.02; padSamples[0].buffer=oldPad; padSampleId[0]=oldId;
      await deleteSampleLibraryEntry('xf10'); return r; })()""")
    ok('#10 Überblendung: ¼ der Schleife, Ende ≈ Stück vor L1, davor unverändert, Original bleibt', xf['len']==0.2 and xf['zone'] and xf['end'] and xf['before'] and xf['orig'], xf)
    ok('#10 Schalter heißt im Loop-Modus „einrasten + überblenden“; aus = keine Überblendung', xf['lbl'] and xf['off']==[0,False,True], [xf['lbl'],xf['off']])
    ok('#10 L1 am Anfang → Hinweis', xf['note'])
    ok('#10 Sampler und Pads überblenden beim Laden (loopXf), ohne bleibt es roh', xf['smp']==['ok',True] and xf['smp0'] and xf['pad'], [xf['smp'],xf['smp0'],xf['pad']])
    await s('se_loop_xf')
    await pg.evaluate("closeSampleEditor()")
    # #11 Schneiden (v117): Anschläge erkennen, gleichmäßig, Stücke als eigene Einträge → Pads, neu schneiden ersetzt
    await pg.evaluate("""(()=>{ const sr=44100, n=sr*2, b=new AudioBuffer({length:n,numberOfChannels:2,sampleRate:sr});
      for(const c of [0,1]){ const d=b.getChannelData(c); let q=11+c; for(const t of [0,0.6,1.1,1.6]){ const s0=Math.round(t*sr); for(let i=0;i<sr*0.25;i++){ q=(q*16807)%2147483647; d[s0+i]=((q/2147483647)*2-1)*0.8*Math.exp(-i/sr*25); } } }
      openSampleEditor({buffer:b,label:'Slice-Test'}); })()""")
    await pg.wait_for_timeout(300)
    await pg.click('#seModeSlice'); await pg.wait_for_timeout(150)
    sl=await pg.evaluate("""(()=>({n:seCutBounds().length-1, bands:[...document.querySelectorAll('.se-cut-band')].filter(e=>e.offsetParent).length,
      tabs:[...document.querySelectorAll('.se-cut-tab')].filter(e=>e.offsetParent).length, chips:sePadChips.slice(0,5).map(c=>c.textContent).join(),
      se:[...document.querySelectorAll('.se-tab.t')].filter(t=>t.offsetParent).length, panel:!!document.getElementById('seSlicePanel').offsetParent,
      cuts:seCutBounds().slice(1,-1).map(t=>+t.toFixed(2))}))()""")
    ok('#11 Schneiden: 4 Anschläge → 4 Stücke, Bänder/Griffe/Pad-Kacheln S1–S4, S/E ausgeblendet', sl['n']==4 and sl['bands']==4 and sl['tabs']==3 and sl['chips']=='S1,S2,S3,S4,5' and sl['se']==0 and sl['panel'], sl)
    ok('#11 Schnitte kurz vor den Anschlägen', all(abs(a-b)<0.03 for a,b in zip(sl['cuts'],[0.6,1.1,1.6])), sl['cuts'])
    await s('se_slice')
    await pg.click('#seCutAuto [data-a="16"]'); n16=await pg.evaluate("seCutBounds().length-1")
    w16=await pg.evaluate("document.getElementById('seCutWarn').textContent")
    ok('#11 gleichmäßig 16 → Hinweis Stück 13–16 nur Bibliothek', n16==16 and '13–16' in w16, [n16,w16])
    await pg.click('#seCutAuto [data-a="hit"]')
    sv=await pg.evaluate("""(async()=>{ seSaveBtn.click(); for(let i=0;i<100 && sampleEditorOverlay.classList.contains('open');i++) await new Promise(r=>setTimeout(r,50));
      const L=await listSampleLibrary(), src=L.find(e=>e.cuts && e.name.startsWith('Loop ')), kids=L.filter(e=>e.src===src.id).sort((a,b)=>a.slice-b.slice);
      const bufs=[]; for(const k of kids) bufs.push(await audioCtx.decodeAudioData(await k.blob.arrayBuffer()));
      return {src:src.id, cuts:src.cuts.length, ids:kids.map(k=>k.id.slice(src.id.length)).join(), names:kids.map(k=>k.name.slice(src.name.length)).join(),
        len:+bufs.reduce((a,b)=>a+b.duration,0).toFixed(2), edge:Math.max(...bufs.map(b=>Math.abs(b.getChannelData(1)[0]))), endz:Math.max(...bufs.map(b=>{const d=b.getChannelData(0); return Math.abs(d[d.length-1]);})),
        pads:padSampleId.slice(0,5).map(id=>id && id.startsWith(src.id) ? id.slice(src.id.length) : id).join(), grp:smpLibGroup(L).find(g=>g.e.id===src.id).kids.length,
        top:smpLibGroup(L).some(g=>g.e.src===src.id)}; })()""")
    ok('#11 Übernehmen: Original mit Schnitten + 4 Einträge .s1–.s4 „Name 1–4“, zusammen volle Länge', sv['cuts']==3 and sv['ids']=='.s1,.s2,.s3,.s4' and sv['names']==' 1, 2, 3, 4' and abs(sv['len']-2)<0.01, sv)
    ok('#11 Stücke knackfrei: Anfang/Ende ≈ 0 (auch Kanal 2)', sv['edge']<1e-6 and sv['endz']<1e-6, [sv['edge'],sv['endz']])
    ok('#11 Pads 1–4 = Stücke, Pad 5 unberührt; Bibliothek gruppiert', sv['pads'].startswith('.s1,.s2,.s3,.s4,') and sv['grp']==4 and not sv['top'], sv['pads'])
    rs=await pg.evaluate("""(async()=>{ const id='"""+sv['src']+"""'; await openSampleEditor({sampleId:id}); await new Promise(r=>setTimeout(r,200));
      document.getElementById('seModeSlice').click(); const back=seCutBounds().length-1;
      seCuts=[seCutBounds()[2]]; seCutDraw(); seSaveBtn.click(); for(let i=0;i<100 && sampleEditorOverlay.classList.contains('open');i++) await new Promise(r=>setTimeout(r,50));
      const L=await listSampleLibrary(), kids=L.filter(e=>e.src===id);
      const r={back, kids:kids.length, pads:padSampleId.slice(0,4).map(x=>x? x.slice(id.length):'-').join()};
      for(const e of L.filter(e=>e.id===id||e.src===id)) await deleteSampleLibraryEntry(e.id);
      for(let i=0;i<4;i++) padClear(i); return r; })()""")
    ok('#11 Wieder öffnen: Schnitte zurück; neu schneiden ersetzt Stücke, Überzählige weg, deren Pads leer', rs['back']==4 and rs['kids']==2 and rs['pads']=='.s1,.s2,-,-', rs)
    # #11 Stufe 2 (v118): Tonhöhe/Tempo – Rechnen (Plattenspieler, Töne, Beats) und Speichern/Laden
    dsp=await pg.evaluate("""(()=>{ const sr=44100, L=sr*2, mk=fn=>{ const b=new AudioBuffer({length:L,numberOfChannels:1,sampleRate:sr}); const d=b.getChannelData(0); for(let i=0;i<L;i++) d[i]=fn(i/sr); return b; };
      const zc=b=>{ const d=b.getChannelData(0); let c=0; for(let i=1;i<d.length;i++) if(d[i-1]<0 && d[i]>=0) c++; return c/b.duration; };
      const sine=mk(t=>0.5*Math.sin(2*Math.PI*440*t));
      const r12=ptRender(sine, ptOf({semi:12}));
      const t50=ptRender(sine, ptOf({tempo:50, art:'tones'})), t150=ptRender(sine, ptOf({tempo:150, art:'tones', semi:-5}));
      const hits=[0,0.5,1,1.5], clk=mk(t=>{ for(const h of hits) if(t>=h && t<h+0.15) return Math.sin(2*Math.PI*80*(t-h))*Math.exp(-(t-h)*30); return 0; });
      const b50=ptRender(clk, ptOf({tempo:50, art:'beats'}), null), d=b50.getChannelData(0), pk=[];
      for(let k=0;k<8;k++){ let m=0, at=0; const a=Math.max(0,Math.round((k*0.5-0.05)*sr)); for(let i=a;i<Math.min(d.length,a+sr*0.45);i++) if(Math.abs(d[i])>m){ m=Math.abs(d[i]); at=i; } pk.push([+(at/sr).toFixed(3), +m.toFixed(2)]); }
      return {r12:[+r12.duration.toFixed(3), Math.round(zc(r12))], t50:[+t50.duration.toFixed(3), Math.round(zc(t50))], t150:[+t150.duration.toFixed(3), Math.round(zc(t150))],
        b50:+b50.duration.toFixed(3), pk, off:ptIsOn(ptOf({tempo:150})), g:+ptG(ptOf({semi:12})).toFixed(3)}; })()""")
    ok('#11 Plattenspieler +12 HT: halbe Länge, doppelte Frequenz', abs(dsp['r12'][0]-1)<0.01 and abs(dsp['r12'][1]-880)<5, dsp['r12'])
    ok('#11 Töne 50 %: doppelte Länge, Tonhöhe bleibt; 150 % −5 HT: 2/3 Länge, 440·2^(−5/12)', abs(dsp['t50'][0]-4)<0.01 and abs(dsp['t50'][1]-440)<5 and abs(dsp['t150'][0]-1.333)<0.01 and abs(dsp['t150'][1]-329.6)<5, [dsp['t50'],dsp['t150']])
    pk=dsp['pk']; hitpk=[pk[i] for i in (0,2,4,6)]; gappk=[pk[i] for i in (1,3,5,7)]
    ok('#11 Beats 50 %: Anschläge an 0/1/2/3 s unverändert, dazwischen still (keine Verdopplung)', abs(dsp['b50']-4)<0.01 and all(abs(p[0]-(i+0.003))<0.004 and p[1]>0.8 for i,p in enumerate(hitpk)) and all(p[1]<0.01 for p in gappk), pk)
    ok('#11 Plattenspieler ignoriert Tempo; Zeitfaktor +12 HT = 0,5', dsp['off']==False and dsp['g']==0.5, dsp)
    await pg.evaluate("""(async()=>{ openSampleEditor({buffer:new AudioBuffer({length:44100,numberOfChannels:1,sampleRate:44100}),label:'PT'}); await new Promise(r=>setTimeout(r,150));
      document.querySelector('#sePTArt [data-art=beats]').click(); document.querySelector('#sePT [data-pt=semi][data-d="1"]').click(); document.querySelector('#sePT [data-pt=tempo][data-d="-5"]').click();
      document.getElementById('sePT').scrollIntoView({block:'center'}); })()""")
    await pg.wait_for_timeout(150); await s('se_pt'); await pg.evaluate("closeSampleEditor()")
    pt=await pg.evaluate("""(async()=>{ const sr=44100, b=new AudioBuffer({length:sr,numberOfChannels:1,sampleRate:sr}); const d=b.getChannelData(0); for(let i=0;i<sr;i++) d[i]=0.4*Math.sin(2*Math.PI*220*i/sr);
      openSampleEditor({buffer:b,label:'PT-Test'}); await new Promise(r=>setTimeout(r,200));
      for(let i=0;i<3;i++) document.querySelector('#sePT [data-pt=semi][data-d="1"]').click();
      const dis=document.getElementById('sePTTempoRow').classList.contains('dis'), tv1=document.getElementById('sePTTempo').textContent;
      document.querySelector('#sePTArt [data-art=tones]').click(); for(let i=0;i<4;i++) document.querySelector('#sePT [data-pt=tempo][data-d="5"]').click();
      const tv2=document.getElementById('sePTTempo').textContent, reg=sePTRegion(false).duration;
      seAssignPads=new Set([7]); seSaveBtn.click(); for(let i=0;i<100 && sampleEditorOverlay.classList.contains('open');i++) await new Promise(r=>setTimeout(r,50));
      const id=padSampleId[7], e=await loadSampleLibraryEntry(id), padLen=padSamples[7].buffer.duration;
      await openSampleEditor({sampleId:id}); await new Promise(r=>setTimeout(r,200)); const back=[sePT.semi,sePT.tempo,sePT.art].join(); closeSampleEditor();
      await deleteSampleLibraryEntry(id); padClear(7);
      return {dis, tv1, tv2, reg:+reg.toFixed(3), e:[e.semi,e.tempo,e.art].join(), padLen:+padLen.toFixed(3), back}; })()""")
    ok('#11 Editor: Plattenspieler sperrt Tempo (zeigt 119 %), Töne 120 %, Vorhör-Ausschnitt 1/1,2 s', pt['dis'] and pt['tv1']=='119 %' and pt['tv2']=='120 %' and abs(pt['reg']-0.833)<0.01, pt)
    ok('#11 Speichern: semi/tempo/art im Eintrag, Pad spielt gerechnet, beim Öffnen wieder da', pt['e']=='3,120,tones' and abs(pt['padLen']-0.833)<0.01 and pt['back']=='3,120,tones', pt)
    # #16 Effekte im Sample-Editor: ein Effekt offen, Presets/Schieber, Anwenden = fest ins Sample (Rückgängig), Hall verlängert, Rückwärts-Hall davor
    fx=await pg.evaluate("""(async()=>{ const sr=44100, b=new AudioBuffer({length:sr,numberOfChannels:1,sampleRate:sr}), d=b.getChannelData(0);
      for(let i=0;i<4410;i++) d[i]=0.6*Math.sin(2*Math.PI*220*i/sr)*(1-i/4410);
      openSampleEditor({buffer:b,label:'FX-Test'}); await new Promise(r=>setTimeout(r,200));
      const tiles=[...document.querySelectorAll('#seFxRow [data-fx]')].map(e=>e.dataset.fx);
      document.querySelector('#seFxRow [data-fx=hall]').click();
      const open=document.getElementById('seFxPanel').classList.contains('on'), sl=document.querySelectorAll('#seFxPanel input[type=range]').length, pre=document.querySelectorAll('#seFxPanel [data-pi]').length;
      document.querySelector('#seFxRow [data-fx=dist]').click(); const one=document.querySelectorAll('#seFxRow .on').length===1 && document.querySelector('#seFxRow .on').dataset.fx==='dist';
      document.querySelector('#seFxRow [data-fx=hall]').click(); document.querySelector('#seFxPanel [data-pi="2"]').click(); document.getElementById('seFxPanel').scrollIntoView({block:'center'}); await new Promise(r=>setTimeout(r,80));
      document.querySelector('#seFxPanel [data-fa=ok]').click(); for(let i=0;i<80 && sfxBusy;i++) await new Promise(r=>setTimeout(r,50)); await new Promise(r=>setTimeout(r,50));
      const len1=seWorkingBuffer.duration, ch=seWorkingBuffer.numberOfChannels, closed=!document.getElementById('seFxPanel').classList.contains('on'), undo=!seUndoBtn.disabled;
      seUndoBtn.click(); const len0=seWorkingBuffer.duration;
      document.querySelector('#seFxRow [data-fx=hall]').click(); document.querySelector('#seFxPanel [data-rv="1"]').click();
      const P=Object.assign({},sfxP), out=await sfxRender(seWorkingBuffer,'hall',P), M=Math.round(P.p.sz*sr), od=out.getChannelData(0);
      let pre1=0; for(let i=0;i<M;i++) pre1=Math.max(pre1,Math.abs(od[i])); let hit=0; for(let i=M;i<M+200;i++) hit=Math.max(hit,Math.abs(od[i]));
      let tail=0; for(let i=M+sr*0.5;i<od.length;i++) tail=Math.max(tail,Math.abs(od[i]));
      let pk=0; for(const k of ['filter','dist','comp','delay']){ const o=await sfxRender(b,k,{pi:0,rev:false,p:Object.assign({},SFX[k].pre[0][1])}); for(let c=0;c<o.numberOfChannels;c++){ const x=o.getChannelData(c); for(let i=0;i<x.length;i++) pk=Math.max(pk,Math.abs(x[i])); } }
      closeSampleEditor(); const gone=!document.getElementById('seFxPanel').classList.contains('on');
      return {tiles, open, sl, pre, one, len1:+len1.toFixed(2), ch, closed, undo, len0:+len0.toFixed(2), rlen:+(out.duration).toFixed(2), pre1:+pre1.toFixed(3), hit:+hit.toFixed(3), tail:+tail.toFixed(4), pk:+pk.toFixed(3), gone}; })()""")
    await s('se_fx')
    ok('#16 Effekte: 5 Kacheln, Panel mit 3 Presets + Schiebern, immer nur einer offen', fx['tiles']==['filter','dist','comp','hall','delay'] and fx['open'] and fx['sl']==2 and fx['pre']==3 and fx['one'], fx)
    ok('#16 Hall „Weit“ anwenden: Sample länger, Stereo, Panel zu, Rückgängig stellt Länge her', 2<fx['len1']<4.9 and fx['ch']==2 and fx['closed'] and fx['undo'] and fx['len0']==1.0, fx)
    ok('#16 Rückwärts-Hall: Hall vor dem Schlag, Schlag an Position Länge, danach still; übrige Effekte ohne Übersteuern', abs(fx['rlen']-1.8)<0.01 and fx['pre1']>0.01 and fx['hit']>0.3 and fx['tail']<0.001 and 0.05<fx['pk']<=1 and fx['gone'], fx)
    # #14 Rhythmen pro Spur: Würfel fragt bei Drums/Perc, Vorlagen, Speichern, Zufall, Löschen; Melodiespuren würfeln direkt
    await pg.evaluate("closeSheets(); selectTrack(TRACKS.findIndex(t=>t.id==='ch')); taScope='page'")
    await pg.click('#taRandBtn'); await pg.wait_for_timeout(150); await s('rh_dice_menu')
    rh0=await pg.evaluate("[...document.querySelectorAll('#rhPop button')].map(b=>b.dataset.rh)")
    ok('#14 Würfel bei Hi-Hat: Menü Neu · Bibliothek · Sheet', rh0==['new','lib','open'], rh0)
    await pg.click('#rhPop [data-rh=open]'); await pg.wait_for_timeout(300); await s('rh_sheet')
    rh1=await pg.evaluate("""(()=>{ const n=[...document.querySelectorAll('#rhList .rh-row .nm')].map(e=>e.firstChild.textContent);
      return {open:document.getElementById('rhSheet').classList.contains('open'), n, pop:!!document.getElementById('rhPop')}; })()""")
    ok('#14 Sheet offen mit Hi-Hat-Vorlagen, Menü zu', rh1['open'] and 'Achtel' in rh1['n'] and not rh1['pop'], rh1)
    rh2=await pg.evaluate("""(()=>{ const row=[...document.querySelectorAll('#rhList .rh-row')].find(r=>r.querySelector('.nm').firstChild.textContent==='Disco (locker auf und)');
      row.click(); const t=__T.find(t=>t.id==='ch'), [a,b]=taRange();
      return {st:t.steps.slice(a,b).map(v=>v>0?1:0).join(''), ar:t.notes?t.notes.slice(a,a+4).join(''):'', open:document.getElementById('rhSheet').classList.contains('open'), undo:!taUndoBtn.disabled}; })()""")
    ok('#14 Vorlage eingesetzt (Achtel + locker auf und), Sheet zu, Rückgängig da', rh2['st']=='1010101010101010' and rh2['ar']=='0010' and not rh2['open'] and rh2['undo'], rh2)
    rh3=await pg.evaluate("""(async()=>{ const t=__T.find(t=>t.id==='ch'), [a,b]=taRange();
      for(let s=a;s<b;s++) t.steps[s]=(s-a)%3===0?VEL_ACCENT:VEL_OFF; refreshTrackStepVisuals(t);
      await rhSave(); await new Promise(r=>setTimeout(r,120)); document.getElementById('rhName').value='TEST RH';
      document.getElementById('rhName').dispatchEvent(new Event('input')); document.getElementById('rhGo').click();
      await new Promise(r=>setTimeout(r,300)); const mine=await rhOwnOf(t), beats=await beatAll();
      taClearBtn.click(); const r=mine.find(x=>x.name==='TEST RH'); rhPut2Track(t, r);
      const back=t.steps.slice(a,b).map(v=>v>0?1:0).join('');
      return {n:mine.length, v:r&&r.voice, len:r&&r.v.length, inBeats:beats.some(x=>x.kind==='rh'), back}; })()""")
    ok('#14 Speichern: eigener Rhythmus unter Zeile ch, nicht in Beats, lädt wieder', rh3['n']>=1 and rh3['v']=='ch' and rh3['len']==16 and not rh3['inBeats'] and rh3['back']=='1001001001001001', rh3)
    rh4=await pg.evaluate("""(async()=>{ const t=__T.find(t=>t.id==='ch'); taClearBtn.click(); await rhRandomLoad(); await new Promise(r=>setTimeout(r,50));
      const any=t.steps.some(v=>v>0); openSheet('rhSheet'); await rhRender();
      const own=[...document.querySelectorAll('#rhList .rh-row')].filter(r=>r.querySelector('.mo')).length;
      const r=(await rhOwnOf(t)).find(x=>x.name==='TEST RH'); await rhDel(r.id); const left=(await rhOwnOf(t)).some(x=>x.name==='TEST RH'); closeSheets();
      return {any, own, left}; })()""")
    ok('#14 Aus Bibliothek setzt etwas ein; eigene Zeile mit ⋯; Löschen entfernt', rh4['any'] and rh4['own']>=1 and not rh4['left'], rh4)
    await grp('ACID')
    rh5=await pg.evaluate("""(()=>{ document.getElementById('taRandBtn').click(); return {pop:!!document.getElementById('rhPop'), undo:!taUndoBtn.disabled}; })()""")
    ok('#14 Acid: Würfel ohne Menü, würfelt direkt', not rh5['pop'] and rh5['undo'], rh5)
    # Live-Spiel (#80): Spielfläche + Piano Roll laufen über die Engine (liveAcid*/liveCosmicOn/livePianoOn) und klingen
    lv=await pg.evaluate("""(async()=>{ await Promise.resolve(initAudio()); if(audioCtx.state!=='running') await audioCtx.resume();
      const tr=xyTrack(), A=audioCtx.createAnalyser(); A.fftSize=2048; const buf=new Float32Array(2048);
      const peak=async()=>{ await new Promise(r=>setTimeout(r,120)); A.getFloatTimeDomainData(buf); return Math.max(...buf.map(Math.abs)); };
      openXY(); const r=xyPad.getBoundingClientRect(), ev=(t,x,y)=>xyPad.dispatchEvent(new PointerEvent(t,{pointerId:7,clientX:x,clientY:y,bubbles:true}));
      ev('pointerdown',r.left+5,r.top+r.height*0.5); await new Promise(r=>setTimeout(r,30));
      const L=tr._live; L.a.connect(A); const held=L.held, f0=L.o.frequency.value, want=noteFreq(tr.rootNote+xySemi(tr,0)), on=await peak();
      ev('pointermove',r.right-5,r.top+r.height*0.1); await new Promise(r=>setTimeout(r,200));
      const glide=L.held && L.o.frequency.value>f0*1.5, det=L.f.detune.value;
      xyReso.value=80; xyReso.dispatchEvent(new Event('input')); const q=L.f.Q.value;
      ev('pointerup',0,0); await new Promise(r=>setTimeout(r,400)); const off=await peak(); closeXY();
      const out={held,f:Math.abs(f0-want)<0.5,on,glide,det,q,off,rel:!L.held};
      liveAcidOn(tr,7,VEL_NORMAL,false); out.prHeld=L.held; out.prBase=L.baseY===(tr.cutoff!=null?tr.cutoff:0.5); liveAcidOff(tr); out.prOff=!L.held;
      const co=__T.find(t=>t.id==='cosmic'), pi=__T.find(t=>t.id==='piano');
      const hc=trInst(co).live(co,0,VEL_NORMAL), hp=trInst(pi).live(pi,0,VEL_NORMAL);
      out.handles=!!(hc&&hc.rel&&hp&&hp.rel); hc.rel(); hp.rel(); hc.rel();
      return out; })()""")
    ok('#80 Spielfläche Acid: Note an (richtige Tonhöhe, klingt), Gleiten, Filter folgt Y, Reso-Regler', lv['held'] and lv['f'] and lv['on']>0.01 and lv['glide'] and lv['det']>0 and abs(lv['q']-17)<0.01, lv)
    ok('#80 Spielfläche Acid: Loslassen blendet aus', lv['rel'] and lv['off']<lv['on']*0.1, lv)
    ok('#80 Piano Roll: Acid an/aus, Cosmic/Piano mit Handle rel()', lv['prHeld'] and lv['prBase'] and lv['prOff'] and lv['handles'], lv)
    # Einpfeifen (#55): Knopf in der Werkzeugleiste, Sheet, Erkennung → Vorschau, Ersetzen/Dazu, Schließen stellt zurück, Übernehmen mit Undo
    pf=await pg.evaluate("""(()=>{ window.__arrWas=arr.enabled; prOpen(__T.find(t=>t.id==='arp')); arr.enabled=true; prRenderChrome(); const songHides=!document.querySelector('#prTool [data-pa="pf"]'); arr.enabled=false; setPatternLength(32); const tr=__T.find(t=>t.id==='arp'); prOpen(tr); taSnapshot();
      tr.events=[{s:4,n:3,l:2,v:.85,a:false,sl:false},{s:20,n:5,l:2,v:.85,a:false,sl:false}]; evTouch(tr); prRender();
      const btn=document.querySelector('#prTool [data-pa="pf"]'); const out={btn:!!btn, songHides};
      btn.click(); out.open=pfOpen() && prWin.classList.contains('pf') && getComputedStyle(document.getElementById('prFoot')).display==='none';
      const sr=48000, x=new Float32Array(2048); for(let i=0;i<2048;i++) x[i]=.1*Math.sin(2*Math.PI*880*i/sr);
      out.yin=Math.round(pitchYin(x,sr).m*10)/10; out.quiet=pitchYin(new Float32Array(2048),sr).m;
      const sd=stepDuration(), mel=[[0,4,81.2],[4,4,83.8],[8,8,88.3]], fr=[]; // gepfiffen A5 C6 E6, leicht daneben
      for(let p=0;p<16*sd;p+=1/47){ const m=mel.find(([s,l])=>p>=s*sd+.01 && p<(s+l)*sd-.04); fr.push({p, m:m?m[2]+.15*Math.sin(p*30):null, rms:m?.05:.001}); }
      window.__pfFr=fr;
      out.res=pfInject(fr,1);
      out.ev=tr.events.map(e=>[e.s,e.n,e.l,!!e.pf]).sort((a,b)=>a[0]-b[0]);
      out.scale=out.res.every(e=>pitchInScale(e.n,tr)); out.midi=out.res.map(e=>33+tr.rootNote+trOct(tr)+e.n);
      out.red=document.querySelectorAll('#prCv .prn.pf').length;
      document.querySelector('#pfGrid [data-v="4"]').click(); out.g4=PF.res.map(e=>e.s);
      document.querySelector('#pfGrid [data-v="1"]').click();
      document.querySelector('#pfIns [data-v="add"]').click(); out.add=tr.events.map(e=>e.s).sort((a,b)=>a-b);
      document.querySelector('#pfIns [data-v="rep"]').click();
      document.querySelector('#pfOct [data-o="1"]').click(); out.up=PF.res[0].n-out.res[0].n; document.querySelector('#pfOct [data-o="0"]').click();
      document.getElementById('pfX').click(); out.back=tr.events.map(e=>[e.s,e.n]); out.closed=!pfOpen() && !prWin.classList.contains('pf');
      pfInject(fr,1); document.getElementById('pfTake').click();
      out.took=tr.events.map(e=>[e.s,e.n,+e.v.toFixed(2),!!e.pf]).sort((a,b)=>a[0]-b[0]); out.undo=!taUndoBtn.disabled; out.closed2=!pfOpen();
      document.getElementById('taUndoBtn').click(); out.undone=tr.events.map(e=>e.s).sort((a,b)=>a-b);
      return out; })()""")
    ok('#55 Einpfeifen: Knopf in der Werkzeugleiste öffnet Sheet (Fuß weg), im Song kein Knopf', pf['btn'] and pf['open'] and pf['songHides'], pf)
    ok('#55 YIN: 880 Hz = A5 (81), Stille = nichts', abs(pf['yin']-81)<0.1 and pf['quiet'] is None, (pf['yin'],pf['quiet']))
    ok('#55 Erkennung: 3 Noten auf 0/4/8, Längen 4/4/8, in der Tonart, Acid-Lage', [e['s'] for e in pf['res']]==[0,4,8] and [e['l'] for e in pf['res']]==[4,4,8] and pf['scale'] and all(30<=m<=56 for m in pf['midi']), (pf['res'],pf['midi']))
    ok('#55 Ersetzen nur im Bereich (Note auf 20 bleibt), Vorschau rot', pf['ev'][-1][:2]==[20,5] and len(pf['ev'])==4 and pf['red']==3 and sum(1 for e in pf['ev'] if e[3])==3, pf['ev'])
    ok('#55 Raster 1/4, Dazu (einstimmig: alte Note auf 4 weicht), Oktave +', all(x%4==0 for x in pf['g4']) and pf['add']==[0,4,8,20] and pf['up']==12, (pf['g4'],pf['add'],pf['up']))
    ok('#55 Schließen stellt Original her', pf['back']==[[4,3],[20,5]] and pf['closed'], pf['back'])
    ok('#55 Übernehmen: Noten fest, Velocity Normal, Undo', len(pf['took'])==4 and all(e[2]==0.85 and not e[3] for e in pf['took']) and pf['undo'] and pf['closed2'] and pf['undone']==[4,20], (pf['took'],pf['undone']))
    # Ablauf mit (Fake-)Mikro: Vorzähler → Aufnahme 1 Takt → Ende; danach alles zurück (stumm, Duck, Transport)
    pfr=await pg.evaluate("""(async()=>{ const tr=__T.find(t=>t.id==='arp'); setBpm(160); document.querySelector('#prTool [data-pa="pf"]').click();
      document.querySelector('#pfLen [data-v="1"]').click(); document.querySelector('#pfAcc [data-v="beat"]').click();
      const b4=JSON.stringify(tr.events); document.getElementById('pfRec').click();
      let seen={}; for(let i=0;i<80;i++){ await new Promise(r=>setTimeout(r,100)); seen[PF.st]=1; if((PF.st==='count'||PF.st==='rec')&&seen.mute==null){ seen.mute=recMute; seen.duck=+grpDuck.toFixed(3); seen.play=isPlaying; } if(PF.st==='res'||(PF.st==='idle'&&seen.rec)) break; }
      const out={seen, st:PF.st, steps:PF.steps.length, mute:recMute, duck:grpDuck, play:isPlaying, frames:PF.frames.length, hint:document.getElementById('pfHint').textContent,
        lat:PF.lat, clicks:PF.clicks.length, audio:PF.audio?PF.audio.length:0};
      const of=offerFileToViewer; let dump=null; offerFileToViewer=async(f,b)=>{ dump=await b.text(); }; pfDump(); await new Promise(r=>setTimeout(r,300)); offerFileToViewer=of; out.dump=dump;
      document.getElementById('pfX').click(); out.same=JSON.stringify(tr.events)===b4; setBpm(120); prClose(); arr.enabled=window.__arrWas; return out; })()""")
    dump=pfr.pop('dump',None)
    ok('#55 Aufnahme-Ablauf: Vorzähler → Aufnahme → fertig, Melodie stumm + Drums −12 dB nur währenddessen', pfr['seen'].get('count') and pfr['seen'].get('rec') and pfr['seen'].get('mute')==1 and abs(pfr['seen'].get('duck',0)-0.251)<0.01 and pfr['st'] in ('res','idle') and pfr['steps']==17 and pfr['mute']==0 and pfr['duck']==1 and not pfr['play'] and pfr['frames']>20 and pfr['same'] and pfr['clicks']==4 and pfr['audio']>48000 and pfr['lat']>=0, pfr)
    # Rohdaten sichern → Prüfstand spielt sie nach (node tests/pfeif-bench.js datei.json)
    import subprocess, os as _os
    dp=_os.path.join(_os.path.dirname(__file__),'out','einpfeifen-test.json'); _os.makedirs(_os.path.dirname(dp),exist_ok=True)
    if dump: open(dp,'w').write(dump)
    rp=subprocess.run(['node',_os.path.join(_os.path.dirname(__file__),'pfeif-bench.js'),dp],capture_output=True,text=True) if dump else None
    ok('#55 Rohdaten sichern + Prüfstand liest sie', bool(dump) and rp.returncode==0 and 'BPM' in rp.stdout, (rp.stdout[-300:]+rp.stderr[-300:]) if rp else 'kein dump')
    ok('Schrift überall ≥ 11 px (#19)', not fz.bad, fz.bad)
    ok('Keine Konsolenfehler', not errs, errs)
    await b.close()
  print('\n'+str(sum(1 for r in res if r.startswith('PASS')))+'/'+str(len(res)))
  sys.exit(0 if all(r.startswith('PASS') for r in res) else 1)
asyncio.run(main())
