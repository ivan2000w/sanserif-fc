import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Match} from '../src/match.js'
import {SharedMatch,packet,receive,input,sides,commands} from '../src/multiplayer.js'
import {GuestMotion} from '../src/guest.js'
import {skills} from '../src/skills.js'
import {variant,moveLabel,launch} from '../src/moves.js'
import {pose,stride} from '../src/motion.js'
import {guideHTML} from '../src/controls.js'
const squad=JSON.parse(readFileSync('./src/roster.json'))
const solo=()=>new Match(squad,{seconds:900,skill:1,fouls:0},()=>{})
const duo=coop=>new SharedMatch(squad,{seconds:900,skill:1,fouls:0},()=>{},sides(coop,2))
const dir2=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b))
// Put the carrier in space, running at `speed` towards the opposing goal.
function carry(m,p,x=0,z=0,speed=7){
 for(const q of m.p){q.x=m.dir(p.side)*(q.side!==p.side?45:q.slot>6?x+12:-45);q.z=q.slot*5-25}
 const dir=m.dir(p.side)
 Object.assign(p,{x:x*dir,z,vx:speed*dir,vz:0,ang:dir*Math.PI/2})
 m.owner=null;m.claim(p);m.guard=0;m.wait=false;m.corner=null
}
// Every pass and shot leaves the foot, alone and online, in either direction.
for(const key of ['Space','KeyC','KeyV','KeyX'])for(let mod=0;mod<4;mod++){
 for(const online of [false,true]){
  const m=online?duo(false):solo(),p=online?m.humans[1].p:m.p[10]
  carry(m,p,10)
  assert(moveLabel(m,p,key,mod).length>2)
  if(online)m.control(1,key,[m.dir(1),0],.6,mod);else m.action(key,[1,0],.6,mod)
  assert(!m.owner);assert.equal(m.travel.p,p)
  assert(m.b.vx*m.dir(p.side)>0);assert(Object.values(m.b).every(Number.isFinite))
  assert.equal(m.travel.kind,key==='KeyX'?'shot':'pass')
  for(let i=0;i<120;i++)online?m.onlineUpdate(1/90):m.update(1/90,[0,0],false,0)
  assert(m.p.every(q=>[q.x,q.z,q.ang].every(Number.isFinite)))
 }
}
const speedOf=(key,mod)=>{const m=solo();carry(m,m.p[10],10);m.action(key,[1,0],.6,mod);return Math.hypot(m.b.vx,m.b.vz)}
assert(speedOf('Space',1)>speedOf('Space',0)*1.1)
assert(speedOf('KeyX',2)<speedOf('KeyX',0)*.7)
// A lob from the wing goes to someone in the box.
{
 const m=solo(),p=m.p[7];carry(m,p,42,-26)
 m.p[8].x=m.p[9].x=0
 Object.assign(m.p[10],{x:44,z:3})
 assert.equal(moveLabel(m,p,'KeyV',0),'Centre')
 m.active=p;m.action('KeyV',[0,0],.5,0)
 assert.equal(m.travel.target,m.p[10]);assert(m.travel.land)
}
// After a one-two the passer runs on.
{
 const m=solo(),p=m.p[8];carry(m,p,0,0,0);Object.assign(m.p[10],{x:12,z:4})
 m.action('Space',[1,.3],.5,2)
 const x=p.x;for(let i=0;i<60;i++)m.update(1/90,[0,0],false,0)
 // From a standing start: three metres in two thirds of a second took no time to get going.
 assert(p.x>x+2)
}
// A blast from 32 m used to be the best shot in the game.
{
 let goals=0
 for(let n=0;n<120;n++){
  const m=solo(),p=m.p[10],k=m.p[11];carry(m,p,20.5,4,0)
  Object.assign(k,{x:49,z:1.5});m.action('KeyX',[1,0],1,0)
  for(let i=0;i<300&&!m.delay&&!m.owner;i++){for(const q of m.p)if(q!==k)q.block=9;m.update(1/90,[0,0],false,0)}
  goals+=m.stats[0].goals
 }
 assert(goals<70,'long shots scored '+goals+' of 120')
}
// The stick picks the skill relative to the run, in both directions of play.
const cases=[[[0,0],0,7,0],[[0,1],0,2,1],[[0,-1],0,7,2],[[-1,0],0,7,3],[[1,0],0,7,4],[[1,0],1,7,5],[[0,1],1,7,6]]
for(const [aim,close,speed,kind] of cases)for(const seat of [0,1]){
 const h=duo(false),g=duo(false),motion=new GuestMotion(),p=h.humans[seat].p,dir=h.dir(seat)
 carry(h,p,0,0,speed)
 h.control(seat,'Skill',[dir,0],.5,close,[aim[0]*dir,aim[1]])
 assert.equal(p.skill.kind,kind)
 let seen=0,now=1000
 const limit=skills[kind].time*90+3
 for(let i=0;i<limit;i++){
  h.onlineUpdate(1/90);now+=1000/90
  assert.equal(h.owner,p)
  assert(Math.hypot(h.b.x-p.x,h.b.z-p.z)<2.4)
  if(p.skill){
   const sample=pose(p,{},1/90,0,h.b,true)
   for(const s of [-1,1])assert(Object.values(stride(sample,s)).every(Number.isFinite))
  }
  if(i%3===0){
   // Both guests and the replaying host see the same feet and ball.
   assert(motion.snapshot(g,JSON.parse(JSON.stringify(packet(h))),1,now))
   assert.equal(g.p[h.p.indexOf(p)].skill?.kind,p.skill?.kind)
   if(p.skill)seen++
  }else motion.advance(g,now,[dir,0],true,0)
  assert(Math.hypot(g.b.x-h.b.x,g.b.z-h.b.z)<1.6)
 }
 assert(seen>3);assert(!p.skill)
 if(kind===3)assert(Math.abs(dir2(p.ang,dir*Math.PI/2))>2)
}
// A fake shot keeps the ball. Skills need the ball, and a pause between two.
{
 const m=solo(),p=m.p[10];carry(m,p)
 m.action('Feint',[1,0]);assert.equal(p.skill.kind,7);assert.equal(m.owner,p)
 for(let i=0;i<40;i++)m.update(1/90,[1,0],false,0)
 assert(!p.skill);m.action('Skill',[0,0],.5,0,[0,0]);assert(!p.skill)
 m.claim(m.p[12]);m.action('Skill',[0,0],.5,0,[0,0]);assert(m.p.every(q=>!q.skill))
}
// Shielding turns the back to the opponent and is shown to guests.
{
 const h=duo(false),g=duo(false),p=h.humans[0].p;carry(h,p,0,0,0)
 Object.assign(h.p[13],{x:2,z:0});h.humans[0].press=2
 for(let i=0;i<30;i++)h.onlineUpdate(1/90)
 assert.equal(h.owner,p);assert(p.shield)
 assert(Math.hypot(h.b.x-h.p[13].x,h.b.z-h.p[13].z)>Math.hypot(p.x-h.p[13].x,p.z-h.p[13].z))
 assert(receive(g,packet(h),1));assert(g.humans[0].p.shield)
}
// The wire format: older six-value inputs still work, bad ones are dropped.
assert.equal(input([1,0,1,0,2,.5]).mod,0)
assert.deepEqual(input([1,0,1,2,commands.indexOf('Skill'),.5,1,0,3]),{power:.5,mod:1,aim:[0,1],move:[1,0],run:true,press:2,out:false,key:'Skill'})
for(const bad of [[1,0,1,0,commands.length,.5],[1,0,1,0,1,.5,4,0,0],[1,0,1,0,1,.5,1],[1,0,1,0,1,.5,1,NaN,0]])assert.equal(input(bad),undefined)
{
 const g=duo(false),data=packet(duo(false))
 assert(!receive(g,{...data,sk:[[40,0,0,1,0,0]]},1));assert(!receive(g,{...data,sk:[[1,99,0,1,0,0]]},1))
}
assert.equal(variant('Space',3).style,variant('Space',1).style)
for(const s of skills)assert(guideHTML.toLowerCase().includes(s.name.toLowerCase()),s.name)
console.log('Passes, crosses, shots, eight skills, shielding and their online copies passed.')
{
 // A bent shot from the goal line itself, or a breath from it, is still a shot.
 for(const off of [0,1e-9,.01,-.01,.3])for(const curl of [-8,8]){
  const b={x:52.6+off,z:9,y:.205,vx:0,vy:0,vz:0};launch(b,52.6,{z:2,flight:.4,height:1,curl,back:0})
  const speed=Math.hypot(b.vx,b.vy,b.vz);assert(speed>5&&speed<45&&Math.abs(b.sy)<330,'from the line: '+speed+' '+b.sy)
 }
}
