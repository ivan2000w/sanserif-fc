"""Pose the 17 bones by hand: where the hips, hands and feet are, and how the
back bends. Used for football moves nobody has recorded for free."""
import numpy as np
from scipy.interpolate import PchipInterpolator
from scipy.spatial.transform import Rotation as R
from retarget import REST,PARENT

THIGH,SHIN,UPPER,FORE=.43,.43,.315,.259
v=lambda *a:np.array(a,float)
unit=lambda a:a/(np.linalg.norm(a) or 1)
def euler(pitch=0,yaw=0,roll=0):
    """Degrees. Pitch bends forwards, yaw turns left, roll leans right."""
    return R.from_euler('YXZ',[yaw,pitch,roll],degrees=True)
def basis(down,front):
    y=-unit(down);z=unit(front-front@y*y);x=np.cross(y,z)
    return R.from_matrix(np.stack([x,y,z],1))
def two(a,target,l1,l2,pole,hinge):
    """Rotations of a limb from joint a to target. The middle joint moves
    towards pole. hinge is +1 for a knee (bends back), -1 for an elbow."""
    d=target-a;n=np.linalg.norm(d);m=min(n,(l1+l2)*.9985);d=d/n
    along=(m*m+l1*l1-l2*l2)/(2*m);h=np.sqrt(max(0,l1*l1-along*along))
    p=unit(pole-pole@d*d);mid=a+d*along+p*h;end=a+d*m
    side=p if h>.02 else unit(pole)
    # Knees point along the front of the shin; elbows along its back.
    return basis(mid-a,side*hinge),basis(end-mid,side*hinge),mid,end
def pose(hips,body=(0,0,0),back=(0,0,0),head=(0,0,0),rfoot=None,lfoot=None,rtoe=(0,0,0),ltoe=(0,0,0),
         rknee=(-.15,.1,1),lknee=(.15,.1,1),rhand=(-.3,.95,.2),lhand=(.3,.95,.2),relbow=(-.6,-.4,-.6),lelbow=(.6,-.4,-.6)):
    """All positions in metres from the ground under the player: x left, y up,
    z forwards. body turns the hips, back is the bend of the whole spine and
    head is the direction of the face, all in absolute degrees for head."""
    hips=v(*hips);G=[None]*17;P=[None]*17
    G[0]=euler(*body);P[0]=hips
    b=np.array(back,float)
    def joint(i,g):
        p=PARENT[i];P[i]=P[p]+G[p].apply(REST[i]-REST[p]);G[i]=g
    joint(1,G[0]*euler(*(b*.5)));joint(2,G[1]*euler(*(b*.5)))
    face=euler(*head);rel=(G[2].inv()*face).as_rotvec()
    joint(3,G[2]*R.from_rotvec(rel*.4));joint(4,face)
    for s,j,foot,toe,knee in((-1,8,rfoot,rtoe,rknee),(1,14,lfoot,ltoe,lknee)):
        a=P[0]+G[0].apply(REST[j]);t,sh,mid,end=two(a,v(*foot),THIGH,SHIN,v(*knee),1)
        P[j],G[j],P[j+1],G[j+1],P[j+2],G[j+2]=a,t,mid,sh,end,euler(*toe)
    for s,j,hand,elbow in((-1,5,rhand,relbow),(1,11,lhand,lelbow)):
        a=P[2]+G[2].apply(REST[j]-REST[2]);t,sh,mid,end=two(a,v(*hand),UPPER,FORE,v(*elbow),-1)
        P[j],G[j],P[j+1],G[j+1],P[j+2],G[j+2]=a,t,mid,sh,end,sh
    q=np.stack([(G[i] if p<0 else G[p].inv()*G[i]).as_quat() for i,p in enumerate(PARENT)])
    return q,hips
def tween(keys,fps=30,to=None):
    """keys: [(time, pose)]. Eases through every pose without overshooting."""
    t=np.array([k[0] for k in keys]);q=np.stack([k[1][0] for k in keys]);p=np.stack([k[1][1] for k in keys])
    for i in range(1,len(q)):
        f=(q[i]*q[i-1]).sum(1)<0;q[i][f]*=-1
    T=np.arange(0,(to or t[-1])+1e-6,1/fps)
    Q=PchipInterpolator(t,q,axis=0)(np.clip(T,t[0],t[-1]));Q/=np.linalg.norm(Q,axis=2,keepdims=True)
    return Q,PchipInterpolator(t,p,axis=0)(np.clip(T,t[0],t[-1]))
