# Werk-Pad-Sets (#118): vier Sets à 12 Pads, komplett synthetisiert (eigene Klänge, keine fremden Aufnahmen → frei mitlieferbar).
#   ss = SOUNDSYSTEM (Sirenen, Horn, Dub-Echos, Scratch, Rewind)  ri = RISER & IMPACTS  rg = RETRO GAME (8-Bit)  tx = TEXTUREN (Schleifen)
# Ausgabe: samples/pads/<set>/<nn>.mp3 (mono 44,1 kHz) + js/padsets-werk.js (Karte, nicht von Hand ändern).
# Schleifen (Art 'loop'): Datei = [Ende des Körpers] + Körper + [Anfang des Körpers], Signal dort periodisch → Loop-Punkte
#   (ls/le) bleiben nahtlos, auch wenn der MP3-Decoder die Datei um die Encoder-Verzögerung verschiebt.
# Einmal-Klänge: Anschlag am Dateianfang; die App schneidet beim Laden Stille vorn ab (trim), falls der Decoder Vorlauf lässt.
# Start: python3 tools/build-padsets.py   (braucht numpy, scipy, ffmpeg mit libmp3lame)
import os, json, subprocess, tempfile, wave, numpy as np
from scipy import signal
SR=44100; ROOT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..')
rng=np.random.default_rng(118)
T=lambda d: np.arange(int(d*SR))/SR
def ph(f): return 2*np.pi*np.cumsum(np.broadcast_to(f,np.shape(f)) if np.ndim(f) else np.full(1,f))/SR
def blsaw(f):  # bandbegrenzter Sägezahn (additiv), f = Frequenz je Sample
    p=ph(f); n=max(1,int(SR/2/np.max(f))); return sum(np.sin(k*p)/k for k in range(1,n+1))*(2/np.pi)
def blsq(f, n=None):
    p=ph(f); n=n or max(1,int(SR/2/np.max(f))); return sum(np.sin(k*p)/k for k in range(1,n+1,2))*(4/np.pi)
def tri(f): p=ph(f)/(2*np.pi)%1; return 4*np.abs(p-0.5)-1
def sq8(f, duty=0.5): p=ph(f)/(2*np.pi)%1; return np.where(p<duty,1.0,-1.0)
def lp(x,fc,o=2): return signal.sosfilt(signal.butter(o,min(fc,SR*0.45)/(SR/2),'low',output='sos'),x)
def hp(x,fc,o=2): return signal.sosfilt(signal.butter(o,fc/(SR/2),'high',output='sos'),x)
def bp(x,lo,hi,o=2): return signal.sosfilt(signal.butter(o,[lo/(SR/2),min(hi,SR*0.45)/(SR/2)],'band',output='sos'),x)
def tvf(x, fc, kind='low', q=0.9, blk=64):  # zeitvariables Filter (State-Variable, blockweise Koeffizienten)
    y=np.zeros_like(x); lo=bd=0.0; fc=np.broadcast_to(fc,x.shape)
    for i in range(0,len(x),blk):
        f=2*np.sin(np.pi*min(fc[i],SR*0.22)/SR); d=1/q
        for j in range(i,min(i+blk,len(x))):
            hi_=x[j]-lo-d*bd; bd+=f*hi_; lo+=f*bd
            y[j]= lo if kind=='low' else (bd if kind=='band' else hi_)
    return y
def env(n, a=0.005, d=None, curve=4.0):
    e=np.ones(n); ka=max(1,int(a*SR)); e[:ka]=np.linspace(0,1,ka)
    if d: k=np.arange(n-ka); e[ka:]=np.exp(-k/(d*SR)*curve/4*4)
    return e
def fade(x, a=0.002, r=0.05):
    x=x.copy(); ka=int(a*SR); kr=int(r*SR)
    if ka: x[:ka]*=np.linspace(0,1,ka)
    if kr: x[-kr:]*=np.linspace(1,0,kr)**2
    return x
def echo(x, dt, fb, n=8, tone=3000, tail=None):
    d=int(dt*SR); L=len(x)+d*n if tail is None else len(x)+int(tail*SR); y=np.zeros(L); y[:len(x)]+=x; rep=x.copy(); g=1.0
    for k in range(1,n+1):
        g*=fb; rep=lp(rep,tone,1); s=k*d
        if s>=L: break
        e=min(L,s+len(rep)); y[s:e]+=rep[:e-s]*g
    return y
def verb(x, dec=1.8, mix=0.3, pre=0.01, bright=6000):
    n=int(dec*SR); ir=rng.standard_normal(n)*np.exp(-np.arange(n)/(dec*SR)*6.9); ir=lp(ir,bright,1); ir[:int(pre*SR)]=0; ir/=np.sqrt(np.sum(ir**2))
    w=signal.fftconvolve(x,ir)[:len(x)+n]; y=np.zeros(len(w)); y[:len(x)]=x*(1-mix); return y+w*mix*0.9
