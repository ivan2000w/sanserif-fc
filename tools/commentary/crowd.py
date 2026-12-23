# Builds the crowd clips from the public-domain recordings (see README.md).
# usage: crowd.py recordings chantsrc out
import sys,os,numpy as np,librosa,soundfile as sf
from scipy.signal import butter,sosfiltfilt,fftconvolve
src,shouts,out=sys.argv[1:4];os.makedirs(out,exist_ok=True)
SR=44100;rng=np.random.default_rng(3)
def load(n,a=0,b=None):
 y,_=librosa.load(f'{src}/{n}.wav',sr=SR,mono=True,offset=a,duration=None if b is None else b-a);return y
def band(y,lo,hi):return sosfiltfilt(butter(3,[lo,hi],'bandpass',fs=SR,output='sos'),y)
def rms(y,db):return y*(10**(db/20)/np.sqrt((y**2).mean()+1e-12))
def fades(y,i,o):
 i,o=int(i*SR),int(o*SR);e=np.ones(len(y));e[:i]=np.linspace(0,1,i)**2;e[len(y)-o:]*=np.linspace(1,0,o)**1.5
 return y*(e[:,None] if y.ndim==2 else e)
def ring(y,n):
 # Seamless: overlap the end over the start with equal power.
 y=np.tile(y,1+int(2*n/len(y))) if len(y)<n*1.12 else y
 k=min(int(1.5*SR),len(y)-n) ;z=y[:n].copy();t=np.linspace(0,np.pi/2,k);z[:k]=y[:k]*np.sin(t)+y[n:n+k]*np.cos(t);return z
def selfloop(y,x=1.0):
 k=int(x*SR);t=np.linspace(0,np.pi/2,k);z=y[k:].copy();z[-k:]=y[-k:]*np.cos(t)+y[:k]*np.sin(t);return z
def space(y,wet=.35,sec=1.6):
 # A wide open-air tail, different on each side.
 r=[]
 for _ in range(2):
  n=int(sec*SR);h=rng.standard_normal(n)*np.exp(-np.linspace(0,7,n));h=band(h,200,4200);h/=np.sqrt((h**2).sum())
  w=fftconvolve(y,h)[:len(y)+int(.8*SR)];r.append((1-wet)*np.pad(y,(0,len(w)-len(y)))+wet*w)
 return np.stack(r,1)
def mix(n,*parts):
 z=np.zeros(int(n*SR))
 for at,y in parts:
  i=int(at*SR);y=y[:max(0,len(z)-i)];z[i:i+len(y)]+=y
 return z
def norm(y,peak=.89,db=None):
 if db is not None:y=np.tanh(rms(y,db)*1.0)
 return y*peak/np.abs(y).max()
def save(n,y):sf.write(f'{out}/{n}.wav',y,SR);print(n,round(len(y)/SR,1),round(20*np.log10(np.sqrt((y**2).mean())),1))

# Bed: several distant crowds on top of each other, so no words come through.
N=18*SR;half=[]
for k in range(2):
 z=np.zeros(N)
 for name,a,b,hi,db in [('369419',6,27,1900,-18),('189822',7.5,16.4,2600,-21),('410866',3,16,2400,-22),('130568',6,14,1600,-22),('369419',0,20,1300,-20)]:
  y=selfloop(load(name,a,b));y=np.tile(y,int(np.ceil(N/len(y)))+2)
  # Fit a whole number of turns into the loop.
  turns=max(1,round(N/len(selfloop(load(name,a,b)))));one=selfloop(load(name,a,b))
  one=librosa.effects.time_stretch(one,rate=len(one)*turns/N);y=np.tile(one,turns)[:N];y=np.pad(y,(0,N-len(y)),mode='wrap')
  y=np.roll(y,int(rng.integers(N)));z+=rms(band(np.tile(y,3),140,hi)[N:2*N],db)
 half.append(z)
bed=np.stack(half,1)*.9;bed*=.5/np.abs(bed).max()
save('bed',np.concatenate([bed[-int(.2*SR):],bed,bed[:int(.3*SR)]]))

