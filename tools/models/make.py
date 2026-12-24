# Step 2: python make.py. Writes body.sfc and body-far.sfc for src/.
import bpy,bmesh,numpy as np,pickle,struct,sys
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from mh import *
# Bones of the game in millimetres from the pelvis, with their parent. The heads
# and every animation rely on them, so a new body has to fit them.
JOINTS=[(0, 0, 0, -1), (0, 130, 0, 0), (0, 315, 0, 1), (0, 538, 0, 2), (0, 624, 12, 3), (-197, 481, 0, 2), (-197, 166, 0, 5), (-197, -93, 0, 6), (-96, 0, 0, 0), (-96, -430, 0, 8), (-96, -860, 0, 9), (197, 481, 0, 2), (197, 166, 0, 11), (197, -93, 0, 12), (96, 0, 0, 0), (96, -430, 0, 14), (96, -860, 0, 15)]
# The figure is built with the arms at AB, close to how they are mostly held,
# and stored with them out at BIND, the angle the game expects.
AB=.35;BIND=.61;p,M,J=body(AB);G=game_weights(p);C=pickle.load(open('cloth.pkl','rb'))
bpy.ops.wm.read_factory_settings(use_empty=True)
from cloth import SIDE,FRONT,BACK,MID
from scipy.sparse import coo_matrix
from scipy.spatial import cKDTree
def swing(v,w,back=False):
    # Move points from the arms at BIND to the arms at AB, or back, exactly as
    # the skin of the game does it.
    T=np.tile(np.eye(4),(len(v),17,1,1))
    for bones,s in(((5,6,7),-1),((11,12,13),1)):
        t=s*(AB-BIND);R=np.eye(4);R[:2,:2]=[[np.cos(t),-np.sin(t)],[np.sin(t),np.cos(t)]];o=np.array([s*.197,.481,0,1.]);R[:3,3]=(o-R@o)[:3]
        for b in bones:T[:,b]=R
    A=np.einsum('nb,nbij->nij',w,T);A=np.linalg.inv(A) if back else A
    return np.einsum('nij,nj->ni',A[:,:3,:3],v)+A[:,:3,3],A[:,:3,:3]
def spread(kind,n,mask=lambda v:np.ones(len(v))):
    # Share the weights with the cloth around, so no edge has to bridge the gap
    # between two bones on its own when a knee or an arm goes up.
    v,f,w=C[kind];f_=np.array(f);i=np.r_[f_[:,0],f_[:,1],f_[:,2]];j=np.r_[f_[:,1],f_[:,2],f_[:,0]]
    A=coo_matrix((np.ones(len(i)),(i,j)),shape=(len(v),)*2).tocsr();A=((A+A.T)>0).astype(float);deg=np.asarray(A.sum(1));k=mask(v)[:,None]*.6
    for _ in range(n):w=w+(A@w/deg-w)*k
    C[kind]=(v,f,w)
RIDE=.5
def hips(v):
    # Around the hem shirt and shorts share one rule: half with the pelvis and
    # half with the thighs, blended across the front. Every point of the hem
    # rises by the same amount, so it stays level instead of dipping in a V.
    r=np.clip((v[:,0]+.11)/.22,0,1);r=r*r*(3-2*r);W=np.zeros((len(v),17));W[:,0]=1-RIDE;W[:,8]=RIDE*(1-r);W[:,14]=RIDE*r;return W
def tail():
    v,f,W=C['shirt'];k=np.clip((.09-v[:,1])/.12,0,1);k=(k*k*(3-2*k)*(abs(v[:,0])<.24)*(v[:,1]<.12))[:,None];C['shirt']=(v,f,W*(1-k)+hips(v)*k)
    v,f,W=C['shorts'];k=np.clip((v[:,1]+.17)/.11,0,1)[:,None];C['shorts']=(v,f,W*(1-k)+hips(v)*k)
def tris(f):
    o=[]
    for q in f:
        for i in range(1,len(q)-1):o.append((q[0],q[i],q[i+1]))
    return np.array(o)
def smoothn(v,t):
    n=np.zeros_like(v);fn=np.cross(v[t[:,1]]-v[t[:,0]],v[t[:,2]]-v[t[:,0]])
    for k in range(3):np.add.at(n,t[:,k],fn)
    return n/(np.linalg.norm(n,axis=1,keepdims=True)+1e-12)
