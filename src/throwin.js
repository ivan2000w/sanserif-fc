import {spin,aim} from './flight.js'
import {looks} from './looks.js'
import {clearCalls} from './support.js'
import {strength} from './power.js'

const clamp=(n,a,b)=>Math.min(b,Math.max(a,n))
const distance=(p,q)=>Math.hypot(p.x-q.x,p.z-q.z)
const human=(m,p)=>m.humans?m.own(p):p===m.active
const ease=t=>t*t*(3-2*t)
export const ballRadius=.11

// Swept crossing, including a diagonal ball crossing two lines in one tick.
export function crossing(x,z,b,y=b.y){
 const end=52.5+ballRadius,touch=34+ballRadius
 const fraction=(a,v,limit)=>Math.abs(v)<=limit?Infinity:
  Math.abs(a)>=limit?0:clamp((Math.sign(v)*limit-a)/(v-a),0,1)
 const tx=fraction(x,b.x,end),tz=fraction(z,b.z,touch)
 if(tx===Infinity&&tz===Infinity)return null
 if(tz<tx)return {touch:true,f:tz,x:clamp(x+(b.x-x)*tz,-52.5,52.5),z:Math.sign(b.z)*34}
 return {touch:false,f:tx,x:Math.sign(b.x)*52.5,z:z+(b.z-z)*tx,y:y===undefined?undefined:y+(b.y-y)*tx}
}

