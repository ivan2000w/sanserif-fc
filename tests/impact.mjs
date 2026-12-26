import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Match} from '../src/match.js'
import {SharedMatch,packet,receive} from '../src/multiplayer.js'
import {readRig} from '../src/rig.js'
import {joints} from '../src/impact.js'
import squad from '../src/roster.json' with {type:'json'}

const rig=readRig(readFileSync('src/body.sfc'))
assert.equal(rig.joints.length,joints.length)
rig.joints.forEach(({position,parent},i)=>{
 assert.equal(parent,joints[i][3])
 position.toArray().forEach((v,j)=>assert(Math.abs(v-joints[i][j])<1e-5))
})

function pitch(Type=Match){
 const m=new Type(squad,{seconds:90,skill:1},()=>{},[0,1])
 m.wait=false;m.dead=null
 m.p.forEach(p=>Object.assign(p,{x:-30,z:22,vx:0,vz:0}))
 m.owner=null
 m.last=m.teams[1][9]
 m.travel={kind:'shot',p:m.last,age:.3}
 return m
}
function attempt(y,z=0,steps=1){
 const m=pitch()
 Object.assign(m.p[2],{x:0,z:0,ang:-Math.PI/2})
 Object.assign(m.b,{x:-.9,y,z,vx:36,vz:0,vy:0})
 for(let n=0;n<steps;n++)m.ball(.05/steps)
 return m
}
// One long step spans the entire body. Finer steps must give the same outcome.
for(const steps of [1,3,6,12]){
 const direct=attempt(1.25,0,steps)
 assert.equal(direct.last,direct.p[2])
 assert.equal(direct.travel.part,'torso')
 assert(direct.b.x<0&&direct.b.vx<0&&Math.abs(direct.b.vx)<16)
 for(const sign of [-1,1]){
  const {b,travel}=attempt(1.25,sign*.22,steps)
  assert.equal(travel.kind,'loose')
  assert(b.vz*sign>14&&b.vx>0)
  assert(Math.hypot(b.vx,b.vy,b.vz)<36)
 }
 const clear=attempt(2.6,0,steps)
 assert.equal(clear.travel.kind,'shot')
 assert(clear.b.x>.85&&clear.b.vx>35)
}
for(const [y,part] of [[.205,'boot'],[.55,'thigh'],[1.82,'head']])
 assert.equal(attempt(y).travel.part,part)

// Earliest player wins even when listed after the other one.
{
 const m=pitch()
 for(const [i,x] of [[2,.51],[8,-.4]])Object.assign(m.p[i],{x,z:0,ang:-Math.PI/2})
 Object.assign(m.b,{x:-.9,y:1.25,z:0,vx:36,vz:0,vy:0})
 m.ball(.05)
 assert.equal(m.last,m.p[8])
}
// A moving defender can run into a ball even if it is barely moving.
{
 const m=pitch()
 Object.assign(m.p[2],{x:0,z:0,vx:8,ang:Math.PI/2})
 Object.assign(m.b,{x:.12,y:1.25,z:0,vx:0,vz:0,vy:0})
 m.ball(.05)
 assert.equal(m.travel.kind,'loose')
 assert(m.b.vx>1&&m.b.x>.12)
}
for(const dir of [-1,1])for(const [z,y,part] of [[3.66,1,'post'],[-3.66,1,'post'],[0,2.44,'bar']]){
 const m=pitch()
 Object.assign(m.b,{x:51.7*dir,y,z,vx:36*dir,vy:0,vz:0})
 m.ball(.05)
 assert.equal(m.travel.frame,part)
 assert(m.b.vx*dir<0&&!m.delay)
 assert(!m.stats.some(s=>s.goals))
}
// The same planted boot kills a slow touch and deflects a sprint touch.
for(const vx of [4,12]){
 const m=pitch(),p=m.p[10],foe=m.p[13]
 Object.assign(p,{x:0,z:0,ang:Math.PI/2,vx:9,phase:1})
 m.claim(p);m.guard=0
 Object.assign(foe,{x:1.27,z:0,ang:-Math.PI/2})
 m.roll={p,vx,vz:0,vy:0,t:0,T:.3,coming:false,foot:1}
 Object.assign(m.b,{x:.8,z:0,y:.205})
 m.ball(.04)
 assert.equal(m.last,foe)
 if(vx===4)assert.equal(m.owner,foe)
 else{
  assert.equal(m.travel.part,'boot')
  assert(!m.owner&&Math.abs(m.b.vz)>4)
 }
}
// The defender must touch the ball before it has fully crossed the line.
{
 const m=pitch()
 Object.assign(m.p[2],{x:53.2,z:0,ang:-Math.PI/2})
 Object.assign(m.b,{x:52.2,z:0,vx:36,vz:0,vy:0,y:1.25})
 m.ball(.04)
 assert.equal(m.restart.type,'goal')
 assert.equal(m.last,m.teams[1][9])
}
function inbound(Type){
 const m=pitch(Type),p=m.p[10]
 m.last=m.p[9];m.active=p
 Object.assign(p,{x:0,z:0,ang:Math.PI/2})
 m.travel={kind:'pass',target:p,p:m.last,age:.42}
 Object.assign(m.b,{x:-.86,z:0,y:.205,vx:11,vz:0,vy:0})
 return m
}

