# Drumstar-Audiotest (Playwright + OfflineAudioContext): Signal rein, Signal raus, Kennzahlen prüfen.
# Start über tests/run.py (setzt tests/hook.js ein).
# Keys:  kein Pegelsprung beim Notenende, Hammer nicht hell/laut ("Hi-Hat"), kein Grundton-Wumms, kein Clipping/NaN.
# Drums: jede Stimme jedes Kits, FM-Worklet (live) und nativer Pfad (WAV-Export): klingt, kein NaN, sauberes Ausklingen.
# Acid:  über den echten WAV-Export: Cutoff/Resonanz wirken, Accent lauter, max. Resonanz ohne Clipping/NaN.
import asyncio, sys, math, os
import numpy as np
from playwright.async_api import async_playwright
URL=sys.argv[1]; res=[]
def ok(n,c,x=''): res.append(('PASS ' if c else 'FAIL ')+n+(' '+str(x) if x else '')); print(res[-1],flush=True)
JS="""async ([sound,n,vel,hold])=>{
 const sr=48000, c=new OfflineAudioContext(2,sr*1.6,sr); __setCtx(c);
 const tr=__T.find(t=>t.id==='piano'); const ob=tr.bus, os=tr.sound; tr.bus=c.destination; tr.sound=sound;
 __pv(tr,0.05,n,vel,hold); const b=await c.startRendering(); tr.bus=ob; tr.sound=os;
 const L=b.getChannelData(0), R=b.getChannelData(1), x=new Float32Array(L.length); for(let i=0;i<L.length;i++) x[i]=L[i]+R[i];
 const pk=(a,z)=>{let m=0; for(let i=Math.floor(a*sr);i<Math.floor(z*sr);i++) m=Math.max(m,Math.abs(x[i])); return m;};
 let nan=false; for(const v of x) if(!isFinite(v)) {nan=true;break;}
 // Grundton-Pegel per Goertzel in 40-ms-Fenstern
 const f0=55*Math.pow(2,(tr.rootNote+n+12)/12);
 const gz=(t)=>{const s=Math.floor(t*sr),N=1920,w=2*Math.PI*f0/sr; let s1=0,s2=0; for(let i=0;i<N;i++){const h=0.5-0.5*Math.cos(2*Math.PI*i/N); const s0=x[s+i]*h+2*Math.cos(w)*s1-s2; s2=s1; s1=s0;} return Math.sqrt(s1*s1+s2*s2-2*Math.cos(w)*s1*s2);};
 // Anteil über 4 kHz in den ersten ~43 ms (FFT 2048, Hann) – Klaviertöne bis n=12 haben dort keine Teiltöne, nur der Hammer
 const N=2048, re=new Float64Array(N), im=new Float64Array(N), s0=Math.floor(0.05*sr);
 for(let i=0;i<N;i++) re[i]=x[s0+i]*(0.5-0.5*Math.cos(2*Math.PI*i/N));
 for(let i=1,j=0;i<N;i++){ let bit=N>>1; for(;j&bit;bit>>=1) j^=bit; j^=bit; if(i<j){ [re[i],re[j]]=[re[j],re[i]]; } }
 for(let len=2;len<=N;len<<=1){ const ang=-2*Math.PI/len; for(let i=0;i<N;i+=len) for(let k=0;k<len/2;k++){ const wr=Math.cos(ang*k), wi=Math.sin(ang*k), a=i+k, c=i+k+len/2, tr_=re[c]*wr-im[c]*wi, ti=re[c]*wi+im[c]*wr; re[c]=re[a]-tr_; im[c]=im[a]-ti; re[a]+=tr_; im[a]+=ti; } }
 let eh=0,et=0; for(let k=1;k<N/2;k++){ const e=re[k]*re[k]+im[k]*im[k]; et+=e; if(k*sr/N>4000) eh+=e; }
 return {nan, peak:pk(0,1.6), before:pk(0.05+hold-0.01,0.05+hold), after:pk(0.05+hold,0.05+hold+0.05),
         fund:[gz(0.055),gz(0.15)], hf:10*Math.log10((eh+1e-12)/(et+1e-12))};}"""