class Hi:
    def beside(s,q,W):
        # Sleeve and side seam touch at the armpit, so the nearest cloth can be
        # the wrong one. Take the closest that moves with the same bones.
        N=np.zeros((len(q),3))
        for i,x in enumerate(q):
            r=s.b.find_nearest(Vector(x))[3];L=s.b.find_nearest_range(Vector(x),r+.02)
            k=min(L,key=lambda h:h[3]+.05*abs(s.w[s.t[h[2]]].mean(0)-W[i]).sum())
            t=s.t[k[2]];A=s.v[t];u=np.linalg.lstsq(np.vstack([A.T,np.ones(3)]),np.append(k[0][:],1),rcond=None)[0];u=np.clip(u,0,1);N[i]=u@s.n[t]
        return N/np.linalg.norm(N,axis=1,keepdims=True)
    def __init__(s,v,f,w):
        s.v,s.t,s.w=np.asarray(v,float),tris(f),w;s.n=smoothn(s.v,s.t);s.b=BVHTree.FromPolygons(s.v.tolist(),s.t.tolist())
    def at(s,q):
        N=np.zeros((len(q),3));W=np.zeros((len(q),17))
        for i,x in enumerate(q):
            c,_,k,_=s.b.find_nearest(Vector(x));a,b,d=s.t[k];A=s.v[[a,b,d]]
            u=np.linalg.lstsq(np.vstack([A.T,np.ones(3)]),np.append(c[:],1),rcond=None)[0];u=np.clip(u,0,1);u/=u.sum()
            N[i]=u@s.n[[a,b,d]];W[i]=u@s.w[[a,b,d]]
        return N/np.linalg.norm(N,axis=1,keepdims=True),W
def sub(group,keep=None):
    fs=[f for g,f in FACES if g==group and (keep is None or keep(p[f].mean(0)))];ids=np.unique(np.concatenate(fs));m={i:k for k,i in enumerate(ids)}
    return p[ids],[[m[i] for i in f] for f in fs],G[ids]
def bm_of(v,f,w=None):
    bm=bmesh.new();d=bm.verts.layers.deform.verify();vs=[bm.verts.new(x) for x in v]
    if w is not None:
        for x,r in zip(vs,w):
            for b in np.nonzero(r>.002)[0]:x[d][int(b)]=float(r[b])
    for q in f:
        try:bm.faces.new([vs[i] for i in q])
        except ValueError:pass
    bm.normal_update();return bm
def cut(bm,co,no,test=None,clear=True):
    fs=[f for f in bm.faces if test is None or test(f.calc_center_median())]
    es={e for f in fs for e in f.edges};vs={v for f in fs for v in f.verts}
    bmesh.ops.bisect_plane(bm,geom=[*vs,*es,*fs],plane_co=co,plane_no=no,clear_outer=clear)
def reduce(bm,n):
    me=bpy.data.meshes.new('x');bmesh.ops.triangulate(bm,faces=bm.faces);k=len(bm.faces);bm.to_mesh(me);bm.free()
    if k>n:
        o=bpy.data.objects.new('x',me);[o.vertex_groups.new(name=str(b)) for b in range(17)];bpy.context.scene.collection.objects.link(o);m=o.modifiers.new('d','DECIMATE');m.ratio=n/k
        d=bpy.context.evaluated_depsgraph_get();me=bpy.data.meshes.new_from_object(o.evaluated_get(d));bpy.data.objects.remove(o)
    b=bmesh.new();b.from_mesh(me);return b
def sock_shape():
    v,f,w=sub('body',lambda c:-.93<c[1]<-.44);n=smoothn(v,tris(f))
    y=v[:,1];front=np.clip(n[:,2],0,1);pad=np.exp(-((y+.66)/.09)**4)
    band=1/(1+np.exp(-(y+.532)/.002))
    return v+n*(.004+.006*pad*front+.0025*band)[:,None],f,w
def boot_shape():
    v,f,w=sub('helper-tights',lambda c:c[1]<-.79);bm=bm_of(v,f)
    bmesh.ops.subdivide_edges(bm,edges=bm.edges,cuts=1,use_grid_fill=True,smooth=.6);bm.normal_update()
    for x in bm.verts:x.co+=x.normal*.0055
    for _ in range(3):bmesh.ops.smooth_vert(bm,verts=[x for x in bm.verts if not x.is_boundary],factor=.4,use_axis_x=True,use_axis_y=True,use_axis_z=True)
    for x in bm.verts:
        c=x.co
        c.y=max(c.y,-.919+.006*min(1,max(0,(c.z-.11)/.09)))
        if c.y<-.905:            # slightly wider welt
            m=.096 if c.x>0 else -.096;c.x=m+(c.x-m)*1.035
    bm.verts.index_update()
    v=np.array([x.co[:] for x in bm.verts]);f=[[x.index for x in q.verts] for q in bm.faces]
    bm.free();return v,f,None