// Shared by the ball and the arm solver. Phase 0 is the ready position,
// 1 is release, 2 is the end of the follow-through.
export function grip(t){
 const pull=ease(Math.min(1,t/.38)),push=ease(clamp((t-.38)/.62,0,1))
 const down=ease(clamp(t-1,0,1))
 return {y:1.967-.075*pull+.004*push+.128*Math.sin(push*Math.PI)-.54*down,
  z:-.085-.158*pull+.597*push+.183*down}
}
function hold(m,p){
 const point=grip(p.throwPhase),look=p.tale||looks[p.id]
 const z=point.z*(.986+.61*(look.width-1))
 Object.assign(m.b,{x:p.x+Math.sin(p.ang)*z,z:p.z+Math.cos(p.ang)*z,y:point.y*look.height,vx:0,vy:0,vz:0})
}
function keepClear(p,r){
 // Slide along the clearance circle. Snapping straight infield can move
 // a defender running parallel to the line two metres in a single step.
 const radius=2.08,d=distance(p,r)
 if(d>=radius)return
 p.x=clamp(r.x+(p.x-r.x)*radius/(d||1),-52.38,52.38)
 const dx=p.x-r.x,dz=-Math.sign(r.z)*Math.sqrt(Math.max(0,radius**2-dx**2))
 p.z=clamp(r.z+dz,-33.94,33.94)
 const inward=Math.min(0,(p.vx*dx+p.vz*dz)/radius**2)
 p.vx-=inward*dx;p.vz-=inward*dz
}
// Break away from close marking without moving either player by hand.
// Keep a short check and a longer run, even beside the corner flag.
function planRuns(m,r){
 const side=r.p.side,dir=m.dir(side),inside=-Math.sign(r.z)
 const defenders=m.teams[1-side].filter(q=>!q.off)
 const available=defenders.filter(q=>q.slot&&!human(m,q))
 for(const option of r.options){
  const {mate,x,z}=option,long=mate.call===2
  let best=-Infinity
  for(const [along,depth] of [[0,0],[0,3],[0,-3],[-3,1],[3,1],[-2,-2],[2,-2]]){
   const spot={x:x+along*dir,z:z+depth*inside},reach=distance(r,spot)
   if(Math.abs(spot.x)>51||Math.abs(spot.z)>31||reach<(long?11:4)||reach>(long?19:10))continue
   if(r.options.some(q=>q!==option&&distance(q,spot)<5))continue
   const room=Math.min(4,...defenders.map(q=>distance(q,spot)))
   const score=room-.25*distance(spot,{x,z})-.14*distance(spot,mate)
   if(score>best){best=score;Object.assign(option,spot)}
  }
  // Give each nearby defender one job. Let a human already marking the
  // receiver keep it, and never pull a distant centre-back out to the line.
  if(defenders.some(q=>human(m,q)&&distance(q,mate)<2.4))continue
  const mark=available.sort((a,b)=>distance(a,mate)-distance(b,mate))[0]
  if(mark&&distance(mark,mate)<13)option.mark=available.shift()
 }
}
export function setThrow(m,p,x,z){
 const inward=-Math.sign(z),dir=m.dir(p.side)
 const r=m.throwIn={p,x,z,age:0,options:[],target:null}
 Object.assign(p,{x,z:z-inward*.21,ang:inward>0?0:Math.PI,throwPhase:0,windup:0})
 for(const q of m.p){
  Object.assign(q,{vx:0,vz:0,kick:0,dive:0,slide:0,block:0})
  if(q!==p){delete q.throwPhase;keepClear(q,r)}
 }
 // A check towards the ball and a run up the line. Near the corner,
 // bend the long run into the pitch instead of sending it past the flag.
 const options=m.teams[p.side].filter(q=>q.slot&&!q.off&&q!==p&&!human(m,q))
 const spots=[[-4,6],[15,5]]
 spots.forEach(([along,depth],i)=>{
  let X=x+dir*along,Z=z+inward*depth
  if(Math.abs(X)>50){X=x-dir*(i?7:along);Z=z+inward*(i?15:6)}
  X=clamp(X,-50,50)
  const dest={x:X,z:Z}
  const mate=options.sort((a,b)=>distance(a,dest)-distance(b,dest)).shift()
  if(!mate)return
  mate.call=i+1
  if(distance(mate,dest)>3){
   const scale=3/distance(mate,dest)
   mate.x=X+(mate.x-X)*scale;mate.z=Z+(mate.z-Z)*scale
  }
  r.options.push({mate,...dest})
 })
 planRuns(m,r)
 m.restartName='Touche';m.wait=true
 hold(m,p)
}
export function targetFor(m,aim,long){
 const {p}=m.throwIn
 const preferred=m.teams[p.side].find(q=>q.call===(long?2:1))
 const [x,z]=aim
 if(!x&&!z&&preferred)return preferred
 const score=q=>{
  const d=distance(p,q)
  return 38*((q.x-p.x)*x+(q.z-p.z)*z)/d-Math.abs(d-(long?17:7))*.91
 }
 const eligible=m.teams[p.side].filter(q=>q!==p&&distance(p,q)>=2&&distance(p,q)<=25&&Math.abs(q.z)<33)
 return eligible.sort((a,b)=>score(b)-score(a))[0]||preferred
}
export function beginThrow(m,key,aim,power){
 const r=m.throwIn
 if(!r||r.target||!['Space','KeyC','KeyV','KeyX'].includes(key))return
 r.power=strength(power)
 r.long=key!=='Space'||r.power>.73
 r.target=targetFor(m,aim,r.long)
 if(!r.target)return
 r.facing=r.p.ang
 const diff=Math.atan2(r.target.x-r.x,r.target.z-r.p.z)-r.facing
 r.turn=Math.atan2(Math.sin(diff),Math.cos(diff))
}
function release(m,r){
 const {p,target,power}=r,b=m.b
 const dx=target.x-b.x,dz=target.z-b.z,d=Math.hypot(dx,dz)||1
 const reach=Math.min(d, (r.long?17:9)+9*power)
 const land={x:b.x+dx*reach/d,z:b.z+dz*reach/d}
 const time=(.53+.057*reach)*(1.1-.23*power)
 spin(b,dx,dz,8)
 aim(b,{...land,y:.9},time)
 clearCalls(m)
 m.throwIn=null;m.wait=false;m.restartName='';m.last=p;m.owner=null;m.time=0;m.guard=0
 m.travel={kind:'throw',age:0,p,target,land}
 m.fx('pass')
 if(m.humans)m.assign()
 else if(!p.side)m.active=target
}
export function updateThrow(m,dt,move,run){
 const r=m.throwIn,{p}=r
 r.age+=dt
 for(const q of m.p){
  if(q===p)continue
  const h=human(m,q)
  if(h){
   const v=m.humans?h.move:move
   m.move(q,...v,(m.humans?h.run:run)?9.25:7.22,dt)
  }
  if(q.side!==p.side)keepClear(q,r)
 }
 for(const option of r.options){
  const {mate,x,z,mark}=option
  if(!human(m,mate))m.walk(mate,x,z,4.8,dt)
  if(mark&&!mark.off&&!human(m,mark)){
   // Arc around the receiver to get goal-side instead of cutting through.
   const from=Math.atan2(mark.z-mate.z,mark.x-mate.x)
   const turn=Math.atan2(-mate.z,m.dir(p.side)*52.5-mate.x)-from
   const a=from+clamp(Math.atan2(Math.sin(turn),Math.cos(turn)),-.8,.8)
   m.walk(mark,mate.x+1.9*Math.cos(a),mate.z+1.9*Math.sin(a),5.4,dt)
   keepClear(mark,r)
  }
 }
 // Online, nobody waits for ever for a friend who does not throw.
 if((human(m,p)?m.humans&&r.age>12:r.age>1.05)&&!r.target){
  const safe=q=>Math.min(...m.teams[1-p.side].map(foe=>distance(q.mate,foe)))
  const deep=r.options[1]&&safe(r.options[1])>safe(r.options[0])+1
  beginThrow(m,deep?'KeyC':'Space',[0,0],.52)
 }
 if(r.target){
  p.throwPhase=Math.min(1,p.throwPhase+dt/.36)
  p.ang=r.facing+r.turn*ease(Math.min(1,p.throwPhase/.64))
  hold(m,p)
  if(p.throwPhase>=1)release(m,r)
 }
}
export function recoverThrow(m,dt){
 for(const q of m.p)if(q.throwPhase>=1){
  q.throwPhase+=dt/.31
  if(q.throwPhase>=2)delete q.throwPhase
 }
}
