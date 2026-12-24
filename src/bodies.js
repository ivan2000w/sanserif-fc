// Room for bodies. A circle round every player is enough while they stand. On
// the ground they are longer than that, so their trunk becomes a line, and
// whoever comes too close is eased away from it. Legs may still meet: that is
// what a tackle is. Nothing moves faster than a step, so no pose is cut.
import {SLIDE,TRIP} from './acts.js'
const {sin,cos,hypot,max,min}=Math
const clamp=(v,a,b)=>max(a,min(b,v))
const room=.75,push=3.5
// From the head to the hips, across and ahead of where the player is.
const down={
 [SLIDE]:{from:.1,to:.92,head:[-.3,-.36],hip:[0,.12]},
 [TRIP]:{from:.18,to:1.3,head:[-.6,-.08],hip:[.22,.1]}
}
export const lying=p=>{const a=p.act,q=a&&down[a.k];return !!q&&a.t>=q.from&&(a.t<q.to||a.k===TRIP&&!!a.h)}
export function trunk(p){
 const c=cos(p.ang),n=sin(p.ang)
 if(!lying(p))return [p.x,p.z,p.x,p.z]
 const {head,hip}=down[p.act.k],s=p.act.s
 return [head,hip].flatMap(([x,z])=>[p.x+x*s*c+z*n,p.z-x*s*n+z*c])
}
// Shortest way from line b to line a: [x, z, length].
function between([ax,az,bx,bz],[cx,cz,dx,dz]){
 const cross=(x,z,X,Z)=>x*Z-z*X,rx=bx-ax,rz=bz-az,sx=dx-cx,sz=dz-cz,k=cross(rx,rz,sx,sz)
 if(Math.abs(k)>1e-6){
  const t=cross(cx-ax,cz-az,sx,sz)/k,u=cross(cx-ax,cz-az,rx,rz)/k
  if(t>=0&&t<=1&&u>=0&&u<=1)return [0,0,0]
 }
 let best=[0,0,Infinity]
 const near=(px,pz,qx,qz,x,z,way)=>{
  const l=x*x+z*z,t=l?clamp(((px-qx)*x+(pz-qz)*z)/l,0,1):0,ex=(px-qx-x*t)*way,ez=(pz-qz-z*t)*way,d=hypot(ex,ez)
  if(d<best[2])best=[ex,ez,d]
 }
 near(ax,az,cx,cz,sx,sz,1);near(bx,bz,cx,cz,sx,sz,1);near(cx,cz,ax,az,rx,rz,-1);near(dx,dz,ax,az,rx,rz,-1)
 return best
}
export function gap(a,b){return between(trunk(a),trunk(b))[2]}
export function makeRoom(m,dt){
 for(const a of m.p){
  if(a.off||!lying(a))continue
  for(const b of m.p){
   if(b===a||b.off||lying(b)&&b.slot+b.side*11<a.slot+a.side*11||hypot(a.x-b.x,a.z-b.z)>2)continue
   let [x,z,d]=between(trunk(a),trunk(b))
   if(d>=room)continue
   if(d<.02){
    // One on top of the other: off to the side of the one who slid.
    const q=a.act.k===SLIDE?a:lying(b)&&b.act.k===SLIDE?b:a,side=(b.x-a.x)*cos(q.ang)-(b.z-a.z)*sin(q.ang)>0?-1:1
    x=cos(q.ang)*side;z=-sin(q.ang)*side;d=1
   }
   const step=min(room-(d===1?0:d),push*dt),X=x/d*step,Z=z/d*step
   // Whoever has the ball, or is still on their feet, keeps the line less.
   const share=lying(b)?m.owner===a?.25:m.owner===b?.75:.5:.35
   a.x=clamp(a.x+X*share,-52.38,52.38);a.z=clamp(a.z+Z*share,-33.94,33.94)
   b.x=clamp(b.x-X*(1-share),-52.38,52.38);b.z=clamp(b.z-Z*(1-share),-33.94,33.94)
  }
 }
 // The ball is nudged out from under a fouled player.
 const o=m.fallen
 if(!m.delay||!o||m.owner||!lying(o))return
 const b=m.b,[x,z,d]=between([b.x,b.z,b.x,b.z],trunk(o))
 if(d<.6&&d>.001){const k=min(.6-d,1.6*dt)/d;b.x+=x*k;b.z+=z*k}
}