spread('shorts',700,lambda v:np.clip((v[:,1]+.24)/.08,0,1));tail();spread('shirt',140)
sv,sf,sw=sock_shape();bv,bf,_=boot_shape()
def rigid(v):
    w=np.zeros((len(v),17));y=v[:,1];t=np.clip((y+.86)/.045,0,1);t=t*t*(3-2*t)*.55
    for s,a in((-1,8),(1,14)):
        m=v[:,0]*s>0;w[m,a+2]=1-t[m];w[m,a+1]=t[m]
    return w
# A round, sturdy neck inside the outline the heads were made for.
_y=p[:,1];_m=(_y>.53)&(abs(p[:,0])<.16);_c=.010
_a=np.interp(_y,[.53,.56,.59,.62,.65,.69],[.082,.063,.056,.0525,.0495,.046]);_zf=np.interp(_y,[.53,.56,.69],[.085,.058,.054])-_c;_zb=np.interp(_y,[.53,.56,.59,.62,.65,.69],[.075,.054,.048,.045,.041,.036])+_c
_r=np.sqrt((p[:,0]/_a)**2+((p[:,2]-_c)/np.where(p[:,2]>_c,_zf,_zb))**2);_t=np.clip((_y-.54)/.025,0,1);_k=1+((1/np.maximum(_r,.2))**.9-1)*_t
_body=np.zeros(len(p),bool);_body[np.unique(np.concatenate([f for g,f in FACES if g=='body']))]=1;_m&=_body&(_r>.55)
p[_m,0]*=_k[_m];p[_m,2]=_c+(p[_m,2]-_c)*_k[_m]
def define():
    # Firmer arms and legs: push the relief of the muscles, the elbows and the
    # knees further out, measured against a softened copy of the body.
    fs=[f for g,f in FACES if g=='body'];i=np.concatenate([[f[k],f[(k+1)%len(f)]] for f in fs for k in range(len(f))]).reshape(-1,2)
    A=coo_matrix((np.ones(len(i)),i.T),shape=(len(p),)*2).tocsr();A=((A+A.T)>0).astype(float);d=np.maximum(np.asarray(A.sum(1)),1);q=p.copy()
    for _ in range(14):q=q+(A@q/d-q)*.6*(d>1)
    t=(np.abs(p[:,0])-.197)*np.sin(AB)-(p[:,1]-.481)*np.cos(AB);on=G[:,[5,6,11,12]].sum(1)*np.clip((.54-t)/.05,0,1)+.8*G[:,[8,9,14,15]].sum(1)*np.clip((p[:,1]+.8)/.05,0,1)
    e=(p-q)*(1.1*on*(on>0))[:,None];e*=np.minimum(1,.007/np.maximum(np.linalg.norm(e,axis=1),1e-9))[:,None];p[:]+=e
    # Hollows a touch darker and ridges a touch lighter, so the relief reads
    # on a sunny pitch too.
    n=np.zeros_like(p);t=tris(fs);c=np.cross(p[t[:,1]]-p[t[:,0]],p[t[:,2]]-p[t[:,0]])
    for k in range(3):np.add.at(n,t[:,k],c)
    n/=np.linalg.norm(n,axis=1,keepdims=True)+1e-12;r=((p-q)*n).sum(1);r=np.clip(r/.006,-1,1)
    for _ in range(3):r=r+(A@r[:,None]/d-r[:,None])[:,0]*.5*(d[:,0]>1)
    ids=np.unique(np.concatenate(fs));return cKDTree(p[ids]),r[ids]