g=load('113698');c=load('397434');rock=load('130568');small=load('264377')
for i,(a,b) in enumerate([(1.2,8.7),(0.6,8.1)]):
 z=mix(8.2,(0,fades(rms(small[int(i*7*SR):int((i*7+5.5)*SR)],-21),.02,3)),(0,fades(rms(c[int(a*SR):int(b*SR)],-15),.12,3)),(.15,fades(rms(np.tile(selfloop(g),3)[:int(7*SR)],-17),.4,3)),(.05,fades(rms(rock[int((.6+i*11)*SR):int((.6+i*11+7)*SR)],-17),.3,3)))
 save(f'roar{i}',fades(norm(space(z,.3),db=-13),.01,1.5))
o=load('264376')
for i,sh in enumerate([0,-1.5]):
 z=mix(3.4,*[(d,fades(rms(librosa.effects.pitch_shift(o[int(s*SR):int((s+2.4)*SR)],sr=SR,n_steps=p+sh),-20),.05,1.6)) for d,s,p in [(0,.2,0),(.04,.25,-2.5),(.09,.1,1.4),(.06,.3,-4)]])
 save(f'ooh{i}',fades(norm(space(z,.5),db=-16),.01,1))
f=load('189822',.3,4.5)
save('groan0',fades(norm(space(mix(4.4,(0,fades(rms(f,-18),.05,1.5)),(.1,fades(rms(librosa.effects.pitch_shift(f,sr=SR,n_steps=-3),-19),.1,1.5)),(0,fades(rms(librosa.effects.pitch_shift(o[:int(3*SR)],sr=SR,n_steps=-7),-22),.2,1.8))),.45),db=-17),.02,1.2))
a=load('57587')
save('cheer0',fades(norm(space(mix(5.2,(0,fades(rms(a,-18),.08,2)),(.1,fades(rms(small[int(9*SR):int(13*SR)],-24),.1,2.5)),(.0,fades(rms(c[int(9*SR):int(14*SR)],-19),.2,2.5))),.3),db=-17),.02,1.4))
s=load('397434',1.0,4.2);save('swell0',fades(norm(space(band(rms(s,-18),150,2600),.4),db=-19),.9,1.7))
# Only the clapping at the end of the supporters' recording.
save('clap0',fades(norm(space(load('426761',7.6,15.8),.35),db=-17),.5,2))

# Club chant: forty people built from six invented voices, a drum and claps.
def word(n):
 y,_=librosa.load(f'{shouts}/{n}.wav',sr=SR);y,_=librosa.effects.trim(y,top_db=28);return y
def choir(name,length,count=36):
 z=np.zeros(int((length+.6)*SR))
 for k in range(count):
  y=word(f'{name}{k%6}');y=librosa.effects.time_stretch(y,rate=len(y)/SR/length)
  y=librosa.effects.pitch_shift(y,sr=SR,n_steps=float(rng.uniform(-2.2,2.2)))
  i=int(abs(rng.normal(0,.035))*SR);y=rms(y,-20)[:len(z)-i];z[i:i+len(y)]+=y*rng.uniform(.4,1)
 return rms(z,-17)
def clap(count=40):
 z=np.zeros(int(.35*SR))
 for _ in range(count):
  n=int(.03*SR);h=band(rng.standard_normal(n*3),rng.uniform(700,1100),rng.uniform(2200,3800))[n:2*n]*np.exp(-np.linspace(0,6,n));i=int(abs(rng.normal(0,.016))*SR);z[i:i+n]+=h*rng.uniform(.3,1)
 return z/np.abs(z).max()
def drum():
 t=np.arange(int(.4*SR))/SR;return np.sin(2*np.pi*(58*t+30*(1-np.exp(-t*28))/28))*np.exp(-t*11)
beat=60/126
if os.path.exists(f'{shouts}/sans0.wav'):
 for v,plan in enumerate([[(0,'sans',2)],[(0,'allez',3),(4,'sans',2)]]):
  # Three rounds; claps answer the voices.
  bar=8;parts=[];made={n:choir(n,l*beat) for _,n,l in plan}
  for r in range(3):
   o0=r*bar*beat
   for at,n,l in plan:parts.append((o0+at*beat,made[n]*.9))
   for b in ([3,4,5,5.5,6] if v==0 else [3,7]):parts+= [(o0+b*beat,clap()*.42),(o0+b*beat,drum()*.5)]
   parts.append((o0,drum()*.6))
  save(f'chant{v}',fades(norm(space(mix(3*bar*beat,*parts),.42),db=-17),.05,1.2))
