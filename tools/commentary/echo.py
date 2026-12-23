# One call and response per player: the stadium speaker, then the whole stand.
# usage: echo.py namesdir outdir report.json   (report: check.py on the shouts)
import sys,os,json,pathlib,numpy as np,librosa,soundfile as sf
from scipy.signal import butter,sosfiltfilt,fftconvolve
src,out,report=sys.argv[1:4];os.makedirs(out,exist_ok=True);SR=44100
score=json.load(open(report));here=pathlib.Path(__file__).parent
band=lambda y,lo,hi:sosfiltfilt(butter(2,[lo,hi],'bandpass',fs=SR,output='sos'),y)
rms=lambda y,db:y*(10**(db/20)/np.sqrt((y**2).mean()+1e-12))
def shout(first,i):
 y,_=librosa.load(f'{src}/{first}{i}.wav',sr=SR);return librosa.effects.trim(y,top_db=26)[0]
for p in json.load(open(here/'../../src/roster.json')):
 first=p['full'].split()[0];rng=np.random.default_rng(p['id'])
 good=sorted(range(6),key=lambda i:-score[f'{first}{i}'][0])
 takes={i:shout(first,i) for i in range(6)}
 fit=lambda i:.35<len(takes[i])/SR<1.7
 best=score[f'{first}{good[0]}'][0]
 stand=[i for i in good if fit(i) and score[f'{first}{i}'][0]>best-.3][:4] or good[:2]
 call=5 if fit(5) and score[f'{first}5'][0]>=.7 else stand[0]
 size=float(np.clip(np.median([len(takes[i]) for i in stand])/SR,.5,.95))
 # Forty people, close together but never exactly in time.
 crowd=np.zeros(int((size+.5)*SR))
 for k in range(40):
  y=takes[stand[k%len(stand)]];y=librosa.effects.time_stretch(y,rate=len(y)/SR/size)
  y=librosa.effects.pitch_shift(y,sr=SR,n_steps=float(rng.uniform(-1.3,1.3)))
  i=int(abs(rng.normal(0,.018))*SR);y=rms(y,-20)[:len(crowd)-i];crowd[i:i+len(y)]+=y*rng.uniform(.4,1)
 # The speaker comes out of the stadium horns.
 pa=np.tanh(rms(band(takes[call],320,3600),-13)*1.6);at=len(pa)/SR+.12
 z=np.zeros(int((at+size+1.1)*SR));z[:len(pa)]+=rms(pa,-19);i=int(at*SR);z[i:i+len(crowd)]+=rms(crowd,-14)
 n=int(1.3*SR);h=band(rng.standard_normal(n)*np.exp(-np.linspace(0,7,n)),200,4000);h/=np.sqrt((h**2).sum())
 z=.8*z+.2*fftconvolve(z,h)[:len(z)];o=int(.5*SR);z[-o:]*=np.linspace(1,0,o)**1.5
 z=np.tanh(rms(z,-13)*1.1);z*=.89/np.abs(z).max();sf.write(f"{out}/nom{p['id']}.wav",z,SR)
 print(first,'call',call,'stand',stand,round(len(z)/SR,1))
