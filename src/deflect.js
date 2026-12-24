// A ball at full speed is rarely caught by a leg. Shots glance off defenders
// and a stretched foot only touches a pass, so there is a loose ball to win,
// a throw-in or a corner.
import {touched} from './offside.js'
import {doing,begin,STUMBLE} from './acts.js'
const {hypot,sign,atan2,sin,cos,max,min,abs}=Math
const clamp=(v,a,b)=>max(a,min(b,v))

// The chance that this touch does not bring the ball under control.
export function slips(m,p,reach){
 const {b,travel:t}=m
 if(m.opts.loose===0||!p.slot||!t||t.p.side===p.side||t.kind!=='shot'&&t.kind!=='pass')return 0
 const pace=hypot(b.vx,b.vz)
 if(t.kind==='shot')return clamp((pace-9)/9,0,.92)
 // How far he had to stretch, 0 to 1.
 const stretch=clamp((hypot(p.x-b.x,p.z-b.z)/max(.1,reach)-.35)/.65,0,1)
 return clamp((pace-11)/14,0,.8)*(.35+.65*stretch)
}
// Grass takes something from the ball each time it comes down.
export function bounce(b){
 const hit=abs(b.vy),k=1-.24*clamp((hit-1.5)/7,0,1)
 b.y=.205;b.vy=hit*.46;b.vx*=k;b.vz*=k
 if(b.vy<.65)b.vy=0
}
// A pass that has run past its receiver belongs to nobody: from then on both
// teams go for it.
export function astray(m){
 const {b,travel:t}=m,q=t.target
 if(t.kind!=='pass'||!q||t.age<.8||b.y>1.6)return false
 const dx=b.x-q.x,dz=b.z-q.z,gap=hypot(dx,dz)
 if(gap<3.2||(dx*(b.vx-q.vx)+dz*(b.vz-q.vz))/gap<1)return false
 Object.assign(t,{kind:'loose',target:null,lead:null,land:null})
 m.corner=null
 return true
}
export function deflect(m,p,reach){
 if(Math.random()>=slips(m,p,reach))return false
 const {b,travel:t}=m,shot=t.kind==='shot',pace=hypot(b.vx,b.vz),way=atan2(b.vx,b.vz)
 // Off the outside of the leg: away from the middle of the body.
 const across=(b.x-p.x)*cos(way)-(b.z-p.z)*sin(way),off=sign(across)||(Math.random()<.5?-1:1)
 const turn=off*(shot?.6+Math.random()*1.7:.35+Math.random()*1.1),keep=shot?.28+Math.random()*.3:.3+Math.random()*.25
 let vx=sin(way+turn)*pace*keep,vz=cos(way+turn)*pace*keep
 // Never into the goal he defends: past the post at the most.
 const end=-m.dir(p.side),left=52.5-b.x*end
 if(vx*end>1){
  const z=b.z+vz*left/(vx*end)
  if(abs(z)<5.5){const s=sign(z-0||off);vz=s*max(abs(vz),(s*6.5-b.z)*s*vx*end/max(1,left))}
 }
 const y=b.y
 touched(m,p);m.corner=null
 m.owner=null;m.last=p;m.pressPlan=null;m.setup=null
 Object.assign(b,{vx,vz,vy:shot?1+Math.random()*3:y<.4?Math.random()*1.6:0})
 p.block=max(p.block,shot?.3:.2);delete p.next
 if(shot&&!p.act&&!doing(p,STUMBLE))begin(p,STUMBLE)
 m.travel={kind:'loose',p,age:0,target:null,through:false,lead:null,land:null}
 m.fx('block')
 return true
}
