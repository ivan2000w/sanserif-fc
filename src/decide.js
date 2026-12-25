// What a computer player does with the ball. A few times a second he looks up
// and compares three ideas on one scale, roughly the chance that each leads to
// a goal minus what a lost ball would cost: shoot, pass to somebody, or carry
// the ball into the space he sees.
import {mild} from './defence.js'
import {trait} from './character.js'
import {ease} from './feel.js'
import {spotted} from './offside.js'
const {hypot,min,max,exp,abs,cos,sin,PI,sign}=Math
const clamp=(v,a,b)=>max(a,min(b,v))
// What speaks for keeping the ball: a pass gives up control for a moment, and
// open grass is there to be used. Lower both and the ball only goes round.
const patience=.018,drive=.009
const sure=x=>1/(1+exp(-x))

// How far a point lies from the way between two others, and how far along.
function beside(q,ax,az,bx,bz){
 const dx=bx-ax,dz=bz-az,k=((q.x-ax)*dx+(q.z-az)*dz)/(dx*dx+dz*dz||1)
 return {k,off:hypot(ax+clamp(k,0,1)*dx-q.x,az+clamp(k,0,1)*dz-q.z)}
}
// The chance to score from here with a decent shot. `x` counts towards goal.
export function chance(m,side,x,z){
 const dir=m.dir(side),rim=max(.5,52.5-x),far=hypot(rim,z)
 const view=clamp(rim/far*1.25-.12,0,1)
 let c=view/(1+exp((far-12)/3))
 for(const f of m.teams[1-side])if(f.slot&&!f.off&&!(f.block>.3)){
  const {k,off}=beside(f,x*dir,z,52.5*dir,0)
  if(k>.02&&k<.95&&off<1)c*=.5
 }
 return c
}
// What it is worth to have the ball at a place, and what losing it there costs.
const worth=(m,side,x,z,free)=>{
 const u=clamp((x+52.5)/105,0,1)
 return .01+.13*u*u*(1-.25*abs(z)/34)+.55*chance(m,side,x,z)*clamp(free/3,.25,1)
}
const cost=x=>.026+.07*clamp((30-x)/80,0,1)**2

// Will the pass get there? Each opponent has the time of the ball's flight to
// step into its way.
function safe(m,p,to,speed){
 const d=hypot(to.x-p.x,to.z-p.z)
 let s=1,free=9
 for(const f of m.teams[1-p.side]){
  if(!f.slot||f.off)continue
  const {k,off}=beside(f,p.x,p.z,to.x,to.z)
  if(k>.02&&f.block<=.25){
   const time=max(0,min(1,k)*d/speed-.18)
   s=min(s,sure((off-1.05-time*2.6)*2.4))
  }
  free=min(free,hypot(f.x-to.x,f.z-to.z))
 }
 return {s,free}
}
function passes(m,p,dir){
 const list=[]
 let pressed
 for(const t of m.teams[p.side]){
  if(t===p||t.off||t.block>.1||t.slide>0||spotted(m,t))continue
  const d=hypot(t.x-p.x,t.z-p.z)
  if(d<4.5||d>(t.slot?32:42))continue
  // Back to the goalkeeper only under pressure, over a clear way. It keeps
  // the ball and makes the others run.
  if(!t.slot&&(pressed??=m.teams[1-p.side].some(f=>f.slot&&!f.off&&hypot(f.x-p.x,f.z-p.z)<5.5),!pressed||d<7||p.x*dir>2))continue
  const time=min(1,d/19),to={x:t.x+t.vx*time*.68,z:t.z+t.vz*time*.65}
  if(abs(to.z)>32.5||abs(to.x)>50.5)continue
  const {s,free}=safe(m,p,to,16+d*.25)
  if(!t.slot&&(s<.88||free<9))continue
  // Long balls along the ground are harder to weigh.
  const ok=s*(1-.006*max(0,d-14))
  list.push({t,value:(t.slot?0:.03)+ok*worth(m,p.side,to.x*dir,to.z,free)-(1-ok)*cost(p.x*dir),ok})
 }
 return list
}
// Seven ways to go. Backwards only to get out of trouble.
const ways=[0,.6,-.6,1.2,-1.2,2.2,-2.2]
function carries(m,p,dir){
 const list=[],foes=m.teams[1-p.side].filter(f=>f.slot&&!f.off&&!(f.block>.35)),heading=hypot(p.vx,p.vz)>2?Math.atan2(p.vx,p.vz):p.ang
 for(const way of ways){
  const a=dir*PI/2+way*dir,ux=sin(a),uz=cos(a),x=p.x+ux*6.5,z=p.z+uz*6.5
  if(abs(z)>32.3||abs(x)>51)continue
  let keep=1,free=9
  for(const f of foes){
   const {k,off}=beside(f,p.x,p.z,x,z),gap=hypot(f.x-p.x,f.z-p.z)
   // Somebody behind him has to catch up first.
   const ahead=(f.x-p.x)*ux+(f.z-p.z)*uz>-.3
   keep=min(keep,ahead?sure((off-1.3-clamp(k,0,1)*1.6)*1.9):sure((gap-1.1)*2.2))
   free=min(free,hypot(f.x-x,f.z-z))
  }
  // Turning on the spot takes time that a defender uses.
  const turn=(1-cos(heading-a))*.5
  keep*=1-.22*turn
  list.push({x,z,way,value:keep*worth(m,p.side,x*dir,z,free)-(1-keep)*cost(p.x*dir)-.004*turn,keep})
 }
 return list
}
export function options(m,p){
 const dir=m.dir(p.side)
 return {dir,shot:chance(m,p.side,p.x*dir,p.z),passes:passes(m,p,dir),carries:carries(m,p,dir)}
}

