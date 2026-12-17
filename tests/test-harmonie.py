# Drumstar-Test (Playwright, headless): Akkordfolgen (#109) – Meine | Vorlagen, Wechsel ½/1/2 Takte, Transponieren, Verlängern.
# Start über tests/run.py. Direkt: python3 test-harmonie.py URL AUSGABEORDNER
import asyncio, sys
from playwright.async_api import async_playwright
from fzscan import FzScan
URL=sys.argv[1]; OUT=sys.argv[2]
res=[]
def ok(n,c,extra=''): res.append(('PASS ' if c else 'FAIL ')+n+(' '+str(extra) if extra!='' else '')); print(res[-1],flush=True)
CH="hmSorted().map(c=>hmChordName(c)+'@'+c.step+'+'+c.len).join(' ')"
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(args=['--autoplay-policy=no-user-gesture-required'])
    pg=await b.new_page(viewport={'width':390,'height':844}); errs=[]
    pg.on('pageerror',lambda e:errs.append(str(e)[:300]+str(e.stack)[:600])); pg.on('console',lambda m: m.type=='error' and errs.append(m.text[:200]))
    await pg.goto(URL,wait_until='domcontentloaded'); await pg.wait_for_timeout(1500)
    fz=FzScan(); E=pg.evaluate
    async def s(n): await pg.wait_for_timeout(350); await pg.screenshot(path=f'{OUT}/{n}.png'); await fz(pg,n)
    async def click(q): await pg.click(q); await pg.wait_for_timeout(200)
    async def undo(): await click('#hmToast button')
    # ---- Rechnen ----
    r=await E("""()=>{ const bad=[]; for(const sc in HM_PROGS) HM_PROGS[sc].forEach(p=>{ for(const L of [16,32,48,64]) for(const l of [8,16,32]){ const q=hmSeqTpl(p,l), a=hmLayout(q,4,L), d=hmDerive(a,4,L);
        if(!a.length || a[a.length-1].step+a[a.length-1].len!==L || !hmSame(hmLayout(d,4,L),a,L)) bad.push([sc,hmRns(q,sc),L,l]); } });
      return {n:[HM_PROGS.minor.length,HM_PROGS.major.length], bad, rn:HM_PROGS.major.map(p=>hmRns(hmSeqTpl(p,16),'major')), bad2:[hmSanSeq({span:1e9,c:[]}),hmSanSeq({span:16,c:[{s:0,l:99,o:0,t:''}]}),hmSanSeq('x')]}; }""")
    ok('Vorlagen: 13 Moll, 9 Dur, Folge ↔ Akkorde stimmt in allen Längen', r['n']==[13,9] and r['bad']==[], r['bad'])
    ok('Stufen', r['rn'][0]=='I–V–vi–IV' and r['rn'][6]=='ii7–V7–Imaj7–vi7' and r['rn'][7]=='I–♭VII–IV–I', r['rn']); ok('Kaputte Folgen abgelehnt', r['bad2']==[None]*3)
    # ---- Karte ----
    await E("()=>{ const t=TRACKS.find(t=>t.id==='piano'); hmOpen=true; try{localStorage.setItem('mrm44-hm-intro','1')}catch(e){}; selectTrack(TRACKS.indexOf(t)); harmony.key={root:9,scale:'major'}; hmPut(hmSeqTpl(HM_PROGS.major[0],8)); hmSetMode(t,'chordbass'); hmAfterChange(); document.getElementById('hmPanel').scrollIntoView({block:'center'}); }")
    ok('1 Takt: zwei Akkorde', await E(CH)=='A@0+8 E@8+8', await E(CH)); ok('1 Takt: „2 Takte“ gesperrt', await E("$id('hmRateSeg').lastElementChild.disabled"))
    await E("setPatternLength(64)"); r=await E(CH)
    ok('Auf 4 Takte: Wechsel bleibt ½ Takt, ganze Folge', r.startswith('A@0+8 E@8+8 F#m@16+8 D@24+8 A@32+8') and r.count('@')==8, r)
    await s('01_karte_halb'); ok('Acht Akkorde: nichts abgeschnitten', await E("[...document.querySelectorAll('#hmLane button')].every(b=>b.scrollWidth<=b.clientWidth+1)"))
    await click('#hmRateSeg [data-v="16"]'); ok('Wechsel 1 Takt', await E(CH)=='A@0+16 E@16+16 F#m@32+16 D@48+16'); await s('02_karte')
    ok('Erzeugte Noten folgen dem Wechsel', await E("[...new Set(TRACKS.find(t=>t.id==='piano').events.map(e=>e.s))].join()")=='0,16,32,48')
    await click('#hmRateSeg [data-v="32"]'); ok('Wechsel 2 Takte', await E(CH)=='A@0+32 E@32+32'); await click('#hmRateSeg [data-v="16"]')
    ok('Zurück auf 1 Takt: alle vier wieder da', await E(CH)=='A@0+16 E@16+16 F#m@32+16 D@48+16')
    await E("taUndoBtn.click()"); await pg.wait_for_timeout(200); ok('Rückgängig: Wechsel', await E(CH)=='A@0+32 E@32+32'); await click('#hmRateSeg [data-v="16"]')
    # ---- Akkord bearbeiten, Tonart ----
    await click('#hmLane button:nth-child(2)'); await s('03_akkord'); ok('Passt zur Tonart: A-Dur', await E("[...$id('hmDia').children].map(b=>b.firstChild.textContent).join(' ')")=='A Bm C#m D E F#m G#°')
    await click('#hmDia button:nth-child(3)'); await click('#hmDone'); ok('Akkord getauscht', 'C#m@16' in await E(CH), await E(CH))
    await click('#hmKey'); await s('04_tonart'); ok('Tonart-Sheet ohne Liste', await E("$id('hmProgs').hidden && !$id('hmKRoots').hidden && $id('hmTabs').hidden"))
    await click('#hmKRoots [data-v="0"]'); ok('Tonart C: eigener Akkord wandert mit', await E(CH)=='C@0+16 Em@16+16 Am@32+16 F@48+16', await E(CH))
    await click('#hmKScale [data-v="minor"]'); ok('Moll: eigene Folge bleibt', await E(CH)=='C@0+16 Em@16+16 Am@32+16 F@48+16'); await click('#hmKScale [data-v="major"]'); await click('#hmTplX')
    # ---- Speichern ----
    await click('#hmSaveBtn'); await s('05_speichern'); await pg.fill('#rhName','Meine <b>eins'); await click('#rhGo'); await pg.wait_for_timeout(300)
    await click('#hmTplBtn'); ok('Meine: gespeichert, sicher angezeigt', await E("$id('hmProgs').children.length===1 && $id('hmProgs').textContent.includes('MEINE <B>EINS') && !!document.querySelector('#hmProgs .on')")); await s('06_meine')
    ok('Nicht unter den Beats', await E("beatAll().then(a=>a.every(x=>x.kind!=='hm'))"))
    await click('#hmTabs [data-t="tpl"]'); await s('07_vorlagen'); ok('Vorlagen: 9 in Dur', await E("$id('hmProgs').children.length")==9)
    await click('.hm-prog:nth-child(7) .mo'); ok('Stern an', await E("document.querySelectorAll('#hmProgs .mo.on').length")==1)
    await click('.hm-prog:nth-child(7) .go'); ok('Vorlage eingesetzt', await E(CH)=='Dm7@0+16 G7@16+16 Cmaj7@32+16 Am7@48+16', await E(CH))
    await click('#hmTabs [data-t="own"]'); ok('Stern liegt in Meine', await E("$id('hmProgs').children.length")==2); await s('08_meine')
    await E("harmony.key.root=7; hmPut(harmony.seq); hmRenderTpl()"); await pg.wait_for_timeout(150); await click('.hm-prog:nth-child(2) .go'); ok('Eigene Folge in G', await E(CH)=='G@0+16 Bm@16+16 Em@32+16 C@48+16', await E(CH))
    await click('.hm-prog:nth-child(2) .mo'); await s('09_mehr'); await click('#rhPop .del'); ok('Löschen', await E("$id('hmProgs').children.length")==1); await undo(); await pg.wait_for_timeout(200); ok('Löschen rückgängig', await E("$id('hmProgs').children.length")==2)
    await click('.hm-prog:nth-child(2) .mo'); await click('#rhPop button:first-child'); await pg.fill('#rhName','Zwei'); await click('#rhGo'); await pg.wait_for_timeout(300); ok('Umbenannt, Liste wieder offen', await E("hmTplOpen() && $id('hmProgs').textContent.includes('ZWEI')")); await click('#hmTplX')
    # ---- Rhythmus für Akkorde (#110) ----
    await E("()=>{ setPatternLength(32); harmony.key={root:9,scale:'minor'}; hmPut(hmSeqTpl(HM_PROGS.minor[0],16)); hmAfterChange(); window.EV=(lo)=>{ const t=TRACKS.find(t=>t.id==='piano'); return [...new Set(t.events.filter(e=>e.s<16 && (e.n<0)===lo).map(e=>e.s+'+'+e.l))].join(' '); }; document.getElementById('hmRhy').scrollIntoView({block:'center'}); }")
    ok('Rhythmus: Standard Gehalten', await E("EV(true)")=='0+16' and await E("EV(false)")=='0+16' and await E("document.querySelector('#hmRhyG .on').dataset.r")=='hold')
    ok('Acht Muster mit Bass, nichts abgeschnitten', await E("(b=>b.length===8 && b.every(x=>x.scrollWidth<=x.clientWidth+1))([...document.querySelectorAll('#hmRhyG button')])"))
    await click('#hmRhyG [data-r="alt"]'); ok('Bass · Offbeat im Wechsel', await E("EV(true)")=='0+2 4+2 8+2 12+2' and await E("EV(false)")=='2+1 6+1 10+1 14+1', await E("[EV(true),EV(false)]")); await s('10_rhythmus')
    r=await E("()=>{ const t=TRACKS.find(t=>t.id==='piano'), bad=[]; for(const l of [8,16,32]) { hmSetRate(l); HM_RHY.forEach(r=>{ t.harm.rhy=r.id; hmRegen(t); const k=new Set(); t.events.forEach(e=>{ const c=harmony.chords.find(c=>c.step<=e.s && e.s<c.step+c.len); if(!c || e.s+e.l>c.step+c.len || k.has(e.s+'|'+e.n) || !(e.v>0&&e.v<=1)) bad.push([r.id,l,e.s]); k.add(e.s+'|'+e.n); }); if(!t.events.length) bad.push([r.id,l]); }); } hmSetRate(16); t.harm.rhy='alt'; hmAfterChange(); return bad; }")
    ok('Alle Muster: keine Note ragt in den nächsten Akkord', r==[], r[:5])
    await click('#hmModes button:nth-child(2)'); ok('Nur Akkord: sechs Muster, Wechsel wird Offbeat', await E("document.querySelectorAll('#hmRhyG button').length")==6 and await E("EV(false)")=='2+1 6+1 10+1 14+1' and await E("document.querySelector('#hmRhyG .on').dataset.r")=='off'); await s('11_rhythmus_akkord')
    await click('#hmModes button:nth-child(3)'); ok('Zurück auf Akkord + Bass: Muster gemerkt', await E("document.querySelector('#hmRhyG .on').dataset.r")=='alt')
    await click('#hmRhyG [data-r="skank"]'); await E("taUndoBtn.click()"); await pg.wait_for_timeout(200); ok('Rückgängig: Rhythmus', await E("TRACKS.find(t=>t.id==='piano').harm.rhy")=='alt')
    r=await E("()=>{ const t=()=>TRACKS.find(t=>t.id==='piano'), d=JSON.parse(JSON.stringify(collectPatternData('t','t'))), o=JSON.parse(JSON.stringify(d)), p=o.tracks.find(x=>x.id==='piano'); delete p.harm.rhy; applyPatternData(o); const a=[t().harm.rhy,EV(true)]; p.harm.rhy='<x>'; applyPatternData(o); a.push(t().harm.rhy); applyPatternData(d); return a.concat(t().harm.rhy,EV(true)); }")
    ok('Beat speichert den Rhythmus, alte Beats bleiben gehalten', r==['hold','0+16','hold','alt','0+2 4+2 8+2 12+2'], r)
    await click('#hmModes button:nth-child(5)'); ok('Arpeggio: kein Akkord-Rhythmus', await E("getComputedStyle($id('hmRhy')).display")=='none'); await click('#hmModes button:nth-child(3)')
    await E("start()"); await pg.wait_for_timeout(700); await click('#hmRhyG [data-r="sync"]'); ok('Wechsel beim Spielen: läuft weiter', await E("isPlaying")); await E("stop()")
    await E("()=>{ setPatternLength(64); harmony.key={root:7,scale:'major'}; hmPut({span:64,c:[[0,''],[4,'m'],[9,'m'],[5,'']].map((x,i)=>({s:i*16,l:16,o:x[0],t:x[1]}))}); hmAfterChange(); }")
    # ---- Speichern/Laden ----
    r=await E("()=>{ setPatternLength(16); const d=JSON.parse(JSON.stringify(collectPatternData('t','t'))); hmDefault(); applyPatternData(d); const a="+CH+"; setPatternLength(64); const c="+CH+"; delete d.harmony.seq; applyPatternData(d); return [a,c,"+CH+",pbPrint()===pbPrint()]; }")
    ok('Beat laden: gekürzte Folge bleibt erhalten', r[0]=='G@0+16' and r[1]=='G@0+16 Bm@16+16 Em@32+16 C@48+16' and r[2]=='G@0+16', r)
    await pg.reload(wait_until='domcontentloaded'); await pg.wait_for_timeout(1500); ok('Nach Neuladen noch da', await E("hmOwnAll().then(a=>a.length)")==2)
    ok('Keine Fehler', not errs, errs[:3]); ok('Schrift überall ≥ 11 px (#19)', not fz.bad, fz.bad)
    await b.close()
  sys.exit(1 if any(x.startswith('FAIL') for x in res) else 0)
asyncio.run(main())
