// Picks the next steps of a player out of recorded runs. The recordings hold
// starts, stops, cuts, circles, side and back steps (tools/motion/steps.py).
// Ten times a second the legs as they are now and the way ahead are compared
// with every moment of the recordings, and the closest one goes on from there.
// Even running stays with the loops in acting.js, which take part as one more
// candidate.
import steps from './steps.sfc'

const {sin,cos,PI,hypot,atan2,sqrt,min,max,abs,exp,floor}=Math
const clamp=(v,a=0,b=1)=>max(a,min(b,v))
const near=(a,b)=>atan2(sin(b-a),cos(b-a))
const N=17,FPS=30,SWAP=[0,1,2,3,4,11,12,13,14,15,16,5,6,7,8,9,10]
// The same recording, also quicker and with longer strides: players in the
// game start and stop harder than the people in the studio.
const PACES=[[1,1],[1.2,1.12],[1.42,1.25]]
const AHEAD=[.15,.3,.5]
// What is compared, and how far off counts as one: speed, the way ahead, the
// way faced, ankles, how they move and which way the toes point.
const SCALE=[.75,.75,.13,.13,.28,.28,.5,.5,.3,.45,.65,.17,.13,.17,.17,.13,.17,3.2,3.2,3.2,3.2,3.2,3.2,.5,.5]
const D=SCALE.length
// Every change of steps shows. An even stride that leans and turns with the
// body looks smoother than one recorded step after another, so a recorded one
// has to fit much better (`effort`, and `haste` more for each quicker pace;
// less of it for goalkeepers and for side and back steps, which the even stride
// only imitates), and whatever has begun gets time to be seen before anything
// else is tried.
const effort=10,haste=4,settled=.35

export function readSteps(bytes){
 const d=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength)
 if(d.getUint32(0,false)!==0x53465331)throw Error('Pas enregistrés incomplets')
 const n=d.getUint32(4,true),clips=[]
 let total=0,k=8
 for(let i=0;i<n;i++,k+=12){
  let name='';for(let j=0;j<8;j++)if(bytes[k+j])name+=String.fromCharCode(bytes[k+j])
  const count=d.getUint32(k+8,true);clips.push({name,start:total,count});total+=count
 }
 const q=new Float32Array(total*N*4),hip=new Float32Array(total*3),go=new Float32Array(total*3),feet=new Uint8Array(total),ends=new Int32Array(total)
 for(const c of clips)ends.fill(c.start+c.count-1,c.start,c.start+c.count)
 for(let f=0;f<total;f++){
  for(let b=0;b<N;b++){
   let s=0
   for(let j=0;j<3;j++,k+=2){const v=d.getInt16(k,true)/32767;q[(f*N+b)*4+j]=v;s+=v*v}
   q[(f*N+b)*4+3]=sqrt(max(0,1-s))
  }
  for(let j=0;j<3;j++,k+=2)hip[f*3+j]=d.getInt16(k,true)*1e-4
  for(let j=0;j<3;j++,k+=2)go[f*3+j]=d.getInt16(k,true)/2000
  feet[f]=d.getInt16(k,true);k+=2
 }
 return {clips,total,q,hip,go,feet,ends}
}
let base=null,REST=null
const spin=(q,i,v)=>{
 const x=q[i],y=q[i+1],z=q[i+2],w=q[i+3],[a,b,c]=v,s=2*(y*c-z*b),t=2*(z*a-x*c),u=2*(x*b-y*a)
 return [a+w*s+y*u-z*t,b+w*t+z*s-x*u,c+w*u+x*t-y*s]
}
// An ankle, from the hips down.
export function ankle(q,at,root,side){
 const j=side<0?8:14
 let v=[0,0,0]
 for(const b of [j+2,j+1,j]){const r=REST[b];v=[v[0]+r.x,v[1]+r.y,v[2]+r.z];v=spin(q,at+(b===j?0:b-1)*4,v)}
 return [v[0]+root[0],v[1]+root[1],v[2]+root[2]]
}
// How far the toes point up or down, -1 to 1.
export function toes(q,at,side){
 const j=side<0?8:14;let v=[0,0,1]
 for(const b of [j+2,j+1,j,0])v=spin(q,at+b*4,v)
 return v[1]
}
// Where in the stride the legs are, counted like `phase`: 0 with the weight on
// the left foot and the right one passing it.
const beat=(rz,lz,rv,lv)=>atan2(rz-lz,(rv-lv)/9)

