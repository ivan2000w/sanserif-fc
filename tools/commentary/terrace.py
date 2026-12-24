# The stand: reactions, answers to the announcer, and the club's own song.
# Every crowd voice comes from a recording of real people.
# usage: terrace.py speaker recordings song.wav out
#   speaker/<ID>.wav from announcer.py; song.wav: the voices of the club song, from voices.py
import sys,os,json,pathlib,concurrent.futures as cf
from stand import *
import stand as S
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
def answers():
 # What a stand shouts back at the announcer: real shouts of one breath, several crowds at once.
 mixes=[[('250935',1.68,3.2,1,0),('237675',3.72,5.6,1,-3),('101310',2.33,3.75,1,-8)],
  [('250936',1.12,2.75,1,0),('237682',6.1,8,1,-4),('35034',0,1.9,1,-9)],
  [('250935',1.68,3.2,.94,-1),('250936',1.12,2.75,1.05,-1),('237683',4.35,7.2,1,-2),('400589',9.55,11.6,1,-8)]]
 for i,m in enumerate(mixes):
  rng=np.random.default_rng(40+i);long=3.4 if i==2 else 2.6
  y=lay(long,*[(max(0,.02+rng.uniform(0,.05)),rms(real(f,a,b,r),-18+db)) for f,a,b,r,db in m])
  y=y+rms(fades(roar('369419',9+i*2,len(y)),.2,1.2),-29)
  save(f'hey{i}',fades(norm(wide(y,rng,.38),-15),.02,1.3))
# The club's own song, by Ivan: the lines a whole group sings, in its three choruses.
beat=60/129.2;first=22.94;choruses=(0,37.373,67.965)
lines={'allez':(22.78,24.68,choruses),'nous':(24.6,26.66,choruses),'oh':(30.3,32.14,choruses),'reste':(33.8,35.05,choruses[:2])}
def sung(line):
 a,b,at=lines[line];t=[]
 for o in at:
  y,_=librosa.load(f'{S.song}',sr=SR,mono=False,offset=a+o,duration=b-a)
  for part in (y[0],y[1],y.mean(0)):
   z=filt(part.astype(float),'highpass',150);k=int(.02*SR);z[:k]*=np.linspace(0,1,k);k=int(.06*SR);z[-k:]*=np.linspace(1,0,k);t.append(rms(z,-20))
 return t
# parts: (beat, line); claps on these beats; `bar` beats a round.
songs={
 'chant0':dict(parts=[(0,'allez'),(4,'nous')],claps=[1,3,5,7],bar=8,rounds=3),
 'chant1':dict(parts=[(0,'allez'),(4,'nous'),(8,'oh'),(12,'oh')],claps=[1,3,5,7,9,11,13,15],bar=16,rounds=2),
 'chant2':dict(parts=[(0,'reste')],claps=[3,3.5],bar=4,rounds=6),
 'song0':dict(parts=[(0,'oh')],claps=[1,3],bar=4,rounds=7)}
offset={'allez':22.78-first,'nous':24.6-first-4*beat,'oh':30.3-first-16*beat,'reste':33.8-first-24*beat}
def song(name):
 c=songs[name];rng=np.random.default_rng(len(name)*10+int(name[-1]));T={l:sung(l) for _,l in c['parts']}
 n=int((1+c['bar']*c['rounds']*beat+2)*SR);dry=np.zeros((n,2));clap=np.zeros((n,2))
 for r in range(c['rounds']):
  # A few start, then everybody joins in.
  size=min(1,.45+.3*r+.2*(c['rounds']<4)) if r<c['rounds']-1 else .9
  for b,l in c['parts']:
   i=int((1+(r*c['bar']+b)*beat+offset[l]+rng.normal(0,.008)-.07)*SR);m=len(T[l][0])+int(.5*SR)
   s=rms(stand(T[l],rng,m,people=int(40+130*size),sync=.018,loose=.015),-20)*size;s=s[:n-i];dry[i:i+len(s)]+=s
  for b in c['claps']:
   i=int((1+(r*c['bar']+b)*beat+rng.normal(0,.008)-.07)*SR);h=hands(rng,int(30+70*size))*size*rng.uniform(.8,1.1);h=h[:n-i];clap[i:i+len(h)]+=h
  for b in range(0,c['bar'],2):
   i=int((1+(r*c['bar']+b)*beat)*SR);d=(drum(rng)*.045*size)[:n-i];clap[i:i+len(d)]+=d[:,None]
 # Rougher voices sing along: real shouting that follows the same words.
 rough=morph(dry,carrier(rng,n));rough*=np.sqrt((dry**2).mean()/(rough**2).mean())
 y=echo(dry+rough*.42+clap*.7,bowl(rng,2.2,2.1,[(.03,.35,.03),(.36,.32,.1)]),.36,n)
 y=rms(y,-20)+(rms(roar('369419',3+int(name[-1])*2,n),-20)+rms(throats(rng,n,4),-27))*.36
 save(name,fades(norm(filt(filt(y,'highpass',120),'lowpass',6500,1),-16.5),.9,2.2))
def call(p):
 # The announcer through the horns of the ground.
 y=load(f"{S.speaker}/{p['id']}.wav");y=filt(np.tanh(rms(filt(y,'bandpass',[260,4200]),-13)*1.4),'bandpass',[240,4600],1);rng=np.random.default_rng(p['id']);n=len(y)+int(1.1*SR)
 z=echo(y,bowl(rng,2,1.9,[(.17,.5,.02),(.34,.35,.05)]),.42,n);sf.write(f"{S.out}/nom{p['id']}.wav",fades(z*.6/np.abs(z).max(),.005,.8),SR)
 return len(y)/SR
if __name__=='__main__':
 S.speaker,S.recordings,S.song,S.out=sys.argv[1:5];os.makedirs(S.out,exist_ok=True);reactions();answers()
 with cf.ProcessPoolExecutor(4) as e:list(e.map(song,songs))
 print([round(call(p),1) for p in json.load(open(pathlib.Path(__file__).parent/'../../src/roster.json'))])