# The neck does not follow the arms.
_n=(p[:,1]>.52)&(abs(p[:,0])<.11)
for _b in(5,6,7,11,12,13):G[_n,2]+=G[_n,_b];G[_n,_b]=0
RELIEF=define()
HI={'shirt':Hi(*C['shirt']),'shorts':Hi(*C['shorts']),'skin':Hi(*sub('body')),'sock':Hi(sv,sf,sw),'boot':Hi(bv,bf,rigid(bv))}
shoulder=lambda s:Vector((s*.197,.481,0));along=lambda s:Vector((s*np.sin(AB),-np.cos(AB),0))
def arm(c):
    s=1 if c[0]>0 else -1;return (Vector(c)-shoulder(s)).dot(along(s)) if abs(c[0])>.18 else -1
col_n=Vector((0,1,.80)).normalized()
def collar(out,lod):
    # A ribbed band laid over the neckline.
    v,f,w=C['shirt'];cnt={}
    for q in f:
        for a,b in zip(q,q[1:]+q[:1]):cnt[(min(a,b),max(a,b))]=cnt.get((min(a,b),max(a,b)),0)+1
    nb={}
    for (a,b),k in cnt.items():
        if k==1 and v[a][1]>.45 and abs(v[a][0])<.15:nb.setdefault(a,[]).append(b);nb.setdefault(b,[]).append(a)
    s0=next(iter(nb));L=[s0];pr=None;c=s0
    while True:
        n=[x for x in nb[c] if x!=pr];pr,c=c,n[0]
        if c==s0:break
        L.append(c)
    P=v[L]
    m=26 if lod else 64;d=np.r_[0,np.cumsum(np.linalg.norm(np.diff(np.r_[P,P[:1]],axis=0),axis=1))];t=np.linspace(0,d[-1],m+1)[:-1];Q=np.r_[P,P[:1]]
    P=np.c_[[np.interp(t,d,Q[:,k]) for k in range(3)]].T
    for _ in range(3 if lod else 8):P=P*.5+(np.roll(P,1,0)+np.roll(P,-1,0))*.25
    tt=np.linspace(0,1,9)[:-1,None];LOOP[0]=np.concatenate([P*(1-t)+np.roll(P,-1,0)*t for t in tt]);N,W=HI['shirt'].at(P);T=np.roll(P,-1,0)-np.roll(P,1,0);T/=np.linalg.norm(T,axis=1,keepdims=True)
    D=np.cross(T,N);D*=np.sign((D*(P-np.array([0,.60,-.01]))).sum(1).mean());D/=np.linalg.norm(D,axis=1,keepdims=True)
    for _ in range(6):D=D*.5+(np.roll(D,1,0)+np.roll(D,-1,0))*.25;N=N*.5+(np.roll(N,1,0)+np.roll(N,-1,0))*.25
    rows=[(.004,-.004),(-.004,-.001),(-.004,.003),(.004,.0045),(.013,.0035),(.0145,-.001)]
    if lod:rows=[rows[0],rows[2],rows[4]]
    V=np.concatenate([P+D*a+N*b for a,b in rows]);k=len(rows);F=[]
    for r in range(k-1):
        for i in range(m):j=(i+1)%m;F+=[(r*m+i,r*m+j,r*m+m+i),(r*m+j,r*m+m+j,r*m+m+i)]
    F=np.array(F);n=smoothn(V,F)
    if (n[(k-2)*m:(k-1)*m]*N).sum()<0:F=F[:,::-1];n=-n
    out.append(dict(v=V,n=n,w=np.tile(W,(k,1)),t=F,s=5,side=0))
def snap(bm):
    B=[x for x in bm.verts if x.is_boundary and x.co.y>.45 and abs(x.co.x)<.15];P=LOOP[0]
    for x in B:
        c=np.array(x.co[:]);x.co=P[np.argmin(((P-c)**2).sum(1))]