JS_NODES="""async ()=>{
 const sr=48000, tr=__T.find(t=>t.id==='piano'), ob=tr.bus, os=tr.sound; tr.sound='piano';
 const P=BaseAudioContext.prototype, keep={}; let cnt=0, bs=0;
 for(const m of ['createOscillator','createGain','createBiquadFilter','createBufferSource','createStereoPanner']){ keep[m]=P[m]; P[m]=function(){cnt++; if(m==='createBufferSource') bs++; return keep[m].apply(this,arguments);}; }
 let mn=1e9, mx=0;
 for(const n of [-24,-12,0,7,12,24,36]){ const c=new OfflineAudioContext(2,sr*0.2,sr); __setCtx(c); tr.bus=c.destination; cnt=0; __pv(tr,0.01,n,0.85,null); mn=Math.min(mn,cnt); mx=Math.max(mx,cnt); }
 for(const m in keep) P[m]=keep[m];
 const c=new OfflineAudioContext(2,sr*0.5,sr); __setCtx(c); tr.bus=c.destination; [12,16,19].forEach(n=>__pv(tr,0.02,n,1.0,null));
 const b=await c.startRendering(); tr.bus=ob; tr.sound=os; const L=b.getChannelData(0),R=b.getChannelData(1); let pk=0; for(let i=0;i<L.length;i++) pk=Math.max(pk,Math.abs(L[i]+R[i]));
 return {min:mn, max:mx, chord:pk, bs};}"""
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(args=['--autoplay-policy=no-user-gesture-required','--js-flags=--expose-gc']); pg=await b.new_page(); errs=[]
    pg.on('pageerror',lambda e:errs.append(str(e)[:200]))
    await pg.goto(URL,wait_until='domcontentloaded'); await pg.wait_for_timeout(1500)
    for sound in ['piano','rhodes']:
      for n in [0,12,24]:
        for hold in [0.15,1.0]:
          r=await pg.evaluate(JS,[sound,n,0.85,hold]); tag=f'{sound} n={n} hold={hold}s'
          jump=20*math.log10((r['after']+1e-9)/(r['before']+1e-9))
          ok(f'{tag}: kein Pegelsprung beim Notenende', jump<1.5, f'{jump:+.1f} dB')
          ok(f'{tag}: kein Clipping/NaN', not r['nan'] and r['peak']<0.95, round(r['peak'],3))
      for n in [0,12]:
        r=await pg.evaluate(JS,[sound,n,0.85,1.0])
        drop=20*math.log10((r['fund'][1]+1e-9)/(r['fund'][0]+1e-9))
        ok(f'{sound} n={n}: Grundton nach 100 ms > -3 dB (kein Wumms)', drop>-3, f'{drop:+.1f} dB')
        if sound=='piano': ok(f'piano n={n}: Hochton-Anteil Anschlag < -45 dB (kein Hi-Hat)', r['hf']<-45, f"{r['hf']:.1f} dB")
    # v90 (#48): Last pro Piano-Note (vorher bis 28 Knoten, Akkord am Handy -> Aussetzer/Plopp beim Anschlag)
    r=await pg.evaluate(JS_NODES)
    ok('piano: höchstens 16 Audio-Knoten pro Note', r['max']<=16, f"{r['min']}–{r['max']}")
    ok('piano: kein Hammer-Rauschen (#48, Plopp/Hi-Hat am Handy-Lautsprecher)', r['bs']==0, r['bs'])
    ok('piano: Dur-Akkord v=1 Spitze < 0.75 (kein Anschlag-Stoß in den Master)', r['chord']<0.75, round(r['chord'],3))
    # ---------- Drums ----------
    kits=await pg.evaluate("__audio.kits()"); ids=await pg.evaluate("__audio.drumIds()")
    for kit in kits:
      for wk in [False, True]:
        for vid in ids:
          r=await pg.evaluate("([i,k,w])=>__audio.drum(i,k,w,4)",[vid,kit,wk])
          if 'skip' in r: continue
          x=np.array(r['x']); sr=r['sr']; pk=float(np.abs(x).max()); tag=f"{kit} {'Worklet' if wk else 'nativ'} {vid}"
          if not np.isfinite(x).all() or pk<1e-3: ok(f'{tag}: klingt, kein NaN', False, round(pk,4)); continue
          end=np.where(np.abs(x)>pk*1e-3)[0][-1]; tail=20*math.log10(np.abs(x[max(0,end-int(0.004*sr)):end+1]).max()/pk)
          # v68: Worklet-Stimmen klingen bis -45 dB aus und blenden 20 ms weich aus (vorher bei -10…-30 dB abgeschnitten)
          ok(f'{tag}: klingt sauber aus (letzte 4 ms < -35 dB)', tail<-35, f'{tail:.1f} dB')
    ok('Drums: alle Stimmen gerendert', True, f'{len(kits)} Kits × {len(ids)} Stimmen × 2 Pfade')
    # Live = Export: Ausklang-Ende der Kick über den WAV-Export muss dem Worklet-Render entsprechen (seit v67 gleicher Pfad)
    def tail_db(x,sr):
      x=np.array(x); pk=np.abs(x).max(); end=np.where(np.abs(x)>pk*1e-3)[0][-1]
      return 20*math.log10(np.abs(x[max(0,end-int(0.004*sr)):end+1]).max()/pk), end/sr
    for kit in ['rock','fm909']:
      lv=await pg.evaluate("([i,k,w])=>__audio.drum(i,k,w,4)",['bd',kit,True]); ex=await pg.evaluate("([i,k])=>__audio.exportDrum(i,k)",['bd',kit])
      (tl,dl),(te,de)=tail_db(lv['x'],lv['sr']),tail_db(ex['x'],ex['sr'])
      ok(f'{kit} bd: WAV-Export endet wie live (Worklet)', te<tl+6 and abs(dl-de)<0.05, f'live {tl:.0f} dB @{dl:.2f}s, Export {te:.0f} dB @{de:.2f}s')
    # ---------- Sample-Kits (Studio, Studio 67, Hybrid, Rusty, Vintage) über den WAV-Export ----------
    S=lambda d:{k:{str(a):b for a,b in v.items()} for k,v in d.items()}
    async def exp(kit,pat):
      r=await pg.evaluate("([k,p])=>__audio.exportPattern(k,p,100)",[kit,S(pat)]); return np.array(r['x']), r['peakCh']
    db=lambda v:20*math.log10(v+1e-12)
    G={'bd':{0:4,7:2,8:3,10:3},'sd':{4:4,12:4,6:1,15:2},'ch':{0:4,2:3,4:4,6:3,8:4,10:3,12:4,14:3}}
    F={'cy':{0:4},'bd':{0:4,4:3,8:3,14:3},'sd':{4:4,8:3,9:2,10:3},'ch':{2:3,4:3,6:3},'ht':{11:3,12:4},'lt':{13:3,14:4,15:3},'rs':{2:3},'oh':{6:3}}
    xr,_=await exp('rock',G); xrf,_=await exp('rock',F)
    await pg.evaluate("__audio.smpOpt({vari:0,rr:false})")  # reproduzierbar messen
    pg0=pg
    for k in await pg.evaluate("__audio.smpKits()"):
      if os.environ.get('KITS') and k['id'] not in os.environ['KITS'].split(','): continue
      if pg is not pg0: await pg.close()
      pg=await b.new_page(); pg.on('pageerror',lambda e:errs.append(str(e)[:200])); await pg.goto(URL,wait_until='domcontentloaded'); await pg.wait_for_timeout(800)  # je Kit frische Seite: Audio-Speicher
      await pg.evaluate("__audio.smpOpt({vari:0,rr:false})")
      kid=k['id']; st=await pg.evaluate("k=>__audio.smpLoad(k)",kid)
      ok(f'{kid}: Samples geladen', st['state']=='ready' and st['n']==12*len(k['voices']), f"{st['n']} Slots")
      for vid in k['voices']:
        pk=[]  # leise gerendert (unter dem Master-Kompressor), Energie der ersten 80 ms ab Anschlag
        for v in [1,2,3,4]:
          r=await pg.evaluate("([k,p])=>__audio.exportPattern(k,p,100,0.2)",[kid,S({vid:{0:v}})]); x=np.array(r['x']); sr=r['sr']
          o=int(np.argmax(np.abs(x)>np.abs(x).max()*0.05)); pk.append(db(np.sqrt((x[o:o+int(0.08*sr)]**2).mean())))
        ok(f'{kid} {vid}: 4 Stufen werden lauter (je ≥ +1,5 dB)', all(pk[i+1]-pk[i]>=1.5 for i in range(3)), ' / '.join(f'{p:.0f}' for p in pk))
      for name,pat,ref in [('Groove',G,xr),('Fill',F,xrf)]:
        xs,pcs=await exp(kid,pat); d=db(np.sqrt((xs**2).mean()))-db(np.sqrt((ref**2).mean()))
        tol=3 if name=='Groove' else 5  # Fill: gedämpfte Kits klingen kürzer aus
        ok(f'{kid} {name}: so laut wie Rock Kit (±{tol} dB)', abs(d)<tol, f'{d:+.1f} dB')
        ok(f'{kid} {name}: kein NaN/Clipping', np.isfinite(xs).all() and pcs<0.99, round(pcs,3))
    if pg is not pg0: await pg.close()
    pg=pg0; await pg.evaluate("__audio.smpLoad('studio')")  # Export wartet nicht aufs Laden
    # Optionen: Layer aus = Stufen nur über Lautstärke, Variation an = Schläge unterscheiden sich
    await pg.evaluate("__audio.smpOpt({layers:false})"); a1,_=await exp('studio',{'sd':{0:2}}); a2,_=await exp('studio',{'sd':{0:4}})
    await pg.evaluate("__audio.smpOpt({layers:true})"); b1,_=await exp('studio',{'sd':{0:2}})
    ok('Option Layer aus: leise Stufe = gleiche Aufnahme, nur leiser', abs(db(np.abs(a1).max())-db(np.abs(a2).max())+12)<4 and np.abs(a1).max()>0, f'{db(np.abs(a1).max())-db(np.abs(a2).max()):+.0f} dB')
    await pg.evaluate("__audio.smpOpt({vari:50,rr:true})")
    rt=await pg.evaluate("__audio.smpOptRoundTrip({layers:false,rr:false,vari:10,room:0.4})")
    ok('Klang-Optionen mit Pattern gespeichert', rt['saved']=={'layers':False,'rr':False,'vari':10,'room':0.4}, rt['saved'])
    ok('Pattern ohne Optionen → Standard', rt['old']['layers'] is True and rt['old']['vari']==50, rt['old'])
    await pg.evaluate("__audio.smpOpt({layers:true,rr:true,vari:50,room:0.22})")
    v1,_=await exp('studio',{'sd':{0:3}}); v2,_=await exp('studio',{'sd':{0:3}})
    ok('Option Variation/Round Robin an: zwei gleiche Schläge klingen verschieden', float(np.abs(v1-v2).max())>1e-3)
    # #42: Gruppe stumm muss auch den Kit-Raum stummschalten (Raum lief direkt auf den Master)
    await pg.evaluate("s=>__ev(s)","(()=>{ grps.drums.muted=true; })()")
    m,_=await exp('studio',{'sd':{0:4},'bd':{4:4}})
    await pg.evaluate("s=>__ev(s)","(()=>{ grps.drums.muted=false; })()")
    u,_=await exp('studio',{'sd':{0:4},'bd':{4:4}})
    ok('Sample-Kit: Drums-Gruppe stumm = auch Raum still (#42)', float(np.abs(m).max())<1e-5 and float(np.abs(u).max())>1e-3, f'stumm {db(float(np.abs(m).max())+1e-12):.0f} dB, an {db(float(np.abs(u).max())):.0f} dB')
    x,_=await exp('studio',{'hc':{0:3},'cb':{4:3}})
    ok('Sample-Kits: Clap/Cowbell ohne Aufnahme spielen den Rock-Synth', db(np.abs(x).max())>-30, f'{db(np.abs(x).max()):.0f} dB')
    # ---------- #12: Export wartet aufs Laden, Song-Export mit Samples ----------
    await pg.evaluate("__audio.smpOpt({layers:true,rr:false,vari:0,room:0.22})")
    ref,_=await exp('studio',{'sd':{0:3}})
    left=await pg.evaluate("__audio.smpDrop()"); x,_=await exp('studio',{'sd':{0:3}})
    ok('Export bei noch nicht geladenem Kit: wartet und spielt die Samples', 'studio' not in left and len(x)==len(ref) and float(np.abs(x-ref).max())<1e-3, f'Abw. {float(np.abs(x-ref).max()):.4f}')
    r=await pg.evaluate("([k,c,n])=>__audio.exportSong(k,c,n,100)",['studio',{'sd':[{'start':0,'steps':{'0':3}},{'start':2,'steps':{'0':3}}],'rd':[{'start':3,'steps':{'0':3},'notes':{'0':1}}]},4])
    xs=np.array(r['x']); sr=r['sr']; bar=int(60/100*4*sr); t0=int(0.05*sr)
    seg=lambda i:xs[t0+i*bar:t0+i*bar+int(0.3*sr)]
    e=[db(np.sqrt((seg(i)**2).mean())) for i in range(4)]
    ok('Song-Export mit Samples: Clips in Takt 1 und 3 klingen, Takt 2 leer', e[0]>-40 and e[2]>-40 and e[1]<e[0]-30, ' / '.join(f'{v:.0f}' for v in e))
    ok('Song-Export: Takt 3 = gleicher Schlag wie im Pattern-Export auf der Eins (kein Kompressor-Einschwingen)', abs(e[2]-db(np.sqrt((ref[t0:t0+int(0.3*sr)]**2).mean())))<1.5 and float(np.abs(seg(2)[:int(0.05*sr)]-ref[t0:t0+int(0.05*sr)]).max())<0.05, f'{e[2]:.1f} dB')
    xb,_=await exp('studio',{'rb':{0:3}}); xf,_=await exp('studio',{'rd':{0:3}}); n=int(0.3*sr)
    cb=float(np.abs(seg(3)-xb[t0:t0+n]).max()); cf=float(np.abs(seg(3)-xf[t0:t0+n]).max())
    ok('Song-Export: Spielweise im Clip (Ride Bell) wird gespielt', cb<cf and np.isfinite(xs).all(), f'Abw. zu Bell {cb:.3f}, zu Fläche {cf:.3f}')
    await pg.evaluate("__audio.smpOpt({layers:true,rr:true,vari:50,room:0.22})")
    await pg.evaluate("__audio.smpLoad('vintage')"); x,_=await exp('vintage',{'cy':{0:4}})
    ok('Vintage: Crash ohne eigene Aufnahme kommt aus Studio', db(np.abs(x).max())>-20, f'{db(np.abs(x).max()):.0f} dB')
    # ---------- Ride + Spielweisen (v72) ----------
    def tail(x,sr,t0,t1): o=int(np.argmax(np.abs(x)>np.abs(x).max()*0.05)); return db(np.sqrt((x[o+int(t0*sr):o+int(t1*sr)]**2).mean()))
    sr=44100; await pg.evaluate("__audio.smpOpt({room:0})")  # ohne Raum: Ausklang der Aufnahme selbst
    for kit in ['rock','fm909','studio']:
      xr_,_=await exp(kit,{'rd':{0:3}}); xb_,_=await exp(kit,{'rb':{0:3}})
      ok(f'{kit}: Ride Fläche und Bell klingen', db(np.abs(xr_).max())>-30 and db(np.abs(xb_).max())>-30 and np.isfinite(xr_).all(), f'{db(np.abs(xr_).max()):.0f} / {db(np.abs(xb_).max()):.0f} dB')
      ok(f'{kit}: Bell ≠ Fläche', float(np.abs(xr_[:sr]-xb_[:sr]).max())>1e-2)
      xc,_=await exp(kit,{'ch':{0:3}}); xl,_=await exp(kit,{'hl':{0:3}}); xp,_=await exp(kit,{'hf':{0:3}})
      ok(f'{kit}: Hi-Hat locker klingt länger als zu', tail(xl,sr,0.15,0.4)>tail(xc,sr,0.15,0.4)+4, f'{tail(xc,sr,0.15,0.4):.0f} → {tail(xl,sr,0.15,0.4):.0f} dB')
      ok(f'{kit}: Hi-Hat Pedal leiser als zu', db(np.abs(xp).max())<db(np.abs(xc).max()), f'{db(np.abs(xc).max()):.0f} → {db(np.abs(xp).max()):.0f} dB')
    # ---------- Crash abstoppen (#56): Kurz < 1/16 < 1/8 < frei, Greifzeit nach Tempo (100 BPM: 1 Step = 0,15 s) ----------
    await pg.evaluate("__audio.smpOpt({rr:false,vari:0})")
    for kit in ['rock','real808','studio']:
      xs={k:(await exp(kit,{k:{0:3}}))[0] for k in ['cy','cy1','cy2','cy3']}
      o=int(np.argmax(np.abs(xs['cy'])>np.abs(xs['cy']).max()*0.05))  # Anschlag (alle Stufen starten gleich)
      e=lambda q,t0,t1:db(np.sqrt((q[o+int(t0*sr):o+int(t1*sr)]**2).mean())+1e-12)
      ok(f'{kit}: Crash Kurz still ab 0,1 s, 1/16 klingt noch', e(xs['cy1'],0.11,0.14)<e(xs['cy2'],0.11,0.14)-15, f"{e(xs['cy1'],0.11,0.14):.0f} / {e(xs['cy2'],0.11,0.14):.0f} dB")
      ok(f'{kit}: Crash 1/16 gegriffen nach einem Step, 1/8 klingt noch', e(xs['cy2'],0.21,0.28)<e(xs['cy3'],0.21,0.28)-15, f"{e(xs['cy2'],0.21,0.28):.0f} / {e(xs['cy3'],0.21,0.28):.0f} dB")
      ok(f'{kit}: Crash 1/8 gegriffen nach zwei Steps, frei klingt weiter', e(xs['cy3'],0.36,0.6)<e(xs['cy'],0.36,0.6)-15 and all(np.isfinite(v).all() for v in xs.values()), f"{e(xs['cy3'],0.36,0.6):.0f} / {e(xs['cy'],0.36,0.6):.0f} dB")
      d=[e(xs[k],0,0.04)-e(xs['cy'],0,0.04) for k in ['cy1','cy2','cy3']]
      ok(f'{kit}: Anschlag in allen Stufen wie frei', max(map(abs,d))<1.5, ' / '.join(f'{v:+.1f}' for v in d)+' dB')
    await pg.evaluate("__audio.smpOpt({rr:true,vari:50})")
    await pg.evaluate("__audio.smpLoad('rusty')")
    await pg.evaluate("__audio.smpOpt({rr:false,vari:0})")  # ohne Zufall: Round Robin/Variation ließen den Vergleich flackern (~25 % FAIL)
    x,_=await exp('rusty',{'hl':{0:3},'ch':{1:3}}); y,_=await exp('rusty',{'hl':{0:3}}); z,_=await exp('rusty',{'ch':{1:3},'bd':{0:1}})  # 1 Step bei 100 BPM = 0,15 s
    await pg.evaluate("__audio.smpOpt({room:0.22,rr:true,vari:50})")
    w=lambda q:float((q[int(0.3*sr):int(0.55*sr)]**2).mean())
    ok('Hi-Hat locker wird vom nächsten Hi-Hat-Schlag abgewürgt', w(x)<0.5*(w(y)+w(z)) and w(y)>w(z), f'locker allein {db(np.sqrt(w(y))):.0f}, zu allein {db(np.sqrt(w(z))):.0f}, beide {db(np.sqrt(w(x))):.0f} dB')
    rt=await pg.evaluate("__audio.artRoundTrip()")
    ok('Spielweisen mit Pattern gespeichert/geladen', rt['ch']==[0,1,2,0] and rt['rd']==[1,0,0,0], rt)
    ok('Altes Pattern ohne Ride: Ride-Spur leer', rt['oldRide']==0, rt['oldRide'])
    # Wirbel (#46): ×3 auf einem Step = drei Anschläge in seiner 16tel (100 BPM: 0,15 s → alle 50 ms), Export = Live-Pfad
    def onsets(x,sr):
      e=np.abs(x); hop=int(0.005*sr); env=np.array([e[i:i+hop].max() for i in range(0,len(e)-hop,hop)]); t=[]
      for i in range(1,len(env)):
        if env[i]>0.25*env.max() and env[i]>1.8*env[i-1]+1e-6 and (not t or i-t[-1]>4): t.append(i)
      return [round(i*hop/sr,3) for i in t]
    async def expr(pat):
      r=await pg.evaluate("([k,p])=>__audio.exportPattern(k,p,100)",['rock',S(pat)]); return onsets(np.array(r['x']),r['sr'])
    o1=await expr({'sd':{0:3}}); o3=await expr({'sd*3':{0:3}}); o2=await expr({'sd*2':{4:3},'bd':{0:3}})
    ok('Wirbel: einfacher Step = 1 Anschlag', len(o1)==1, o1)
    ok('Wirbel ×3: 3 Anschläge im Abstand ~50 ms', len(o3)==3 and all(abs((o3[i+1]-o3[i])-0.05)<0.012 for i in range(2)), o3)
    ok('Wirbel ×2 auf Step 5: 32tel (Abstand ~75 ms) nach der Kick', len(o2)==3 and abs((o2[2]-o2[1])-0.075)<0.012 and abs((o2[1]-o2[0])-0.6)<0.012, o2)
    # Swing im Export wie live (#82): ungerade Steps um swing×Step versetzt, Raster/Gesamtlänge gleich (100 BPM: Step 0,15 s, Swing 0,3 → +45 ms)
    async def exsw(pat,sw):
      r=await pg.evaluate("([k,p,s])=>__audio.exportPattern(k,p,100,null,s)",['rock',S(pat),sw]); return r
    sa=await exsw({'sd':{0:3,1:3,15:3}},0); sb=await exsw({'sd':{0:3,1:3,15:3}},0.3)
    oa=onsets(np.array(sa['x']),sa['sr']); ob=onsets(np.array(sb['x']),sb['sr'])
    ok('Swing: gleiche Exportlänge mit und ohne Swing', len(sa['x'])==len(sb['x']), (len(sa['x']),len(sb['x'])))
    ok('Swing: Step 2 und 16 um 45 ms versetzt, Step 1 bleibt', len(oa)==3 and len(ob)==3 and abs(ob[0]-oa[0])<0.006 and all(abs((ob[i]-oa[i])-0.045)<0.008 for i in (1,2)), (oa,ob))
    bw=await exsw({'sd*2':{0:3}},0.3); ow=onsets(np.array(bw['x']),bw['sr'])
    ok('Swing: Wirbel ×2 auf geradem Step über (1+Swing)×Step (Abstand ~97 ms)', len(ow)==2 and abs((ow[1]-ow[0])-0.0975)<0.01, ow)
    # Humanize im Export wie live (#82): Schläge bis ±12 ms versetzt, nicht alle gleich laut
    hp={'bd':{0:3,4:3,8:3,12:3}}
    h0=await pg.evaluate("([k,p])=>__audio.exportPattern(k,p,100,null,0,0)",['rock',S(hp)]); h1=await pg.evaluate("([k,p])=>__audio.exportPattern(k,p,100,null,0,1)",['rock',S(hp)])
    x0=np.array(h0['x']); x1=np.array(h1['x']); o0=onsets(x0,h0['sr']); o1h=onsets(x1,h1['sr'])
    ok('Humanize im Export: Klang anders als ohne, Schläge höchstens ±13 ms daneben', len(o0)==4 and len(o1h)==4 and float(np.abs(x0-x1).max())>0.01 and all(abs(a-b)<=0.013+0.005 for a,b in zip(o0,o1h)), (o0,o1h))
    # ---------- Acid (über den WAV-Export) ----------
    def cent(x,sr):
      X=np.abs(np.fft.rfft(x*np.hanning(len(x)))); f=np.fft.rfftfreq(len(x),1/sr); return float((X*f).sum()/X.sum())
    async def acid(events,cut,res):
      r=await pg.evaluate("o=>__audio.acid(o)",{'events':events,'cutoff':cut,'reso':res}); x=np.array(r['x'])
      return x, r['sr'], r['step'], r['peakCh']
    ev=[{'s':i*4,'n':0} for i in range(4)]; c={}
    for cut,rz in [(0.1,0.35),(0.9,0.35),(0.5,0.0),(0.5,1.0)]:
      x,sr,st,pc=await acid(ev,cut,rz); c[(cut,rz)]=cent(x[int(0.05*sr):int((0.05+st)*sr)],sr)
      ok(f'Acid Cutoff {cut} Reso {rz}: kein NaN/Clipping', np.isfinite(x).all() and pc<0.99, round(pc,3))
    ok('Acid: Cutoff wirkt (Schwerpunkt hoch > 2× tief)', c[(0.9,0.35)]>2*c[(0.1,0.35)], f'{c[(0.1,0.35)]:.0f} → {c[(0.9,0.35)]:.0f} Hz')
    ok('Acid: Resonanz hebt Schwerpunkt', c[(0.5,1.0)]>c[(0.5,0.0)]*1.2, f'{c[(0.5,0.0)]:.0f} → {c[(0.5,1.0)]:.0f} Hz')
    x,sr,st,pc=await acid([{'s':0,'n':0},{'s':4,'n':0,'a':1}],0.5,0.35)
    a=np.abs(x[int(0.05*sr):int((0.05+st)*sr)]).max(); b2=np.abs(x[int((0.05+4*st)*sr):int((0.05+5*st)*sr)]).max(); acc=20*math.log10(b2/a)
    ok('Acid: Accent lauter (≥ +2 dB)', acc>=2, f'{acc:+.1f} dB')
    # ---------- Sampler (#8, über den WAV-Export): Tonhöhe = Rate, Akkord ohne Clipping, „Halten“ endet mit der Note, fehlendes Sample stumm
    r=await pg.evaluate("""async ()=>{
      const base=JSON.parse(JSON.stringify(collectPatternData('t0','t0'))); setBpm(120); swing=0;
      TRACKS.forEach(t=>{ if(t.steps) t.steps.fill(0); if(t.type==='arp'){ t.events=[]; t._idx=null; evTouch(t); } t.muted=false; t.solo=false; });
      const S=trAddNew({k:'sampler',label:melSuggest('SAMPLER')}); S.reverbAmount=0; S.delaySend=0; trApplyNodes(S);
      const set=(smp,ev)=>{ S.smp=smp; S.events=ev; S._idx=null; evTouch(S); };
      const R=async()=>{ const b=await renderPatternToWav(); return {L:b.getChannelData(0), R:b.getChannelData(1), sr:b.sampleRate}; };
      const seg=(o,a,z)=>Array.from(o.L.subarray(Math.floor(a*o.sr),Math.floor(z*o.sr)));
      const pk=o=>{ let m=0, nan=false; for(let i=0;i<o.L.length;i++){ const v=Math.max(Math.abs(o.L[i]),Math.abs(o.R[i])); if(!isFinite(v)) nan=true; else m=Math.max(m,v); } return [m,nan]; };
      const rms=(o,a,z)=>{ let e=0,n=0; for(let i=Math.floor(a*o.sr);i<Math.floor(z*o.sr);i++){ e+=o.L[i]*o.L[i]; n++; } return Math.sqrt(e/n); };
      set('glas',[{s:0,n:27,l:1,v:.9,a:false},{s:8,n:39,l:1,v:.9,a:false}]); let o=await R(); // Grundton C5 und eine Oktave höher
      const pitch={sr:o.sr, a:seg(o,0.1,0.4), b:seg(o,1.1,1.4)};
      set('glas',[0,4,7,11].map(n=>({s:0,n:27+n,l:4,v:1,a:true}))); o=await R(); const chord=pk(o);
      set('bass',[{s:0,n:-9,l:2,v:.9,a:false}]); S.smpRel=0.05; o=await R(); const hold=[rms(o,0.06,0.25), rms(o,0.45,0.7)];
      set('lib:gibtsnicht',[{s:0,n:15,l:4,v:1,a:false}]); await samplerSync(); o=await R(); const miss=pk(o)[0];
      applyPatternData(base); return {pitch, chord, hold, miss}; }""")
    def fpk(x,sr):
      x=np.array(x); X=np.abs(np.fft.rfft(x*np.hanning(len(x)))); f=np.fft.rfftfreq(len(x),1/sr); return float(f[int(X.argmax())])
    fa,fb=fpk(r['pitch']['a'],r['pitch']['sr']),fpk(r['pitch']['b'],r['pitch']['sr'])
    ok('Sampler: Note auf Grundton = Originaltonhöhe (GLAS C5 ≈ 523 Hz)', abs(fa-523.25)<12, f'{fa:.0f} Hz')
    ok('Sampler: Oktave höher = doppelte Frequenz', abs(fb/fa-2)<0.05, f'{fb:.0f} Hz')
    ok('Sampler: Akkord aus 4 Akzent-Noten ohne NaN/Clipping', not r['chord'][1] and 0.05<r['chord'][0]<0.99, round(r['chord'][0],3))
    ok('Sampler: „Halten“ endet mit der Note (≥ 30 dB leiser danach)', r['hold'][0]>1e-3 and 20*math.log10((r['hold'][1]+1e-9)/r['hold'][0])<-30, [f'{20*math.log10(v+1e-9):.0f} dB' for v in r['hold']])
    ok('Sampler: fehlendes Sample bleibt stumm', r['miss']<1e-4, r['miss'])
    # ---------- Werk-Instrumente (#61): Stimmung je Zone, Lautstärke-Stufen, Schleife hält, Pegel wie KEYS
    r=await pg.evaluate("""async ()=>{
      const base=JSON.parse(JSON.stringify(collectPatternData('t0','t0'))); setBpm(120); swing=0;
      TRACKS.forEach(t=>{ if(t.steps) t.steps.fill(0); if(t.type==='arp'){ t.events=[]; t._idx=null; evTouch(t); } t.muted=false; t.solo=false; });
      const S=trAddNew({k:'sampler',label:melSuggest('SAMPLER')}); S.reverbAmount=0; S.delaySend=0; trApplyNodes(S);
      const R=async()=>{ const b=await renderPatternToWav(); return {L:b.getChannelData(0), sr:b.sampleRate}; };
      const seg=(o,a,z)=>Array.from(o.L.subarray(Math.floor(a*o.sr),Math.floor(z*o.sr)));
      const rms=(o,a,z)=>{ let e=0,n=0; for(let i=Math.floor(a*o.sr);i<Math.floor(z*o.sr);i++){ e+=o.L[i]*o.L[i]; n++; } return Math.sqrt(e/n); };
      const set=async(smp,ev)=>{ S.smp=smp; S.events=ev; S._idx=null; evTouch(S); await samplerSync(); };
      const M=m=>m-45; // MIDI → n bei Grundton 0
      const pitch={};
      for(const [k,m] of [['kb',45],['kb',47],['str',64],['str',76],['piz',69]]){ await set(k,[{s:0,n:M(m),l:8,v:.85,a:false}]); const o=await R(); pitch[k+m]={sr:o.sr, x:seg(o,k==='str'?0.6:0.08,k==='str'?1.4:(k==='kb'?1.2:0.5))}; }
      await set('kb',[{s:0,n:M(40),l:2,v:.15,a:false},{s:8,n:M(40),l:2,v:.85,a:true}]); let o=await R(); const lay=[rms(o,0,0.25), rms(o,1,1.25)];
      await set('str',[{s:0,n:M(57),l:16,v:.85,a:false}]); o=await R(); const hold=[rms(o,0.8,1.2), rms(o,2.5,2.9)]; // Note 2 s (+ Release), Slot 3 s
      setBpm(60); await set('str',[{s:0,n:M(57),l:16,v:.85,a:false}]); o=await R(); const loop=[rms(o,1.0,1.5), rms(o,3.4,3.9)]; setBpm(120); // Note 4 s > Slot
      await set('kba',[[0,48],[0,52],[0,55]].map(([s,m])=>({s,n:M(m),l:8,v:.85,a:false}))); o=await R(); const kba=rms(o,0.3,1.0);
      await set('str',[60,64,67].map(m=>({s:0,n:M(m),l:8,v:.85,a:false}))); o=await R(); const strL=rms(o,0.3,1.0);
      trDelete(S); const K=TRACKS.find(t=>t.id==='piano'); K.reverbAmount=0; K.delaySend=0; trApplyNodes(K);
      K.events=[60,64,67].map(m=>({s:0,n:M(m),l:8,v:.85,a:false})); K._idx=null; evTouch(K); o=await R(); const keysL=rms(o,0.3,1.0);
      applyPatternData(base); return {pitch, lay, hold, loop, kba, strL, keysL}; }""")
    for k,want in [('kb45',110),('kb47',123.47),('str64',329.63),('str76',659.26),('piz69',440)]:
      fz=fpk(r['pitch'][k]['x'],r['pitch'][k]['sr']); m=12*math.log2(fz/want); m-=12*round(m/12)  # Tonklasse (Grundton kann schwach sein)
      ok(f'Werk-Instrument {k}: gestimmt (±30 Cent)', abs(m)<0.3, f'{fz:.1f} Hz, {m*100:+.0f} Cent')
    db=lambda v:20*math.log10(v+1e-9)
    ok('Kontrabass: leise Note = leisere Aufnahme (≥ 8 dB Abstand)', db(r['lay'][1])-db(r['lay'][0])>8, [f'{db(v):.0f} dB' for v in r['lay']])
    ok('Streicher: Note endet mit der Note (Release)', db(r['hold'][1])-db(r['hold'][0])<-20, [f'{db(v):.0f} dB' for v in r['hold']])
    ok('Streicher: Schleife hält länger als die Aufnahme (4 s)', abs(db(r['loop'][1])-db(r['loop'][0]))<6, [f'{db(v):.0f} dB' for v in r['loop']])
    ok('Streicher/Bass Arco: Pegel ähnlich KEYS (±6 dB)', abs(db(r['strL'])-db(r['keysL']))<6 and abs(db(r['kba'])-db(r['keysL']))<6, [f'{db(r[k]):.0f} dB' for k in ('strL','kba','keysL')])
    # ---------- Master (#51, v95): sichtbarer Kompressor „Drumstar“ = alter versteckter Kompressor, Notbremse am Ausgang
    MJ="""async (lvl)=>{ const sr=48000, N=sr*2;
     const mk=async(build)=>{ const c=new OfflineAudioContext(2,N,sr), b=c.createBuffer(2,N,sr);
       for(let ch=0;ch<2;ch++){ const d=b.getChannelData(ch); let s=7; for(let i=0;i<N;i++){ s=(s*1664525+1013904223)>>>0; const t=i/sr, ph=(t*8)%1;
         d[i]=lvl*(Math.exp(-ph*6)*Math.sin(2*Math.PI*(60+90*Math.exp(-ph*30))*t)*0.9+0.15*((s/4294967296)*2-1)*Math.exp(-ph*20)+0.08*Math.sin(2*Math.PI*220*t)); } }
       const src=c.createBufferSource(); src.buffer=b; build(c,src); src.start(0); return await c.startRendering(); };
     const old=await mk((c,src)=>{ const k=c.createDynamicsCompressor(); src.connect(k); k.connect(c.destination); });
     const neu=await mk((c,src)=>{ const n=FXDEF.comp.build(c); n.u(FXDEF.comp.pre[0][1]); src.connect(n.i); n.o.connect(makeOutStage(c).inp); });
     const dry=await mk((c,src)=>src.connect(c.destination)), brk=await mk((c,src)=>src.connect(makeOutStage(c).inp));
     const cmp=(x,y)=>{ let m=0,p=0; for(let ch=0;ch<2;ch++){ const a=x.getChannelData(ch), b=y.getChannelData(ch); for(let i=0;i<a.length;i++){ m=Math.max(m,Math.abs(a[i]-b[i])); p=Math.max(p,Math.abs(b[i])); } } return [m,p]; };
     return {comp:cmp(old,neu)[0], brk:cmp(dry,brk), pre:FXDEF.comp.pre[0][0]}; }"""
    r=await pg.evaluate(MJ,0.7)
    ok('Master: Preset „Drumstar“ ist das erste Kompressor-Preset', r['pre']=='Drumstar', r['pre'])
    ok('Master: „Drumstar“ + Notbremse klingt wie der alte versteckte Kompressor (Abweichung < −100 dB)', r['comp']<1e-5, f"{20*math.log10(r['comp']+1e-12):.0f} dB")
    ok('Notbremse: unter −1,5 dBFS unverändert', r['brk'][0]<1e-5, f"{20*math.log10(r['brk'][0]+1e-12):.0f} dB")
    r=await pg.evaluate(MJ,1.4)
    ok('Notbremse: hält +3 dBFS-Spitzen unter −0,29 dBFS', r['brk'][1]<10**(-0.29/20), f"{20*math.log10(r['brk'][1]):+.2f} dBFS")
    # ---------- FM-Sammel-Knoten (#101): live alle FM-Schläge eines Busses in einem Knoten = gleich wie ein Knoten je Schlag
    HJ="""async ()=>{ const sr=48000, N=sr*3;
     const cfgs=[{baseFreq:55,ops:[{ratio:1,decay:0.35},{ratio:2,decay:0.06,level:4,feedback:0.3}],ampDecay:0.45,vol:0.8,pitchDecay:0.03,pitchEndMult:0.4},
       {baseFreq:310,ops:[{ratio:1,decay:0.12},{ratio:3.4,decay:0.02,level:2},{ratio:7.1,decay:0.01,level:1.5,feedback:0.6}],ampDecay:0.15,vol:0.6}];
     const T=[0.0101,0.25,0.25,0.5003,0.75,1.0,1.37,2.0,2.6]; // gleiche Startzeit doppelt, Start mitten im Block
     const url=URL.createObjectURL(new Blob([FM_WORKLET_SRC],{type:'application/javascript'}));
     const mk=async(host)=>{ const c=new OfflineAudioContext(1,N,sr); await c.audioWorklet.addModule(url);
       let h=null; if(host){ h=new AudioWorkletNode(c,'fm-host',{numberOfInputs:0,outputChannelCount:[1]}); h.connect(c.destination); }
       T.forEach((t,i)=>{ const o=Object.assign({startTime:t},cfgs[i%2]);
         if(h) h.port.postMessage(o); else new AudioWorkletNode(c,'fm-voice',{numberOfInputs:0,outputChannelCount:[1],processorOptions:o}).connect(c.destination); });
       if(h){ h.port.postMessage({clear:2.5}); await new Promise(r=>{ h.port.onmessage=r; h.port.postMessage({ping:1}); }); } // verwirft nur den Schlag bei 2,6 s; warten, bis alles angekommen ist
       const t0=performance.now(), b=await c.startRendering(); return {d:b.getChannelData(0), ms:performance.now()-t0}; };
     const a=await mk(false), b=await mk(true); let m=0,p=0,late=0,tail=0;
     for(let i=0;i<N;i++){ const t=i/sr; if(t<2.55){ m=Math.max(m,Math.abs(a.d[i]-b.d[i])); p=Math.max(p,Math.abs(a.d[i])); } else if(t>2.6){ late=Math.max(late,Math.abs(a.d[i])); tail=Math.max(tail,Math.abs(b.d[i])); } }
     // Last: 64 wartende Schläge (Start bei 2,9 s) – einzeln vs. Sammel-Knoten
     const wait=async(host)=>{ const c=new OfflineAudioContext(1,N,sr); await c.audioWorklet.addModule(url); const o=Object.assign({startTime:2.9},cfgs[0]);
       if(host){ const h=new AudioWorkletNode(c,'fm-host',{numberOfInputs:0,outputChannelCount:[1]}); h.connect(c.destination); for(let i=0;i<64;i++) h.port.postMessage(o); await new Promise(r=>{ h.port.onmessage=r; h.port.postMessage({ping:1}); }); }
       else for(let i=0;i<64;i++) new AudioWorkletNode(c,'fm-voice',{numberOfInputs:0,outputChannelCount:[1],processorOptions:o}).connect(c.destination);
       const t0=performance.now(); await c.startRendering(); return performance.now()-t0; };
     let w1=1e9,w2=1e9; for(let k=0;k<2;k++){ w1=Math.min(w1,await wait(false)); w2=Math.min(w2,await wait(true)); }
     return {m,p,late,tail,w1,w2}; }"""
    r=await pg.evaluate(HJ)
    ok('FM-Sammel-Knoten: klingt wie ein Knoten je Schlag (Abweichung < −100 dB)', r['m']<1e-5 and r['p']>0.1, f"{20*math.log10(r['m']+1e-12):.0f} dB, Spitze {r['p']:.2f}")
    ok('FM-Sammel-Knoten: Stopp verwirft vorausgeplante Schläge', r['late']>0.05 and r['tail']<1e-6, f"{r['late']:.2f} → {r['tail']:.1e}")
    ok('FM-Sammel-Knoten: 64 wartende Schläge kosten < ⅓ (#101)', r['w2']<r['w1']/3, f"{r['w1']:.0f} → {r['w2']:.0f} ms")
    # ---------- Vorgerechnete Synth-Schläge (#101): Sample-Abspieler klingt wie direkt synthetisiert
    VJ="""async ()=>{ await initAudio(); const sr=audioCtx.sampleRate, out=[];
     const kits=Object.keys(KITS).filter(k=>!KITS[k].samples&&!KITS[k].hidden);
     for(const kit of kits) for(const vid of ['bd','sd','ch','oh','cy','lt','hc','rs']){ const kp=KITS[kit].voices[vid]; if(!kp) continue;
       for(const [vol,vel] of [[0.8,1],[0.6,0.45],[0.9,1.2]]){
         const a=vol*vel, aq=Math.exp(Math.round(Math.log(a)/HIT_Q)*HIT_Q), acc=vel>=1.1?1:0, j={key:'t'+Math.random(), vid, tune:0.5, vol:aq/(acc?1.1:1), vel:acc?1.1:1, kp};
         HIT.c.clear(); HIT.n=0; await hitRender(j); const buf=HIT.c.get(j.key);
         const T=Math.round(0.05*sr)/sr, len=Math.ceil(sr*(hitDur(kp)+0.2));
         const A=new OfflineAudioContext(1,len,sr); await A.audioWorklet.addModule(HIT.url);
         const sv={a:audioCtx,b:currentTrackBus}; audioCtx=A; currentTrackBus=A.destination; try{ VOICE_FNS[vid](T,vol,0.5,vel,kp); } finally { audioCtx=sv.a; currentTrackBus=sv.b; }
         const B=new OfflineAudioContext(1,len,sr), src=B.createBufferSource(), g=B.createGain(); src.buffer=buf; g.gain.value=a/aq; src.connect(g).connect(B.destination); src.start(T);
         const x=(await A.startRendering()).getChannelData(0), y=(await B.startRendering()).getChannelData(0);
         let m=0,p=0; for(let i=0;i<len;i++){ m=Math.max(m,Math.abs(x[i]-y[i])); p=Math.max(p,Math.abs(x[i])); }
         out.push([kit+'/'+vid+' '+vol+'×'+vel, 20*Math.log10((m+1e-12)/(p+1e-12)), p]); } }
     HIT.c.clear(); HIT.n=0; return out; }"""
    r=await pg.evaluate(VJ)
    worst=max(r,key=lambda x:x[1])
    ok(f'Vorgerechnete Synth-Schläge: {len(r)} Schläge wie direkt synthetisiert (Abweichung < −50 dB zur Spitze)', len(r)>20 and worst[1]<-50 and all(x[2]>0.001 for x in r), f'schlechtester {worst[0]}: {worst[1]:.0f} dB')
    ok('Keine Fehler', not errs, errs)
    await b.close()
  print(sum(r.startswith('PASS') for r in res),'/',len(res))
  sys.exit(0 if all(r.startswith('PASS') for r in res) else 1)
asyncio.run(main())
