# Drumstar-Test (Playwright, headless): Metronom (#100) – Einstieg über Einstellungen, Takt/Betonung, Klänge
# (Cowbell-Aufnahme lädt), Zeitplan (Abstände = Tempo, Betonung 7/4 2+2+3), Pendel/Lampen folgen dem Schlag,
# Tempo vom Beat, Speichern, Sheet zu = aus, Transport-Start stoppt das Metronom.
import asyncio, sys
from playwright.async_api import async_playwright
URL=sys.argv[1] if len(sys.argv)>1 else 'http://localhost:8768/index.html'; OUT=sys.argv[2] if len(sys.argv)>2 else '.'; res=[]
def ok(n,c,x=''): res.append(('PASS ' if c else 'FAIL ')+n+(' '+str(x) if x else '')); print(res[-1],flush=True)
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(args=['--autoplay-policy=no-user-gesture-required'])
    pg=await b.new_page(viewport={'width':360,'height':780},device_scale_factor=2); errs=[]
    pg.on('pageerror',lambda e:errs.append(str(e)[:200]))
    await pg.goto(URL,wait_until='domcontentloaded'); await pg.wait_for_timeout(1800)
    await pg.evaluate("localStorage.removeItem('mrm44_met'); window.__c=[]; const _c=metClick; metClick=function(t,lv){ window.__c.push([t,lv,MET.klang]); return _c(t,lv); }; 1")
    await pg.click('#settingsBtn'); await pg.wait_for_timeout(300)
    ok('Werkzeug „Metronom“ sichtbar', await pg.is_visible('#metToolBtn'))
    await pg.click('#metToolBtn'); await pg.wait_for_timeout(400)
    ok('Metronom-Sheet offen', await pg.evaluate("$id('metSheet').classList.contains('open') && !$id('setSheet').classList.contains('open')"))
    ok('Tempo vom Beat übernommen', await pg.evaluate("MET.bpm===bpm && $id('metV').textContent==String(bpm) && $id('metSync').classList.contains('on')"), await pg.evaluate('[MET.bpm,bpm]'))
    # 7/4 mit 2+2+3, 150 BPM
    await pg.click('#metTakt button[data-n="7"]'); await pg.wait_for_timeout(100)
    ok('Betonung für 7/4 sichtbar (3 Wahlen)', await pg.evaluate("!$id('metGrpBox').hidden && $id('metGrp').children.length===3"))
    await pg.click('#metGrp button[data-i="2"]')
    ok('7/4 2+2+3 → Stufen 2010100', await pg.evaluate("MET.lv.join('')==='2010100'"), await pg.evaluate("MET.lv.join('')"))
    ok('7 Lampen', await pg.evaluate("$id('metBody').querySelectorAll('.met-bl').length===7"))
    await pg.evaluate("metSetBpm(150)")
    ok('Tempo von Hand → „vom Beat“ aus', await pg.evaluate("MET.bpm===150 && !$id('metSync').classList.contains('on')"))
    await pg.click('#metGo'); await pg.wait_for_timeout(3400)
    c=await pg.evaluate('window.__c')
    d=[round(c[i+1][0]-c[i][0],4) for i in range(len(c)-1)]
    ok('Schläge im Abstand 0,4 s (150 BPM)', len(c)>=8 and all(abs(x-0.4)<1e-3 for x in d), d[:5])
    ok('Betonung im Lauf 2,0,1,0,1,0,0,2…', ''.join(str(x[1]) for x in c[:8])=='20101002', ''.join(str(x[1]) for x in c[:8]))
    st=await pg.evaluate("({run:MET.run, cb:MTU.cb, ang:MTU.ang, lit:[...$id('metBody').querySelectorAll('.met-bl')].filter(e=>e.getAttribute('opacity')==='1').length, go:$id('metGo').textContent.trim()})")
    ok('Läuft: Pendel bewegt, eine Lampe an, Taste STOPP', st['run'] and st['cb']>=3 and abs(st['ang'])<=40.01 and st['lit']==1 and st['go']=='STOPP', st)
    await pg.screenshot(path=f'{OUT}/metronom.png')
    # Klänge
    await pg.click('#metKlang button[data-k="cow"]')
    await pg.wait_for_function('MET.cow', timeout=5000)
    ok('Cowbell-Aufnahme geladen', await pg.evaluate("MET.cow && MET.cow.duration>0.9"), await pg.evaluate("MET.cow&&MET.cow.duration"))
    n0=len(await pg.evaluate('window.__c')); await pg.wait_for_timeout(1000)
    ok('Cowbell spielt', any(x[2]=='cow' for x in (await pg.evaluate('window.__c'))[n0:]))
    for k in ['klick','holz','glocke']:
      await pg.click(f'#metKlang button[data-k="{k}"]'); await pg.wait_for_timeout(500)
    ok('Keine Fehler beim Klangwechsel', not errs, errs[:2])
    # Transport-Start stoppt Metronom
    await pg.evaluate("TRANSPORT_HOOKS.start.forEach(f=>f())")
    ok('Beat-Start stoppt das Metronom', await pg.evaluate("!MET.run && $id('metGo').textContent.trim()==='START'"))
    # Speichern
    s=await pg.evaluate("JSON.parse(localStorage.getItem('mrm44_met'))")
    ok('Einstellungen gespeichert', s and s['bpm']==150 and s['beats']==7 and s['gi']==2 and s['klang']=='glocke' and s['sync']==False, s)
    # Sheet zu = aus
    await pg.click('#metGo'); await pg.wait_for_timeout(300); await pg.click('#metX'); await pg.wait_for_timeout(300)
    ok('✕: Sheet zu, Metronom aus', await pg.evaluate("!$id('metSheet').classList.contains('open') && !MET.run"))
    await pg.click('#settingsBtn'); await pg.wait_for_timeout(200); await pg.click('#metToolBtn'); await pg.wait_for_timeout(300)
    ok('Wieder offen: 7/4 2+2+3, 150 BPM', await pg.evaluate("MET.bpm===150 && MET.lv.join('')==='2010100' && $id('metGrp').querySelector('.on').textContent==='2+2+3'"))
    await pg.click('#metBack'); await pg.wait_for_timeout(300)
    ok('Zurück: Einstellungen offen', await pg.evaluate("$id('setSheet').classList.contains('open') && !$id('metSheet').classList.contains('open')"))
    ok('Keine JS-Fehler', not errs, errs[:3])
    await b.close()
  fails=[r for r in res if r.startswith('FAIL')]
  print(f'\n{len(res)-len(fails)}/{len(res)} bestanden'); sys.exit(1 if fails else 0)
asyncio.run(main())
