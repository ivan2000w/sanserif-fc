"""Read a CMU skeleton clip (glb) and move it onto the game's 17 bones."""
import json,struct
import numpy as np
from scipy.spatial.transform import Rotation as R

OURS=['pelvis','spine','chest','neck','head','rupper','rfore','rhand','rthigh','rshin','rfoot','lupper','lfore','lhand','lthigh','lshin','lfoot']
SRC=['root','upperback','thorax','lowerneck','head','rhumerus','rradius','rwrist','rfemur','rtibia','rfoot','lhumerus','lradius','lwrist','lfemur','ltibia','lfoot']
PARENT=[-1,0,1,2,3,2,5,6,0,8,9,2,11,12,0,14,15]
# Joints of src/body.sfc, metres from the pelvis. -x is the player's right.
REST=np.array([[0,0,0],[0,.13,0],[0,.315,0],[0,.538,0],[0,.624,.012],[-.197,.481,0],[-.197,.166,0],[-.197,-.093,0],[-.096,0,0],[-.096,-.43,0],[-.096,-.86,0],[.197,.481,0],[.197,.166,0],[.197,-.093,0],[.096,0,0],[.096,-.43,0],[.096,-.86,0]])
FPS=60

def load(path):
    b=open(path,'rb').read();n=struct.unpack_from('<I',b,12)[0]
    j=json.loads(b[20:20+n]);blob=b[28+n:]
    def acc(i):
        a=j['accessors'][i];v=j['bufferViews'][a['bufferView']];w={'SCALAR':1,'VEC3':3,'VEC4':4,'MAT4':16}[a['type']]
        return np.frombuffer(blob,'<f4',a['count']*w,v.get('byteOffset',0)+a.get('byteOffset',0)).reshape(-1,w).astype(float)
    nodes=j['nodes'];an=j['animations'][0];end=max(acc(s['input'])[-1,0] for s in an['samplers'])
    t=np.arange(0,end+1e-6,1/FPS)
    rot={};pos={}
    for c in an['channels']:
        s=an['samplers'][c['sampler']];k=acc(s['input'])[:,0];v=acc(s['output'])
        if c['target']['path']=='rotation':
            v=v.copy()
            for i in range(1,len(v)):
                if v[i]@v[i-1]<0:v[i]*=-1
        v=np.stack([np.interp(t,k,v[:,q]) for q in range(v.shape[1])],1)
        (rot if c['target']['path']=='rotation' else pos)[c['target']['node']]=v
    parent={c:i for i,nd in enumerate(nodes) for c in nd.get('children',[])}
    G={};P={}
    def walk(i):
        q=R.from_quat(rot.get(i,np.tile([0,0,0,1.],(len(t),1))));tr=pos.get(i,np.tile(nodes[i].get('translation',[0,0,0]),(len(t),1)))
        if i in parent:
            p=parent[i];G[i]=G[p]*q;P[i]=P[p]+G[p].apply(tr)
        else:G[i]=q;P[i]=tr
        for c in nodes[i].get('children',[]):walk(c)
    walk(0)
    name={nd['name']:i for i,nd in enumerate(nodes)}
    return t,{k:(G[i],P[i]) for k,i in name.items()},{nd['name']:np.array(nd.get('translation',[0,0,0]),float) for nd in nodes}

def between(a,b):
    a=a/np.linalg.norm(a);b=b/np.linalg.norm(b);c=np.cross(a,b)
    return R.from_quat(np.append(c,1+a@b)/np.linalg.norm(np.append(c,1+a@b)))

def retarget(path):
    """Local quaternions (T,17,4) and the pelvis path (T,3) in metres."""
    t,J,rest=load(path)
    down=np.array([0,-1.,0]);A={}
    for s in 'lr':
        for o,child in [('thigh','tibia'),('shin','foot'),('upper','radius'),('fore','wrist'),('hand','hand')]:
            A[s+o]=between(down,rest[s+child])
    G=[]
    for o,s in zip(OURS,SRC):
        q=J[s][0]
        G.append(q*A[o] if o in A else q)
    local=np.stack([(G[i] if p<0 else G[p].inv()*G[i]).as_quat() for i,p in enumerate(PARENT)],1)
    src=np.linalg.norm(rest['ltibia'])+np.linalg.norm(rest['lfoot'])+np.linalg.norm(rest['rtibia'])+np.linalg.norm(rest['rfoot'])
    hips=(J['lfemur'][1]+J['rfemur'][1])/2*(1.72/src)
    return t,local,hips

def world(local,hips):
    """Joint positions (T,17,3) and rotations of a clip on our bones."""
    G=[];P=[]
    for i,p in enumerate(PARENT):
        q=R.from_quat(local[:,i])
        if p<0:G.append(q);P.append(hips)
        else:G.append(G[p]*q);P.append(P[p]+G[p].apply(REST[i]-REST[p]))
    return np.stack(P,1),G

def heading(G0):
    f=G0.apply([0,0,1.]);return np.arctan2(f[...,0],f[...,2])
