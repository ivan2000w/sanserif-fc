// Turns the state of a player into a pose of the 17 bones. Movements come from
// motion capture and a few hand-posed football moves (see tools/motion). On
// top, the feet are held to the grass, the body leans into turns, a tackle
// reaches for the ball and the eyes follow it.
import * as T from 'three'
import moves from './moves.sfc'
import {cadence,stepRate} from './motion.js'
import {trick,brace} from './skills.js'
import {grip} from './throwin.js'
import {reach} from './boot.js'
import {isParty} from './parties.js'
import {stunt} from './stunts.js'
import {folded,gazing} from './lineup.js'
import {honour} from './ceremony.js'
import {fresh as steps,setSkeleton,ankle,toes,choose,follow,ease as glide,land} from './matching.js'
import {SHOT,PASS,TACKLE,SLIDE,HEADER,STUMBLE,TRIP,DIVE,ROLL,TRAP,KNEES,REGRET,WALL,ARMS,PUNCH,CUP,lasts} from './acts.js'
import {gloves,fisted} from './gloves.js'
import {wait} from './waiting.js'

const {sin,cos,PI,hypot,atan2,sqrt,min,max,abs,exp}=Math
const clamp=(v,a=0,b=1)=>max(a,min(b,v))
const ease=t=>{t=clamp(t);return t*t*(3-2*t)}
const mix=(a,b,k)=>a+(b-a)*k
const near=(a,b)=>atan2(sin(b-a),cos(b-a))
const N=17,SWAP=[0,1,2,3,4,11,12,13,14,15,16,5,6,7,8,9,10]
const PARENT=[-1,0,1,2,3,2,5,6,0,8,9,2,11,12,0,14,15]

export function readMoves(bytes){
 const d=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength)
 if(d.getUint32(0,false)!==0x53464d31)throw Error('Mouvements incomplets')
 const n=d.getUint32(4,true),clips={}
 let o=8,k=8+24*n
 for(let i=0;i<n;i++,o+=24){
  let name=''
  for(let j=0;j<12;j++)if(bytes[o+j])name+=String.fromCharCode(bytes[o+j])
  const count=d.getUint16(o+12,true),q=new Float32Array(count*N*4),root=new Float32Array(count*3),feet=new Uint8Array(count)
  for(let f=0;f<count;f++){
   for(let b=0;b<N;b++){
    let s=0
    for(let j=0;j<3;j++,k+=2){const v=d.getInt16(k,true)/32767;q[(f*N+b)*4+j]=v;s+=v*v}
    q[(f*N+b)*4+3]=sqrt(max(0,1-s))
   }
   for(let j=0;j<3;j++,k+=2)root[f*3+j]=d.getInt16(k,true)*1e-4
   feet[f]=d.getUint16(k,true);k+=2
  }
  clips[name]={count,q,root,feet,length:d.getFloat32(o+16,true),mark:d.getFloat32(o+20,true)}
 }
 return clips
}
export const clips=readMoves(moves)
// The person recorded for `stand` looks aside. Turn neck and head to the front,
// so that the eyes start from there when they follow the ball.
for(let f=0,{q,count}=clips.stand,all=new T.Quaternion(),own=new T.Quaternion(),aside=new T.Quaternion(),nose=new T.Vector3(),up=new T.Vector3(0,1,0);f<count;f++){
 all.identity()
 for(let b=0,i=f*N*4;b<5;b++,i+=4){
  own.fromArray(q,i)
  if(b>2){
   nose.set(0,0,1).applyQuaternion(aside.copy(all).multiply(own))
   aside.setFromAxisAngle(up,-atan2(nose.x,nose.z)*(b<4?.7:1))
   own.premultiply(all).premultiply(aside).premultiply(aside.copy(all).invert()).normalize().toArray(q,i)
  }
  all.multiply(own)
 }
}

// A pose: rotations relative to the parent bone, the hips, and which feet
// carry weight (1 right, 2 left).
const blank=()=>({q:new Float32Array(N*4),root:[0,.9,0],feet:0})
function sample(c,at,out,flip=false,loop=false){
 const f=loop?((at%1)+1)%1*c.count:clamp(at/c.length)*(c.count-1),i=min(c.count-1,Math.floor(f)),j=loop?(i+1)%c.count:min(c.count-1,i+1),k=f-i
 for(let b=0;b<N;b++){
  const s=(flip?SWAP[b]:b)*4,A=i*N*4+s,B=j*N*4+s,q=c.q
  const sign=q[A]*q[B]+q[A+1]*q[B+1]+q[A+2]*q[B+2]+q[A+3]*q[B+3]<0?-k:k
  let x=q[A]*(1-k)+q[B]*sign,y=q[A+1]*(1-k)+q[B+1]*sign,z=q[A+2]*(1-k)+q[B+2]*sign,w=q[A+3]*(1-k)+q[B+3]*sign
  const l=1/hypot(x,y,z,w)
  if(flip){y=-y;z=-z}
  out.q[b*4]=x*l;out.q[b*4+1]=y*l;out.q[b*4+2]=z*l;out.q[b*4+3]=w*l
 }
 for(let a=0;a<3;a++)out.root[a]=mix(c.root[i*3+a],c.root[j*3+a],k)*(flip&&!a?-1:1)
 const feet=c.feet[k<.5?i:j]
 out.feet=flip?feet>>1|(feet&1)<<1:feet
 return out
}
function blend(out,b,k,from=0,to=N){
 if(k<=0)return out
 for(let i=from*4;i<to*4;i+=4){
  const p=out.q,q=b.q,s=p[i]*q[i]+p[i+1]*q[i+1]+p[i+2]*q[i+2]+p[i+3]*q[i+3]<0?-k:k
  const x=p[i]*(1-k)+q[i]*s,y=p[i+1]*(1-k)+q[i+1]*s,z=p[i+2]*(1-k)+q[i+2]*s,w=p[i+3]*(1-k)+q[i+3]*s,l=1/hypot(x,y,z,w)
  p[i]=x*l;p[i+1]=y*l;p[i+2]=z*l;p[i+3]=w*l
 }
 if(!from)for(let a=0;a<3;a++)out.root[a]=mix(out.root[a],b.root[a],k)
 if(k>.5)out.feet=b.feet
 return out
}
const copy=(a,b)=>{a.q.set(b.q);for(let i=0;i<3;i++)a.root[i]=b.root[i];a.feet=b.feet;return a}

// Forward kinematics on the bones of the body mesh.
const G=Array.from({length:N},()=>new T.Quaternion()),P=Array.from({length:N},()=>new T.Vector3())
const qa=new T.Quaternion(),qb=new T.Quaternion(),va=new T.Vector3(),vb=new T.Vector3(),vc=new T.Vector3(),vd=new T.Vector3(),eu=new T.Euler(),ZERO=new T.Vector3()
let REST=null
export const setRest=joints=>{REST=joints.map(({parent,position},i)=>parent<0?position.clone():position.clone().sub(joints[parent].position));setSkeleton(REST);for(const g of gaits)g.ankles=null}
function solve(s,from=0){
 for(let i=from;i<N;i++){
  const p=PARENT[i];qa.fromArray(s.q,i*4)
  if(p<0){G[i].copy(qa);P[i].fromArray(s.root)}
  else{G[i].multiplyQuaternions(G[p],qa);P[i].copy(REST[i]).applyQuaternion(G[p]).add(P[p])}
 }
}
const store=(s,i,global)=>{qa.copy(PARENT[i]<0?qb.identity():G[PARENT[i]]).invert().multiply(global).toArray(s.q,i*4)}
function turn(s,i,x,y,z){qb.setFromEuler(eu.set(x,y,z,'YXZ'));qa.fromArray(s.q,i*4).premultiply(qb).toArray(s.q,i*4)}
// Bend a limb so its end reaches a point, keeping the way it already bends.
// Needs solve() first. The last joint keeps its direction in space.
// `elbow` can say which way the middle joint points instead.
function limb(s,a,target,fallback,elbow){
 const b=a+1,c=a+2,l1=REST[b].length(),l2=REST[c].length(),end=vd.copy(target).sub(P[a])
 const d=clamp(end.length(),.12,(l1+l2)*.998);end.normalize()
 const along=(d*d+l1*l1-l2*l2)/(2*d),h=sqrt(max(0,l1*l1-along*along))
 vb.copy(P[c]).sub(P[a]).normalize()
 const pole=va.copy(elbow||P[b]).sub(elbow?ZERO:P[a])
 if(!elbow){
  pole.addScaledVector(vb,-pole.dot(vb))
  vc.set(...fallback).applyQuaternion(G[a]).multiplyScalar(.02);pole.add(vc)
 }
 pole.addScaledVector(end,-pole.dot(end)).normalize()
 const mid=vc.copy(end).multiplyScalar(along).addScaledVector(pole,h)
 const last=G[c].clone()
 va.copy(P[b]).sub(P[a]).normalize();vb.copy(mid).normalize()
 qa.setFromUnitVectors(va,vb);G[a].premultiply(qa);store(s,a,G[a])
 va.copy(P[c]).sub(P[b]).normalize()
 end.multiplyScalar(d).sub(mid).normalize()
 P[b].copy(mid).add(P[a])
 qa.setFromUnitVectors(va,end);G[b].premultiply(qa);store(s,b,G[b])
 P[c].copy(end).multiplyScalar(l2).add(P[b])
 G[c].copy(last);store(s,c,last)
}

