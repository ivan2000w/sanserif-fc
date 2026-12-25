// Before a throw-in and a goal kick everyone runs to the right place, instead of jumping there.
import assert from 'node:assert/strict'
import {Match} from '../src/match.js'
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
console.log('restarts: everyone runs to their place')
