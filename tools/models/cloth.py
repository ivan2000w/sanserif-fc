# Step 1: python cloth.py. Writes cloth.pkl.
# Shirt and shorts are drawn as smooth solids round the body, with the arms at
# the angle they are mostly seen at, and turned into fine meshes. Every curve is
# chosen here, so nothing depends on how a simulated cloth happens to fall.
import numpy as np,pickle
from skimage.measure import marching_cubes
AB=.35                                   # arms held out by this much, radians
SHOULDER=np.array([.197,.481,0.]);ALONG=np.array([np.sin(AB),-np.cos(AB),0]);OUT=np.array([np.cos(AB),np.sin(AB),0])
ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
def smin(a,b,k):h=np.clip(.5+.5*(b-a)/k,0,1);return b*(1-h)+a*h-k*h*(1-h)
smax=lambda a,b,k:-smin(-a,-b,k)
from scipy.interpolate import PchipInterpolator as Curve
# Shirt outline by height: half width, front, back.
Y=[-.12,-.05,.02,.10,.18,.26,.34,.40,.46,.55]
SIDE=Curve(Y,[.203,.197,.185,.173,.169,.174,.182,.183,.176,.166])
FRONT=Curve(Y,[.137,.135,.131,.128,.130,.137,.143,.141,.132,.118])
BACK=Curve(Y,[-.126,-.121,-.106,-.090,-.083,-.088,-.096,-.098,-.093,-.080])
MID=.022
def oval(x,z,a,f,b,n=2.35):
    # Rounded-box section; distance is close to true near the surface.
    h=np.where(z>0,f,b);r=np.hypot(x,z)+1e-9;q=(np.abs(x/a)**n+np.abs(z/h)**n)**(1/n)+1e-9
    return r*(1-1/q)
def grid(lo,hi,h):
    ax=[np.arange(l,u+h,h) for l,u in zip(lo,hi)];return ax,np.meshgrid(*ax,indexing='ij')
def surface(field,lo,h):
    v,f,_,_=marching_cubes(field.astype(np.float32),0.);v=v*h+np.array(lo);return v,f
def clip(v,f,s):
    # Keep s<0 and cut the triangles exactly on the line.
    v=list(map(tuple,v));s=list(s);cut={};out=[]
    def mid(a,b):
        k=(min(a,b),max(a,b))
        if k not in cut:
            t=s[a]/(s[a]-s[b]);cut[k]=len(v);v.append(tuple(np.array(v[a])*(1-t)+np.array(v[b])*t));s.append(0.)
        return cut[k]
    for t in f:
        i=[s[k]<0 for k in t]
        if all(i):out.append(tuple(t));continue
        if not any(i):continue
        p=[]
        for a,b in((0,1),(1,2),(2,0)):
            if i[a]:p.append(t[a])
            if i[a]!=i[b]:p.append(mid(t[a],t[b]))
        out+=[(p[0],p[k],p[k+1]) for k in range(1,len(p)-1)]
    v=np.array(v);ids,inv=np.unique(np.array(out),return_inverse=True);return v[ids],inv.reshape(-1,3)
def shirt():
    h=.004;lo=(-.40,-.14,-.2);ax,(x,y,z)=grid(lo,(.40,.64,.22),h);X=np.abs(x);yy=np.clip(y,Y[0],Y[-1])
    a,f,b=SIDE(yy),FRONT(yy),BACK(yy);wall=oval(X,z-MID,a,f-MID,b-MID)
    # Shoulder line from the collar down to the point of the shoulder.
    ridge=.592-.25*np.clip(X-.05,0,None)-1.6*np.clip(X-.17,0,None)**2;d=z-.004
    top=(y-ridge+2.3*d*d)*.95
    torso=smax(wall,top,.075)
    q=[X-SHOULDER[0],y-SHOULDER[1],z];t=q[0]*ALONG[0]+q[1]*ALONG[1];o=q[0]*OUT[0]+q[1]*OUT[1]
    tt=np.clip(t,0,.26);r=np.interp(tt,[0,.05,.12,.22,.26],[.054,.0555,.058,.0635,.065]);c=np.clip(-t,0,None)
    k=np.interp(tt,[0,.22],[.98,1.1]);sleeve=np.sqrt((o+.002)**2+((z-.002)/k)**2+c*c)-r
    # Folds: pulled out of the armpit, and loose cloth above the hem. The
    # chest and the back, where the print is, stay smooth.
    px,py=X-.178,y-.365;D=np.hypot(px,py);A=np.arctan2(py,-px);side=np.sign(z-MID);s=np.sign(x)
    e=.0034*np.exp(-((D-.045)/.05)**2)*np.cos(A*7+side*.8+s*.5)*ss(.02,.05,np.abs(z-MID))
    w=ss(.16,-.02,y)*ss(.07,.15,X);th=np.arctan2(x,z-MID)
    e+=w*(.0032*np.sin(7*th+9*y+.7*s)+.0010*np.sin(12*th-15*y+1.3))
    u=ss(.05,.14,t)*ss(-.02,.02,o+.05);ph=np.arctan2(z,o)
    e+=u*.0022*np.sin(3*ph+42*t+s)*(t>0)
    body=smin(torso,sleeve,.042+.045*ss(.42,.52,y))+e
    v,f=surface(body,lo,h)
    X=np.abs(v[:,0]);t=(X-SHOULDER[0])*ALONG[0]+(v[:,1]-SHOULDER[1])*ALONG[1]
    v,f=clip(v,f,np.where((X>.17)&((v[:,1]>.1)|(X>.225)),t-.224,-1.))
    X=np.abs(v[:,0]);v,f=clip(v,f,-.0775-v[:,1]-.004*np.cos(v[:,0]*9))
    # Round neck, close behind and at the sides, a little lower in front.
    zc,rb,rf=.012,.066,.088;q=np.sqrt((v[:,0]/.0735)**2+((v[:,2]-zc)/np.where(v[:,2]>zc,rf,rb))**2)
    v,f=clip(v,f,np.where(v[:,1]>.40,(1-q)*.07,-1.))
    return v,f