def spring(x, mix=0.45):  # Federhall: Ketten abfallender Chirps
    n=int(2.2*SR); ir=np.zeros(n); t=np.arange(int(0.05*SR))/SR
    ch=np.sin(2*np.pi*(3500*t-30000*t**2)); ch*=np.hanning(len(ch))
    for k in range(40):
        s=int(k*0.031*SR)+rng.integers(0,200);
        if s+len(ch)<n: ir[s:s+len(ch)]+=ch*0.82**k*(1 if k%2 else -1)
    ir=lp(hp(ir,250),5000); ir/=np.sqrt(np.sum(ir**2)); w=signal.fftconvolve(x,ir)
    y=np.zeros(len(w)); y[:len(x)]=x*(1-mix); return y+w*mix
def drive(x,g=2.0): return np.tanh(x*g)/np.tanh(g)
def resamp(src, rate):  # Wiedergabe mit Geschwindigkeit rate (auch negativ), lineare Interpolation
    pos=np.cumsum(rate); pos-=pos[0]; pos=np.clip(pos,0,len(src)-2); i=pos.astype(int); fr=pos-i
    return src[i]*(1-fr)+src[i+1]*fr
def noise(n): return rng.standard_normal(n)
def pink(n):
    X=np.fft.rfft(rng.standard_normal(n)); f=np.arange(len(X)); f[0]=1; return np.fft.irfft(X/np.sqrt(f),n)
def circ_shape(n, mag):  # periodisches Rauschen mit Spektralform mag(Hz) (FFT = zyklisch)
    X=np.fft.rfft(rng.standard_normal(n)); fr=np.fft.rfftfreq(n,1/SR); return np.fft.irfft(X*mag(fr),n)
def periodic_f(f, L): return np.round(f*L)/L  # Frequenz auf ganze Perioden in L runden
def norm_peak(x, db=-1.0): return x/np.max(np.abs(x))*10**(db/20)
def norm_rms(x, db=-18.0, peak=-1.0):
    r=np.sqrt(np.mean(x**2)); y=x*10**(db/20)/r; p=np.max(np.abs(y)); lim=10**(peak/20)
    return y if p<=lim else y*lim/p
def trim_tail(x, thr_db=-60):
    a=np.abs(x); idx=np.where(a>np.max(a)*10**(thr_db/20))[0]; e=idx[-1] if len(idx) else len(x)
    return fade(x[:min(len(x),e+int(0.02*SR))],0,0.03)
# ---------------- Schleifen-Werkzeug ----------------
def steady_tile(make, L, warm=2):  # make(n) erzeugt ein Signal aus periodischen Zutaten; mittlere Kachel = eingeschwungen
    n=int(L*SR); y=make(n*(warm+1)); return y[n*warm:n*(warm+1)]
def loop_file(body, pre=0.3, post=0.5):
    n=len(body); a=body[n-int(pre*SR):]; b=body[:int(post*SR)]; return np.concatenate([a,body,b]), pre, pre+n/SR
