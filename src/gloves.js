import {Vector3,Quaternion} from 'three'
import {HEADER,PUNCH,DIVE,contact} from './acts.js'
// A goalkeeper's hands and what the body does for them: set when a ball is on
// its way, down behind a low one, arms up to a high one, fists in a crowd, and
// the ball gathered to the chest afterwards. acting.js lends its tools.
const {sin,cos,exp,hypot,min,max,abs,PI}=Math
const clamp=(v,a=0,b=1)=>max(a,min(b,v)),mix=(a,b,k)=>a+(b-a)*k
const ease=t=>{t=clamp(t);return t*t*(3-2*t)}
const qa=new Quaternion(),qb=new Quaternion(),keep=new Float32Array(12)
const goal=new Vector3(),out=new Vector3(),spot=new Vector3(),home=new Vector3(),side=new Vector3(),foot=new Vector3(),forward=[0,0,1]
// An arm on its way to a point turns in its joints, as a real one does. Led
// there in a straight line, the hand would pass through the face.
function swing(arm,s,q,point,way,k,pitch){
 const j=(q<0?5:11)*4
 keep.set(s.q.subarray(j,j+12))
 arm(s,q,point,way,1,pitch)
 if(k>=1)return
 for(let i=0;i<12;i+=4)qa.fromArray(keep,i).slerp(qb.fromArray(s.q,j+i),k).toArray(s.q,j+i)
}
// Where a loose ball will be when it is closest to somebody: seconds from now
// and the place. Null when it goes away or passes well out of reach.
export function arrival(p,ball,v,within=1.2){
 const vx=v.x-(p.vx||0),vz=v.z-(p.vz||0),speed=vx*vx+vz*vz
 if(speed<9)return null
 const t=((p.x-ball.x)*vx+(p.z-ball.z)*vz)/speed
 if(t<-.03||t>within)return null
 const u=max(0,t),miss=hypot(ball.x+vx*u-p.x,ball.z+vz*u-p.z)
 if(miss>1.5)return null
 let y=ball.y+v.y*u-4.905*u*u
 if(y<.12)y=.12+min(.5,(.12-y)*.35)
 // How far off he would be without another step.
 const gap=abs((ball.x-p.x)*v.z-(ball.z-p.z)*v.x)/hypot(v.x,v.z)
 return {t:u,gap,x:ball.x+vx*u-p.x,y,z:ball.z+vz*u-p.z}
}

