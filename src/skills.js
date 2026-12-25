// Dribbles. A skill is a short scripted run by the player on the ball. Only
// the match host starts one and decides who is beaten; {kind,t,side,from,to}
// is enough for every screen to draw the same feet and the same ball.
import {trait} from './character.js'
import {cadence} from './motion.js'
const {PI,sin,cos,atan2,hypot,min,max,abs,random}=Math
const clamp=(v,a=0,b=1)=>max(a,min(b,v))
const ease=t=>{t=clamp(t);return t*t*(3-2*t)}
const mix=(a,b,k)=>a+(b-a)*k
const wrap=a=>atan2(sin(a),cos(a))
const far=(a,b)=>hypot(a.x-b.x,a.z-b.z)
// time in seconds. safe: part of the move when a challenge cannot reach the
// ball. fool: chance to leave a nearby defender on the wrong foot.
export const skills=[
 {name:'Passement de jambes',time:.44,safe:[.05,.62],fool:.52},
 {name:'Roulé de semelle',time:.36,safe:[.1,.8],fool:.3},
 {name:'Élastico',time:.4,safe:[.1,.8],fool:.45},
 {name:'Râteau',time:.46,safe:[.1,.8],fool:.35},
 {name:'Coup du sombrero',time:.8,safe:[.1,.86],fool:.5},
 {name:'Petit pont',time:.56,safe:[.1,.8],fool:.52},
 {name:'Roulette',time:.6,safe:[0,.95],fool:.42},
 {name:'Feinte de frappe',time:.38,safe:[.05,.7],fool:.6}
]
const [STEPOVER,ROLL,ELASTICO,DRAGBACK,SOMBRERO,NUTMEG,ROULETTE,FEINT]=skills.keys()
export const SHIELD=skills.length

function ahead(m,p,reach,cone){
 let best=reach,out
 for(const q of m.teams[1-p.side]){
  const d=far(p,q)
  if(d<best&&abs(wrap(atan2(q.x-p.x,q.z-p.z)-p.ang))<cone){best=d;out=q}
 }
 return out
}
// The stick decides the move, relative to where the player is running.
// `close` means the player was already shielding the ball.
function select(m,p,[x,z],close){
 if(!x&&!z)return [STEPOVER,random()<.5?-1:1,p.ang]
 const aim=atan2(x,z),turn=wrap(aim-p.ang),side=turn<0?-1:1
 if(abs(turn)>2.2)return [DRAGBACK,side,aim]
 if(abs(turn)<.7)return [close?NUTMEG:SOMBRERO,random()<.5?-1:1,p.ang]
 if(close)return [ROULETTE,side,p.ang+side*.6]
 return hypot(p.vx,p.vz)>5?[ELASTICO,side,p.ang+side*.85]:[ROLL,side,p.ang]
}
function begin(m,p,kind,side,to){
 if(!p||p!==m.owner||p.grip||m.dead||p.skill||m.wait||m.corner||m.throwIn||p.kick>.3||m.elapsed<(p.skillAt||0))return false
 // The same trick over and over stops working.
 p.tricks=m.elapsed-(p.trickAt??-9)<3.5?(p.tricks||0)+1:0
 p.trickAt=m.elapsed;p.windup=0
 p.skill={kind,t:0,side,from:p.ang,to,pace:hypot(p.vx,p.vz)}
 m.fx('skill')
 return true
}
export const startSkill=(m,p,aim,close)=>p?begin(m,p,...select(m,p,aim,close)):false
export const startFeint=(m,p)=>p?begin(m,p,FEINT,1,p.ang):false
export function endSkill(p){if(p)delete p.skill}