function prepare(){
 const s=readSteps(steps),{total,q,hip,go,ends,clips}=s
 const tip=new Float32Array(total*2),a=s.ankles=new Float32Array(total*6),v=new Float32Array(total*6)
 for(let f=0;f<total;f++)for(const i of [0,1]){a.set(ankle(q,f*N*4,[hip[f*3],hip[f*3+1],hip[f*3+2]],i?1:-1),f*6+i*3);tip[f*2+i]=toes(q,f*N*4,i?1:-1)}
 s.push=new Float32Array(total*2)
 for(const {start,count} of clips)for(let f=start;f<start+count;f++){
  const i=max(start,f-1),j=min(start+count-1,f+1),t=(j-i)/FPS
  for(let k=0;k<6;k++)v[f*6+k]=(a[j*6+k]-a[i*6+k])/t
  const w=go[f*3+2]
  // The frame turns with the body.
  s.push[f*2]=(go[j*3]-go[i*3])/t+w*go[f*3+1];s.push[f*2+1]=(go[j*3+1]-go[i*3+1])/t-w*go[f*3]
 }
 // Every second moment, left and right, at every pace.
 const list=[]
 for(const {start,count} of clips)for(let f=start;f<start+count-5;f+=2)for(let p=0;p<PACES.length;p++)for(const m of [1,-1])list.push([f,p,m])
 const data=s.data=new Float32Array(list.length*D);s.frame=new Int32Array(list.length);s.pace=new Uint8Array(list.length);s.side=new Int8Array(list.length);s.beat=new Float32Array(list.length);s.low=new Float32Array(list.length)
 list.forEach(([f,p,m],n)=>{
  const [rate,far]=PACES[p],o=n*D,k=rate*far
  // How far the hips go down in units of 10 cm.
  s.low[n]=clamp((.8-hip[f*3+1])/.1,0,2)
  s.frame[n]=f;s.pace[n]=p;s.side[n]=m
  data[o]=m*go[f*3]*k;data[o+1]=go[f*3+1]*k
  // Walk the recorded path to the moments ahead.
  let x=0,z=0,w=0,t=0,g=f,h=0
  const step=.025
  while(h<3){
   const i=min(ends[f],floor(g)),c=cos(w),n=sin(w)
   x+=(go[i*3]*c+go[i*3+1]*n)*k*step;z+=(go[i*3+1]*c-go[i*3]*n)*k*step
   if(g<ends[f])w+=go[i*3+2]*rate*step
   g+=step*rate*FPS;t+=step
   if(t>=AHEAD[h]-1e-6){data[o+2+h*2]=m*x;data[o+3+h*2]=z;data[o+8+h]=m*w;h++}
  }
  // Mirrored, the left ankle takes the place of the right one.
  for(const i of [0,1]){const j=f*6+(m>0?i:1-i)*3
   data[o+11+i*3]=m*a[j]*far;data[o+12+i*3]=a[j+1];data[o+13+i*3]=a[j+2]*far
   data[o+17+i*3]=m*v[j]*k;data[o+18+i*3]=v[j+1]*rate;data[o+19+i*3]=v[j+2]*k;data[o+23+i]=tip[f*2+(m>0?i:1-i)]}
  s.beat[n]=beat(data[o+13],data[o+16],data[o+19]/rate,data[o+22]/rate)
  for(let i=0;i<D;i++)data[o+i]/=SCALE[i]
 })
 return s
}
// Read before the first kick-off, when nothing else is going on.
const soon=f=>globalThis.requestIdleCallback?requestIdleCallback(f,{timeout:4000}):setTimeout(f,300).unref?.()
export const setSkeleton=rest=>{REST=rest;base=null;soon(library)}
export function library(){return base??=prepare()}