LOOP=[None]
def build(q,lod):
    """q: triangle budget per part. Returns arrays with slots."""
    out=[]
    def emit(bm,hi,slot,sheet=False):
        bmesh.ops.triangulate(bm,faces=bm.faces);bm.verts.index_update()
        v=np.array([x.co[:] for x in bm.verts])
        if hi in C and hi!='skin':
            d=bm.verts.layers.deform.active;W=np.zeros((len(v),17))
            for i,x in enumerate(bm.verts):
                for b,k in x[d].items():W[i,b]=k
            W/=W.sum(1,keepdims=True)
            if hi=='shirt':N=HI[hi].beside(v,W)
        else:N,W=HI[hi].at(v)
        if hi=='shorts':N=smoothn(v,np.array([[x.index for x in f.verts] for f in bm.faces]))
        groups={}
        for f in bm.faces:
            c=f.calc_center_median();s=slot(c,f);side=0
            if s==0:side=1 if c.z<zmid(c.y) else 0
            groups.setdefault((s,side),[]).append([x.index for x in f.verts])
        for (s,side),t in groups.items():
            t=np.array(t);ids,inv=np.unique(t,return_inverse=True);out.append(dict(v=v[ids],n=N[ids],w=W[ids],t=inv.reshape(-1,3),s=s,side=side))
        bm.free()
    global zmid
    zmid=lambda y:MID
    collar(out,lod)
    bm=reduce(bm_of(*C['shirt']),q['shirt'])
    for s in(1,-1):cut(bm,shoulder(s)+along(s)*.210,along(s),lambda c:arm(c)>.1 and c.x*s>0 and c.y>.2,False)
    # A crisp edge where the sleeve meets the printed panel.
    for s in(1,-1):cut(bm,(s*.176,.43,0),(s*1,.16,0),lambda c:c.x*s>.1 and c.y>.27,False)
    cut(bm,(0,0,MID),(0,0,1),lambda c:c.y<.52 and arm(c)<.09,False)
    snap(bm)
    def sl(c,f):
        if arm(c)>.210 and c.y>.2:return 5
        s=1 if c.x>0 else -1
        return 2 if c.y>.27 and (c-Vector((s*.176,.43,0))).dot(Vector((s,.16,0)))>0 else 0
    emit(bm,'shirt',sl)
    bm=reduce(bm_of(*C['shorts']),q['shorts']);cut(bm,(0,.02,0),(0,1,0));emit(bm,'shorts',lambda c,f:3)
    # bare skin that can be seen
    sk=HI['skin']
    for keep,n,hi in((lambda c:arm(c)>.185 and arm(c)<.56 ,q['arm'],0),(lambda c:-.60<c[1]<-.20 and abs(c[0])<.25 and arm(c)<.1,q['knee'],0),(lambda c:abs(c[0])<.10 and .50<c[1]<.70,q['neck'],0)):
        v,f,w=sub('body',lambda c:keep(c))
        if n==q['arm']:      # not the ribs beside the armpit
            f=[t for t in f if min(arm(v[i]) for i in t)>.172 and w[t][:,[5,6,7,11,12,13]].sum(1).min()>.8]
        bm=bm_of(v,f)
        bmesh.ops.delete(bm,geom=[x for x in bm.verts if not x.link_faces],context='VERTS')
        if n==q['neck']:cut(bm,(0,.672,0),(0,1,-.25))
        if n==q['knee']:cut(bm,(0,-.53,0),(0,-1,0));cut(bm,(0,-.275,0),(0,1,0))
        # Tuck the skin well under the cloth, so it never shows through.
        bm.normal_update()
        for x in bm.verts:
            t=arm(x.co)
            if n==q['neck']:
                k=min(1,max(0,(.585-x.co.y)/.03));r=np.hypot(x.co.x/.058,(x.co.z-.012)/(.074 if x.co.z>.012 else .052))
                if r>1:x.co.x*=1-k*(1-1/r);x.co.z=.012+(x.co.z-.012)*(1-k*(1-1/r))
                if x.co.y<.52:x.co.z=min(x.co.z,.07)
            elif n==q['knee'] and x.co.y<-.485:x.co-=x.normal*.007*min(1,(-.485-x.co.y)/.012)
            elif n==q['knee'] and x.co.y>-.36:
                # Follow the middle of the leg of the shorts, well inside it.
                k=min(1,(x.co.y+.36)/.03);s_=1 if x.co.x>0 else -1;c=Vector((s_*.0995,x.co.y,.012));d=x.co-c;r=np.hypot(d.x/.066,d.z/.074)
                if r>1:x.co=c+d*(1-k*(1-1/r))
            elif n==q['arm'] and t<.25:
                # Keep the arm clear of the inside of the sleeve.
                s_=1 if x.co.x>0 else -1;c=shoulder(s_)+along(s_)*t;d=x.co-c;k=min(1,(.25-t)/.03);r=d.length
                if r>.040:x.co=c+d*(1-k*(1-.040/r))
        emit(reduce(bm,n),'skin',lambda c,f:9 if arm(c)>.565 and arm(c)>0 else 1)
    v,f,w=sub('body',lambda c:arm(c)>=.56 );emit(reduce(bm_of(v,f),q['hand']),'skin',lambda c,f:9)
    bm=bm_of(sv,sf);cut(bm,(0,-.503,0),(0,1,.05));cut(bm,(0,-.895,0),(0,-1,0));bm=reduce(bm,q['sock']);cut(bm,(0,-.532,0),(0,1,0),None,False);emit(bm,'sock',lambda c,f:5 if c.y>-.532 else 4)
    bm=bm_of(bv,bf);cut(bm,(0,-.838,-.0),(0,1,.18));bm=reduce(bm,q['boot'])
    cut(bm,(0,-.910,0),(0,1,0),None,False)
    if not lod:
        for o in(0,.021):cut(bm,(0,-.88,.055+o),(0,.55,1),lambda c:c.y>-.91 and abs(c.x)>.1 ,False)
    def bs(c,f):
        if c.y<-.910:return 7
        k=(c-Vector((0,-.88,.055))).dot(Vector((0,.55,1)))
        return 10 if 0<k<.021 and abs(c.x)>.1 and c.y<-.858 and not lod else 6
    emit(bm,'boot',bs)
    if not lod:                       # laces and studs
        b=HI['boot'].b
        for s in(1,-1):
            for k in range(4):
                z=.074+.0165*k;ring=[]
                for u in np.linspace(-1,1,5):
                    hit=b.ray_cast(Vector((s*(.099+.004*k/4)+u*.0165,-.7,z)),Vector((0,-1,0)))
                    if hit[0]:ring.append(np.array(hit[0][:])+[0,.0005,0])
                if len(ring)<5:continue
                r=np.array(ring);v=np.concatenate([r+[0,0,-.0034],r+[0,.0032,0],r+[0,0,.0034]]);t=[]
                for a in range(2):
                    for i in range(4):
                        i0=a*5+i;t+=[(i0,i0+5,i0+1),(i0+1,i0+5,i0+6)]
                t=np.array(t);n=smoothn(v,t)
                if n[:,1].mean()<0:t=t[:,::-1];n=-n
                out.append(dict(v=v,n=n,w=rigid(v)*0+np.eye(17)[16 if s>0 else 10],t=t,s=10,side=0))
            for dx,z in((-.026,.15),(.028,.145),(-.034,.105),(.036,.10),(-.02,-.035),(.024,-.035)):
                a=np.linspace(0,2*np.pi,7)[:-1];cx=s*.099+dx*1.0
                v=np.concatenate([np.c_[cx+.0075*np.cos(a),a*0-.916,z+.0075*np.sin(a)],np.c_[cx+.0045*np.cos(a),a*0-.931,z+.0045*np.sin(a)]])
                t=[]
                for i in range(6):j=(i+1)%6;t+=[(i,j,i+6),(j,j+6,i+6)]
                t+=[(6,7,8),(6,8,9),(6,9,10),(6,10,11)];t=np.array(t);n=smoothn(v,t);n0=v-np.array([cx,-.92,z])
                if (n*n0).sum()<0:t=t[:,::-1];n=-n
                out.append(dict(v=v,n=n,w=np.tile(np.eye(17)[16 if s>0 else 10],(12,1)),t=t,s=7,side=0))
    return out
