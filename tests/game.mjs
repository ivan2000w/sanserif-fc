import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {SharedMatch,packet,receive,sides,input} from '../src/multiplayer.js'
const squad=JSON.parse(readFileSync('./src/roster.json'))
const allowed='id no name full role lock sheets starts goals assists clean mvp cards k'.split(' ')
assert.equal(squad.length,32)
assert.equal(new Set(squad.map(p=>p.no)).size,32)
for(const p of squad){
 assert(Object.keys(p).every(k=>allowed.includes(k)))
 assert(readFileSync('./assets/portraits/'+p.id+'.webp').length>2000)
}
const match=(co,n)=>new SharedMatch(squad,{seconds:45,skill:1},()=>{},sides(co,n))
for(const coop of [false,true])for(const n of [2,3,4]){
 const host=match(coop,n),guest=match(coop,n)
 assert.equal(host.humans[0].p,host.owner)
 const peer=host.humans[1]
 if(coop){
  const other=peer.p
  host.fire('pass',other)
  assert.equal(peer.p,other)
  host.claim(other)
  host.control(0,'KeyX',[1,0]);assert.equal(host.owner,other)
  host.control(1,'KeyX',[1,0]);assert.equal(host.stats[0].shots,1)
 }else{
  host.start(1);assert.equal(host.owner,peer.p)
  host.control(1,'KeyX',[-1,0]);assert.equal(host.stats[1].shots,1);assert(host.b.vx<0)
 }
 host.start(0)
 for(let i=0;i<24000&&!host.over;i++){
  if(host.interval)host.second()
  host.humans.forEach((h,j)=>{
   h.move=[h.side?-1:1,0];h.press=true
   if(h.p===host.owner&&(host.wait||i%125===0))host.control(j,Math.abs(h.p.x)>32&&h.p.slot?'KeyX':'Space',h.move)
   else if(i%240===0)host.control(j,'Space',h.move)
  })
  host.onlineUpdate(1/90)
  assert.equal(new Set(host.humans.map(h=>h.p)).size,n)
  if(i%15===0){
   assert(receive(guest,JSON.parse(JSON.stringify(packet(host))),n-1))
   assert.equal(guest.active.side,host.humans[n-1].side)
   assert.equal(guest.stats[0].goals,host.stats[0].goals)
   assert.equal(guest.stats[1].goals,host.stats[1].goals)
  }
 }
 assert(host.over);assert(!receive(guest,{},0))
 console.log(n,'players',coop?'co-op':'versus','completed')
}
assert.equal(input([NaN,1,1,1,1]),undefined)
console.log('Validated roster, human controls, team changes, full matches and snapshots.')

import {headGeometry} from '../src/head.js'
import {looks} from '../src/looks.js'
import {cadence,pose,stride} from '../src/motion.js'
import {level} from '../src/power.js'
import {setupPK,pick,advancePK} from '../src/penalties.js'
import {Match} from '../src/match.js'
assert.equal(looks.length,squad.length)
for(const look of looks){
 const mesh=headGeometry(look)
 for(const attr of Object.values(mesh.attributes))assert(attr.array.every(Number.isFinite))
 mesh.dispose()
}
for(let v of [0,.2,1,4,7,9.25]){
 const memory={},player={id:3,vx:v,vz:0,ang:1,x:0,z:0,kick:0,slot:2}
 for(let i=0;i<180;i++){
  player.phase=i*cadence(v)/60
  const sample=pose(player,memory,1/60,i/60,{x:2,z:1},false)
  for(let sign of [-1,1]){
   const leg=stride(sample,sign)
   assert(Object.values(leg).every(Number.isFinite))
   assert(leg.lower>=leg.upper)
   const ankle=sample.hip-.43*(Math.cos(leg.upper)+Math.cos(leg.lower))
   assert(ankle>.069)
  }
 }
}
assert.equal(level(-10),0);assert.equal(level(425),.5);assert.equal(level(1500),1)
assert.equal(input([0,0,1,0,2,1.1]),undefined)
assert.equal(input([0,0,1,0,2,.37]).power,.37)
function attempt(key,power,online){
 let m=online?match(false,2):new Match(squad,{seconds:90,skill:1},()=>{})
 if(online){m.start(1);m.control(1,key,[-1,0],power)}
 else m.action(key,[1,0],power)
 assert(!m.owner)
 return Math.hypot(m.b.vx,m.b.vz)
}
for(const online of [false,true])for(const key of ['KeyX','Space','KeyV','KeyC']){
 assert(attempt(key,1,online)>attempt(key,0,online))
}
function penalty(power){
 const m=match(false,2)
 setupPK(m);pick(m,-1,true,power)
 for(let i=0;i<64;i++)advancePK(m,.01)
 assert.equal(m.pk.stage,'kick')
 return m.b.vx
}
assert(penalty(1)>penalty(0))
console.log('32 head meshes, foot placement, solo and guest shot/pass power and penalties passed.')