let moment=0,looking=0
const query=new Float32Array(D),other=new Float32Array(D)
const distance=(d,o,most)=>{
 let s=0
 for(let i=0;i<D;i++){const e=d[o+i]-query[i];s+=e*e;if(s>most)return s}
 return s
}
// Where the player is about to go, seen from the body: along with what the
// legs do now, this is the question put to the recordings.
function ask(m,vx,vz,wantX,wantZ,open){
 const q=query
 q[0]=vx;q[1]=vz
 let x=0,z=0,t=0,h=0,a=vx,b=vz,w=0
 const step=.025
 while(h<3){
  const ex=wantX-a,ez=wantZ-b,e=hypot(ex,ez)
  if(e>1e-3){const u=min(1-exp(-step*12),14*step/e);a+=ex*u;b+=ez*u}
  x+=a*step;z+=b*step;t+=step
  const goal=open||hypot(a,b)<.6?m.turn*.12:near(0,atan2(a,b))
  w+=clamp((goal-w)*(1-exp(-step*9)),-10*step,10*step)
  if(t>=AHEAD[h]-1e-6){q[2+h*2]=x;q[3+h*2]=z;q[8+h]=w;h++}
 }
 for(let i=0;i<6;i++){q[11+i]=m.feet[i];q[17+i]=m.speeds[i]}
 q[23]=m.tips[0];q[24]=m.tips[1]
 for(let i=0;i<D;i++)q[i]/=SCALE[i]
}

export const fresh=()=>({at:-1,side:1,pace:0,age:0,wait:0,shift:0,turn:0,ang:0,wx:0,wz:0,feet:new Float32Array(6),speeds:new Float32Array(6),tips:[0,0],off:new Float32Array(N*3),drift:new Float32Array(N*3),hip:[0,0,0],sink:[0,0,0],last:new Float32Array(N*4),before:new Float32Array(N*4),root:[0,0,0],rootBefore:[0,0,0],away:new Float32Array(6),rush:new Float32Array(6),gap:0,warm:0,aim:0})

/* Choose. `easy` keeps a player far from the ball out of a deep crouch.
 `loop(shift)` gives ankles and their speeds of the even stride as it was a
 moment ago, like the ones they are compared with, with its phase moved by
 `shift`. Returns true when the legs change over. */
