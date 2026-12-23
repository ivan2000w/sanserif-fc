# python crowd.py crowd.png, then python sheet.py crowd.png ../../assets/crowd.webp
# Spectators for the stands: MakeHuman (CC0) people, dressed and posed, rendered to one sprite sheet.
import sys,numpy as np,bpy
from mh import *
PREVIEW='--quick' in sys.argv;OUT=sys.argv[-1]
COLS,ROWS,CW,CH=18,8,104,184
WM,HM=1.20,2.123            # metres covered by a cell
rng=np.random.default_rng(11)
bpy.ops.wm.read_factory_settings(use_empty=True);S=bpy.context.scene
def srgb(h):
    c=np.array([(h>>16&255),(h>>8&255),h&255])/255;return tuple(np.where(c<.04045,c/12.92,((c+.055)/1.055)**2.4))
mats={}
def mat(h,rough=.8):
    if h not in mats:
        m=bpy.data.materials.new(hex(h));m.use_nodes=True;b=next(n for n in m.node_tree.nodes if n.type=='BSDF_PRINCIPLED');b.inputs['Base Color'].default_value=(*srgb(h),1);b.inputs['Roughness'].default_value=rough;mats[h]=m
    return mats[h]
def add(v,f,h,smooth=True):
    me=bpy.data.meshes.new('m');me.from_pydata([(x,-z,y) for x,y,z in v],[],[list(q) for q in f]);me.materials.append(mat(h))
    if smooth:me.polygons.foreach_set('use_smooth',[True]*len(me.polygons))
    o=bpy.data.objects.new('o',me);S.collection.objects.link(o);return o
BODY=np.array([f for g,f in FACES if g=='body']);TIG=np.array([f for g,f in FACES if g=='helper-tights']);HAIR=np.array([f for g,f in FACES if g=='helper-hair']);EYES=np.array([f for g,f in FACES if g in('helper-l-eye','helper-r-eye')])
PAR={n:b.get('parent') for n,b in RIG.items()}
ORDER=[];
def visit(n):
    if n in ORDER:return
    if PAR[n]:visit(PAR[n])
    ORDER.append(n)
for n in NAMES:visit(n)
def pose(v,J,aim,spin={}):
    R={};T={}
    for n in ORDER:
        p_=PAR[n];Rp,Tp=(R[p_],T[p_]) if p_ else (np.eye(3),np.zeros(3))
        h,t=J[n];hw=Rp@h+Tp;Q=Rp
        if n in spin:Q=spin[n]@Q
        if n in aim:
            d=np.array(aim[n],float);Q=rotto(Q@(t-h),d)@Q
        R[n]=Q;T[n]=hw-Q@h
    out=np.zeros_like(v)
    for i,n in enumerate(NAMES):
        w=WT[:,i:i+1]
        if w.any():out+=w*(v@R[n].T+T[n])
    return out
X=lambda a:rotax(np.array([1.,0,0]),a);Y=lambda a:rotax(np.array([0,1.,0]),a);Z=lambda a:rotax(np.array([0,0,1.]),a)
def poses(k,r):
    """Six poses: seated, seated and clapping, standing clap open, clap closed, arms up, arms up waving."""
    j=lambda a:r.uniform(-a,a)
    sp={'spine_01':X(.12+j(.08))@Y(j(.12)),'spine_03':X(j(.08)),'head':Y(j(.35))@X(j(.12)),'neck_01':Y(j(.2))}
    a={}
    for s,q in(('l',1),('r',-1)):
        if k<2:
            sp_=.22+j(.08);a['thigh_'+s]=(q*sp_,-.12,1);a['calf_'+s]=(q*.05,-1,-.05+j(.1));a['foot_'+s]=(q*.25,-.35,1)
        else:
            a['thigh_'+s]=(q*(.13+j(.05)),-1,.02);a['calf_'+s]=(q*.06,-1,-.03);a['foot_'+s]=(q*.3,-.4,1)
        if k==0:
            m=r.integers(3)
            if m==0:a['upperarm_'+s]=(q*.22,-1,.35);a['lowerarm_'+s]=(-q*.35,-.35,1)
            elif m==1:a['upperarm_'+s]=(q*.25,-1,.3);a['lowerarm_'+s]=(-q*.9,-.05,.6)
            else:a['upperarm_'+s]=(q*.3,-.9,.45);a['lowerarm_'+s]=(-q*.4,.9,.5) if q>0 else (-q*.2,-.3,1)
        elif k==1:a['upperarm_'+s]=(q*.3,-.8,.55);a['lowerarm_'+s]=(-q*.75,.5,.7)
        elif k==2:a['upperarm_'+s]=(q*.55,-.45,.6);a['lowerarm_'+s]=(-q*.12+j(.1),.62,.8)
        elif k==3:a['upperarm_'+s]=(q*.3,-.35,.8);a['lowerarm_'+s]=(-q*.66,.35,.6)
        elif k==4:a['upperarm_'+s]=(q*(.62+j(.15)),.9,.12);a['lowerarm_'+s]=(q*(.18+j(.2)),1,.1)
        else:
            one=r.random()<.35
            if one and q<0:a['upperarm_'+s]=(q*.7,-.6,.2);a['lowerarm_'+s]=(q*.1,.5,.8)
            else:a['upperarm_'+s]=(q*(.75+j(.2)),.7,.15);a['lowerarm_'+s]=(-q*(.05+j(.25)),1,.12)
        a['hand_'+s]=a['lowerarm_'+s]
    if k>=4:sp['head']=X(-.18+j(.1))@Y(j(.3))
    return a,sp
