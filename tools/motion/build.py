"""Build src/moves.sfc: every body movement of the game.

python build.py <folder with the CMU skeleton clips> <output>"""
import glob,struct,sys
import numpy as np
from scipy.spatial.transform import Rotation as R,Slerp
from retarget import *
from author import pose,tween
FOLDER,OUT=sys.argv[1:3]
SWAP=[0,1,2,3,4,11,12,13,14,15,16,5,6,7,8,9,10]
cache={}
def clip(n):
    if n not in cache:cache[n]=retarget(glob.glob(f'{FOLDER}/{n}*.glb')[0])
    return cache[n]
def nlerp(a,b,k):
    b=np.where((a*b).sum(-1,keepdims=True)<0,-b,b);q=a+(b-a)*k
    return q/np.linalg.norm(q,axis=-1,keepdims=True)
def at(l,h,t):
    i=np.clip(np.asarray(t)*FPS,0,len(l)-1.001);j=i.astype(int);k=i-j
    return nlerp(l[j],l[j+1],k[:,None,None]),h[j]+(h[j+1]-h[j])*k[:,None]
def turned(l,h,angle):
    r=R.from_rotvec([0,angle,0]);l=l.copy();l[:,0]=(r*R.from_quat(l[:,0])).as_quat();return l,r.apply(h)
def mirror(l,h):
    return l[:,SWAP]*[1,-1,-1,1],h*[-1,1,1]
def contacts(l,h):
    P,_=world(l,h);out=np.zeros(len(l),int)
    for bit,j in((1,10),(2,16)):
        s=np.linalg.norm(np.gradient(P[:,j],axis=0),axis=1)*30
        out|=bit*((P[:,j,1]<.125)&(s<1.3))
    return out

clips=[]
def add(name,l,h,flags,length,extra=0):clips.append((name,l,h,flags,length,extra));print(f'{name:10s} {len(l):3d} frames {length:.2f}s hips {h[:,1].min():.2f}-{h[:,1].max():.2f} {extra:.2f}')

def loop(name,src,a,b,n=32,gain=1):
    """One stride from the middle of a left step to the next, evened out left
    and right."""
    _,l,h=clip(src);l,h=l[int(a*FPS):int(b*FPS)],h[int(a*FPS):int(b*FPS)]
    d=h[-1]-h[0];l,h=turned(l,h,-np.arctan2(d[0],d[2]))
    P,_=world(l,h);best=None
    for flip,j in((0,16),(1,10)):
        z=P[:,j,2]-P[:,0,2];low=P[:,j,1]<.17
        c=[i+z[i]/(z[i]-z[i+1]) for i in range(len(z)-1) if z[i]>0>=z[i+1] and low[i]]
        if len(c)>1 and best is None:best=(c[0]/FPS,c[1]/FPS,flip)
    s,e,flip=best;T=e-s;speed=(at(l,h,[e])[1]-at(l,h,[s])[1])[0,2]/T
    ph=np.arange(n)/n;L,H=at(l,h,s+ph*T);E,Eh=at(l,h,[e])
    # Spread the small difference between both ends over the stride.
    for j in range(17):
        gap=(R.from_quat(L[0,j])*R.from_quat(E[0,j]).inv()).as_rotvec()
        L[:,j]=(R.from_rotvec(np.outer(ph-.5,gap))*R.from_quat(L[:,j])).as_quat()
    H=H-H[0]*[1,0,1]-np.outer(ph,(Eh[0]-H[0])*[1,1,1]);H[:,[0,2]]-=H[:,[0,2]].mean(0)
    if flip:L,H=mirror(L,H)
    M,Mh=mirror(np.roll(L,-n//2,0),np.roll(H,-n//2,0))
    L=nlerp(L,M,.5);H=(H+Mh)/2
    # A longer, higher stride than the runner took in the studio.
    for j in(5,6,8,9,11,12,14,15) if gain!=1 else ():
        m=L[:,j]*np.sign((L[:,j]*L[0,j]).sum(1,keepdims=True));m=R.from_quat(m.mean(0));L[:,j]=(m*R.from_rotvec((m.inv()*R.from_quat(L[:,j])).as_rotvec()*gain)).as_quat()
    if gain!=1:
        P,_=world(L,H);H[:,1]-=np.minimum(P[:,10,1],P[:,16,1]).min()-.075;T*=1.3;speed*=gain/1.3
    travel=np.outer(np.r_[ph],[0,0,speed*T]);P,_=world(L,H+travel)
    f=np.zeros(n,int)
    for bit,j in((1,10),(2,16)):
        g=np.gradient(np.r_[P[-1:,j]-[0,0,speed*T],P[:,j],P[:1,j]+[0,0,speed*T]],axis=0)[1:-1]*n/T
        f|=bit*((P[:,j,1]<.14)&(abs(g[:,2])<max(1.1,speed*.3)))
    add(name,L,H,f,T,speed)

def shot(name,src,a,b,rate=1,hit=None,flip=False,face=None,keep=0):
    """One movement. hit is the moment that matters, on the source clock."""
    _,l,h=clip(src);T=(b-a)/rate;n=int(T*30)+1
    L,H=at(l,h,a+np.arange(n)/30*rate)
    if hit is not None:
        P,_=world(l,h);i=int(hit*FPS);d=P[i+2,10]-P[i-2,10];g=np.arctan2(d[0],d[2])
    else:g=heading(R.from_quat(l[int((face if face is not None else a)*FPS),0]))
    f=contacts(L,H);L,H=turned(L,H,-g)
    H[:,[0,2]]=(H[:,[0,2]]-H[0,[0,2]])*keep
    if flip:L,H=mirror(L,H);f=((f&1)<<1)|(f>>1)
    add(name,L,H,f,T,((hit or a)-a)/rate)

loop('walk','08_01',.1,2.2);loop('jog','16_35',.0,1.35);loop('run','09_01',0,1.2);loop('sprint','143_01',0,.82,gain=1.35)
shot('stand','143_02',1.45,1.66);shot('ready','139_18',5.3,5.9)
shot('shot','11_01',3.08,4.05,1.25,3.42);shot('pass','10_05',2.22,3.05,1.3,2.52)
shot('stumble','22_12',.2,1.35,1.3);shot('trip','127_24',.42,2.45,1.4)
shot('jump','16_03',1.3,2.35,1.15)

exec(open(__file__.replace('build.py','football.py')).read())
with open(OUT,'wb') as f:
    f.write(b'SFM1'+struct.pack('<I',len(clips)))
    for name,l,h,flags,length,extra in clips:f.write(struct.pack('<12sHHff',name.encode(),len(l),0,length,extra))
    for name,l,h,flags,length,extra in clips:
        q=l*np.where(l[...,3:]<0,-1,1)
        for i in range(len(l)):
            f.write(np.round(q[i,:,:3]*32767).astype('<i2').tobytes()+np.round(h[i]*1e4).clip(-32767,32767).astype('<i2').tobytes()+struct.pack('<H',int(flags[i])))
