# The background crowd and the clapping, from public-domain recordings (see README.md).
# usage: crowd.py recordings out
import sys,os,numpy as np,librosa,soundfile as sf
from scipy.signal import butter,sosfiltfilt,fftconvolve
src,out=sys.argv[1:3];os.makedirs(out,exist_ok=True)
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

# Only the clapping at the end of the supporters' recording.
save('clap0',fades(norm(space(load('426761',7.6,15.8),.35),db=-17),.5,2))
