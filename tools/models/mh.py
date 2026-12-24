# MakeHuman (CC0) base mesh, morphed to a lean athletic man and fitted to the game's joints.
import numpy as np,gzip,json,os,importlib.util
# The MakeHuman files ship inside the `anny` package on PyPI.
D=os.environ.get('MAKEHUMAN') or os.path.join(os.path.dirname(importlib.util.find_spec('anny').origin),'data/mpfb2/')
def obj():
    v=[];f=[];g=''
    for l in open(D+'3dobjs/base.obj'):
        if l.startswith('v '):v.append([float(x) for x in l.split()[1:4]])
        elif l.startswith('g '):g=l.split()[1]
        elif l.startswith('f '):f.append((g,[int(x.split('/')[0])-1 for x in l.split()[1:]]))
    return np.array(v),f
V0,FACES=obj()
def target(name):
    d=np.zeros_like(V0)
    with gzip.open(D+'targets/'+name+'.target.gz','rt') as h:
        for l in h:
            if l[0]=='#' or not l.strip():continue
            i,x,y,z=l.split();d[int(i)]=float(x),float(y),float(z)
    return d
RIG=json.load(open(D+'rigs/standard/rig.game_engine.json'));RIG=RIG.get('bones',RIG)
W=json.load(open(D+'rigs/standard/weights.game_engine.json'));W=W.get('weights',W)
GR=json.load(open(D+'mesh_metadata/basemesh_vertex_groups.json'))
def grp(n):return np.concatenate([np.arange(a,b+1) for a,b in GR[n]])
NAMES=list(RIG)
def weights():
    w=np.zeros((len(V0),len(NAMES)))
    for k,l in W.items():
        if k in NAMES:
            for i,x in l:w[int(i),NAMES.index(k)]=x
    s=w.sum(1,keepdims=True);return w/np.where(s==0,1,s)
WT=weights()
def shape(mix):
    v=V0.copy()
    for n,k in mix.items():v=v+k*target('macrodetails/'+n)
    v=v*.1
    J={}
    for n,b in RIG.items():
        r=[]
        for e in('head','tail'):
            q=b[e]
            r.append(v[grp(q['cube_name'])].mean(0) if q['strategy']=='CUBE' else v[q['vertex_indices']].mean(0))
        J[n]=r
    return v,J
def rotto(a,b):
    a=a/np.linalg.norm(a);b=b/np.linalg.norm(b);c=np.cross(a,b);d=a@b
    K=np.array([[0,-c[2],c[1]],[c[2],0,-c[0]],[-c[1],c[0],0]]);return np.eye(3)+K+K@K/(1+d)
def rotax(ax,t):
    ax=ax/np.linalg.norm(ax);K=np.array([[0,-ax[2],ax[1]],[ax[2],0,-ax[0]],[-ax[1],ax[0],0]])
    return np.eye(3)+np.sin(t)*K+(1-np.cos(t))*K@K