// The steps between standing still and a sprint. All loops start in the
// middle of a step on the left foot, like `phase`.
const gaits=[['walk',1.6],['jog',3],['run',4.6],['sprint',8]].map(([k,speed])=>({clip:clips[k],speed,stride:clips[k].mark*clips[k].length}))
const S=blank(),A=blank(),B=blank(),L=blank()
// `pace` picks the gait and follows the real speed with a short delay, as
// arms and hips do in life.
// How quick the steps are of the player being drawn. Quicker with the ball.
let quick=1
const stepping=speed=>cadence(speed)*quick
function locomotion(p,pace,speed,phase,alert,clock){
 sample(clips.stand,.1,S);S.feet=3
 if(alert>0)blend(S,sample(clips.ready,(.5+.5*sin(clock*1.3+(p.id||0)))*.6,A),alert)
 S.feet=3
 if(pace<.05)return 0
 let i=0
 while(i<gaits.length-1&&pace>gaits[i].speed)i++
 const g=gaits[i],low=gaits[i-1],k=low?clamp((pace-low.speed)/(g.speed-low.speed)):1
 sample(g.clip,phase,B,false,true)
 let stride=g.stride
 if(low){sample(low.clip,phase,A,false,true);blend(A,B,k);copy(B,A);stride=mix(low.stride,g.stride,k)}
 blend(S,B,low?1:ease(pace/g.speed))
 return clamp(2*PI*speed/(stepping(speed)*stride)*(low?1:1/max(.3,ease(pace/g.speed))),.3,1.5)
}

// Ankles of the loops and how fast they move against the hips, for the search
// in matching.js. Same blending as above, without the arms.
const strideFeet=new Float32Array(14)
function footAt(g,phase,i,a){
 if(!g.ankles){
  const {count,q,root}=g.clip;g.ankles=new Float32Array(count*6);g.tips=new Float32Array(count*2)
  for(let f=0;f<count;f++)for(const e of [0,1]){g.ankles.set(ankle(q,f*N*4,[root[f*3],root[f*3+1],root[f*3+2]],e?1:-1),f*6+e*3);g.tips[f*2+e]=toes(q,f*N*4,e?1:-1)}
 }
 const n=g.clip.count,f=((phase%1)+1)%1*n,j=Math.floor(f)%n,k=f-Math.floor(f)
 if(a>2)return g.tips[j*2+i]
 return mix(g.ankles[j*6+i*3+a],g.ankles[(j+1)%n*6+i*3+a],k)
}
function loopFeet(o,phase,speed){
 const pace=max(o.pace,.05),dir=o.back?-1:1,beat=stepping(speed)/(2*PI)*dir
 let n=0;while(n<gaits.length-1&&pace>gaits[n].speed)n++
 const g=gaits[n],low=gaits[n-1]||g,k=low===g?1:clamp((pace-low.speed)/(g.speed-low.speed)),calm=low===g?ease(pace/g.speed):1
 const stride=mix(low.stride,g.stride,k),q=clamp(2*PI*speed/(stepping(speed)||1)/stride/max(.3,calm),.3,1.5),u=dir*phase/(2*PI),c=cos(o.yaw),s=sin(o.yaw)
 const at=(i,a,u)=>mix(a===1?.08:a?-.02:(i?.1:-.1),mix(footAt(low,u,i,a),footAt(g,u,i,a),k),calm)
 for(const i of [0,1]){
  const x=at(i,0,u),z=at(i,2,u)*q,e=.02
  const vx=(at(i,0,u+e)-x)/e*beat,vy=(at(i,1,u+e)-at(i,1,u))/e*beat,vz=(at(i,2,u+e)*q-z)/e*beat,b=i?.105:-.105
  strideFeet[i*3]=b+(x-b)*c+z*s;strideFeet[i*3+1]=at(i,1,u);strideFeet[i*3+2]=z*c-(x-b)*s
  strideFeet[12+i]=mix(-.1,mix(footAt(low,u,i,3),footAt(g,u,i,3),k),calm)
  strideFeet[6+i*3]=vx*c+vz*s;strideFeet[7+i*3]=vy;strideFeet[8+i*3]=vz*c-vx*s
 }
 return strideFeet
}
// The legs without any lean: recorded steps, or the even stride turned towards
// the way the player runs.
const boots=[new T.Quaternion(),new T.Quaternion()],soles=new Float32Array(6),onward=new Float32Array(6)
const goals=[new T.Vector3(),new T.Vector3()]
function legs(p,o,out,dt,speed,way,alert,clock,later){
 const m=o.step
 if(m.at>=0){
  const at=m.at,aim=m.aim,far=follow(m,out,dt,speed,way),u=m.aim
  if(later){m.at=at;m.aim=aim}
  solve(out)
  for(const i of [0,1]){const a=P[i?16:10],b=i?.09:-.09,x=(a.x-b)*far,z=a.z*far;goals[i].set(b+x*cos(u)+z*sin(u),a.y,z*cos(u)-x*sin(u))}
  // The side steps come from a guard in basketball: less deep, arms lower.
  const deep=clamp((.82-out.root[1])/.16)
  if(deep>0){
   sample(clips.ready,.3,A);blend(out,A,.62*deep,5,8);blend(out,A,.62*deep,11,14);blend(out,A,.4*deep,1,3)
   out.root[1]+=.5*(.82-out.root[1])
  }
  turn(out,0,0,u*.42,0);turn(out,1,0,-u*.22,0);turn(out,2,0,-u*.2,0);solve(out)
 }else{
  const phase=p.phase+m.shift+later*stepping(speed)*dt
  const q=locomotion(p,o.pace,speed,(o.back?-1:1)*phase/(2*PI),alert,clock)||1
  copy(out,S);solve(out);m.lean=null
  for(const i of [0,1]){
   const a=P[i?16:10],b=i?1:-1,x=a.x-b*.105,z=(a.z+.02)*q
   goals[i].set(b*(.105+.025*clamp(speed))+x*cos(o.yaw)+z*sin(o.yaw),a.y,z*cos(o.yaw)-x*sin(o.yaw)-.02)
  }
  if(o.yaw){turn(out,0,0,o.yaw*.42,0);turn(out,1,0,-o.yaw*.22,0);turn(out,2,0,-o.yaw*.2,0);solve(out)}
 }
 for(const i of [0,1])limb(out,i?14:8,goals[i],[0,0,1])
 return out
}

