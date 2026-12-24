import {cadence} from './motion.js'
import {soloLead} from './celebrations.js'

// Who stands where in the bigger goal celebrations: the scorer jogs to an open
// spot, up to four team-mates join, and from `at` seconds on the act begins.
// Like group.js, everything follows from the frozen goal and the shared clock.
// The poses are in stunts.js.
export const [FLIP,ROBOT,BOWLING,FISHING,TRAIN,ROWING,CRADLE,SELFIE,LENS,SHIRT,FRIEND,BENCH,CLAP]=[6,7,8,9,10,11,12,13,15,16,17,18,19]
const {sin,cos,atan2,hypot,sqrt,min,max,abs,sign,exp,PI}=Math
const clamp=(v,a=0,b=1)=>max(a,min(b,v))
const smooth=x=>{x=clamp(x);return x*x*(3-2*x)}
const mix=(a,b,k)=>a+(b-a)*k
const turn=(a,b,k)=>a+atan2(sin(b-a),cos(b-a))*k

// When the ball leaves the bowler's hand, how fast it rolls, where the pins are.
export const release=1.02,roll=7.4,pins=[[0,5],[-.62,5.75],[.62,5.75],[0,6.5]]
// How the fish is dragged in: seconds after the act began, in pulls.
export const hooked=.75,landed=3.1
const reel=t=>{const u=clamp((t-hooked)/(landed-hooked))*4,n=Math.floor(u);return min(1,(n+smooth((u-n)*1.6))/4)}

// Metres in front of the scorer and to the left, and the way they face.
const beside=(gap,back=0)=>i=>({x:[-1,1,-2,2][i]*gap,z:-back*abs([-1,1,-2,2][i]),ang:0})
const file=gap=>i=>({x:0,z:-(i+1)*gap,ang:0})
// When the hands meet, for everyone in front of the stand: faster and faster.
export const claps=[.75,1.85,2.65,3.25,3.7,4.05,4.35]
// The scorer lets go of the coach and turns to the pitch.
export const hugged=1.5
// The leap into the coach's arms, in seconds from the moment they meet: how
// long the flight takes, when the coach lets go and the feet are down again.
export const COACH=21,flight=.36,letGo=1.08,feet=1.42
const chests=.31
// Where both are. Two bodies that meet share their speed: the coach is carried
// half a step back, swings the scorer round a little and puts them down.
export function embrace(t){
 const back=.36*(1-exp(-max(0,t)/.17)),ang=-.62*smooth((t-.12)/.95),down=smooth((t-letGo)/(feet-letGo))
 const x=-9+.12*smooth((t-.2)/.8),z=-33.62-back,gap=chests+.13*down
 return {x,z,ang,down,scorer:{x:x+gap*sin(ang),z:z+gap*cos(ang),ang:ang+PI}}
}
function leap(p,from,t,at){
 // Never from closer than a proper run-up.
 const goal=embrace(0).scorer,dx=from.x-goal.x,dz=max(1,from.z-goal.z),d=hypot(dx,dz),far=clamp(d,5,8)
 const sx=clamp(dx/d,-.6,.6),off={x:goal.x+sx*1.3,z:goal.z+1.3},l=hypot(sx,1),start={x:off.x+sx/l*far,z:off.z+far/l}
 const q={...from},act=t-at,go=at-flight,v=far/(go-.17)
 if(act<-flight){
  const m=t<.34?v*t*t/.68:v*(t-.17),s=min(1,t/.34)*v
  q.x=start.x-sx/l*m;q.z=start.z-m/l;q.vx=-sx/l*s;q.vz=-s/l;q.phase=from.phase+m*cadence(v)/v;q.ang=atan2(-sx,-1)
 }else if(act<0){
  const u=act/flight+1
  q.x=mix(off.x,goal.x,u);q.z=mix(off.z,goal.z,u);q.vx=(goal.x-off.x)/flight;q.vz=(goal.z-off.z)/flight
  q.ang=turn(atan2(-sx,-1),PI,smooth(u));q.phase=from.phase+far*cadence(v)/v
 }else{
  const e=embrace(act),n=embrace(act+.01).scorer,k=smooth((act-hugged)/.7)
  Object.assign(q,e.scorer);q.vx=(n.x-q.x)*100;q.vz=(n.z-q.z)*100;q.phase=from.phase
  // Out from between the arms, to the front.
  q.z+=.55*k;q.x+=.25*k
 }
 return q
}
// `home` puts the scorer somewhere else than close by, `face` is the way they
// look, `count` how many come along. A second `cam` in `then` takes over at `cut`.
// The view: angle from the front, metres away, height, and the middle of it.
const plans={
 [FLIP]:{at:1.05,cam:{turn:.75,drift:-.25,r:5.4,y:1.25,look:1.15}},
 [ROBOT]:{at:.9,cam:{turn:.4,drift:-.45,r:4.6,y:1.35,look:1.02}},
 [BOWLING]:{at:1.9,mates:i=>({x:pins[i][0],z:pins[i][1],ang:PI}),cam:{turn:1.02,drift:-.16,r:9,y:1.9,look:.8,z:3.6}},
 [FISHING]:{at:1.9,mates:i=>i?{x:[0,1.3,-1.05,1.95][i],z:[0,.15,-.85,1.45][i],ang:[0,-.45,.3,-1.1][i],far:true}:{x:0,z:5.2,ang:PI},cam:{turn:1.05,drift:-.14,r:7.6,y:1.8,look:.75,z:2.1}},
 [TRAIN]:{at:1.75,mates:file(.74),cam:{turn:.5,drift:-.12,r:8.8,y:2.5,look:.8,z:.2}},
 [ROWING]:{at:1.9,mates:file(.92),cam:{turn:1.2,drift:-.05,r:6.4,y:1.55,look:.55,z:-1.5}},
 [CRADLE]:{at:1.8,mates:beside(.88,.1),cam:{turn:.32,drift:-.13,r:6.1,y:1.5,look:.98}},
 [SELFIE]:{at:1.7,mates:i=>({x:[-.56,.54,-1.06,1.04][i],z:[-.3,-.28,-.62,-.64][i],ang:[.12,-.12,.26,-.26][i]}),cam:{turn:.02,drift:.02,r:4.1,y:1.62,look:1.32,end:-.9}},
 [LENS]:{at:1.7,late:.45,behind:true,home:s=>({x:clamp(s.x,-44,44),z:clamp(s.z+5,-20,26)}),mates:i=>({x:[-.62,.6,-1.12,1.1][i],z:[-.95,-.9,-1.35,-1.4][i],ang:[.1,-.1,.2,-.2][i]}),cam:{lens:1.55,y:1.5,look:1.47}},
 [SHIRT]:{at:1.75,behind:true,mates:i=>({x:[-1.2,1.2,-1.95,1.95][i],z:[-1.1,-1.1,-1.6,-1.6][i],ang:[.35,-.35,.45,-.45][i]}),cam:{turn:.09,drift:-.035,r:4.3,y:1.25,look:1.4,end:-.5}},
 [BENCH]:{at:1.75,face:PI,home:()=>({x:-9,z:-33.1}),way:1,mates:i=>({x:[1.3,-1.95,2,2.75][i],z:[.25,.75,-.4,.2][i],ang:[-1.1,1.2,-1,-1.2][i]}),cam:{turn:1.12,drift:-.13,r:6.3,y:1.5,look:1.12,z:-.75}},
 [CLAP]:{at:2,face:PI,count:6,home:s=>({x:clamp(s.x,-34,34),z:-24.5}),mates:i=>({x:[-1,1,-2,2,-3,3][i]*1.02,z:0,ang:0}),cam:{turn:.42,drift:-.07,r:8.6,y:1.35,look:1.75},cut:2.25,then:{turn:PI-.62,drift:.09,r:6.9,y:1.5,look:1.12}}
}
plans[FRIEND]=plans[SHIRT]
export const isParty=style=>style in plans
// Seconds of one run in the player's profile.
export const partyLoop=4.6

