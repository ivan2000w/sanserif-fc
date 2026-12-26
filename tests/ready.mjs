// Before a throw-in and a goal kick everyone runs to the right place, instead of jumping there.
import assert from 'node:assert/strict'
import {Match} from '../src/match.js'
import {SharedMatch} from '../src/multiplayer.js'
import {readFileSync} from 'node:fs'
const squad=JSON.parse(readFileSync(new URL('../src/roster.json',import.meta.url))),{hypot,max}=Math
let seed=7;Math.random=()=>(seed=seed*16807%2147483647)/2147483647
function play(type,sets,z=1,from=14){
 const m=new Match(squad,{seconds:180,skill:.88},()=>{})
 m.sets=sets;m.start(0);m.dead=null;m.delay=0;m.owner=null
 const side=1,x=type==='throw'?6:47
 for(let i=0;i<30;i++)m.update(1/60,[0,0],false,0)
 m.owner=null;m.travel=null
 for(const p of m.p)if(p.slot&&type==='throw'){p.x=p.x*.5+3;p.z=z*(34-from)*(.55+.45*(p.slot%3)/2)}
 Object.assign(m.b,{x,z:type==='throw'?z*34.6:9,y:.11,vx:0,vy:0,vz:z*4})
 m.stop('x',side,x,type==='throw'?z*34:0,type)
 const before=m.p.map(p=>({x:p.x,z:p.z}));let t=0,fastest=0,ball=0
 for(;m.delay&&t<5;t+=1/60){
  for(const [i,p] of m.p.entries())before[i]={x:p.x,z:p.z}
  const b={...m.b}
  m.update(1/60,[0,0],false,0)
  const last=!m.delay
  if(!last)for(const [i,p] of m.p.entries())fastest=max(fastest,hypot(p.x-before[i].x,p.z-before[i].z)*60)
  else ball=hypot(m.b.x-b.x,m.b.y-b.y,m.b.z-b.z)
 }
 const taker=m.throwIn?.p||m.owner,i=m.p.indexOf(taker)
 return {m,t,fastest,ball,taker,jump:hypot(taker.x-before[i].x,taker.z-before[i].z),jumps:m.p.filter((p,j)=>hypot(p.x-before[j].x,p.z-before[j].z)>1).length}
}
for(const z of [-1,1]){
 const now=play('throw',true,z),old=play('throw',false,z)
 assert(now.m.throwIn&&now.taker.side===1,'somebody of the right team throws in')
 assert(now.jump<.6,`whoever throws in is already there (${now.jump.toFixed(2)} m)`)
 assert(old.jump>2,'without it they jump')
 assert(now.ball<.7,`the ball comes into the hands (${now.ball.toFixed(2)} m)`)
 assert(now.fastest<10.5,`nobody is faster than a sprint (${now.fastest.toFixed(1)} m/s)`)
 assert(now.t<=3.1,'and nobody waits long')
 assert(old.t<1.15,'simulations keep the short wait')
}
const kick=play('clear',true)
assert.equal(kick.taker.slot,0)
assert(kick.jump<.8,`the keeper is at the ball (${kick.jump.toFixed(2)} m)`)
assert(kick.jumps<=2,`hardly anyone jumps (${kick.jumps})`)
// Looking ahead changes nothing in the match itself.
{
 const m=new Match(squad,{seconds:180,skill:.88},()=>{});m.start(0);m.dead=null
 m.stop('x',1,5,34,'throw')
 const {preview}=await import('../src/ready.js'),was=JSON.stringify([m.p.map(p=>[p.x,p.z,p.ang]),m.b,m.stats,m.log,m.delay])
 preview(m)
 assert.equal(JSON.stringify([m.p.map(p=>[p.x,p.z,p.ang]),m.b,m.stats,m.log,m.delay]),was)
 assert(!m.throwIn&&m.restart)
}
// Throw-ins: one opponent per runner, curving around from the wrong side.
// A human defender is never moved by the automatic marking plan.
for(const half of [1,2])for(const side of [0,1])for(const sign of [-1,1])for(const manual of [false,true]){
 const m=new SharedMatch(squad,{seconds:180,skill:.88},()=>{},[0,1])
 m.half=half
 const dir=m.dir(side),x=10*dir,z=34*sign,us=m.teams[side],them=m.teams[1-side]
 for(const p of m.p)Object.assign(p,{x:-20*dir,z:0,vx:0,vz:0})
 Object.assign(us[3],{x,z:33*sign})
 Object.assign(us[4],{x:6*dir,z:28*sign})
 Object.assign(us[5],{x:25*dir,z:29*sign})
 Object.assign(them[2],{x:2*dir,z:31*sign})
 Object.assign(them[3],{x:19*dir,z:32*sign})
 const h=m.humans[1-side]
 h.p=them[manual?2:9]
 const start=[h.p.x,h.p.z]
 m.stop('Touche',side,x,z,'throw');m.delay=0;m.resumePlay()
 const r=m.throwIn,[short,long]=r.options
 assert.equal(short.mark,manual?undefined:them[2])
 assert.equal(long.mark,them[3])
 for(let i=0;i<180;i++){
  m.onlineUpdate(1/90)
  for(const {mate,mark} of r.options)if(mark){
   assert(hypot(mark.x-mate.x,mark.z-mate.z)>.9,'marker circles the receiver')
   assert(hypot(mark.x-x,mark.z-z)>=2,'clear of thrower')
  }
 }
 assert.deepEqual([h.p.x,h.p.z],start)
 assert(long.mate.x*dir>24,'free to run beyond the line for a throw')
 for(const {mate,mark} of r.options)if(mark){
  assert(hypot(mark.x-mate.x,mark.z-mate.z)<3,'close the gap')
 }
}
// Run parallel to the touchline into the thrower's protected space.
for(const x of [-51.9,0,51.9])for(const sign of [-1,1])for(const hz of [30,90]){
 const m=new SharedMatch(squad,{seconds:180,skill:.88},()=>{},[0,1])
 m.stop('Touche',0,x,34*sign,'throw');m.delay=0;m.resumePlay()
 const h=m.humans[1],p=h.p,dir=Math.sign(x)||1
 Object.assign(p,{x:x-dir*4,z:sign*33.92,vx:0,vz:0})
 h.move=[dir,0];h.run=true
 for(let i=0;i<hz;i++){
  const before={x:p.x,z:p.z}
  m.onlineUpdate(1/hz)
  assert(hypot(p.x-before.x,p.z-before.z)*hz<10,'no sideways jump')
  assert(hypot(p.x-x,p.z-34*sign)>=2,'respect throw-in distance')
  assert(Math.abs(p.x)<=52.38&&Math.abs(p.z)<=33.94)
 }
}
// A receiver checks away from a defender standing on the original spot.
for(const sign of [-1,1]){
 const m=new Match(squad,{seconds:180,skill:.88},()=>{})
 const team=m.teams[0],foe=m.teams[1][2]
 for(const p of m.p)Object.assign(p,{x:0,z:0,vx:0,vz:0})
 Object.assign(team[3],{x:0,z:33*sign})
 Object.assign(foe,{x:-4,z:28*sign})
 Object.assign(team[4],{x:-5,z:28*sign})
 m.stop('Touche',0,0,34*sign,'throw');m.delay=0;m.resumePlay()
 const short=m.throwIn.options[0]
 assert(hypot(short.x-foe.x,short.z-foe.z)>2,'check into space')
 for(let i=0;i<90;i++)m.update(1/90,[0,0],false,false)
 assert(hypot(short.mate.x-foe.x,short.mate.z-foe.z)>1)
}
console.log('restarts: throw-in movement, marking, human control and positioning passed')