// Entry, exit and clip of every act. `from` starts a clip part way in.
const clipOf=[]
clipOf[SHOT]={c:clips.shot,from:clips.shot.mark-reach[SHOT],in:.1,out:.24}
clipOf[PASS]={c:clips.pass,from:clips.pass.mark-reach[PASS],in:.1,out:.22}
clipOf[TACKLE]={c:clips.tackle,from:0,in:.07,out:.14}
clipOf[SLIDE]={c:clips.slide,from:0,in:.07,out:.16}
clipOf[HEADER]={c:clips.jump,from:0,in:.08,out:.2}
clipOf[PUNCH]={c:clips.jump,from:0,in:.08,out:.2}
clipOf[STUMBLE]={c:clips.stumble,from:0,in:.09,out:.3}
clipOf[TRIP]={c:clips.trip,from:0,in:.09,out:.3}
clipOf[DIVE]={c:clips.divelow,from:0,in:.07,out:.2}
clipOf[ROLL]={c:clips.roll,from:clips.roll.mark-reach[ROLL],in:.1,out:.2}
clipOf[KNEES]={c:clips.knees,from:0,in:.12,out:.25}
clipOf[TRAP]={c:null,in:.12,out:.16}
clipOf[REGRET]={c:null,in:.34,out:.45}
clipOf[WALL]={c:null,in:.3,out:.2}
clipOf[ARMS]={c:null,in:.62,out:.3}
clipOf[CUP]={c:null,in:.3,out:.3}
// A fouled player ends up on the ground holding a leg.
const lying=.5
function actPose(a,clock,out){
 const {c,from}=clipOf[a.k],flip=a.s>0
 if(a.k===DIVE){
  // The diving clips go to the left.
  sample(clips.divelow,a.t,out,!flip)
  blend(out,sample(clips.divehigh,a.t,A,!flip),clamp(a.h))
  out.root[0]*=.62
  return out
 }
 let t=from+a.t
 if(a.k===TRIP&&a.h){t=min(t,lying+.03*sin(clock*2.3));sample(c,t,out,flip);out.feet=0;return out}
 return sample(c,t,out,flip)
}
function fade(a,speed){
 const c=clipOf[a.k],hold=a.k===WALL||a.k===TRIP&&a.h
 // On the run, the leg goes straight back into the stride.
 const lasting=a.k===SHOT||a.k===PASS?lasts[a.k]*(1-.34*clamp((speed-3)/4)):lasts[a.k]
 return min(ease(a.t/c.in),hold?1:ease((lasting-a.t)/c.out))
}

const foot=new T.Vector3(),hold=new T.Vector3()
const fresh=()=>({out:blank(),last:blank(),goal:blank(),was:blank(),mixing:0,steps:[-1,1].map(()=>({on:false,x:0,z:0,ox:0,oz:0,rest:0})),w:0,x:0,z:0,bank:0,push:0,yaw:0,back:false,step:steps(),boot:[new T.Quaternion(),new T.Quaternion()],boots:[new T.Quaternion(),new T.Quaternion()]})
// Angles in the manner of motion.js: outwards, forwards, elbow, inwards.
function setArm(s,side,[spread,swing,bend,inward],k,run=0){
 const j=side<0?5:11
 for(const [i,e] of [[j,eu.set(swing,-side*(.04+.13*run),spread,'ZXY')],[j+1,eu.set(bend,0,inward,'XYZ')]]){
  qb.setFromEuler(e);qa.fromArray(s.q,i*4).slerp(qb,k).toArray(s.q,i*4)
 }
}
// Bring a wrist to a point, the elbow pointing `out`, with weight k. Needs
// solve() first.
const elbowWay=new T.Vector3(),bent=new T.Vector3(),along=new T.Vector3()
function arm(s,q,point,out,k,pitch){
 const i=q<0?5:11,j=(i+2)*4
 along.copy(P[i+2]).sub(P[i]).normalize();bent.copy(P[i+1]).sub(P[i]);bent.addScaledVector(along,-bent.dot(along)).normalize()
 elbowWay.copy(out).normalize().multiplyScalar(k).addScaledVector(bent,1-k)
 limb(s,i,foot.lerpVectors(P[i+2],point,k),null,elbowWay)
 // The hand follows the forearm, or lies along the ball at a given pitch.
 if(pitch===undefined)qb.identity()
 else qb.copy(G[i+1]).invert().multiply(qa.setFromAxisAngle(along.set(1,0,0),pitch))
 qa.fromArray(s.q,j).slerp(qb,k).toArray(s.q,j)
}
// Hands at points given from the chest or the hips. On the way they pass in
// front of the body, not out to the sides.
const goal=new T.Vector3(),outwards=new T.Vector3()
function hands(s,point,out,k,joint=2,sides=[-1,1]){
 if(k<.002)return
 solve(s)
 for(const q of sides){
  goal.set(...point(q)).applyQuaternion(G[joint]).add(P[joint])
  goal.add(hold.set(q*.05,0,.3*sin(PI*k)).applyQuaternion(G[joint]))
  arm(s,q,goal,outwards.set(...out(q)).applyQuaternion(G[joint]),k)
 }
}
// Move the hips and the trunk while the feet stay where they are.
const ankles=[new T.Vector3(),new T.Vector3()]
function crouch(s,drop,ahead,bend,over=0){
 solve(s);ankles[0].copy(P[10]);ankles[1].copy(P[16])
 s.root[0]+=over;s.root[1]-=drop;s.root[2]+=ahead
 turn(s,0,bend*.35,0,-over*1.3);turn(s,1,bend*.4,0,over*1.6);turn(s,2,bend*.25,0,0)
 solve(s)
 for(const i of [0,1])limb(s,i?14:8,ankles[i],[0,0,1])
}
// In the wall: hands low in front, chin down.
const guarded=(s,k)=>hands(s,q=>[q*.05,-.03,.15],q=>[q,-.2,-.15],k,0)
// A throw-in: one foot back, behind the line, the back arched, the ball from behind the head, and
// the whole trunk behind it. The ball follows grip() in the match as well.
function throwing(s,t){
 const step=ease(t/.45)*(1-ease((t-1.35)/.6)),back=ease(t/.36),whip=ease((t-.4)/.5),after=ease(t-1),end=ease((t-1.4)/.6)
 solve(s)
 ankles[0].copy(P[10]).add(hold.set(0,.05*step*whip+.07*sin(PI*clamp(step)),-.36*step));ankles[1].copy(P[16]).add(hold.set(0,0,.05*step))
 s.feet=step>.01&&step<.99?2:3
 s.root[1]-=.035*step+.03*back*(1-whip);s.root[2]+=(-.13*back+.21*whip)*(1-end)
 const bend=(-.4*back+.62*whip+.28*after)*(1-end)
 turn(s,0,bend*.3,0,0);turn(s,1,bend*.4,0,0);turn(s,2,bend*.3,0,0);turn(s,4,-bend*.5,0,0)
 solve(s)
 limb(s,8,ankles[0],[0,0,1]);limb(s,14,ankles[1],[0,0,1]);turn(s,10,.45*step*whip,0,0)
 const at=grip(t),k=1-ease((t-1.45)/.55)
 solve(s)
 for(const q of [-1,1])arm(s,q,goal.set(q*.12,at.y-.05,at.z-.05),outwards.set(q*.8,.1,.6),k)
}
// After a miss, a goal against or a goal: 0 hands on the head, 1 hands on
// the hips, 2 arms spread in disbelief, 3 arms in the air,
// 4 a fist pumped.
function feelings(s,{t,h},k,clock){
 const bow=ease((t-.45)/.6)
 if(h===0){
  hands(s,q=>[q*.1,.47,.045],q=>[q,.25,.4],k)
  turn(s,1,-.07*k,0,0);turn(s,3,mix(-.18,.2,bow)*k,0,0);turn(s,4,mix(-.2,.16,bow)*k,0,0)
 }else if(h===1){
  hands(s,q=>[q*.19,.07,.045],q=>[q,.1,-.55],k,0)
  turn(s,1,.07*k,0,0);turn(s,3,.24*bow*k,0,0);turn(s,4,.2*bow*k,.16*sin(t*5)*bow*k,0)
 }else if(h===2){
  hands(s,q=>[q*(.5-.05*bow),-.02+.05*sin(PI*clamp(t/.7)),.27],q=>[q*.5,-1,-.4],k)
  turn(s,1,-.08*k,0,0);turn(s,4,-.12*k,.2*sin(t*6)*(1-bow*.5)*k,0)
 }else if(h===4){
  const b=.5+.5*sin(clock*11)
  hands(s,q=>[q*.27,.4+.2*b,.2],q=>[q,-.5,.1],k,2,[-1])
  turn(s,1,-.04*k,0,0);turn(s,4,-.1*k,0,0)
 }else{
  const b=.05*sin(clock*8+h)
  hands(s,q=>[q*(.33+b),.62-abs(b),.06],q=>[q,-.1,.25],k)
  turn(s,1,-.08*k,0,0);turn(s,4,-.16*k,0,0)
 }
}
// The scorer's own celebration, on legs that carry the weight. `t` counts from
// the goal, k is the weight and `on` how much the legs may leave their stride.
export const rejoices=style=>style===1||style===3||isParty(style)
function rejoice(s,style,t,k,on){
 if(style===1){
  // Two fists: reach up, then tear them down with knees and back, and roar.
  const u=t/.78,beat=u%1,fall=ease((beat-.3)/.2),rise=ease((beat-.72)/.28),down=fall*(1-rise)
  const first=u<1?ease(beat/.24):1,hit=down*exp(-max(0,beat-.5)*2.5)
  crouch(s,(.035+.1*hit)*on,-.03*hit*on,.05*k+.2*hit*k)
  hands(s,q=>[q*mix(.3,.25,down),mix(.36,-.04,down)*first,mix(.2,.24,down)],q=>[q*.55,mix(-1,-.35,down),mix(-.15,-1,down)],k)
  turn(s,2,-.1*(1-down)*k,0,0);turn(s,3,-.1*k,0,0);turn(s,4,(-.2+.12*hit)*k,.14*sin(t*2.3)*k,0)
  s.feet=3
 }else{
  // The dance: a step to each side, hips first, the arms swinging across.
  const a=t*2*PI*1.15,w=sin(a),bounce=.5-.5*cos(2*a),up=t%7>3.48?1:0
  solve(s)
  const feet=[-1,1].map((q,i)=>{
   const air=max(0,-q*w)**1.5*on
   return ankles[i].copy(P[i?16:10]).add(hold.set(q*.05*on-q*.07*air,.13*air,.09*air))
  })
  s.root[0]+=.085*w*on;s.root[1]-=(.035+.035*bounce)*on
  turn(s,0,.05*k,-.22*w*k,-.1*w*k);turn(s,1,.04*k,.3*w*k,.13*w*k);turn(s,2,0,.22*w*k,.08*w*k)
  turn(s,3,.05*bounce*k,-.1*w*k,-.06*w*k);turn(s,4,.06*bounce*k,-.12*w*k,-.1*w*k)
  solve(s)
  for(const i of [0,1]){const q=i?1:-1;limb(s,i?14:8,feet[i],[q*.25,0,1]);turn(s,i?16:10,.3*max(0,-q*w)*on,0,0)}
  hands(s,q=>up&&q===(t%7>5.2?1:-1)
   ?[q*(.26+.05*w),.5+.07*bounce,.12]
   :[q*.2+.15*w,-.04+.08*max(0,q*w)+.04*bounce,.3-.05*q*w],q=>[q*.6,-1,-.4],k)
  s.feet=(w<.12?1:0)|(w>-.12?2:0)
  if(on<.5)s.feet=3
 }
}
const spun=new T.Vector3(),spot=new T.Vector3(),knee=new T.Vector3()
const lend={P,G,solve,limb,turn,hands,crouch,arm,setArm,
 // Look this way, whatever the neck and the back are doing.
 face(s,yaw,pitch,roll,k){solve(s);const q=s.q.slice(16,20);store(s,4,G[4].setFromEuler(eu.set(pitch,yaw,roll,'YXZ')));qb.fromArray(s.q,16);qa.fromArray(q).slerp(qb,k).toArray(s.q,16)},
 wrist(s,q,axis,angle){solve(s);const i=q<0?7:13;store(s,i,G[i].premultiply(qb.setFromAxisAngle(spun.set(...axis),angle)))},
 // Both hands upright, tipped towards each other by `lean`, palms facing: half a heart each.
 upright(s,lean,k){solve(s);for(const q of [-1,1]){const i=q<0?7:13;qb.copy(G[2]).multiply(qa.setFromEuler(eu.set(PI,0,q*lean,'ZXY')));store(s,i,G[i].slerp(qb,k))}},
 // The chest straight above the hips.
 square(s,k){solve(s);spun.set(0,0,1).applyQuaternion(G[2]);turn(s,1,0,-atan2(spun.x,spun.z)*k,0)},
 at:(x,y,z)=>spot.set(x,y,z),way:(x,y,z)=>knee.set(x,y,z).normalize(),ankle:q=>P[q<0?10:16].toArray(),
 spin(s,axis,angle){qb.setFromAxisAngle(spun.set(...axis),angle);qa.fromArray(s.q,0).premultiply(qb).toArray(s.q,0)}}