SK=[0xf0c4a4,0xe3ac86,0xc98d66,0x9c6644,0x6d432c,0x4b2d1f];HC=[0x15110f,0x2a1c14,0x4a2f1c,0x7a5230,0xb98d55,0x8d8a86,0x17130f]
NAVY,GOLD,WHITE,RED=0x14274f,0xdfae45,0xe9e9e4,0xb5202c
tops=[NAVY]*7+[0x1d3a78,0x274d95]+[WHITE]*3+[GOLD]*2+[0x2d3138,0x6b7280,0x35543f,0x8c6a4a]+[RED]*4+[NAVY,WHITE]
print('people',len(tops),flush=True)
def person(i):
    r=np.random.default_rng(100+i);fem=r.random()<.36;old=r.random()*.45 if r.random()<.45 else 0;g='female' if fem else 'male'
    heavy=r.random()**1.6;eth=r.choice(['caucasian','african','asian'],p=[.62,.24,.14])
    m={}
    for age,ka in(('young',1-old),('old',old)):
        if ka>0:
            m[f'{eth}-{g}-{age}']=ka
            m[f'universal-{g}-{age}-averagemuscle-averageweight']=ka*(1-heavy*.8);m[f'universal-{g}-{age}-averagemuscle-maxweight']=ka*heavy*.8
    v,J=shape(m);skin={'african':SK[3+r.integers(3)],'asian':SK[1+r.integers(2)],'caucasian':SK[r.integers(3)]}[eth]
    hair=0x9b9893 if old>.3 else (HC[r.integers(5)] if eth=='caucasian' else HC[[0,6][r.integers(2)]])
    return dict(v=v,J=J,r=r,fem=fem,skin=skin,hair=hair,top=tops[i],bald=(not fem and old>.2 and r.random()<.5),long=r.random()<(.3 if tops[i] in(NAVY,WHITE,RED) else .7),scarf=r.random()<.36,cap=(not fem and r.random()<.22),pants=[0x1c2230,0x2c3a55,0x3a3f48,0x6a5f50,0x20242c][r.integers(5)],shoe=[0xd8d8d6,0x1a1a1c,0x43342a][r.integers(3)])
def normals(v,f):
    n=np.zeros_like(v)
    for a,b,c in((0,1,2),(0,2,3)):
        q=np.cross(v[f[:,b]]-v[f[:,a]],v[f[:,c]]-v[f[:,a]])
        for k in(a,b,c):np.add.at(n,f[:,k],q)
    return n/(np.linalg.norm(n,axis=1,keepdims=True)+1e-12)