PX=1.2e-3
def uv(d):
    # A flat print: one pixel of the 1024 x 512 canvas covers 1.2 mm of cloth
    # both ways. The height is plain height and the width is measured along one
    # and the same curve from hem to collar, so every line of the print is
    # straight, whatever the cloth does underneath.
    v=d['v']
    if d['s']!=0:return np.tile([.008,.986],(len(v),1))
    x,y,z=v.T;yy=np.clip(y,-.12,.40);sg=-1 if d['side'] else 1;a=SIDE(yy);b=(FRONT(yy)-MID) if sg>0 else (MID-BACK(yy))
    A,B,n=.176,.112,2.35;T=np.linspace(0,np.pi/2,400);r=(np.abs(np.sin(T)/A)**n+np.abs(np.cos(T)/B)**n)**(-1/n);P=np.c_[r*np.sin(T),r*np.cos(T)]
    S=np.r_[0,np.cumsum(np.hypot(*np.diff(P,axis=0).T))]
    ph=np.arctan2(np.abs(x)/a*A,np.maximum(0,sg*(z-MID))/b*B);far=np.interp(ph,T,S)
    # Go by plain width over the flat of the chest and the back, and above the
    # chest, where the cloth turns back over the shoulder.
    near=np.interp(np.minimum(np.abs(x)/a*A,A*.985),P[:,0],S);k=np.maximum(np.clip((y-.36)/.08,0,1),np.clip((.95-np.abs(x)/a)/.15,0,1));u=far*(1-k)+near*k
    u=np.minimum(u/PX/1024,.24)*np.sign(x);U=(.25+u) if sg>0 else (.75-u)
    return np.c_[U,np.clip((y+.075)/PX/512,0,.975)]
