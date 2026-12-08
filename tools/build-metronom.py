# Metronom-Klang „Cowbell“ (#100): echte gedämpfte Kuhglocke aus VCSL (CC0, Versilian Studios)
#   Idiophones/Struck Idiophones/Cowbells/Cowbell1_Muted_v3 (laut, Taktanfang) und _v2 (leise, übrige Schläge)
# Ausgabe samples/metronom/cowbell-<n>.wav: mono 44,1 kHz 16 bit, zwei Schläge ab 0 s und 0,5 s,
# Anschlag genau am Slot-Anfang, je 0,45 s mit Ausblenden (letzte 40 %), beide auf −1 dBFS Spitze.
# Start: VCSL=/pfad/zu/vcsl python3 tools/build-metronom.py
import os, sys, wave, numpy as np
SRC=os.path.join(os.environ.get('VCSL','vcsl'),'Idiophones','Struck Idiophones','Cowbells')
OUT=os.path.join(os.path.dirname(__file__),'..','samples','metronom','cowbell-1.wav')
SR=44100; SLOT=0.5; LEN=0.45
def load(name):
    w=wave.open(os.path.join(SRC,name)); assert w.getframerate()==SR
    x=np.frombuffer(w.readframes(w.getnframes()),dtype='<i2').reshape(-1,w.getnchannels()).mean(1)/32768.0
    a=np.abs(x); on=max(0,int(np.argmax(a>a.max()*0.05))-int(0.0015*SR))   # 1,5 ms Vorlauf vor dem Anschlag
    y=x[on:on+int(LEN*SR)].copy(); n=len(y); k=int(n*0.6); y[k:]*=np.cos(np.linspace(0,np.pi/2,n-k))**2
    return y/np.abs(y).max()*10**(-1/20)
out=np.zeros(int(2*SLOT*SR))
for i,nm in enumerate(['Cowbell1_Muted_v3_rr1_Mid.wav','Cowbell1_Muted_v2_rr1_Mid.wav']):
    y=load(nm); s=int(i*SLOT*SR); out[s:s+len(y)]=y
os.makedirs(os.path.dirname(OUT),exist_ok=True)
w=wave.open(OUT,'wb'); w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((out*32767).astype('<i2').tobytes()); w.close()
print(OUT, os.path.getsize(OUT),'Bytes')
