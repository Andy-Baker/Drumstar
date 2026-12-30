# Drumstar-Test (Playwright, headless): Online-Speicher (#127) gegen einen nachgebauten Server (Anmeldung, items, Fassungen, Samples).
# Es geht nichts ins Netz. Regeln der echten Datenbank: tests/supabase/. Start über tests/run.py.
import asyncio, sys, json, re, hashlib
from urllib.parse import urlparse, parse_qs, unquote
from playwright.async_api import async_playwright
URL=sys.argv[1] if len(sys.argv)>1 else 'http://localhost:8768/index.html'; OUT=sys.argv[2] if len(sys.argv)>2 else '.'; res=[]
def ok(n,c,x=''): res.append(('PASS ' if c else 'FAIL ')+n+(' '+str(x) if x!='' else '')); print(res[-1],flush=True)
class Srv:
  def __init__(s): s.items={}; s.vers=[]; s.blobs={}; s.off=False; s.log=[]; s.exp=3600; s.tok=1; s.refresh_ok=True; s.reject=None; s.uploads=0
  async def handle(s, route):
    q=route.request; u=urlparse(q.url); H={'access-control-allow-origin':'*','access-control-allow-headers':'*, authorization, apikey, content-type, prefer, cache-control','access-control-allow-methods':'*'}
    if s.off: return await route.abort('internetdisconnected')
    if q.method=='OPTIONS': return await route.fulfill(status=204, headers=H)
    async def out(st, j=None): await route.fulfill(status=st, headers=H, content_type='application/json', body='' if j is None else json.dumps(j))
    P=u.path; Q={k:v[0] for k,v in parse_qs(u.query, keep_blank_values=True).items()}; s.log.append(q.method+' '+P)
    sess=lambda:{'access_token':'at%d'%s.tok,'refresh_token':'rt%d'%s.tok,'expires_in':s.exp,'user':{'id':'u1','email':'a@b.de'}}
    if P=='/auth/v1/otp': return await out(422,{'error_code':'email_address_not_authorized','msg':'x'}) if 'fremd' in q.post_data else await out(200,{})
    if P=='/auth/v1/verify': return await out(200,sess()) if json.loads(q.post_data)['token']=='123456' else await out(403,{'error_code':'otp_expired'})
    if P=='/auth/v1/token':
      if not s.refresh_ok or json.loads(q.post_data)['refresh_token']!='rt%d'%s.tok: return await out(400,{'error_code':'refresh_token_not_found'})
      s.tok+=1; return await out(200,sess())
    if P=='/auth/v1/logout': return await out(204)
    if q.headers.get('authorization')!='Bearer at%d'%s.tok: return await out(401,{'message':'jwt'})
    if P=='/rest/v1/items':
      if q.method=='GET':
        r=sorted(s.items.values(), key=lambda x:(x['kind'],x['id']))
        if Q.get('deleted_at')=='not.is.null': r=sorted([x for x in r if x.get('deleted_at')], key=lambda x:x['deleted_at'], reverse=True)
        elif 'kind' in Q: ids=re.findall(r'"([^"]*)"',Q['id']); r=[x for x in r if x['kind']==Q['kind'][3:] and x['id'] in ids]
        else: r=r[int(Q['offset']):int(Q['offset'])+int(Q['limit'])]
        return await out(200,[{k:x[k] for k in Q['select'].split(',')} for x in r])
      if q.method=='PATCH': s.items[(Q['kind'][3:],Q['id'][3:])]['deleted_at']=json.loads(q.post_data)['deleted_at']; s.items[(Q['kind'][3:],Q['id'][3:])]['rev']+=1; return await out(204)
      B=json.loads(q.post_data)
      if s.reject and any(b['name']==s.reject for b in B): return await out(400,{'message':'check'})
      r=[]
      for b in B:
        k=(b['kind'],b['id']); o=s.items.get(k); b=json.loads(json.dumps(b,sort_keys=True)); b['rev']=o['rev']+1 if o else 1
        if o and o['data']!=b['data']: s.vers.append(o)
        s.items[k]=b; r.append({'kind':b['kind'],'id':b['id'],'rev':b['rev']})
      return await out(201,r)
    if P=='/rest/v1/item_versions' and q.method=='GET':
      r=sorted([v for v in s.vers if v['kind']==Q['kind'][3:] and v['id']==Q['id'][3:]], key=lambda v:-v['rev'])
      return await out(200,[{k:(v.get(k) or '2026-12-30T10:00:00Z') if k=='replaced_at' else v[k] for k in Q['select'].split(',')} for v in r])
    m=re.match(r'/storage/v1/object/(authenticated/)?samples/u1/(\w+)$',P)
    if m and q.method=='POST':
      if m[2] in s.blobs: return await out(400,{'statusCode':'409','error':'Duplicate','message':'The resource already exists'})
      s.blobs[m[2]]=q.post_data_buffer; s.uploads+=1; return await out(200,{})
    if m: return await route.fulfill(status=200, headers=H, content_type='audio/wav', body=s.blobs[m[2]]) if m[2] in s.blobs else await out(404,{})
    await out(404,{})
