# Werk-Pad-Sets FUNK (105 BPM, E-Moll) und BOOM BAP (90 BPM, C-Moll) aus echten Aufnahmen (alle CC0):
#   Karoryfer Black and Blue Basses (E-Bass „darkblack“, Staccato + Ghost Notes) – github.com/sfzinstruments/karoryfer.black-and-blue-basses
#   Karoryfer Bear Sax (Baritonsax 1926, Staccato vl4 + Growl) – github.com/sfzinstruments/karoryfer.bear-sax
#   Karoryfer Weresax (Altsax, f, Kondensatormikro) – github.com/sfzinstruments/karoryfer.weresax
#   VCSL (Tenorsax ohne Vibrato, TX81Z Clavisynth + FM Piano, Kawai-Flügel, Bass Drum 1, Snares, Hi-Hat, Tamburin, Shaker,
#         Claps, Cowbell) – github.com/sgossner/VCSL
# Stabs, Riffs, Breaks und Akkorde sind hier selbst gesetzt. Tonhöhe: Namen nur zur Wahl der nächsten Aufnahme, gestimmt wird
# nach Nennton laut Bibliothek (Oktav-Versatz je Bibliothek an den Teiltönen geprüft: Bass = Name−12, Bari/Alt/Tenor/Clav/Flügel = Name+12,
#   FM Piano = Name) plus Feinstimmung aus den Teiltönen.
# Loops (Break, Riffs, Akkordfolge): Takt dreimal gespielt, mittlerer Durchgang = eingeschwungen (Ausklang aus dem Takt davor),
#   dann loop_file wie bei den Texturen → nahtlos.
# Start: KARO=/pfad/zu/karoryfer-repos VCSL=/pfad/zu/VCSL python3 tools/build-padsets-groove.py
import os, sys, glob, re, importlib.util, numpy as np, soundfile as sf
from scipy.signal import resample_poly
from math import gcd
spec=importlib.util.spec_from_file_location('bp', os.path.join(os.path.dirname(os.path.abspath(__file__)),'build-padsets.py'))
bp=importlib.util.module_from_spec(spec); spec.loader.exec_module(bp)
SR=bp.SR; lp,hp,bp_,fade,verb,drive,loop_file,norm_rms,trim_tail,resamp=bp.lp,bp.hp,bp.bp,bp.fade,bp.verb,bp.drive,bp.loop_file,bp.norm_rms,bp.trim_tail,bp.resamp
KARO=os.environ.get('KARO','/tmp/cand'); VC=os.environ.get('VCSL','/tmp/cand/VCSL'); rng=np.random.default_rng(1105)
BASS=KARO+'/karoryfer.black-and-blue-basses/Samples/darkblack/'; BARI=KARO+'/karoryfer.bear-sax/Samples/'; ALTO=KARO+'/karoryfer.weresax/Samples/alto/'
TEN=VC+'/Aerophones/Reed Aerophones/Tenor Saxophone/Non-Vibrato/'; CLAV=VC+'/Electrophones/TX81Z/Clavisynth/'; FMP=VC+'/Electrophones/TX81Z/FM Piano/'
GP=VC+'/Chordophones/Zithers/Grand Piano, Kawai/Sustains/'; ID=VC+'/Idiophones/Struck Idiophones/'; MB=VC+'/Membranophones/Struck Membranophones/'
PC={'c':0,'c#':1,'db':1,'d':2,'d#':3,'eb':3,'e':4,'f':5,'f#':6,'gb':6,'g':7,'g#':8,'ab':8,'a':9,'a#':10,'bb':10,'b':11}
def M(n):  # Notenname (wissenschaftlich, C4 = 60) → MIDI
    m=re.match(r'([A-Ga-g][#b]?)(-?\d)$',n); return PC[m.group(1).lower()]+12*(int(m.group(2))+1)
