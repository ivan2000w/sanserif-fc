// How a football moves, by the numbers of a real one: 430 g, 11 cm radius,
// air drag that falls above 12 m/s, spin that bends its way (600 turns a
// minute push about as hard as its weight), grass that lets it roll as far as
// on a good pitch and gives back six tenths of the speed of a fall.
// The ball is {x,y,z,vx,vy,vz} and its spin sx,sy,sz in radians per second.
const {hypot,exp,min,max,ceil,abs}=Math
export const low=.205
const g=9.81,r=.11,skid=3.9,grass=1,bite=.35,magnus=.0058
const air=v=>.0106+.0132/(1+exp((v-12)/1.8))
// Speed lost each second while rolling.
export const rolling=v=>v>0?grass+air(v)*v*v:0
export const still=b=>{b.vx=b.vy=b.vz=b.sx=b.sy=b.sz=0}
const spun=b=>{if(b.sx===undefined)b.sx=b.sy=b.sz=0}

// The grass holds the underside: it slows a ball that slides and makes it roll.
function grip(b,most){
 const ux=b.vx+r*b.sz,uz=b.vz-r*b.sx,u=hypot(ux,uz)
 if(u<1e-6)return
 const k=-min(.4,most/u),x=ux*k,z=uz*k
 b.vx+=x;b.vz+=z;b.sx-=1.5*z/r;b.sz+=1.5*x/r
}
export function bounce(b){
 spun(b)
 const hit=abs(b.vy),back=max(.5,.64-.009*hit)*(b.wet?.79:1)
 grip(b,bite*(1+back)*hit)
 b.y=low;b.vy=hit*back
 if(b.vy<.45)b.vy=0
}
export function fly(b,dt){
 spun(b)
 const {vx,vy,vz}=b
 if(b.y<=low&&!vy){
  grip(b,skid*dt)
  const v=hypot(b.vx,b.vz),left=v?max(0,v-rolling(v)*dt*(b.wet?.81:1))/v:0
  b.vx*=left;b.vz*=left;b.sx*=left;b.sz*=left;b.sy*=exp(-2*dt);b.y=low
 }else{
  const v=hypot(vx,vy,vz),d=air(v)*v
  b.vx+=(magnus*(b.sy*vz-b.sz*vy)-d*vx)*dt
  b.vy+=(magnus*(b.sz*vx-b.sx*vz)-d*vy-g)*dt
  b.vz+=(magnus*(b.sx*vy-b.sy*vx)-d*vz)*dt
 }
 b.x+=(vx+b.vx)/2*dt;b.y+=(vy+b.vy)/2*dt;b.z+=(vz+b.vz)/2*dt
 if(b.y<low){if(b.vy<0)bounce(b);else b.y=low}
}
const copy=({x,y,z,vx,vy,vz,sx=0,sy=0,sz=0,wet})=>({x,y,z,vx,vy,vz,sx,sy,sz,wet})

// Where it will be: worked out once for all who ask at the same moment.
const tick=1/40,ahead=160
let known={}
function course(b){
 if(known.b===b&&known.x===b.x&&known.y===b.y&&known.z===b.z&&known.vx===b.vx&&known.vy===b.vy&&known.vz===b.vz&&known.sx===b.sx&&known.sy===b.sy&&known.sz===b.sz&&known.wet===b.wet)return known
 const q=copy(b)
 return known={b,x:b.x,y:b.y,z:b.z,vx:b.vx,vy:b.vy,vz:b.vz,sx:b.sx,sy:b.sy,sz:b.sz,wet:b.wet,q,way:[copy(b)]}
}
function until(c,i){while(c.way.length<=i){fly(c.q,tick);c.way.push(copy(c.q))}return c.way[i]}
export function later(b,t){
 const c=course(b),f=min(ahead,max(0,t)/tick),i=min(ahead-1,Math.floor(f)),k=f-i,p=until(c,i),q=until(c,i+1)
 return {x:p.x+(q.x-p.x)*k,y:p.y+(q.y-p.y)*k,z:p.z+(q.z-p.z)*k,t}
}
// Where it comes down through this height before it bounces. Null if it does not.
export function drop(b,height){
 const c=course(b)
 let top=b.y
 for(let i=1;i<=ahead;i++){
  const p=c.way[i-1],q=until(c,i)
  if(q.vy>0&&p.vy<=0)return null
  if(q.y<=height&&p.y>height&&q.vy<=0){
   if(max(top,p.y)<height+.05)return null
   const k=(p.y-height)/(p.y-q.y)
   return {x:p.x+(q.x-p.x)*k,z:p.z+(q.z-p.z)*k,t:(i-1+k)*tick}
  }
  top=max(top,q.y)
  if(!q.vy)return null
 }
 return null
}
// Spin for a ball that leaves towards dx,dz: `back` lifts it (below zero it
// dips), `side` bends it.
export function spin(b,dx,dz,back=0,side=0){
 const d=hypot(dx,dz)||1
 b.sx=-dz/d*back;b.sz=dx/d*back;b.sy=side
}
function after(b,t){
 const q=copy(b),n=ceil(t*60)
 for(let i=0;i<n;i++)fly(q,t/n)
 return q
}
// Strike it so that it is at that place after that time, whatever air and
// spin do on the way.
export function aim(b,to,t){
 b.vx=(to.x-b.x)/t;b.vz=(to.z-b.z)/t;b.vy=(to.y-b.y)/t+g*t/2
 for(let i=0;i<5;i++){
  const q=after(b,t)
  b.vx+=(to.x-q.x)/t;b.vz+=(to.z-q.z)/t
  if(b.y+b.vy*t>low)b.vy=max(.3,b.vy+(to.y-q.y)/t)
 }
}
// The same along the ground, or with a small hop. It leaves half rolling.
export function push(b,to,t,vy=0){
 const x=to.x-b.x,z=to.z-b.z,d=hypot(x,z)||1
 let v=d/t
 const go=()=>{b.vx=x/d*v;b.vz=z/d*v;b.vy=vy;spin(b,x,z,-.5*v/r)}
 go()
 for(let i=0;i<5;i++){const q=after(b,t);v=max(1,v+(d-hypot(q.x-b.x,q.z-b.z))/t);go()}
}
