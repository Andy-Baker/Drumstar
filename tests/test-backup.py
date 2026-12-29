# Drumstar-Test (Playwright, headless): Backup (#95) – alles sichern, Speicher leeren, wiederherstellen, nichts doppelt.
# Start über tests/run.py. Direkt: python3 test-backup.py URL AUSGABEORDNER
import asyncio, sys, json, zipfile, io
from playwright.async_api import async_playwright
URL=sys.argv[1] if len(sys.argv)>1 else 'http://localhost:8768/index.html'; OUT=sys.argv[2] if len(sys.argv)>2 else '.'; res=[]
def ok(n,c,x=''): res.append(('PASS ' if c else 'FAIL ')+n+(' '+str(x) if x else '')); print(res[-1],flush=True)

COUNT="""(async()=>{ const A=await bkCollect(); const o={}; for(const k of ['patterns','songs','samples','drumsets','rh','hm','pad','beats']) o[k]=A[k].length; return o; })()"""
SEED="""(async()=>{
  const sr=44100, b=new AudioBuffer({length:sr/4, numberOfChannels:1, sampleRate:sr}), d=b.getChannelData(0);
  for(let i=0;i<d.length;i++) d[i]=Math.sin(i*2*Math.PI*220/sr)*0.5;
  const e={id:'p_bktest1', name:'Backup-Test', blob:audioBufferToWavBlob(b), offsetStart:0, offsetEnd:null, savedAt:Date.now(), playMode:'oneshot', root:57, cuts:[0.1]};
  await saveSampleLibraryEntry(e);
  await dsPut({id:'p_bkset', kind:'drums', name:'Backup-Set', savedAt:Date.now(), voices:{bd:{t:'smp', sampleId:'p_bktest1'}}});
  await beatPut({id:'p_bkrh', kind:'rh', voice:'bd', name:'Backup-Rhythmus', v:[1,0,0,0], a:[0,0,0,0], savedAt:Date.now()});
  await beatPut({id:'p_bkhm', kind:'hm', name:'Backup-Folge', scale:'major', seq:{span:16,c:[{s:0,l:16,o:0,t:''}]}, savedAt:Date.now()});
  await beatPut({id:'p_bkbeat', group:'drums', name:'Backup-Spurbeat', tracks:[], savedAt:Date.now()});
  await songPut({id:'p_bksong', kind:'song', name:'Backup-Song', tracks:[], arrangement:{}, savedAt:Date.now()});
  await applySampleToPad(0, e);
  return true; })()"""
WIPE="""(async()=>{ const db=await idbOpen();
  for(const s of [IDB_PATTERNS, IDB_SONGS, IDB_SAMPLES, IDB_DRUMSETS, IDB_BEATS]) await new Promise(r=>{ const tx=db.transaction(s,'readwrite'); tx.objectStore(s).clear(); tx.oncomplete=r; });
  localStorage.removeItem('mrm44_inv'); localStorage.removeItem('mrm44_padSampleIds'); localStorage.setItem('mrm44_lastPatternId',''); db.close(); return true; })()"""

