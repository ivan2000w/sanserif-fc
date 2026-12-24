# Chants and reactions of the stand, from recordings of real supporters.
# usage: terrace.py takes recordings out report.json
#   takes/{sans,allez,nous,allezsans}/*.wav from: supporters.py takes chants
from stand import *
import stand as S
beat=60/116
def fades(y,i,o):
 i,o=int(i*SR),int(o*SR);y=y.copy();y[:i]*=np.linspace(0,1,i)[:,None]**1.5;y[-o:]*=np.linspace(1,0,o)[:,None]**1.6;return y
def norm(y,db):
 y=np.tanh(rms(y,db)*1.05);return y*.89/np.abs(y).max()
def real(f,a,b,rate=1.):
 y=librosa.load(f'{S.recordings}/{f}.wav',sr=SR,offset=a,duration=b-a)[0].astype(float);y=filt(speed(y,rate),'highpass',110);k=int(.4*SR);y[-k:]*=np.linspace(1,0,k)**1.4;return y
def lay(n,*parts):
 z=np.zeros((int(n*SR),2))
 for at,y in parts:
  y=y if y.ndim==2 else np.stack([y,y],1);i=max(0,int(at*SR));y=y[:max(0,len(z)-i)];z[i:i+len(y)]+=y
 return z
def wide(y,rng,wet=.35):
 y=y if y.ndim==2 else np.stack([y,y],1);return echo(y,bowl(rng,1.8,1.6,[(.03,.3,.03),(.33,.2,.09)]),wet,len(y)+int(.7*SR))
def save(name,y):sf.write(f'{S.out}/{name}.wav',y,SR);print(name,round(len(y)/SR,1),flush=True)

def reactions():
 rng=np.random.default_rng(4)
 # A near miss, as four real ones sounded.
 for i,(f,a,b,peak) in enumerate((('237675',3.45,7.6,.4),('237682',5.6,9.8,.6),('237683',4.05,8.4,.5),('237684',5.05,8.9,.4))):
  save(f'ooh{i}',fades(norm(wide(real(f,a,b),rng,.25),-17),peak*.4,1.8))
 # Disappointment is the same crowd, lower and slower.
 for i,(f,a,b,r,g,c,d,q) in enumerate((('237683',.15,3.2,.84,'324890',11.9,15.2,.74),('237682',6.3,9.6,.8,'324890',.9,4.4,.7))):
  x=rms(real(f,a,b,r),-18);y=filt(rms(real(g,c,d,q),-23),'lowpass',2600,1);save(f'groan{i}',fades(norm(wide(lay(4.4,(0,x),(.05,y),(.1,rms(real('124996',0,1.9,.8),-26))),rng,.4),-18),.08,2))
 # The murmur that rises when somebody shoots.
 for i,(f,a,b) in enumerate((('237684',9.0,12.2),('237675',.6,3.7),('237683',3.2,5.2))):
  y=real(f,a,b);save(f'swell{i}',fades(norm(wide(y,rng,.3),-20),(b-a)*.45,1.2))
 # Two goals: the first scream of the stand, then the long cheer.
 for i,(jump,r) in enumerate((('237684',1.),('101309',.93))):
  cheer=real('237684',9.7,17.6,1.02-i*.05);first=real(jump,5.2,9,r) if jump=='237684' else real(jump,.8,6,r)
  y=lay(8.6,(0,rms(first,-17)),(.25,rms(cheer,-16)),(.1,fades(rms(roar('397434',1+i*.7,int(7.6*SR)),-17),.15,3)),(.2,fades(rms(roar('113698',0,int(7.8*SR)),-19),.4,3)))
  save(f'roar{i}',fades(norm(wide(y,rng,.3),-13.5),.03,2.4))
 save('cheer0',fades(norm(wide(lay(5.4,(0,rms(real('237684',9.9,15),-17)),(.1,rms(roar('57587',1,int(5*SR)),-21))),rng,.3),-17),.25,2.2))

