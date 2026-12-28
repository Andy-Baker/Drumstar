# Drumstar-Test (Playwright, headless): Song-Editor (#103) – Zeitleiste mit Zoom, Länge automatisch, Clips als Blöcke
# mit Buchstaben, Abschnitte (Kopie/+4/Löschen/Umbenennen, Rückgängig), Loop im Scheduler, Clip bearbeiten ändert
# nur diesen Clip, Song-Tab = Song / Pattern-Tab = Pattern, Speichern/Laden mit Abschnitten, alte Songs (bars 16).
import asyncio, sys
from playwright.async_api import async_playwright
URL=sys.argv[1] if len(sys.argv)>1 else 'http://localhost:8768/index.html'; OUT=sys.argv[2] if len(sys.argv)>2 else '.'; res=[]
def ok(n,c,x=''): res.append(('PASS ' if c else 'FAIL ')+n+(' '+str(x) if x else '')); print(res[-1],flush=True)
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(args=['--autoplay-policy=no-user-gesture-required'])
    pg=await b.new_page(viewport={'width':390,'height':844},device_scale_factor=2); errs=[]
    pg.on('pageerror',lambda e:errs.append(str(e)[:200]))
    await pg.goto(URL,wait_until='domcontentloaded'); await pg.wait_for_timeout(1800)
    await pg.click('#songToggleBtn'); await pg.wait_for_timeout(300)
    ok('#123: ohne gemerkten Zoom startet die Zeitleiste mit 16 px je Takt', await pg.evaluate("localStorage.getItem('mrm44_sgZoom')===null && sgW()===16"))
    r=await pg.evaluate("({rows:document.querySelectorAll('#ovRows .ar-row').length, groups:ARR_GROUPS.length, on:arr.enabled, hint:!!document.querySelector('#ovActions .sg-hint'), mini:getComputedStyle($id('sgMini')).display})")
    ok('Leerer Song: Zeile je Gruppe, Hinweis, Song aus, keine Übersicht', r['rows']==r['groups'] and r['hint'] and not r['on'] and r['mini']=='none', r)
    await pg.screenshot(path=f'{OUT}/song_leer.png')
    # Leere Stelle antippen = Pattern einsetzen, Länge wächst automatisch
    g0=await pg.evaluate("ARR_GROUPS[0].id")
    await pg.evaluate("$id('ovRows').querySelector('.sg-tl').scrollLeft=0")
    tl=pg.locator('.ar-tl').first; bb=await tl.bounding_box(); W=await pg.evaluate("sgW()")
    await pg.mouse.click(bb['x']+W*4+3, bb['y']+20); await pg.wait_for_timeout(400)
    r=await pg.evaluate("({open:$id('sgBeatPick').classList.contains('open'), t:$id('sgBpT').textContent, all:$id('sgBpSeg').querySelector('[data-v=all]').classList.contains('on'), c:(arr.clips[arrGroupTracks(ARR_GROUPS[0].id)[0].id]||[]).length})")
    ok('#105: leere Stelle → Fenster „Einsetzen bei Takt 5“, Ganzer Beat vorgewählt, noch nichts eingesetzt', r['open'] and 'Takt 5' in r['t'] and r['all'] and r['c']==0, r)
    await pg.screenshot(path=f'{OUT}/song_beat_einsetzen.png')
    await pg.locator('#sgBpList button').first.click(); await pg.wait_for_timeout(200)
    r=await pg.evaluate(f"({{c:(arr.clips[arrGroupTracks('{g0}')[0].id]||[]).map(c=>c.start+'/'+c.bars).join(), bars:arr.bars, on:arr.enabled, sel:!!ovSel, info:$id('sgInfo').textContent}})")
    ok('Antippen Takt 5 → Clip ab Takt 5, Länge folgt, Song an, Clip gewählt', r['c'].startswith('4/') and r['bars']==4+int(r['c'].split('/')[1]) and r['on'] and r['sel'] and 'Takte' in r['info'], r)
    # Song über 16 Takte hinaus (früher Grenze)
    r=await pg.evaluate("""(()=>{ arr.clips={}; arr.secs=[]; arrFit();
      arrSecAdd('Intro',8); arrSecAdd('Strophe',16); arrSecAdd('Refrain',8);
      ARR_GROUPS.slice(0,2).forEach(g=>{ for(let b=8;b<32;b+=PATTERN_LENGTH/16) arrStamp(g.id,b); });
      arrStamp(ARR_GROUPS[0].id, 90); ovRender();
      return {bars:arr.bars, sec:arrSecTotal(), let:arrGroupClips(ARR_GROUPS[0].id).map(c=>c.letter).join(''), blocks:document.querySelectorAll('.ar-tl .sg-clip').length, mini:document.querySelectorAll('#sgMini .sg-mp').length}; })()""")
    ok('Länge bis Takt 91+ (über 16 hinaus), gleiche Clips = gleicher Buchstabe, hintereinander = ein Block', r['bars']>=91 and set(r['let'])=={'A'} and r['blocks']==3 and r['mini']==4, r)
    await pg.screenshot(path=f'{OUT}/song_lang.png')
    # Zoom
    w0=await pg.evaluate("document.querySelector('.sg-w').offsetWidth"); await pg.click('#sgZoomIn'); w1=await pg.evaluate("document.querySelector('.sg-w').offsetWidth")
    await pg.click('#sgZoomOut')
    ok('Zoom + macht die Zeitleiste breiter, scrollt waagerecht', w1>w0 and await pg.evaluate("(s=>s.scrollWidth>s.clientWidth)(document.querySelector('.sg-tl'))"), [w0,w1])
    ok('Spurnamen bleiben beim Scrollen stehen (sticky)', await pg.evaluate("getComputedStyle(document.querySelector('.ar-lab')).position==='sticky'"))
    # Abschnitt: Kopie, +4, Umbenennen, Löschen mit Rückgängig
    await pg.click('.sg-sec[data-i="1"]'); await pg.wait_for_timeout(150)
    ok('Abschnitt gewählt → Aktionen + Namen', await pg.evaluate("!!$id('sgSecDup') && document.querySelectorAll('#ovActions .sg-names button').length===6"))
    b0=await pg.evaluate("[arr.bars, arrGroupClips(ARR_GROUPS[0].id).length]")
    await pg.click('#sgSecDup'); await pg.wait_for_timeout(150)
    r=await pg.evaluate("({bars:arr.bars, secs:arr.secs.map(x=>x.n+x.b).join(), n:arrGroupClips(ARR_GROUPS[0].id).length, last:Math.max(...(arr.clips[arrGroupTracks(ARR_GROUPS[0].id)[0].id]).map(c=>c.start)), sel:ovSec})")
    ok('Kopie: Strophe doppelt, Song +16 Takte, Clips mit kopiert, später Clip verschoben', r['secs']=='Intro8,Strophe16,Strophe16,Refrain8' and r['bars']==b0[0]+16 and r['n']>b0[1] and r['last']==106 and r['sel']==2, r)
    await pg.click('#hmToast button'); await pg.wait_for_timeout(150)
    ok('Rückgängig stellt her', await pg.evaluate("[arr.bars, arrGroupClips(ARR_GROUPS[0].id).length]")==b0)
    await pg.click('.sg-sec[data-i="0"]'); await pg.click('#sgSecGrow'); await pg.wait_for_timeout(100)
    r=await pg.evaluate("({s:arr.secs.map(x=>x.n+x.b).join(), first:Math.min(...(arr.clips[arrGroupTracks(ARR_GROUPS[0].id)[0].id]).map(c=>c.start))})")
    ok('+4 verlängert Intro, Clips danach rücken 4 Takte', r['s']=='Intro12,Strophe16,Refrain8' and r['first']==12, r)
    await pg.click('#ovActions .sg-names button:nth-child(6)'); await pg.wait_for_timeout(100)
    ok('Umbenennen über Namens-Chip', await pg.evaluate("arr.secs[0].n")=='Outro')
    await pg.click('#sgSecDel'); await pg.wait_for_timeout(100)
    r=await pg.evaluate("({s:arr.secs.map(x=>x.n+x.b).join(), first:Math.min(...(arr.clips[arrGroupTracks(ARR_GROUPS[0].id)[0].id]).map(c=>c.start))})")
    ok('Abschnitt löschen: Inhalt weg, Rest rückt nach vorn', r['s']=='Strophe16,Refrain8' and r['first']==0, r)
    # Loop im Scheduler
    await pg.click('.sg-sec[data-i="1"]'); await pg.click('#sgSecLoop'); await pg.wait_for_timeout(100)
    r=await pg.evaluate("({loop:arr.loop, btn:$id('sgLoop').classList.contains('on'), band:!!document.querySelector('.sg-loop'), start:seqStart(), next:seqNext(16*24-1), mid:seqNext(16*16+3)})")
    ok('Loop Refrain: Start bei Takt 17, nach Ende zurück, Band + Taste an', r['loop']==[16,24] and r['btn'] and r['band'] and r['start']==256 and r['next']==256 and r['mid']==260, r)
    await pg.click('#sgLoop'); ok('Loop-Taste schaltet aus', await pg.evaluate("arr.loop===null"))
    # Clip-Aktionen: Muster wählen, Clip bearbeiten → gleiche Clips mit geändert
    r=await pg.evaluate("""(()=>{ const g=ARR_GROUPS[0], t=arrGroupTracks(g.id)[0], c=arr.clips[t.id][2]; const L=arr.clips[t.id];
      // ein Clip bekommt anderen Inhalt (Muster B)
      L[1].steps=L[1].steps.map((v,i)=>i%5===0?VEL_NORMAL:0); ovSel={gid:g.id,start:L[0].start}; ovSec=null; ovRender();
      return {letters:arrGroupClips(g.id).map(c=>c.letter).join(''), pat:document.querySelectorAll('#ovActions .sg-pat button').length}; })()""")
    ok('Anderer Inhalt → Buchstabe B, Musterwahl A/B in der Leiste, Auswahlrahmen', 'B' in r['letters'] and r['pat']==2 and await pg.evaluate("!!document.querySelector('.sg-selbox')"), r)
    await pg.click('#ovActions .sg-pat button:nth-child(2)'); await pg.wait_for_timeout(100)
    ok('Muster B einsetzen', await pg.evaluate("arrGroupClips(ARR_GROUPS[0].id)[0].letter")=='B', await pg.evaluate("arrGroupClips(ARR_GROUPS[0].id).slice(0,3).map(c=>c.start+c.letter).join()"))
    ok("Buchstaben bleiben stehen (übrige A bleiben A)", (await pg.evaluate("arrGroupClips(ARR_GROUPS[0].id).slice(1).map(c=>c.letter).join('')")).startswith("BA"))
    await pg.click('#hmToast button'); await pg.wait_for_timeout(100)
    nA=await pg.evaluate("arrGroupClips(ARR_GROUPS[0].id).filter(c=>c.letter==='A').length")
    r=await pg.evaluate("({tw:document.querySelectorAll('.ar-tl[data-g=\"'+ARR_GROUPS[0].id+'\"] .sg-clip.twin').length, info:document.querySelector('#ovActions .sg-tw').textContent})")
    ok('#104: gleiche Clips gestrichelt markiert, Anzahl in der Leiste', r['tw']>=1 and (str(nA)+'×') in r['info'], r)
    await pg.evaluate("setCurrentLoadedPattern('beat-x','Ursprungs-Beat')")
    await pg.click('#ovEdit'); await pg.wait_for_timeout(300)
    r=await pg.evaluate("({tab:tabPattern.classList.contains('open'), on:arr.enabled, banner:$id('clipBanner').style.display, all:$id('cbAll').style.display, save:$id('cbSave').textContent, id:currentLoadedPatternId, nm:currentLoadedPatternName})")
    ok('Bearbeiten → Pattern-Tab, Banner mit Nur diesen / Alle', r['tab'] and r['banner']=='flex' and r['all']=='' and r['save']=='Nur diesen', r)
    ok('#104: Ursprungs-Beat abgelöst (Speichern = neuer Beat)', r['id'] is None and 'Takt' in (r['nm'] or ''), r)
    await pg.evaluate("(()=>{ const t=arrGroupTracks(ARR_GROUPS[0].id)[0]; t.steps[3]=VEL_ACCENT; })()")
    await pg.click('#cbSave'); await pg.wait_for_timeout(300)
    r=await pg.evaluate("(()=>{ const t=arrGroupTracks(ARR_GROUPS[0].id)[0]; return {song:switchTabIsSong(), ch:arr.clips[t.id].filter(c=>c.steps[3]===VEL_ACCENT).length, on:arr.enabled, a:arrGroupClips(ARR_GROUPS[0].id).filter(c=>c.letter==='A').length}; })()")
    ok('Zurückschreiben ändert nur diesen Clip, die anderen A bleiben', r['song'] and r['ch']==1 and r['on'] and r['a']==nA-1, [r,nA])
    ok('#104: Pattern-Tab zeigt danach den bearbeiteten Clip', await pg.evaluate("arrGroupTracks(ARR_GROUPS[0].id)[0].steps[3]===VEL_ACCENT"))
    # „Alle gleichen“ ändert alle A-Clips, Buchstabe bleibt, Rückgängig = nur dieser
    r=await pg.evaluate("""(()=>{ const g=ARR_GROUPS[0], l=arrGroupClips(g.id), a=l.filter(c=>c.letter==='A'); ovSel={gid:g.id,start:a[0].start}; ovRender(); clipEditStart();
      arrGroupTracks(g.id)[0].steps[6]=VEL_ACCENT; return a.length; })()""")
    await pg.click('#cbAll'); await pg.wait_for_timeout(300)
    r2=await pg.evaluate("(()=>{ const g=ARR_GROUPS[0], t=arrGroupTracks(g.id)[0], l=arrGroupClips(g.id); return {ch:arr.clips[t.id].filter(c=>c.steps[6]===VEL_ACCENT).length, a:l.filter(c=>c.letter==='A').length}; })()")
    ok('#104: Alle gleichen ändern, Buchstabe A bleibt', r2['ch']==r and r2['a']==r, [r,r2])
    await pg.click('#hmToast button'); await pg.wait_for_timeout(150)
    ok('#104: Rückgängig = nur dieser Clip', await pg.evaluate("(()=>{ const t=arrGroupTracks(ARR_GROUPS[0].id)[0]; return arr.clips[t.id].filter(c=>c.steps[6]===VEL_ACCENT).length; })()")==1)
    # Tabs schalten den Modus
    await pg.click('#patternTabBtn'); await pg.wait_for_timeout(150); pon=await pg.evaluate("arr.enabled")
    await pg.click('#songToggleBtn'); await pg.wait_for_timeout(150); son=await pg.evaluate("arr.enabled")
    ok('Pattern-Tab spielt Pattern, Song-Tab den Song', (not pon) and son, [pon,son])
    # Speichern/Laden mit Abschnitten, Songs-Sheet
    await pg.click('#sgFiles'); await pg.wait_for_timeout(200)
    ok('Ordner öffnet Songs-Sheet', await pg.evaluate("$id('sgSheet').classList.contains('open')"))
    await pg.fill('#songNameInput','Langer Song'); await pg.click('#songSaveBtn'); await pg.wait_for_timeout(400)
    sv=await pg.evaluate("({bars:arr.bars, secs:JSON.stringify(arr.secs), title:$id('ovTitle').textContent})")
    await pg.evaluate("arr.clips={}; arr.secs=[]; arrFit(); ovRender()")
    await pg.click('#songList .pattern-row .pload'); await pg.wait_for_timeout(500)
    r=await pg.evaluate("({bars:arr.bars, secs:JSON.stringify(arr.secs), on:arr.enabled})")
    ok('Song speichern und laden: Länge + Abschnitte zurück', r['bars']==sv['bars'] and r['secs']==sv['secs'] and r['on'] and 'Langer Song' in sv['title'], [sv,r])
    await pg.click('#sgX'); await pg.wait_for_timeout(150)
    # alter Song (fest 16 Takte, Clips bis Takt 8)
    r=await pg.evaluate("""(()=>{ const d=songCollect('alt','alt'); d.arrangement={enabled:true,bars:16,clips:{bd:[{start:0,bars:8,steps:new Array(128).fill(0).map((v,i)=>i%4?0:VEL_NORMAL)}]}}; delete d.arrangement.secs;
      songApply(d); return {bars:arr.bars, secs:arr.secs.length, n:document.querySelectorAll('.ar-tl .sg-clip').length}; })()""")
    ok('Alter Song lädt (ohne Abschnitte, Länge = Inhalt)', r['bars']==8 and r['secs']==0 and r['n']>=1, r)
    # #105: gespeicherten Beat einsetzen (nur Daten, Arbeits-Pattern bleibt)
    r=await pg.evaluate("""(()=>{ arr.clips={}; arr.secs=[]; arr.loop=null; arrFit();
      const keys=TRACKS.find(t=>t.id==='piano'), acid=TRACKS.find(t=>t.id==='arp'), bd=TRACKS.find(t=>t.id==='bd');
      const before=JSON.stringify([bd.steps, keys.events, harmony]);
      const d=JSON.parse(JSON.stringify(collectPatternData('Test','t1'))); d.patternLength=32;
      d.tracks.forEach(t=>{ if(t.steps && !t.events){ t.steps=new Array(32).fill(0); } });
      const tb=d.tracks.find(t=>t.id==='bd'); tb.steps=new Array(48).fill(0); tb.steps[0]=VEL_NORMAL; tb.steps[6]=VEL_NORMAL; tb.g=6; // Triole
      const ta=d.tracks.find(t=>t.id==='arp'); ta.harm={mode:'off'}; ta.events=[{s:0,n:3,l:2,v:.85,a:false,sl:false},{s:16,n:5,l:1,v:.85}]; ta.rootNote=(acid.rootNote||0)+2;
      const tk=d.tracks.find(t=>t.id==='piano'); tk.events=[]; tk.harm={mode:'chord',rhy:'hold',seed:3,fill:false,arp:{},bass:{}};
      d.harmony={key:{root:0,scale:'minor'},chords:[{step:0,len:16,root:0,type:'m'},{step:16,len:16,root:5,type:'m'}],seq:null};
      d.tracks=d.tracks.filter(t=>!dtById('perc').rows.includes(t.id)); // Beat ohne PERC
      const pr=dtById('perc').rows[0]; arr.clips[pr]=[{start:10,bars:2,steps:new Array(32).fill(VEL_NORMAL),notes:[],slides:[]}];
      const res=arrStampBeat(d, ARR_GROUPS.map(g=>g.id), 10);
      const cb=(arr.clips.bd||[])[0], ca=(arr.clips.arp||[])[0], ck=(arr.clips.piano||[])[0], cp=(arr.clips[pr]||[])[0];
      return {n:res.n, bd:cb&&[cb.start,cb.bars,cb.g,cb.steps.length,cb.steps[6]], acid:ca&&ca.events.map(e=>e.s+':'+e.n).join(), sh:2,
        keys:ck?ck.events.length:-1, perc:cp&&cp.steps[0], same:before===JSON.stringify([bd.steps, keys.events, harmony]), bars:arr.bars}; })()""")
    ok('#105: Beat ab Takt 11 → Clips 2 Takte, Raster Triole mit, Arbeits-Pattern unberührt', r['bd'][:4]==[10,2,6,48] and r['bd'][4]>0 and r['same'] and r['bars']==12, r)
    r2=await pg.evaluate("""(()=>{ arr.clips={}; const d=JSON.parse(JSON.stringify(collectPatternData('Alt','a'))); const t=d.tracks.find(x=>x.id==='arp'); delete t.events; delete t.harm; t.rootNote=TRACKS.find(x=>x.id==='arp').rootNote;
      t.steps=new Array(16).fill(0); t.steps[2]=VEL_NORMAL; t.notes=new Array(16).fill(0); t.notes[2]=7; arrStampBeat(d,['acid'],0); const c=(arr.clips.arp||[])[0]; return c?c.events.map(e=>e.s+':'+e.n).join():''; })()""")
    ok('#105: alter Beat (Noten je Step) wird eingesetzt', r2=='2:7', r2)
    ok('#105: Melodie behält Tonhöhe des Beats (Grundton +2 → Noten +2)', r['acid']=='0:5,16:7', r)
    ok('#105: Spur mit Harmonie bekommt Akkorde aus der Folge des Beats', r['keys']>=6, r)
    ok('#105: Spur, die der Beat nicht hat (PERC), bleibt stehen', r['perc']==await pg.evaluate("VEL_NORMAL"), r)
    r=await pg.evaluate("""(async()=>{ arr.clips={}; arrFit(); const id='t_105_'+Date.now(); const d=JSON.parse(JSON.stringify(collectPatternData('Mein Beat 105',id)));
      d.tracks.find(t=>t.id==='sd').steps=new Array(16).fill(0).map((v,i)=>i===4?VEL_NORMAL:0); await savePatternToIndexedDB(d);
      await sgBeatOpen('drums',3); const rows=[...$id('sgBpList').querySelectorAll('button')], b=rows.find(x=>x.textContent.includes('Mein Beat 105'));
      if(!b) return {err:'nicht in Liste', n:rows.length}; b.click(); await new Promise(r=>setTimeout(r,100));
      const c=(arr.clips.sd||[])[0], toast=document.body.innerText.includes('„Mein Beat 105“');
      await deletePatternFromIndexedDB(id); return {c:c&&[c.start,c.steps[4]], open:$id('sgBeatPick').classList.contains('open'), sel:ovSel&&ovSel.start, toast}; })()""")
    ok('#105: Beat aus der Liste antippen → eingesetzt, Fenster zu, Clip gewählt, Toast', r.get('c') and r['c'][0]==3 and r['c'][1]>0 and not r['open'] and r['sel']==3 and r['toast'], r)
    r=await pg.evaluate("""(async()=>{ arr.clips={}; arrFit(); await sgBeatOpen('drums',0); $id('sgBpSeg').querySelector('[data-v=one]').click();
      const t=$id('sgBpList').textContent; $id('sgBpList').querySelector('button').click(); await new Promise(r=>setTimeout(r,50));
      return {only:(arr.clips.bd||[]).length===1 && !(arr.clips.arp||[]).length && !(arr.clips[dtById('perc').rows[0]]||[]).length, spur:t.includes('DRUMS-Beats')}; })()""")
    ok('#105: „Nur DRUMS“ setzt nur DRUMS ein, zeigt DRUMS-Beats', r['only'] and r['spur'], r)
    await pg.evaluate("sgBpAll=true; arr.clips={}; arrFit(); ovSel=null; ovRender()")
    # #122: Clip verschieben – Engine (Ziel überschreiben, Rest bleibt) und Halten + Ziehen
    r=await pg.evaluate("""(()=>{ arr.clips={}; arr.secs=[]; arrFit(); const g=ARR_GROUPS[0].id, k=arrGroupTracks(g)[0].id;
      arrStamp(g,0,2); arrStamp(g,4,4); const a=arrMoveClip(g,0,6), L=(arr.clips[k]||[]).map(c=>c.start+'/'+c.bars).join();
      const same=arrMoveClip(g,6,6), neg=arrMoveClip(g,6,-5), L2=(arr.clips[k]||[]).map(c=>c.start+'/'+c.bars).join();
      return {a, L, same, neg, L2, rows:arrGroupTracks(g).every(t=>(arr.clips[t.id]||[]).map(c=>c.start).join()==='0,4')}; })()""")
    ok('#122: arrMoveClip überschreibt nur den überdeckten Teil, gleiche Stelle = nichts, Rand = Takt 1, alle Zeilen der Spur', r['a']==6 and r['L']=='4/2,6/2' and r['same'] is False and r['neg']==0 and r['L2']=='0/2,4/2' and r['rows'], r)
    await pg.evaluate("(()=>{ arr.clips={}; arrFit(); const g=ARR_GROUPS[0].id; arrStamp(g,0,1); arrStamp(g,4,1); ovSel=null; ovSec=null; ovRender(); $id('ovRows').querySelector('.sg-tl').scrollLeft=0; })()")
    W=await pg.evaluate("sgW()"); bb=await pg.locator('.ar-tl').first.bounding_box()
    x0=bb['x']+W*0.5; y0=bb['y']+bb['height']/2
    await pg.mouse.click(x0,y0); await pg.wait_for_timeout(150)
    r=await pg.evaluate("({sel:ovSel&&ovSel.start, c:(arr.clips[arrGroupTracks(ARR_GROUPS[0].id)[0].id]||[]).map(c=>c.start).join()})")
    ok('#122: kurz antippen wählt nur, verschiebt nicht', r['sel']==0 and r['c']=='0,4', r)
    await pg.evaluate("ovSel=null; ovRender()")
    await pg.mouse.move(x0,y0); await pg.mouse.down(); await pg.wait_for_timeout(550)
    for i in range(1,9): await pg.mouse.move(x0+i*W/4*2.5, y0); await pg.wait_for_timeout(20)
    gh=await pg.evaluate("(e=>e&&parseFloat(e.style.left))(document.querySelector('.sg-ghost'))")
    await pg.screenshot(path=f'{OUT}/song_verschieben.png')
    await pg.mouse.up(); await pg.wait_for_timeout(200)
    r=await pg.evaluate("({c:(arr.clips[arrGroupTracks(ARR_GROUPS[0].id)[0].id]||[]).map(c=>c.start).join(), sel:ovSel&&ovSel.start, ghost:!!document.querySelector('.sg-ghost'), toast:document.body.innerText.includes('Takt 1 → 6')})")
    ok('#122: halten + ziehen → Rahmen, Clip auf Takt 6, Nachbar bleibt, gewählt, Toast', gh is not None and r['c']=='4,5' and r['sel']==5 and not r['ghost'] and r['toast'], {'ghost':gh, **r})
    await pg.evaluate("(()=>{ arr.clips={}; arrFit(); ovSel=null; ovRender(); })()")
    # Abspielkopf
    await pg.evaluate("ovPlayhead(16*5+8)")
    r=await pg.evaluate("(e=>({d:e.style.display, l:parseFloat(e.style.left)}))($id('sgPh'))")
    ok('Abspielkopf steht bei Takt 6½', r['d']=='block' and abs(r['l']-(64+5.5*await pg.evaluate('sgW()')))<1, r)
    await pg.screenshot(path=f'{OUT}/song.png')
    # Seite passt aufs Handy: Aktionsleiste sichtbar
    ok('Kein waagerechter Überlauf der Seite', await pg.evaluate("document.documentElement.scrollWidth<=innerWidth+1"))
    # Start: zuletzt Geöffnetes gewinnt (Beat nach Song → Beat; Song danach aktualisiert → Song; Clip als Beat gespeichert → Song)
    async def neu(): await pg.goto(URL,wait_until='domcontentloaded'); await pg.wait_for_timeout(2200)
    lcd="lcdPatternName.textContent"
    await neu(); await pg.evaluate("(async()=>{ const d=songCollect('Startsong',genId()); await songPut(d); songSetCurrent(d.id,d.name); })()")
    await neu(); ok('Start nach Song: Song', await pg.evaluate(lcd)=='♫ Startsong')
    async def beat():
      await pg.click('#lcdPatternBtn'); await pg.wait_for_timeout(400); await pg.locator('#patternList .pload').first.click(); await pg.wait_for_timeout(400)
      return await pg.evaluate(lcd)
    nm=await beat(); ok('Beat laden lässt den Song im Song-Tab offen', await pg.evaluate("currentSongName")=='Startsong')
    await neu(); r=await pg.evaluate(lcd); ok('Start nach Song, dann Beat: Beat', r==nm and '♫' not in r, r)
    await pg.evaluate("(async()=>{ const s=(await songAll()).find(x=>x.name==='Startsong'); songApply(s); songSetCurrent(s.id,s.name); })()"); await beat()
    await pg.evaluate("songUpdateBtn.click()"); await pg.wait_for_timeout(400)
    await neu(); ok('Start nach „Song aktualisieren“: Song', await pg.evaluate(lcd)=='♫ Startsong')
    await pg.evaluate("editClip={}; rememberLastPattern('x'); editClip=null")
    ok('Clip aus dem Song als Beat gespeichert: Start bleibt beim Song', await pg.evaluate("!!localStorage.getItem('mrm44_lastSongId')"))
    ok('Keine JS-Fehler', not errs, errs)
    await b.close()
  print('\n'.join(r for r in res if r.startswith('FAIL')) or 'alle OK')
  sys.exit(1 if any(r.startswith('FAIL') for r in res) else 0)
asyncio.run(main())
