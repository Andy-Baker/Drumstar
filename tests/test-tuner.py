# Drumstar-Test (Playwright, headless): Stimmgerät (#97) – Einstieg über Einstellungen und Easter Egg,
# Erkennung mit Fake-Mikro (synthetische E2-Saite, gestimmt), Nadel, LEDs, Bing, Kammerton, Mikro aus beim Schließen.
# Start über tests/run.py. Direkt: python3 test-tuner.py URL AUSGABEORDNER
import asyncio, sys, math, random, struct, tempfile, os, wave
from playwright.async_api import async_playwright
URL=sys.argv[1] if len(sys.argv)>1 else 'http://localhost:8768/index.html'; OUT=sys.argv[2] if len(sys.argv)>2 else '.'; res=[]
def ok(n,c,x=''): res.append(('PASS ' if c else 'FAIL ')+n+(' '+str(x) if x else '')); print(res[-1],flush=True)

def make_wav(path):
  # Gitarrensaite E2 (82,41 Hz) gestimmt: Obertöne leicht gestreckt, Anschlag, Ausklingen; 0,5 s Stille, 4 s Ton, 1,5 s Stille
  sr=48000; f0=440*2**((40-69)/12); random.seed(3); out=[]
  for i in range(int(sr*0.5)): out.append((random.random()-.5)*0.002)
  for i in range(int(sr*4)):
    t=i/sr; v=0
    for h in range(1,8): v+=math.sin(2*math.pi*h*f0*math.sqrt(1+1.2e-4*h*h)*t)*(0.6 if h==1 else 1/h)*math.exp(-t*(0.5+0.15*h))
    out.append(0.25*v*min(1,t/0.004)+(random.random()-.5)*0.002)
  for i in range(int(sr*1.5)): out.append((random.random()-.5)*0.002)
  w=wave.open(path,'wb'); w.setnchannels(1); w.setsampwidth(2); w.setframerate(sr)
  w.writeframes(b''.join(struct.pack('<h',int(max(-1,min(1,x))*32767)) for x in out)); w.close()

