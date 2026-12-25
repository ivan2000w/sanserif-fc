// Between the whistle and a throw-in, corner, goal kick or free kick: everyone
// runs to where play will start again, so that nobody has to jump there.
import {arrive} from './feel.js'
import {doing,SLIDE,TRIP,DIVE} from './acts.js'
import {ballRadius} from './throwin.js'
const {hypot,min,max,sin,PI}=Math
// The longest anyone waits for whoever takes it, and how long a new ball is on
// its way from the side of the pitch.
const longest=3,handing=.55

// Set play up on copies, and see where that puts everybody.
export function preview(m){
 const copy=new Map(m.p.map(p=>[p,{...p}])),c=Object.create(Object.getPrototypeOf(m)),at=p=>copy.get(p)||p
 Object.assign(c,m,{p:m.p.map(at),teams:m.teams.map(t=>t.map(at)),b:{...m.b},fx(){},owner:at(m.owner),last:at(m.last),active:at(m.active),passed:at(m.passed),
  stats:m.stats.map(s=>({...s})),marks:new Map(m.marks),log:[...m.log],sentOff:[...m.sentOff||[]],settle:null,roll:null,pressPlan:null,called:null,fallen:null,culprit:null,ready:null})
 if(m.calm)c.calm=[...m.calm]
 if(m.humans)c.humans=m.humans.map(h=>({...h,p:at(h.p),passed:at(h.passed)}))
 c.delay=0;c.resumePlay()
 const taker=c.p.indexOf(c.throwIn?.p||c.owner)
 return {taker:m.p[taker],spots:new Map(m.p.map((p,i)=>[p,{x:c.p[i].x,z:c.p[i].z,ang:c.p[i].ang}])),throws:!!c.throwIn,ball:c.b}
}
function begin(m){
 const r=m.ready=preview(m),p=r.taker
 const s=r.spots.get(p),d=hypot(s.x-p.x,s.z-p.z)
 r.t=0
 // A keeper or a thrower far away gets a little longer.
 if(r.throws||p.slot===0)m.delay=max(m.delay,min(longest,d/7.4+.7))
 r.from=null
}
// One step of it. False when there is nothing to get ready for.
export function goReady(m,dt){
 if(!m.sets||!m.restart||m.restart.type==='goal')return false
 if(!m.ready)begin(m)
 const r=m.ready
 r.t+=dt
 const left=max(.05,m.delay-.12)
 for(const [p,s] of r.spots){
  if(p.off||p.leaving||p===m.fallen||p.slide>0||doing(p,SLIDE,TRIP,DIVE))continue
  // One after the other, whoever takes it first.
  const late=p===r.taker?.12:.2+.5*((p.id*.37+p.slot*.23)%1)
  if(r.t<late){m.move(p,p.vx,p.vz,hypot(p.vx,p.vz)*.97,dt);continue}
  const x=s.x-p.x,z=s.z-p.z,d=hypot(x,z)
  // At an easy pace when there is time.
  const pace=p===r.taker?9:min(6.6,max(2.2,d/left*1.15))
  m.move(p,x,z,d<.12?0:min(pace,arrive(d)),dt)
 }
 if(r.throws&&m.delay<handing)handOver(m,r)
 return true
}
// Somebody behind the line throws a new ball to whoever takes the throw-in.
function handOver(m,r){
 const {b}=m,{x,z}=m.restart,out=z<0?-1:1,end=r.ball,p=r.taker
 if(!r.from){
  const near=hypot(b.x-x,b.z-z)<7&&b.y<1.2&&(b.z-z)*out>.5
  r.from=near?{x:b.x,y:b.y,z:b.z}:{x:x+2.6,y:ballRadius+.9,z:z+out*4.4}
  if(p&&hypot(p.x-x,p.z-z)<1.6)p.throwPhase=0
 }
 const u=min(1,1-(m.delay-.02)/handing),f=r.from
 Object.assign(b,{x:f.x+(end.x-f.x)*u,z:f.z+(end.z-f.z)*u,y:f.y+(end.y-f.y)*u+1.1*sin(PI*u),vx:0,vy:0,vz:0})
}
