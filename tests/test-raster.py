# Drumstar-Test (Playwright, headless): Raster der Drums Gerade · Triole · Quintole (#81).
# Start über tests/run.py. Direkt: python3 test-raster.py URL AUSGABEORDNER
import asyncio, sys
from playwright.async_api import async_playwright
from fzscan import FzScan
URL=sys.argv[1]; OUT=sys.argv[2]
res=[]
def ok(n,c,extra=''): res.append(('PASS ' if c else 'FAIL ')+n+(' '+str(extra) if extra!='' else '')); print(res[-1],flush=True)
near=lambda a,b,t=0.012: len(a)==len(b) and all(abs(x-y)<t for x,y in zip(a,b))
HELP="""window.TT=id=>TRACKS.find(t=>t.id===id);
window.clr=()=>TRACKS.forEach(t=>{ if(t.type==='arp'){ t.events=[]; evTouch(t); } else drumBlank(t); });
window.put=(id,cells,v)=>cells.forEach(i=>TT(id).steps[i]=v||VEL_NORMAL);
window.on=id=>TT(id).steps.map((v,i)=>v>0?i:-1).filter(i=>i>=0);
// geplante Schläge der Live-Wiedergabe in Schlägen ab Start (ohne Klang)
window.live=async(ms)=>{ const o=triggerTrack,H=[]; let t0=null; const h=e=>{ if(t0===null) t0=e.time; }; transportOn('step',h); triggerTrack=(tr,t,v,a)=>{ H.push([tr.id,t,v]); };
  start(); await new Promise(r=>setTimeout(r,ms)); stop(); triggerTrack=o; TRANSPORT_HOOKS.step.splice(TRANSPORT_HOOKS.step.indexOf(h),1); return H.map(x=>[x[0],(x[1]-t0)/(60/bpm),x[2]]); };"""
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(args=['--autoplay-policy=no-user-gesture-required'])
    pg=await b.new_page(viewport={'width':390,'height':844}); errs=[]
    pg.on('pageerror',lambda e:errs.append(str(e)[:300]+str(e.stack)[:600])); pg.on('console',lambda m: m.type=='error' and errs.append(m.text[:200]))
    await pg.goto(URL,wait_until='domcontentloaded'); await pg.wait_for_timeout(1500)
    fz=FzScan(); E=pg.evaluate
    async def s(n): await pg.wait_for_timeout(250); await pg.screenshot(path=f'{OUT}/{n}.png'); await fz(pg,n)
    await E('()=>{'+HELP+'}')
    # ---- Umrechnen ----
    r=await E("""()=>{ const one=(n,i)=>{ const a=new Array(n).fill(0); a[i]=1; return a; }, m=(a,b)=>Array.from({length:a},(_,i)=>gridConv(one(a,i),null,a,b).steps.indexOf(1));
      return {m46:m(4,6),m45:m(4,5),m64:m(6,4),m54:m(5,4),loss:gridConv([.5,0,0,0,.2,.9],[0,0,0,0,1,2],6,4)}; }""")
    ok('Umrechnen: Gerade → Triole 1·3·4·6, → Quintole 1·2·4·5 (nichts fällt zusammen)', r['m46']==[0,2,3,5] and r['m45']==[0,1,3,4], r)
    ok('Umrechnen zurück: lauterer bleibt, Verlust gezählt', r['loss']=={'steps':[.5,0,0,.9],'notes':[0,0,0,2],'lost':1}, r['loss'])
    # ---- Karte ----
    await E("()=>{ clr(); setBpm(120); swing=0; humanize=0; fillEnabled=false; put('bd',[0,8]); put('sd',[4,12]); put('ch',[0,1,2,3,4,6,8,10]); selectTrack(TRACKS.indexOf(TT('ch'))); renderAllForPage(); }")
    await pg.click('#lcdPatternBtn'); await pg.wait_for_timeout(300)
    ok('Karte: drei Raster, Gerade aktiv', await E("[...document.querySelectorAll('#gridRow button')].map(b=>b.textContent+(b.classList.contains('active')?'*':'')).join()")=='Gerade*,Triole,Quintole')
    ok('Karte: Raster-Tasten ≥ 44 px, nichts abgeschnitten', await E("[...document.querySelectorAll('#gridRow button')].every(b=>b.getBoundingClientRect().height>=44 && b.scrollWidth<=b.clientWidth+1 && b.getBoundingClientRect().right<=innerWidth)"))
    base=await E("JSON.stringify([on('bd'),on('sd'),on('ch')])")
    await pg.click('#gridRow [data-g="6"]'); await s('01_karte')
    r=await E("({g:gridN,bd:on('bd'),sd:on('sd'),ch:on('ch'),n:TT('bd').steps.length,notes:TT('bd').notes.length,mel:TT('arp').steps.length})")
    ok('Triole: 24 Felder je Takt, Schläge gewandert, Melodiespuren unverändert', r=={'g':6,'bd':[0,12],'sd':[6,18],'ch':[0,2,3,5,6,9,12,15],'n':24,'notes':24,'mel':16}, r)
    await pg.click('#gridRow [data-g="4"]'); await pg.wait_for_timeout(150)
    ok('Zurück ohne Verlust: keine Warnung, Original wieder da', await E("JSON.stringify([on('bd'),on('sd'),on('ch')])")==base and await E("gridN")==4)
    # ---- Grid, Übersicht, Tippen ----
    await pg.click('#gridRow [data-g="6"]'); await pg.click('#patternsOverlayCloseBtn'); await pg.wait_for_timeout(200)
    r=await E("({big:bigCells.length,cols:getComputedStyle(bigGrid).gridTemplateColumns.split(' ').length,ov:trUi(TT('bd')).ovCells.length,mel:trUi(TT('arp')).ovCells.length,w:Math.round(bigCells[1].getBoundingClientRect().width),nums:bigCellNums.slice(0,7).map(x=>x.textContent).join('')})")
    ok('Grid 4×6, Übersicht 24 Zellen, Melodiezeile 16', r['big']==24 and r['cols']==6 and r['ov']==24 and r['mel']==16 and r['w']>=44 and r['nums']=='1·····2', r)
    await pg.locator('#bigGrid .bstep').nth(7).scroll_into_view_if_needed(); await pg.locator('#bigGrid .bstep').nth(7).click()
    ok('Feld antippen setzt Schlag auf die mittlere Triole', 7 in await E("on('ch')") and await E("trUi(TT('ch')).ovCells[7].classList.contains('on')"))
    await s('02_triole')
    # ---- Warnung ----
    await E("()=>{ clr(); put('sd',[1,2,8]); renderAllForPage(); }")
    await pg.click('#lcdPatternBtn'); await pg.wait_for_timeout(250); await pg.click('#gridRow [data-g="4"]'); await s('03_warnung')
    r=await E("({g:gridN,t:document.querySelector('#trSheet .gr-warn')?.textContent||'',vis:(()=>{const x=document.querySelector('#grGo'); if(!x) return false; const r=x.getBoundingClientRect(); return document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)===x;})()})")
    ok('Verlust: erst Warnung, noch nicht umgestellt', r['g']==6 and 'fällt 1 Schlag' in r['t'] and not await E("!!document.querySelector('#grMel')") and r['vis'], r)
    await pg.click('#grNo'); await pg.wait_for_timeout(200); ok('Abbrechen lässt alles', await E("gridN")==6 and await E("on('sd')")==[1,2,8])
    await pg.click('#gridRow [data-g="4"]'); await pg.wait_for_timeout(200); await pg.click('#grGo'); await pg.wait_for_timeout(250)
    ok('Umschalten: zwei Schläge auf einem 16tel werden einer', await E("gridN")==4 and await E("on('sd')")==[1,5], await E("on('sd')"))
    await pg.click('#hmToast button'); await pg.wait_for_timeout(200)
    ok('Rückgängig holt Raster und Schläge zurück', await E("gridN")==6 and await E("on('sd')")==[1,2,8] and await E("bigCells.length")==24)
    await pg.click('#patternsOverlayCloseBtn')
    # ---- Wiedergabe live: Zeitpunkte, Swing wirkt nicht auf Triolen/Quintolen ----
    for g,n in ((6,'Triole'),(5,'Quintole')):
        r=await E("async g=>{ clr(); gridN=g; clr(); put('ch',[...Array(g*2).keys()]); swing=.5; const h=await live(900); swing=0; return h.map(x=>x[1]).slice(0,g); }",g)
        ok(f'{n} live: Felder genau gleichmäßig, auch mit Swing', near(r,[k/g for k in range(g)],0.002), [round(x,3) for x in r])
    r=await E("async()=>{ clr(); gridN=4; clr(); put('ch',[0,1,2,3]); swing=.5; const h=await live(700); swing=0; return h.map(x=>x[1]).slice(0,4); }")
    ok('Gerade live: Swing wie bisher', near(r,[0,.375,.5,.875],0.002), r)
    r=await E("async()=>{ gridN=6; clr(); put('ch',[0,2]); TT('ch').notes[2]=stNote(0,2); const h=await live(500); return h.map(x=>x[1]).slice(0,3); }")
    ok('Wirbel ×2 füllt sein Triolenfeld', near(r,[0,2/6,2.5/6],0.002), r)
    r=await E("async()=>{ clr(); put('ch',[0,1,2,3,4,5]); put('arp',[]); start(); const seen=new Set(); const t=performance.now(); while(performance.now()-t<2100){ await new Promise(r=>requestAnimationFrame(r)); const i=bigCells.findIndex(c=>c.classList.contains('playcol')); if(i>=0) seen.add(i); } const many=document.querySelectorAll('#bigGrid .playcol').length; stop(); return [seen.size,many]; }")
    ok('Abspielkopf läuft durch die Triolenfelder', r[0]>=20 and r[1]<=1, r)
    # ---- WAV-Export = live ----
    r=await E("""async()=>{ const o=triggerTrack,H={}; const run=async g=>{ gridN=g; clr(); put('bd',[0]); put('ch',[...Array(g).keys()]); TT('ch').solo=false; const L=[]; triggerTrack=(tr,t)=>{ L.push(t); }; await renderPatternToWav(); triggerTrack=o; const a=[...new Set(L.map(x=>+x.toFixed(5)))].sort((x,y)=>x-y); return a.map(x=>(x-a[0])/(60/bpm)); };
      return {six:await run(6),five:await run(5)}; }""")
    ok('WAV-Export: gleiche Zeitpunkte', near(r['six'],[k/6 for k in range(6)],0.002) and near(r['five'],[k/5 for k in range(5)],0.002), r)
    # ---- Fill, Würfeln, Rhythmen ----
    r=await E("""()=>{ const out={}; const en=Object.assign({},fillStyleEnabled), fl=fillLengthSteps; for(const g of [4,6,5]){ gridN=g; clr(); const bad=[]; let rat=1;
        for(const len of [2,4,8,16]) for(const st of FILL_STYLE_INFO){ Object.keys(fillStyleEnabled).forEach(k=>fillStyleEnabled[k]=k===st.id); fillLengthSteps=len; fillEnabled=true; loopCount=fillEveryN-1;
          for(let i=0;i<6;i++){ loopCount=fillEveryN-1; onLoopRestart(); const n=16/4*g-fillFirst; Object.values(fillOverride).forEach(o=>{ if(o.vel.length!==n || o.vel.some(v=>!(v>=0))) bad.push([g,len,st.id,o.vel.length,n]); if(o.rat) rat=Math.max(rat,...o.rat); }); } }
        out[g]={bad:bad.slice(0,3),rat}; } Object.assign(fillStyleEnabled,en); fillLengthSteps=fl; fillEnabled=false; currentLoopIsFill=false; fillOverride=null; return out; }""")
    ok('Fill: alle Stile und Längen passen ins Raster, Wirbel dort höchstens ×2', all(not r[k]['bad'] for k in r) and r['4']['rat']>=3 and r['6']['rat']<=2 and r['5']['rat']<=2, r)
    r=await E("""async()=>{ gridN=6; clr(); put('sd',[0]); const f=[VEL_OFF,VEL_NORMAL,VEL_OFF,VEL_ACCENT,VEL_OFF,VEL_NORMAL]; fillOverride={sd:{vel:f}}; currentLoopIsFill=true; activeFillLength=4; fillFirst=18; const L=[],o=triggerTrack; triggerTrack=(tr,t)=>{ if(tr.id==='sd') L.push(t); };
      await initAudio(); for(let s=0;s<16;s++) scheduleStep(s,100+s*stepDuration()); triggerTrack=o; fillOverride=null; currentLoopIsFill=false; return L.map(t=>(t-100)/(60/bpm)); }""")
    ok('Fill spielt im Triolen-Raster ab dem letzten Schlag', near(r,[0,3+1/6,3.5,3+5/6],0.002), r)
    r=await E("""()=>{ const o={}; for(const g of [6,5]){ gridN=g; clr(); let hits=0,bad=0; ['bd','sd','ch','rd','cb'].forEach(id=>{ for(let i=0;i<20;i++){ taDice(TT(id)); } });
        function taDice(t){ randomizeTrackPattern(t); if(t.steps.length!==g*4 || t.steps.some(v=>!(v>=0))) bad++; hits+=t.steps.filter(v=>v>0).length; } o[g]=[hits,bad]; } return o; }""")
    ok('Würfeln im Raster', all(r[k][0]>100 and r[k][1]==0 for k in r), r)
    r=await E("""()=>{ const o=[]; for(const g of [6,5]) for(const k in RH_TPL_G[g]) RH_TPL_G[g][k].forEach(([n,c])=>{ if(c.length!==g*4 || /[^.gxXo]/.test(c)) o.push([g,k,n,c.length]); }); for(const k in RH_TPL) [6,5].forEach(g=>{ if(!RH_TPL_G[g][k]) o.push([g,k]); }); return o; }""")
    ok('Rhythmus-Vorlagen: Länge passt, jede Rolle da', r==[], r)
    r=await E("""()=>{ gridN=6; clr(); selectTrack(TRACKS.indexOf(TT('ch'))); const t=rhTplOf(TT('ch')).find(x=>x.name==='Achtel-Shuffle'); rhPut2Track(TT('ch'),t); const a=on('ch'); rhPut2Track(TT('ch'),rhCodeToRh('gerade','x.x.x.x.x.x.x.x.')); return [a,on('ch'),TT('ch').steps.length]; }""")
    ok('Rhythmen: Vorlage im Raster, gerade gespeicherte werden umgerechnet', r==[[0,4,6,10,12,16,18,22],[0,3,6,9,12,15,18,21],24], r)
    await E("rhOpen()"); await s('04_rhythmen'); await E("closeSheets()")
    # ---- Speichern/Laden, alte Stände, Länge, Seite kopieren, Beat-Reiter ----
    r=await E("""()=>{ gridN=5; clr(); put('sd',[7,19]); TT('sd').notes[7]=stNote(0,3); const d=JSON.parse(JSON.stringify(collectPatternData('t','t'))); gridN=4; clr(); const old=JSON.parse(JSON.stringify(collectPatternData('o','o')));
      applyPatternData(d); const a=[gridN,on('sd'),stRat(TT('sd').notes[7]),TT('sd').steps.length,trUi(TT('sd')).ovCells.length]; applyPatternData(old); return {a,b:[gridN,TT('sd').steps.length,trUi(TT('sd')).ovCells.length],oldHas:'grid' in old || old.tracks.some(t=>'g' in t)}; }""")
    ok('Speichern/Laden: Raster und Schläge zurück; gerade Beats ohne neue Felder', r=={'a':[5,[7,19],3,20,20],'b':[4,16,16],'oldHas':False}, r)
    r=await E("""()=>{ gridN=6; clr(); put('bd',[5]); selectTrack(TRACKS.indexOf(TT('bd'))); setPatternLength(32); const n=TT('bd').steps.length; currentPage=0; copyCurrentPageToNext(); const a=on('bd'); taUndoBtn.click(); setPatternLength(16); return [n,a,on('bd'),TT('bd').steps.length]; }""")
    ok('Länge und Seite kopieren im Raster', r==[48,[5,29],[5],24], r)
    r=await E("""async()=>{ gridN=6; clr(); put('bd',[4]); selectTrack(TRACKS.indexOf(TT('bd'))); const d=JSON.parse(JSON.stringify(beatCollect('drums','x'))); gridN=4; clr(); await beatApply(d,false); const a=[gridN,on('bd')];
      gridN=4; clr(); const pr=TRACKS.find(t=>t.type!=='arp'&&dtOfRow(t.id).id==='perc'); pr.steps[0]=1; await beatApply(d,false); return [a,[gridN,on('bd')]]; }""")
    ok('Drums-Beat bringt sein Raster mit; spielt PERC schon, wird er umgerechnet', r==[[6,[4]],[4,[3]]], r)
    # ---- Song: Clips mit eigenem Raster ----
    r=await E("""async()=>{ gridN=6; clr(); put('ch',[1,4]); arr.clips={}; arr.secs=[]; arr.loop=null; arrStamp('drums',0); gridN=4; clr(); put('ch',[0,1]); arrStamp('drums',1); const C=arr.clips.ch, g=C.map(c=>c.g||4), len=C.map(c=>c.steps.length);
      const L=[],o=triggerTrack; triggerTrack=(tr,t)=>{ if(tr.id==='ch') L.push(t); }; arr.enabled=true; const b=await renderPatternToWav(); triggerTrack=o; const t0=L[0]-(60/bpm)/6, times=L.map(t=>(t-t0)/(60/bpm));
      const sl=clipSlice(Object.assign({},C[0],{bars:1}),0,1), pv=[0,1,2,3].map(s=>clipV('ch',s)>0); arr.enabled=false;
      ovSel={gid:'drums',start:0}; clipEditStart(); const e=[gridN,on('ch'),bigCells.length]; put('ch',[2]); $id('cbSave').click(); const back=[arr.clips.ch[0].g,arr.clips.ch[0].steps.map((v,i)=>v>0?i:-1).filter(i=>i>=0)];
      const song=JSON.parse(JSON.stringify(songCollect('s','s'))); arr.clips={}; songApply(song); const re=arr.clips.ch.map(c=>c.g||4); arr.clips={}; arr.enabled=false; ovSel=null; switchTab('pattern'); return {g,len,times,sl:[sl.g,sl.steps.length],pv,e,back,re}; }""")
    ok('Song: Clips tragen ihr Raster, gerade und Triole gemischt', r['g']==[6,4] and r['len']==[24,16] and near(r['times'],[1/6,4/6,4,4.25],0.002), r)
    ok('Song: Teilen, Vorschau, Bearbeiten, Speichern behalten das Raster', r['sl']==[6,24] and r['pv']==[True,False,True,False] and r['e']==[6,[1,4],24] and r['back']==[6,[1,2,4]] and r['re']==[6,4], r)
    r=await E('''async()=>{ const pr=TRACKS.find(t=>t.type!=='arp'&&dtOfRow(t.id).id==='perc'); gridN=4; clr(); put('bd',[0]); arr.clips={}; arrStamp('drums',0); gridN=6; clr(); put('bd',[7]); [0,1,2,3,4,5].forEach(i=>pr.steps[i]=1);
      ovSel={gid:'drums',start:0}; clipEditStart(); const a=[gridN,pr.steps.filter(v=>v>0).length,!!editClip,$id('trSheet').classList.contains('open')]; $id('grGo').click(); const b=[gridN,on('bd'),!!editClip,taUndoBtn.disabled]; taUndoBtn.click(); $id('cbSave').click();
      const c=[arr.clips.bd[0].g||4,arr.clips.bd[0].steps.map((v,i)=>v>0?i:-1).filter(i=>i>=0)]; arr.clips={}; arr.enabled=false; ovSel=null; switchTab('pattern'); return [a,b,c]; }''')
    ok('Song: Clip mit anderem Raster warnt vor Verlust in anderen Spuren, Rückgängig verfälscht den Clip nicht', r==[[6,6,False,True],[4,[0],True,True],[4,[0]]], r)
    # ---- Quintole ansehen, Teilen, Spur dazu/löschen nach Wechsel ----
    await E("()=>{ gridN=5; clr(); put('bd',[0,10],VEL_ACCENT); put('sd',[5,15]); put('ch',[...Array(20).keys()]); selectTrack(TRACKS.indexOf(TT('sd'))); renderAllForPage(); }"); await s('05_quintole')
    r=await E("""async()=>{ const h=await shareEncode('beat',collectPatternData('t','t')), d=(await shareDecode(h)).data; const n=dtAddNew({kind:'drums',name:'TEST',rows:['bd','sd'],kit:DRUM_TRACKS[0].kit}); const len=TT(n.rows[0]).steps.length; put(n.rows[0],[7]); setGrid(5); dtDelete(n); setGrid(6); hmToastFn(); const t=TT(n.rows[0]); return [d.grid,len,t.steps.length,on(n.rows[0])]; }""")
    ok('Teilen-Link mit Raster; Spur löschen, Raster wechseln, Rückgängig rechnet um', r==[5,20,24,[8]], r)
    # ---- Piano Roll: Noten-Raster (Stufe 2) ----
    await E("()=>{ gridN=4; clr(); setBpm(120); humanize=0; prOpen(TT('piano')); prV(prTr).fit=true; prRender(); }"); await pg.wait_for_timeout(300)
    r=await E("(()=>{ const b=document.querySelector('#prTool .pr-snap'), t=document.getElementById('prTool'); return [b.textContent, t.scrollWidth<=t.clientWidth+1, [...t.children].filter(x=>x.getBoundingClientRect().right>innerWidth).length]; })()")
    ok('Raster-Taste da (1/16 ab Werk), Werkzeugleiste passt', r==['1/16',True,0], r)
    await pg.set_viewport_size({'width':360,'height':740}); await pg.wait_for_timeout(350)
    await pg.click('#prTool .pr-snap'); ok('Auswahl passt bei 360 px', await E("(()=>{const x=document.getElementById('prSnapPop'), r=x.getBoundingClientRect(); return r.left>=0&&r.right<=innerWidth&&[...x.children].every(b=>b.scrollWidth<=b.clientWidth+1);})()")); await E("()=>{ prSnapOpen=false; prSnapDraw(); }")
    ok('Werkzeugleiste passt auch bei 360 px', await E("(()=>{ const t=document.getElementById('prTool'); return t.scrollWidth<=t.clientWidth+1; })()"))
    await pg.set_viewport_size({'width':844,'height':390}); await pg.wait_for_timeout(450); await s('08_quer')
    ok('Quer: Raster-Taste in der Kopfzeile', await E("(()=>{ const b=document.querySelector('#prLand .pr-snap'); return !!b && b.getBoundingClientRect().right<=innerWidth; })()"))
    await pg.set_viewport_size({'width':390,'height':844}); await pg.wait_for_timeout(350)
    await pg.click('#prTool .pr-snap'); await s('06_notenraster')
    r=await E("({n:[...document.querySelectorAll('#prSnapPop button')].map(b=>b.textContent).join(),fit:(()=>{const x=document.getElementById('prSnapPop').getBoundingClientRect(); return x.left>=0&&x.right<=innerWidth;})()})")
    ok('Auswahl: sechs feste Raster', r=={'n':'1/8,1/16,1/32,1/8T,1/16T,1/16Q','fit':True}, r)
    evs="prTr.events.map(e=>[+e.s.toFixed(3),+e.l.toFixed(3)])"
    async def pick(i): 
        if not await E("prSnapOpen"): await pg.click('#prTool .pr-snap')
        await pg.click(f'#prSnapPop [data-sn="{i}"]'); await pg.wait_for_timeout(120)
    vb=await pg.locator('#prView').bounding_box(); cw=vb['width']/16; y=vb['y']+vb['height']*.5
    out={}
    for i,x in (('8t',1.5),('16t',3.0),('32',6.6),('8',9.1),('16',12.5)):
        await pick(i); await E("prSel=null; prDraw(); prRenderChrome()"); await pg.mouse.click(vb['x']+cw*x,y); await pg.wait_for_timeout(120)
        out[i]=await E("[+prSel.s.toFixed(3),+prSel.l.toFixed(3),document.querySelector('#prFoot .pr-info span').textContent]")
    ok('Tippen setzt Noten im Raster samt Länge und Anzeige', out=={'8t':[1.333,1.333,'Takt 1.1.T3 · 1/8T'],'16t':[2.667,.667,'Takt 1.1.T5 · 1/16T'],'32':[6.5,.5,'Takt 1.2.3½ · 1/32'],'8':[8,2,'Takt 1.3.1 · 2/16'],'16':[12,1,'Takt 1.4.1 · 1/16']}, out)
    # Quintole (#107)
    await pick('16q'); await E("()=>{ prTr.events=[]; prSel=null; prCommit(); prRender(); }"); q=[]
    for k in range(5):
        await E("prSel=null; prDraw(); prRenderChrome()"); await pg.mouse.click(vb['x']+cw*(4+.8*k+.4),y); await pg.wait_for_timeout(100); q.append(await E("[prSel.s,prSel.l,document.querySelector('#prFoot .pr-info span').textContent]"))
    ok('Quintole: fünf Noten je Schlag, Länge und Anzeige', near([x[0] for x in q],[4+.8*k for k in range(5)],1e-6) and all(abs(x[1]-.8)<1e-6 for x in q) and q[0][2]=='Takt 1.2.1 · 1/16Q' and q[4][2]=='Takt 1.2.Q5 · 1/16Q', q)
    await s('09_quintolen_noten')
    r=await E('''async()=>{ const d=JSON.parse(JSON.stringify(collectPatternData('t','t'))), a=JSON.stringify(prTr.events.map(e=>[e.s,e.l])); swing=.5; const o=triggerArpStep,H=[]; triggerArpStep=t=>{ H.push(t); }; await renderPatternToWav(); triggerArpStep=o; swing=0; applyPatternData(d); const b=JSON.stringify(TT('piano').events.map(e=>[e.s,e.l])); return [H.map(t=>(t-H[0])/(60/bpm)),a===b,[4/3,2/3,.5,20/3].every(x=>Math.round(x*12)/12===evQ(x))]; }''')
    ok('Quintole: gleichmäßig auch mit Swing, Speichern/Laden, alte Triolen-Noten unverändert', near(r[0],[k/5 for k in range(5)],.002) and r[1] and r[2], r)
    r=await E('''async()=>{ clr(); const tr=TT('arp'); tr.events=[0,1,2,3,4].map(k=>({s:evQ(.8*k),n:k,l:.8,v:.8,sl:k<4})); evTouch(tr); const o=triggerArpStep,H=[]; triggerArpStep=(t,x,n,v,sl,hn)=>{ H.push([!!sl,!!hn]); }; await renderPatternToWav(); triggerArpStep=o; clr(); return H; }''')
    ok('Quintole: Acid-Slides verbinden die Noten', r==[[False,True],[True,True],[True,True],[True,True],[True,False]], r)
    # Noten-Raster folgt dem Beat
    lab="document.querySelector('#prTool .pr-snap').textContent"; f=[]
    await E("prOpen(TT('piano'))")
    for g in (6,5,4): await E("g=>{ setGrid(g); prRender(); }",g); f.append(await E(lab))
    await E("()=>{ setGrid(6); prRender(); }"); await pick('8'); await E("prRender()"); f.append(await E(lab))
    await E("()=>{ taUndoBtn.click(); }"); f.append(await E(lab)); await E("()=>{ setGrid(4); prRender(); }")
    ok('Noten-Raster folgt dem Beat-Raster, Handwahl bleibt bis zum nächsten Wechsel, Rückgängig zieht mit', f==['1/16T','1/16Q','1/16','1/8','1/16'], f)
    await E("()=>{ prV(prTr).fit=true; prRender(); }"); await pg.wait_for_timeout(200)
    # Verschieben und Griff ziehen
    await pick('8t'); await E("()=>{ prTr.events=[{s:0,n:0,l:evQ(4/3),v:.8,a:false,sl:false}]; prSel=null; prV(prTr).fit=true; prCommit(); prRender(); }"); await pg.wait_for_timeout(150)
    nb=await pg.locator('#prNotes .prn').bounding_box(); cy=nb['y']+nb['height']/2
    await pg.mouse.move(nb['x']+8,cy); await pg.mouse.down(); await pg.mouse.move(nb['x']+8+cw*2.8,cy,steps=6); await pg.mouse.up(); await pg.wait_for_timeout(120); a=await E(evs)
    nb=await pg.locator('#prNotes .prn').bounding_box(); hx=nb['x']+nb['width']+14
    await pg.mouse.move(hx,cy); await pg.mouse.down(); await pg.mouse.move(hx+cw*1.4,cy,steps=6); await pg.mouse.up(); await pg.wait_for_timeout(120); c=await E(evs)
    ok('Verschieben und Länge ziehen rasten auf Achteltriolen', a==[[2.667,1.333]] and c==[[2.667,2.667]], (a,c))
    n0=await E('prTr.events.length'); await pg.click('#prTool .pr-snap'); await pg.mouse.click(vb['x']+cw*13,vb['y']+vb['height']*.8); await pg.wait_for_timeout(120)
    ok('Auswahl: Tipp daneben schließt nur, setzt keine Note', await E('prTr.events.length')==n0 and not await E('prSnapOpen'))
    await pick('8'); await E("()=>{ prTr.events=[{s:15,n:0,l:1,v:.8,a:false,sl:false}]; prSel=prTr.events[0]; prCommit(); }"); await pg.wait_for_timeout(120)
    nb=await pg.locator('#prNotes .prn').bounding_box(); await pg.mouse.move(nb['x']+nb['width']-14,nb['y']+nb['height']/2); await pg.mouse.down(); await pg.mouse.move(nb['x']+nb['width']+20,nb['y']+nb['height']/2,steps=4); await pg.mouse.up(); await pg.wait_for_timeout(120)
    ok('Griff: Note endet spätestens am Pattern-Ende', await E(evs)==[[15,1]], await E(evs))
    await pick('8t'); await s('07_triolen_noten'); await E("prClose()")
    # Wiedergabe, Export, Swing, Akkord, Slide
    HOOK="const o=triggerArpStep,H=[]; triggerArpStep=(t,tr,n,v,sl,hn,mp,a,l,ch)=>{ H.push([t,n,l,ch,!!sl,!!hn]); };"
    r=await E("""async()=>{ gridN=4; clr(); swing=.5; const tr=TT('piano'); tr.events=[0,4/3,8/3].map((x,i)=>({s:evQ(x),n:i,l:evQ(4/3),v:.8})).concat([{s:evQ(4/3),n:7,l:1,v:.8},{s:4.5,n:9,l:.5,v:.8},{s:5,n:10,l:1,v:.8}]); evTouch(tr); """+HOOK+"""
      await renderPatternToWav(); triggerArpStep=o; swing=0; const b=60/bpm, t0=H[0][0]; return H.map(x=>[+((x[0]-t0)/b).toFixed(4),x[1],+x[2].toFixed(3),x[3]]); }""")
    ok('Wiedergabe: Triolen gerade trotz Swing, 32tel im Swing, Akkord auf der Triole', r==[[0,0,1.333,1],[.3333,1,1.333,2],[.3333,7,1,2],[.6667,2,1.333,1],[1.1875,9,.5,1],[1.375,10,1,1]], r)
    r=await E("""async()=>{ clr(); const tr=TT('arp'); tr.events=[{s:0,n:0,l:evQ(4/3),v:.8,sl:true},{s:evQ(4/3),n:3,l:evQ(2/3),v:.8,sl:false},{s:2,n:5,l:.5,v:.8,sl:true},{s:2.5,n:7,l:.5,v:.8}]; evTouch(tr); """+HOOK+"""
      await renderPatternToWav(); triggerArpStep=o; return H.map(x=>[x[4],x[5]]); }""")
    ok('Acid: Slide auch zwischen Triolen- und 32tel-Noten', r==[[False,True],[True,False],[False,True],[True,False]], r)
    r=await E("""async()=>{ clr(); const tr=TT('arp'); tr.muted=false; TRACKS.forEach(t=>t.solo=t===tr); tr.events=[...Array(32).keys()].map(i=>({s:i/2,n:0,l:.5,v:1})); evTouch(tr); const b=await renderPatternToWav(); TRACKS.forEach(t=>t.solo=false); const d=b.getChannelData(0); let pk=0,nan=0; for(const x of d){ if(!(Math.abs(x)<4)) nan++; pk=Math.max(pk,Math.abs(x)); } return [pk>.01,nan]; }""")
    ok('Acid 32tel: hörbar, keine Ausreißer', r==[True,0], r)
    r=await E("""()=>{ clr(); const tr=TT('piano'); tr.events=[{s:evQ(20/3),n:1,l:evQ(2/3),v:.8},{s:15.5,n:2,l:.5,v:.8}]; evTouch(tr); const f=x=>x.map(e=>[e.s,e.l]), a=f(tr.events); const d=JSON.parse(JSON.stringify(collectPatternData('t','t'))); clr(); applyPatternData(d); const b=f(TT('piano').events);
      setPatternLength(32); currentPage=0; selectTrack(TRACKS.indexOf(TT('piano'))); copyCurrentPageToNext(); const c=TT('piano').events.map(e=>+e.s.toFixed(3)); setPatternLength(16); arr.clips={}; arrStamp('piano',0); const k=f(arr.clips.piano[0].events); arr.clips={};
      return [JSON.stringify(a)===JSON.stringify(b),c,JSON.stringify(k)===JSON.stringify(a),TT('piano').steps.map((v,i)=>v>0?i:-1).filter(i=>i>=0)]; }""")
    ok('Speichern, Seite kopieren, Song-Clip behalten die Zeitpunkte', r==[True,[6.667,15.5,22.667,31.5],True,[6,15]], r)
    r=await E("()=>{ clr(); const tr=TT('arp'); setPatternLength(32); tr.events=[{s:evQ(20/3),n:1,l:evQ(2/3),v:.8},{s:20,n:2,l:1,v:.8}]; evTouch(tr); generateAcidBassline(tr,16,32); const ok=tr.events.some(e=>e.s===evQ(20/3)&&e.l===evQ(2/3)); setPatternLength(16); clr(); renderAllForPage(); return ok; }")
    ok('Würfeln einer Seite lässt Triolen-Noten der anderen stehen', r)
    # ---- Melodien beim Umschalten mitziehen (#108) ----
    await E('''()=>{ if(prIsOpen()) prClose(); arr.enabled=false; gridN=4; clr(); put('bd',[0,3]); [['arp',[[0,1,0,1],[1,1,3,0],[2,2,5,0]]],['piano',[[0,2,0,0],[2,2,4,0],[3,1,7,0],[15,1,9,0]]]].forEach(([id,L])=>{ TT(id).events=L.map(([s,l,n,sl])=>({s,l,n,v:.8,a:false,sl:!!sl})); evTouch(TT(id)); }); renderAllForPage(); }''')
    M="[TT('arp'),TT('piano')].map(t=>t.events.map(e=>[+e.s.toFixed(3),+e.l.toFixed(3)]))"; m0=await E(M)
    await pg.click('#lcdPatternBtn'); await pg.wait_for_timeout(250); await pg.click('#gridRow [data-g="6"]'); await s('10_melodien_frage')
    t=await E("document.querySelector('#trSheet').textContent"); ok('Frage nennt die Spuren, noch nichts umgestellt', 'ACID' in t and 'KEYS' in t and 'Ja, mitziehen' in t and await E('gridN')==4, t)
    await pg.click('#grNo'); await pg.wait_for_timeout(200); ok('Melodien: Abbrechen ändert nichts', await E('gridN')==4 and await E(M)==m0)
    await pg.click('#gridRow [data-g="6"]'); await pg.wait_for_timeout(200); await pg.click('#grGo'); await pg.wait_for_timeout(200)
    ok('Nein: nur Drums rücken', await E('gridN')==6 and await E(M)==m0 and await E("on('bd')")==[0,5]); await pg.click('#hmToast button'); await pg.wait_for_timeout(200)
    await pg.click('#gridRow [data-g="6"]'); await pg.wait_for_timeout(200); await pg.click('#grMel'); await pg.wait_for_timeout(250); m1=await E(M)
    ok('Ja: Melodien auf denselben Feldern wie die Drums, Achtel bleiben, Slide-Anschluss bleibt', m1==[[[0,1.333],[1.333,.667],[2,2]],[[0,2],[2,2],[3.333,.667],[15.333,.667]]] and await E("on('bd')")==[0,5], m1)
    await pg.click('#gridRow [data-g="4"]'); await pg.wait_for_timeout(200); await pg.click('#grMel'); await pg.wait_for_timeout(200); ok('Zurück auf Gerade mit Melodien: Original wieder da', await E(M)==m0 and await E('gridN')==4, await E(M))
    await pg.click('#hmToast button'); await pg.wait_for_timeout(200); ok('Rückgängig holt Drums und Melodien zusammen zurück', await E('gridN')==6 and await E(M)==m1)
    r=await E('''()=>{ const e=L=>L.map(([s,l,n,v])=>({s:evQ(s),l:evQ(l),n,v})), f=r=>[r.events.map(x=>[+x.s.toFixed(3),+x.l.toFixed(3),x.n]),r.lost]; return [f(evGridConv(e([[2/3,2/3,1,.5],[4/3,2/3,2,.9]]),4,true,16)), f(evGridConv(e([[.5,.5,1,.8],[15.5,.5,2,.8]]),4,true,16)), f(evGridConv(e([[0,1,1,.8],[0,1,4,.8],[1,1,1,.8]]),5,false,16)), f(evGridConv(e([[15.75,.25,1,.8]]),6,true,16))]; }''')
    ok('Grenzfälle: lautere Note bleibt, 32tel bleiben im geraden Raster, Akkorde bleiben, nichts ragt übers Ende', r==[[[[1,1,2]],1],[[[.5,.5,1],[15.5,.5,2]],0],[[[0,.8,1],[0,.8,4],[.8,1.6,1]],0],[[[15.333,.667,1]],0]], r)
    r=await E('''()=>{ gridN=4; clr(); TT('piano').events=[{s:0,n:0,l:2,v:.8},{s:2,n:0,l:2,v:.8}]; evTouch(TT('piano')); return gridMel(6).length; }''')
    ok('Nur Achtel: keine Frage nötig', r==0); await pg.click('#patternsOverlayCloseBtn')
    ok('Schrift überall ≥ 11 px (#19)', not fz.bad, fz.bad)
    ok('Keine Konsolenfehler', not errs, errs)
    await b.close()
  print('\n'+str(sum(1 for r in res if r.startswith('PASS')))+'/'+str(len(res)))
  sys.exit(0 if all(r.startswith('PASS') for r in res) else 1)
asyncio.run(main())
