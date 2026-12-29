import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {formations,standard,refit,readTactic,spotsOf,drawEleven} from '../src/formations.js'
import {Match} from '../src/match.js'
import {SharedMatch,sides} from '../src/multiplayer.js'
const squad=JSON.parse(readFileSync('./src/roster.json')),keys=Object.keys(formations)
const all=list=>assert.deepEqual([...list].sort((a,b)=>a-b),[...Array(11).keys()])

for(const key of keys){
 const {spots,duty,lead,second}=formations[key]
 const count=n=>spots.filter(s=>s.line===n).length
 assert.equal(spots.length,11);all(duty)
 assert.equal(spots[0].pos,'GB');assert.equal(spots[10].pos,'BU')
 assert.equal(count(1),+key[0],key);assert.equal(count(1)+count(2)+count(3),10)
 assert(new Set(lead).size===4&&lead[0]===10&&lead.every(n=>n>0)&&second!==10)
 for(const to of keys){
  all(refit(key,to));assert.equal(refit(key,to)[0],0)
  const back=refit(to,key)
  assert(refit(key,to).every((slot,i)=>back[slot]===i),key+' and back from '+to)
 }
}
// Stored or received choices are never trusted.
for(const bad of [null,{},{formation:'constructor',cast:[1]},{formation:7,cast:Array(11).fill(0)},{formation:'9-0-1',cast:'x'}])
 assert.deepEqual(readTactic(bad),{formation:standard,cast:[...Array(11).keys()]})

// Kick-offs and corners in every formation, for both sides and halves.
for(const key of keys)for(const half of [1,2])for(const side of [0,1]){
 const m=new Match(squad,{seconds:90,skill:1,tactics:[{formation:key},{formation:key}]},()=>{})
 m.half=half;m.start(side)
 for(const p of m.p){
  if(p!==m.owner)assert(p.x*m.dir(p.side)<0,'own half at kick-off')
  if(p.side!==side)assert(Math.hypot(p.x,p.z)>9.15,'outside the circle '+key+p.slot)
 }
 m.restart={side,x:51.85*m.dir(side),z:33.65};m.resumePlay()
 assert.equal(m.corner.box.length,5)
 assert.equal(m.corner.spots.size,19,key) // everyone but the taker and both goalkeepers
}

// The line-up follows changes made in the pause menu.
const list=structuredClone(squad),m=new Match(list,{seconds:90,skill:1},()=>{})
;[list[3],list[20]]=[list[20],list[3]];m.shape(0,'3-4-3');m.lineup()
assert.equal(m.p[3].id,20);assert.equal(m.p[3].post,spotsOf('3-4-3')[3]);assert.equal(m.p[14].post,spotsOf(standard)[3])

// Online: any character anywhere, four different players, whole matches.
const cast=[10,9,8,7,6,5,4,3,2,1,0]
for(const key of keys){
 const o=new SharedMatch(squad,{seconds:45,skill:1,tactics:[{formation:key},{formation:key,cast}]},()=>{},sides(false,4))
 assert.equal(new Set(o.humans.map(h=>h.p)).size,4)
 assert.equal(o.p[11].name,'Père Noël');assert.equal(new Set(o.p.map(p=>p.side*100+p.id)).size,22)
 o.humans.forEach((h,i)=>o.setAway(i,true))
 const mean=Array(11).fill(0);let n=0
 while(!o.over){
  if(o.interval)o.second()
  o.update(1/60,[0,0],false,false);n++
  for(let i=0;i<11;i++){assert(Number.isFinite(o.p[i].x+o.p[i].z));mean[i]+=o.p[i].x*o.dir(0)}
 }
 const line=k=>{const r=mean.filter((_,i)=>o.p[i].post.line===k);return r.reduce((a,b)=>a+b)/r.length/n}
 assert(line(1)<line(2)&&line(2)<line(3),'shape held in '+key)
}
// The ball of a corner lies inside the lines and still, and comes into the box.
for(const side of [0,1])for(const end of [-33.65,33.65]){
 const m=new Match(structuredClone(squad),{seconds:180,skill:1},()=>{});m.dead=null;m.wait=false
 m.stop('Corner',side,m.dir(side)*51.85,end);m.delay=0;m.resumePlay()
 const taken=m.corner,x=m.b.x,z=m.b.z;assert(Math.abs(x)<52&&Math.abs(z)<33.7,x+' '+z)
 for(let i=0;i<60;i++){m.update(1/60,[0,0]);assert(Math.hypot(m.b.x-x,m.b.z-z)<.02,[side,end,i,x,z,m.b.x,m.b.z,m.owner?.slot].join(' '))}
 if(!side)m.action('KeyV',[0,0],.45)
 let near=99;for(let i=0;i<150&&!m.delay;i++){m.update(1/60,[0,0]);near=Math.min(near,Math.abs(m.b.z))}
 assert(taken.taken&&near<16,'corner not delivered '+[side,end,taken.taken,near])
}
console.log('Six formations, kick-offs, corners, line-up changes and full matches passed.')

// The drawn eleven: eleven different players, nobody who is out, a goalkeeper
// in goal, and everyone in or next to their usual place.
{
 const seen=new Set(),firsts=new Set()
 for(const key of keys)for(let n=0;n<300;n++){
  const team=drawEleven(key,squad,[21,2]),ids=team.map(p=>p.id)
  assert.equal(new Set(ids).size,11);assert(!ids.includes(21)&&!ids.includes(2))
  assert(team.every((p,i)=>(p.role==='GB')===!i),'goalkeeper in goal only')
  spotsOf(key).forEach(({pos,line},i)=>{
   if(pos==='BU')assert.equal(team[i].role,'BU')
   if(pos==='DC')assert(['DC','DD'].includes(team[i].role))
   if(line===1)assert(team[i].role[0]==='D',key+' '+pos+' '+team[i].role)
  })
  ids.forEach(id=>seen.add(id));firsts.add(ids.join())
 }
 assert.equal(seen.size,30,'everybody gets a turn');assert(firsts.size>1700)
 // With both goalkeepers and most of the squad out it still finds eleven.
 assert.equal(new Set(drawEleven('5-3-2',squad,[0,16,...Array(18).keys()]).filter(Boolean)).size,11)
}
