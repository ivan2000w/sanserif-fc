// The goalkeeper faces the ball, stands still while it is far away, and squares
// up for a shot.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {Match} from '../src/match.js'
import {shuffle} from '../src/guard.js'
const squad=JSON.parse(fs.readFileSync(new URL('../src/roster.json',import.meta.url)))
const turn=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b))
for(const side of [0,1]){
 const m=new Match(structuredClone(squad),{seconds:900,skill:1,fouls:0},()=>{}),k=m.teams[side][0],dir=m.dir(side),front=dir*Math.PI/2
 m.wait=false;m.dead=null;m.elapsed=9;m.owner=null;m.travel=null
 const keep=(x,z,s)=>{let steps=0,most=0;for(let i=0;i<s*90;i++){m.elapsed+=1/90;Object.assign(m.b,{x,z:z+Math.sin(i/14)*.8,vx:0,vz:0});m.owner=m.teams[1-side][9];Object.assign(m.owner,{x,z:m.b.z});const a=k.ang;m.bot(k,1/90,null);steps+=Math.hypot(k.vx,k.vz)>.3;most=Math.max(most,Math.abs(turn(k.ang,a)))}return {steps,most}}
 // Ball out on the wing: he turns that way, never away from the pitch.
 for(const z of [-28,28]){
  keep(-dir*24,z,4)
  const off=turn(k.ang,front),want=turn(Math.atan2(m.b.x-k.x,m.b.z-k.z),front)
  assert(Math.abs(off)<=.96);assert(Math.abs(off-want)<.12,`faces the ball: ${off} ${want}`)
 }
 // A few touches of a far ball are no reason to move.
 keep(dir*20,4,6);const {steps,most}=keep(dir*20,4,4);assert.equal(steps,0);assert(most<.15)
 // A shot: square within a quarter of a second.
 keep(-dir*24,-28,3);m.owner=null;m.travel={kind:'shot',p:m.teams[1-side][9],age:0}
 for(let i=0;i<27;i++){m.elapsed+=1/90;Object.assign(m.b,{x:-dir*24,z:-20,vx:0,vz:0});m.bot(k,1/90,null)}
 assert(Math.abs(turn(k.ang,front))<.12,`square: ${turn(k.ang,front)}`)
}
// A tipped ball doesn't turn a diving goalkeeper round in mid-air, and he flies on.
for(const side of [0,1]){
 const m=new Match(structuredClone(squad),{seconds:900,skill:1,fouls:0},()=>{}),k=m.teams[side][0],dir=m.dir(side),front=dir*Math.PI/2
 m.wait=false;m.dead=null;m.elapsed=9;m.owner=null;Object.assign(k,{x:-dir*51,z:0,vx:0,vz:4,ang:front,act:{k:7,t:.1,s:1,h:.4}})
 m.travel={kind:'parry',p:m.teams[1-side][9],age:0};let far=0
 for(let i=0;i<60;i++){m.elapsed+=1/90;k.act.t+=1/90;Object.assign(m.b,{x:-dir*50,z:3+i*.1,vx:0,vz:6,y:.3});m.bot(k,1/90,null);far=Math.max(far,Math.abs(turn(k.ang,front)))}
 assert(far<.01,`turned by ${far}`);assert(k.z>.9&&k.z<2.4,`flew ${k.z}`)
}
console.log('guard ok')
{
 // The clock starts again at half-time: his place must not be worked out from
 // the time before that.
 for(const late of [30,600]){
  const m=new Match(structuredClone(squad),{seconds:180,skill:1},()=>{}),k=m.teams[1][0],step=()=>shuffle(m,k,m.dir(1)*-51,0,4,1/60)
  m.elapsed=late;step();m.elapsed=.02;step();m.elapsed=.04;step()
  assert(Math.hypot(k.guard.x+m.dir(1)*51,k.guard.z)<20,'stays by his goal: '+k.guard.x+' '+k.guard.z)
  m.elapsed=late;step();m.second();assert.equal(k.guard,undefined)
 }
}