/* Pose a player. `v` keeps what the drawing needs between two frames, `ball`
 is in metres on the pitch and `size` the scale of the body.
 Returns the pose; its root is relative to the player. */
export function perform(p,v,dt,clock,ball,hasBall,size,{wave=0,signal=0,arms=null,other=null,otherWeight=0,still=false,coming=null,touching=1,rub=0,thrown,calm=false,meets=0,joy=null,ready=null,strike=null}={}){
 const o=v.acting??=fresh(),jump=hypot(p.x-o.x,p.z-o.z)>1.6||dt>.25||o.who!==p.id
 o.who=p.id
 const s=o.out,ang=p.ang,c=cos(ang),n=sin(ang)
 const vf=p.vx*n+p.vz*c,vl=p.vx*c-p.vz*n,speed=hypot(vf,vl)
 const k=1-exp(-dt*12)
 // Lean from the change of heading and of speed.
 // A body that is pushed has to lean against it, or it would fall over.
 const ax=jump||!dt?0:(p.vx-(o.vx??p.vx))/dt,az=jump||!dt?0:(p.vz-(o.vz??p.vz))/dt
 const across=clamp(ax*c-az*n,-18,18),gain=clamp(ax*n+az*c,-20,18)
 o.vx=p.vx;o.vz=p.vz;o.x=p.x;o.z=p.z
 const rushed=stepRate(p,speed,hasBall)/(cadence(speed)||1);quick=o.quick=jump?rushed:mix(o.quick??rushed,rushed,1-exp(-dt*10))
 // Side and back steps while the body faces the ball.
 let way=speed>.4?atan2(vl,vf):0
 const m=o.step,back=abs(way)>(o.back?1.5:1.9),swap=back!==o.back
 const course=way
 o.back=back
 if(o.back)way=near(PI,way)
 // Nobody sees the even stride while recorded steps are on.
 o.yaw=jump||m.at>=0||swap?way:o.yaw+clamp(near(o.yaw,way),-dt*9,dt*9)
 // Upright away from the play, low and ready close to it.
 const alert=p.preview||calm?0:p.slot?(hasBall?.22:.2+.4*ease((14-hypot(ball.x-p.x,ball.z-p.z))/10)):o.ready=mix(o.ready??.9,hasBall?.1:.9,1-exp(-dt*6))
 o.pace=jump?speed:o.pace+(speed-o.pace)*(1-exp(-dt*(speed>o.pace?9:13)))
 o.rub=jump?0:mix(o.rub||0,p.lean?0:clamp(rub,-1,1),1-exp(-dt*9))
 // Shoulder to shoulder, from shoulder.js: which side, and how hard he pushes.
 o.press=jump?0:mix(o.press||0,p.lean?p.lean.side*touching:0,1-exp(-dt*(p.lean?13:8)))
 if(p.lean)o.force=jump?p.lean.k:mix(o.force??.5,p.lean.k,1-exp(-dt*10))
 const breath=sin(clock*2.6+(p.id||0)*2.6)*(1-clamp(speed/2))
 // Skills and shielding move the feet, hips and arms of the stride.
 const extra={bank:0,twist:0,lean:0,hip:0,windup:0,headTilt:0}
 if(p.skill)trick(extra,p.skill);else if(p.shield)brace(extra)
 const extraKey=p.skill?p.skill.kind+1:p.shield?-1:0
 if(extraKey!==(o.extra||0)&&!jump)start(o)
 o.extra=extraKey
 const windup=max(p.windup||0,extra.windup)*(1-.6*clamp(speed/7))
 // The current act, or the one that just stopped, fading out.
 const a=p.act
 if(a){
  if(!o.act||o.act.k!==a.k||a.t<o.act.t-.05){if(o.w>.08)start(o)}
  o.act={k:a.k,t:a.t,s:a.s,h:a.h,at:a.at};o.w=max(fade(a,speed),0)
 }else if(o.act){
  o.act.t+=dt;o.w-=dt/.16
  if(o.w<=0||jump){o.w=0;o.act=null}
 }
 const w=o.w,free=1-w
 // Recorded steps for whatever is not an even run.
 const spun=abs(near(o.ang??ang,ang))>1,rate=jump||spun||!dt?0:near(o.ang??ang,ang)/dt;o.ang=ang
 m.turn=jump?0:mix(m.turn,rate,1-exp(-dt*14))
 m.ax=jump?0:mix(m.ax||0,ax,1-exp(-dt*22));m.az=jump?0:mix(m.az||0,az,1-exp(-dt*22))
 let wx=p.wx,wz=p.wz;const pull=hypot(m.ax,m.az)
 // Online and in replays only the change of speed tells where it goes.
 if(wx===undefined||pull>3&&(wx-p.vx)*m.ax+(wz-p.vz)*m.az<0){const u=pull>8?.26:.1;wx=p.vx+m.ax*u;wz=p.vz+m.az*u}
 const may=!jump&&!spun&&!ready?.h&&dt>0&&!p.preview&&!calm&&!still&&!joy&&!extraKey&&thrown===undefined&&!(otherWeight>0)&&!p.grip&&!(o.sole>0)
 const steady=pull<2.5&&(speed<.8||abs(course)<.5)&&abs(m.turn)*speed<4
 const tied=hasBall&&!p.grip?3:0
 let changed=choose(m,{dt,clock,keeper:!p.slot,vx:vl,vz:vf,wantX:wx*c-wz*n,wantZ:wx*n+wz*c,open:p.open||abs(course)>.7&&speed>.7,may,busy:w>=.35||!p.slot&&!!coming,phase:p.phase,tied,steady,easy:p.slot?5*ease((hypot(ball.x-p.x,ball.z-p.z)-9)/9):0,loop:u=>loopFeet(o,p.phase+u-dt*stepping(speed),speed)})
 if(swap&&m.at<0&&!jump){if(may)changed=true;else start(o)}
 if(m.at<0)m.shift-=clamp(m.shift,-1,1)*min(1,dt*(tied?.4:.2)*stepping(speed)/max(.05,min(1,abs(m.shift))))*min(1,abs(m.shift)*8)
 legs(p,o,s,dt,speed,course,alert,clock,0)
 let next=null
 for(const i of [0,1])for(const a of [0,1,2])soles[i*3+a]=goals[i].getComponent(a)
 if(changed&&!jump&&!spun&&dt){next=legs(p,o,L,dt,speed,course,alert,clock,1);for(const i of [0,1])for(const a of [0,1,2])onward[i*3+a]=goals[i].getComponent(a)}
 solve(s);boots[0].copy(G[10]);boots[1].copy(G[16])
 if(changed&&next)for(const i of [0,1])o.boot[i].copy(o.boots[i]).multiply(qa.copy(boots[i]).invert())
 const moved=land(m,soles,onward,dt,changed&&!!next)
 glide(m,s,dt,changed,jump||spun,()=>next)
 solve(s)
 o.since=changed?dt:(o.since||0)+dt
 if(moved)for(const i of [0,1])limb(s,i?14:8,foot.set(soles[i*3],max(.07,soles[i*3+1]),soles[i*3+2]),[0,0,1])
 for(const i of [0,1]){
  const e=i?16:10
  if(moved){store(s,e,G[e].identity().slerp(o.boot[i],m.gap>0?(1+17*o.since)*exp(-17*o.since):0).multiply(boots[i]))}
  o.boots[i].copy(G[e]);m.tips[i]=foot.set(0,0,1).applyQuaternion(G[e]).y
 }
 for(const i of [0,1])for(const [a,e] of [[0,P[i?16:10].x],[1,P[i?16:10].y],[2,P[i?16:10].z]]){const j=i*3+a;m.speeds[j]=jump||!dt||m.warm<2?0:mix(m.speeds[j],(e-m.feet[j])/dt,.6);m.feet[j]=e}
 // Lean from the change of speed, less what the recorded body does already.
 const [la,lg]=m.lean||[0,0]
 o.bank=jump?0:mix(o.bank,clamp(-.58*atan2(across,9.81)+.7*atan2(la,9.81),-.4,.4),1-exp(-dt*11))
 o.push=jump?0:mix(o.push,clamp(.58*atan2(gain,9.81)-.7*atan2(lg,9.81),-.6,.6),1-exp(-dt*(gain<0?14:11)))
 // Where the stride wants the ankles, before the body leans.
 const target=[-1,1].map(side=>{
  const a=P[side<0?10:16],u=extra.feet?.(side)
  return [a.x+(u?side*(u.out||0)*.8:0),a.y+(u?.y||0),a.z+(u?.x||0)]
 })
 // Speeding up, the feet push from behind. Slowing down, they brake in front
 // of the body, the hips sink and the shoulders stay over the knees.
 const lean=joy?.caught&&joy.t>-.4?0:o.push*(1-w),tilt=o.bank+extra.bank*.7,forward=lean>0?.85*lean:.34*lean,h=s.root[1]
 const side=.5*sin(o.bank)*h,ahead=(lean<0?-.62:-.3)*sin(lean)*h
 for(const t of target){t[0]+=side;t[2]+=ahead}
 s.root[0]-=side;s.root[1]=h*cos(o.bank)+extra.hip*.8-(lean<0?.21*-lean:.07*lean)
 turn(s,0,forward*.6+extra.lean*.4,0,o.bank+tilt*.15)
 turn(s,1,forward*(lean<0?-.25:.4)+extra.lean*.4+.012*breath,extra.twist*.5,-tilt*.25)
 turn(s,2,extra.lean*.3+.01*breath,extra.twist*.5,-tilt*.2)
 turn(s,4,-forward*.7,0,-tilt*.35)
 solve(s)
 for(const i of [0,1])limb(s,i?14:8,foot.set(...target[i]),[0,0,1])
 // Nobody stands like a post: the weight goes from one leg to the other.
 const id=p.id||0,rest=p.preview||thrown!==undefined||extraKey||windup>.01?0:clamp(1-o.pace/.8)*free
 if(rest>.02)crouch(s,(.014+.01*sin(clock*1.7+id))*rest,0,.03*rest*sin(clock*.6+id*2.1),(.034*sin(clock*.83+id*1.7)+.012*sin(clock*1.9+id))*rest)
 if(p.slot&&!p.preview&&!joy&&!calm&&!p.grip)wait(lend,s,o,{rest:hasBall||ready||meets||strike?0:rest,far:hypot(ball.x-p.x,ball.z-p.z),clock,dt,id,jump})
 // Leg drawn back while the player loads a shot.
 if(windup>.01&&!w)blend(s,sample(clips.shot,mix(.02,.12,windup),B,o.leg>0),windup*.85)
 else{
  const across=(ball.x-p.x)*c-(ball.z-p.z)*n
  o.leg=hasBall&&abs(across)>.045?Math.sign(across):cos(p.phase)<0?1:-1
 }
 if(extra.arm)for(const q of [-1,1])setArm(s,q,extra.arm(q),.75)
 if(arms)for(const q of [-1,1])setArm(s,q,arms(q),1)
 // Shoulder to shoulder with an opponent: lean in and hold him off.
 if(abs(o.rub)>.03&&!w){
  const q=o.rub<0?-1:1,k=abs(o.rub)*clamp(speed/3)
  turn(s,1,.06*k,0,-q*.16*k);turn(s,2,0,-q*.12*k,-q*.12*k);turn(s,4,0,0,q*.18*k)
  setArm(s,q,[q*.62,-.12,-.95,-q*.2],.75*k)
 }
 if(abs(o.press)>.02&&!w)barge(s,o,hasBall,clamp(speed/3),clock,id)
 if(thrown!==undefined)throwing(s,thrown)
 if(signal>.01)setArm(s,1,[1.35+.1*sin(wave),-.45,-1.44+.15*sin(wave),-.12],signal)
 // On the ball without moving: a sole on top of it, eyes on the game.
 const gx=((ball.x-p.x)*c-(ball.z-p.z)*n)/size[0],gz=((ball.x-p.x)*n+(ball.z-p.z)*c)/size[2]
 o.held=hasBall&&!joy&&!v.dead&&!p.grip&&rest>.9&&!p.act&&gz>.2&&hypot(gx,gz)<.68&&ball.y<.3?(o.held||0)+dt:0
 o.sole=jump?0:clamp((o.sole||0)+(o.held>.45?dt/.3:-dt/.14))
 if(o.sole>0){
  const q=o.soleOf=o.sole<=dt/.3+1e-6||!o.soleOf?(gx>=0?1:-1):o.soleOf,k=ease(o.sole),i=q<0?8:14
  solve(s);limb(s,i,foot.copy(P[i+2]).lerp(hold.set(gx,.31+.05*sin(PI*k),gz-.09),k),[0,0,1]);turn(s,i+2,.16*k,0,0)
  o.lifted=k>.1?q:0
 }else o.lifted=0
 // A foot comes up to meet the ball just before it arrives.
 o.meets=jump?0:mix(o.meets||0,ease(meets*1.6)*clamp((5-speed)/2.5),1-exp(-dt*(meets?22:9)))
 if(meets&&o.meets<.3)o.meetFoot=(ball.x-p.x)*c-(ball.z-p.z)*n>0?1:-1
 if(o.meets>.01&&!windup&&(!w||o.act.k===TRAP)){
  const q=w?o.act.s:o.meetFoot||1,k=o.meets*(1-w*.5)
  solve(s)
  limb(s,q<0?8:14,foot.copy(P[q<0?10:16]).lerp(hold.set(q*.1,clamp(ball.y,.17,.7),.36),k),[0,0,1]);turn(s,q<0?10:16,-.2*k,q*.7*k,0)
  turn(s,1,.05*k,0,q*.05*k)
  for(const e of [-1,1])setArm(s,e,[e*(e===q?.45:.75),e===q?-.25:.2,-.6,0],.6*k)
 }
 let grip=false
 if(w>0){
  const act=o.act
  if(act.k===TRAP){
   // Meet the ball with the inside of a foot and give with it.
   solve(s);const q=act.s,i=q<0?8:14,m=sin(PI*clamp(act.t/lasts[TRAP]))
   limb(s,i,foot.copy(P[i+2]).lerp(hold.set(q*.1,.17,.34),w*m),[0,0,1]);turn(s,i+2,-.2*m*w,q*.7*m*w,0)
   // Yield through hip and shoulder as the foot cushions the pass.
   s.root[1]-=.045*w*m
   turn(s,1,.065*w*m,-q*.10*w*m,-q*.035*w*m)
   turn(s,2,-.025*w*m,q*.04*w*m,0)
  }else if(act.k===WALL){
   crouch(s,.03*w,0,.14*w);turn(s,4,.12*w,0,0);guarded(s,w)
  }else if(act.k===ARMS){
   folded(lend,s,act,w,clock,id)
  }else if(act.k===CUP){
   grip=honour(lend,s,act,w,clock,id)
  }else if(act.k===REGRET){
   // Legs keep walking underneath. Whoever sprints has other worries.
   feelings(s,act,w*(act.h>2?1:clamp((5-speed)/2)),clock)
  }else{
   actPose(act,clock,B)
   // A pass is the same swing as a shot with quieter arms. On the run the
   // trunk keeps going as well.
   if(act.k===PASS){copy(A,s);blend(s,B,w);blend(s,A,.6*clamp(speed/3),0,5);blend(s,A,.55,5,8);blend(s,A,.55,11,14)}
   else blend(s,B,w)
   if(act.k===HEADER&&act.h)guarded(s,w)
   else if(act.k===HEADER){
    // Arch the back on the way up, then whip through the ball.
    const u=act.t-.34,whip=(p.slot?w:.25*w)*(u<0?-.42*ease(1+u/.2):mix(-.42,.62,ease(u/.09))*(1-ease((u-.12)/.25)))
    turn(s,1,whip*.55,0,0);turn(s,2,whip*.55,0,0);turn(s,4,whip*.45,0,0)
    for(const q of [-1,1])setArm(s,q,[q*(.75-whip*.3),-.1+whip*.5,-1.0,-q*.15],.8*w)
   }
  }
 }
 // Waiting to take a free kick or a corner.
 o.calm=jump?0:mix(o.calm||0,ready?.h&&!w?1:0,1-exp(-dt*7))
 if(ready?.h)o.pose=ready
 if(o.calm>.01&&!w){
  if(o.pose.h==='hips')feelings(s,{t:0,h:1},o.calm,clock)
  else{
   // One arm up: here it comes.
   const up=o.calm*ease((o.pose.t-.15)/.35)
   hands(s,q=>[q*.24,.62,.02],q=>[q,-.2,.2],up,2,[1])
  }
 }
 let closed=false
 if(joy&&isParty(joy.style)&&!w)closed=stunt(lend,s,joy,clock)
 else if(joy&&!w){
  const k=ease(joy.t/.3)
  rejoice(s,joy.style,joy.t,k,k*clamp(1.3-speed/1.6))
 }
 // Who pumps a fist has it closed. See fist.js.
 s.fist=closed==='heart'?closed:closed||grip||w>.4&&fisted(o.act)||joy?.style===1&&joy.t>.12||w>.4&&o.act.k===REGRET&&o.act.h===4
 // Reach for the ball with the tackling foot.
 const [bx,bz]=[ball.x-p.x,ball.z-p.z],lx=(bx*c-bz*n)/size[0],lz=(bx*n+bz*c)/size[2]
 solve(s)
 if(w>0&&(o.act.k===TACKLE||o.act.k===SLIDE)){
  const slide=o.act.k===SLIDE,q=o.act.s,m=clipOf[o.act.k].c.mark,i=q<0?8:14
  const d=hypot(lx,lz),win=ease((o.act.t-m+.13)/.1)*(1-ease((o.act.t-m-(slide?.3:.12))/.12))
  const fit=win*w*(ball.y<.6?1:0)*ease((1.75-d)/.4)*ease((lz-.2)/.25)
  if(fit>.01){
   const r=clamp(d-.15,.5,slide?.92:1.06)/d
   limb(s,i,foot.set(lx*r,.1,lz*r).lerp(P[i+2],1-fit),[0,0,1])
  }
 }
 if(strike&&w>0)meet(s,strike,p,size,c,n,w)
 const taps=hasBall&&!p.grip&&!w&&!extraKey&&!jump&&!joy&&!windup&&!p.preview&&!(o.sole>0)
 if(!taps)o.due=o.touch=null
 if(taps||o.tapped>0)tap(s,p,o,jump?0:taps?speed:-1,dt,lx,ball.y,lz)
 if(jump)o.tapped=0
 // Eyes on the ball. Not while rolling over the grass.
 if(o.act?.k===ARMS)gazing(lend,s,o.act,id)
 const gaze=p.preview||joy||o.act?.k===ARMS||o.act?.k===CUP?0:free*(1-.45*clamp(speed/8))+w*(o.act&&(o.act.k===DIVE||o.act.k===TRIP||o.act.k===SLIDE||o.act.k===KNEES)?0:o.act?.k===REGRET?.12:.25)
 if(gaze>.02){
  const aware=ease((o.sole||0))*(hasBall?1:0),own=p.grip||thrown!==undefined&&thrown<1,yaw=own?0:aware>.5?.75*sin(clock*1.15+id):clamp(atan2(lx,lz),-1.15,1.15)*(abs(atan2(lx,lz))>2.5?0:1),far=hypot(lx,lz),pitch=own||aware>.5?.08:clamp(atan2(1.6-ball.y,max(1.6,far)),-.5,.6)
  o.look=jump?yaw:mix(o.look??yaw,yaw,1-exp(-dt*7));o.nod=jump?pitch:mix(o.nod??pitch,pitch,1-exp(-dt*7))
  const rel=clamp(o.look-(m.at<0?o.yaw*.1:0),-1.1,1.1)*gaze*.8
  turn(s,3,o.nod*.16*gaze,rel*.42,0);turn(s,4,o.nod*.26*gaze+(extra.headTilt||0)*.6,rel*.5,0)
 }
 if(!p.slot&&!p.preview&&!joy){
  if(coming)coming={...coming,y:coming.y/size[1],x:(coming.x*c-coming.z*n)/size[0],z:(coming.x*n+coming.z*c)/size[2]}
  gloves(lend,s,o,{grip:p.grip,coming,act:o.act,w,speed,dt,clock,jump})
 }
 if(abs(otherWeight-(o.planned||0))>.4&&!jump)start(o)
 o.planned=otherWeight
 if(otherWeight>0)blend(s,other,otherWeight)
 // Ease over a sudden change of movement.
 if(jump)o.mixing=0
 // A leg on its way to the ball may be quick: holding it back only makes it jump later.
 else if(!(strike&&w>0&&strike.t>-.075&&strike.t<.02)&&!(m.gap>0&&!w)&&sudden(s,o.goal,dt))start(o)
 same(s.q,o.goal.q);copy(o.goal,s)
 if(o.fresh){same(o.was.q,s.q);o.fresh=false}
 // Over by the time a boot has to be at the ball.
 if(o.mixing>0){o.mixing=max(0,o.mixing-(strike&&strike.t<0?max(dt/.13,o.mixing*dt/max(dt,-strike.t)):dt/.13));settle(s,o.was,ease(o.mixing))}
 if(!jump&&(m.gap>0||o.tapped>0)&&!(strike&&w>.3))bendable(s,o.last,dt)
 plant(s,o,p,dt,size,c,n,jump||still)
 // While the legs change over, no knee may swing out to the side.
 knees(s,rest*(joy?0:1),w||joy?1.7:.8)
 copy(o.last,s)
 return s
}
// Two players leaning on each other at a run. The hips go in and the feet stay
// out, the near shoulder drops into the other one, the far arm keeps the
// balance. Who is losing it gets bent away and pushes back from there. One has
// the near arm across the other's chest, the other one has it tucked in behind,
// so that they never go through each other.
function barge(s,o,hasBall,fast,clock,id){
 const q=o.press<0?-1:1,k=abs(o.press)*fast,f=clamp((o.force-.2)/.8),beat=.5+.5*sin(clock*15+(hasBall?0:.6)),give=(1-f)*(1-f)
 // Bodies meet with every step.
 const into=(.07+.07*f+.02*beat*f-.12*give)*k
 crouch(s,(.05+.035*f)*k,0,(.1+.1*f)*k,q*into)
 const roll=(.3+.2*f+.06*beat-.62*give)*k
 turn(s,1,0,-q*(.1+.12*f)*k,-q*roll*.45);turn(s,2,.05*k,-q*(.06+.1*f)*k,-q*roll*.55)
 // Eyes level, on the way ahead.
 turn(s,4,-.06*k,q*(.12+.12*f)*k,q*roll*.8)
 if(hasBall)setArm(s,q,[q*.72,-.42,-1.2,-q*.1],.9*k)
 else setArm(s,q,[q*.34,.8,-1.0,0],.9*k)
 setArm(s,-q,[-q*(1.05+.35*give+.12*beat),.15,-.55,0],(.75+.2*give)*k)
}
// The boot goes through the ball and on in the direction of the kick, also
// when that is not where the body faces. A pass is played with the inside.
const ankleTo=new T.Vector3(),line=new T.Vector3()
function meet(s,{t,x,y,z,way,side,pass},p,size,c,n,w){
 const k=w*ease((t+.1)/.09)*(1-ease((t-.03)/(pass?.13:.16)))
 if(k<.01)return
 const i=side<0?8:14,X=x-p.x,Z=z-p.z,rel=near(p.ang,way)
 line.set(sin(rel),0,cos(rel))
 ankleTo.set((X*c-Z*n)/size[0],clamp(y-.09,.12,.95),(X*n+Z*c)/size[2])
 // The ankle, behind the ball before contact and past it afterwards.
 const after=max(0,t),behind=pass?.13:.19,travel=t<0?t*5.5:min(.55,after*(pass?5:7))
 ankleTo.addScaledVector(line,travel-behind)
 ankleTo.y+=(pass?.0:.02)+(t<0?1.6*-t:after*(pass?.8:2.2))
 // The hips go with the ball, for a longer reach.
 crouch(s,.045*k,.07*k,.04*k)
 solve(s)
 limb(s,i,foot.copy(P[i+2]).lerp(ankleTo,k),[0,0,1])
 turn(s,i+2,pass?-.12*k:.3*k*(1-ease(after/.1)),clamp(rel+side*(pass?.95:.12),-1.15,1.15)*min(k,w*ease((t+.115)/.14)),0)
 // Hips and shoulders open towards the target.
 turn(s,1,0,clamp(rel,-.7,.7)*.3*k,0);turn(s,2,0,clamp(rel,-.7,.7)*.25*k,0)
}
// Running with the ball: a touch comes as the front foot reaches its furthest,
// at the same point of the stride at which match.js plays the ball on. The boot
// goes to where the ball really is, toes down, pushes it and lands. `p.tap`
// names the half turn and the foot of the next touch. Replays don't know it,
// there every step takes the ball that is within reach.
const played=2.647,quickest=8
function tap(s,p,o,speed,dt,x,y,z){
 // Off the ball or into a kick: only the way back.
 const due=speed>0?p.tap:null,since=half=>(p.phase-played-half*PI)/(stepping(speed)||1),which=half=>half%2?1:-1
 const last=o.touch;if(last)last.t+=dt
 // The one before stays until the boot is through with it.
 // On a sharp turn the ball is taken at once, whatever the stride does.
 if(due?.now&&(!o.due?.now||due.half!==o.due.half))o.touch={t:0,side:due.now,late:1}
 else if(o.due&&due&&due.half!==o.due.half)o.touch={t:max(0,since(o.due.half)),side:o.due.side}
 o.due=due?{...due}:null
 const nearest=Math.round((p.phase-played)/PI)
 let t=due?since(due.half):since(nearest),side=due?due.side:which(nearest)
 if(o.touch&&(o.touch.t>(o.touch.late?.16:.1)||!due))o.touch=null
 if(o.touch&&t<-.06){t=o.touch.t;side=o.touch.side;if(o.touch.late)t=max(0,t-.06)}
 // Only a foot on that side reaches out for a ball beside the run.
 const wide=o.touch?.late&&side*x>0
 const k=ease(speed-.8)*ease(1+(t<0?t/.11:-t/.09))*ease((1.02-z)/.2)*ease((z-(wide?.05:.2))/.15)*ease(((wide?.68:.42)-abs(x))/.15)*ease((.5-y)/.2)
 // A boot on its way finishes what it began, also when a kick interrupts it.
 const before=o.tapped||0,same=side===o.tapSide
 if(k>=before||same&&speed>0){if(same||before<.05){o.tapSide=side;o.tapped=min(k,before+dt/.06);foot.set(x-side*.02,.125,z-.27+max(0,t)*.8);
  // The ball changes its way at a touch, the boot can't do that at once.
  if(!o.tapAt||before<.05)(o.tapAt??=new T.Vector3()).copy(foot);else{const gap=o.tapAt.distanceTo(foot);o.tapAt.lerp(foot,min(1,dt*quickest/(gap||1)))}}else o.tapped=max(0,before-dt/.1)}
 else o.tapped=max(0,before-dt/.1)
 const w=o.tapped,q=o.tapSide
 if(w<.01)return
 const i=q<0?8:14
 solve(s)
 // Behind the ball with the laces, and a little through it afterwards.
 limb(s,i,foot.copy(P[i+2]).lerp(o.tapAt,w),[0,0,1]);turn(s,i+2,.3*w,-q*.1*w,0)
 s.feet&=q<0?2:1
}
// Close to a straight leg, a small change of reach is a large one of the knee.
// Between two recorded steps the foot rather comes a little late.
function bendable(s,last,dt){
 const most=max(.3,31*dt)
 solve(s)
 for(const a of [8,14]){
  const l1=REST[a+1].length(),l2=REST[a+2].length(),b=(a+1)*4
  const d=foot.copy(P[a+2]).sub(P[a]).length(),now=PI-Math.acos(clamp((l1*l1+l2*l2-d*d)/(2*l1*l2),-1,1)),before=2*Math.acos(min(1,abs(last.q[b+3])))
  if(abs(now-before)<=most)continue
  const bend=now>before?before+most:before-most
  limb(s,a,foot.multiplyScalar(sqrt(l1*l1+l2*l2+2*l1*l2*cos(bend))/d).add(P[a]),[0,0,1])
 }
}
// No joint of a real body turns this far between two frames.
function sudden(s,last,dt){
 const least=cos(min(1.2,max(.62,dt*37))/2)
 for(let i=0;i<N*4;i+=4){const a=s.q,b=last.q;if(abs(a[i]*b[i]+a[i+1]*b[i+1]+a[i+2]*b[i+2]+a[i+3]*b[i+3])<least)return true}
 return false
}
// Like blend(), but a joint half a turn away keeps going round the way it
// began, because the signs of both poses stay the same meanwhile.
function same(a,b){
 for(let i=0;i<N*4;i+=4)if(a[i]*b[i]+a[i+1]*b[i+1]+a[i+2]*b[i+2]+a[i+3]*b[i+3]<0)for(let j=i;j<i+4;j++)a[j]=-a[j]
}
function settle(s,was,k){
 for(let i=0;i<N*4;i+=4){
  let l=0
  for(let j=i;j<i+4;j++){s.q[j]+=(was.q[j]-s.q[j])*k;l+=s.q[j]**2}
  l=sqrt(l)||1;for(let j=i;j<i+4;j++)s.q[j]/=l
 }
 for(let a=0;a<3;a++)s.root[a]=mix(s.root[a],was.root[a],k)
 if(k>.5)s.feet=was.feet
}
function start(o){copy(o.was,o.last);o.mixing=1;o.fresh=true}