// True when `p` cannot win the ball from the carrier at this instant.
export function protectedFrom(m,p){
 const o=m.owner,s=o?.skill
 if(s){
  const [a,b]=skills[s.kind].safe
  if(p.slot?s.t>a&&s.t<b:m.b.y>1.9)return true
 }
 // The body is between the tackler and the ball. Nobody holds on for ever.
 return !!o?.shield&&p.slot>0&&o.held<2.6&&far(p,m.b)>far(p,o)-.05
}
function beat(m,p){
 const s=p.skill,skill=skills[s.kind],all=s.kind===ROULETTE||s.kind===DRAGBACK
 const level=clamp(((m.opts.skill??1)-1)/.16,-1,1)
 const victim=s.kind===NUTMEG?ahead(m,p,3.2,.6):null
 for(const q of m.teams[1-p.side]){
  const d=far(p,q)
  if(d>(s.kind===FEINT?4.2:3.3)||q.block>0||q.slide>0)continue
  if(!all&&abs(wrap(atan2(q.x-p.x,q.z-p.z)-s.from))>1.35)continue
  if(s.kind===NUTMEG&&q!==victim)continue
  // Committed defenders fall for it. That rewards waiting for the tackle.
  let chance=skill.fool+trait(m,p).fool+(q.challengeAt!==undefined||q.kick>.2?.25:0)-.2*(p.tricks||0)-.08*(q.side?level:0)
  if(!q.slot)chance*=.55
  if(random()<chance){
   const human=m.humans?!!m.own(q):q===m.active
   q.block=human?.38:.62;delete q.challengeAt
   q.vx*=.3;q.vz*=.3
  }else if(q===victim)s.lost=q
 }
}
export function skillStep(m,p,dt){
 const s=p.skill,{time}=skills[s.kind],{from,to,side}=s
 if(m.owner!==p){delete p.skill;return false}
 const before=s.t,u=s.t=min(1,s.t+dt/time)
 if(before<.28&&u>=.28)beat(m,p)
 let speed=clamp(s.pace,3,8),heading=from,across=0
 p.ang=from
 switch(s.kind){
 case STEPOVER:speed*=.86;break
 case ROLL:speed=1.4;across=side*5.4*sin(PI*clamp(u*.9+.1));break
 case ELASTICO:
  heading=from+side*mix(-.3,.85,ease((u-.2)/.5));p.ang=heading;speed=mix(6,8.6,u);break
 case DRAGBACK:
  heading=to;speed=mix(2,5.6,u);p.ang=from+wrap(to-from)*ease((u-.2)/.75);break
 case SOMBRERO:speed=mix(5,8.8,ease(u*1.4));break
 case NUTMEG:speed=8.4;across=side*3.4*cos(PI*u);break
 case ROULETTE:
  heading=mix(from,to,u);speed=5.4;p.ang=heading+side*2*PI*ease(u);break
 case FEINT:speed=max(1.8,s.pace*(1-.75*ease(u*1.6)))
 }
 const vx=sin(heading)*speed+cos(heading)*across,vz=cos(heading)*speed-sin(heading)*across
 const k=1-Math.exp(-dt*22)
 p.vx+=(vx-p.vx)*k;p.vz+=(vz-p.vz)*k
 p.x=clamp(p.x+p.vx*dt,-52.38,52.38);p.z=clamp(p.z+p.vz*dt,-33.94,33.94)
 p.phase+=dt*cadence(hypot(p.vx,p.vz));p.kick=max(0,p.kick-dt*2.85)
 if(s.lost&&u>=.42&&!(s.lost.block>0)&&far(s.lost,m.b)<2.4){
  const winner=s.lost
  delete p.skill;m.claim(winner);return true
 }
 if(u>=1){
  delete p.skill
  p.ang=wrap(p.ang);p.skillAt=m.elapsed+.3;p.boost=m.elapsed+.55
  m.guard=max(m.guard,.1)
 }
 return true
}
// Ball position during a skill, as an offset from the player.
export function skillBall(p){
 const {kind,t:u,side,from,to}=p.skill
 const at=(angle,f,l=0,y=.193)=>({x:f*sin(angle)+l*cos(angle),z:f*cos(angle)-l*sin(angle),y})
 switch(kind){
 case ROLL:return at(from,.5,side*.32*sin(PI*u))
 case ELASTICO:return at(from+side*mix(0,.85,ease((u-.2)/.5)),.62,-side*.42*sin(PI*clamp(u/.6)))
 case DRAGBACK:{
  const a=at(from,.6),b=at(to,.6),k=ease(u/.8)
  return {x:mix(a.x,b.x,k)+.22*side*sin(PI*k)*cos(from),z:mix(a.z,b.z,k)-.22*side*sin(PI*k)*sin(from),y:.193}
 }
 case SOMBRERO:{
  // From the heels, over both heads, down in front of the run.
  const k=clamp((u-.14)/.86)
  return at(from,u<.14?.5-.75*u/.14:mix(-.25,.75,k)+1.15*sin(PI*k),0,.193+2.75*4*k*(1-k)*.92)
 }
 case NUTMEG:return at(from,.6+1.5*sin(PI*u),-side*.6*sin(PI*u))
 case ROULETTE:return at(mix(from,to,u),mix(.5,.6,u),side*.16*sin(2*PI*u))
 }
 return at(from,.6)
}
// Stay between the closest opponent and the ball. Walking pace only.
export function shieldStep(m,p,move,dt){
 const before=p.ang
 p.shield=true;p.held=(p.held||0)+dt
 m.move(p,move[0],move[1],3.3,dt)
 let foe,best=5.5
 for(const q of m.teams[1-p.side]){const d=far(p,q);if(d<best){best=d;foe=q}}
 const want=foe?atan2(p.x-foe.x,p.z-foe.z):before
 p.ang=before+clamp(wrap(want-before),-dt*9,dt*9)
}
// Hold off the carrier: side on, slower, with a longer reach.
export function contain(m,p,move,dt){
 const before=p.ang
 p.contain=true
 m.move(p,move[0],move[1],5.9,dt)
 p.ang=before+clamp(wrap(atan2(m.b.x-p.x,m.b.z-p.z)-before),-dt*9,dt*9)
}
// Feet, hips and arms for the 3D players. `feet(side)` moves one boot:
// forward, up and outwards, in metres and radians.
const bump=(u,a,b)=>sin(PI*clamp((u-a)/(b-a)))
export function trick(m,s){
 const u=s.t,side=s.side
 const wide=(n,swing=-.1)=>q=>[q*n,swing,-.55,-q*.1]
 switch(s.kind){
 case STEPOVER:
  m.feet=q=>{
   const v=q===side?clamp(u/.55):clamp((u-.45)/.55),k=sin(PI*v)
   return {x:.3*sin(2*PI*v),y:.13*k,out:.5*k}
  }
  m.bank+=side*.2*sin(2*PI*u);m.twist+=side*.3*sin(2*PI*u);m.hip-=.05*sin(PI*u);m.arm=wide(.75);break
 case ROLL:
  m.feet=q=>q===-side?{x:.22,y:.13*bump(u,0,1),out:-.3*bump(u,0,1)}:{x:0,y:.04*bump(u,.4,1),out:.3*bump(u,0,.8)}
  m.bank-=side*.14*sin(PI*u);m.arm=wide(.65);break
 case ELASTICO:
  m.feet=q=>q===side?{x:.18*bump(u,0,.8),y:.07*bump(u,0,.7),out:-.35*bump(u,0,.4)+.55*bump(u,.3,.9)}:{x:0,y:0,out:0}
  m.bank+=side*.24*sin(2*PI*u);m.twist-=side*.3*sin(2*PI*u);m.arm=wide(.8);break
 case DRAGBACK:
  m.feet=q=>q>0?{x:.4*(1-ease(u/.5))*bump(u,-.2,.7),y:.17*bump(u,-.1,.7),out:0}:{x:0,y:0,out:.05}
  m.hip-=.07*sin(PI*u);m.lean-=.1*sin(PI*u);m.arm=wide(.7);break
 case SOMBRERO:
  m.feet=q=>q>0?{x:-.42*bump(u,.04,.42),y:.42*bump(u,.04,.42),out:0}:{x:0,y:0,out:0}
  m.lean+=.22*bump(u,0,.45);m.headTilt=-.42*bump(u,.25,1);m.arm=wide(.85);break
 case NUTMEG:
  m.feet=q=>q>0?{x:.34*bump(u,0,.4),y:.08*bump(u,0,.4),out:0}:{x:0,y:0,out:0}
  m.bank+=side*.2*sin(2*PI*u);m.arm=wide(.6);break
 case ROULETTE:
  m.feet=q=>{const k=q>0?bump(u,0,.55):bump(u,.45,1);return {x:.26*k,y:.19*k,out:.1*k}}
  m.hip-=.06*sin(PI*u);m.lean-=.08*sin(PI*u);m.arm=wide(.95);break
 case FEINT:{
  const k=bump(u,0,.8)
  m.windup=max(m.windup,k);m.lean+=.1*k;m.twist+=.3*k
 }
 }
}
export function brace(m){
 m.hip-=.075;m.lean+=.1
 m.arm=q=>[q*.98,.22,-.75,q*.05]
}
