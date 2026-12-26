import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Match} from '../src/match.js'
import {SharedMatch,packet,receive} from '../src/multiplayer.js'
import {organiseSupport} from '../src/support.js'
import {cutsAcross,margin} from '../src/lane.js'
const squad=JSON.parse(readFileSync(new URL('../src/roster.json',import.meta.url)))
// A runner ahead, and optionally an opponent standing right in the way.
function scene(opts={},foe){
 const m=new Match(structuredClone(squad),{seconds:180,skill:1,fouls:0,loose:0,offside:0,air:0,shoulder:0,...opts},()=>{}),d=m.dir(0)
 m.dead=null;m.wait=false
 for(const p of m.p)Object.assign(p,{x:-d*45,z:p.side?30:-30,vx:0,vz:0})
 const a=m.teams[0][8],q=m.teams[0][9]
 Object.assign(a,{x:0,z:0});Object.assign(q,{x:d*13,z:1,vx:d*5})
 if(foe)Object.assign(m.teams[1][5],{x:d*foe[0],z:foe[1]})
 m.claim(a);m.active=a;m.follow();q.call=2;return {m,a,q,d}
}
const play=s=>{s.m.fire('pass',s.q,[s.d,0],true,.45);const {lead}=s.m.travel;let n=0
 while(!s.m.owner&&n++<240)s.m.update(1/60,[0,0],false,0);return {lead,owner:s.m.owner}}
{
 const open=play(scene()),same=play(scene({lane:0}))
 assert.deepEqual(open.lead,same.lead,'an open way stays as it was');assert(open.lead)
}
{
 const shut=scene({lane:0},[7,.6]),old=play(shut);assert.equal(old.owner?.side,1,'straight into the opponent')
 const s=scene({},[7,.6]),{lead,owner}=play(s);assert.equal(owner,s.q,'threaded past the opponent')
 assert(Math.abs(lead.z-old.lead.z)<=6.1&&s.d*lead.x>13,'still about where the runner is going')
}
{
 const {m,a,d}=scene({},[7,0]);assert(margin(m,a,{x:d*16,z:0},19)<0);assert(margin(m,a,{x:d*8,z:-14},19)>.5)
}
console.log('Verified through balls that find the open lane.')

// Same choice from the host, a guest preview and the actual pass after changing ends.
for(const half of [1,2])for(const side of [0,1]){
 const make=()=>new SharedMatch(squad,{seconds:90,skill:1,fouls:0},()=>{},[0,1])
 const m=make(),guest=make()
 m.half=half;m.wait=false;m.dead=null
 const d=m.dir(side)
 for(const q of m.p)Object.assign(q,{x:q.side===side?-45*d:45*d,z:q.slot*5-25,vx:0,vz:0,block:0})
 const [p,a,b]=m.teams[side].slice(8),f=m.teams[1-side][5]
 Object.assign(p,{x:0,z:0,ang:d*Math.PI/2})
 Object.assign(a,{x:14*d,z:0});Object.assign(b,{x:14*d,z:-6})
 m.claim(p);m.humans[side].p=p;m.follow()
 for(const [z,vz,power,mod,expected] of [[3.25,-7.6,.55,0,b],[0,7.6,.55,0,a],[0,0,.55,0,b],[4.45,-7,.15,0,b],[4.45,-7,1,1,a]]){
  Object.assign(f,{x:7*d,z,vz})
  assert.equal(cutsAcross(m,p,a,power,!!mod),expected===b)
  assert.equal(m.receiver(p,'Space',[d,0],mod,power),expected)
  assert(receive(guest,packet(m),side))
  assert.equal(guest.receiver(guest.owner,'Space',[d,0],mod,power).slot,expected.slot)
 }
 Object.assign(f,{z:3.25,vz:-7.6})
 m.control(side,'Space',[d,0],.55)
 assert.equal(m.travel.target,b)
 for(let i=0;i<110&&!m.owner&&m.travel?.kind==='pass';i++){
  f.z+=f.vz/90
  m.ball(1/90)
 }
 assert.equal(m.owner,b)
 m.claim(p);m.humans[side].p=p;m.follow()
 // A runner offside by 70 cm cannot advertise himself or win a neutral pass.
 for(const q of m.teams[1-side])Object.assign(q,{x:(q.slot?13.3:48)*d,z:18,vz:0})
 Object.assign(b,{x:8*d,z:-9});a.sent={until:6}
 m.nextCall=0;organiseSupport(m)
 assert(!a.call)
 a.call=2
 assert.notEqual(m.passTarget(p,[0,0],true),a)
 // A deliberate pass can still be mistimed.
 assert.equal(m.passTarget(p,[d,0]),a)
 // After a long wait on a goal kick the same runner can legally receive.
 const k=m.teams[side][0]
 m.claim(k);m.humans[side].p=k;m.dead={kind:'goal',p:k};m.time=5;m.follow();a.call=2
 assert.equal(m.passTarget(k,[0,0],true),a)
 m.fire('pass',a,[d,0],true,.8)
 assert(!m.ahead)
}
console.log('Checked moving defenders, power, guest pass markers, offside calls and goal kicks.')