// A foot that carries weight stays where it came down. Small errors between
// the stride and the ground covered go into the leg instead of into a slide.
function plant(s,o,p,dt,size,c,n,jump){
 solve(s)
 // Outside a tackle or a kick the feet land where they should, within a stride.
 const steps=!o.w,far=steps?.36:.27
 for(const i of [0,1]){
  const side=i?1:-1,j=i?14:8,e=j+2,f=o.steps[i],P2=P[e]
  const wx=p.x+(P2.x*c*size[0]+P2.z*n*size[2]),wz=p.z+(-P2.x*n*size[0]+P2.z*c*size[2])
  const down=o.lifted!==side&&!!(s.feet&(side<0?1:2))&&P2.y<.2
  f.rest=max(0,f.rest-dt)
  if(jump||p.preview){f.on=false;f.ox=f.oz=0;f.rest=0}
  else if(down&&!f.rest){
   if(!f.on){f.on=true;f.x=wx+f.ox;f.z=wz+f.oz}
   f.ox=f.x-wx;f.oz=f.z-wz
   const d=hypot(f.ox,f.oz)
   // Out of reach: take a small step to where the foot belongs.
   // Standing still, a foot left behind is brought back under the body.
   const other=o.steps[1-i],stray=d>.07&&!other.rest&&hypot(p.vx,p.vz)<.3&&d>=hypot(other.ox,other.oz)
   if(d>far||stray){f.on=false;f.rest=.16;if(d>far){f.ox*=far/d;f.oz*=far/d}}
  }else f.on=false
  if(!f.on){const k=exp(-dt*16);f.ox*=k;f.oz*=k}
  const lx=(f.ox*c-f.oz*n)/size[0],lz=(f.ox*n+f.oz*c)/size[2]
  foot.copy(P2);foot.x+=lx;foot.z+=lz
  if(f.rest&&(steps||hypot(p.vx,p.vz)<2))foot.y+=.07*sin(PI*f.rest/.16)
  // Never let a boot sink into the grass.
  const toe=hold.set(0,-.062,.16).applyQuaternion(G[e]).y+foot.y,heel=hold.set(0,-.066,-.06).applyQuaternion(G[e]).y+foot.y
  foot.y+=max(0,-toe,-heel)
  if(foot.distanceToSquared(P2)>1e-6)limb(s,j,foot,[0,0,1])
 }
}
// A knee is a hinge. It bends over its own foot and may fall outwards, but
// never towards the other knee. The recorded people had other hip and knee axes
// than our bodies, which left thighs turned inwards.
const hinge=new T.Vector3(),shaft=new T.Vector3(),bends=new T.Vector3(),fore=new T.Vector3(),basis=new T.Matrix4()
const toesOut=.05,inside=.02
function bone(s,i,from,to){
 // The bone hangs along -y, its front is z.
 vb.copy(from).sub(to).normalize();va.copy(hinge).addScaledVector(vb,-hinge.dot(vb)).normalize()
 store(s,i,G[i].setFromRotationMatrix(basis.makeBasis(va,vb,vc.crossVectors(va,vb))))
}
const was1=new T.Quaternion(),was2=new T.Quaternion()
function knees(s,rest,wide=1.7){
 solve(s)
 for(const q of [-1,1]){
  const a=q<0?8:14,H=P[a],K=P[a+1],F=P[a+2]
  shaft.copy(F).sub(H);const length=shaft.length();shaft.divideScalar(length)
  // Halfway between the hips and the foot, a little to the outside.
  hinge.set(1,0,0).applyQuaternion(G[a+2]);va.set(1,0,0).applyQuaternion(G[0])
  const with_=clamp(hinge.dot(va)*1.5-.2)
  hinge.multiplyScalar(with_).add(va).addScaledVector(vb.set(0,0,1).applyQuaternion(G[0]),-q*toesOut*2)
  hinge.addScaledVector(shaft,-hinge.dot(shaft))
  const firm=hinge.length()
  if(firm<.25)continue
  hinge.divideScalar(firm);fore.crossVectors(shaft,hinge)
  // Where the knee is now, as an angle around the leg. Positive is outwards.
  bends.copy(K).sub(H);const along=bends.dot(shaft);bends.addScaledVector(shaft,-along)
  const out=bends.length(),at=out>.004?atan2(bends.dot(hinge)*q,bends.dot(fore)):0
  const straight=ease((.09-out)/.07),right=mix(max(at>wide?(PI-at)*wide/(PI-wide):at,-inside),0,straight)
  K.copy(H).addScaledVector(shaft,along).addScaledVector(fore,out*cos(right)).addScaledVector(hinge,out*sin(right)*q)
  // Thigh, kneecap and shin face the way the knee bends.
  hinge.multiplyScalar(cos(right)).addScaledVector(fore,-q*sin(right))
  qb.copy(G[a+2])
  const keep=foot.set(qb.x,qb.y,qb.z),w=qb.w
  // The less the hinge can be trusted, with a leg far out to the side, the
  // more thigh and shin stay as they were.
  const trust=wide>1?1:ease((firm-.25)/.3);was1.copy(G[a]);was2.copy(G[a+1])
  bone(s,a,H,K);bone(s,a+1,K,F)
  if(trust<1){
   G[a].slerp(was1,1-trust);store(s,a,G[a])
   K.copy(REST[a+1]).applyQuaternion(G[a]).add(H)
   G[a+1].slerp(was2,1-trust)
   va.copy(REST[a+2]).applyQuaternion(G[a+1]).normalize();vb.copy(F).sub(K).normalize()
   G[a+1].premultiply(qa.setFromUnitVectors(va,vb));store(s,a+1,G[a+1])
  }
  G[a+2].set(keep.x,keep.y,keep.z,w)
  // Whoever stands has the whole sole on the grass.
  if(rest>0&&s.feet&(q<0?1:2)&&F.y<.13){
   va.set(1,0,0).applyQuaternion(G[a+2]).setY(0).normalize();vb.set(0,1,0)
   G[a+2].slerp(qb.setFromRotationMatrix(basis.makeBasis(va,vb,vc.crossVectors(va,vb))),rest)
  }
  store(s,a+2,G[a+2])
 }
}
// Middle of the two palms, for the ball in a goalkeeper's hands. Uses the
// joints of the last solve(), so call it straight after perform().
export function palms(s,out,of=[7,13]){
 solve(s);out.set(0,0,0)
 for(const i of of)out.addScaledVector(hold.set(0,-.085,.02).applyQuaternion(G[i]).add(P[i]),1/of.length)
 return out
}
export function readBones(bones,out,hip,shift){bones.forEach((b,i)=>b.quaternion.toArray(out.q,i*4));out.root[0]=shift;out.root[1]=hip;out.root[2]=0;out.feet=0;return out}
export function writeBones(bones,s){for(let i=0;i<N;i++)bones[i].quaternion.fromArray(s.q,i*4)}
export const emptyPose=blank