def shirt_weights(v):
    x,y,z=v.T;X=abs(x);a=ss(.03,.19,y);b=ss(.2,.4,y);W=np.zeros((len(v),17));W[:,0]=1-a;W[:,1]=a*(1-b);W[:,2]=a*b
    c=(X-.186)*.965+(y-.375)*.26;k=ss(-.045,.062,c)*ss(.20,.33,y+.9*np.clip(X-.2,0,None));t=(X-SHOULDER[0])*ALONG[0]+(y-SHOULDER[1])*ALONG[1];o=np.hypot((X-SHOULDER[0])*OUT[0]+(y-SHOULDER[1])*OUT[1],z)
    # The whole tube of the sleeve goes with the arm, its underside too.
    k=np.maximum(k,ss(.075,.135,t)*ss(.115,.085,o)*(X>.2));W*=(1-k)[:,None]
    W[x<0,5]=k[x<0];W[x>0,11]=k[x>0];return W
def shorts():
    h=.004;lo=(-.24,-.38,-.17);ax,(x,y,z)=grid(lo,(.24,.1,.19),h);X=np.abs(x)
    a=np.interp(y,[-.16,-.06,.03,.08],[.178,.172,.160,.156]);f=np.interp(y,[-.16,-.05,.05],[.112,.114,.112]);b=np.interp(y,[-.16,-.05,.05],[-.092,-.104,-.088])
    pelvis=smax(oval(X,z-.01,a,f-.01,b-.01),-.160-y,.05)
    g=np.interp(y,[-.36,-.1],[1,0]);cx=.0995;cz=np.interp(y,[-.36,-.1],[.012,.012]);rx=.080+.0125*g;rz=.094+.002*g
    leg=smax(oval(X-cx,z-cz,rx,rz,-rz,2.1),y+.02,.05)
    th=np.arctan2(X-cx,z-cz);s=np.sign(x)
    e=ss(-.10,-.33,y)*(.0042*np.sin(4*th+6*y+s*.6)+.0022*np.sin(7*th-9*y+s*1.7))
    e+=ss(.09,.02,X)*ss(-.02,-.09,y)*ss(-.2,-.12,y)*.0022*np.sin(70*(y+X*.9))
    # The two legs never touch below the seat.
    v,f=surface(smax(smin(pelvis,leg,.035)+e,.0065-X-np.clip(y+.190,0,None)*4,.006),lo,h)
    v,f=clip(v,f,-.338-v[:,1]);return clip(v,f,v[:,1]-.045)
def shorts_weights(v):
    x,y,z=v.T;k=ss(-.02,-.15,y);w=np.interp(y,[-.20,-.10],[.006,.07]);r=ss(-w,w,x);W=np.zeros((len(v),17));W[:,0]=1-k;W[:,8]=k*(1-r);W[:,14]=k*r;return W
if __name__=='__main__':
    C={}
    for n,(v,f),w in(('shirt',shirt(),shirt_weights),('shorts',shorts(),shorts_weights)):C[n]=(v,[list(map(int,t)) for t in f],w(v));print(n,len(v),len(f),v.min(0),v.max(0))
    pickle.dump(C,open('cloth.pkl','wb'))