function tap(m,key,power){
 if(m.humans)m.control(0,key,[1,0],power)
 else m.action(key,[1,0],power)
}
for(const Type of [Match,SharedMatch]){
 // The last accepted button wins. Never fire both commands on a single touch.
 for(const [pass,through] of [['Space',false],['KeyC',true],['KeyV',2]])for(const shot of [true,false]){
  const m=inbound(Type),p=m.p[10]
  Object.assign(m.p[8],{x:10,z:0})
  tap(m,shot?pass:'KeyX',.82)
  tap(m,shot?'KeyX':pass,.35)
  assert.equal(!!p.next,!shot)
  assert.equal(!!p.volley,shot)
  tap(m,'Skill',.6)
  assert.equal((p.next||p.volley).power,.35)
  m.ball(.01)
  assert.equal(m.travel.kind,shot?'shot':'pass')
  if(!shot)assert.equal(m.travel.through,through)
  assert.equal(m.stats[0].shots,Number(shot))
  assert.equal(m.stats[0].passes,1)
  assert(!p.next&&!p.volley)
 }
 // A missed pass can run on past the intended receiver without a collision.
 {
  const m=inbound(Type),p=m.p[10]
  tap(m,'KeyX',.75)
  m.travel.age=1
  m.b.x=4
  m.ball(.01)
  assert.equal(m.travel.kind,'loose')
  assert(!p.volley)
 }
 // A defender's block must cancel the action before anybody wins the rebound.
 for(const key of ['Space','KeyX']){
  const m=inbound(Type),p=m.p[10]
  Object.assign(m.p[15],{x:-1.5,z:0,ang:-Math.PI/2})
  Object.assign(m.b,{x:-2.4,y:1.25,vx:36})
  tap(m,key,.75)
  assert(p.next||p.volley)
  m.ball(.05)
  assert.equal(m.travel.part,'torso')
  assert(!m.owner&&!p.next&&!p.volley&&!p.up)
 }
 {
  const m=inbound(Type),p=m.p[10]
  Object.assign(m.b,{x:-.42,y:1.86,vy:-3,vx:4})
  tap(m,'KeyX',.75)
  assert(p.up&&p.volley)
  tap(m,'Space',.33)
  assert(p.next&&!p.up&&!p.volley)
 }

 for(const q of [.25,.85]){
  const m=inbound(Type)
  if(m.humans)m.control(0,'KeyX',[1,0],q)
  else m.action('KeyX',[1,0],q)
  assert.equal(m.p[10].volley.power,q)
  m.ball(.01)
  assert.equal(m.stats[0].passes,1)
  assert.equal(m.stats[0].shots,1)
  assert.equal(m.travel.kind,'shot')
  assert.equal(m.travel.pace,20+16*q)
 }
 const m=inbound(Type)
 if(m.humans)m.control(0,'Space',[1,0],.84)
 else m.action('Space',[1,0],.84)
 assert.equal(m.p[10].next.power,.84)
 m.claim(m.p[15])
 assert(!m.p[10].next)
}
{
 const host=inbound(SharedMatch),guest=pitch(SharedMatch)
 const data=packet(host)
 assert(receive(guest,data,1))
 assert.equal(guest.travel.target,guest.p[10])
 for(const bad of [{to:22},{to:12},{ric:3},{rv:[1,2,3,4]}])
  assert(!receive(guest,{...data,...bad},1))
 host.ball(.01)
 assert(receive(guest,packet(host),1))
 assert.equal(guest.roll.p,guest.p[10])
 assert(Math.abs(guest.roll.vx-host.roll.vx)<.001)
}
{
 const dry=pitch(),wet=pitch()
 wet.b.wet=1
 for(const m of [dry,wet]){
  Object.assign(m.b,{x:2,z:0,vx:12,vz:0,vy:0,y:.205})
  for(let i=0;i<45;i++)m.ball(1/90)
 }
 assert(wet.b.x>dry.b.x)
}
// A teammate in a shooting lane is solid, even though he is not a receiver.
{
 const m=pitch()
 Object.assign(m.p[4],{x:0,z:0,ang:-Math.PI/2})
 Object.assign(m.b,{x:-.9,z:0,vx:36,vz:0,vy:0,y:1.25})
 m.last=m.travel.p=m.p[10]
 m.ball(.05)
 assert.equal(m.last,m.p[4]);assert(m.b.vx<0)
 Object.assign(m.b,{x:-52.7,z:7})
 assert(m.outOfPlay(-52.4,7))
 assert.equal(m.restart.side,1)
 assert.equal(m.restart.x,-51.85)
}
console.log('Body impacts, glancing blocks, clearance, post and bar, one-touch power and changes of mind, deflection cancellation, guest snapshots and wet grass passed.')

