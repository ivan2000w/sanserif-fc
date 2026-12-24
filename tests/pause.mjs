import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Match} from '../src/match.js'
import {SharedMatch,packet,receive,sides} from '../src/multiplayer.js'
import {GuestMotion} from '../src/guest.js'
import {missDelay} from '../src/pause.js'
import {begin,doing,SLIDE,REGRET} from '../src/acts.js'

const squad=JSON.parse(readFileSync(new URL('../src/roster.json',import.meta.url)))
const dt=1/60,solo=()=>{const m=new Match(squad,{seconds:90,skill:1,fouls:0},()=>{});m.wait=false;return m}
const leave=(m,kind,b)=>{
 const p=m.teams[0][8]
 m.owner=null;m.last=p;m.travel={kind,p,age:1,target:null};Object.assign(m.b,{y:.3,vy:0,...b});m.ball(.03)
 assert(m.delay>0);return p
}
{
 // Out for a throw-in: nobody freezes, nobody leaves the pitch, and the ball
 // runs into the hoardings instead of stopping on the line.
 const m=solo(),runner=m.teams[0][5],still=m.teams[1][4],slider=m.teams[1][6]
 Object.assign(runner,{x:0,z:0,vx:7,vz:0});Object.assign(still,{vx:0,vz:0});Object.assign(slider,{vx:6,vz:0});begin(slider,SLIDE)
 leave(m,'pass',{x:0,z:33.99,vx:2,vz:12})
 const at=[still.x,still.z],phase=runner.phase;let x=runner.x,v=7
 while(m.delay>dt*2){
  m.update(dt,[0,0])
  assert(runner.x>x&&runner.vx<=v);x=runner.x;v=runner.vx
  assert(m.p.every(p=>p.off||Math.abs(p.x)<=52.4&&Math.abs(p.z)<=33.95))
 }
 assert(v>1&&v<2.5&&runner.phase>phase,'down to a walk')
 assert.deepEqual([still.x,still.z],at);assert(Math.abs(slider.vx)<.6,'a slide ends on the ground')
 assert(m.b.z>36&&m.b.z<=38.71,'the ball rolls on')
 for(let i=0;i<4;i++)m.update(dt,[0,0])
 assert(m.throwIn&&!m.p.some(p=>p.act))
}
{
 // The one who shot wide feels it, a goal is not a miss.
 const m=solo(),end=m.dir(0),p=leave(m,'shot',{x:end*52.6,z:7,vx:end*20,vz:0})
 assert(doing(p,REGRET));assert.equal(m.delay,missDelay)
 const g=solo(),q=leave(g,'shot',{x:end*52.6,z:0,vx:end*20,vz:0})
 assert.equal(g.restart.type,'goal');assert(!doing(q,REGRET))
 const before=JSON.stringify([g.b,g.p.map(p=>[p.x,p.z])]);g.update(dt,[0,0])
 assert.equal(JSON.stringify([g.b,g.p.map(p=>[p.x,p.z])]),before,'the scene plays the goal itself')
}
{
 // A guest sees the same: movement goes on, the stick does nothing.
 const make=()=>new SharedMatch(squad,{seconds:90,skill:1,fouls:0},()=>{},sides(true,2))
 const h=make(),g=make(),motion=new GuestMotion();h.wait=false
 const mine=h.humans[1].p;Object.assign(mine,{x:-5,z:0,vx:5,vz:0})
 let now=0
 const frame=()=>{const seq=motion.record(now,[0,-1],true,false),d=packet(h);d.ack=[null,[seq,0]];assert(motion.snapshot(g,d,1,now))}
 frame()
 h.owner=null;h.last=h.teams[0][8];h.travel={kind:'pass',p:h.last,age:1,target:null};Object.assign(h.b,{x:0,z:33.99,y:.3,vx:0,vy:0,vz:9});h.ball(.03)
 const x=mine.x,z=mine.z
 for(let i=0;i<40;i++){
  now+=1000/60;h.onlineUpdate(dt);if(i%3===0)frame()
  motion.advance(g,now,[0,-1],true,false)
 }
 assert(h.delay>0&&g.active.x>x+.5&&Math.abs(g.active.x-mine.x)<.3,'walks on')
 assert(Math.abs(g.active.z-z)<.1,'the stick is dead')
 assert(g.b.z>34.5&&Math.abs(g.b.z-h.b.z)<.6,'ball rolls on for guests')
}
{
 // The leg goes back before a volley, and comes down if the ball never comes.
 for(const lost of [false,true]){
  const m=solo(),p=m.teams[0][9],end=m.dir(0);m.bot=()=>{}
  for(const q of m.p)if(q!==p){q.x=-end*40;q.z=q.slot*2}
  Object.assign(p,{x:end*38,z:0,vx:0,vz:0});m.active=m.teams[0][3]
  m.owner=null;m.last=m.teams[0][7];m.travel={kind:'pass',p:m.last,target:p,age:.5}
  Object.assign(m.b,{x:p.x,z:10,y:.8,vx:0,vz:-13,vy:3});p.volley={until:m.elapsed+2,move:[0,0]}
  let most=0
  for(let i=0;i<60&&!m.owner&&m.travel.kind==='pass';i++){
   m.update(dt,[0,0]);most=Math.max(most,p.windup||0)
   if(lost&&most>.5){m.b.vz=13;break}
  }
  assert(most>.5)
  if(!lost)assert.equal(m.travel.kind,'shot')
  for(let i=0;i<4;i++)m.update(dt,[0,0])
  assert(!p.windup)
 }
}
console.log('Players walk on, shooters react and the ball rolls out while play is stopped, for guests too.')
