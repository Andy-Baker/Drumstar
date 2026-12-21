# Drumstar-Test (Playwright, headless): Pad-Sets (#117) – erster Start legt „MEINE PADS“ an, Set-Zeile + Punkt bei Änderung,
# Speichern, Als neues Set, Wechsel ersetzt alle 12 Pads + Delay, Abfrage beim Wechseln (Abbrechen/Verwerfen/Speichern),
# Neues leeres Set, Umbenennen, Kopie, Löschen mit Rückgängig, fehlende Samples, Neuladen merkt Set + „geändert“,
# beatAll ohne Pad-Sets, Backup-Art „pad“, „benutzt: Pad-Set …“.
import asyncio, sys
from playwright.async_api import async_playwright
URL=sys.argv[1] if len(sys.argv)>1 else 'http://localhost:8768/index.html'; OUT=sys.argv[2] if len(sys.argv)>2 else '.'; res=[]
def ok(n,c,x=''): res.append(('PASS ' if c else 'FAIL ')+n+(' '+str(x) if x else '')); print(res[-1],flush=True)
MK="""async (ids)=>{ await Promise.resolve(initAudio());
  for(const [i,id] of ids.entries()){ const b=new AudioBuffer({length:4410+i*441, numberOfChannels:1, sampleRate:44100}), d=b.getChannelData(0);
    for(let k=0;k<d.length;k++) d[k]=Math.sin(k*0.05*(i+1))*0.5*(1-k/d.length);
    await saveSampleLibraryEntry({id, name:'TON '+(i+1), blob:audioBufferToWavBlob(b), offsetStart:0, offsetEnd:null, savedAt:Date.now()+i}); }
  return true; }"""