export function choose(m,{dt,vx,vz,wantX,wantZ,open,may,busy,phase,tied,loop,steady,easy=0,clock,keeper}){
 const s=library()
 m.age+=dt;m.wait-=dt
 const on=m.at>=0,over=on&&m.at>=s.ends[floor(m.at)]-1.2
 // A kick or a tackle takes over the legs: just let the steps run on.
 if(busy&&!over)return false
 if(!may||busy){if(on){leave(m,0);return true}return false}
 // An even run needs no search.
 if(!on&&steady)return false
 if(!over&&(m.wait>0||m.warm<3))return false
 // At most four players look for new steps in the same frame.
 if(clock!==moment){moment=clock;looking=0}
 if(++looking>4&&!over)return false
 m.wait=.1
 ask(m,vx,vz,wantX,wantZ,open)
 // The loop runs straight on at this speed. That is where an even run belongs.
 let best=1e9,shift=0,pick=-1
 const plain=(turned)=>{
  let c=0
  for(let i=0;i<8;i++){const e=(i<2?query[i]:vxz(i,vx,vz)/SCALE[i])-query[i];c+=e*e}
  for(let i=8;i<11;i++)c+=query[i]**2
  return c+turned
 }
 const way=hypot(vx,vz)>.7?abs(atan2(vx,vz)):0,even=plain(way>.5?3*min(1.5,way):0)
 for(let i=0;i<8;i++){
  const u=near(0,m.shift+i*PI/4),l=loop(u);let c=even+(steady?-5:on?.6:0)+u*u*(tied?1.2:.12)
  for(let j=0;j<6;j++){const e=l[j]/SCALE[11+j]-query[11+j],g=l[6+j]/SCALE[17+j]-query[17+j];c+=e*e+g*g}
  for(const j of [0,1])c+=(l[12+j]/SCALE[23]-query[23+j])**2
  // A skip in the even stride shows just as much.
  if(!on&&i)c+=effort
  if(c<best){best=c;shift=u}
 }
 // What runs now may go on, unless another moment is clearly better.
 let now=1e9
 if(on&&!over){
  const i=find(s,m);now=i<0?1e9:distance(s.data,i*D,1e9)+(tied?tied*(1-cos(s.beat[i]-phase)):0)+easy*s.low[i]
  now=now*(m.age<settled?.25:.6)-5
 }
 if(now<best)best=now
 const n=s.frame.length,d=s.data,toll=effort*(m.age<settled?2:1)*(keeper||way>.5?.3:1),here=on?floor(m.at):-99
 for(let i=0;i<n;i++){
  let c=(tied?tied*(1-cos(s.beat[i]-phase)):0)+easy*s.low[i]+toll+haste*s.pace[i]
  if(c>=best)continue
  c+=distance(d,i*D,best-c)
  if(c<best&&!(s.side[i]===m.side&&abs(s.frame[i]-here)<4)){best=c;pick=i}
 }
 m.cost=best
 if(pick>=0){m.at=s.frame[pick];m.side=s.side[pick];m.pace=s.pace[pick];m.age=0;return true}
 if(best===now)return false
 if(!on&&abs(near(shift,m.shift))<.1)return false
 leave(m,shift);return true
}
const vxz=(i,x,z)=>(i%2?z:x)*AHEAD[(i-2)>>1]
function leave(m,shift){m.at=-1;m.shift=shift;m.age=0}
function find(s,m){
 // The entries lie in order: clip by clip, every second frame, paces, sides.
 const f=floor(m.at);let lo=0,hi=s.frame.length-1
 while(lo<hi){const c=(lo+hi+1)>>1;if(s.frame[c]<=f)lo=c;else hi=c-1}
 if(f-s.frame[lo]>1)return -1
 const first=lo-lo%6
 return first+m.pace*2+(m.side>0?0:1)
}
/* One step on in the recording. Fills `out` and returns the stretch. */
export function follow(m,out,dt,speed,way){
 const s=base,f0=floor(m.at),[rate,far]=PACES[m.pace]
 const own=hypot(s.go[f0*3],s.go[f0*3+1])*rate*far,fit=own>.8&&speed>.8?clamp(speed/own,.75,1.3):1
 // Steps that go a little off the real way are turned towards it.
 const off=own>.8&&speed>.8?clamp(near(atan2(s.go[f0*3]*m.side,s.go[f0*3+1]),way),-.8,.8):0
 m.aim=m.age<=0?off:m.aim+clamp(off-m.aim,-dt*8,dt*8)
 m.at=min(s.ends[f0]-.01,m.at+dt*FPS*rate*sqrt(fit))
 const i=floor(m.at),k=m.at-i,j=i+1,flip=m.side<0,q=s.q
 for(let b=0;b<N;b++){
  const t=(flip?SWAP[b]:b)*4,A=i*N*4+t,B=j*N*4+t,g=q[A]*q[B]+q[A+1]*q[B+1]+q[A+2]*q[B+2]+q[A+3]*q[B+3]<0?-k:k
  let x=q[A]*(1-k)+q[B]*g,y=q[A+1]*(1-k)+q[B+1]*g,z=q[A+2]*(1-k)+q[B+2]*g;const w=q[A+3]*(1-k)+q[B+3]*g,l=1/hypot(x,y,z,w)
  if(flip){y=-y;z=-z}
  out.q[b*4]=x*l;out.q[b*4+1]=y*l;out.q[b*4+2]=z*l;out.q[b*4+3]=w*l
 }
 for(let a=0;a<3;a++)out.root[a]=(s.hip[i*3+a]*(1-k)+s.hip[j*3+a]*k)*(flip&&!a?-1:1)
 const feet=s.feet[k<.5?i:j];out.feet=flip?feet>>1|(feet&1)<<1:feet
 m.lean=[s.push[i*2]*m.side,s.push[i*2+1]]
 return far*sqrt(fit)
}