def shade(parts):
    V=np.concatenate([d['v'] for d in parts]);N=np.concatenate([d['n'] for d in parts]);o=0;T=[]
    for k in('shirt','shorts','sock','boot'):
        h=HI[k];T.append((h.v,h.t))
    sk=HI['skin'];
    m=np.array([arm(c)>.2 or (c[1]<-.34 and c[1]>-.6) or (c[1]>.55 and abs(c[0])<.075) for c in sk.v[sk.t].mean(1)]);T.append((sk.v,sk.t[m]))
    A=[];F=[]
    for v,t in T:F.append(t+o);A.append(v);o+=len(v)
    b=BVHTree.FromPolygons(np.concatenate(A).tolist(),np.concatenate(F).tolist())
    R=np.random.default_rng(1);k=48;i=np.arange(k)+.5;ph=np.pi*(1+5**.5)*i;r=np.sqrt(i/k);L=np.c_[r*np.cos(ph),r*np.sin(ph),np.sqrt(1-i/k)]
    out=np.zeros(len(V))
    for j,(v,n) in enumerate(zip(V,N)):
        t=np.cross(n,[0,1,0] if abs(n[1])<.9 else [1,0,0]);t/=np.linalg.norm(t);D=L@np.array([t,np.cross(n,t),n]);q=Vector(v+n*.004);h=0
        for d in D:
            x=b.ray_cast(q,Vector(d),.22)
            if x[0] is not None:h+=1-(x[3]/.22)**1.5*.6
        out[j]=1-h/k
    return out
def write(parts,path):
    A=shade(parts);K=np.concatenate([np.full(len(d['v']),d['s']) for d in parts]);S=np.where((K==1)|(K==9),np.clip(.72+.32*A,.6,1.04),np.clip(.52+.56*A,.45,1.08));R_=RELIEF[1][RELIEF[0].query(np.concatenate([d['v'] for d in parts]))[1]];S=np.where((K==1)|(K==9),S*(1+.16*R_),S);o=0;R=[];I=[]
    dt=np.dtype([('p','<i2',3),('uv','<u2',2),('n','i1',3),('s','u1'),('i','u1',4),('w','u1',4),('q','u1'),('x','u1')])
    for d in parts:
        k=len(d['v']);r=np.zeros(k,dt);w=d['w']/d['w'].sum(1,keepdims=True);P,A_=swing(d['v'],w,True);d['n']=np.einsum('nij,nj->ni',A_,d['n']);d['n']/=np.linalg.norm(d['n'],axis=1,keepdims=True);r['p']=np.round(P*1e4);r['uv']=np.round(uv(d)*65535);r['n']=np.round(d['n']*127);r['s']=d['s']
        w=d['w']/d['w'].sum(1,keepdims=True);top=np.argsort(-w,1)[:,:4];x=np.take_along_axis(w,top,1);x/=x.sum(1,keepdims=True);b=np.floor(x*255).astype(int);b[:,0]+=255-b.sum(1)
        r['i']=np.where(b>0,top,0);r['w']=b;r['q']=np.round(S[o:o+k]*160);R.append(r);I.append(d['t']+o);o+=k
    I=np.concatenate(I)
    head=b'SFC2'+struct.pack('<4I',o,I.size,17,round(BIND*1e4))+b''.join(struct.pack('<4h',*j) for j in JOINTS)
    assert o<65536;open(path,'wb').write(head+np.concatenate(R).tobytes()+I.astype('<u2').tobytes());print(path,o,'verts',len(I),'tris')
if __name__=='__main__':
    write(build(dict(shirt=6200,shorts=2600,arm=2200,knee=1100,neck=500,hand=2400,sock=1300,boot=2200),False),'body.sfc')
    write(build(dict(shirt=1100,shorts=440,arm=260,knee=170,neck=110,hand=300,sock=260,boot=320),True),'body-far.sfc')