def fit(v,J,ab=.61,radial=None,curl=.42,close=.7):
    """Map every bone onto the game's joints. ab: how far the arms are held out."""
    M={};sr=radial or 1.
    def bone(n,H,T,r=sr,axial=None):
        h,t=J[n];R=rotto(t-h,T-H);u=(t-h)/np.linalg.norm(t-h)
        k=np.linalg.norm(T-H)/np.linalg.norm(t-h) if axial is None else axial
        S=r*np.eye(3)+(k-r)*np.outer(u,u);A=R@S;M[n]=(A,H-A@h);return A
    A=np.array
    M_={}
    py=J['pelvis'][0][1];hipy=J['thigh_l'][0][1];ny=J['neck_01'][0][1];sy=J['upperarm_l'][0][1]
    # torso: one vertical scale from the hips to the shoulders, wider at the shoulders
    ky=(.481)/(sy-hipy);kxh=.096/abs(J['thigh_l'][0][0]);kxs=.197/abs(J['upperarm_l'][0][0])
    zc=J['thigh_l'][0][2]
    for n in('Root','pelvis','spine_01','spine_02','spine_03','clavicle_l','clavicle_r','breast_l','breast_r'):
        if n in J:M[n]='torso'
    H=A([0,.538,0]);
    for sx,s in((1,'l'),(-1,'r')):
        hip=A([sx*.096,0,0]);kn=A([sx*.096,-.43,0]);an=A([sx*.096,-.86,0])
        bone('thigh_'+s,hip,kn);bone('calf_'+s,kn,an)
        h,t=J['foot_'+s];yaw=np.arctan2(*(t-h)[[0,2]])-sx*.09
        R=rotax(A([0,1.,0]),-yaw);F=sr*.97*R
        for n in('foot_','ball_'):M[n+s]=(F,an-F@h)
        sh=A([sx*.197,.481,0]);d=A([sx*np.sin(ab),-np.cos(ab),0])
        el=sh+.315*d;wr=el+.259*d
        bone('upperarm_'+s,sh,el);bone('lowerarm_'+s,el,wr)
        # hand continues along the forearm, then fingers curl toward the palm
        h=J['hand_'+s][0];mid=J['middle_01_'+s][0]
        B=rotto(mid-h,d)*sr*1.02;M['hand_'+s]=(B,wr-B@h)
        palm=np.cross(J['index_01_'+s][0]-J['pinky_01_'+s][0],mid-h)
        for fi,(f,cc) in enumerate((('index',.8),('middle',1),('ring',1.15),('pinky',1.3))):
            ax=B@(J['index_01_'+s][0]-J['pinky_01_'+s][0]);Mprev=M['hand_'+s]
            ax=ax/np.linalg.norm(ax)
            # choose the sign that folds towards the body
            p0=B@(J[f+'_03_'+s][1]-J[f+'_01_'+s][0]);best=None
            sg=1 if (rotax(ax,.4)@p0)@A([-sx,0,0])>(rotax(ax,-.4)@p0)@A([-sx,0,0]) else -1
            # close the fan of the fingers, as in a hand at rest
            nrm=np.cross(ax,d);nrm/=np.linalg.norm(nrm);q=B@(J[f+'_03_'+s][1]-J[f+'_01_'+s][0]);r=B@(J['middle_03_'+s][1]-J['middle_01_'+s][0])
            q=q-nrm*(q@nrm);r=r-nrm*(r@nrm);fan=np.arctan2(np.cross(q,r)@nrm,q@r)*close;b=Mprev[0]@J[f+'_01_'+s][0]+Mprev[1]
            F=rotax(nrm,fan);Mprev=(F@Mprev[0],F@(Mprev[1]-b)+b)
            for j in('01','02','03'):
                n=f'{f}_{j}_{s}'
                piv=Mprev[0]@J[n][0]+Mprev[1];Q=rotax(ax,sg*curl*cc*(.6 if j=='01' else 1))@Mprev[0]
                M[n]=(Q,piv-Q@J[n][0]);Mprev=M[n]
        for j in('01','02','03'):
            M[f'thumb_{j}_{s}']=M['hand_'+s]
    out=np.zeros_like(v)
    tv=v.copy();u=np.clip((v[:,1]-hipy)/(sy-hipy),0,1);u=u*u*(3-2*u)
    tv[:,0]*=kxh*.5+.5*1.06+(kxs-(kxh*.5+.53))*u;tv[:,1]=(v[:,1]-hipy)*ky;tv[:,2]=(v[:,2]-zc)*1.03
    s=ky
    for i,n in enumerate(NAMES):
        w=WT[:,i:i+1]
        if n in M and M[n]!='torso':out+=w*(v@M[n][0].T+M[n][1])
        else:out+=w*tv
    return out,M,J
def game_weights(p):
    """Seventeen game bones from the source weights; the spine is split by height."""
    g=np.zeros((len(p),17));col=lambda n:WT[:,NAMES.index(n)] if n in NAMES else 0
    ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
    for s,a,l in(('r',5,8),('l',11,14)):
        g[:,a]=col('upperarm_'+s);g[:,a+1]=col('lowerarm_'+s)
        g[:,a+2]=sum(WT[:,i] for i,n in enumerate(NAMES) if n.endswith('_'+s) and n.split('_')[0] in('hand','index','middle','ring','pinky','thumb'))
        g[:,l]=col('thigh_'+s);g[:,l+1]=col('calf_'+s);g[:,l+2]=col('foot_'+s)+col('ball_'+s)
    g[:,3]=col('neck_01');g[:,4]=col('head')
    y=p[:,1];up=ss(.545,.65,y)*(g[:,3]+g[:,4]);nk=g[:,3]+g[:,4];g[:,4]=up;g[:,3]=nk-up
    rest=1-g.sum(1);a=ss(.03,.19,y);b=ss(.2,.4,y)
    g[:,0]+=rest*(1-a);g[:,1]+=rest*a*(1-b);g[:,2]+=rest*a*b
    return np.clip(g,0,None)
def body(ab=.61):
    # lean, trained footballer rather than a bodybuilder
    mix={'caucasian-male-young':1/3,'african-male-young':1/3,'asian-male-young':1/3,
     'universal-male-young-averagemuscle-averageweight':.05,'universal-male-young-maxmuscle-averageweight':.55,
     'universal-male-young-maxmuscle-minweight':.40}
    v,J=shape(mix);return fit(v,J,ab,radial=.43/np.linalg.norm(np.subtract(*J['thigh_l'])))
if __name__=='__main__':
    v,J=shape({'caucasian-male-young':1,'universal-male-young-averagemuscle-averageweight':1})
    b=v[:13380];print(b.min(0),b.max(0));print({k:np.round(J[k][0],3) for k in('thigh_l','calf_l','foot_l','upperarm_l','lowerarm_l','hand_l','neck_01','head')})
    p,M,J=body();b=p[:13380]
    print(b.min(0),b.max(0))
