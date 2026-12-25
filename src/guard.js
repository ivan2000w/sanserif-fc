// How a goalkeeper stands and moves on his line while nothing is flying at him.
import {comeRound} from './feel.js'
const {hypot,PI,max,min}=Math
const clamp=(v,a,b)=>max(a,min(b,v))
const widest=.95

// He turns to the ball without ever losing the pitch, and squares up for a shot.
export function face(m,p,dt,square=false){
 const front=m.dir(p.side)*PI/2,{x,z}=m.b
 const off=square?0:Math.atan2(x-p.x,z-p.z)-front
 comeRound(p,front+clamp(Math.atan2(Math.sin(off),Math.cos(off)),-widest,widest),dt)
}
// Small steps after the play. With the ball far away he stands, watches, and
// strolls over once it is worth it; the closer it gets, the finer he adjusts.
export function shuffle(m,p,x,z,speed,dt){
 const d=hypot(m.b.x-p.x,m.b.z-p.z),u=clamp((44-d)/28,0,1)
 // He follows the drift of the play, not every touch of it.
 const g=p.guard,since=g?m.elapsed-g.at:-1,k=since>=0&&since<.12?1-Math.exp(-since/(.08+1.1*(1-u))):1
 p.guard=g?Object.assign(g,{x:g.x+(x-g.x)*k,z:g.z+(z-g.z)*k,at:m.elapsed}):{x,z,at:m.elapsed}
 x=p.guard.x;z=p.guard.z
 const gap=hypot(x-p.x,z-p.z)
 const {ang,veer,faced}=p
 if(gap<(p.settled?2.4-2.2*u:.45-.37*u)){p.settled=true;p.easy=.5;m.move(p,0,0,0,dt)}
 else{
  p.settled=false
  // Back in a hurry when he is far off his place.
  const free=gap>5||u>.9
  p.easy=free?1:.4+.5*u
  m.walk(p,x,z,free?speed:min(speed,.9+gap*(.7+1.6*u)+2*u*u),dt)
 }
 p.ang=ang;p.veer=veer;p.faced=faced
}
// A dive takes its course, also when the ball has been tipped away: nobody
// turns round or sets off in mid-air. Then he lies on the ground for a moment.
export function soar(m,p,dt){
 const {t}=p.act
 if(t>=1.05||t<=.36&&m.travel?.kind==='shot')return false
 if(t>.36)m.move(p,0,0,0,dt)
 else{p.x=clamp(p.x+p.vx*dt,-52.38,52.38);p.z=clamp(p.z+p.vz*dt,-33.94,33.94)}
 p.ang=m.dir(p.side)*PI/2;p.veer=0;p.faced=p.ang
 return true
}
