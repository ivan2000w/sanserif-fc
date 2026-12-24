import {cadence} from './motion.js'
import {goalDelay,soloLead,KNEE_SLIDE,kneesAt} from './celebrations.js'

const {sin,cos,atan2,hypot,exp,PI}=Math
const unit=x=>Math.min(1,Math.max(0,x))
export function smooth(x){x=unit(x);return x*x*(3-2*x)}
const blend=(a,b,u)=>a+(b-a)*u
const turn=(a,b,u)=>a+atan2(sin(b-a),cos(b-a))*u

// Render from the frozen goal positions and the shared match clock. Nothing
// here moves the simulation or changes who takes the next kick-off.
export function coast(p,t){
 const drag=exp(-4.5*t),d=(1-drag)/4.5
 return {...p,x:p.x+d*p.vx,z:p.z+d*p.vz,vx:p.vx*drag,vz:p.vz*drag,
  phase:p.phase+d*cadence(hypot(p.vx,p.vz)),kick:Math.max(0,p.kick-t*2.85),
  slide:Math.max(0,p.slide-t),windup:0}
}

// Integrate a sprint with short acceleration and a longer braking zone.
function approach(d,t,speed){
 const v=Math.min(speed,Math.sqrt(d*1.65*speed)),ramp=v/speed
 const start=.38*ramp,stop=.74*ramp,duration=d/(v||1)+(start+stop)/2
 const left=Math.max(0,duration-t)
 if(t<start)return [v*t*t/(2*start),v*t/start,left]
 if(left<stop)return [d-v*left*left/(2*stop),v*left/stop,left]
 return [v*(t-start/2),v,left]
}

export function goalGroup(people,hero,time,style){
 const t=Math.max(0,time-soloLead),angle=hero.ang,s=sin(angle),c=cos(angle)
 const lead=coast(hero,time),end=coast(hero,goalDelay)
 const knees=style===KNEE_SLIDE,flight=style===0?4.4:knees?3.4:0
 const u=knees?unit((time-kneesAt)/1.5):unit(t/2.26),travel=flight*(knees?1-(1-u)**2.4:smooth(u))
 // Shorten an airplane run near the goal line so it never runs into the net.
 const room=Math.min(1,(52.25-Math.abs(end.x))/4.4,(33.8-Math.abs(end.z))/4.4)
 const scale=unit(room)
 lead.x+=s*travel*scale;lead.z+=c*travel*scale
 end.x+=s*flight*scale;end.z+=c*flight*scale
 lead.airSpeed=knees?0:flight*scale*6*u*(1-u)/2.26
 lead.airPhase=travel*scale*3.05
 lead.join=smooth((t-1.48)/.78)
 lead.ang+=lead.join*.13*sin(3*t)
 const group=new Map([[hero,lead]])
 const near=people.filter(p=>p!==hero&&p.side===hero.side&&p.slot)
  .map(p=>({p,d:hypot(p.x-hero.x,p.z-hero.z),across:(p.x-end.x)*c-(p.z-end.z)*s}))
  .sort((a,b)=>a.d-b.d||a.p.slot-b.p.slot).slice(0,4)
 // Inner pair on the scorer's shoulders, outer pair a half step behind.
 for(let i=0;i<near.length;i++){
  const {p,across}=near[i],other=near[i^1]
  const side=other?(across<other.across||across===other.across&&i%2===0?-1:1):Math.sign(across)||1
  const outer=i>=2,lane=side*(outer?1.29:.64),depth=outer?-.09:-.18
  const wait=.19+.075*i,age=Math.max(0,time-wait)
  const start=coast(p,Math.min(wait,time))
  const dx=end.x+lane*c+depth*s-start.x,dz=end.z-lane*s+depth*c-start.z
  const d=hypot(dx,dz),pace=Math.min(8.35-i*.22,d/(outer?2.75:1.9))||1
  const [metres,v,left]=approach(d,age,pace),k=d?unit(metres/d):1
  // Bow the approach out to the assigned side, then turn into the group.
  const bend=side*Math.min(outer?2.45:1.15,.14*d)
  const arc=bend*sin(PI*k),deriv=PI*bend*cos(PI*k)
  const heading=atan2(dx+c*deriv,dz-s*deriv)
  const aim=turn(p.ang,heading,smooth((time-wait+.16)/.48))
  const join=smooth((.87-left)/.74)*smooth(age/.4)
  const q={...start,sideOfGroup:side,outer,join,
   x:start.x+dx*k+c*arc,z:start.z+dz*k-s*arc,
   ang:turn(aim,angle-side*(outer?.6:.24),smooth((.82-left)/.86)),
   phase:start.phase+metres*cadence(pace)/pace,slide:Math.max(0,p.slide-time),kick:Math.max(0,p.kick-time*2.85)}
  if(time>=wait){q.vx=v*sin(heading);q.vz=v*cos(heading)}
  group.set(p,q)
 }
 // An inner player keeps the free arm up until the next one has arrived.
 for(const q of group.values())if(q.sideOfGroup&&!q.outer)q.beside=[...group.values()].find(o=>o.outer&&o.sideOfGroup===q.sideOfGroup)?.join||0
 return group
}

// Ease from a running stride or a personal celebration into a shoulder huddle.
// Stagger the bounce and chest-level gestures so teammates react to each other.
export function embrace(m,p,t){
 const f=p.join
 if(!f)return
 const side=p.sideOfGroup,beat=t*6.5+p.id*.8
 const lift=.5+.5*sin(beat),bob=(.5-.5*cos(beat))**2
 const reach=side||0
 for(const [key,target] of Object.entries({hip:.899-.071*bob,lean:.07+.13*bob,
   shift:.042*reach,twist:.07*sin(beat),gaze:side?-.34*side+.12*sin(beat):.47*sin(3*t),
   bank:side?.14*side:.057*sin(beat),gait:0,run:0,headTilt:-.11+.17*bob})){
  m[key]=blend(m[key]||0,target,f)
 }
 m.hug=(sign,arm)=>{
  let goal
  if(!side){
   // Keep both elbows low as the scorer draws the fists in.
   const pull=smooth(.5+.5*sin(4.55*t))
   goal=[sign*(.53+.25*pull),-.52+.46*pull,-1.44-.36*pull,-sign*.26]
  }else if(sign!==side){
   goal=[sign*1.56,.42,-.48,-sign*.39]
  }else if(p.outer){
   goal=[sign*(.43+.23*lift),-.39,-1.04-.35*lift,-sign*.24]
  }else{
   const u=p.beside??1
   goal=[sign*blend(.75+.4*lift,1.51,u),blend(-.7-.35*lift,.73,u),blend(-1.35+.3*lift,-.55,u),-sign*.38*u]
  }
  return arm.map((a,i)=>blend(a,goal[i],f))
 }
}