def put(P,k,cx,cy):
    v,J,r=P['v'],P['J'],P['r'];a,sp=poses(k,r);q=pose(v,J,a,sp)
    ch=.84*1.70/1.70;hgt=v[:13380,1].max()-v[:13380,1].min();sc=(1.72 if not P['fem'] else 1.62)/hgt*(1+r.uniform(-.04,.04))
    feet=q[:13380,1].min();q=(q-[q[[int(x) for x in np.nonzero(WT[:,NAMES.index('pelvis')]>.8)[0]],0].mean(),feet,0])*sc
    off=np.array([cx,cy,0]);b=v[:,1];h=lambda n,e=0:J[n][e]
    arm=WT[:,[i for i,n in enumerate(NAMES) if n.startswith('lowerarm')]].sum(1);hand=WT[:,[i for i,n in enumerate(NAMES) if n.split('_')[0] in('hand','index','middle','ring','pinky','thumb')]].sum(1);up=WT[:,[i for i,n in enumerate(NAMES) if n.startswith('upperarm')]].sum(1)
    leg=b<h('pelvis')[1]+.02
    # clothes: the fitted-suit layer, pushed out
    tn=normals(q,TIG);t=q+tn*(.012 if not P['fem'] else .008)*1.4;fc=TIG;m=lambda x:x[fc].mean(1)
    lg=(m(b)<h('pelvis')[1]-.02)&(m(up+arm+hand)<.3);foot=m(b)<h('foot_l')[1]-.01;neck=m(b)>h('neck_01')[1]+.035
    fore=m(arm)>.45;keep_top=~lg&~foot&~neck&(P['long']|~fore)
    def emit(vv,ff,c):
        if len(ff):
            ids,inv=np.unique(ff,return_inverse=True);add(vv[ids]+off,inv.reshape(ff.shape),c)
    emit(t,fc[keep_top],P['top']);emit(q+tn*.007,fc[lg&~foot],P['pants']);emit(q+tn*.012,fc[foot&(m(up+arm+hand)<.3)],P['shoe'])
    fb=BODY;mb=lambda x:x[fb].mean(1);top=h('head')[1];sk=(mb(b)>h('neck_01')[1]-.05)&(mb(up+arm+hand)<.3)|(mb(arm)>.3)|(mb(hand)>.3)
    emit(q,fb[sk],P['skin']);emit(q,EYES,0xe8e4de)
    # hair: the scalp, thickened
    bn=normals(q,BODY);zz=v[:,2];crown=v[:13380,1].max();face=(zz-J['head'][0][2])
    scalp=(mb(b)>crown-.135+np.clip(mb(face),-.09,.12)*.72)&(mb(b)>top)
    ear=np.abs(mb(v[:,0]))>.077
    if not P['bald'] and not P['cap']:emit(q+bn*(.012+.010*r.random()),fb[scalp&~ear],P['hair'])
    if P['fem']:
        hf=HAIR;d=v[hf].mean(1);hn=normals(q,HAIR);lim=crown-.30-.1*r.random();emit(q-hn*0,hf[(d[:,1]>lim)&~((d[:,2]>J['head'][0][2]+.075)&(d[:,1]<crown-.075))],P['hair'])
    if P['cap']:
        cs=(mb(b)>crown-.088)&(mb(b)>top);emit(q+bn*.012,fb[cs],[NAVY,GOLD,0x22252b][r.integers(3)])
    # simple eyes and brows keep faces readable at a few pixels
    if P['scarf']:
        c=np.array([q[np.nonzero(WT[:,NAMES.index('neck_01')]>.6)[0]].mean(0)])[0];n=14;V=[];F=[]
        for i in range(n):
            a=2*np.pi*i/n
            for j in range(6):
                g=2*np.pi*j/6;rr=.082+.026*np.cos(g);V.append([c[0]+rr*np.sin(a)*1.08,c[1]-.035+.03*np.sin(g)-.03*np.cos(a),c[2]+rr*np.cos(a)*1.02+.012])
        for i in range(n):
            for j in range(6):F.append((i*6+j,((i+1)%n)*6+j,((i+1)%n)*6+(j+1)%6,i*6+(j+1)%6))
        V=np.array(V);F=np.array(F);A,B=(RED,WHITE) if P['top']==RED else (NAVY,GOLD) if P['top']!=NAVY else (GOLD,WHITE)
        for z in range(2):emit(V,F[(np.arange(len(F))//6//2)%2==z],[A,B][z])
        for sx in(-1,1):
            for z in range(4):
                y1=c[1]-.06-z*.08;x=c[0]+sx*.055;zf=c[2]+.115-.0*z;emit(np.array([[x-.032,y1,zf],[x+.032,y1,zf],[x+.034,y1-.08,zf+.004],[x-.03,y1-.08,zf+.004]]),np.array([[0,1,2,3]]),[A,B][z%2])
n=6 if PREVIEW else 24
for i in range(24):
    P=person(i)
    if PREVIEW and i%4:continue
    for k in range(6):
        c=i*6+k;put(P,k,(c%COLS+.5)*WM,-(c//COLS)*HM-HM+.03)
W,H=COLS*WM,ROWS*HM
cam=bpy.data.cameras.new('c');cam.type='ORTHO';cam.ortho_scale=W;co=bpy.data.objects.new('c',cam);S.collection.objects.link(co);S.camera=co
from mathutils import Euler
import math
el=.0;co.rotation_euler=Euler((math.pi/2-el,0,0));co.location=(W/2,-30,-H/2);cam.clip_end=100
def sun(d,e,ang,c=(1,1,1)):
    l=bpy.data.lights.new('s','SUN');l.energy=e;l.angle=ang;l.color=c;o=bpy.data.objects.new('s',l);S.collection.objects.link(o)
    from mathutils import Vector;o.rotation_euler=Vector(d).to_track_quat('-Z','Y').to_euler()
sun((-.5,1,-1.1),2.3,.35,(1,.97,.92))
wd=bpy.data.worlds.new('w');S.world=wd;wd.use_nodes=True;bg=next(n for n in wd.node_tree.nodes if n.type=='BACKGROUND');bg.inputs[0].default_value=(.86,.92,1,1);bg.inputs[1].default_value=.62
S.render.engine='CYCLES';S.cycles.device='CPU';S.cycles.samples=10 if PREVIEW else 32;S.cycles.use_denoising=False;S.cycles.max_bounces=3
k=1 if PREVIEW else 2;S.render.resolution_x=COLS*CW*k;S.render.resolution_y=ROWS*CH*k;S.render.film_transparent=True
S.view_settings.view_transform='Standard';S.render.image_settings.file_format='PNG';S.render.image_settings.color_mode='RGBA';S.render.image_settings.compression=15;S.render.filepath=OUT
bpy.ops.render.render(write_still=True)
