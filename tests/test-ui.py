# Drumstar-Test (Playwright, headless): Beats-Liste, Pads, Mixer, Song, Kit.
# Start über tests/run.py (bereitet index.html vor und startet den Server).
# Direkt: python3 test-ui.py AUSGABEORDNER URL
import asyncio, sys
from playwright.async_api import async_playwright
OUT=sys.argv[1]; URL=sys.argv[2] if len(sys.argv)>2 else 'http://localhost:8768/index.html'; res=[]
def ok(n,c,x=''): res.append(('PASS ' if c else 'FAIL ')+n+(' '+str(x) if x else '')); print(res[-1],flush=True)
from fzscan import FzScan
fz=FzScan()
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(args=['--autoplay-policy=no-user-gesture-required']); pg=await b.new_page(viewport={'width':390,'height':844},accept_downloads=True); errs=[]
    pg.on('pageerror',lambda e:errs.append(str(e)[:200]))
    await pg.goto(URL,wait_until='domcontentloaded'); await pg.wait_for_timeout(1800)
    await fz(pg,'Hauptseite')
    await pg.click('#lcdPatternBtn'); await pg.wait_for_timeout(400); await fz(pg,'Beats')
    rows=await pg.evaluate("document.querySelectorAll('#patternList .pattern-row').length"); ok('Beats-Liste da', rows>0, rows)
    # Standard-Beats (default-beats.json): frisches Profil bekommt alle, jeder lädt fehlerfrei
    nDef=await pg.evaluate("fetch('./default-beats.json').then(r=>r.json()).then(d=>d.patterns.length)")
    ok('Standard-Beats vollständig importiert', rows==nDef, (rows,nDef))
    e0=len(errs)
    for i in range(1,rows+1):
      if i>1: await pg.click('#lcdPatternBtn'); await pg.wait_for_timeout(150)
      await pg.click(f'#patternList .pattern-row:nth-child({i}) .prow-top .pload'); await pg.wait_for_timeout(150)
    ok('Alle Standard-Beats laden ohne Fehler', len(errs)==e0, errs[e0:])
    await pg.click('#lcdPatternBtn'); await pg.wait_for_timeout(400)
    h=await pg.evaluate("document.querySelector('#patternList .pattern-row').offsetHeight"); ok('Zeilenhöhe ≥ 56', h>=56, h)
    # #44/#45: Leiste oben (Neuer Beat · Import · Export), ganzes Fenster scrollt statt nur der Liste
    r=await pg.evaluate("(()=>{ const t=document.getElementById('pbTop'), o=document.getElementById('patternsOverlay'), l=document.getElementById('patternList'), c=document.getElementById('pbCard');\n      return {ids:[...t.querySelectorAll('button')].map(b=>b.id).join(), exp:document.getElementById('patternExportAllBtn').textContent.trim(), above:t.getBoundingClientRect().bottom<=c.getBoundingClientRect().top, listOwn:l.scrollHeight>l.clientHeight+1, ovScroll:o.scrollHeight>o.clientHeight}; })()")
    ok('Beats: Leiste oben Neuer Beat · Import · Export · Backup über der Karte', r['ids']=='pbNewBtn,patternImportBtn,patternExportAllBtn,pbBackupBtn' and r['exp']=='Export' and r['above'], r)
    ok('Beats: Liste ohne eigenen Scrollbereich, Fenster scrollt', not r['listOwn'] and r['ovScroll'], r)
    await pg.click('#patternList .pattern-row:nth-child(2) .prow-top .prow-btn:last-child'); await pg.wait_for_timeout(200)
    ok('⋯ klappt Aktionen auf (inkl. Teilen)', await pg.evaluate("[...document.querySelectorAll('#patternList .pattern-row.open .prow-more .act')].map(b=>b.textContent).join(',')")=='Duplizieren,Umbenennen,Aufteilen,Exportieren,Teilen,Löschen')
    await pg.screenshot(path=OUT+'/beats_open.png'); await fz(pg,'Beats ⋯')
    # Duplizieren über Menü
    n0=rows; await pg.click('#patternList .pattern-row.open .prow-more .act:first-child'); await pg.wait_for_timeout(500)
    ok('Duplizieren', await pg.evaluate("document.querySelectorAll('#patternList .pattern-row').length")==n0+1)
    # Umbenennen
    await pg.click('#patternList .pattern-row:nth-child(1) .prow-top .prow-btn:last-child'); await pg.wait_for_timeout(150)
    await pg.click('#patternList .pattern-row.open .prow-more .act:nth-child(2)'); await pg.wait_for_timeout(200)
    ok('Umbenennen-Formular', await pg.evaluate("!!document.querySelector('.prow-rename-input')"))
    await pg.screenshot(path=OUT+'/beats_rename.png')
    await pg.keyboard.press('Escape'); await pg.click('#beatTabs button[data-t=drums]'); await pg.wait_for_timeout(200)
    # Gruppen-Tab
    await pg.click('#beatTabs button[data-t=drums]'); await pg.wait_for_timeout(300); await pg.screenshot(path=OUT+'/beats_drums.png')
    await pg.click('#beatTabs button[data-t=all]'); await pg.wait_for_timeout(300)
    # Laden
    await pg.click('#patternList .pattern-row:nth-child(3) .prow-top .pload'); await pg.wait_for_timeout(500)
    ok('Laden schließt Overlay', not await pg.evaluate("document.getElementById('patternsOverlay').classList.contains('open')"))
    # v76 (#33): Karte „Aktueller Beat“, Ungespeichert-Punkt, Neuer Beat mit Undo
    CNT="__T.reduce((a,t)=>a+t.steps.filter(v=>v>0).length+(t.events?t.events.length:0),0)"
    DIRTY="document.getElementById('lcdPatternBtn').classList.contains('unsaved')"
    SOK="document.getElementById('pbState').classList.contains('ok')"
    ROWS="document.querySelectorAll('#patternList .pattern-row').length"
    nm=await pg.evaluate("document.getElementById('lcdPatternName').textContent")
    await pg.click('#lcdPatternBtn'); await pg.wait_for_timeout(300)
    ok('Karte: Name = geladener Beat', await pg.input_value('#pbName')==nm, nm)
    ok('Karte: gespeichert', await pg.evaluate(SOK))
    ok('LCD ohne Punkt', not await pg.evaluate(DIRTY))
    await pg.screenshot(path=OUT+'/beats_card.png')
    await pg.click('#patternsOverlayCloseBtn'); await pg.click('#bigGrid .bstep >> nth=1'); await pg.wait_for_timeout(500)
    ok('Änderung -> LCD-Punkt', await pg.evaluate(DIRTY))
    await pg.click('#lcdPatternBtn'); await pg.wait_for_timeout(300)
    ok('Karte: ungespeichert', not await pg.evaluate(SOK), await pg.text_content('#pbState'))
    r0=await pg.evaluate(ROWS); await pg.click('#patternSaveBtn'); await pg.wait_for_timeout(500)
    ok('Speichern überschreibt (keine neue Zeile)', await pg.evaluate(ROWS)==r0)
    ok('Danach gespeichert, kein Punkt', await pg.evaluate(SOK) and not await pg.evaluate(DIRTY))
    n0=await pg.evaluate(CNT); L0=await pg.evaluate("__T[0].steps.length")
    await pg.click('#pbNewBtn'); await pg.wait_for_timeout(300)
    ok('Neuer Beat: Auswahl-Sheet', await pg.evaluate("document.getElementById('newBeatSheet').classList.contains('open')"))
    await pg.screenshot(path=OUT+'/beats_new_sheet.png')
    await pg.click('#newBeatSheet .nb-opt[data-k=keep]'); await pg.wait_for_timeout(400)
    ok('Alle Spuren leer', await pg.evaluate(CNT)==0, (n0, await pg.evaluate(CNT)))
    ok('Länge bleibt', await pg.evaluate("__T[0].steps.length")==L0)
    ok('Fenster zu, Name „Neuer Beat“', not await pg.evaluate("document.getElementById('patternsOverlay').classList.contains('open')") and await pg.text_content('#lcdPatternName')=='Neuer Beat')
    ok('Neuer Beat: Punkt', await pg.evaluate(DIRTY))
    ok('Toast mit Rückgängig', await pg.evaluate("document.getElementById('hmToast').classList.contains('on')"))
    await pg.screenshot(path=OUT+'/beats_new.png')
    await pg.click('#hmToast button'); await pg.wait_for_timeout(400)
    ok('Rückgängig holt alten Beat zurück', await pg.evaluate(CNT)==n0 and await pg.text_content('#lcdPatternName')==nm, await pg.evaluate(CNT))
    ok('… als gespeichert', not await pg.evaluate(DIRTY))
    await pg.click('#lcdPatternBtn'); await pg.wait_for_timeout(300); await pg.click('#pbNewBtn'); await pg.wait_for_timeout(300)
    await pg.click('#newBeatSheet .nb-opt[data-k=def]'); await pg.wait_for_timeout(400)
    ok('Leer, Standard', await pg.evaluate(CNT)==0 and await pg.text_content('#lcdPatternName')=='Neuer Beat')
    await pg.click('#lcdPatternBtn'); await pg.wait_for_timeout(300)
    ok('Kopie ohne gespeicherten Beat gesperrt', await pg.is_disabled('#patternCopyBtn'))
    r0=await pg.evaluate(ROWS); await pg.fill('#pbName','Testbeat Neu'); await pg.click('#patternSaveBtn'); await pg.wait_for_timeout(500)
    ok('Erstes Speichern legt an', await pg.evaluate(ROWS)==r0+1 and await pg.text_content('#lcdPatternName')=='Testbeat Neu')
    await pg.click('#patternCopyBtn'); await pg.wait_for_timeout(500)
    ok('Als Kopie', await pg.evaluate(ROWS)==r0+2 and await pg.text_content('#lcdPatternName')=='Testbeat Neu (Kopie)', await pg.text_content('#lcdPatternName'))
    await pg.click('#beatTabs button[data-t=drums]'); await pg.wait_for_timeout(200)
    ok('Spurtyp-Reiter: Namensfeld + Speichern, Leiste oben bleibt', await pg.is_visible('#patternSaveRow') and await pg.is_visible('#pbTop'))
    await pg.click('#beatTabs button[data-t=all]'); await pg.wait_for_timeout(200)
    ok('Gesamt: kein Gruppen-Speichern', not await pg.is_visible('#patternSaveRow'))
    await pg.click('#patternsOverlayCloseBtn'); await pg.wait_for_timeout(100)
    # Pads
    await pg.click('#padsToggleBtn'); await pg.wait_for_timeout(300)
    await pg.evaluate("const i=document.getElementById('padDelayIn'); i.value=40; i.dispatchEvent(new Event('input'))")
    ok('Pad-Delay Wert', (await pg.text_content('#padDelayV'))=='40%')
    q0=await pg.evaluate("document.getElementById('padQuantizeBtn').classList.contains('on')"); await pg.click('#padQuantizeBtn'); q1=await pg.evaluate("document.getElementById('padQuantizeBtn').classList.contains('on')")
    ok('Quantize umschalten', q0!=q1)
    gh=await pg.evaluate("document.getElementById('padGrid').offsetHeight"); ok('Pads füllen Höhe', gh>450, gh)
    pg12=await pg.evaluate("(()=>{const p=[...document.querySelectorAll('#padGrid .pad')], l=p[p.length-1].getBoundingClientRect(), t=document.getElementById('bottomTabBar'); return [p.length, new Set(p.map(e=>Math.round(e.getBoundingClientRect().top))).size, Math.round(l.bottom), t?Math.round(t.getBoundingClientRect().top):9999]})()")
    ok('12 Pads in 4 Reihen, letzte Reihe über der Tab-Leiste (#11)', pg12[0]==12 and pg12[1]==4 and pg12[2]<=pg12[3], pg12)
    await pg.screenshot(path=OUT+'/pads.png'); await fz(pg,'Pads')
    # Mixer
    await pg.click('#mixerToggleBtn'); await pg.wait_for_timeout(500)
    r=await pg.evaluate("(()=>{const m=document.querySelector('#mixerMaster .mix-strip').getBoundingClientRect(), c=document.getElementById('mixerChannels').getBoundingClientRect(); return [m.left, c.right]})()")
    ok('Master überlappt keinen Kanal', r[0]>=r[1]-1, r)
    fh=await pg.evaluate("getComputedStyle(document.getElementById('mixerOverlay')).getPropertyValue('--fh')"); ok('Fader-Höhe angepasst', fh.strip()!='', fh)
    await pg.screenshot(path=OUT+'/mixer.png'); await fz(pg,'Mixer')
    # #74: Mixer scrollt nicht, Tab-Leiste bleibt sichtbar; Kanalname springt in den Beat der Spur
    r=await pg.evaluate("(()=>{const pm=document.getElementById('panelMain'),tb=document.getElementById('bottomTabBar'),s=document.querySelector('#mixerChannels .mix-strip').getBoundingClientRect(); return {over:pm.scrollHeight-pm.clientHeight, ov:getComputedStyle(pm).overflowY, hid:getComputedStyle(tb).transform, gap:Math.round(tb.getBoundingClientRect().top-s.bottom)}})()")
    ok('Mixer: kein Hoch/Runter-Scrollen, Leiste sichtbar, Fader bis zur Leiste', r['over']<=0 and r['ov']=='hidden' and r['hid']=='none' and 0<=r['gap']<=40, r)
    t=await pg.evaluate("(()=>{const b=document.querySelector('#mixerChannels .mix-beat'); const id=b.closest('.mix-strip').querySelector('.mix-fader').getAttribute('aria-label'); b.click(); return [tabPattern.classList.contains('open'), trLabel(TRACKS[activeTrackIdx])+' Lautstärke'===id, document.getElementById('prWin').classList.contains('open')]})()")
    ok('Mixer: Kanalname → Pattern-Seite mit der Spur, keine Piano Roll', t==[True,True,False], t)
    await pg.click('#mixerToggleBtn'); await pg.wait_for_timeout(300)
    g=await pg.evaluate("(()=>{const b=document.querySelector('#mixerChannels .grp-perc .mix-beat-g'); if(!b) return null; b.click(); return [tabPattern.classList.contains('open'), patternGroup]})()")
    ok('Mixer: BEAT am Gruppenkanal → Pattern-Seite mit der Gruppe', g==[True,'perc'], g)
    await pg.evaluate("setPatternGroup('drums',true)") # zurück, sonst fehlen später die Drum-Zeilen (RD) in der Übersicht
    await pg.click('#mixerToggleBtn'); await pg.wait_for_timeout(300)
    # Song
    await pg.click('#songToggleBtn'); await pg.wait_for_timeout(400)
    ok('Song-Tab: Zeitleiste mit Zoom/Loop/Ordner (#103)', await pg.evaluate("!!document.querySelector('#ovRows .sg-tl') && !!$id('sgZoomIn') && !!$id('sgLoop')"))
    await pg.screenshot(path=OUT+'/song_on.png'); await fz(pg,'Song')
    await pg.click('#sgFiles'); await pg.wait_for_timeout(200)
    SONGS="new Promise(res=>{const o=indexedDB.open('RM909SampleDB');o.onsuccess=()=>{const q=o.result.transaction('songs','readonly').objectStore('songs').getAll();q.onsuccess=()=>res(q.result.map(x=>({id:x.id,name:x.name,a:!!x.arrangement})));};})"
    # #41: Songs als Datei exportieren/importieren, Zeilen wie Beats (▶ + ⋯)
    await pg.fill('#songNameInput','Testsong'); await pg.click('#songSaveBtn'); await pg.wait_for_timeout(400)
    ok('Song-Zeile wie Beat-Zeile', await pg.evaluate("(r=>!!r&&!!r.querySelector('.prow-top .pload')&&r.querySelectorAll('.prow-top .prow-btn').length==2)(document.querySelector('#songList .pattern-row'))"))
    await pg.click('#songList .pattern-row .prow-top .prow-btn:last-child'); await pg.wait_for_timeout(150)
    ok('Song ⋯: Exportieren + Löschen', await pg.evaluate("[...document.querySelectorAll('#songList .pattern-row.open .prow-more .act')].map(b=>b.textContent).join(',')")=='Exportieren,Teilen,Löschen')
    await pg.screenshot(path=OUT+'/song_list.png'); await fz(pg,'Song-Liste')
    import json as _js, tempfile as _tf, os as _os
    async with pg.expect_download() as dl: await pg.click('#songExportAllBtn')
    d=await dl.value; fp=await d.path(); data=_js.load(open(fp,encoding='utf8'))
    ok('Export-Format mrm44-songs', data.get('app')=='MRM-44' and data.get('kind')=='mrm44-songs' and data.get('formatVersion')==1 and len(data['songs'])==1, {k:data.get(k) for k in ('app','kind','formatVersion')})
    ok('Export enthält Arrangement', 'clips' in (data['songs'][0].get('arrangement') or {}))
    ok('Status nach Export', 'exportiert' in await pg.text_content('#songIOStatus'))
    async with pg.expect_download() as dl: await pg.click('#songList .pattern-row.open .prow-more .act:first-child')
    one=_js.load(open(await (await dl.value).path(),encoding='utf8')); ok('Einzel-Export', len(one['songs'])==1 and one['songs'][0]['name']=='Testsong')
    oid=data['songs'][0]['id']
    await pg.set_input_files('#songImportInput', fp); await pg.wait_for_timeout(600)
    sg=await pg.evaluate(SONGS)
    names=sorted(x['name'] for x in sg)
    ok('Import: Name eindeutig', names==['Testsong','Testsong (2)'], names)
    ok('Import: frische id + Arrangement', len({x['id'] for x in sg})==2 and all(x['a'] for x in sg) and sum(x['id']==oid for x in sg)==1, sg)
    ok('Status nach Import', 'importiert' in await pg.text_content('#songIOStatus'), await pg.text_content('#songIOStatus'))
    bad=_tf.NamedTemporaryFile('w',suffix='.json',delete=False); bad.write('{"x":1}'); bad.close()
    await pg.set_input_files('#songImportInput', bad.name); await pg.wait_for_timeout(400); _os.unlink(bad.name)
    ok('Ungültige Datei: Fehlermeldung', await pg.evaluate("document.getElementById('songIOStatus').classList.contains('err')"))
    for _ in range(2):
      await pg.click('#songList .pattern-row .prow-top .prow-btn:last-child'); await pg.wait_for_timeout(100)
      await pg.click('#songList .pattern-row.open .prow-del'); await pg.wait_for_timeout(300)
    ok('Löschen über ⋯', len(await pg.evaluate(SONGS))==0)
    await pg.click('#sgX'); await pg.wait_for_timeout(150)
    await pg.click('#patternTabBtn'); await pg.wait_for_timeout(200)
    # Kit + eigene Sets
    await pg.click('#lcdKitBtn'); await pg.wait_for_timeout(300); await pg.screenshot(path=OUT+'/kit.png'); await fz(pg,'Kit'); await pg.click('#kitPickerCloseBtn')
    # Sample-Kits vor dem ersten Laden: Größe am Chip (#31), Zahl passt zu den Dateien
    import pathlib as _pl
    sm=await pg.evaluate("__audio.smpChips()")
    root=_pl.Path(__file__).resolve().parent.parent/'samples'
    for k in sm:
      real=sum(f.stat().st_size for f in (root/k['dir']).glob('*.mp3'))/1024
      ok('Größe stimmt: '+k['id'], abs(real-k['kb'])<=max(20,real*0.05), (k['kb'],round(real)))
    ok('Chips zeigen MB vor dem Laden', all(' MB' in k['t'] for k in sm if k['t'] is not None), [k['t'] for k in sm])
    hy=next(k['t'] for k in sm if k['id']=='hyb'); ok('Ersatz-Kit mitgerechnet (Hybrid + Studio)', '2,2 MB' in hy, hy)
    # Offline und nicht geladen: klare Meldung
    await pg.context.set_offline(True)
    await pg.evaluate("__audio.smpTryLoad('hyb')"); await pg.wait_for_timeout(600)
    t=next(k['t'] for k in await pg.evaluate("__audio.smpChips()") if k['id']=='hyb')
    ok('Offline-Meldung', t.startswith('Offline'), t)
    await pg.context.set_offline(False)
    await pg.evaluate("__audio.smpReset()")
    await pg.evaluate("__audio.smpLoad('hyb')")
    hy2=next(k['t'] for k in await pg.evaluate("__audio.smpChips()") if k['id']=='hyb')
    ok('Nach dem Laden: Größe bleibt + gespeichert', hy2.endswith('2,2 MB · gespeichert'), hy2)
    await pg.evaluate("__audio.smpReset()")
    # Sample-Kit: „Klang“-Optionen eingeklappt, aufklappbar, Chip-Klick schließt nicht
    await pg.click('#lcdKitBtn'); await pg.wait_for_timeout(200)
    await pg.click('#kitPickerList .kit-chip.smp >> nth=0'); await pg.wait_for_timeout(300)
    await pg.click('#lcdKitBtn'); await pg.wait_for_timeout(200)
    ch='#kitPickerList .kit-chip.smp.active'
    ok('Klang-Knopf am gewählten Sample-Kit', await pg.is_visible(ch+' .kit-kl'))
    ok('Klang eingeklappt', not await pg.is_visible(ch+' .kit-opts'))
    await pg.click(ch+' .kit-kl'); await pg.wait_for_timeout(150)
    ok('Klang klappt auf', await pg.is_visible(ch+' .kit-opts'))
    await pg.click(ch+' .am-seg[data-k=layers] button[data-v="0"]'); await pg.wait_for_timeout(100)
    await pg.fill(ch+' input[data-k=room]','40'); await pg.dispatch_event(ch+' input[data-k=room]','input')
    o=await pg.evaluate("window.__audio.smpOpt({})")
    ok('Optionen wirken', o['layers'] is False and abs(o['room']-0.4)<1e-6, o)
    ok('Overlay bleibt offen', await pg.evaluate("document.getElementById('kitPickerOverlay').classList.contains('open')"))
    await pg.screenshot(path=OUT+'/kit_klang.png'); await fz(pg,'Kit Klang')
    await pg.click(ch+' .ko-reset'); await pg.wait_for_timeout(100)
    o=await pg.evaluate("window.__audio.smpOpt({})"); ok('Zurück auf Standard', o['layers'] is True and o['vari']==50, o)
    await pg.evaluate("window.__audio.smpOpt({vari:20})")
    await pg.click('#kitPickerCloseBtn'); await pg.wait_for_timeout(100); await pg.click('#lcdKitBtn'); await pg.wait_for_timeout(200)
    ok('Beim Öffnen wieder eingeklappt', not await pg.is_visible(ch+' .kit-opts'))
    await pg.click('#kitPickerCloseBtn')
    # Spielweisen (v72): Ride + Hi-Hat haben eine Leiste „Spielweise“, Step zeigt den Buchstaben
    idx=await pg.evaluate("[...document.querySelectorAll('.ov-row')].findIndex(r=>r.querySelector('.ov-label').textContent==='RD')")
    ok('Ride-Zeile da', idx>=0, idx)
    await pg.click(f'.ov-row[data-idx="{idx}"] .ov-label'); await pg.wait_for_timeout(150)
    ok('Ride: Leiste Spielweise mit Fläche/Bell', await pg.evaluate("[...document.querySelectorAll('#artRow button')].map(b=>b.textContent).join(',')")=='FFläche,BBell')
    await pg.click('#artRow button[data-a="1"]'); await pg.click('#bigGrid .bstep >> nth=0'); await pg.wait_for_timeout(100)
    ok('Step zeigt B', await pg.evaluate("document.querySelector('#bigGrid .bstep').dataset.a")=='B')
    await pg.screenshot(path=OUT+'/ride_bell.png'); await fz(pg,'Spielweise')
    await pg.click('#bigGrid .bstep >> nth=0'); ok('Gleicher Tipp löscht', await pg.evaluate("document.querySelector('#bigGrid .bstep').dataset.a")=='')
    hh=await pg.evaluate("[...document.querySelectorAll('.ov-row')].findIndex(r=>r.querySelector('.ov-label').textContent==='CH')")
    await pg.click(f'.ov-row[data-idx="{hh}"] .ov-label'); await pg.wait_for_timeout(100)
    ok('Hi-Hat: Zu/Locker/Pedal', await pg.evaluate("document.querySelectorAll('#artRow button').length")==3)
    cy=await pg.evaluate("[...document.querySelectorAll('.ov-row')].findIndex(r=>r.querySelector('.ov-label').textContent==='CY')")
    await pg.click(f'.ov-row[data-idx="{cy}"] .ov-label'); await pg.wait_for_timeout(100)
    ok('Crash: Crash/Kurz/1/16/1/8 (#56)', await pg.evaluate("[...document.querySelectorAll('#artRow button')].map(b=>b.textContent).join(',')")=='CCrash,KKurz,S1/16,A1/8')
    await pg.click('#artRow button[data-a="3"]'); await pg.click('#bigGrid .bstep >> nth=0'); await pg.wait_for_timeout(100)
    ok('Crash-Step zeigt A', await pg.evaluate("document.querySelector('#bigGrid .bstep').dataset.a")=='A')
    ov=await pg.evaluate("[...document.querySelectorAll('#artRow button')].some(b=>b.scrollWidth>b.clientWidth+1)")
    ok('Crash-Leiste passt ohne Überlauf', not ov); await pg.screenshot(path=OUT+'/crash_stopp.png')
    await pg.click('#bigGrid .bstep >> nth=0'); await pg.click('#artRow button[data-a="0"]')
    bd=await pg.evaluate("[...document.querySelectorAll('.ov-row')].findIndex(r=>r.querySelector('.ov-label').textContent==='BD')")
    await pg.click(f'.ov-row[data-idx="{bd}"] .ov-label'); await pg.wait_for_timeout(100)
    ok('Kick: keine Leiste', not await pg.is_visible('#artRow'))
    # Wirbel pro Step (#46): Leiste nur bei Drum-/Perc-Spuren, Step zeigt Striche, speichern/laden, Fill-Stil
    ok('Wirbel: Leiste mit 4 Tasten', await pg.is_visible('#ratRow') and await pg.evaluate("document.querySelectorAll('#ratRow button').length")==4)
    ov=await pg.evaluate("[...document.querySelectorAll('#ratRow button')].some(b=>b.scrollWidth>b.clientWidth+1)"); ok('Wirbel-Leiste ohne Überlauf', not ov)
    await pg.click('#ratRow button[data-r="3"]'); await pg.click('#bigGrid .bstep >> nth=0'); await pg.wait_for_timeout(100)
    r=await pg.evaluate("""(()=>{ const tr=TRACKS[activeTrackIdx], c=document.querySelector('#bigGrid .bstep');
      return {r:c.dataset.r, n:tr.notes[0], ov:trUi(tr).ovCells[0].dataset.r, bars:[...c.querySelectorAll('.rt i')].filter(i=>getComputedStyle(i).display!=='none').length}; })()""")
    ok('Wirbel ×3: Step zeigt 3 Striche, Übersicht markiert', r['r']=='3' and r['bars']==3 and r['ov']=='3' and r['n']==48, r)
    await pg.screenshot(path=OUT+'/wirbel.png'); await fz(pg,'Wirbel')
    rt=await pg.evaluate("""(()=>{ const tr=TRACKS[activeTrackIdx]; tr.steps[5]=VEL_NORMAL; tr.notes[5]=stNote(0,2);
      const d=JSON.parse(JSON.stringify(collectPatternData('t','t'))); tr.notes.fill(0); applyTrackAndFillData(JSON.parse(JSON.stringify(d)));
      const a=[tr.notes[0],tr.notes[5]].map(stRat); d.tracks.find(t=>t.id===tr.id).notes[5]=9<<4; applyTrackAndFillData(d);
      const bad=tr.notes[5]; tr.steps[5]=0; tr.notes[5]=0; renderAllForPage(); return {a, bad}; })()""")
    ok('Wirbel: speichern/laden, ungültiger Wert → einfach', rt['a']==[3,2] and rt['bad']==0, rt)
    await pg.click('#ratRow button[data-r="1"]'); await pg.click('#bigGrid .bstep >> nth=0'); await pg.wait_for_timeout(100)
    ok('Anderer Wirbel auf gesetztem Step: nur umstellen', await pg.evaluate("(()=>{ const tr=TRACKS[activeTrackIdx]; return tr.steps[0]>0 && tr.notes[0]===0 && !document.querySelector('#bigGrid .bstep').dataset.r; })()"))
    await pg.click('#bigGrid .bstep >> nth=0'); ok('Wirbel: gleicher Tipp löscht', await pg.evaluate("!(TRACKS[activeTrackIdx].steps[0]>0)"))
    f=await pg.evaluate("""(()=>{ const old=Object.assign({},fillStyleEnabled), oi=fillIntensity; Object.keys(fillStyleEnabled).forEach(k=>fillStyleEnabled[k]=k==='ratchet');
      fillIntensity=.8; const o=generateFillOverride(8), sd=o[roleTracks('snare')[0].id]; Object.assign(fillStyleEnabled,old); fillIntensity=oi;
      return {chip:FILL_STYLE_INFO.some(x=>x.id==='ratchet'&&x.label==='Wirbel'), rat:sd&&sd.rat, vel:sd&&sd.vel.map(v=>v>0?1:0)}; })()""")
    ok('Fill-Stil Wirbel: Snare mit Wirbeln, vorletzter Step ×4', f['chip'] and f['rat'] and f['rat'][6]==4 and f['vel'][6]==1, f)
    mel=await pg.evaluate("TRACKS.findIndex(t=>t.type==='arp')"); await pg.evaluate(f"selectTrack({mel})"); await pg.wait_for_timeout(100)
    ok('Melodiespur: keine Wirbel-Leiste', not await pg.is_visible('#ratRow'))
    await pg.evaluate(f"selectTrack({bd})"); await pg.wait_for_timeout(100)
    # Sample-Bibliothek: Löschen mit Rückgängig (#6)
    await pg.evaluate("__lib.save({id:'tst1', name:'Testsample', blob:new Blob([new Uint8Array(64)],{type:'audio/wav'}), offsetStart:0, offsetEnd:null, savedAt:Date.now()})")
    await pg.click('#lcdKitBtn'); await pg.wait_for_timeout(200)
    await pg.click('#kitOwnList .kit-chip.new'); await pg.wait_for_timeout(300)
    await pg.click('#dsRows .ds-row >> nth=0'); await pg.wait_for_timeout(200)
    await pg.click('#dsSeg button[data-m=smp]'); await pg.wait_for_timeout(300)
    ok('Meine Samples: Aufnehmen · Datei laden oben (#78)', await pg.is_visible('#dsList .ms-src [data-s=rec]') and await pg.is_visible('#dsList .ms-src [data-s=file]'))
    ok('Bibliothek: ⋯-Knopf', await pg.is_visible('#dsList .ds-it:has-text("Testsample") button'))
    await pg.click('#dsList .ds-it:has-text("Testsample") button'); await pg.wait_for_timeout(300)
    ok('⋯: benutzt-Zeile + Bearbeiten · Umbenennen · Löschen', await pg.evaluate("(()=>{ const a=document.querySelector('#dsList .ms-acts'); return !!a && a.querySelector('.ms-u').textContent==='nirgends benutzt' && a.querySelectorAll('.ms-ab button').length===3; })()"))
    await pg.screenshot(path=OUT+'/lib_delete.png'); await fz(pg,'Eigenes Set')
    await pg.click('#dsList .ms-acts [data-a=del]'); await pg.wait_for_timeout(400)
    ok('Sample gelöscht', 'tst1' not in await pg.evaluate("__lib.list()"))
    ok('Liste aktualisiert', await pg.evaluate("[...document.querySelectorAll('#dsList .ds-it')].every(e=>!e.textContent.includes('Testsample'))"))
    await pg.click('#hmToast button'); await pg.wait_for_timeout(400)
    ok('Rückgängig stellt Sample wieder her', 'tst1' in await pg.evaluate("__lib.list()"))
    await pg.click('#dsShX'); await pg.click('#dsCloseBtn'); await pg.wait_for_timeout(100)
    # Meine Samples (#78): leeres Pad → Auswahl, Wahl belegt sofort, ⋯ am Pad (leeren + Rückgängig), Aufnehmen → Editor „für Pad n“ ohne Ziel-Abschnitt
    await pg.evaluate("""(async()=>{ await Promise.resolve(initAudio()); const b=audioCtx.createBuffer(1,11025,44100), d=b.getChannelData(0); for(let i=0;i<d.length;i++) d[i]=0.4*Math.sin(i/9)*Math.exp(-i/3000);
      await saveSampleLibraryEntry({id:'tst78', name:'Pad-Test', blob:audioBufferToWavBlob(b), offsetStart:0, offsetEnd:null, savedAt:Date.now()+1e6, playMode:'oneshot'});
      for(const i of [3,4]) if(padSampleId[i]) padClear(i); switchTab('pads'); })()"""); await pg.wait_for_timeout(300)
    await pg.click('#padGrid .pad >> nth=3'); await pg.wait_for_timeout(500)
    pk=await pg.evaluate("({open:$id('smpPick').classList.contains('open'), t:$id('smpPick').querySelector('.sh span').textContent, src:!$id('smpPickSrc').hidden, h:[...document.querySelectorAll('#smpPickList .sp-h')].map(x=>x.textContent), row:!!document.querySelector('#smpPickList .sp-row [data-k=\"lib:tst78\"]')})")
    ok('#78 Leeres Pad → Auswahl „Sample für Pad 4“ mit Aufnehmen/Datei + Meine Samples', pk['open'] and pk['t']=='Sample für Pad 4' and pk['src'] and pk['h']==['Meine Samples'] and pk['row'], pk)
    await pg.screenshot(path=OUT+'/pad_pick.png')
    await pg.click('#smpPickList [data-k="lib:tst78"]'); await pg.wait_for_timeout(600)
    ok('#78 Wahl belegt das Pad sofort, Fenster zu', await pg.evaluate("padSampleId[3]==='tst78' && !!padSamples[3].buffer && !$id('smpPick').classList.contains('open')"))
    await pg.click('#padGrid .pad >> nth=3 >> .pad-trim-btn'); await pg.wait_for_timeout(400)
    ok('#78 ⋯ am Pad: Sheet mit Name, Anderes Sample, Bearbeiten, Pad leeren', await pg.evaluate("$id('padSheet').classList.contains('open') && $id('padShB').querySelector('.smp-kn').textContent==='Pad-Test' && $id('padShB').querySelectorAll('.smp-krow .act').length===2 && !!$id('padShB').querySelector('.smp-kclr')"))
    await pg.screenshot(path=OUT+'/pad_sheet.png')
    await pg.click('#padShB .smp-kclr'); await pg.wait_for_timeout(300)
    ok('#78 Pad leeren', await pg.evaluate("padSampleId[3]===null && !padSamples[3].buffer"))
    await pg.click('#hmToast button'); await pg.wait_for_timeout(600)
    ok('#78 Pad leeren: Rückgängig', await pg.evaluate("padSampleId[3]==='tst78' && !!padSamples[3].buffer"))
    await pg.click('#padGrid .pad >> nth=4'); await pg.wait_for_timeout(500)
    await pg.click('#smpPickList .sp-row:has([data-k="lib:tst78"]) .sp-ic >> nth=1'); await pg.wait_for_timeout(300)
    ok('#78 ⋯ in der Auswahl: benutzt auf Pad 4', (await pg.text_content('#smpPickList .ms-u'))=='benutzt: Pad 4')
    await pg.click('#smpPickSrc [data-s=rec]'); await pg.wait_for_timeout(500)
    ed=await pg.evaluate("({open:sampleEditorOverlay.classList.contains('open'), f:$id('seFor').textContent, pads:[...seAssignPads], row:getComputedStyle($id('seAssignRow')).display, grid:getComputedStyle($id('sePadGrid')).display})")
    ok('#78 Aufnehmen → Editor „für Pad 5“, Ziel fest, kein Ziel-Abschnitt', ed['open'] and ed['f']=='für Pad 5' and ed['pads']==[4] and ed['row']=='none' and ed['grid']=='none', ed)
    await pg.evaluate("(async()=>{ closeSampleEditor(); padClear(3); await deleteSampleLibraryEntry('tst78'); switchTab('pattern'); })()"); await pg.wait_for_timeout(200)
    # Zurücksetzen pro Regler (#23): verstellter Wert = Taste mit ↺, Tipp = Standard, Rückgängig im Toast
    await pg.click('#settingsBtn'); await pg.wait_for_timeout(300)
    await pg.evaluate("const i=document.getElementById('sSwing'); i.value=40; i.dispatchEvent(new Event('input',{bubbles:true}))")
    ok('Verstellt: Taste sichtbar', await pg.evaluate("(b=>b.classList.contains('rs')&&!b.classList.contains('def'))(document.getElementById('sSwingV'))"))
    ok('Standard: keine Taste', await pg.evaluate("document.getElementById('sHumV').classList.contains('def')"))
    await pg.screenshot(path=OUT+'/reset_settings.png'); await fz(pg,'Einstellungen')
    await pg.click('#sSwingV'); await pg.wait_for_timeout(200)
    ok('Tipp setzt auf Standard', await pg.input_value('#sSwing')=='0' and await pg.evaluate("document.getElementById('sSwingV').classList.contains('def')"))
    await pg.click('#hmToast button'); await pg.wait_for_timeout(200)
    ok('Rückgängig', await pg.input_value('#sSwing')=='40')
    await pg.click('#sSwingV'); await pg.click('#setX'); await pg.wait_for_timeout(200)
    await pg.click('#tbSound'); await pg.wait_for_timeout(300)
    hall='#klRows .srow:has(label:text-is("Hall"))'
    await pg.evaluate("()=>{const r=[...document.querySelectorAll('#klRows .srow')].find(r=>r.querySelector('label').textContent==='Hall'); const i=r.querySelector('input'); i.value=30; i.dispatchEvent(new Event('input',{bubbles:true}));}")
    await pg.screenshot(path=OUT+'/reset_klang.png'); await fz(pg,'Klang')
    await pg.click(hall+' b'); await pg.wait_for_timeout(200)
    ok('Laut-Standard je Spur (BD 90)', await pg.evaluate("[...document.querySelectorAll('#klRows .srow')].find(r=>r.querySelector('label').textContent==='Laut').querySelector('input').dataset.def")=='90')
    ok('Klang: Hall auf Standard', await pg.input_value(hall+' input')=='0', await pg.input_value(hall+' input'))
    await pg.click('#klX'); await pg.wait_for_timeout(150)
    # Rollen (#2 Stufe 1): Fill/Würfeln nach Rolle der Zeile, nicht nach fester ID
    r=await pg.evaluate("""(()=>{ const ks=o=>Object.keys(o).sort().join(','); const R={};
      R.roles=TRACKS.filter(t=>t.type!=='arp').map(t=>t.id+':'+trRole(t)).join(' ');
      fillStyleEnabled.linear=true; R.std=ks(generateFillOverride(8));
      const orig=trVoice; trVoice=t=>t.id==='lt'?'mr':t.id; // simuliert getauschten Sound: Maracas auf der LT-Zeile
      const o=generateFillOverride(8); R.swap=ks(o); R.cyChoke=!!o.cy.chokeSteps;
      const lt=TRACKS.find(t=>t.id==='lt'); R.rndRole=trRole(lt); trVoice=orig; return R; })()""")
    ok('Rollen: Standard-Zuordnung', r['roles']=='bd:kick sd:snare ch:hat lt:tom ht:tom rs:rim hc:clap oh:openhat cy:crash rd:ride cb:perc cl:perc mr:perc', r['roles'])
    ok('Fill: Standard-Zeilen wie bisher', r['std']=='bd,ch,cy,ht,lt,oh,rd,sd', r['std'])
    ok('Fill: getauschte LT-Zeile (Maracas) bleibt frei, HT übernimmt', r['swap']=='bd,ch,cy,ht,oh,rd,sd' and r['cyChoke'] and r['rndRole']=='perc', r)
    # Stimmen tauschen (#2 Stufe 2): Set-Editor, Liste nach Rolle, Klang/Name/Fill folgen der Stimme
    await pg.evaluate("openSetEditor()"); await pg.wait_for_timeout(300)
    await pg.click('#dsRows .ds-row:has-text("LOW TOM")'); await pg.wait_for_timeout(300)
    c=await pg.evaluate("(()=>{const c=document.getElementById('dsChips'), b=c.querySelector('button'); return {on:c.querySelector('.on').textContent, ch:c.getBoundingClientRect().height, bh:b.getBoundingClientRect().height}})()")
    ok('Tauschen: Filter vorausgewählt = Rolle der Zeile (Tom)', c['on']=='Tom', c)
    ok('Tauschen: Filter-Pills nicht abgeschnitten', c['ch']>=c['bh'] and c['bh']>=38, c)
    await pg.click('#dsChips button:has-text("Perc")'); await pg.wait_for_timeout(150)
    await pg.click('#dsList .ds-it:has-text("Maracas") >> nth=0'); await pg.wait_for_timeout(300)
    r=await pg.evaluate("""(async()=>{ await initAudio(); const lt=TRACKS.find(t=>t.id==='lt'), R={};
      R.v=trVoice(lt); R.role=trRole(lt); R.ov=trUi(lt).ovLab.textContent; R.fill=Object.keys(generateFillOverride(8)).sort().join();
      let hit=''; const o=VOICE_FNS.mr, t=VOICE_FNS.lt; VOICE_FNS.mr=(...a)=>{hit+='mr'}; VOICE_FNS.lt=(...a)=>{hit+='lt'};
      HIT.on=false; triggerTrack(lt, audioCtx.currentTime+0.05, VEL_NORMAL, 0); HIT.on=true; VOICE_FNS.mr=o; VOICE_FNS.lt=t; R.hit=hit; // ohne Vorrechen-Speicher (#101), sonst spielt ein gemerkter Schlag
      const d=collectPatternData('t','t'); R.saved=JSON.stringify(d.drumSet.voices.lt); return R; })()""")
    ok('Tauschen: LT spielt Maracas (Klang, Rolle, Name)', r['v']=='mr' and r['role']=='perc' and r['ov']=='MR' and r['hit']=='mr', r)
    ok('Tauschen: Fill lässt die getauschte Zeile aus', r['fill']=='bd,ch,cy,ht,oh,rd,sd', r['fill'])
    ok('Tauschen: wird mit dem Beat gespeichert', '"v":"mr"' in r['saved'] and '"t":"syn"' in r['saved'], r['saved'])
    await pg.click('#hmToast button'); await pg.wait_for_timeout(300)
    ok('Tauschen: Rückgängig stellt Original her', await pg.evaluate("trVoice(TRACKS.find(t=>t.id==='lt'))==='lt' && !drumSet.voices.lt && trUi(TRACKS.find(t=>t.id==='lt')).ovLab.textContent==='LT'"))
    await pg.screenshot(path=OUT+'/ds_tauschen.png'); await fz(pg,'Set-Editor')
    # Latin-Perc (#60): Conga mit Spielweise Gedämpft spielt die eigene Aufnahme. Set-Editor zeigt nur die Zeilen der gewählten Drum-Spur (#68)
    ok('Set-Editor DRUMS: nur Drum-Zeilen', await pg.evaluate("[...document.querySelectorAll('#dsRows .ds-row b')].length===8 && document.getElementById('dsTitle').textContent==='Drum-Set bearbeiten'"))
    await pg.click('#dsShX'); await pg.click('#dsCloseBtn'); await pg.wait_for_timeout(200)
    await pg.evaluate("setPatternGroup('perc',true); openSetEditor()"); await pg.wait_for_timeout(300)
    ok('Set-Editor PERC: nur Perc-Zeilen', await pg.evaluate("[...document.querySelectorAll('#dsRows .ds-row b')].length===5 && document.getElementById('dsTitle').textContent==='Perc-Kit bearbeiten'"))
    await pg.click('#dsRows .ds-row:has-text("CLAVES")'); await pg.wait_for_timeout(300)
    names=await pg.evaluate("[...document.querySelectorAll('#dsList .ds-it .grow')].map(e=>e.firstChild.textContent)")
    ok('Latin: Perc-Liste zeigt Conga, Tumba, Bongos, Timbales, Schellenkranz', all(n in names for n in ['CONGA','TUMBA','BONGO HOCH','BONGO TIEF','TIMBAL HOCH','TIMBAL TIEF','SCHELLENKRANZ']), names)
    await pg.click('#dsList .ds-it:has-text("CONGA")'); await pg.wait_for_timeout(300)
    r=await pg.evaluate("""(async()=>{ await initAudio(); await smpLoad('latin'); const cl=TRACKS.find(t=>t.id==='cl'); let got=null; const o=smpPlay;
      smpPlay=(k,tr,t,v,c,vid)=>{ got=k+':'+vid; return o(k,tr,t,v,c,vid); }; triggerTrack(cl, audioCtx.currentTime+0.05, VEL_NORMAL, 1); smpPlay=o;
      return {got, ov:trUi(cl).ovLab.textContent, art:(ART[trVoice(cl)]||[]).map(x=>x.n).join(','), st:smp.latin.state}; })()""")
    ok('Latin: Claves → Conga, Gedämpft = eigene Aufnahme', r['got']=='latin:cgm' and r['ov']=='CG' and r['art']=='Offen,Gedämpft' and r['st']=='ready', r)
    await pg.click('#hmToast button'); await pg.wait_for_timeout(200)
    await pg.click('#dsShX'); await pg.click('#dsCloseBtn'); await pg.wait_for_timeout(200)
    # Kit je Drum-Spur (#68, Mockup docs/mockups/issue-68.html A): PERC hat eigenes Kit, Drum-Wechsel lässt es stehen
    await pg.click('#lcdKitBtn'); await pg.wait_for_timeout(400)
    r=await pg.evaluate("""(()=>{ const vis=k=>KITS[k]._chip.offsetHeight>0, L=[...document.querySelectorAll('#kitPickerList .kit-chip')].filter(c=>c.offsetHeight>0);
      return {t:document.getElementById('kpTitle').textContent, latin:vis('latin'), s67:vis('s67'), first:L.sort((a,b)=>(+a.style.order||0)-(+b.style.order||0))[0].querySelector('.kn').textContent,
        pill:document.getElementById('lcdKitBtn').classList.contains('perc')}; })()""")
    ok('Perc-Kit: Titel, Latin oben, Kits ohne Perc-Stimmen fehlen', r['t']=='Perc-Kit' and r['latin'] and not r['s67'] and r['first']=='LATIN PERC' and r['pill'], r)
    await pg.evaluate("document.getElementById('kitPickerOverlay').scrollTop=0"); await pg.screenshot(path=OUT+'/perc_kit.png'); await fz(pg,'Perc-Kit')
    dk=await pg.evaluate("DRUM_TRACKS[0].kit")
    await pg.click('#kitPickerList .kit-chip:has-text("LATIN PERC")'); await pg.wait_for_timeout(400)
    r=await pg.evaluate("""(async()=>{ await initAudio(); await smpLoad('latin'); const T=id=>TRACKS.find(t=>t.id===id), rs=T('rs'); let got=null; const o=smpPlay;
      smpPlay=(k,tr,t,v,c,vid)=>{ got=k+':'+vid; return o(k,tr,t,v,c,vid); }; triggerTrack(rs, audioCtx.currentTime+0.05, VEL_NORMAL, 0);
      const bd=T('bd'); let gb=null; smpPlay=(k,tr,t,v,c,vid)=>{ gb=k; return false; }; triggerTrack(bd, audioCtx.currentTime+0.05, VEL_NORMAL, 0); smpPlay=o;
      return {kits:DRUM_TRACKS.map(d=>d.kit).join(), got, gb, hc:trUi(T('hc')).ovLab.textContent, cl:trUi(T('cl')).ovLab.textContent, lcd:document.getElementById('lcdKit').textContent}; })()""")
    ok('Perc-Kit Latin: RS spielt Timbal, HC Conga, CL bleibt Claves, Drums unverändert', r['kits']==dk+',latin' and r['got']=='latin:tih' and r['gb']!='latin' and r['hc']=='CG' and r['cl']=='CL' and r['lcd']=='LATIN', r)
    await pg.evaluate("setPatternGroup('drums',true)"); await pg.click('#lcdKitBtn'); await pg.wait_for_timeout(400)
    r=await pg.evaluate("({t:document.getElementById('kpTitle').textContent, latin:KITS.latin._chip.offsetHeight>0, s67:KITS.s67._chip.offsetHeight>0})")
    ok('Drum-Kit: Titel, ohne Latin', r['t']=='Drum-Kit' and not r['latin'] and r['s67'], r)
    await pg.click('#kitPickerList .kit-chip:has-text("FM-909")'); await pg.wait_for_timeout(300)
    kc=await pg.evaluate("kitConfirm.classList.contains('open') && kcText.textContent")
    ok('Drum-Wechsel fragt nur nach dem ungespeicherten Drum-Set', not kc or 'Drum-Set' in kc, kc)
    if kc: await pg.click('#kcDiscard'); await pg.wait_for_timeout(300)
    r=await pg.evaluate("""(()=>{ const d=collectPatternData('t','t'); return {kits:DRUM_TRACKS.map(x=>x.kit).join(), rs:trVoice(TRACKS.find(t=>t.id==='rs')), sk:JSON.stringify(d.kits), kid:d.kitId}; })()""")
    ok('Drum-Wechsel lässt Perc-Kit stehen, beide gespeichert', r['kits']=='fm909,latin' and r['rs']=='tih' and r['sk']=='{"drums":"fm909","perc":"latin"}' and r['kid']=='fm909', r)
    r=await pg.evaluate("""(()=>{ const d=collectPatternData('t','t'); delete d.kits; d.kitId='fm808'; delete d.drumSet.sets; applyPatternData(d);
      const R={kits:DRUM_TRACKS.map(x=>x.kit).join(), rs:trVoice(TRACKS.find(t=>t.id==='rs'))}; const n=collectPatternData('t','t'); n.kits={drums:'rock',perc:'rock'}; applyPatternData(n); return R; })()""")
    ok('Alter Beat (nur kitId): beide Spuren mit diesem Kit', r['kits']=='fm808,fm808' and r['rs']=='rs', r)
    r=await pg.evaluate("""(async()=>{ await dsPut({id:'t68',name:'Altes Set',savedAt:Date.now(),baseKitId:'rock',voices:{lt:{t:'syn',kitId:'rock',v:'mr'},cb:{t:'syn',kitId:'latin',v:'cgh'}}});
      const all=await dsAll(), a=all.find(s=>s.id==='t68'), p=all.find(s=>s.name==='Altes Set (Perc)');
      const R={a:a&&a.kind+':'+Object.keys(a.voices).join(), p:p&&p.kind+':'+Object.keys(p.voices).join()+':'+p.voices.cb.v, again:(await dsAll()).filter(s=>s.name==='Altes Set (Perc)').length};
      await dsDel('t68'); if(p) await dsDel(p.id); return R; })()""")
    ok('Alte Sets: einmal in Drum-Set + Perc-Kit aufgeteilt', r['a']=='drums:lt' and r['p']=='perc:cb:cgh' and r['again']==1, r)
    await pg.evaluate("setPatternGroup('perc',true)"); await pg.click('#lcdKitBtn'); await pg.wait_for_timeout(300)
    await pg.click('#kitOwnList .kit-chip.new'); await pg.wait_for_timeout(300)
    await pg.fill('#dsName','Test Perc 68'); await pg.click('#dsSave'); await pg.wait_for_timeout(300)
    await pg.click('#dsCloseBtn'); await pg.wait_for_timeout(100)
    await pg.evaluate("setPatternGroup('drums',true)"); await pg.click('#lcdKitBtn'); await pg.wait_for_timeout(400)
    r=await pg.evaluate("""(async()=>{ const s=(await dsAll()).find(x=>x.name==='Test Perc 68'); const inDrums=[...document.querySelectorAll('#kitOwnList .kn')].some(e=>e.textContent==='Test Perc 68');
      const R={kind:s&&s.kind, base:s&&s.baseKitId, inDrums, drumsSet:DRUM_TRACKS[0].set.name, percSet:DRUM_TRACKS[1].set.name}; if(s) await dsDel(s.id); return R; })()""")
    ok('Eigenes Perc-Kit: gehört zu PERC, nicht in der Drum-Liste', r['kind']=='perc' and r['base']=='rock' and not r['inDrums'] and r['drumsSet'] is None and r['percSet']=='Test Perc 68', r)
    await pg.click('#kitPickerList .kit-chip:has-text("ROCK KIT")'); await pg.wait_for_timeout(200)
    await pg.evaluate("setPatternGroup('perc',true); applyStandardKit('rock'); setPatternGroup('drums',true)")
    # Eigenes Set löschen (#63): benutzt → Abfrage mit Beat-Liste; unbenutzt → sofort, Rückgängig
    await pg.evaluate("""(async()=>{ await dsPut({id:'t63a',name:'Set Benutzt',savedAt:Date.now(),baseKitId:'rock',voices:{}}); await dsPut({id:'t63b',name:'Set Frei',savedAt:Date.now()-1,baseKitId:'rock',voices:{}});
      const d=collectPatternData('Beat mit Set','t63beat'); d.drumSet.setId='t63a'; d.drumSet.setName='Set Benutzt'; await savePatternToIndexedDB(d); })()""")
    await pg.click('#lcdKitBtn'); await pg.wait_for_timeout(400)
    await pg.click('#kitOwnList .kit-chip:has-text("Set Benutzt") .kib.d'); await pg.wait_for_timeout(400)
    r=await pg.evaluate("(()=>{const d=document.getElementById('kitDelConfirm'); return {open:d.classList.contains('open'), t:d.textContent}})()")
    ok('Set löschen: benutzt → Abfrage zeigt den Beat', r['open'] and 'Beat mit Set' in r['t'] and 'klingen weiter' in r['t'], r['t'][:120])
    await pg.screenshot(path=OUT+'/set_loeschen.png'); await fz(pg,'Set löschen')
    await pg.click('#kdNo'); await pg.wait_for_timeout(200)
    ok('Set löschen: Abbrechen behält das Set', await pg.evaluate("(async()=>(await dsAll()).some(s=>s.id==='t63a'))()"))
    await pg.click('#kitOwnList .kit-chip:has-text("Set Frei") .kib.d'); await pg.wait_for_timeout(400)
    r=await pg.evaluate("(async()=>({open:document.getElementById('kitDelConfirm').classList.contains('open'), gone:!(await dsAll()).some(s=>s.id==='t63b')}))()")
    ok('Set löschen: unbenutzt → ohne Abfrage gelöscht', not r['open'] and r['gone'], r)
    await pg.click('#hmToast button'); await pg.wait_for_timeout(400)
    ok('Set löschen: Rückgängig holt es zurück', await pg.evaluate("(async()=>(await dsAll()).some(s=>s.id==='t63b'))()"))
    await pg.click('#kitOwnList .kit-chip:has-text("Set Benutzt") .kib.d'); await pg.wait_for_timeout(400); await pg.click('#kdDel'); await pg.wait_for_timeout(300)
    ok('Set löschen: Bestätigen löscht', await pg.evaluate("(async()=>!(await dsAll()).some(s=>s.id==='t63a'))()"))
    await pg.evaluate("(async()=>{ await dsDel('t63b'); await deletePatternFromIndexedDB('t63beat'); })()"); await pg.click('#kitPickerCloseBtn'); await pg.wait_for_timeout(200)
    r=await pg.evaluate("""(()=>{ const isEl=v=>v instanceof Node || (Array.isArray(v) && v.some(x=>x instanceof Node)) || (v && v.dbReadout instanceof Node);
      const bad=[]; TRACKS.forEach(t=>Object.keys(t).forEach(k=>{ if(isEl(t[k])) bad.push(t.id+'.'+k); }));
      return {bad, ui:TRACKS.every(t=>trUi(t).ovRow instanceof Element && trUi(t).ovCells.length===16)}; })()""")
    ok('Spuren ohne DOM-Referenzen, Elemente in trUi (#66)', not r['bad'] and r['ui'], r)
    ok('Schrift überall ≥ 11 px (#19)', not fz.bad, fz.bad)
    r=await pg.evaluate("({dial:!!document.querySelector('.knob-dial'), mk:typeof makeKnob, rac:typeof renderArpControls})")
    ok('Keine Drehregler mehr, Klangregler nur als Slider (#18)', not r['dial'] and r['mk']=='undefined' and r['rac']=='undefined', r)
    # #32: Teilen per Link (ohne Server)
    await pg.click('#lcdPatternBtn'); await pg.wait_for_timeout(400)
    r=await pg.evaluate("""(()=>{ const bs=[...document.querySelectorAll('#pbBtns button')];
      return {ids:bs.map(b=>b.id).join(), col:bs.every(b=>getComputedStyle(b).flexDirection==='column'), row:new Set(bs.map(b=>Math.round(b.getBoundingClientRect().top))).size,
        fit:bs.every(b=>b.scrollWidth<=b.clientWidth+1), h:Math.min(...bs.map(b=>b.offsetHeight))}; })()""")
    ok('Teilen: Karte mit 4 Tasten in einer Reihe, Icon über Text, nichts abgeschnitten', r['ids']=='patternSaveBtn,patternCopyBtn,exportWavBtn,patternShareBtn' and r['col'] and r['row']==1 and r['fit'] and r['h']>=56, r)
    await pg.screenshot(path=OUT+'/teilen_karte.png')
    # #124: WAV-Kodierung 16/24/32F + Export-Fenster
    r=await pg.evaluate("""(async()=>{ const b=new AudioBuffer({length:4800,numberOfChannels:2,sampleRate:48000}); const d=b.getChannelData(0);
      for(let i=0;i<d.length;i++) d[i]=Math.sin(i/7)*1.5; b.getChannelData(1).fill(-0.25);
      const out={}; for(const f of [16,24,'f32']){ const ab=await audioBufferToWavBlob(b,f).arrayBuffer(), v=new DataView(ab);
        const x=await new OfflineAudioContext(2,10,48000).decodeAudioData(ab.slice(0)), c0=x.getChannelData(0), c1=x.getChannelData(1);
        let mx=0, e=0; for(let i=0;i<c0.length;i++){ mx=Math.max(mx,Math.abs(c0[i])); e=Math.max(e,Math.abs(c1[i]+0.25)); }
        out[f]={fmt:v.getUint16(20,true), bits:v.getUint16(34,true), len:x.length, mx:+mx.toFixed(4), e}; }
      const of=offerFileToViewer; let got=null; offerFileToViewer=async(n,bl)=>{ got={n, bits:new DataView(await bl.arrayBuffer()).getUint16(34,true)}; };
      localStorage.removeItem('mrm44_wavBits'); document.getElementById('exportWavBtn').click(); await new Promise(r=>setTimeout(r,200));
      const sh=document.getElementById('wavSheet'), opts=[...sh.querySelectorAll('[data-f]')].map(x=>x.dataset.f), pri=sh.querySelector('.pri').dataset.f, open=sh.classList.contains('open');
      sh.querySelector('[data-f="24"]').click(); for(let i=0;i<100 && !got;i++) await new Promise(r=>setTimeout(r,100));
      const closed=!sh.classList.contains('open'); document.getElementById('exportWavBtn').click(); await new Promise(r=>setTimeout(r,200));
      const pri2=sh.querySelector('.pri').dataset.f; closeSheets(); offerFileToViewer=of; localStorage.removeItem('mrm44_wavBits');
      return {out, opts:opts.join(), pri, open, closed, got, pri2, btn:document.getElementById('exportWavBtn').textContent.trim()}; })()""")
    o=r['out']
    ok('WAV 16/24 Bit: PCM, auf ±1 gekürzt, 32F: Float, Pegel über 0 dB bleiben (#124)',
       o['16']['fmt']==1 and o['16']['bits']==16 and o['24']['fmt']==1 and o['24']['bits']==24 and o['f32']['fmt']==3 and o['f32']['bits']==32
       and all(o[k]['len']==4800 for k in o) and o['16']['mx']<=1.0001 and o['24']['mx']<=1.0001 and o['f32']['mx']>1.4
       and o['24']['e']<1e-5 and o['f32']['e']==0 and o['16']['e']<1e-4, o)
    ok('WAV-Export: Fenster mit 16/24/32F, Standard 16, Wahl exportiert + gemerkt (#124)',
       r['open'] and r['opts']=='16,24,f32' and r['pri']=='16' and r['closed'] and r['got'] and r['got']['bits']==24 and r['got']['n'].endswith('-24bit.wav') and r['pri2']=='24' and r['btn']=='WAV', r)
    await pg.click('#patternShareBtn'); await pg.wait_for_timeout(500)
    r=await pg.evaluate("({open:document.getElementById('shSheet').classList.contains('open'), url:document.querySelector('#shSheet .sh-lnk span').textContent, t:document.getElementById('shSheet').textContent})")
    ok('Teilen: Sheet mit Link #b=z…', r['open'] and '#b=z' in r['url'] and 'Link kopieren' in r['t'], r['url'][:80])
    await pg.screenshot(path=OUT+'/teilen_sheet.png'); await fz(pg,'Teilen')
    link=r['url']
    r=await pg.evaluate("""(async()=>{ const d=collectPatternData('Rund',null); const h=await shareEncode('beat',d); const x=await shareDecode(h);
      delete d.id; delete d.savedAt; return {same:JSON.stringify(x.data)===JSON.stringify(d), kind:x.kind, len:h.length,
        song:(await shareDecode(await shareEncode('song', songCollect('S','q')))).kind, none:await shareDecode('#foo')}; })()""")
    ok('Teilen: Kodieren → Dekodieren verlustfrei, Song erkannt', r['same'] and r['kind']=='beat' and r['song']=='song' and r['none'] is None and r['len']<4000, r)
    await pg.evaluate("closeSheets()")
    # Empfänger: Link in neuer Seite öffnen
    pg2=await b.new_page(viewport={'width':390,'height':844}); e2=[]; pg2.on('pageerror',lambda e:e2.append(str(e)[:200]))
    await pg2.goto(URL.split('#')[0]+'#'+link.split('#',1)[1],wait_until='domcontentloaded'); await pg2.wait_for_timeout(2500)
    r=await pg2.evaluate("({open:document.getElementById('shSheet').classList.contains('open'), t:document.getElementById('shSheet').textContent, hash:location.hash})")
    ok('Teilen: Link öffnet „Geteilter Beat“, Adresse ohne #', r['open'] and 'Geteilter Beat' in r['t'] and 'BPM' in r['t'] and r['hash']=='', r)
    await pg2.screenshot(path=OUT+'/teilen_empfang.png')
    before=await pg2.evaluate("currentLoadedPatternName")
    await pg2.click('#shSheet .act:has-text("Laden")'); await pg2.wait_for_timeout(500)
    r=await pg2.evaluate("({n:currentLoadedPatternName, id:currentLoadedPatternId, open:document.getElementById('shSheet').classList.contains('open')})")
    ok('Teilen: Laden = Entwurf ohne id', r['id'] is None and not r['open'] and r['n'], r)
    await pg2.click('#hmToast button'); await pg2.wait_for_timeout(400)
    ok('Teilen: Rückgängig stellt vorherigen Beat her', await pg2.evaluate("currentLoadedPatternName")==before, before)
    n0=await pg2.evaluate("listPatternsFromIndexedDB().then(a=>a.length)")
    await pg2.evaluate("location.hash=%r" % ('#'+link.split('#',1)[1])); await pg2.wait_for_timeout(800)
    await pg2.click('#shSheet .act:has-text("In Beats speichern")'); await pg2.wait_for_timeout(500)
    ok('Teilen: In Beats speichern legt Beat an', await pg2.evaluate("listPatternsFromIndexedDB().then(a=>a.length)")==n0+1)
    await pg2.evaluate("location.hash='#b=zKAPUTT'"); await pg2.wait_for_timeout(600)
    r=await pg2.evaluate("({open:document.getElementById('shSheet').classList.contains('open'), t:document.querySelector('#hmToast span').textContent})")
    ok('Teilen: kaputter Link → Hinweis, kein Sheet', not r['open'] and 'ungültig' in r['t'], r)
    ok('Teilen: Empfänger ohne Fehler', not e2, e2); await pg2.close()
    # Rückstau nach Hintergrund (WhatsApp): Anzeige springt zum neuesten Step statt alle nachzuzeichnen
    r=await pg.evaluate("""(async()=>{ start(); await new Promise(r=>setTimeout(r,400)); const now=audioCtx.currentTime, n=3000;
      const old=scheduledSteps.slice(); scheduledSteps=[]; for(let i=0;i<n;i++) scheduledSteps.push({step:i%16,time:now-1+i*0.0003,isFill:false,abs:i});
      scheduledSteps.push(...old); const t0=performance.now(); await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
      const left=scheduledSteps.filter(e=>e.time<=audioCtx.currentTime-0.05).length, ms=performance.now()-t0; stop(); return {left, ms}; })()""")
    ok('Anzeige: Rückstau nach Hintergrund wird übersprungen (#32)', r['left']==0 and r['ms']<500, r)
    # App-Wechsel: im Hintergrund 2 s im Voraus planen, im Vordergrund wieder 0,12 s
    r=await pg.evaluate("""(async()=>{ start(); await new Promise(r=>setTimeout(r,300));
      const ahead=()=>nextNoteTime-audioCtx.currentTime, fg=ahead();
      Object.defineProperty(document,'hidden',{configurable:true,get:()=>true}); document.dispatchEvent(new Event('visibilitychange'));
      const bg=ahead(); await new Promise(r=>setTimeout(r,300)); const bg2=ahead();
      Object.defineProperty(document,'hidden',{configurable:true,get:()=>false}); document.dispatchEvent(new Event('visibilitychange'));
      const back=scheduleAheadTime, nn=nextNoteTime; stop(); const t=audioCtx.currentTime; await new Promise(r=>setTimeout(r,120));
      const muted=comp.gain.value, ge=gateEnd-t; delete document.hidden; start(); await new Promise(r=>setTimeout(r,100));
      const restart=nextNoteTime-audioCtx.currentTime; stop(); await new Promise(r=>setTimeout(r,2600)); const open=comp.gain.value;
      return {fg,bg,bg2,back,playing:isPlaying,muted,ge,restart,open}; })()""")
    ok('App-Wechsel: Hintergrund plant 2 s voraus, Vordergrund wieder knapp (#32)', r['fg']<0.3 and r['bg']>1.8 and r['bg2']>1.8 and r['back']==0.12 and not r['playing'], r)
    r2=await pg.evaluate("""(async()=>{ const b0=bpm; setBpm(60); start(); await new Promise(r=>setTimeout(r,700)); stop(); const g=comp.gain.value; setBpm(b0); return {g, ge:gateEnd}; })()""")
    ok('Normaler Stopp (auch langsam) blendet nicht aus', r2['g']==1, r2)
    ok('App-Wechsel: Stopp mit Rückstau blendet aus, Start wartet, danach wieder offen (#32)', r['muted']<0.01 and r['ge']>1.5 and r['restart']>1.2 and r['open']==1, r)
    # Audio-Wächter (#88/#89): Hänger im Scheduler → beim Stopp neuer AudioContext, alles wieder verkabelt
    r=await pg.evaluate("""(async()=>{ localStorage.removeItem('mrm44_audlog'); const c0=audioCtx, n0=AUD.n;
      start(); await new Promise(r=>setTimeout(r,300)); nextNoteTime-=0.8; await new Promise(r=>setTimeout(r,100));
      const bad=AUD.bad; stop(); await AUD.p; const c1=audioCtx;
      const tr=TRACKS.find(t=>t.type!=='arp'); triggerTrack(tr, audioCtx.currentTime+0.01, 1, 0);
      start(); let pk=0; const fd=new Float32Array(2048); for(let i=0;i<20;i++){ await new Promise(r=>setTimeout(r,50)); masterAnalyser.getFloatTimeDomainData(fd); for(const x of fd) pk=Math.max(pk,Math.abs(x)); }
      const play=isPlaying && nextNoteTime>audioCtx.currentTime; stop(); await new Promise(r=>setTimeout(r,200));
      const log=JSON.parse(localStorage.getItem('mrm44_audlog')||'[]').map(e=>e.ev);
      return {bad, neu:c1!==c0, old:c0.state, st:c1.state, n:AUD.n-n0, bus:!!tr.bus && tr.bus.context===c1, an:!!masterAnalyser && masterAnalyser.context===c1,
        mg:master.gain.value, mv:masterVol, play, pk, bad2:AUD.bad, log}; })()""")
    ok('Audio-Wächter: Hänger → beim Stopp neu aufgebaut, spielt weiter (#88)', r['bad']=='hang' and r['neu'] and r['old']=='closed' and r['st']=='running' and r['n']==1
       and r['bus'] and r['an'] and r['pk']>0.01 and abs(r['mg']-r['mv'])<1e-6 and r['play'] and r['bad2']=='' and r['log']==['hang','neu'], r)
    r=await pg.evaluate("""(async()=>{ const c0=audioCtx; audSample(); const l0=AUD.lat0; await audioCheck(); const same=audioCtx===c0;
      AUD.lat0=AUD.lat0||0.01; Object.defineProperty(audioCtx,'outputLatency',{configurable:true,get:()=>0.3}); await audioCheck();
      return {same, neu:audioCtx!==c0, old:c0.state, why:JSON.parse(localStorage.getItem('mrm44_audlog')).slice(-1)[0]}; })()""")
    ok('Audio-Wächter: gleiche Verzögerung → nichts, gewachsene → neu (#88)', r['same'] and r['neu'] and r['old']=='closed' and r['why'].get('why')=='lat', r)
    # #101: Hintergrund – 2 s Vorlauf nur rund um den Wechsel, danach knapp; Lücke im Takt -> wieder 2 s; Protokoll beim Zurückkommen
    r=await pg.evaluate("""async()=>{ await initAudio(); await audioCtx.resume(); localStorage.removeItem('mrm44_audlog'); start();
      await new Promise(r=>setTimeout(r,300)); transportBackground(true); const a0=scheduleAheadTime;
      await new Promise(r=>setTimeout(r,4600)); const a1=scheduleAheadTime;
      BG.last-=400; scheduler(); const a2=scheduleAheadTime;
      transportBackground(false); const a3=scheduleAheadTime; stop();
      const L=JSON.parse(localStorage.getItem('mrm44_audlog')||'[]'), e=L.filter(x=>x.ev==='bg').pop();
      return {a:[a0,a1,a2,a3], e}; }""")
    ok('Hintergrund: erst 2 s, nach ruhigem Lauf 0,4 s, bei Lücke wieder 2 s, vorn 0,12 s (#101)', r['a']==[2,0.4,2,0.12], r['a'])
    e=r['e'] or {}
    ok('Hintergrund: Protokoll mit Dauer, Lücke, Uhr, Aussetzern und Version', e.get('s')==5 and e.get('gap',0)>=400 and 'gang' in e and 'und' in e and e.get('v') not in (None,'?'), e)
    # #101: im Hintergrund Hall/Delay abhängen, wenn keine spielende Spur etwas hineinschickt; Synth-Schläge vorgerechnet
    r=await pg.evaluate("""async()=>{ await initAudio(); await audioCtx.resume(); const bd=TRACKS.find(t=>t.id==='bd'), r0=bd.reverbAmount;
      TRACKS.forEach(t=>{ if(t.type!=='arp'){ t.reverbAmount=0; t.delaySend=0; } }); start(); await new Promise(r=>setTimeout(r,300));
      transportBackground(true); await new Promise(r=>setTimeout(r,3800)); const a=Object.assign({},FXG.idle);
      bd.reverbAmount=0.3; BG.fx=0; scheduler(); const b=Object.assign({},FXG.idle);
      transportBackground(false); const c=Object.assign({},FXG.idle); stop(); bd.reverbAmount=r0;
      return {a,b,c,hits:HIT.c.size}; }""")
    ok('Hintergrund: Hall/Delay ab ohne Sends, Hall wieder dran sobald eine Spur sendet, vorn alles dran (#101)',
       r['a'].get('rev') and r['a'].get('dl') and not r['b'].get('rev') and r['b'].get('dl') and not r['c'].get('rev') and not r['c'].get('dl'), r)
    ok('Synth-Schläge werden beim Spielen vorgerechnet (#101)', r['hits']>=3, r['hits'])
    # #101: Hintergrund-Diagnose – 6 Stufen nacheinander, je Rückkehr protokolliert, danach alles wieder hörbar
    r=await pg.evaluate("""async()=>{ localStorage.setItem('mrm44_diag','0'); localStorage.removeItem('mrm44_audlog'); diagPanel();
      await initAudio(); await audioCtx.resume(); start(); await new Promise(r=>setTimeout(r,500)); const box=!!document.getElementById('diagBox');
      for(let i=0;i<7;i++){ transportBackground(true); await new Promise(r=>setTimeout(r,250)); transportBackground(false); }
      stop(); await new Promise(r=>setTimeout(r,2700)); const bd=TRACKS.find(t=>t.id==='bd'), mu=bd.muted, so=TRACKS.map(t=>t.solo); TRACKS.forEach(t=>t.solo=false); bd.muted=false;
      triggerTrack(bd, audioCtx.currentTime+0.05, 1, 0); const a=new Float32Array(2048); let m=0;
      for(let i=0;i<12;i++){ await new Promise(r=>setTimeout(r,50)); masterAnalyser.getFloatTimeDomainData(a); for(const v of a) m=Math.max(m,Math.abs(v)); }
      bd.muted=mu; TRACKS.forEach((t,i)=>t.solo=so[i]); const L=JSON.parse(localStorage.getItem('mrm44_audlog')).filter(e=>e.ev==='bg').map(e=>e.diag);
      localStorage.removeItem('mrm44_diag'); diagPanel(); return {box, L, m, gone:!document.getElementById('diagBox')}; }""")
    ok('Hintergrund-Diagnose: 7 Stufen protokolliert, danach wieder hörbar, Leiste weg nach Beenden (#101)',
       r['box'] and r['L']==['normal','stumm','hall','raum','master','fx','wl'] and r['m']>0.05 and r['gone'], r)
    ok('Keine Fehler', not errs, errs)
    await b.close()
  print(sum(r.startswith('PASS') for r in res),'/',len(res))
  sys.exit(0 if all(r.startswith('PASS') for r in res) else 1)
asyncio.run(main())