def hands(rng,people=70):
 # Real claps cut out of applause, by people who are never quite together.
 y=real('57587',0,8);z=np.zeros((int(.4*SR),2))
 for _ in range(people):
  i=int(rng.integers(len(y)-SR));k=i+int(np.argmax(np.abs(y[i:i+int(.15*SR)])));g=y[max(0,k-60):k+int(.045*SR)];g=g/np.abs(g).max()*np.exp(-np.linspace(0,4,len(g)))
  a=max(0,int((.07+rng.normal(0,.02))*SR));p=rng.uniform(.1,.9);v=rng.uniform(.3,1);z[a:a+len(g),0]+=g*v*np.cos(p*np.pi/2);z[a:a+len(g),1]+=g*v*np.sin(p*np.pi/2)
 return rms(filt(z,'lowpass',5200,1),-20)
def drum(rng):
 t=np.arange(int(.5*SR))/SR;y=np.sin(2*np.pi*(62*t+34*(1-np.exp(-t*26))/26))*np.exp(-t*8);return y*rng.uniform(.8,1.05)
# plan: (beat, words, length in beats); claps: beats; one round lasts `bar` beats.
chants={
 'chant0':dict(plan=[(0,'sans',2)],claps=[3,4,5,5.5,6],bar=8,rounds=4),
 'chant1':dict(plan=[(0,'allez',3),(4,'sans',2)],claps=[3,7],bar=8,rounds=3),
 'chant2':dict(plan=[(0,'nous',3)],claps=[3],bar=4,rounds=6),
 'chant3':dict(plan=[(0,'allezsans',3)],claps=[4,5,6],bar=8,rounds=4)}
def chant(name):
 c=chants[name];rng=np.random.default_rng(int(name[-1])+20);T={w:takes(f'{S.shouts}/{w}',S.score,l*beat*.92,l*beat*.92)[0] for _,w,l in c['plan']}
 total=.8+c['bar']*c['rounds']*beat+1.6;dry=np.zeros((int(total*SR),2));loud=np.zeros_like(dry);clap=np.zeros_like(dry)
 for r in range(c['rounds']):
  # A few start, the stand joins in, and nobody sings a round twice the same way.
  size=(.5,.8,1,1,.95,.8)[min(r+(c['rounds']<4),5)]
  for b,w,l in c['plan']:
   i=int((.8+(r*c['bar']+b)*beat+rng.normal(0,.018))*SR);n=int((l*beat+.5)*SR);s=rms(stand(T[w],rng,n,people=int(60+130*size),sync=.028),-20)*size
   s=s[:len(dry)-i];dry[i:i+len(s)]+=s
  for b in c['claps']:
   i=int((.8+(r*c['bar']+b)*beat+rng.normal(0,.01)-.07)*SR);h=hands(rng,int(30+60*size))*size*rng.uniform(.85,1.1);h=h[:len(clap)-i];clap[i:i+len(h)]+=h
  for b in sorted({x for x,_,_ in c['plan']}|set(c['claps'])):
   i=int((.8+(r*c['bar']+b)*beat)*SR);d=drum(rng)*.05*size;d=d[:len(clap)-i];clap[i:i+len(d)]+=d[:,None]
 n=len(dry);sung=morph(dry,carrier(rng,n));sung*=np.sqrt((dry**2).mean()/(sung**2).mean())
 y=echo(sung+dry*.75+clap*.8,bowl(rng,2.2,2,[(.03,.35,.03),(.36,.3,.1)]),.42,n)
 # The rest of the ground never goes quiet.
 under=rms(roar('369419',3+int(name[-1])*2,n),-20)+rms(throats(rng,n,4),-27);y=rms(y,-20)+under*.38
 save(name,fades(norm(filt(filt(y,'highpass',120),'lowpass',7000,1),-17),.7,1.7))
if __name__=='__main__':
 S.setup(sys.argv[1],'',sys.argv[2],sys.argv[3],sys.argv[4])
 with cf.ProcessPoolExecutor(4) as e:
  jobs=[e.submit(reactions)]+[e.submit(chant,c) for c in chants]
  for j in jobs:j.result()