// Returns true once the player has acted. He keeps an idea until the next look.
export function decide(m,p,dt){
 const t=trait(m,p),slow=p.side?ease(m):0,skill=p.side?m.opts.skill??1:1
 let plan=p.idea
 if(plan?.touch!==m.touch){
  // First control the ball. After that nobody sees everything at once.
  p.idea=plan={touch:m.touch,at:m.elapsed+.2+Math.random()*.14+.12*slow,taste:new Map(),from:m.setup?.to===p?m.setup.from:null}
 }
 if(m.elapsed>=plan.at){
  plan.at=m.elapsed+(.13+Math.random()*.07+.08*slow)/skill
  const o=options(m,p),rim=52.5-p.x*o.dir
  const taste=q=>{if(!plan.taste.has(q))plan.taste.set(q,(Math.random()-.5)*(.012+.022*slow));return plan.taste.get(q)}
  let pass=null,carry=null
  for(const c of o.passes){
   const value=c.value+taste(c.t)-(c.t===plan.from?.012:0)-patience
   if(!pass||value>pass.value)pass={...c,value}
  }
  for(const c of o.carries){
   // Stay with a direction instead of weaving, and enjoy open grass.
   const value=c.value+drive*min(1.6,t.hold)+(plan.way===c.way?.006:0)-.004*max(0,m.time-2)
   if(!carry||value>carry.value)carry={...c,value}
  }
  const other=max(pass?.value??-1,carry?.value??-1)
  const eager=(rim<t.range?1.12:.8)+(p.z*p.z<120?.05:0)
  if(o.shot>.045&&o.shot*eager>other){m.shoot(p);return true}
  if(pass&&(!carry||pass.value>carry.value)){m.fire('pass',pass.t);return true}
  plan.way=carry?.way;plan.to=carry
 }
 const to=plan.to
 if(to){
  const open=to.keep>.8&&abs(to.way)<.7
  m.walk(p,p.x+(to.x-p.x),p.z+(to.z-p.z),(open?8.1:7.3)-(p.side?.5*mild(m):0)+(m.counterTime>0?.5:0)+(skill-1)*3.3-.5*slow,dt)
 }else m.walk(p,p.x+m.dir(p.side)*4,p.z*.95,5.5,dt)
 return true
}
