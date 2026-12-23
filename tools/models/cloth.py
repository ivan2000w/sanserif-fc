# Step 1: python cloth.py. Writes cloth.pkl.
# Cut a shirt and shorts from the fitted-suit layer and let them settle on the body.
import bpy,bmesh,numpy as np,pickle,sys
from mathutils import Vector
from mh import *
p,M,J=body();G=game_weights(p);AB=.61
bpy.ops.wm.read_factory_settings(use_empty=True)
S=bpy.context.scene;S.gravity=(0,-9.81,0)
def mesh(name,v,f,w=None):
    me=bpy.data.meshes.new(name);me.from_pydata([tuple(x) for x in v],[],[list(x) for x in f]);o=bpy.data.objects.new(name,me);S.collection.objects.link(o)
    if w is not None:
        for b in range(17):
            g=o.vertex_groups.new(name=str(b))
            for i in np.nonzero(w[:,b]>.002)[0]:g.add([int(i)],float(w[i,b]),'REPLACE')
    return o
def part(group):
    fs=[f for g,f in FACES if g==group];ids=np.unique(np.concatenate(fs));m={i:k for k,i in enumerate(ids)}
    return p[ids],[[m[i] for i in f] for f in fs],G[ids]
bv,bf,bw=part('body')
# The cloth bridges the hollows of the seat and groin, so fill them on the collider.
cv=bv.copy();E=np.unique(np.sort(np.array([(f[i],f[(i+1)%len(f)]) for f in bf for i in range(len(f))]),1),axis=0)
R=np.nonzero((abs(bv[:,0])<.13)&(bv[:,1]>-.17)&(bv[:,1]<.22))[0];deg=np.bincount(E.ravel(),minlength=len(bv))
fall=np.clip((.13-abs(bv[:,0]))/.05,0,1)*np.clip((.22-bv[:,1])/.08,0,1)*np.clip((bv[:,1]+.17)/.05,0,1)
for _ in range(150):
    a=np.zeros_like(cv);np.add.at(a,E[:,0],cv[E[:,1]]);np.add.at(a,E[:,1],cv[E[:,0]]);a/=deg[:,None];d=(a-cv)*fall[:,None]*.6;d[:,0]=0;d[:,1]*=.2
    d[:,2]=np.where(bv[:,2]<0,np.minimum(d[:,2],.0002),d[:,2]);cv+=d
skin=mesh('skin',cv,bf,bw)
skin.modifiers.new('c','COLLISION');skin.collision.thickness_outer=.004;skin.collision.cloth_friction=8
def cut(bm,co,no,test=None):
    fs=[f for f in bm.faces if test is None or test(f.calc_center_median())]
    es={e for f in fs for e in f.edges};vs={v for f in fs for v in f.verts}
    bmesh.ops.bisect_plane(bm,geom=[*vs,*es,*fs],plane_co=co,plane_no=no,clear_outer=True)
from scipy.spatial import ConvexHull
def bridge(bm,ax,lo,hi,fade,sel):
    # Pull every horizontal slice out to its convex outline, as cloth does over hollows.
    V=[x for x in bm.verts if sel(x.co) and lo<x.co.y<hi];P=np.array([x.co[:] for x in V]);out=P.copy()
    for i,(x,y,z) in enumerate(P):
        m=abs(P[:,1]-y)<.016;Q=P[m][:,[0,2]]-ax
        if len(Q)<8:continue
        q=np.array([x,z])-ax;r=np.hypot(*q)
        if r<1e-5:continue
        d=q/r;h=ConvexHull(Q).equations;dn=h[:,:2]@d;R=(-h[:,2]/np.where(dn>1e-6,dn,np.nan));R=np.nanmin(np.where(R>0,R,np.nan))
        k=np.clip((hi-y)/fade,0,1);out[i,[0,2]]=ax+d*(r+(max(R,r)-r)*k)
    for x,c in zip(V,out):x.co=c