async def main():
  wav=os.path.join(tempfile.mkdtemp(),'saite.wav'); make_wav(wav)
  async with async_playwright() as p:
    b=await p.chromium.launch(args=['--autoplay-policy=no-user-gesture-required','--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream','--use-file-for-fake-audio-capture='+wav])
    ctx=await b.new_context(viewport={'width':360,'height':780},device_scale_factor=2,permissions=['microphone'])
    pg=await ctx.new_page(); errs=[]
    pg.on('pageerror',lambda e:errs.append(str(e)[:200]))
    await pg.goto(URL,wait_until='domcontentloaded'); await pg.wait_for_timeout(1800)
    await pg.evaluate("localStorage.removeItem('mrm44_tunRef'); localStorage.removeItem('mrm44_tunSnd'); window.__bing=0; window.__bt=[]; const _b=playTuneBing; playTuneBing=function(){ window.__bing++; window.__bt.push(Math.round(performance.now())); return _b(); }; 1")   # „; 1“: sonst ruft Playwright die zuletzt zugewiesene Funktion auf
    # --- Einstieg A: Einstellungen → Werkzeuge
    await pg.click('#settingsBtn'); await pg.wait_for_timeout(300)
    ok('Einstellungen: Werkzeug „Stimmgerät“ sichtbar', await pg.is_visible('#tunToolBtn'))
    await pg.click('#tunToolBtn'); await pg.wait_for_timeout(400)
    ok('Stimmgerät-Sheet offen, Einstellungen zu', await pg.evaluate("$id('tunSheet').classList.contains('open') && !$id('setSheet').classList.contains('open')"))
    await pg.wait_for_function('TUN.on', timeout=5000)
    ok('Mikro läuft', await pg.evaluate('TUN.on'))
    await pg.screenshot(path=f'{OUT}/tuner-start.png')
    # --- Erkennung: Ton kommt in der Schleife (6 s); auf E2 + PASST warten
    got=None
    for _ in range(60):
      got=await pg.evaluate("({nt:$id('tunBody').querySelector('.tun-nt').textContent, st:$id('tunSt').textContent, ledO:$id('tunBody').querySelector('.tun-led[data-l=O]').getAttribute('opacity'), th:TUN.N.th, hit:!!$id('tunStrs').querySelector('.hit[data-s=\"0\"]')})")
      if got['st']=='PASST': break
      await pg.wait_for_timeout(150)
    ok('Erkannt: E2, PASST, grüne LED, Saite „E tief“ markiert', got['nt']=='E2' and got['st']=='PASST' and got['ledO']=='1' and got['hit'], got)
    await pg.wait_for_timeout(500)
    th=await pg.evaluate('TUN.N.th')
    ok('Nadel steht in der Mitte (±5°)', abs(th)<5, round(th,2))
    await pg.screenshot(path=f'{OUT}/tuner-passt.png')
    await pg.wait_for_timeout(800)
    bt=await pg.evaluate('window.__bt')   # Datei läuft in Schleife (alle 6 s ein Anschlag): höchstens ein Bing je Anschlag
    ok('Bing kam, höchstens einer je Anschlag', len(bt)>=1 and all(b-a>3000 for a,b in zip(bt,bt[1:])), bt)
    # Ohne Ton fällt die Nadel an den Anschlag
    for _ in range(50):
      if await pg.evaluate("TUN.N.tgt===TUN_PIN && Math.abs(TUN.N.th-TUN_PIN)<1"): break
      await pg.wait_for_timeout(150)
    ok('Ohne Ton: Nadel am Anschlagstift links', await pg.evaluate("Math.abs(TUN.N.th-TUN_PIN)<1"), await pg.evaluate('TUN.N.th'))
    # --- Ton aus: kein Bing beim nächsten Anschlag
    await pg.click('#tunSnd'); b0=await pg.evaluate('window.__bing')
    ok('Ton aus gespeichert', await pg.evaluate("localStorage.getItem('mrm44_tunSnd')==='0'"))
    await pg.wait_for_timeout(6500)
    ok('Ton aus: kein Bing mehr', await pg.evaluate('window.__bing')==b0, await pg.evaluate('window.__bing'))
    await pg.click('#tunSnd')
    # --- Kammerton ≠ 440 auffällig + gespeichert
    await pg.click('#tunRef button[data-d="1"]')
    ok('Kammerton 441 markiert und gespeichert', await pg.evaluate("$id('tunRefV').textContent==='441' && $id('tunRef').classList.contains('off') && localStorage.getItem('mrm44_tunRef')==='441'"))
    await pg.click('#tunRef button[data-d="-1"]')
    ok('Kammerton 440 wieder normal', await pg.evaluate("!$id('tunRef').classList.contains('off')"))
    # --- Zurück → Einstellungen, Mikro aus
    await pg.click('#tunBack'); await pg.wait_for_timeout(300)
    ok('Zurück: Einstellungen offen, Mikro aus', await pg.evaluate("$id('setSheet').classList.contains('open') && !$id('tunSheet').classList.contains('open') && !TUN.on"))
    await pg.click('#setX'); await pg.wait_for_timeout(300)
    # --- Easter Egg: Beat-Anzeige 1 s halten
    box=await pg.query_selector('#lcdPatternBtn'); bb=await box.bounding_box()
    await pg.mouse.move(bb['x']+bb['width']/2, bb['y']+bb['height']/2); await pg.mouse.down(); await pg.wait_for_timeout(1200); await pg.mouse.up(); await pg.wait_for_timeout(400)
    ok('Halten 1 s: Stimmgerät offen, Beats-Fenster nicht', await pg.evaluate("$id('tunSheet').classList.contains('open') && !patternsOverlay.classList.contains('open')"))
    await pg.wait_for_function('TUN.on', timeout=5000)
    await pg.click('#tunX'); await pg.wait_for_timeout(300)
    ok('✕: Sheet zu, Mikro aus', await pg.evaluate("!$id('tunSheet').classList.contains('open') && !TUN.on"))
    await pg.click('#lcdPatternBtn'); await pg.wait_for_timeout(400)
    ok('Kurz tippen: Beats-Fenster wie bisher', await pg.evaluate("patternsOverlay.classList.contains('open') && !$id('tunSheet').classList.contains('open')"))
    ok('Keine JS-Fehler', not errs, errs[:3])
    await b.close()
  fails=[r for r in res if r.startswith('FAIL')]
  print(f'\n{len(res)-len(fails)}/{len(res)} bestanden'); sys.exit(1 if fails else 0)
asyncio.run(main())