STORES="[IDB_PATTERNS, IDB_SONGS, IDB_SAMPLES, IDB_DRUMSETS, IDB_BEATS]"
KILL="(async()=>{ const db=await idbOpen(); for(const s of "+STORES+") await new Promise(r=>{ const tx=db.transaction(s,'readwrite'); tx.objectStore(s).clear(); tx.oncomplete=r; }); })()"
CNT="(async()=>{ const A=await bkCollect(), o={}; for(const k in A) o[k]=A[k].length; return o; })()"
SEED="""(async()=>{ const mk=(f)=>{ const b=new AudioBuffer({length:11025,numberOfChannels:1,sampleRate:44100}), d=b.getChannelData(0); for(let i=0;i<d.length;i++) d[i]=Math.sin(i*2*Math.PI*f/44100)*.5; return audioBufferToWavBlob(b); };
  const t=Date.now(), e={id:'p_s1',name:'Bass "tief", (1)',blob:mk(220),offsetStart:0,offsetEnd:null,savedAt:t,playMode:'oneshot',root:57,cuts:[0.1]};
  await saveSampleLibraryEntry(e); await saveSampleLibraryEntry(Object.assign({},e,{id:'p_s1.s1',name:'Stück',src:'p_s1'}));
  await dsPut({id:'p_ds',kind:'drums',name:'Mein Set',savedAt:t,voices:{bd:{t:'smp',sampleId:'p_s1'}}});
  await beatPut({id:'p_rh',kind:'rh',voice:'bd',name:'Rh',v:[1,0],a:[0,0],savedAt:t}); await beatPut({id:'p_hm',kind:'hm',name:'Folge',scale:'major',seq:{span:16,c:[{s:0,l:16,o:0,t:''}]},savedAt:t});
  await beatPut({id:'p_pad',kind:'pad',name:'Meine Pads',pads:['p_s1'],delay:.3,savedAt:t}); await beatPut({id:'p_sb',kind:'beat',group:'drums',name:'Spurbeat',tracks:[],savedAt:t});
  await songPut({id:'p_song',name:'Song',tracks:[],arrangement:{},savedAt:t});
  for(const n of ['Eins','Zwei']) await savePatternToIndexedDB(Object.assign(collectPatternData(n,'p_'+n),{savedAt:t})); await applySampleToPad(0,e); await new Promise(r=>setTimeout(r,500)); })()"""
SYNC="(async()=>{ await new Promise(r=>setTimeout(r,200)); return cloudSync(); })()"