def garment(kind):
    v,f,w=part('helper-tights');o=mesh(kind,v,f,w);bm=bmesh.new();bm.from_mesh(o.data)
    if kind=='shirt':
        for s in(1,-1):
            sh=Vector((s*.197,.481,0));d=Vector((s*np.sin(AB),-np.cos(AB),0))
            cut(bm,sh+d*.222,d,lambda c:s*c.x>.17 and (c-sh).dot(d)>.08 and c.y>.0 and s*c.x>.16+.10*(.42-c.y))
        cut(bm,(0,.606,0),(0,1,.80),lambda c:abs(c.x)<.12)
        cut(bm,(0,-.045,0),(0,-1,0))
        for k in range(3):
            es=[e for e in bm.edges if e.is_boundary and all(x.co.y<-.044-.02*k+.004 for x in e.verts)]
            r=bmesh.ops.extrude_edge_only(bm,edges=es)
            for x in r['geom']:
                if isinstance(x,bmesh.types.BMVert):x.co.y-=.02;
    else:
        bmesh.ops.delete(bm,geom=[f for f in bm.faces if abs(f.calc_center_median().x)>.27],context='FACES');cut(bm,(0,.045,0),(0,1,0));cut(bm,(0,-.315,.0),(0,-1,0))
    loose=[x for x in bm.verts if not x.link_faces];bmesh.ops.delete(bm,geom=loose,context='VERTS')
    bmesh.ops.recalc_face_normals(bm,faces=bm.faces)
    bmesh.ops.subdivide_edges(bm,edges=bm.edges,cuts=1,use_grid_fill=True,smooth=.0)
    for _ in range(6):bmesh.ops.smooth_vert(bm,verts=[x for x in bm.verts if not x.is_boundary],factor=.5,use_axis_x=True,use_axis_y=True,use_axis_z=True)
    if kind=='shirt':bridge(bm,np.array([0,.0]),-.2,.34,.14,lambda c:abs(c.x)<.21)
    else:
        bridge(bm,np.array([0,.0]),-.11,.06,.01,lambda c:True)
        for s in(1,-1):bridge(bm,np.array([s*.105,.0]),-.33,-.10,.03,lambda c:c.x*s>0)
    low=[x for x in bm.verts if not x.is_boundary and x.co.y<.24 and x.co.y>(-.2 if kind=='shirt' else -.06) and abs(x.co.x)<.19]
    for _ in range(26):bmesh.ops.smooth_vert(bm,verts=low,factor=.5,use_axis_x=True,use_axis_y=False,use_axis_z=True)
    bm.normal_update();rng=np.random.default_rng(3)
    pins=o.vertex_groups.new(name='pin');dl=bm.verts.layers.deform.active;pin={}
    ss=lambda a,b,x:float(np.clip((x-a)/(b-a),0,1))
    for x in bm.verts:
        c=x.co;n=x.normal.copy()
        if kind=='shirt':
            arm=(Vector((abs(c.x),c.y,0))-Vector((.197,.481,0))).dot(Vector((np.sin(AB),-np.cos(AB),0))) if abs(c.x)>.19 and c.y>.2 else 0
            off=.009+.011*ss(.50,.36,c.y)+.010*ss(.0,.2,arm)+.007*ss(.15,-.05,c.y)
            neck=ss(.075,.055,(c.x**2+(c.z+.01)**2)**.5-.02) if c.y>.50 else 0
            pin[x]=max(neck,0.)
            if pin[x]>0:off=.006
        else:
            t=ss(-.03,-.31,c.y);s=1 if c.x>0 else -1;th=np.arctan2(c.x-s*.105,c.z)*s
            off=.007+.019*t+t*(.0042*np.sin(5*th+7*c.y+s*.6)+.0026*np.sin(9*th-16*c.y+s*1.7)+.0018*np.sin(3*th+31*c.y));pin[x]=0
            n.y=0;n.normalize()
        x.co=c+n*(off+rng.normal()*.0006)
        if kind=='shorts' and c.y<-.10 and x.co.x*s<.006:x.co.x=s*.006
        # neutral side of the thigh: keep the two legs of the shorts apart
        x[dl][pins.index]=pin[x]
    if kind=='shorts':
        seat=[x for x in bm.verts if not x.is_boundary and abs(x.co.x)<.075 and -.20<x.co.y<-.03]
        for _ in range(40):bmesh.ops.smooth_vert(bm,verts=seat,factor=.5,use_axis_x=True,use_axis_y=True,use_axis_z=True)
    bm.to_mesh(o.data);bm.free();o.data.update();return o
def settle(o,grow,frames,stiff,mass=.15,bend=.9):
    bpy.context.view_layer.objects.active=o
    m=o.modifiers.new('cloth','CLOTH');c=m.settings;c.quality=9;c.mass=mass;c.air_damping=2.
    c.tension_stiffness=c.compression_stiffness=stiff;c.shear_stiffness=stiff*.35;c.bending_stiffness=bend
    c.tension_damping=c.compression_damping=8
    c.vertex_group_mass='pin';c.pin_stiffness=1;c.shrink_min=c.shrink_max=-grow
    q=m.collision_settings;q.collision_quality=4;q.distance_min=.004;q.use_self_collision=True;q.self_distance_min=.003
    m.point_cache.frame_end=frames
    for f in range(1,frames+1):S.frame_set(f)
    d=bpy.context.evaluated_depsgraph_get();e=o.evaluated_get(d);me=bpy.data.meshes.new_from_object(e)
    o.modifiers.clear();o.data=me
    bm=bmesh.new();bm.from_mesh(me)
    # Hems are stitched: even them out along the edge.
    for k in [.5,-.52]*6:
        new={}
        for x in bm.verts:
            if x.is_boundary:
                q=[e.other_vert(x).co for e in x.link_edges if e.is_boundary]
                if len(q)==2:new[x]=x.co*(1-k)+(q[0]+q[1])*.5*k
        for x,c in new.items():x.co=c
    bm.to_mesh(me);bm.free()
    o.modifiers.new('s','SUBSURF').levels=1
    d=bpy.context.evaluated_depsgraph_get();o.data=bpy.data.meshes.new_from_object(o.evaluated_get(d));o.modifiers.clear()
    return o
def dump(o):
    me=o.data;v=np.array([x.co[:] for x in me.vertices]);w=np.zeros((len(v),17));names={g.index:g.name for g in o.vertex_groups}
    for i,x in enumerate(me.vertices):
        for g in x.groups:
            n=names[g.group]
            if n!='pin':w[i,int(n)]=g.weight
    return v,[list(q.vertices) for q in me.polygons],w/np.maximum(w.sum(1,keepdims=True),1e-6)
import time;t=time.time()
S.frame_end=80
S.gravity=(0,-3,0);sh=garment('shorts');settle(sh,.0,1,25,bend=1.6);S.gravity=(0,-9.81,0);print('shorts',time.time()-t,flush=True)
sh.modifiers.new('c','COLLISION');sh.collision.thickness_outer=.003;S.frame_set(1)
st=garment('shirt');settle(st,.03,45,12,bend=.7);print('shirt',time.time()-t,flush=True)
pickle.dump({'shirt':dump(st),'shorts':dump(sh),'skin':(bv,bf,bw)},open('cloth.pkl','wb'))