ST="({name:$id('psName').textContent, dirty:$id('psBtn').classList.contains('unsaved'), save:!$id('psSave').disabled, ids:padSampleId.slice(), delay:padDelayAmount, cur:PADSET.id, n:PS_LIST.length})"
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(args=['--autoplay-policy=no-user-gesture-required'])
    ctx=await b.new_context(viewport={'width':360,'height':780},device_scale_factor=2)
    pg=await ctx.new_page(); errs=[]
    pg.on('pageerror',lambda e:errs.append(str(e)[:200]))
    await pg.goto(URL,wait_until='domcontentloaded'); await pg.wait_for_timeout(1800)
    # Vorbereitung: Samples + alte Belegung (Pads 1 und 3), noch kein Pad-Set → wie ein Nutzer vor v165
    await pg.evaluate(MK, ['t1','t2','t3','t4'])
    await pg.evaluate("localStorage.setItem('mrm44_padSampleIds', JSON.stringify(['t1',null,'t3'])); localStorage.removeItem('mrm44_padSet'); localStorage.setItem('mrm44_padDelay','0.25'); 1")
    await pg.reload(wait_until='domcontentloaded'); await pg.wait_for_function("!psBusy && padSamples[0].buffer && padSamples[2].buffer", timeout=8000)
    s=await pg.evaluate(ST)
    ok('Erster Start: Set „MEINE PADS“ aus der Belegung', s['name']=='MEINE PADS' and s['n']==1 and not s['dirty'] and not s['save'], s)
    ok('Delay gemerkt (25 %)', abs(s['delay']-0.25)<1e-6 and await pg.evaluate("$id('padDelayV').textContent==='25%'"))
    await pg.evaluate("switchTab('pads')"); await pg.wait_for_timeout(300)
    ok('Pad zeigt Sample-Namen', await pg.evaluate("padEls[0].stat.textContent==='TON 1'"), await pg.evaluate("padEls[0].stat.textContent"))
    ok('Set-Zeile sichtbar', await pg.is_visible('#psBtn') and await pg.is_visible('#psSave'))
    await pg.screenshot(path=f'{OUT}/padsets-pads.png')
    # Ändern → Punkt
    await pg.evaluate("loadSampleLibraryEntry('t2').then(e=>applySampleToPad(1,e))"); await pg.wait_for_timeout(300)
    s=await pg.evaluate(ST); ok('Pad belegt → geändert (Punkt, Speichern aktiv)', s['dirty'] and s['save'], s)
    await pg.click('#psSave'); await pg.wait_for_timeout(300)
    s=await pg.evaluate(ST); saved=await pg.evaluate("psCur().pads.slice(0,3)")
    ok('Speichern: Set enthält Pad 2, nicht mehr geändert', saved==['t1','t2','t3'] and not s['dirty'], [saved,s])
    # Delay ändern → geändert
    await pg.evaluate("padDelaySet(0.5)"); ok('Delay ändern → geändert', (await pg.evaluate(ST))['dirty'])
    # Als neues Set über das Fenster
    await pg.click('#psBtn'); await pg.wait_for_timeout(300)
    ok('Fenster Pad-Set offen, Tab-Leiste weg', await pg.evaluate("$id('psOverlay').classList.contains('open') && bottomTabBar.classList.contains('overlay-hidden')"))
    ok('Hinweis „Geändert“ mit Speichern + Als neues Set', await pg.evaluate("!$id('psChg').hidden && !!$id('psCs') && !!$id('psCa')"))
    await pg.screenshot(path=f'{OUT}/padsets-fenster.png')
    await pg.click('#psCa'); await pg.wait_for_timeout(300)
    await pg.fill('#rhName','live'); await pg.click('#rhGo'); await pg.wait_for_timeout(400)
    s=await pg.evaluate(ST); ok('Als neues Set „LIVE“ geladen', s['name']=='LIVE' and s['n']==2 and not s['dirty'], s)
    ok('Erstes Set unverändert (Delay 25 %)', await pg.evaluate("Math.abs(PS_LIST.find(x=>x.name==='MEINE PADS').delay-0.25)<1e-6"))
    # LIVE ändern, dann auf MEINE PADS wechseln → Abfrage
    await pg.evaluate("padClear(0); loadSampleLibraryEntry('t4').then(e=>applySampleToPad(5,e))"); await pg.wait_for_timeout(300)
    if not await pg.evaluate("$id('psOverlay').classList.contains('open')"): await pg.click('#psBtn'); await pg.wait_for_timeout(300)
    rows=pg.locator('#psList .kit-chip:not(.new)')
    ok('Liste: 2 Sets mit Mini-Raster', await rows.count()==2 and await pg.evaluate("$id('psList').querySelectorAll('.ps-mini i').length===24"))
    await rows.nth(0).click(); await pg.wait_for_timeout(300)
    ok('Wechsel mit Änderungen → Abfrage', await pg.evaluate("$id('psConfirm').classList.contains('open') && $id('psCfT').textContent.includes('LIVE')"))
    await pg.screenshot(path=f'{OUT}/padsets-abfrage.png')
    await pg.click('#psCfC'); await pg.wait_for_timeout(200)
    ok('Abbrechen: nichts gewechselt', (await pg.evaluate(ST))['name']=='LIVE')
    await rows.nth(0).click(); await pg.wait_for_timeout(200); await pg.click('#psCfD'); await pg.wait_for_timeout(900)
    s=await pg.evaluate(ST)
    ok('Verwerfen: MEINE PADS geladen, alle 12 Pads ersetzt, Delay 25 %', s['name']=='MEINE PADS' and s['ids'][:6]==['t1','t2','t3',None,None,None] and abs(s['delay']-0.25)<1e-6 and not s['dirty'], s)
    ok('LIVE behält gespeicherten Stand', await pg.evaluate("JSON.stringify(PS_LIST.find(x=>x.name==='LIVE').pads.slice(0,6))")=='["t1","t2","t3",null,null,null]')
    ok('Wechsel schließt das Fenster', not await pg.evaluate("$id('psOverlay').classList.contains('open')"))
    # Abfrage → Speichern
    await pg.evaluate("loadSampleLibraryEntry('t4').then(e=>applySampleToPad(11,e))"); await pg.wait_for_timeout(300)
    await pg.click('#psBtn'); await pg.wait_for_timeout(300); await rows.nth(1).click(); await pg.wait_for_timeout(200); await pg.click('#psCfS'); await pg.wait_for_timeout(900)
    ok('Speichern in der Abfrage: Änderung im alten Set, LIVE geladen', await pg.evaluate("PS_LIST.find(x=>x.name==='MEINE PADS').pads[11]==='t4' && PADSET.name==='LIVE' && padSampleId[11]===null && Math.abs(padDelayAmount-0.5)<1e-6"))
    # Umbenennen, Kopie
    await pg.click('#psBtn'); await pg.wait_for_timeout(300)
    await rows.nth(1).locator('[data-a=ren]').click(); await pg.wait_for_timeout(300); await pg.fill('#rhName','bühne'); await pg.click('#rhGo'); await pg.wait_for_timeout(400)
    ok('Umbenennen: geladenes Set heißt BÜHNE', await pg.evaluate("PADSET.name==='BÜHNE' && $id('psName').textContent==='BÜHNE' && PS_LIST.some(x=>x.name==='BÜHNE')"))
    await rows.nth(1).locator('[data-a=dup]').click(); await pg.wait_for_timeout(400)
    ok('Kopie angelegt', await pg.evaluate("PS_LIST.length===3 && PS_LIST.some(x=>x.name==='BÜHNE KOPIE')"))
    # Löschen geladenes Set + Rückgängig
    await rows.nth(1).locator('[data-a=del]').click(); await pg.wait_for_timeout(400)
    s=await pg.evaluate(ST); ok('Löschen: Set weg, Pads bleiben, gilt als geändert', s['n']==2 and s['cur'] is None and s['dirty'] and s['ids'][1]=='t2', s)
    await pg.evaluate("document.querySelector('#hmToast button, .hm-toast button, #toast button')?.click()"); await pg.wait_for_timeout(400)
    s=await pg.evaluate(ST); ok('Rückgängig: Set wieder da und geladen', s['n']==3 and s['cur'] is not None and not s['dirty'], s)
    # Neues leeres Set
    await pg.click('#psList .kit-chip.new'); await pg.wait_for_timeout(500)
    s=await pg.evaluate(ST); ok('Neues leeres Set: alle Pads leer, Delay 0, nicht geändert', s['name']=='NEUES SET' and not any(s['ids']) and s['delay']==0 and not s['dirty'] and s['cur'] is None, s)
    await pg.evaluate("loadSampleLibraryEntry('t3').then(e=>applySampleToPad(0,e))"); await pg.wait_for_timeout(300)
    await pg.click('#psSave'); await pg.wait_for_timeout(300)
    ok('Speichern ohne Set fragt nach Namen', await pg.evaluate("$id('rhName') && $id('rhName').offsetParent!==null"))
    await pg.click('#rhGo'); await pg.wait_for_timeout(400)
    s=await pg.evaluate(ST); ok('Neues Set gespeichert (SET 1)', s['name']=='SET 1' and s['n']==4 and not s['dirty'], s)
    # benutzt in Pad-Sets
    ok('„benutzt“ nennt Pad-Sets', await pg.evaluate("msUsedOn('t2').some(x=>x.startsWith('Pad-Set'))"), await pg.evaluate("msUsedOn('t2')"))
    # fehlendes Sample
    await pg.evaluate("deleteSampleLibraryEntry('t1')"); await pg.wait_for_timeout(200)
    await pg.evaluate("psLoad(PS_LIST.find(x=>x.name==='MEINE PADS'))"); await pg.wait_for_timeout(900)
    ok('Fehlendes Sample → Pad leer, Rest geladen', await pg.evaluate("padSampleId[0]===null && padSampleId[1]==='t2' && padSampleId[11]==='t4'"))
    # Neuladen: Set + „geändert“ bleiben
    await pg.evaluate("loadSampleLibraryEntry('t3').then(e=>applySampleToPad(7,e))"); await pg.wait_for_timeout(300)
    await pg.reload(wait_until='domcontentloaded'); await pg.wait_for_function("!psBusy && padSamples[7].buffer", timeout=8000)
    s=await pg.evaluate(ST); ok('Neuladen: Set geladen + geändert', s['name']=='MEINE PADS' and s['dirty'] and s['ids'][7]=='t3', s)
    # Beats-Liste + Backup
    ok('beatAll ohne Pad-Sets', await pg.evaluate("beatAll().then(a=>!a.some(x=>x.kind==='pad'))"))
    ok('Backup sammelt Pad-Sets', await pg.evaluate("bkCollect().then(c=>c.pad.length===4 && !c.beats.some(x=>x.kind==='pad'))"))
    ok('Backup-Kategorie Pad-Sets', await pg.evaluate("BK_CAT.some(c=>c[0]==='pad')"))
    # Werk-Sets (#118)
    await pg.evaluate("switchTab('pads')"); await pg.click('#psBtn'); await pg.wait_for_timeout(300)
    ok('Werk-Sets: 6 Einträge', await pg.evaluate("$id('psWerk').querySelectorAll('.kit-chip').length===6"), await pg.evaluate("[...$id('psWerk').querySelectorAll('.kn')].map(e=>e.textContent)"))
    await pg.screenshot(path=f'{OUT}/padsets-werk.png')
    await pg.locator('#psWerk .kit-chip').nth(0).click(); await pg.wait_for_timeout(300)
    if await pg.evaluate("$id('psConfirm').classList.contains('open')"): await pg.click('#psCfD')
    await pg.wait_for_function("PADSET.id==='w-ss' && !psBusy && padSamples.every(p=>p.buffer)", timeout=15000)
    s=await pg.evaluate(ST+".name")
    ok('SOUNDSYSTEM geladen: 12 Pads, Delay 30 %, nicht geändert', await pg.evaluate("padSampleId.every(x=>x && x.startsWith('werk:ss/')) && padSamples.every(p=>p.buffer) && Math.abs(padDelayAmount-0.3)<1e-6 && !psDirty()"), s)
    ok('Sirene = Schleife mit Loop-Punkten', await pg.evaluate("padSamples[0].mode==='loop' && padSamples[0].loopEnd>padSamples[0].loopStart && padEls[0].stat.textContent==='SIRENE'"))
    ok('Einmal-Klang: Vorlauf ≤ 60 ms übersprungen', await pg.evaluate("padSamples[4].mode==='oneshot' && padSamples[4].offset<0.061"))
    await pg.screenshot(path=f'{OUT}/padsets-soundsystem.png')
    await pg.evaluate("padClear(3)"); await pg.wait_for_timeout(200)
    ok('Werk-Set geändert → Speichern legt neues Set an', await pg.evaluate("psDirty() && !psOwn()"))
    await pg.click('#psSave'); await pg.wait_for_timeout(300); await pg.click('#rhGo'); await pg.wait_for_timeout(500)
    ok('Neues eigenes Set aus Werk-Set, Werk-Set unverändert', await pg.evaluate("psOwn() && PADSET.name==='SOUNDSYSTEM (2)' && PS_WERK[0].pads[3]==='werk:ss/04' && psOwn().pads[3]===null"), await pg.evaluate("PADSET.name"))
    for k in ['ri','rg','tx','fk','bb']:
      await pg.evaluate(f"psLoad(PS_WERK.find(s=>s.id==='w-{k}'))")
      await pg.wait_for_function(f"PADSET.id==='w-{k}' && padSamples.every(p=>p.buffer) && !psBusy", timeout=15000)
    ok('Alle Werk-Sets laden ohne fehlende Samples', await pg.evaluate("padSampleId.every(x=>x && x.startsWith('werk:bb/')) && padSamples[0].mode==='loop' && padSamples[1].mode==='oneshot'"))
    ok('Keine JS-Fehler', not errs, errs[:3])
    await b.close()
  fails=[r for r in res if r.startswith('FAIL')]
  print(f'\n{len(res)-len(fails)}/{len(res)} bestanden'); sys.exit(1 if fails else 0)
asyncio.run(main())