function approach(d,t,speed){
 const v=min(speed,sqrt(d*1.65*speed)),ramp=v/speed,start=.38*ramp,stop=.74*ramp
 const left=max(0,d/(v||1)+(start+stop)/2-t)
 if(t<start)return [v*t*t/(2*start),v*t/start,left]
 if(left<stop)return [d-v*left*left/(2*stop),v*left/stop,left]
 return [v*(t-start/2),v,left]
}
// Run from one place to another in time for `at`, then face `ang`.
function run(p,from,to,ang,t,at){
 const dx=to.x-from.x,dz=to.z-from.z,d=hypot(dx,dz),q={...from}
 if(d<.25){q.x=mix(from.x,to.x,smooth(t));q.z=mix(from.z,to.z,smooth(t));q.ang=turn(p.ang,ang,smooth(t/.7));q.vx=q.vz=0;return q}
 const pace=max(2.2,d/max(.3,at-.6)),[metres,v,left]=approach(d,max(0,t),pace),way=atan2(dx,dz)
 q.x=from.x+dx/d*metres;q.z=from.z+dz/d*metres
 q.vx=v*dx/d;q.vz=v*dz/d;q.phase=from.phase+metres*cadence(pace)/pace
 q.ang=turn(turn(p.ang,way,smooth(t/.3)),ang,smooth(1-left/.55))
 return q
}
// The train goes round in a circle, hips swinging.
const radius=3.1,pace=2.5
function track(s,way){const a=s/radius;return {x:way*radius*(1-cos(a)),z:radius*sin(a),ang:way*a}}