async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(args=['--autoplay-policy=no-user-gesture-required']); S=Srv(); errs=[]
    async def ctx():
      c=await b.new_context(viewport={'width':360,'height':740}); await c.route('https://*.supabase.co/**', S.handle); g=await c.new_page(); g.on('pageerror',lambda e:errs.append(str(e)[:200])); return g
    async def start(g): await g.goto('about:blank'); await g.goto(URL,wait_until='domcontentloaded'); await g.wait_for_timeout(1800)
    async def bk(g): await g.evaluate("closeSheets()"); await g.click('#lcdPatternBtn'); await g.wait_for_timeout(300); await g.click('#pbBackupBtn'); await g.wait_for_timeout(400)
    async def login(g): await g.fill('#clMailIn','a@b.de'); await g.click('.cl-go'); await g.wait_for_selector('#clCode'); await g.fill('#clCode','123456'); await g.click('.cl-go'); await g.wait_for_function("CLOUD.st==='ok'",timeout=15000); await g.wait_for_timeout(500)
    g=await ctx(); await start(g); await g.evaluate(SEED); await g.wait_for_timeout(1500)
    ok('Abgemeldet: keine einzige Anfrage', S.log==[], S.log[:3])
    await bk(g); r=await g.evaluate("(()=>{ const a=$id('bkSheet').getBoundingClientRect(); return [a.top>=0, a.bottom<=innerHeight+1, $id('bkFileBox').open]; })()"); ok('Backup-Fenster: passt, Datei eingeklappt', r==[True,True,False], r); await g.screenshot(path=OUT+'/anmelden.png')
    await g.click('#bkFileBox summary'); await g.wait_for_timeout(300); r=await g.evaluate("$id('bkSheet').getBoundingClientRect().top"); ok('Aufgeklappt: Kopf bleibt im Bild', r>=0, r); await g.click('#bkFileBox summary')
    await g.fill('#clMailIn','quatsch'); await g.click('.cl-go'); ok('Ungültige Adresse', 'gültige' in await g.text_content('.cl-er') and S.log==[])
    await g.fill('#clMailIn','fremd@b.de'); await g.click('.cl-go'); await g.wait_for_timeout(400); ok('Fremde Adresse: klare Meldung', 'nicht freigeschaltet' in await g.text_content('.cl-er'), await g.text_content('.cl-er'))
    await g.fill('#clMailIn','a@b.de'); await g.click('.cl-go'); await g.wait_for_selector('#clCode'); await g.fill('#clCode','999999'); await g.click('.cl-go'); await g.wait_for_timeout(400); ok('Falscher Code', 'stimmt nicht' in await g.text_content('.cl-er')); await g.screenshot(path=OUT+'/code.png')
    await g.fill('#clCode','123 456'); await g.click('.cl-go'); await g.wait_for_function("CLOUD.st==='ok'",timeout=15000); await g.wait_for_timeout(400)
    ks=sorted(k for k,_ in S.items); ok('Alles oben, Demo-Beats nicht', ks==sorted(['pattern','pattern','song','beat','rh','hm','pad','drumset','sample','sample','pads']), ks)
    ok('Gleiches Audio nur einmal', S.uploads==1 and all(hashlib.sha256(v).hexdigest()==k for k,v in S.blobs.items()), S.uploads)
    ok('Karte + Kachel: gesichert', 'Alles online gesichert' in await g.text_content('#clCard') and await g.evaluate("$id('pbBackupBtn').classList.contains('cl-ok')")); await g.screenshot(path=OUT+'/gesichert.png')
    n=len(S.log); await g.evaluate(SYNC); ok('Zweiter Abgleich überträgt nichts', S.log[n:]==['GET /rest/v1/items'], S.log[n:])
    # Speichern geht von selbst hoch, alte Fassung bleibt
    await g.evaluate("(async()=>{ const d=await loadPatternFromIndexedDB('p_Eins'); applyPatternData(d); setCurrentLoadedPattern('p_Eins','Eins'); pbMarkClean(); d.bpm=99; d.savedAt=Date.now(); await savePatternToIndexedDB(d); pbRender(); })()")
    t0=await g.text_content('#pbState'); await g.wait_for_function("CLOUD.st==='ok' && !cloudS.wait['p_Eins']",timeout=8000); await g.wait_for_timeout(100); ok('Speichern → von selbst online, alte Fassung bleibt', S.items[('pattern','p_Eins')]['data']['bpm']==99 and len(S.vers)==1)
    await g.evaluate("pbMarkClean()"); ok('Status am Beat', 'wird hochgeladen' in t0 and 'Gespeichert · online' in await g.text_content('#pbState'), (t0,await g.text_content('#pbState')))
    # Datenbank verloren: online bleibt alles, Fenster holt zurück
    c0=await g.evaluate(CNT); it=json.dumps(sorted(map(str,S.items))); await g.evaluate(KILL); await start(g); await g.wait_for_timeout(3000)
    ok('Leeres Handy: Fenster, online nichts gelöscht', await g.evaluate("$id('lossSheet').classList.contains('open')") and not any(x.get('deleted_at') for x in S.items.values()) and json.dumps(sorted(map(str,S.items)))==it); await g.screenshot(path=OUT+'/verlust.png')
    r=await g.evaluate("(()=>{ const a=$id('lossSheet').getBoundingClientRect(); return a.top>=0 && a.bottom<=innerHeight+1; })()"); ok('Fenster passt ins Bild', r)
    await g.click('#lossCloud'); await g.wait_for_function("!LOSS",timeout=15000); await g.wait_for_timeout(600); c1=await g.evaluate(CNT)
    ok('Zurückgeholt: alles außer Demo-Beats', c1=={**c0,'patterns':2}, (c0,c1))
    r=await g.evaluate("(async()=>{ const e=await loadSampleLibraryEntry('p_s1'); return [e.blob instanceof Blob, e.blob.size, e.root, e.cuts, '_a' in e, padSampleId[0], !!(padSamples[0]&&padSamples[0].buffer), (await loadPatternFromIndexedDB('p_Eins')).bpm]; })()"); ok('Sample mit Audio + Pad 1, Beat in neuester Fassung', r==[True,r[1],57,[0.1],False,'p_s1',True,99] and r[1]>20000, r)
    n=len(S.log); await start(g); await g.wait_for_timeout(2500); ok('Danach ruhig: nur Vergleich', S.log[n:]==['GET /rest/v1/items'], S.log[n:])
    # Löschen, Rückgängig
    await g.evaluate("deletePatternFromIndexedDB('p_Zwei')"); await g.wait_for_timeout(2000); ok('Gelöscht = online nur markiert', S.items[('pattern','p_Zwei')]['deleted_at'] and S.items[('pattern','p_Zwei')]['data']['name']=='Zwei')
    await g.evaluate("(async()=>{ await songDel('p_song'); await songPut({id:'p_song',name:'Song',tracks:[],arrangement:{},savedAt:1}); })()"); await g.wait_for_timeout(2000); ok('Löschen + Rückgängig: bleibt online', not S.items[('song','p_song')]['deleted_at'])
    # Papierkorb: gelöschten Beat zurückholen
    await bk(g); await g.wait_for_timeout(600); await g.click('#clTrashBtn'); await g.wait_for_selector('#clSheet.open .cl-it'); await g.wait_for_timeout(400); t=await g.text_content('#clShBody'); await g.screenshot(path=OUT+'/papierkorb.png')
    ok('Papierkorb zeigt den gelöschten Beat', 'Zwei' in t and 'gelöscht am' in t and 'noch 90 Tage' in t and 'Eins' not in t, t[:120])
    await g.click('#clShBody .cl-it:has-text("Zwei") .cl-bt'); await g.wait_for_timeout(2500)
    ok('Zurückgeholt: wieder hier und online nicht mehr gelöscht', await g.evaluate("loadPatternFromIndexedDB('p_Zwei').then(x=>!!x && x.name==='Zwei')") and not S.items[('pattern','p_Zwei')]['deleted_at'] and 'Zwei' not in await g.text_content('#clShBody'))
    # Ältere Fassungen am Beat: früherer Stand (bpm vor 99) zurück, Rückgängig
    await g.evaluate("closeSheets()"); await g.wait_for_timeout(300); old=[v for v in S.vers if v['id']=='p_Eins'][0]['data']['bpm']
    await g.click('#patternList .pattern-row:has(.pname:text-is("Eins")) .prow-top .prow-btn:last-child'); await g.wait_for_timeout(200)
    await g.click('#patternList .pattern-row:has(.pname:text-is("Eins")) .act:has-text("Ältere Fassungen")'); await g.wait_for_selector('#clSheet.open .cl-bt'); await g.wait_for_timeout(400); await g.screenshot(path=OUT+'/fassungen.png')
    r=await g.evaluate("(()=>{ const a=$id('clSheet').getBoundingClientRect(); return [document.querySelectorAll('#clShBody .cl-bt').length, a.top>=0 && a.bottom<=innerHeight+1]; })()"); ok('Fassungen: ein früherer Stand, passt ins Bild', r==[1,True], r)
    nv=len(S.vers); await g.click('#clShBody .cl-bt'); await g.wait_for_timeout(2500); r=await g.evaluate("loadPatternFromIndexedDB('p_Eins').then(x=>[x.bpm,x.name])")
    ok('Fassung zurückgeholt: Beat ersetzt, online neu, jetziger Stand als Fassung', r==[old,'Eins'] and S.items[('pattern','p_Eins')]['data']['bpm']==old and any(v['data']['bpm']==99 for v in S.vers[nv:]), (r,old))
    await g.click('#hmToast button'); await g.wait_for_timeout(2500); ok('Rückgängig: wieder 99', await g.evaluate("loadPatternFromIndexedDB('p_Eins').then(x=>x.bpm)")==99 and S.items[('pattern','p_Eins')]['data']['bpm']==99)
    await g.evaluate("closeSheets(); closeAllOverlays()")
    # Offline
    S.off=True; await g.evaluate("(async()=>{ await savePatternToIndexedDB(Object.assign(collectPatternData('Drei','p_Drei'),{savedAt:Date.now()})); })()"); await g.wait_for_timeout(2000); ok('Offline: gemeldet, Beat liegt hier', await g.evaluate("CLOUD.st")=='off' and await g.evaluate("loadPatternFromIndexedDB('p_Drei').then(x=>!!x)"))
    S.off=False; await g.evaluate("window.dispatchEvent(new Event('online'))"); await g.wait_for_timeout(2500); ok('Wieder Netz: geht von selbst hoch', ('pattern','p_Drei') in S.items and await g.evaluate("CLOUD.st")=='ok')
    # Wiedergabe
    await g.evaluate("closeSheets(); closeAllOverlays()"); n=len(S.log); await g.evaluate("(async()=>{ await start(); await savePatternToIndexedDB(Object.assign(collectPatternData('Vier','p_Vier'),{savedAt:Date.now()})); })()"); await g.wait_for_timeout(2000); a=(S.log[n:], await g.evaluate("[isPlaying,CLOUD.st]")); await g.evaluate("stop()"); await g.wait_for_timeout(3000)
    ok('Beat läuft: Pause, nach Stopp weiter', a==([],[True,'wait']) and ('pattern','p_Vier') in S.items, a)
    # Abgelehnter Eintrag hält andere nicht auf
    S.reject='Schlecht'; await g.evaluate("(async()=>{ for(const n of ['Schlecht','Gut']) await savePatternToIndexedDB(Object.assign(collectPatternData(n,'p_'+n),{savedAt:Date.now()})); })()"); await g.wait_for_timeout(2500); ok('Ein abgelehnter Eintrag: Meldung, Rest oben', ('pattern','p_Gut') in S.items and await g.evaluate("[CLOUD.st,CLOUD.bad]")==['err',['Schlecht']])
    S.reject=None; await g.evaluate(SYNC); ok('Danach wieder alles gesichert', await g.evaluate("CLOUD.st")=='ok')
    # Zweites Gerät: holt alles, Änderungen in beide Richtungen
    h=await ctx(); await start(h); await bk(h); await login(h); c=await h.evaluate(CNT); L=await g.evaluate(CNT); ok('Neues Gerät: Demo-Beats + alles Eigene', c['patterns']==26+L['patterns'] and c['samples']==2 and c['pad']==1 and c['songs']==1 and await h.evaluate("padSampleId[0]")=='p_s1', c)
    await h.evaluate("(async()=>{ const d=await loadPatternFromIndexedDB('p_Drei'); d.bpm=77; d.savedAt=Date.now()+5000; await savePatternToIndexedDB(d); })()"); await h.wait_for_timeout(2000); await g.evaluate(SYNC); ok('Änderung vom anderen Gerät kommt an', await g.evaluate("loadPatternFromIndexedDB('p_Drei').then(x=>x.bpm)")==77)
    SET="(async()=>{ const d=await loadPatternFromIndexedDB('p_Drei'); d.bpm=%d; d.savedAt=Date.now()+%d; await savePatternToIndexedDB(d); return cloudSync(); })()"
    S.off=True; await g.evaluate(SET%(60,10000)); S.off=False; await h.evaluate(SET%(61,20000)); nv=len(S.vers); await g.evaluate(SYNC); r=await g.evaluate("loadPatternFromIndexedDB('p_Drei').then(x=>x.bpm)"); ok('Beide geändert: neuere gilt, ältere bleibt als Fassung', r==61 and S.items[('pattern','p_Drei')]['data']['bpm']==61 and any(v['data'].get('bpm')==60 for v in S.vers[nv:]), r)
    # Verlust + „Leer starten“: bleibt leer, später zurückholen
    await h.evaluate(KILL); await start(h); await h.click('#lossNone'); await h.wait_for_timeout(4000); r=await h.evaluate(CNT); ok('Leer starten bleibt leer', sum(r.values())==0 and await h.evaluate("CLOUD.open")>5, r)
    await bk(h); await h.screenshot(path=OUT+'/zurueckholen.png'); await h.click('#clPull'); await h.wait_for_timeout(3000); r=await h.evaluate(CNT); ok('Später zurückgeholt', r['patterns']==L['patterns'] and r['samples']==2, r)
    # Abgelaufen
    S.tok=50; S.refresh_ok=False; await g.evaluate(SYNC); ok('Anmeldung ungültig: abgemeldet, Daten bleiben', await g.evaluate("CLOUD.st")=='out' and (await g.evaluate(CNT))['patterns']==L['patterns'])
    k=await ctx(); S.refresh_ok=True; await start(k); await k.evaluate("localStorage.setItem('mrm44_inv',JSON.stringify({p:3,s:1,m:1,x:0,o:3,t:1}))"); await k.evaluate(KILL); await start(k); await k.click('#lossCloud'); await k.wait_for_timeout(300); await login(k); await k.wait_for_timeout(800)
    ok('Verlust ohne Anmeldung: anmelden holt alles', not await k.evaluate("!!LOSS") and (await k.evaluate(CNT))['patterns']==L['patterns'])
    ok('Nie ein Löschbefehl', not any(x.startswith('DELETE') for x in S.log)); ok('Keine JS-Fehler', not errs, errs[:3])
    await b.close()
  print(f"\n{sum(r.startswith('PASS') for r in res)}/{len(res)} bestanden"); sys.exit(0 if all(r.startswith('PASS') for r in res) else 1)
asyncio.run(main())