async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(args=['--autoplay-policy=no-user-gesture-required']); pg=await b.new_page(viewport={'width':390,'height':844},accept_downloads=True); errs=[]
    pg.on('pageerror',lambda e:errs.append(str(e)[:200]))
    await pg.goto(URL,wait_until='domcontentloaded'); await pg.wait_for_timeout(1800)
    await pg.evaluate(SEED); await pg.wait_for_timeout(300)
    c0=await pg.evaluate(COUNT)
    ok('Testdaten angelegt', c0['samples']>=1 and c0['drumsets']>=1 and c0['rh']>=1 and c0['hm']>=1 and c0['beats']>=1 and c0['songs']>=1 and c0['patterns']>=1, c0)
    await pg.click('#lcdPatternBtn'); await pg.wait_for_timeout(400)
    r=await pg.evaluate("(()=>{ const t=document.getElementById('pbTop'), bs=[...t.querySelectorAll('button')]; return {ids:bs.map(b=>b.id).join(), top:new Set(bs.map(b=>Math.round(b.getBoundingClientRect().top))).size, right:Math.max(...bs.map(b=>b.getBoundingClientRect().right))}; })()")
    ok('Beats: Kachel Backup in der Leiste oben, eine Reihe, passt', r['ids']=='pbNewBtn,patternImportBtn,patternExportAllBtn,pbBackupBtn' and r['top']==1 and r['right']<=390, r)
    await pg.click('#pbBackupBtn'); await pg.wait_for_timeout(500)
    ok('Backup-Sheet offen', await pg.evaluate("document.getElementById('bkSheet').classList.contains('open')"))
    inv=await pg.evaluate("[...document.querySelectorAll('#bkBody .bk-inv b')].map(b=>+b.textContent)")
    ok('Bestand zeigt alle Arten', inv==[c0[k] for k in ['patterns','songs','samples','drumsets','rh','hm','pad','beats']], inv)
    ok('Noch kein Backup', 'Noch kein Backup' in await pg.text_content('#bkBody .bk-last'))
    await pg.screenshot(path=OUT+'/backup_home.png')
    await pg.click('#bkFileBox summary')
    async with pg.expect_download() as dl:
      await pg.click('#bkSave')
    d=await dl.value; path=OUT+'/backup.zip'; await d.save_as(path)
    await pg.wait_for_timeout(300)
    ok('Dateiname', d.suggested_filename.startswith('drumstar-backup-') and d.suggested_filename.endswith('.zip'), d.suggested_filename)
    await pg.screenshot(path=OUT+'/backup_saved.png')
    z=zipfile.ZipFile(path); bad=z.testzip(); M=json.loads(z.read('backup.json'))
    ok('ZIP gültig (Prüfsummen)', bad is None, bad)
    sm=[s for s in M['samples'] if s['id']=='p_bktest1']
    ok('backup.json: alle Arten + Pads', len(M['patterns'])==c0['patterns'] and len(M['songs'])==c0['songs'] and len(M['drumsets'])==c0['drumsets'] and len(M['beats'])==c0['rh']+c0['hm']+c0['beats'] and M['pads'][0]=='p_bktest1', M['pads'][:2])
    ok('Sample mit Metadaten + Audio', sm and sm[0].get('root')==57 and sm[0].get('cuts')==[0.1] and z.read(sm[0]['file'])[:4]==b'RIFF', sm and sm[0].get('file'))
    # Speicher leeren, neu laden
    await pg.evaluate(WIPE); await pg.reload(wait_until='domcontentloaded'); await pg.wait_for_timeout(1800)
    await pg.evaluate(WIPE); await pg.reload(wait_until='domcontentloaded'); await pg.wait_for_timeout(1800) # Start legt Standard-Beats an: noch mal leeren
    c1=await pg.evaluate(COUNT); ok('Speicher leer', c1['samples']==0 and c1['songs']==0 and c1['drumsets']==0, c1)
    await pg.click('#lcdPatternBtn'); await pg.wait_for_timeout(300); await pg.click('#pbBackupBtn'); await pg.wait_for_timeout(300)
    await pg.set_input_files('#bkFile', path); await pg.wait_for_timeout(800)
    rows=await pg.evaluate("[...document.querySelectorAll('#bkBody .bk-tbl div:not(.h)')].map(d=>d.textContent)")
    ok('Vorschau: alles neu (Standard-Beats schon da)', len(rows)==7 and rows[0]=='Beats–'+str(c0['patterns']) and all('+1' in x for x in rows[1:]), rows)
    await pg.screenshot(path=OUT+'/backup_preview.png')
    await pg.click('#bkGo'); await pg.wait_for_timeout(1200)
    c2=await pg.evaluate(COUNT); ok('Alles wiederhergestellt', c2==c0, (c2,c0))
    ok('Sheet zu, Meldung', not await pg.evaluate("document.getElementById('bkSheet').classList.contains('open')") and 'wiederhergestellt' in await pg.text_content('#hmToast span'), await pg.text_content('#hmToast span'))
    r=await pg.evaluate("(async()=>{ const e=await loadSampleLibraryEntry('p_bktest1'); return {pad:padSampleId[0], buf:!!padSamples[0].buffer, root:e&&e.root, blob:e&&e.blob instanceof Blob&&e.blob.size>1000, ls:JSON.parse(localStorage.getItem('mrm44_padSampleIds')||'[]')[0]}; })()")
    ok('Sample mit id, Pad 1 wieder belegt', r['pad']=='p_bktest1' and r['buf'] and r['root']==57 and r['blob'] and r['ls']=='p_bktest1', r)
    # Zweites Mal: nichts doppelt, Übernehmen aus (Beats-Fenster bleibt offen)
    ok('Beats-Fenster bleibt offen', await pg.evaluate("document.getElementById('patternsOverlay').classList.contains('open')"))
    await pg.click('#pbBackupBtn'); await pg.wait_for_timeout(300)
    ok('Nach Wiederherstellen: Hinweis „Letztes Backup“', 'Letztes Backup' in await pg.text_content('#bkBody .bk-last'))
    await pg.set_input_files('#bkFile', path); await pg.wait_for_timeout(800)
    rows=await pg.evaluate("[...document.querySelectorAll('#bkBody .bk-tbl em')].map(d=>d.textContent)")
    ok('Zweites Mal: nichts neu, Übernehmen aus', all(x=='–' for x in rows) and await pg.evaluate("document.getElementById('bkGo').disabled"), rows)
    # Gleicher Name, anderer Inhalt → „(2)“
    await pg.evaluate("(async()=>{ const s=(await songAll()).find(x=>x.name==='Backup-Song'); s.bpm=99; await songPut(s); })()")
    await pg.click('#bkNo'); await pg.wait_for_timeout(200); await pg.set_input_files('#bkFile', path); await pg.wait_for_timeout(800)
    await pg.click('#bkGo'); await pg.wait_for_timeout(800)
    names=await pg.evaluate("songAll().then(a=>a.map(s=>s.name).sort())")
    ok('Geänderter Song bleibt, Backup-Stand als „(2)“', names==['Backup-Song','Backup-Song (2)'], names)
    # Kaputte Datei
    await pg.click('#pbBackupBtn'); await pg.wait_for_timeout(300)
    await pg.set_input_files('#bkFile', files=[{'name':'x.zip','mimeType':'application/zip','buffer':b'kein zip'}]); await pg.wait_for_timeout(500)
    ok('Kaputte Datei: Meldung', 'kein gültiges' in (await pg.text_content('#bkBody')))
    ok('Keine JS-Fehler', not errs, errs)
    # --- Dauerhafter Speicher: Anfrage beim Start, nach Ablehnung beim Speichern erneut, nach Zusage nicht mehr
    c2=await b.new_context(); await c2.add_init_script("""window.__ps={n:0, ans:false};
      Object.defineProperty(navigator,'storage',{value:{persisted:async()=>false, persist:async()=>{ __ps.n++; return __ps.ans; }}});""")
    p2=await c2.new_page(); p2.on('pageerror',lambda e:errs.append(str(e)[:200]))
    await p2.goto(URL,wait_until='domcontentloaded'); await p2.wait_for_timeout(1800)
    n0=await p2.evaluate("__ps.n"); ok('Speicherschutz beim Start angefragt', n0>=1, n0)
    SV="(async()=>{ const p=(await listPatternsFromIndexedDB())[0]; await savePatternToIndexedDB(p); await new Promise(r=>setTimeout(r,50)); return [__ps.n, storeSafe]; })()"
    await p2.evaluate("__ps.ans=true"); r=await p2.evaluate(SV); ok('Abgelehnt: beim Speichern erneut, dann zugesagt', r==[n0+1,True], r)
    r=await p2.evaluate(SV); ok('Zugesagt: keine weitere Anfrage', r==[n0+1,True], r)
    ok('Speicherschutz: keine Skriptfehler', not errs, errs[:3])
    # --- Verlust + Erinnerung (#125)
    demo=json.load(open(__import__('pathlib').Path(__file__).resolve().parent.parent/'default-beats.json',encoding='utf8'))['patterns']
    c3=await b.new_context(viewport={'width':360,'height':780},accept_downloads=True); q=await c3.new_page(); e3=[]; q.on('pageerror',lambda e:e3.append(str(e)[:200]))
    async def start(): await q.goto('about:blank'); await q.goto(URL,wait_until='domcontentloaded'); await q.wait_for_timeout(1800)
    KILL="(async()=>{ const db=await idbOpen(); for(const s of [IDB_PATTERNS, IDB_SONGS, IDB_SAMPLES, IDB_DRUMSETS, IDB_BEATS]) await new Promise(r=>{ const tx=db.transaction(s,'readwrite'); tx.objectStore(s).clear(); tx.oncomplete=r; }); })()"
    NEU="(async()=>{ const p=(await listPatternsFromIndexedDB())[0]; for(let i=0;i<%d;i++) await savePatternToIndexedDB(Object.assign({},p,{id:genId(),name:'Eigen '+i+' '+Date.now(),savedAt:Date.now()})); await new Promise(r=>setTimeout(r,700)); })()"
    N="listPatternsFromIndexedDB().then(a=>a.length)"; OPEN="document.getElementById('lossSheet').classList.contains('open')"
    REM="(()=>{ const b=document.getElementById('bkRem'); return [!b.hidden, b.querySelector('b span').textContent, document.getElementById('pbBackupBtn').classList.contains('due')]; })()"
    await start()
    ok('DEMO_LAST/DEMO_N passen zu default-beats.json', await q.evaluate("[DEMO_LAST,DEMO_N]")==[max(p['savedAt'] for p in demo),len(demo)])
    ok('Neues Gerät: Demo-Beats ohne Fenster', await q.evaluate(N)==len(demo) and not await q.evaluate(OPEN))
    await q.evaluate(KILL); await start(); ok('Nur Demo-Beats verloren: kein Fenster', await q.evaluate(N)==len(demo) and not await q.evaluate(OPEN))
    await q.evaluate(NEU%2); await q.click('#lcdPatternBtn'); await q.wait_for_timeout(400); r=await q.evaluate(REM); ok('2 ungesicherte: keine Erinnerung', r[0]==False and r[2]==False, r)
    await q.evaluate(NEU%1); await q.evaluate("refreshPatternList()"); await q.wait_for_timeout(300); r=await q.evaluate(REM); ok('3 ungesicherte: Zeile + Punkt', r==[True,'3 Beats ohne Backup',True], r)
    await q.screenshot(path=OUT+'/erinnerung.png')
    await q.click('#bkRemNo'); await q.evaluate("refreshPatternList()"); await q.wait_for_timeout(300); r=await q.evaluate(REM); ok('Später: Zeile weg, Punkt bleibt', r[0]==False and r[2]==True, r)
    await q.evaluate("localStorage.removeItem('mrm44_bkSnooze'); refreshPatternList()"); await q.wait_for_timeout(300); await q.click('#bkRemGo'); await q.wait_for_timeout(500)
    ok('Backup-Fenster zeigt Speicherschutz', await q.evaluate("!!document.querySelector('#bkBody .bk-safe')")); await q.screenshot(path=OUT+'/schutz.png')
    await q.click('#bkFileBox summary')
    async with q.expect_download() as dl: await q.click('#bkSave')
    zp=OUT+'/verlust.zip'; await (await dl.value).save_as(zp); await q.wait_for_timeout(500); r=await q.evaluate(REM); ok('Nach dem Sichern: Erinnerung weg', r[0]==False and r[2]==False, r)
    await q.evaluate(KILL); await start()
    ok('Verlust: Fenster, keine Demo-Beats', await q.evaluate(OPEN) and await q.evaluate(N)==0); t=await q.text_content('#lossTxt'); ok('Verlust: Bestand genannt', str(len(demo)+3)+' Beats' in t, t)
    await q.screenshot(path=OUT+'/verlust.png')
    r=await q.evaluate("(()=>{ const b=document.getElementById('lossSheet').getBoundingClientRect(); return [Math.round(b.top),Math.round(b.bottom),innerHeight,document.getElementById('lossSheet').scrollHeight-document.getElementById('lossSheet').clientHeight]; })()"); ok('Fenster passt ins Bild', r[0]>=0 and r[1]<=r[2]+1 and r[3]<=1, r)
    await q.mouse.click(100,30); await q.wait_for_timeout(300); ok('Daneben tippen schließt nicht', await q.evaluate(OPEN))
    await start(); ok('Neu geladen ohne Wahl: Fenster wieder da', await q.evaluate(OPEN) and await q.evaluate(N)==0)
    await q.set_input_files('#bkFile', zp); await q.wait_for_timeout(700); await q.click('#bkX'); await q.wait_for_timeout(400); ok('Wiederherstellen abgebrochen: Fenster wieder da', await q.evaluate(OPEN))
    await q.set_input_files('#bkFile', zp); await q.wait_for_timeout(700); await q.click('#bkGo'); await q.wait_for_timeout(1200)
    ok('Wiederhergestellt: alle Beats, Fenster zu', await q.evaluate(N)==len(demo)+3 and not await q.evaluate(OPEN) and await q.evaluate("$id('sheetVeil').style.display")=='none', await q.evaluate(N))
    await start(); ok('Danach normaler Start', await q.evaluate(N)==len(demo)+3 and not await q.evaluate(OPEN))
    await q.evaluate(KILL); await start(); await q.click('#lossNone'); await q.wait_for_timeout(600); await start()
    ok('Leer starten bleibt leer', await q.evaluate(N)==0 and not await q.evaluate(OPEN), await q.evaluate(N))
    await q.evaluate("(async()=>{ await savePatternToIndexedDB(collectPatternData('Solo', genId())); await new Promise(r=>setTimeout(r,700)); })()"); await q.evaluate(KILL); await start(); ok('Auch ein einzelner eigener Beat zählt', await q.evaluate(OPEN), await q.text_content('#lossTxt'))
    await q.click('#lossDemo'); await q.wait_for_timeout(1200); ok('Demo-Beats nach Wahl', await q.evaluate(N)==len(demo) and not await q.evaluate(OPEN))
    await q.evaluate(NEU%1); await q.evaluate("(async()=>{ for(const p of await listPatternsFromIndexedDB()) await deletePatternFromIndexedDB(p.id); await new Promise(r=>setTimeout(r,800)); })()"); await start()
    ok('Selbst alles gelöscht: kein Fenster', not await q.evaluate(OPEN)); ok('Verlust/Erinnerung: keine Skriptfehler', not e3, e3[:3])
    await b.close()
  print(f"\n{sum(r.startswith('PASS') for r in res)}/{len(res)} bestanden"); sys.exit(0 if all(r.startswith('PASS') for r in res) else 1)
asyncio.run(main())
