// The seconds between the whistle and the restart. Nobody freezes: players
// slow down to a walk, the ball rolls on, and a missed chance hurts.
import {cadence} from './motion.js'
import {begin,doing,REGRET,SLIDE,TRIP,DIVE} from './acts.js'
const {hypot,exp,min,max,abs,sign}=Math
const clamp=(v,a,b)=>max(a,min(b,v))
// A little longer after a shot that missed, to let it sink in.
export const missDelay=1.75
// The hoardings behind the goal and along the pitch.
const end=57.7,side=38.7

// Hands on the head, on the hips, or spread. The same player keeps the habit.
export const habit=p=>(p.id*7+p.slot)%3
export function missed(p){
 if(p?.slot&&!p.off&&!doing(p,SLIDE,TRIP,DIVE))begin(p,REGRET,1,habit(p))
}
export function linger(m,dt){
 // After a goal the scene moves the players and the ball itself.
 if(m.restart?.type==='goal')return
 roll(m.b,dt)
 for(const p of m.p){
  if(p.off||p===m.fallen)continue
  const v=hypot(p.vx,p.vz),down=p.slide>0||doing(p,SLIDE,TRIP,DIVE)
  // Down to a stroll, or to nothing for whoever stood still or lies down.
  const rest=down||v<1.1?0:1.15,next=rest+(v-rest)*exp(-dt*(down?4.5:2.6)),k=v>.01?next/v:0
  p.vx*=k;p.vz*=k
  p.x=clamp(p.x+p.vx*dt,-52.38,52.38);p.z=clamp(p.z+p.vz*dt,-33.94,33.94)
  p.phase+=cadence(next)*dt
  p.slide=max(0,p.slide-dt);p.kick=max(0,p.kick-dt*2.85);p.windup=0
 }
}
function roll(b,dt){
 b.vy-=9.81*dt
 b.x+=b.vx*dt;b.y+=b.vy*dt;b.z+=b.vz*dt
 if(b.y<.205){b.y=.205;b.vy=abs(b.vy)*.34;if(b.vy<.65)b.vy=0}
 const drag=exp(-dt*(b.y>.21?.08:.7));b.vx*=drag;b.vz*=drag
 if(abs(b.x)>end&&b.y<1){b.x=sign(b.x)*end;b.vx*=-.35}
 if(abs(b.z)>side&&b.y<1){b.z=sign(b.z)*side;b.vz*=-.35}
}
