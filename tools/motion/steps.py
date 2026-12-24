"""Build src/steps.sfc: recorded starts, stops, cuts, turns and side steps,
from which src/matching.js picks the next step.

python steps.py <folder with the CMU skeleton clips> <output>"""
import glob,struct,sys
import numpy as np
from scipy.spatial.transform import Rotation as R,Slerp
from scipy.ndimage import gaussian_filter1d as smooth
from retarget import *
FOLDER,OUT=sys.argv[1:3]
# Clip, first and last second. Starts, stops, stop and go, cuts of 90 degrees,
# veers, tight circles and slaloms, side and back steps, slow turns.
WANT='''143_03 .45 9;104_53 .4 9;104_54 .3 9;16_55 0 9;127_03 .8 9;127_04 1.3 9
143_02 0 1.65;104_56 0 2.2;104_57 0 2.1;16_08 0 1.8;16_57 0 1.9
127_17 0 9;127_18 0 9;127_20 0 9;128_05 0 9;128_07 0 9
16_41 0 9;16_42 0 9;16_43 0 9;16_44 0 9;16_51 0 9;16_52 0 9;16_53 0 9;16_54 0 9
16_39 0 9;16_40 0 9;16_48 0 9;16_49 0 9;16_50 0 9;127_09 0 9;127_11 0 9;127_15 0 9;127_16 0 9;128_03 0 9
143_04 .6 9;139_12 .3 8;139_13 0 11.4
102_22 0 9;102_23 0 9;102_24 0 9;102_25 0 9;102_26 0 9;102_27 0 9;102_28 0 9
09_12 5 15.5;16_17 1.4 3.4;16_19 1.2 3.2'''.replace('\n',';').split(';')
def track(l,h):
    """The path under the body and the way it faces, without the sway."""
    P,G=world(l,h)
    f=np.unwrap(heading(G[0]));c=np.unwrap(heading(G[2]));c+=2*np.pi*np.round((f-c).mean()/2/np.pi)
    return P,smooth((f+c)/2,6,mode='nearest'),smooth(h[:,[0,2]],6,axis=0,mode='nearest')
def contacts(P):
    out=np.zeros(len(P),int)
    for bit,j in((1,10),(2,16)):
        s=np.linalg.norm(np.gradient(P[:,j],axis=0),axis=1)*FPS
        out|=bit*((P[:,j,1]<.13)&(s<1.2))
    return out
def mended(l):
    """Some markers were lost for a moment: a foot spins, a wrist flips. Such
    frames are bridged from the last good one to the next."""
    l=l.copy();n=len(l);bad=0
    for j in range(17):
        q=R.from_quat(l[:,j]);usual=q.mean()
        for _ in range(3):usual=q[(usual.inv()*q).magnitude()<=np.median((usual.inv()*q).magnitude())+1e-9].mean()
        off=(usual.inv()*q).magnitude()
        ok=off<(1.1 if j in(10,16) else 1.2 if j in(7,13) else 9)
        fast=np.r_[0,(q[:-1].inv()*q[1:]).magnitude()]*FPS
        lim=26 if j in(10,16) else 30
        ok&=~((fast>lim)|(np.r_[fast[1:],0]>lim))
        if j in(10,16):ok=~np.convolve(~ok,np.ones(5),'same').astype(bool)
        if ok.all():continue
        bad+=(~ok).sum();k=np.flatnonzero(ok);t=np.clip(np.arange(n),k[0],k[-1])
        l[:,j]=Slerp(k,q[k])(t).as_quat()
    return l,bad
clips=[]
for w in WANT:
    name,a,b=w.split()
    _,l,h=retarget(glob.glob(f'{FOLDER}/{name}-*.glb')[0])
    l,bad=mended(l)
    P,_=world(l,h);h=h.copy();h[:,1]+=.072-np.percentile(np.minimum(P[:,10,1],P[:,16,1]),4)
    P,ang,root=track(l,h);feet=contacts(P)
    i=np.arange(int(float(a)*FPS),min(len(l),int(float(b)*FPS)+1),2)
    v=np.gradient(root,1/FPS,axis=0);turn=np.gradient(ang,1/FPS)
    c,s=np.cos(ang),np.sin(ang)
    local=lambda d:np.stack([d[:,0]*c-d[:,1]*s,d[:,0]*s+d[:,1]*c],1)
    off=local(h[:,[0,2]]-root);v=local(v)
    q=l.copy();q[:,0]=(R.from_rotvec(np.outer(-ang,[0,1,0]))*R.from_quat(l[:,0])).as_quat()
    q*=np.where(q[...,3:]<0,-1,1)
    clips.append((name,q[i],np.stack([off[:,0],h[:,1],off[:,1]],1)[i],np.c_[v,turn][i],feet[i]))
    print(name,len(i),'hips',h[i,1].min().round(2),'speed',np.linalg.norm(v[i],axis=1).max().round(1),'mended',bad,'feet',np.bincount(feet[i],minlength=4))
with open(OUT,'wb') as f:
    f.write(b'SFS1'+struct.pack('<I',len(clips)))
    for name,q,*_ in clips:f.write(struct.pack('<8sI',name.encode(),len(q)))
    for name,q,hip,go,feet in clips:
        n=lambda x,k:np.round(x*k).clip(-32767,32767).astype('<i2')
        f.write(np.concatenate([n(q[:,:,:3],32767).reshape(len(q),-1),n(hip,1e4),n(go,2000),feet[:,None].astype('<i2')],1).astype('<i2').tobytes())
print(sum(len(c[1]) for c in clips),'frames')
