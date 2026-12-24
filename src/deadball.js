import {cadence} from './motion.js'

// Corners, free kicks, penalties and goal kicks. In the match the taker stands
// over the ball from the start; here they are drawn a few steps behind it and
// run up as the kick is loaded. Works from what guests and replays know.
const {hypot,abs,exp,min,sin,cos}=Math
const kinds={corner:{back:1.05,h:'call'},free:{back:1.35,h:'hips'},goal:{back:1.25,h:null,wait:.15}}
export function deadBall(m){
 const p=m.owner,b=m.b
 if(!p||p.grip||p.kick||m.throwIn||m.pk||m.delay||hypot(p.vx,p.vz)>.3)return null
 const kind=m.free?.p===p?'free':abs(b.x)>51&&abs(b.z)>31.5&&p.slot?'corner':!p.slot&&m.restartName==='Relance du gardien'&&(m.wait||m.time<3)?'goal':null
 return kind&&{p,kind,bot:!m.wait}
}
// `v` is what the drawing remembers of player p. Returns the player to draw.
export function runUp(v,p,dead,dt,left=null){
 const mine=dead?.p===p,kind=mine&&kinds[dead.kind]
 v.ready=null
 if(mine){
  if(!v.dead){v.dead=true;v.behind=kind.back;v.waited=0}
  v.waited+=dt
  const coming=p.windup>.02||dead.bot&&v.waited>(kind.wait??.7)
  const left=coming?0:kind.back,speed=min(abs(v.behind-left)*7,coming?3.4:1.8)
  const step=Math.sign(left-v.behind)*speed*dt
  v.behind+=step;v.pace=step?-Math.sign(step)*speed:0
  if(!coming&&abs(v.behind-left)<.05)v.ready={h:kind.h,t:v.waited}
 }else{
  v.dead=false
  if(!v.behind)return p
  // Struck in the middle of the run-up: the last step goes into the kick.
  const was=v.behind
  // `left`: how much of the run-up is still to go before the strike.
  v.behind=left??was*exp(-dt*13);if(v.behind<.01)v.behind=0
  v.pace=left===null||!dt?0:min(6,(was-v.behind)/dt)
 }
 v.stride=(v.stride||0)+dt*cadence(abs(v.pace))*Math.sign(v.pace)
 const q={...p}
 // From behind and a little to the left, as right-footed players come. That
 // also keeps the ball in sight of the camera behind them.
 const x=sin(p.ang)-.4*cos(p.ang),z=cos(p.ang)+.4*sin(p.ang)
 q.x-=x*v.behind;q.z-=z*v.behind
 if(mine||v.pace){q.vx=x*v.pace;q.vz=z*v.pace;q.phase=p.phase+v.stride}
 return q
}
