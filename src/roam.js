// A goalkeeper is a player like the others. Hands only count inside his own
// penalty area; with the ball at his feet he can go anywhere, and anyone may
// take it off him. Also here: restarts, where the ball has to be kicked and
// the kicker waits for somebody else to touch it (Laws 8, 12 and 16).
import {inBox} from './fouls.js'
import {gait,jog} from './feel.js'
import {pace} from './character.js'
import {doing,DIVE} from './acts.js'
import {shieldStep} from './skills.js'
const {hypot,min,max,sin,cos}=Math

// May this goalkeeper use his hands on a ball at `at`?
export const hands=(m,k,at=k)=>!k.slot&&inBox(-m.dir(k.side),at.x,at.z)
// The ball is at somebody's feet, so it rolls and can be won.
export const atFeet=(m,p)=>!m.dead&&(p.slot>0||!p.grip)
// The shooting button shoots, except for a goalkeeper in his own half.
export const shoots=(m,p)=>p.slot>0||!p.grip&&!m.dead&&p.x*m.dir(p.side)>0

// The ball leaves the hands and drops in front of the feet.
export function letDown(m,k){
 if(!k.grip)return
 k.grip=false
 Object.assign(m.b,{x:k.x+.5*sin(k.ang),z:k.z+.5*cos(k.ang),y:.95})
 m.roll={p:k,vx:k.vx,vz:k.vz,vy:0,t:0,T:0,coming:true}
 m.guard=max(m.guard,.35);m.pressPlan=null
}
// Eight seconds in the hands, as in the Laws; sooner for whoever leaves it to
// the game.
const longest=7.4,short=3.2
export function steerKeeper(m,k,move,run,press,dt){
 if(m.dead||doing(k,DIVE)&&k.act.t<1.05)return
 if(move[0]||move[1])k.led=m.touch
 if(!k.grip){
  if(press===2)shieldStep(m,k,move,dt)
  else m.move(k,...move,gait(move,run)*pace(m,k),dt)
  return
 }
 if(m.time>(k.led===m.touch?longest:short)){m.fire('pass',m.passTarget(k,[0,0]));return}
 const {x,z}=k,dir=m.dir(k.side)
 m.move(k,...move,min(jog,gait(move,run))*pace(m,k),dt)
 // Not over his own line with the ball in the hands.
 if(k.x*dir<-51.3&&k.x*dir<x*dir)k.x=x
 // At the edge of the area he stops. Pushing on puts the ball down, so nobody
 // walks out by accident with the stick still held from the save.
 const ahead=q=>({x:q.x+.7*sin(q.ang),z:q.z+.7*cos(q.ang)})
 if(hands(m,k,ahead(k))){k.brink=0;return}
 k.x=x;k.z=z;k.vx=k.vz=0
 k.brink=(k.brink||0)+dt
 if(k.brink>.45)letDown(m,k)
}
// A computer goalkeeper with the ball at his feet: a few steps forward while
// nobody comes, then a pass; a long ball when somebody is on him.
export function buildUp(m,k,dt){
 const dir=m.dir(k.side)
 let foe=99
 for(const q of m.teams[1-k.side])if(q.slot&&!q.off)foe=min(foe,hypot(q.x-k.x,q.z-k.z))
 if(k.plan?.touch!==m.touch)k.plan={touch:m.touch,wait:1+Math.random()*1.6}
 if(foe<3.6&&m.time>.15){m.fire('pass',m.passTarget(k,[dir,0],2),[dir,0],2,.6);return}
 if(m.time>k.plan.wait||foe<7&&m.time>.4||52.5+k.x*dir>32){m.fire('pass',m.outlet(k));return}
 m.walk(k,k.x+dir*6,k.z*.92,4.6,dt)
}

// The kick-off waits for a pass or a shot. A computer team takes a moment.
export function kickOff(m,dt){
 for(const p of m.p)if(!p.off)m.move(p,0,0,0,dt)
 m.time+=dt
 if(m.time>.9)takeKickOff(m)
}
export function takeKickOff(m){
 const p=m.owner,mates=m.teams[p.side].filter(q=>q!==p&&q.slot&&!q.off).sort((a,b)=>hypot(a.x-p.x,a.z-p.z)-hypot(b.x-p.x,b.z-p.z))
 m.fire('pass',mates[Math.random()<.75?0:1]||mates[0])
}
// The one who took the restart and may not play the ball again yet.
export const spent=m=>m.travel?.fresh?m.travel.p:null
