# A stand full of supporters answering the speaker with the scorer's surname.
# Two clips per player, nom<ID> and nomb<ID>, so the repeats are not identical.
# usage: stand.py takes speakerdir recordings out report.json [id ...]
#   takes/<ID>/*.wav from supporters.py, speakerdir/<First><n>.wav from namevoice.py,
#   report.json: check.py on both ({"<First><n>": [score, ...], "<ID>/<file>": [score, ...]})
import sys,os,glob,functools,json,pathlib,subprocess,concurrent.futures as cf,numpy as np,librosa,soundfile as sf
from scipy.signal import butter,sosfiltfilt,fftconvolve,stft,istft
from scipy.ndimage import gaussian_filter1d as smooth
SR=44100;HOP=512;here=pathlib.Path(__file__).parent
def filt(y,k,f,o=2):return sosfiltfilt(butter(o,f,k,fs=SR,output='sos'),y,axis=0)
def rms(y,db):return y*(10**(db/20)/np.sqrt((y**2).mean()+1e-12))
def load(f):return librosa.effects.trim(librosa.load(f,sr=SR)[0],top_db=28)[0].astype(float)
def speed(y,r):
 # Like a tape: pitch and body size move together. A pitch shifter sounds robotic.
 return np.interp(np.arange(0,len(y)-1,r),np.arange(len(y)),y)
def follow(y,where,n):
 # Overlap-add along a time map, always cutting where the waves fit.
 w=int(.04*SR);h=w//2;reach=int(.01*SR);win=np.hanning(w);y=np.pad(y,(w,w*2+reach));z=np.zeros(n+w);want=None
 for at in range(0,n,h):
  i=int(np.clip(where(at),0,len(y)-3*w-reach))+w
  if want is not None:
   lo=max(0,i-reach);seg=y[lo:i+reach+w];c=np.correlate(seg[::4],want[::4],'valid');i=lo+4*int(np.argmax(c))
  z[at:at+w]+=y[i:i+w]*win;want=y[i+h:i+h+w]
  if len(want)<w:break
 return z[:n]