def hz(m): return 440*2**((m-69)/12)
_C={}
def load(p):
    if p in _C: return _C[p]
    x,s=sf.read(p,always_2d=True); x=x.mean(1)
    if s!=SR: g=gcd(s,SR); x=resample_poly(x,SR//g,s//g)
    a=np.abs(x); i=max(0,int(np.argmax(a>a.max()*0.02))-int(0.002*SR)); x=x[i:]  # Anschlag an den Anfang (2 ms Vorlauf)
    _C[p]=x; return x
def fine(x, fn):  # Feinstimmung: Teiltöne 1–6 um die Nenn-Frequenz fn suchen, gewichtetes Mittel der Abweichung (Faktor)
    i=int(0.06*SR); seg=x[i:i+32768]; seg=np.pad(seg,(0,32768-len(seg)))*np.hanning(32768)
    A=np.abs(np.fft.rfft(seg)); X=20*np.log10(A+1e-12); X-=X.max(); df=SR/32768; num=den=0.0
    for h in range(1,7):
        c=h*fn; lo=int(c*0.96/df); hi=int(c*1.04/df)+1
        if hi>=len(X): break
        k=lo+int(np.argmax(X[lo:hi]))
        if X[k]<-40 or k<=lo or k>=hi-1: continue
        a,b,cc=X[k-1],X[k],X[k+1]; d=0.5*(a-cc)/(a-2*b+cc) if a-2*b+cc else 0; w=A[k]
        num+=w*np.log2((k+d)*df/c); den+=w
    return 2**(num/den) if den else 1.0
def tuned(p, midi, nom):  # Aufnahme p (Nennton nom laut Bibliothek) auf midi stimmen; Feinstimmung aus den Teiltönen
    x=load(p); r=hz(midi)/(hz(nom)*fine(x,hz(nom))); return resamp(np.concatenate([x,np.zeros(4)]),np.full(int(len(x)/r),r))
def play(files, conv, midi):  # nächste Aufnahme nach Namen (conv: Datei → MIDI laut Bibliothek), gestimmt
    p=min(files, key=lambda p: abs(conv(p)-midi)); return tuned(p, midi, conv(p))
def kname(p, rx, off):  # Karoryfer-Namen: Oktave + off
    m=re.search(rx,os.path.basename(p)); return PC[m.group(1)]+12*(int(m.group(2))+off)
BASS_ST=glob.glob(BASS+'stac/*_rr1.wav'); BASS_GH=glob.glob(BASS+'ghost/*_ghost_f_rr1.wav')
BARI_ST=glob.glob(BARI+'[a-g]*_vl4_rr1.wav'); ALTO_F=glob.glob(ALTO+'*_f_rr1_cnd.wav'); TEN_F=glob.glob(TEN+'*_vl3_rr1.wav')
CLAV_F=glob.glob(CLAV+'*_vl3.wav'); FMP_F=glob.glob(FMP+'*_vl2.wav'); GP_F=glob.glob(GP+'*_v3_rr1_Player.wav')
bass=lambda m: play(BASS_ST,lambda p: kname(p,r'darkblack_([a-g]b?)(\d)_',0),m)
ghost=lambda m: play(BASS_GH,lambda p: kname(p,r'darkblack_([a-g]b?)(\d)_',0),m)
bari=lambda m: play(BARI_ST,lambda p: kname(p,r'^([a-g]b?)(\d)_',2),m)
alto=lambda m: play(ALTO_F,lambda p: kname(p,r'^([a-g]b?)(\d)_',2),m)
tenor=lambda m: play(TEN_F,lambda p: M(re.search(r'Main_([A-G]#?\d)_',p).group(1))+12,m)
clav=lambda m: play(CLAV_F,lambda p: M(re.search(r'Clavisynth_([A-G]#?\d)_',p).group(1))+12,m)
fmp=lambda m: play(FMP_F,lambda p: M(re.search(r'FMPiano_([A-G]#?\d)_',p).group(1)),m)
piano=lambda m: play(GP_F,lambda p: M(re.search(r'sus_([A-G]#?-?\d)_',p).group(1))+12,m)
def cut(x, d, rel=0.03):  # auf Länge d kürzen, Ausklang rel
    n=int(d*SR); y=np.zeros(n+int(rel*SR)); k=min(len(x),len(y)); y[:k]=x[:k]
    r=int(rel*SR); y[n:]*=np.linspace(1,0,len(y)-n)**2; return y
def mix(parts, dur=None):  # parts: (start s, signal, gain)
    L=int(max(s*SR+len(x) for s,x,g in parts)) if dur is None else int(dur*SR); y=np.zeros(L)
    for s,x,g in parts:
        i=max(0,int(round(s*SR))); k=max(0,min(len(x),L-i))
        if k: y[i:i+k]+=x[:k]*g
    return y
def chord(inst, notes, d, spread=0.006, vel=None):
    return mix([(j*spread+abs(rng.normal(0,0.002)), cut(inst(m),d,0.08), (vel or 1.0)) for j,m in enumerate(notes)])
def loop_bars(make_bar, bar_s, bars=1):  # dreimal spielen, Mitte nehmen
    one=make_bar(); n=int(bar_s*bars*SR); y=np.zeros(n*3+len(one))
    for k in range(3): y[k*n:k*n+len(one)]+=one
    return y[n:2*n]
def comp(x, thr=-18, ratio=3.0, att=0.005, rel=0.12):  # einfacher Kompressor (Hüllkurve in dB)
    env=np.abs(x); a=np.exp(-1/(att*SR)); r=np.exp(-1/(rel*SR)); e=np.zeros_like(x); v=0.0
    for i in range(0,len(x),32):
        p=env[i:i+32].max(); v=a*v+(1-a)*p if p>v else r*v+(1-r)*p; e[i:i+32]=v
    db=20*np.log10(e+1e-9); g=np.where(db>thr,(thr+(db-thr)/ratio)-db,0); return x*10**(g/20)
def lofi(x, sr2=26000, bits=12, cutoff=8500, sat=1.6):  # Sampler-Charakter: runterrechnen, Bits, Tiefpass, Sättigung
    g=gcd(SR,sr2); y=resample_poly(x,sr2//g,SR//g); q=2**(bits-1); y=np.round(y/np.max(np.abs(y))*q)/q*np.max(np.abs(y))
    y=resample_poly(y,SR//g,sr2//g)[:len(x)]; return drive(lp(y,cutoff,2),sat)
# ---------- Drums ----------
KICK=MB+'Bass Drum 1/BDrumNew_hit_v%d_rr1_Sum.wav'; SN_M=MB+'Snare Drum, Modern 1/Snare2_HitNS_v%d_rr1_Mid.wav'
SN_R=MB+'Snare Drum, Rope Tension/Low/RopeSnare_low_sn_Main_vl%d_rr1.wav'; HH=ID+'Hi-Hat Cymbal/HiHat_HitC_v%d_rr1_Mid.wav'; HHO=ID+'Hi-Hat Cymbal/HiHat_HitO_rr1_Mid.wav'
def kick(v=7, pitch=1.0, d=0.6): x=load(KICK%v); return cut(resamp(np.concatenate([x,np.zeros(4)]),np.full(int(len(x)/pitch),pitch)) if pitch!=1 else x,d,0.05)
def drums(pattern, step, bars, swing=0.0, kit='funk'):
    parts=[]
    for b in range(bars):
        for k,hits in pattern[b%len(pattern)].items():
            for s in hits:
                sw=swing*step if s%2 else 0; t=(b*16+s)*step+sw+rng.normal(0,0.003)
                if k=='K': parts.append((max(0,t), kick(7 if kit=='funk' else 5, 1.0 if kit=='funk' else 0.88), 1.0))
                elif k=='S': parts.append((max(0,t), cut(load(SN_M%5) if kit=='funk' else load(SN_R%3),0.5,0.05), 0.85))
                elif k=='g': parts.append((max(0,t), cut(load(SN_M%4) if kit=='funk' else load(SN_R%2),0.2,0.03), 0.22))
                elif k=='H': parts.append((max(0,t), cut(load(HH%(4 if s%4==0 else 2)),0.12,0.03), 0.42 if s%4==0 else 0.26))
                elif k=='O': parts.append((max(0,t), cut(load(HHO),step*1.8,0.04), 0.35))
    return mix(parts)
# ================= FUNK (105 BPM, E-Moll) =================
F_ST=60/105/4
def horns(d, fall=False):  # Bläsersatz Em9: Bari E2 · Tenor B3 · Alt D4 · Alt F#4
    vs=[(bari,40,1.0),(tenor,59,0.55),(alto,62,0.5),(alto,66,0.45)]; parts=[]
    for j,(f,m,g) in enumerate(vs):
        x=f(m); x=cut(x,d if f is not bari else min(d,0.45),0.07)
        if fall and f is not bari:
            n=len(x); t=np.arange(n)/SR; r=2**(-(np.clip(t-d*0.45,0,None)/(d*0.55))**1.6*1.2); x=resamp(np.concatenate([x,np.zeros(4)]),r)[:n]; x=fade(x,0,0.15)
        parts.append((j*0.004+abs(rng.normal(0,0.003)),x,g))
    y=mix(parts); return verb(comp(y,-20,2.5),1.1,0.12,bright=7000)
def fk_stab_short(): return trim_tail(horns(0.22))
def fk_stab_long(): return trim_tail(horns(0.85))
def fk_fall(): return trim_tail(horns(1.1, fall=True))
def fk_growl():
    g=sorted(glob.glob(BARI+'growl*_rr1.wav'), key=lambda p: -len(load(p)))[0]; return trim_tail(verb(load(g),1.0,0.1))
FK_LICK=[(0,40,2,'n'),(2,40,1,'g'),(3,52,1,'n'),(5,50,1,'n'),(6,52,1,'g'),(7,43,1,'n'),(8,45,2,'n'),(10,46,1,'n'),(11,47,1,'n'),(12,40,2,'n'),(14,50,1,'n'),(15,52,1,'n')]
def fk_bass_bar():
    return mix([(s*F_ST+rng.normal(0,0.002)*(s>0), cut(bass(m) if k=='n' else ghost(m), l*F_ST*0.92, 0.02), 1.0 if k=='n' else 0.6) for s,m,l,k in FK_LICK])
def fk_lick(): return loop_file(norm_rms(comp(loop_bars(fk_bass_bar,16*F_ST),-22,3),-15),0.3,0.5)
def fk_slide():
    x=bass(40); n=int(0.9*SR); t=np.arange(n)/SR; r=np.where(t<0.08,1.0,np.where(t<0.32,2**((t-0.08)/0.24),2.0))
    y=resamp(np.concatenate([x,np.zeros(4)]),r)[:n]; return trim_tail(fade(y,0.001,0.12))
FK_CLAV=[(0,(64,67),1),(1,None,1),(2,(64,67),1),(3,(69,),1),(4,None,1),(5,(67,),1),(6,(64,),2),(8,(74,),1),(9,None,1),(10,(71,),1),(11,(69,),1),(12,(67,),1),(13,None,1),(14,(64,67),2)]
def fk_clav_bar():
    parts=[]
    for s,notes,l in FK_CLAV:
        t=s*F_ST+rng.normal(0,0.002)*(s>0)
        if notes is None: parts.append((t, hp(cut(clav(64),0.03,0.01),400), 0.35))  # gedämpfter Anschlag
        else: parts.append((t, chord(clav,notes,l*F_ST*0.7,0.003), 0.8))
    return mix(parts)
def fk_clav_riff(): return loop_file(norm_rms(comp(loop_bars(fk_clav_bar,16*F_ST),-22,2.5),-16),0.3,0.5)
def fk_clav_stab(): return trim_tail(verb(chord(clav,[52,56,62,67],0.35,0.004),0.8,0.1))  # E7#9
FK_DR=[{'K':[0,6,10],'S':[4,12],'g':[7,9,15],'H':[0,2,4,6,8,10,12],'O':[14]},{'K':[0,3,6,10,11],'S':[4,12],'g':[7,9,13],'H':[0,2,4,6,8,10,12,14]}]
def fk_break():
    y=loop_bars(lambda: drums(FK_DR,F_ST,2,0.06,'funk'),16*F_ST,2); y=verb(comp(y,-16,2.5),0.6,0.08,bright=9000)[:len(y)]
    return loop_file(norm_rms(drive(y,1.3),-14,-1),0.3,0.5)
def fk_tamb(): return trim_tail(load(ID+'Tambourine 1/Tamb1_Hit_v2_rr1_Mid.wav'))
def fk_cowbell(): return trim_tail(load(ID+'Cowbells/Cowbell1_Hit_v4_rr1_Mid.wav'))
def fk_claps(): return trim_tail(verb(mix([(0,load(ID+'Claps/Clap_rr1.wav'),1),(0.009,load(ID+'Claps/Clap_rr2.wav'),0.8),(0.017,load(ID+'Claps/Clap_rr3.wav'),0.6)]),0.9,0.15))
# ================= BOOM BAP (90 BPM, C-Moll) =================
B_ST=60/90/4; SW=0.16
def bb_kick(): return trim_tail(lofi(kick(7,0.82,0.7)*1.0,26000,12,6000,2.0))
def bb_snare(): return trim_tail(lofi(verb(cut(load(SN_R%3),0.5,0.06),0.7,0.18),26000,12,8000,1.8))
BB_DR=[{'K':[0,7,10],'S':[4,12],'g':[15],'H':[0,2,4,6,8,10,12,14]},{'K':[0,3,8,10],'S':[4,12],'g':[11],'H':[0,2,4,6,8,10,12,14]}]
def bb_break():
    y=loop_bars(lambda: drums(BB_DR,B_ST,2,SW,'bb'),16*B_ST,2); y=comp(y,-18,3)
    return loop_file(norm_rms(lofi(y,26000,12,8000,1.7),-14,-1),0.3,0.5)
CM9=[48,55,58,62,63]; FM9=[53,56,60,63,67]; AB=[44,51,55,60,63]; G7=[43,53,59,62,65]  # Cm9 · Fm9 · Abmaj7 · G7(b9-Farbe)
def bb_piano(): return trim_tail(lofi(chord(piano,[48,55,58,62,63],1.6,0.012),28000,12,7500,1.3))
def bb_rhodes(): return trim_tail(lofi(verb(chord(fmp,FM9,1.4,0.01),1.2,0.15),28000,12,7000,1.3))
def bb_rhodes_prog():
    bar=16*B_ST; seq=[(0,CM9),(1,AB),(2,FM9),(3,G7)]
    mk=lambda: mix([(b*bar/2+rng.normal(0,0.004), cut(chord(fmp,c,bar/2*0.95,0.012),bar/2*0.95,0.08), 1.0) for b,c in seq])
    y=loop_bars(mk,bar,2); return loop_file(norm_rms(lofi(y,28000,12,7000,1.2),-17),0.3,0.5)
BB_SAX=[(0,67,2),(2,70,1),(3,72,3),(6,70,1),(7,67,1),(8,65,2),(10,63,2),(12,60,4)]  # C-Moll-Pentatonik, 1 Takt
def bb_sax_bar(): return mix([(s*B_ST+(SW*B_ST if s%2 else 0)+rng.normal(0,0.004), cut(tenor(m),l*B_ST*0.95,0.06), 0.9) for s,m,l in BB_SAX])
def bb_sax(): return loop_file(norm_rms(lofi(verb(loop_bars(bb_sax_bar,16*B_ST),1.2,0.15)[:int(16*B_ST*SR)],28000,12,7000,1.3),-16),0.3,0.5)
def bb_sub():
    x=cut(bass(36),1.3,0.25); x=lp(x,180,4)*1.6+0.25*lp(x,900,2); return trim_tail(drive(x,1.6))
def bb_shaker(): return trim_tail(load(ID+'Shaker, Small/Mid_ShakerDouble_Down_rr1.wav'))
def bb_horn(): return trim_tail(lofi(horns(0.3),26000,12,7000,1.4))  # Bläser-Stab, gefiltert wie gesampelt
def bb_scratch():
    src=np.concatenate([np.zeros(int(0.05*SR)),horns(0.5),np.zeros(int(0.3*SR))]); d=0.8; t=np.arange(int(d*SR))/SR
    rate=np.interp(t,[0,0.06,0.18,0.22,0.36,0.4,0.52,0.56,0.8],[0,1.8,1.2,-1.7,-1.1,2.0,1.4,-1.5,-0.1]); rate=np.convolve(rate,np.ones(200)/200,'same')
    pos=np.cumsum(rate); pos=np.clip(pos-pos.min()+int(0.05*SR),0,len(src)-2); i=pos.astype(int); fr=pos-i
    x=(src[i]*(1-fr)+src[i+1]*fr)*np.clip(np.abs(rate)/0.3,0,1); return trim_tail(lofi(fade(x,0.002,0.05),26000,12,8000,1.3))
def bb_vinyl(): return bp.tx_vinyl(4.0)
SETS=[
 ('fk','FUNK','105 BPM · E-Moll · Bläser · Bass · Clav',0.0,[
   ('HORN KURZ',fk_stab_short,'oneshot'),('HORN LANG',fk_stab_long,'oneshot'),('HORN-FALL',fk_fall,'oneshot'),('BARI-GROWL',fk_growl,'oneshot'),
   ('BASS-LICK',fk_lick,'loop'),('BASS-SLIDE',fk_slide,'oneshot'),('CLAV-RIFF',fk_clav_riff,'loop'),('CLAV-STAB',fk_clav_stab,'oneshot'),
   ('FUNK-BREAK',fk_break,'loop'),('TAMBURIN',fk_tamb,'oneshot'),('COWBELL',fk_cowbell,'oneshot'),('CLAPS',fk_claps,'oneshot')]),
 ('bb','BOOM BAP','90 BPM · C-Moll · Break · Rhodes · Sax',0.0,[
   ('BREAK',bb_break,'loop'),('KICK',bb_kick,'oneshot'),('SNARE',bb_snare,'oneshot'),('SHAKER',bb_shaker,'oneshot'),
   ('PIANO Cm9',bb_piano,'oneshot'),('RHODES Fm9',bb_rhodes,'oneshot'),('RHODES-FOLGE',bb_rhodes_prog,'loop'),('SAX-PHRASE',bb_sax,'loop'),
   ('SUB-BASS',bb_sub,'oneshot'),('BLÄSER-STAB',bb_horn,'oneshot'),('SCRATCH',bb_scratch,'oneshot'),('VINYL',bb_vinyl,'loop')]),
]
if __name__=='__main__': bp.build(SETS, lambda sid: 128)