// The height at the instant the whole ball crosses decides the call.
// Ending the same step above or below the bar cannot reverse it.
for(const Type of [Match,SharedMatch])for(const half of [1,2])for(const side of [0,1]){
 for(const steps of [1,2,5,10])for(const [y,vy,call] of [[2.19,6,'goal'],[2.75,-8,'clear'],[2.44,0,'bar']]){
  const m=pitch(Type)
  m.half=half
  const dir=m.dir(side)
  m.last=m.travel.p=m.teams[side][9]
  Object.assign(m.b,{x:dir*52.4,y,z:0,vx:dir*30,vy,vz:0})
  for(let j=0;j<steps&&!m.delay;j++)m.ball(.05/steps)
  assert.equal(m.restart?.type||m.travel?.frame,call)
  assert.equal(m.stats[side].goals,Number(call==='goal'))
  if(m.restart)assert.equal(m.restart.side,1-side)
 }
 // Keeper had committed to a catch. Ball crosses the line first.
 const m=pitch(Type)
 m.half=half;m.opts.loose=0
 const k=m.teams[1-side][0],d=m.dir(side)
 m.last=m.teams[side][9]
 m.travel={kind:'pass',p:m.last,age:.8,hands:{p:k,fists:false}}
 Object.assign(k,{x:d*52.34,z:0})
 Object.assign(m.b,{x:d*52.5,y:1.55,z:0,vx:d*18,vy:-1,vz:0})
 m.ball(.01)
 assert.equal(m.restart?.type,'goal')
 assert.equal(m.stats[side].goals,1)
 assert(!m.owner)
}
console.log('Crossing height, posts and late catches checked at both ends and four step sizes.')