# ================= SOUNDSYSTEM =================
def ss_siren(lo, hi, rate, L=2.0, shape='tri'):
    rate=round(rate*L)/L; n=int(L*SR); t=np.arange(n)/SR; p=(t*rate)%1
    m=(4*np.abs(p-0.5)-1) if shape=='tri' else (1-2*p)  # Dreieck oder fallende Rampe
    f=lo*(hi/lo)**((m+1)/2); cyc=np.sum(f)/SR; f*=round(cyc)/cyc
    def make(N):
        ff=np.tile(f,N//n); x=0.55*blsq(ff,15)+0.45*blsaw(ff); x=lp(x,3200,2); x=drive(x,1.8)
        return echo(x, 0.375, 0.42, n=10, tone=2200, tail=0)[:N]*0.8
    body=steady_tile(make,L,warm=3); return loop_file(norm_rms(body,-15))
def ss_siren_rise():
    d=3.2; t=T(d); base=280*(4.2)**(t/d); rate=3+11*(t/d)**1.5; lfo=np.sin(2*np.pi*np.cumsum(rate)/SR)
    f=base*(1+0.28*lfo); x=0.55*blsq(f,9)+0.45*blsaw(f); x=lp(x,3500); x=drive(fade(x,0.01,0.12),1.6)
    return trim_tail(norm_peak(echo(x,0.375,0.45,n=8,tone=2000)))
def horn(dur, f0=233.0, bend=True):
    t=T(dur); fs=[f0, f0*1.26, f0*1.5]; x=np.zeros(len(t))
    for i,f in enumerate(fs):
        fr=f*(1+0.004*(i-1))*(1+(0.03*np.exp(-t/0.04) if bend else 0))*(1-0.05*np.clip((t-dur+0.12)/0.12,0,1))
        x+=blsaw(fr)
    x=bp(x,350,4200,2)+0.4*lp(x,900); x=drive(x,2.2); return fade(x,0.012,0.08)
def ss_horn(): return trim_tail(norm_peak(verb(horn(1.1),1.2,0.18)))
def ss_horn3():
    out=np.zeros(int(2.4*SR))
    for s,d in [(0,0.16),(0.24,0.16),(0.48,0.16),(0.72,0.9)]:
        h=horn(d,bend=False); i=int(s*SR); out[i:i+len(h)]+=h
    return trim_tail(norm_peak(verb(out,1.2,0.18)))
def ss_beam():
    t=T(0.45); f=2200*(150/2200)**(t/0.45); x=np.sin(ph(f))*np.exp(-t/0.35); x=fade(x,0.002,0.03)
    return trim_tail(norm_peak(echo(x,0.28,0.55,n=12,tone=2500)))
def ss_beep():
    t=T(0.12); x=np.sin(2*np.pi*1000*t)*0.9+0.1*np.sin(2*np.pi*3000*t); x=fade(x,0.003,0.02)
    return trim_tail(norm_peak(echo(x,0.333,0.58,n=14,tone=1800)))
def stab():  # Blech-Stab für Scratch/Rewind
    t=T(0.7); x=np.zeros(len(t))
    for f in [196, 246.9, 293.7, 392]: x+=blsaw(np.full(len(t),f*(1+0.003*rng.standard_normal())))
    x=tvf(x, 600+3500*np.exp(-t/0.12),'low',0.8); return drive(x*np.exp(-t/0.5),1.5)
def ss_scratch():
    src=np.concatenate([np.zeros(int(0.05*SR)),stab(),np.zeros(int(0.3*SR))]); d=0.75; t=T(d)
    rate=np.interp(t,[0,0.05,0.16,0.2,0.34,0.38,0.5,0.55,0.75],[0,1.9,1.4,-1.8,-1.2,2.2,1.5,-1.6,-0.2])
    rate=np.convolve(rate,np.ones(200)/200,'same'); pos=np.cumsum(rate); pos=pos-pos.min()+int(0.05*SR)
    pos=np.clip(pos,0,len(src)-2); i=pos.astype(int); fr=pos-i; x=src[i]*(1-fr)+src[i+1]*fr
    x=x*np.clip(np.abs(rate)/0.3,0,1)+0.03*hp(noise(len(t)),3000)*np.abs(rate)/2
    return trim_tail(norm_peak(fade(x,0.002,0.05)))
def drumloop(bars=1, bpm=90):
    st=60/bpm/4; n=int(16*bars*st*SR); x=np.zeros(n); k=T(0.35); kick=np.sin(ph(50+120*np.exp(-k/0.04)))*np.exp(-k/0.18)
    sn=T(0.25); snare=(0.6*noise(len(sn))*np.exp(-sn/0.07)+0.5*np.sin(2*np.pi*190*sn)*np.exp(-sn/0.05)); snare=hp(snare,180)
    hh=T(0.06); hat=hp(noise(len(hh)),7000)*np.exp(-hh/0.015)
    bass=lambda d,f: np.sin(ph(np.full(int(d*SR),f)))*np.exp(-T(d)/0.4)
    for s in range(16*bars):
        i=int(s*st*SR); put=lambda y,g=1.0: x.__setitem__(slice(i,min(n,i+len(y))), x[i:min(n,i+len(y))]+g*y[:min(n,i+len(y))-i])
        if s%16 in (0,10): put(kick)
        if s%16 in (4,12): put(snare,0.8)
        if s%2==0: put(hat,0.35)
        if s%16 in (0,3,8,11,14): put(bass(st*2,55 if s%16<8 else 73.4),0.7)
    return lp(x,9000)
def ss_rewind():
    src=np.tile(drumloop(1,92),2); d=1.4; t=T(d)
    rate=-(0.6+2.6*(t/d)**1.6); rate[t>1.2]*=np.linspace(1,0,np.sum(t>1.2))
    pos=len(src)-1+np.cumsum(rate); pos=np.clip(pos,0,len(src)-2); i=pos.astype(int); fr=pos-i; x=src[i]*(1-fr)+src[i+1]*fr
    x+=0.05*hp(noise(len(t)),2500)*np.abs(rate)/3
    return trim_tail(norm_peak(fade(x,0.003,0.05)))
def boom(d=2.6, dist=2.5):
    t=T(d); sub=np.sin(ph(30+70*np.exp(-t/0.25)))*np.exp(-t/0.9)
    nz=lp(noise(len(t)),2500*np.exp(-0)+0)*np.exp(-t/0.35); nz=tvf(noise(len(t)),200+3000*np.exp(-t/0.15),'low',0.8)*np.exp(-t/0.6)
    x=drive(sub*1.2+nz*0.8,dist); return x
def ss_boom(): return trim_tail(norm_peak(verb(fade(boom(),0.001,0.2),2.2,0.25,bright=3000)))
def ss_subdrop():
    t=T(2.0); x=np.sin(ph(130*(35/130)**(t/1.6)))*np.minimum(1,np.exp(-(t-1.2)/0.4)); x=drive(fade(x,0.003,0.2),1.6)
    return trim_tail(norm_peak(x))
def snare_hit():
    t=T(0.3); x=0.55*hp(noise(len(t)),200)*np.exp(-t/0.09)+0.5*np.sin(ph(220*(1+0.6*np.exp(-t/0.01))))*np.exp(-t/0.06)
    return fade(x,0.0005,0.03)
def ss_springsnare(): return trim_tail(norm_peak(spring(snare_hit(),0.55)))
# ================= RISER & IMPACTS =================
def ri_noise_riser(d=4.0):
    t=T(d); fc=300*(9000/300)**((t/d)**1.3); x=tvf(noise(len(t)),fc,'band',2.5)*0.7+tvf(noise(len(t)),fc*0.5,'low',0.9)*0.3
    x*= (t/d)**2.2; return norm_peak(fade(x,0.0,0.01))
def supersaw(f, n=7, det=0.012):
    return sum(blsaw(f*(1+det*(k-(n-1)/2)/((n-1)/2))) for k in range(n))/np.sqrt(n)
def ri_synth_riser(d=4.0):
    t=T(d); f=110*4**((t/d)**1.2); x=supersaw(f); x=tvf(x,300+9000*(t/d)**2,'low',1.2); x+=0.25*hp(noise(len(t)),3000)*(t/d)**3
    return norm_peak(fade(x*(0.15+0.85*(t/d)**1.5),0.01,0.01))
def ri_downlifter(d=3.0):
    t=T(d); fc=9000*(200/9000)**((t/d)**0.7); x=tvf(noise(len(t)),fc,'band',2.0)*np.exp(-t/1.1)
    return trim_tail(norm_peak(fade(x,0.002,0.1)))
def ri_impact():
    t=T(0.8); thump=np.sin(ph(45+110*np.exp(-t/0.05)))*np.exp(-t/0.5); crack=hp(noise(len(t)),1500)*np.exp(-t/0.03)
    x=drive(thump*1.3+crack*0.6,2.0); return trim_tail(norm_peak(verb(fade(x,0.0005,0.1),3.0,0.35,bright=4000)))
def ri_metal():
    t=T(3.0); x=np.zeros(len(t))
    for f,dk,a in [(187,1.6,1),(411,1.1,0.7),(733,0.9,0.6),(1119,0.7,0.45),(1653,0.5,0.35),(2390,0.35,0.25),(3317,0.25,0.2)]:
        x+=a*np.sin(2*np.pi*f*t+rng.uniform(0,6))*np.exp(-t/dk)
    x+=0.6*np.sin(ph(40+90*np.exp(-t/0.06)))*np.exp(-t/0.4)+0.3*hp(noise(len(t)),2000)*np.exp(-t/0.02)
    return trim_tail(norm_peak(verb(fade(x,0.0005,0.2),2.5,0.3)))
def whoosh(d):
    t=T(d); u=t/d; fc=400*(6000/400)**np.sin(np.pi*u)**1.5; a=np.sin(np.pi*u)**2
    return norm_peak(fade(tvf(noise(len(t)),fc,'band',1.6)*a,0.01,0.05))
def ri_revcym():
    t=T(2.6); x=np.zeros(len(t)); fs=rng.uniform(3000,12000,40)
    for f in fs: x+=sq8(np.full(len(t),f))*0.03
    x=hp(x+0.6*noise(len(t)),4000)*np.exp(-t/0.8); x=x[::-1]
    return norm_peak(fade(x,0.05,0.004))
def ri_snareroll(d=4.0):
    out=np.zeros(int((d+0.4)*SR)); tt=0.0; s=snare_hit()
    while tt<d:
        u=tt/d; rate=4*8**u; g=0.15+0.85*u**1.5; hit=hp(s,150+1500*u); i=int(tt*SR); out[i:i+len(hit)]+=hit*g
        tt+=1/rate
    return norm_peak(fade(out[:int((d+0.05)*SR)],0,0.03))
def ri_tapestop():
    t=T(1.2); x=np.zeros(len(t))
    for f in [130.8,155.6,196,233.1,311.1]: x+=blsaw(np.full(len(t),f))
    src=np.tile(lp(x,2500),3); d=1.5; tt=T(d); rate=np.clip(1-(tt/d)**0.8,0,1); y=resamp(src,rate)
    return trim_tail(norm_peak(fade(y,0.003,0.05)))
def ri_crash():
    t=T(3.2); x=np.zeros(len(t))
    for f in rng.uniform(2500,11000,60): x+=np.sin(2*np.pi*f*t+rng.uniform(0,6))*0.05
    x=(x+0.7*hp(noise(len(t)),3500))*np.exp(-t/1.0); x+=0.4*hp(noise(len(t)),1200)*np.exp(-t/0.05)
    return trim_tail(norm_peak(fade(x,0.0005,0.2)))
def ri_stutter():
    st=stab()[:int(0.25*SR)]; out=[]; seq=[(0.125,8),(0.0625,8),(0.03125,8),(0.015625,8)]; semis=0
    for l,k in seq:
        for j in range(k):
            seg=st[:int(l*SR)]; r=2**(semis/12); seg=resamp(np.concatenate([seg,np.zeros(10)]),np.full(int(len(seg)/r),r)); out.append(fade(seg,0.001,0.004)); semis+=0.25
    x=np.concatenate(out); return norm_peak(np.concatenate([x,np.zeros(int(0.05*SR))]))
# ================= RETRO GAME (8-Bit) =================
def crush(x, bits=6, hold=2):
    x=np.repeat(x[::hold],hold)[:len(x)]; q=2**(bits-1); return np.round(x*q)/q
def notes(seq, duty=0.5, gap=0.004, dec=None):
    out=[]
    for f,d in seq:
        n=int(d*SR); x=sq8(np.full(n,f),duty)*(np.exp(-np.arange(n)/SR/dec) if dec else 1); x[-int(gap*SR):]=0 if gap else x[-1:]; out.append(x)
    return np.concatenate(out)
def rg(x, bits=6): return norm_peak(fade(crush(x,bits),0.001,0.01),-3)
def rg_jump(): t=T(0.2); return rg(sq8(300*3**(t/0.2),0.5)*np.linspace(1,0.6,len(t)))
def rg_coin(): return rg(notes([(1046.5,0.07),(1568,0.32)],0.5,0,dec=None)*np.concatenate([np.ones(int(0.07*SR)),np.exp(-T(0.32)/0.12)]))
def rg_laser(): t=T(0.25); return rg(sq8(1600*(140/1600)**(t/0.25),0.25)*np.exp(-t/0.2))
def rg_powerup():
    seq=[]; base=[523.3,659.3,784,1046.5]
    for k in range(3): seq+=[(f*2**(k*0.333),0.045) for f in base]
    return rg(notes(seq,0.25,0.003))
def lfsr_noise(n, clk):
    out=np.zeros(n); r=0x7FFF; acc=0.0; v=1.0; clk=np.broadcast_to(clk,(n,))
    for i in range(n):
        acc+=clk[i]/SR
        while acc>=1: acc-=1; b=(r^(r>>1))&1; r=(r>>1)|(b<<14); v=1.0 if r&1 else -1.0
        out[i]=v
    return out
def rg_explosion(): t=T(0.9); return rg(lfsr_noise(len(t),6000*(300/6000)**(t/0.9))*np.exp(-t/0.3),5)
def rg_hit(): t=T(0.16); return rg((0.6*lfsr_noise(len(t),9000)+0.6*sq8(220*(70/220)**(t/0.16),0.5))*np.exp(-t/0.07),5)
def rg_extralife(): return rg(notes([(784,0.08),(987.8,0.08),(1174.7,0.08),(1568,0.08),(1975.5,0.08),(2349.3,0.16)],0.5,0.006))
def rg_blip(): t=T(0.045); return rg(sq8(np.full(len(t),1250.0),0.5))
def rg_gameover():
    seq=[(392,0.18),(370,0.18),(349.2,0.18),(329.6,0.5)]; out=[]
    for f,d in seq: n=int(d*SR); tt=np.arange(n)/SR; out.append(tri(f*(1+0.012*np.sin(2*np.pi*6*tt)))*np.minimum(1,np.exp(-(tt-d*0.6)/0.06))*(np.arange(n)<n-200))
    return rg(np.concatenate(out),5)
def rg_teleport(): t=T(0.6); f=200*(8)**(t/0.6)*(1+0.15*np.sign(np.sin(2*np.pi*22*t))); return rg(sq8(f,0.5)*np.linspace(1,0.3,len(t)))
def rg_select(): return rg(notes([(660,0.04),(880,0.06)],0.25,0.004))
def rg_alarm(L=0.6):
    body=np.concatenate([sq8(np.full(int(0.3*SR),periodic_f(880,0.3)),0.5),sq8(np.full(int(0.3*SR),periodic_f(660,0.3)),0.5)])
    body=crush(lp(body,6000),6)*0.5; return loop_file(norm_rms(body,-15),0.1,0.2)
# ================= TEXTUREN (Schleifen) =================
def tx_vinyl(L=4.0):
    n=int(L*SR); hiss=circ_shape(n,lambda f: (f>800)*(f<9000)/np.sqrt(np.maximum(f,1)))*0.4
    hum=0.15*np.sin(2*np.pi*periodic_f(50,L)*np.arange(n)/SR)*0.2; x=hiss/np.std(hiss)*0.03+hum
    for _ in range(int(55*L)):
        i=rng.integers(0,n); w=rng.integers(8,60); a=rng.uniform(0.05,0.4)*(rng.random()<0.9 or 2.5)
        k=np.arange(w); x[(i+k)%n]+=a*rng.choice([-1,1])*np.exp(-k/(w/4))
    x=hp(np.tile(x,3),60)[n:2*n]; return loop_file(norm_rms(x,-24,-2))
def tx_tape(L=4.0):
    n=int(L*SR); x=circ_shape(n,lambda f: (f>40)/np.sqrt(np.maximum(f,1))*np.exp(-f/7000)); t=np.arange(n)/SR
    x*=1+0.15*np.sin(2*np.pi*periodic_f(0.5,L)*t); return loop_file(norm_rms(x,-24))
def tx_rain(L=6.0):
    n=int(L*SR); x=circ_shape(n,lambda f: (f>300)*np.exp(-f/9000))*0.0; x=x+circ_shape(n,lambda f:(f>400)*np.exp(-f/6000)); x=x/np.std(x)*0.05
    for _ in range(int(70*L)):
        i=rng.integers(0,n); f=rng.uniform(1500,5000); k=np.arange(int(0.03*SR)); x[(i+k)%n]+=rng.uniform(0.02,0.12)*np.sin(2*np.pi*f*k/SR)*np.exp(-k/SR/0.006)
    return loop_file(norm_rms(x,-22,-2))
def tx_wind(L=8.0):
    n=int(L*SR); base=circ_shape(n,lambda f:(f>30)/np.maximum(f,30)**0.5)
    def make(N):
        t=np.arange(N)/SR; fc=500+350*np.sin(2*np.pi*periodic_f(0.25,L)*t)+200*np.sin(2*np.pi*periodic_f(0.625,L)*t+1)
        return tvf(np.tile(base,N//n),fc,'band',3.0)*(0.7+0.3*np.sin(2*np.pi*periodic_f(0.375,L)*t))
    return loop_file(norm_rms(steady_tile(make,L,1),-20))
def tx_drone(L=8.0):
    n=int(L*SR); t=np.arange(n)/SR; x=np.zeros(n)
    for f in [55,55.25,82.4,110,110.375,164.8]:
        fq=periodic_f(f,L); x+=sum(np.sin(2*np.pi*fq*k*t+rng.uniform(0,6))/k for k in range(1,int(2500/fq)))
    def make(N):
        tt=np.arange(N)/SR; return tvf(np.tile(x,N//n),500+300*np.sin(2*np.pi*periodic_f(0.125,L)*tt),'low',1.3)
    return loop_file(norm_rms(steady_tile(make,L,1),-18))
def tx_pad(L=8.0):
    n=int(L*SR); t=np.arange(n)/SR; x=np.zeros(n)
    for f in [220,261.6,329.6,392,493.9]:
        for dt in (-0.006,0,0.006):
            fq=periodic_f(f*(1+dt),L); x+=sum(np.sin(2*np.pi*fq*k*t+rng.uniform(0,6))/k for k in range(1,int(4000/fq)))
    def make(N):
        tt=np.arange(N)/SR; return tvf(np.tile(x,N//n),900+500*np.sin(2*np.pi*periodic_f(0.125,L)*tt),'low',1.0)*(0.85+0.15*np.sin(2*np.pi*periodic_f(0.25,L)*tt))
    return loop_file(norm_rms(steady_tile(make,L,1),-18))
def tx_radio(L=4.0):
    n=int(L*SR); t=np.arange(n)/SR; nz=circ_shape(n,lambda f:(f>500)*(f<3200)); nz/=np.std(nz)
    wh=np.sin(2*np.pi*np.cumsum(periodic_f(900,L)+600*np.sin(2*np.pi*periodic_f(0.5,L)*t))/SR)
    am=0.6+0.4*np.sin(2*np.pi*periodic_f(7,L)*t)**2; x=0.5*nz*am+0.25*wh
    return loop_file(norm_rms(drive(x,1.5),-20))
def tx_glitch():
    src=stab(); out=[]
    for _ in range(26):
        s=rng.integers(0,len(src)-4000); l=rng.choice([300,600,1200,2400]); seg=src[s:s+l]
        for _ in range(rng.integers(1,5)): out.append(fade(seg,0.0005,0.002))
        if rng.random()<0.3: out.append(np.zeros(rng.choice([400,900])))
    x=crush(np.concatenate(out),rng.choice([5,7]),3); return trim_tail(norm_peak(x))
def tx_heart(L=1.6):
    n=int(L*SR); x=np.zeros(n); k=T(0.18); th=np.sin(ph(45+25*np.exp(-k/0.03)))*np.exp(-k/0.06)
    for s,g in [(0.0,1.0),(0.28,0.7)]: i=int(s*SR); x[i:i+len(th)]+=th*g
    return loop_file(norm_rms(lp(x,400),-17,-1),0.2,0.3)
def tx_ocean(L=8.0):
    n=int(L*SR); base=circ_shape(n,lambda f:(f>20)/np.maximum(f,20)**0.6)
    def make(N):
        tt=np.arange(N)/SR; sw=(0.5+0.5*np.sin(2*np.pi*periodic_f(0.25,L)*tt-1.2))**2
        return tvf(np.tile(base,N//n),400+2600*sw,'low',0.8)*(0.25+0.75*sw)
    return loop_file(norm_rms(steady_tile(make,L,1),-20))
def tx_static(L=4.0):
    n=int(L*SR); x=circ_shape(n,lambda f:(f>2000))*0.01
    for _ in range(int(16*L)):
        i=rng.integers(0,n); l=rng.integers(200,4000); k=np.arange(l); b=rng.standard_normal(l)*np.exp(-k/(l/3))*rng.uniform(0.1,0.6)
        x[(i+k)%n]+=b*(rng.random(l)<0.3)
    return loop_file(norm_rms(hp(np.tile(x,3),800)[n:2*n],-22,-2))
def tx_shimmer():
    t=T(4.5); x=np.zeros(len(t))
    for f,a in [(1046.5,1),(1568,0.6),(2093,0.5),(2637,0.35),(3136,0.25),(4186,0.2)]:
        x+=a*np.sin(2*np.pi*f*t*(1+0.0015*rng.standard_normal()))*np.exp(-t/1.4)
    return trim_tail(norm_peak(verb(fade(x,0.002,0.2),3.5,0.45,bright=9000)))
ORDER=['ss','ri','rg','tx','fk','bb']
def norm_st(x, db=-13.0, peak=-1.0, win=0.3):  # Einmal-Klänge: lautestes 300-ms-Fenster auf gleiche Lautheit
    x=hp(x,20); w=int(win*SR); e=np.convolve(x**2,np.ones(w)/w,'full'); r=np.sqrt(e.max())
    y=x*10**(db/20)/r; p=np.max(np.abs(y)); lim=10**(peak/20); return y if p<=lim else y*lim/p
def write_mp3(x, path, kbps):
    x=np.clip(x,-1,1); fd,wav=tempfile.mkstemp(suffix='.wav'); os.close(fd)
    w=wave.open(wav,'wb'); w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((x*32767).astype('<i2').tobytes()); w.close()
    subprocess.run(['ffmpeg','-y','-loglevel','error','-i',wav,'-codec:a','libmp3lame','-b:a',f'{kbps}k',path],check=True); os.remove(wav)
def build(SETS, kbps=lambda sid: 112):  # Sets bauen: (sid, Name, Kurzinfo, Delay, [(Name, Funktion, Art)]) → Dateien + Karte
    smp={}; sets=[]; total=0
    for sid,name,desc,delay,items in SETS:
        d=os.path.join(ROOT,'samples','pads',sid); os.makedirs(d,exist_ok=True); pads=[]
        for k,(n,fn,mode) in enumerate(items,1):
            r=fn(); key=f'{sid}/{k:02d}'; e={'n':n,'m':mode}
            if isinstance(r,tuple): x,ls,le=r; e['ls']=round(ls,5); e['le']=round(le,5)
            else: x=norm_st(r); e['t']=1
            p=os.path.join(d,f'{k:02d}.mp3'); write_mp3(x,p,kbps(sid)); total+=os.path.getsize(p)
            smp[key]=e; pads.append('werk:'+key); print(key,n,f'{len(x)/SR:.2f}s',os.path.getsize(p),flush=True)
        sets.append({'id':'w-'+sid,'name':name,'desc':desc,'delay':delay,'pads':pads})
    werk_save(sets,smp); print('gesamt',total,'Bytes')
def werk_save(sets, smp):  # in js/padsets-werk.js zusammenführen: gebaute Sets ersetzen, andere bleiben
    import re
    p=os.path.join(ROOT,'js','padsets-werk.js'); old={'sets':[],'smp':{}}
    if os.path.exists(p):
        m=re.search(r'PAD_WERK=(\{.*\});',open(p,encoding='utf-8').read())
        if m: old=json.loads(m.group(1))
    ids={x['id'] for x in sets}; pre={x['id'][2:] for x in sets}
    allsets=[x for x in old['sets'] if x['id'] not in ids]+sets
    allsets.sort(key=lambda x: ORDER.index(x['id'][2:]) if x['id'][2:] in ORDER else 99)
    allsmp={k:v for k,v in old['smp'].items() if k.split('/')[0] not in pre}; allsmp.update(smp)
    js=('"use strict";\n// Werk-Pad-Sets (#118) – erzeugt von tools/build-padsets.py und tools/build-padsets-groove.py, nicht von Hand ändern.\n'
        '// smp[key]: n Name, m Art (oneshot|loop), ls/le Loop in s, t=1 Stille vorn abschneiden. Datei samples/pads/<key>.mp3\n'
        'const PAD_WERK='+json.dumps({'sets':allsets,'smp':allsmp},ensure_ascii=False,separators=(',',':'))+';\n')
    open(p,'w',encoding='utf-8').write(js)
# ================= Sets =================
SETS=[
 ('ss','SOUNDSYSTEM','Sirenen · Horn · Dub-Echos · Scratch',0.3,[
   ('SIRENE',lambda: ss_siren(520,980,4.0),'loop'),('SIRENE SCHNELL',lambda: ss_siren(700,1150,11.0,1.0),'loop'),
   ('SIRENE FALL',lambda: ss_siren(380,1300,2.0,2.0,'ramp'),'loop'),('SIRENE STEIGT',ss_siren_rise,'oneshot'),
   ('HORN',ss_horn,'oneshot'),('HORN 4×',ss_horn3,'oneshot'),('DUB-STRAHL',ss_beam,'oneshot'),('ECHO-BEEP',ss_beep,'oneshot'),
   ('SCRATCH',ss_scratch,'oneshot'),('REWIND',ss_rewind,'oneshot'),('BOOM',ss_boom,'oneshot'),('FEDER-SNARE',ss_springsnare,'oneshot')]),
 ('ri','RISER & IMPACTS','Riser · Impacts · Whoosh · Reverse',0.0,[
   ('RAUSCH-RISER',ri_noise_riser,'oneshot'),('SYNTH-RISER',ri_synth_riser,'oneshot'),('DOWNLIFTER',ri_downlifter,'oneshot'),
   ('SNARE-WIRBEL',ri_snareroll,'oneshot'),('IMPACT',ri_impact,'oneshot'),('METALL-IMPACT',ri_metal,'oneshot'),
   ('WHOOSH',lambda: whoosh(1.0),'oneshot'),('WHOOSH KURZ',lambda: whoosh(0.45),'oneshot'),('REVERSE-BECKEN',ri_revcym,'oneshot'),
   ('CRASH',ri_crash,'oneshot'),('TAPE-STOP',ri_tapestop,'oneshot'),('STOTTERN',ri_stutter,'oneshot')]),
 ('rg','RETRO GAME','8-Bit · Sprung · Münze · Laser',0.0,[
   ('SPRUNG',rg_jump,'oneshot'),('MÜNZE',rg_coin,'oneshot'),('LASER',rg_laser,'oneshot'),('POWER-UP',rg_powerup,'oneshot'),
   ('EXPLOSION',rg_explosion,'oneshot'),('TREFFER',rg_hit,'oneshot'),('EXTRA-LEBEN',rg_extralife,'oneshot'),('BLIP',rg_blip,'oneshot'),
   ('GAME OVER',rg_gameover,'oneshot'),('TELEPORT',rg_teleport,'oneshot'),('AUSWAHL',rg_select,'oneshot'),('ALARM',rg_alarm,'loop')]),
 ('tx','TEXTUREN','Halten = Schleife · Vinyl · Regen · Flächen',0.0,[
   ('VINYL',tx_vinyl,'loop'),('BANDRAUSCHEN',tx_tape,'loop'),('REGEN',tx_rain,'loop'),('WIND',tx_wind,'loop'),
   ('DRONE',tx_drone,'loop'),('FLÄCHE',tx_pad,'loop'),('RADIO',tx_radio,'loop'),('MEER',tx_ocean,'loop'),
   ('HERZSCHLAG',tx_heart,'loop'),('STATIK',tx_static,'loop'),('GLITCH',tx_glitch,'oneshot'),('SHIMMER',tx_shimmer,'oneshot')]),
]
if __name__=='__main__': build(SETS, lambda sid: 96 if sid=='tx' else 112)