# The 1e-3 keeps silent frames from being all zero, which has no direction to compare.
def mel(y):return librosa.util.normalize(librosa.feature.mfcc(y=y,sr=SR,n_mfcc=13,hop_length=HOP)[1:]+1e-3,axis=0)
def takes(folder,score,shortest=.75,longest=1.15):
 t={}
 for f in sorted(glob.glob(folder+'/*.wav')):
  y=load(f)
  if .4<len(y)/SR<max(1.7,longest*2.05):t[f]=y
 names=list(t);M=[mel(t[f]) for f in names];cost=np.zeros((len(M),)*2)
 for i in range(len(M)):
  for j in range(i):
   D,p=librosa.sequence.dtw(M[i],M[j],metric='cosine');cost[i,j]=cost[j,i]=D[-1,-1]/len(p)
 # The lead is a take most others agree with and the listening check could read.
 agree=np.median(cost,1);id=os.path.basename(folder)
 read=np.array([score.get(f'{id}/{os.path.basename(f)[:-4]}',[0])[0] for f in names])
 lead=int(np.argmin(agree/agree.mean()-.6*read));keep=[i for i in np.argsort(cost[lead]-.05*read) if i!=lead][:int(len(names)*.75)]
 y=t[names[lead]];target=np.clip(len(y)/SR,shortest,longest);r=len(y)/SR/target
 base=follow(y,lambda at:at*r,int(target*SR));B=mel(base);T=[base]
 for i in keep:
  y=t[names[i]];_,p=librosa.sequence.dtw(B,mel(y),metric='cosine');p=p[::-1]
  line=np.array([p[p[:,0]==k,1].mean() for k in range(B.shape[1])]);line=smooth(line,3,mode='nearest')
  T.append(follow(y,lambda at:np.interp(at/HOP,np.arange(len(line)),line)*HOP,len(base)))
 out=[]
 for y in T:
  k=int(.008*SR);y[:k]*=np.linspace(0,1,k);k=int(.05*SR);y[-k:]*=np.linspace(1,0,k);out.append(rms(filt(y,'highpass',140),-20))
 return out,names[lead],read[lead]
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
def stand(T,rng,n,people=170,near=18,far=60,sync=.01):
 # Everyone has a seat: distance makes a voice quieter, duller and later.
 rings=np.zeros((4,n,2))
 order=[i for _ in range(people//len(T)+1) for i in rng.permutation(len(T))]
 for i in order[:people]:
  y=speed(T[i],float(np.exp(rng.normal(0,.06))));d=near+(far-near)*np.sqrt(rng.uniform());a=max(0,int((.07+rng.normal(0,sync)+(d-near)/343*.4)*SR))
  y=y[:n-a];g=(near/d)**.7*rng.lognormal(0,.25);p=rng.uniform(.12,.88);k=min(3,int((d-near)/(far-near)*4))
  rings[k,a:a+len(y),0]+=y*g*np.cos(p*np.pi/2);rings[k,a:a+len(y),1]+=y*g*np.sin(p*np.pi/2)
 return sum(filt(r,'lowpass',cut,1) for r,cut in zip(rings,(6500,4800,3600,2700)))
def roar(name,at,n):
 y=np.atleast_2d(librosa.load(f'{recordings}/{name}.wav',sr=SR,mono=False,offset=at,duration=n/SR+1)[0]);y=np.stack([y[0],y[-1]],1).astype(float)
 return filt(np.pad(y,((0,max(0,n-len(y))),(0,0)),mode='wrap')[:n],'highpass',150)
# Moments in which real people shout together, by Freesound id.
shouted=[('400589',9.3,11.3),('237675',3.75,4.9),('237682',6.2,7.3),('237683',4.5,6),('101309',1.2,3.7),('240760',2,13)]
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
 # A real crowd that says the name: it keeps its own grain, the name shapes tone and loudness.
 N,H=1024,256;out=[];_,_,V=stft(voice.mean(1),SR,nperseg=N,noverlap=N-H);env=smooth(smooth(np.abs(V)**2,2,axis=0),.6,axis=1)
 for k in(0,1):
  _,_,X=stft(crowd[:,k],SR,nperseg=N,noverlap=N-H);own=smooth(smooth(np.abs(X)**2,7,axis=0),60,axis=1)
  out.append(istft(X*np.sqrt(env/(own+own.max()*1e-5)),SR,nperseg=N,noverlap=N-H)[1][:len(voice)])
 return np.stack(out,1)
def player(p):
 id=p['id'];folder=f'{shouts}/{same.get(id,id)}';T,lead,read=takes(folder,score);first=p['full'].split()[0]
 # The clearest first name for the speaker, his own voice when it is good enough.
 names=[i for i in range(6) if f'{first}{i}' in score];call=5 if score[f'{first}5'][0]>=.7 else max(names,key=lambda i:score[f'{first}{i}'][0])
 pa=filt(np.tanh(rms(filt(load(f'{speaker}/{first}{call}.wav'),'bandpass',[300,3600]),-13)*1.5),'bandpass',[280,3800],1)
 for v,tag in enumerate(('nom','nomb')):
  rng=np.random.default_rng(id*2+v);n=int((len(T[0])/SR+1.35)*SR);h=bowl(rng,2.2,2.2,[(.03,.35,.03),(.36,.35,.1)])
  s=stand(T,rng,n);crowd=carrier(rng,n,v*1.7)
  c=rms(echo(rms(morph(s,crowd),-20)+rms(s,-19.5),h,.3,n),-14)
  at=len(pa)-int(.12*SR);z=np.zeros((at+n,2));q=echo(pa,bowl(rng,2.2,2.2,[(.19,.5,.02),(.38,.35,.05)]),.5,at+n)
  z+=q*(10**(-19/20)/np.sqrt((pa**2).mean()));z[at:]+=c;z=filt(filt(z,'highpass',180),'lowpass',7500,1)
  z=np.tanh(z*1.15);o=int(.6*SR);z[-o:]*=np.linspace(1,0,o)[:,None]**1.5
  sf.write(f'{out}/{tag}{id}.wav',z*.89/np.abs(z).max(),SR)
  if not v:sf.write(f'{out}/only{id}.wav',c*.5/np.abs(c).max(),SR)
 return f"{id} {p['full']}: {len(T)} takes, lead {os.path.basename(lead)} {read}, {len(z)/SR:.1f} s"
def setup(*given):
 global shouts,speaker,recordings,out,score
 shouts,speaker,recordings,out,report=given;os.makedirs(out,exist_ok=True);score=json.load(open(report))
last=json.load(open(here/'surnames.json'));same={int(k):int(next(j for j in last if last[j]==t)) for k,t in last.items()}
if __name__=='__main__':
 setup(*sys.argv[1:6])
 want=set(map(int,sys.argv[6:]));ps=[p for p in json.load(open(here/'../../src/roster.json')) if not want or p['id'] in want]
 with cf.ProcessPoolExecutor(int(os.environ.get('J','4'))) as e:
  for r in e.map(player,ps):print(r,flush=True)