// Changing over without a jump: what the joints were ahead of the new steps,
// with the speed they had, dies away within a fifth of a second.
const v=[0,0,0]
function apart(a,b,i){
 // The turn from b to a, as an axis times an angle.
 let x=-a[i+3]*b[i]+a[i]*b[i+3]-a[i+1]*b[i+2]+a[i+2]*b[i+1],y=-a[i+3]*b[i+1]+a[i]*b[i+2]+a[i+1]*b[i+3]-a[i+2]*b[i],z=-a[i+3]*b[i+2]-a[i]*b[i+1]+a[i+1]*b[i]+a[i+2]*b[i+3],w=a[i+3]*b[i+3]+a[i]*b[i]+a[i+1]*b[i+1]+a[i+2]*b[i+2]
 if(w<0){x=-x;y=-y;z=-z;w=-w}
 const s=hypot(x,y,z),k=s<1e-5?2:2*atan2(s,w)/s
 v[0]=x*k;v[1]=y*k;v[2]=z*k;return v
}
const HALF=.1
const dies=(x,v,i,dt)=>{const y=2*.6931/HALF,e=exp(-y*dt),j=v[i]+x[i]*y;x[i]=e*(x[i]+j*dt);v[i]=e*(v[i]-j*y*dt)}
// The ankles change over along their own way, so that no foot dips or kicks up
// while hip and knee are still turning. Corrects `to` in place.
export function land(m,to,next,dt,changed){
 if(changed&&m.warm>1)for(let i=0;i<6;i++){m.away[i]=m.feet[i]-to[i];m.rush[i]=clamp(m.speeds[i]-(next[i]-to[i])/dt,-6,6)}
 else if(!(m.gap>0))return false
 for(let i=0;i<6;i++){dies(m.away,m.rush,i,dt);to[i]+=m.away[i]}
 return true
}
export function ease(m,s,dt,changed,jump,ahead){
 if(jump){m.gap=0;m.warm=0}
 else if(changed&&m.warm>1&&dt>0){
  // `ahead` is where the new steps are one moment later.
  const next=ahead(),r=[...s.root]
  for(let b=0;b<N;b++){
   const [x,y,z]=apart(m.last,s.q,b*4);m.off[b*3]=x;m.off[b*3+1]=y;m.off[b*3+2]=z
   const [i,j,k]=apart(m.last,m.before,b*4),u=apart(next.q,s.q,b*4)
   m.drift[b*3]=clamp((i-u[0])/dt,-6,6);m.drift[b*3+1]=clamp((j-u[1])/dt,-6,6);m.drift[b*3+2]=clamp((k-u[2])/dt,-6,6)
  }
  for(let a=0;a<3;a++){m.hip[a]=m.root[a]-s.root[a];m.sink[a]=clamp((m.root[a]-m.rootBefore[a]-next.root[a]+r[a])/dt,-1.5,1.5)}
  m.gap=.5
 }
 if(m.gap>0){
  m.gap-=dt
  for(let i=0;i<N*3;i++)dies(m.off,m.drift,i,dt)
  for(let a=0;a<3;a++){dies(m.hip,m.sink,a,dt);s.root[a]+=m.hip[a]}
  for(let b=0;b<N;b++){
   const x=m.off[b*3],Y=m.off[b*3+1],z=m.off[b*3+2],l=hypot(x,Y,z);if(l<1e-4)continue
   const h=sin(l/2)/l,A=x*h,B=Y*h,C=z*h,W=cos(l/2),i=b*4,q=s.q,a=q[i],c=q[i+1],d=q[i+2],w=q[i+3]
   q[i]=W*a+A*w+B*d-C*c;q[i+1]=W*c-A*d+B*w+C*a;q[i+2]=W*d+A*c-B*a+C*w;q[i+3]=W*w-A*a-B*c-C*d
  }
 }
 m.before.set(m.last);m.last.set(s.q)
 for(let a=0;a<3;a++){m.rootBefore[a]=m.root[a];m.root[a]=s.root[a]}
 m.warm++
}