// Those far away are already on their way when the camera cuts to the scorer.
function nearer(from,to){
 const dx=from.x-to.x,dz=from.z-to.z,d=hypot(dx,dz)
 if(d>9){from.x=to.x+dx/d*9;from.z=to.z+dz/d*9}
}
export function party(people,hero,time,style,coast){
 const plan=plans[style],t=time-soloLead,group=new Map(),start=coast(hero,soloLead)
 const wide=!!plan.mates,home=plan.home?.(start)||{x:clamp(start.x,wide?-42.5:-48.5,wide?42.5:48.5),z:clamp(start.z,-25,wide?20:28)}
 // Everybody faces the stand with the cameras, whichever goal it was.
 const way=plan.way||-sign(home.x)||1,face=plan.face||0,act=t-plan.at
 if(style===LENS){start.x=home.x-way*1.3;start.z=home.z-5.6}
 nearer(start,home)
 // The coach may be playing, and can't catch anybody then.
 const caught=style===BENCH&&!people.some(p=>p.id===COACH&&!p.side)
 const lead=t<=0?coast(hero,time):caught?leap(hero,start,t,plan.at):run(hero,start,home,face,t,plan.at)
 lead.party={style,t:act,role:0,on:t>0,caught}
 lead.join=0
 group.set(hero,lead)
 if(plan.mates){
  const near=people.filter(p=>p!==hero&&p.side===hero.side&&p.slot&&!p.off).sort((a,b)=>hypot(a.x-hero.x,a.z-hero.z)-hypot(b.x-hero.x,b.z-hero.z)||a.slot-b.slot).slice(0,plan.count||4)
  // Nobody crosses over: whoever comes from the left stands on the left.
  const spots=near.map((_,i)=>({i,...plan.mates(i)})),order=[...near].sort((a,b)=>a.x-b.x)
  // Onlookers stand where they don't block the view.
  for(const s of spots)if(s.far){s.x*=-way;s.ang*=-way}
  const row=[CRADLE,SELFIE,LENS,SHIRT,FRIEND,BENCH,CLAP].includes(style)
  if(row)spots.sort((a,b)=>(a.x-b.x)*(face?-1:1))
  const list=row?order:near
  list.forEach((p,n)=>{
   const spot=spots[n],to={x:home.x+spot.x*cos(face)+spot.z*sin(face),z:home.z-spot.x*sin(face)+spot.z*cos(face)}
   const from=coast(p,min(max(0,time),soloLead))
   if(t<=0){group.set(p,{...from,party:null,join:0});return}
   nearer(from,to)
   // Not between the scorer and the camera.
   if(plan.behind)from.z=min(from.z,to.z-1.2)
   const q=run(p,from,to,spot.ang+face,t,plan.at-.05+(plan.late||0))
   q.party={style,t:act,role:spot.i+1};q.join=0
   group.set(p,q)
  })
 }
 if(act>0&&style===TRAIN){
  const s=pace*(act<.7?act*act/1.4:act-.35),v=pace*min(1,act/.7)
  for(const q of group.values()){
   const at=track(s-q.party.role*.74,way),k=smooth(act/.5)
   q.x=mix(q.x,home.x+at.x,k);q.z=mix(q.z,home.z+at.z,k);q.ang=at.ang*k
   q.vx=v*sin(q.ang);q.vz=v*cos(q.ang);q.phase=s/pace*cadence(pace)
  }
 }
 if(style===FISHING)for(const q of group.values())if(q.party?.role===1&&act>0){q.z-=reel(act)*3.75;q.vx=q.vz=0}
 if(style===BENCH&&act>hugged)for(const q of group.values())q.ang=turn(q.ang,.35+.25*[0,-1,1,-1.4,1.4][q.party?.role||0],smooth((act-hugged-.05*(q.party?.role||0))/.45))
 // The camera moves from the scorer to the whole scene.
 if(plan.cam.lens){
  // One camera on the grass, and the scorer runs right up to it.
  const X=home.x+way*.12,Z=home.z+plan.cam.lens,k=smooth(t/plan.at),dx=X-lead.x,dz=Z-lead.z
  lead.view={x:lead.x,z:lead.z,ang:atan2(dx,dz),r:hypot(dx,dz),y:mix(1.1,plan.cam.y,k),look:mix(1.2,plan.cam.look,k)}
  return group
 }
 const second=plan.cut&&act>plan.cut,c=second?plan.then:plan.cam,k=second?1:smooth(t/plan.at),on=style===TRAIN?smooth(act/1.5):0
 lead.view={x:mix(lead.x,home.x+way*radius*on,k),z:mix(lead.z,home.z+(c.z||0),k),ang:way*(c.turn+c.drift*max(0,t-1)),
  r:mix(wide?4.6:c.r,c.r,k)+(c.end||0)*smooth((act-.6)/2.2),y:mix(1.5,c.y,k),look:mix(1.15,c.look,k)}
 return group
}
// The bowler's ball, from the hand to past the pins; null while in the hand.
export function rolling(t){
 if(t<release)return null
 const u=t-release
 return .62+roll*u-.6*min(u,3)**2
}
