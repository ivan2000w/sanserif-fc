# Building blocks for a stand full of supporters. Used by terrace.py.
import functools,numpy as np,librosa,soundfile as sf
from scipy.signal import butter,sosfiltfilt,fftconvolve,stft,istft
from scipy.ndimage import gaussian_filter1d as smooth
SR=44100
def filt(y,k,f,o=2):return sosfiltfilt(butter(o,f,k,fs=SR,output='sos'),y,axis=0)
def rms(y,db):return y*(10**(db/20)/np.sqrt((y**2).mean()+1e-12))
def load(f):return librosa.effects.trim(librosa.load(f,sr=SR)[0],top_db=28)[0].astype(float)
def speed(y,r):
 # Like a tape: pitch and body size move together. A pitch shifter sounds robotic.
 return np.interp(np.arange(0,len(y)-1,r),np.arange(len(y)),y)
def bowl(rng,sec,rt,slaps):
 # Echo of a stadium: the roof, the stand across the pitch, then a tail that gets duller.
 out=[]
 for _ in range(2):
  n=int(sec*SR);t=np.arange(n)/SR;h=np.zeros(n)
  for f,r in((250,1.15),(500,1.1),(1000,1),(2000,.75),(4000,.45)):h+=filt(rng.standard_normal(n),'bandpass',[f*.7,f*1.42])*np.exp(-6.9*t/(rt*r))*(1-np.exp(-t/.06))
  h/=np.sqrt((h**2).sum())
  for at,g,w in slaps:
   m=int(w*SR);b=filt(rng.standard_normal(m*2),'bandpass',[250,2600])[:m]*np.hanning(m);b/=np.sqrt((b**2).sum());i=int((at+rng.uniform(-.006,.006))*SR);h[i:i+m]+=g*b
  out.append(h/np.sqrt((h**2).sum()))
 return out
def echo(y,h,wet,n):
 y=y if y.ndim==2 else np.stack([y,y],1);y=np.pad(y,((0,max(0,n-len(y))),(0,0)))[:n]
 w=np.stack([fftconvolve(y[:,k],h[k])[:n] for k in(0,1)],1);w*=np.sqrt((y**2).sum()/(w**2).sum());return np.sqrt(1-wet)*y+np.sqrt(wet)*w
def stand(T,rng,n,people=170,near=18,far=60,sync=.01,loose=.06):
 # Everyone has a seat: distance makes a voice quieter, duller and later.
 rings=np.zeros((4,n,2))
 order=[i for _ in range(people//len(T)+1) for i in rng.permutation(len(T))]
 for i in order[:people]:
  y=speed(T[i],float(np.exp(rng.normal(0,loose))));d=near+(far-near)*np.sqrt(rng.uniform());a=max(0,int((.07+rng.normal(0,sync)+(d-near)/343*.4)*SR))
  y=y[:n-a];g=(near/d)**.7*rng.lognormal(0,.25);p=rng.uniform(.12,.88);k=min(3,int((d-near)/(far-near)*4))
  rings[k,a:a+len(y),0]+=y*g*np.cos(p*np.pi/2);rings[k,a:a+len(y),1]+=y*g*np.sin(p*np.pi/2)
 return sum(filt(r,'lowpass',cut,1) for r,cut in zip(rings,(6500,4800,3600,2700)))
def roar(name,at,n):
 y=np.atleast_2d(librosa.load(f'{recordings}/{name}.wav',sr=SR,mono=False,offset=at,duration=n/SR+1)[0]);y=np.stack([y[0],y[-1]],1).astype(float)
 return filt(np.pad(y,((0,max(0,n-len(y))),(0,0)),mode='wrap')[:n],'highpass',150)
# Moments in which real people shout together, by Freesound id.
shouted=[('400589',9.3,11.3),('237675',3.75,4.9),('237682',6.2,7.3),('237683',4.5,6),('101309',1.2,3.7),('240760',2,13)]
recordings=''  # folder with the Freesound files, set by terrace.py
@functools.cache
def voices(recordings):
 pool=[]
 for f,a,b in shouted:
  y=librosa.load(f'{recordings}/{f}.wav',sr=SR,offset=a,duration=b-a)[0].astype(float);y=filt(y,'highpass',180);level=smooth(y**2,.15*SR);pool.append(y/np.sqrt(level+level.max()*.02))
 return pool
def throats(rng,n,layers=7):
 # Those moments cut in short grains and laid over each other: a crowd that shouts without a word.
 z=np.zeros((n+SR,2));pool=voices(recordings)
 step=int(.3*SR/layers)
 for at in range(0,n,step):
  y=pool[rng.integers(len(pool))];w=int(rng.uniform(.22,.38)*SR);i=int(rng.integers(max(1,len(y)-int(w*1.15))))
  g=speed(y[i:i+int(w*1.15)],float(np.exp(rng.normal(0,.05))));g=g*np.hanning(len(g));p=rng.uniform(.1,.9);g=g[:len(z)-at]
  z[at:at+len(g),0]+=g*np.cos(p*np.pi/2);z[at:at+len(g),1]+=g*np.sin(p*np.pi/2)
 return z[:n]
def carrier(rng,n,at=0):
 # Mostly throats, with a wide roar behind them.
 return rms(throats(rng,n),-18)+sum(rms(roar(f,a+at,n),-26) for f,a in(('113698',0),('369419',4),('397434',2)))
def morph(voice,crowd):
 # A real crowd that follows the words: it keeps its own grain, the voices shape tone and loudness.
 N,H=1024,256;out=[];_,_,V=stft(voice.mean(1),SR,nperseg=N,noverlap=N-H);env=smooth(smooth(np.abs(V)**2,2,axis=0),.6,axis=1)
 for k in(0,1):
  _,_,X=stft(crowd[:,k],SR,nperseg=N,noverlap=N-H);own=smooth(smooth(np.abs(X)**2,7,axis=0),60,axis=1)
  out.append(istft(X*np.sqrt(env/(own+own.max()*1e-5)),SR,nperseg=N,noverlap=N-H)[1][:len(voice)])
 return np.stack(out,1)
