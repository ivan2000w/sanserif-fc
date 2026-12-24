// How the game reads what the player meant: a light push walks, a button
// pressed a moment early still counts, and Change picks a useful defender.
const {hypot,min,max}=Math
const clamp=(v,a,b)=>max(a,min(b,v))
const far=(a,b)=>hypot(a.x-b.x,a.z-b.z)
export const heading=([x,z])=>{const d=hypot(x,z);return d?[x/d,z/d]:[0,0]}

// Full running speed from 60 % of the stick. Below that, down to a walk.
export const jog=7.22,sprint=9.25
export function gait([x,z],run){
 const push=hypot(x,z)
 return run?sprint:jog*clamp(push/.6,.45,1)
}
// Nobody turns round at a sprint in one step, nor reaches full speed at once.
export function grip(p,dx,dz,speed){
 const v=hypot(p.vx,p.vz)
 if(!dx&&!dz)return 12
 const along=v>.1?(p.vx*dx+p.vz*dz)/(v*hypot(dx,dz)):1
 if(v>7.6&&along<.5)return 5.6
 return speed>v&&v>5.6&&along>.5?5:8.4
}

// A pass asked for while the ball is on its way is played first time.
const early=.9
export function queue(m,p,key,move,mod=0){
 const t=m.travel
 if(m.owner||t?.kind!=='pass'||t.target!==p||t.p.side!==p.side||!p.slot)return false
 p.next={key,move:[...move],mod,until:m.elapsed+early}
 return true
}
export function playQueued(m,p){
 const n=p.next
 if(!n)return
 delete p.next
 if(n.until<m.elapsed||m.owner!==p||m.wait||m.throwIn)return
 const now=m.stick(p)
 m.play(p,n.key,now?.some(Boolean)?now:n.move,.5,n.mod)
}

// Is an opponent standing in the way of a pass along the ground?
export function blocked(m,p,t){
 const dx=t.x-p.x,dz=t.z-p.z,dd=dx*dx+dz*dz||1
 return m.teams[1-p.side].some(q=>{
  if(q.off||q.block>.3)return false
  const v=((q.x-p.x)*dx+(q.z-p.z)*dz)/dd
  return v>.06&&v<.97&&hypot(p.x+v*dx-q.x,p.z+v*dz-q.z)<1+1.1*v
 })
}
// The best defender to take over: close to where the ball is going, and not
// already passed by it. Pressing again moves on to the next one.
export function reliefs(m,side,taken){
 const {b,owner:o}=m,x=b.x+(o||b).vx*.35,z=b.z+(o||b).vz*.35,dir=m.dir(1-side)
 const cost=q=>hypot(q.x-x,q.z-z)+(q.block>0?6:0)+clamp((x-q.x)*dir,0,6)*.7
 return m.teams[side].filter(q=>q.slot&&!q.off&&!taken(q)).sort((a,c)=>cost(a)-cost(c))
}
// Where a receiver can first meet a rolling ball, instead of chasing it.
export function meet(m,p,speed=8){
 const {b}=m,v=hypot(b.vx,b.vz)
 if(v<1)return b
 let best=Infinity,at=b
 for(let t=.05;t<1.6;t+=.05){
  // The same drag as the ball on the ground.
  const k=(1-Math.exp(-.5*t))/.5,x=b.x+b.vx*k,z=b.z+b.vz*k
  if(Math.abs(x)>51.6||Math.abs(z)>33.2)break
  const late=hypot(p.x-x,p.z-z)-1-speed*max(0,t-.08)
  if(late<=0)return {x,z}
  if(late<best){best=late;at={x,z}}
 }
 return at
}
export function receive(m,p,speed,dt){
 const {x,z}=m.travel.land||meet(m,p,speed*.93)
 m.walk(p,x,z,speed,dt)
}
// How much the visitors hold back: 0 from Standard up, 1 on Détente, close
// to 2 on Découverte. They never do against friends who play that side.
export const ease=m=>m.humans?.some(h=>h.side)?0:clamp((1-(m.opts.skill??1))/.16,0,2)
// A shot without a chosen side goes towards the open part of the goal.
export function shotAim(m,p,[x,z]){
 if(Math.abs(z)>.15||m.free)return [x,z]
 const k=m.teams[1-p.side][0]
 const open=Math.abs(k.z)>.35?-Math.sign(k.z):p.z>0?-1:1
 return [x,open*.42]
}
// Across the goal line: near his post when the ball is close, nearer the
// middle for a long shot, so that both corners stay in reach.
export const keeperSpot=(z,threat)=>clamp(z*(.39-.21*clamp((threat-7)/13,0,1)),-3.15,3.15)