const fresh=()=>({hands:0,set:0,down:0,since:9,low:0,knee:1,kind:-1,leap:1,t:0,held:false,spot:new Vector3(0,1.1,.4),from:new Vector3()})
// `coming` is an arrival() with x and z already turned into the body's frame.
export function gloves({solve,limb,turn,arm,crouch,P,G,setArm},s,o,{grip,coming,act,w,speed,dt,clock,jump}){
 const g=jump||!o.gloves?o.gloves=fresh():o.gloves
 const kind=w>0?act.k:-1,diving=kind===DIVE&&act.t<1.05,fists=kind===PUNCH,up=kind===HEADER
 const soon=coming&&!grip?coming.t:9
 if(grip&&!g.held){g.since=jump?9:0;g.from.copy(g.spot);g.low=clamp((.95-g.spot.y)/.4)}
 else if(grip)g.since+=dt
 g.held=!!grip

 // Weight on the toes and hands in front as soon as the shot is on its way.
 g.set+=((coming&&!grip&&!w?ease((1.3-soon)/.35):0)-g.set)*(1-exp(-dt*11))
 if(g.set>.01){
  crouch(s,.075*g.set,.03*g.set,.2*g.set)
  for(const q of [-1,1])setArm(s,q,[q*.5,-.42,-1.1,0],.85*g.set)
 }
 // Up for a cross: off one leg, the other knee raised, which also keeps
 // others away.
 if(up||fists){
  // Only as high as the ball asks for.
  if(g.kind!==kind||act.t<g.t)g.leap=coming?clamp((coming.y-2.05)/.5,.12,1):1
  g.t=act.t
  const off=s.root[1]-.9
  if(off>0)s.root[1]-=off*(1-g.leap)*w
  const air=w*ease((act.t-.12)/.16)*(1-ease((act.t-.44)/.18)),q=act.s,i=q<0?8:14
  if(air>.01){
   solve(s)
   limb(s,i,foot.copy(P[i]).add(out.set(q*.03,-.42,.2)).lerp(P[i+2],1-air),forward)
   turn(s,i+2,.45*air,0,0)
  }
 }
 g.kind=kind
 // One knee to the grass behind a low ball, the trunk over it.
 const y=coming?coming.y:g.spot.y
 // Not for one he will have to dive for.
 const near=coming?1-ease((coming.gap-.4)/.35):1
 const low=clamp((.95-y)/.45),calm=clamp((4.2-speed)/2)
 const stay=grip&&!w?g.low*calm*(1-ease((g.since-.34)/.5)):0
 const want=w?0:grip?stay:low*calm*near*ease((.42-soon)/.3)
 g.down+=(want-g.down)*(1-exp(-dt*(grip?16:20)))
 if(g.down>.01){
  const k=g.down
  if(coming&&k<.3)g.knee=coming.x>0?-1:1
  crouch(s,.36*k,-.02*k,.95*k)
  const i=g.knee<0?8:14
  solve(s)
  // The knee points down and a little inwards, so nothing slips through.
  limb(s,i,foot.set(g.knee*.17,.2,P[i].z-.34).lerp(P[i+2],1-k),forward)
  turn(s,i+2,.75*k,0,0)
  s.feet&=g.knee<0?~1:~2
  turn(s,4,-.3*k,0,0)
 }

 // Where the hands belong.
 const reach=diving||fists?0:grip?1:coming?mix(ease((.46-soon)/.27),ease((.27-soon)/.15),clamp((coming.y-1.7)/.35))*(w?1:near):0
 g.hands+=(reach-g.hands)*(jump?1:1-exp(-dt*(diving||fists?22:grip?30:reach>g.hands?26:7)))
 solve(s)
 home.set(0,-.05+.008*sin(clock*3),.245).applyQuaternion(G[2]).add(P[2])
 if(coming&&!grip)spot.set(clamp(coming.x,-.62,.62),clamp(coming.y,.15,2.75),clamp(coming.z+.42,.3,.56))
 else spot.copy(g.spot)
 if(grip){
  // Give with the ball, then bring it in on a curve, never through the face.
  const k=ease((g.since-.05)/(g.from.y>1.7?.46:.3))
  spot.copy(g.from).lerp(home,k);spot.z+=.2*sin(PI*k)*clamp((g.from.y-1.2)/.6)
  g.spot.copy(spot)
 }else g.spot.lerp(spot,g.hands<.05?1:1-exp(-dt*30))
 if(g.hands>.01){
  // Fingers to the sky for a high ball, to the grass for a low one.
  const h=g.spot.y-P[2].y,pitch=-1.95-.75*clamp((h-.05)/.35)+1.45*clamp((-.2-h)/.35)*(grip?1-ease((g.since-.1)/.25):1)
  const hug=grip?ease((g.since-.15)/.25):0
  for(const q of [-1,1]){
   goal.copy(g.spot);goal.x+=q*mix(.118,.112,hug);goal.y-=.03;goal.z-=.07
   swing(arm,s,q,goal,out.set(q*mix(.62,.85,hug),-.8,-.3),g.hands,pitch)
  }
 }
 if(fists)punch({solve,arm,turn,P,G},s,act,w,coming,g)
 // A ball held at full stretch has a hand on either side.
 if(diving&&grip&&kind===DIVE){
  solve(s);goal.copy(P[7]).add(P[13]).multiplyScalar(.5)
  side.copy(P[13]).sub(P[7]);const d=side.length()||1
  side.multiplyScalar(.115/d);const mid=home.copy(goal)
  for(const q of [-1,1])limb(s,q<0?5:11,foot.copy(mid).addScaledVector(side,q),forward)
 }
}
// Fists at the chin, then straight through the ball. h: with one fist, for a
// ball off to the side of `s`.
function punch({solve,arm,turn,P,G},s,act,w,coming,g){
 const t=act.t-contact,hit=ease((t+.22)/.18),back=ease((t-.06)/.25)
 if(coming&&t<.02)g.spot.set(clamp(coming.x,-.5,.5),clamp(coming.y,1.6,2.9),clamp(coming.z+.4,.25,.6))
 const load=w*ease(act.t/.13),snap=hit*(1-back)
 turn(s,1,(-.16*(1-hit)+.2*snap)*load,0,0);turn(s,2,(-.12*(1-hit)+.16*snap)*load,act.h?act.s*-.3*snap*load:0,0)
 solve(s)
 for(const q of [-1,1]){
  const works=!act.h||q===act.s
  home.set(q*(works?.075:.3),works?.13:.02,works?.23:.2).applyQuaternion(G[2]).add(P[2])
  swing(arm,s,q,home,out.set(q*.8,-.75,-.1),load,works?-2.2:-1.9)
  if(!works)continue
  // On through the ball, up and forward.
  goal.copy(g.spot);goal.x+=act.h?0:q*.06
  goal.z+=-.1+.3*ease((t+.08)/.1);goal.y+=-.09+.07*ease((t+.06)/.1)
  solve(s)
  swing(arm,s,q,goal,out.set(q*.8,-.75,-.1),snap*w,-2.35)
 }
}
export const fisted=act=>act?.k===PUNCH&&act.t<contact+.36
