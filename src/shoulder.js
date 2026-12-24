// Shoulder to shoulder. An opponent who runs level with the player on the ball
// leans on him instead of lunging. Strength, breath, being half a step ahead
// and pushing towards each other decide who keeps the ball.
import {trait} from './character.js'
import {ease,pokeLoose} from './feel.js'
import {wind} from './wind.js'
import {lying} from './bodies.js'
const {hypot,sin,cos,max,min,abs,sign}=Math
const clamp=(v,a,b)=>max(a,min(b,v))
const mine=(m,p)=>m.humans?!!m.own(p):p===m.active&&!p.side

// Is q running level with the player on the ball? Returns how far ahead he is
// and on which side, or null.
export function alongside(m,q,o=m.owner){
 if(!o||!q.slot||!o.slot||q.side===o.side||q.off||q.block>.1||q.slide>0||o.skill||o.shield||lying(q))return null
 const v=hypot(o.vx,o.vz),w=hypot(q.vx,q.vz)
 if(v<4||w<3.6||(o.vx*q.vx+o.vz*q.vz)/(v*w)<.72)return null
 const dx=q.x-o.x,dz=q.z-o.z,ahead=(dx*o.vx+dz*o.vz)/v,wide=(dx*o.vz-dz*o.vx)/v
 return abs(wide)>.25&&abs(wide)<1.05&&ahead>-.45&&ahead<.75?{ahead,side:sign(wide)}:null
}
const sturdy=(m,p)=>trait(m,p).shield*1.6+.25*wind(p)
// The stick held towards the other one, -1 to 1.
function lean(m,p,q){
 if(!mine(m,p))return null
 const s=m.stick(p)||[0,0],l=hypot(...s);if(l<.3)return 0
 const dx=q.x-p.x,dz=q.z-p.z,d=hypot(dx,dz)||1
 return (s[0]*dx+s[1]*dz)/(l*d)
}
export function shoulders(m,dt){
 const o=m.owner
 let q=null,at=null
 if(o?.slot&&m.opts.shoulder!==0&&m.guard<=0&&!m.free&&!m.corner&&!m.wait&&!m.throwIn)for(const p of m.teams[1-o.side]){
  const a=alongside(m,p,o)
  if(a&&(!q||hypot(p.x-o.x,p.z-o.z)<hypot(q.x-o.x,q.z-o.z))){q=p;at=a}
 }
 const old=m.duel
 if(!q){
  if(old&&(old.rest-=dt)<=0||old&&old.o!==o)m.duel=null
  if(old)for(const p of [old.o,old.q])delete p.lean
  return
 }
 const duel=old&&old.o===o&&old.q===q?old:m.duel={o,q,k:0,t:0,luck:(Math.random()<.5?-1:1)*(.25+Math.random()*.6)}
 if(old&&old!==duel)for(const p of [old.o,old.q])delete p.lean
 duel.rest=.25
 const level=p=>p.side?clamp(((m.opts.skill??1)-1)*1.5,-.3,.3)-.5*ease(m):0
 const push=lean(m,q,o),hold=lean(m,o,q)
 // k goes to 1 when he is pushed off the ball, to -1 when he rides it.
 const rate=sturdy(m,q)-sturdy(m,o)+at.ahead*.9+duel.luck+level(q)-level(o)+
  (push===null?.35:.3+.55*max(0,push))-(hold===null?.35:.3+.55*max(0,hold))+.15
 // Nobody leans for long: whoever has the edge makes it count.
 duel.t+=dt
 duel.k=clamp(duel.k+(rate*3+sign(duel.k)*duel.t*2)*dt,-1,1)
 // Both lose a little of their speed while they lean.
 // The one who came alongside gets carried along by the contact.
 const grip=min(1,7*dt);q.vx+=(o.vx-q.vx)*grip;q.vz+=(o.vz-q.vz)*grip
 const slow=1-.6*dt;o.vx*=slow;o.vz*=slow;q.vx*=slow;q.vz*=slow
 const face=p=>{const other=p===o?q:o,dx=other.x-p.x,dz=other.z-p.z;return dx*cos(p.ang)-dz*sin(p.ang)>0?1:-1}
 o.lean={side:face(o),k:clamp(.5-duel.k*.5,.2,1)};q.lean={side:face(q),k:clamp(.5+duel.k*.5,.2,1)}
 if(abs(duel.k)<1)return
 m.duel=null;delete o.lean;delete q.lean
 if(duel.k<0){
  // Shaken off.
  q.block=max(q.block,.45);q.vx*=.75;q.vz*=.75
  return
 }
 o.vx*=.7;o.vz*=.7
 if(!pokeLoose(m,q,o,false,.55)){m.claim(q);m.follow()}
}
// Forgets a duel when play stops.
export function letGo(m){m.duel=null;for(const p of m.p)delete p.lean}
