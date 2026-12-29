import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Match} from '../src/match.js'
import {SharedMatch,packet,receive,sides} from '../src/multiplayer.js'
import {setupPK,pick,advancePK} from '../src/penalties.js'
import {rebound,parry} from '../src/rebound.js'
import {grade} from '../src/level.js'
import {rounds,rivals,levelIn,readCup,cupSettings,finalScore,won,advance,otherResults} from '../src/cup.js'
import {isStar} from '../src/character.js'
import {Replay} from '../src/replay.js'
import {best} from '../src/report.js'
import {tales} from '../src/tales.js'
import {taleGeometry} from '../src/taleHeads.js'
const squad=JSON.parse(readFileSync('./src/roster.json'))
const solo=(opts={},fx=()=>{})=>new Match(squad,{seconds:90,skill:1,...opts},fx)
const dt=1/90
const seeded=(run,seed=7)=>{const real=Math.random;Math.random=()=>(seed=seed*16807%2147483647)/2147483647;try{run()}finally{Math.random=real}}

// Woodwork: both posts, the bar, and clean goals, at both ends.
for(const end of [-1,1]){
 const shot=(z,y)=>{
  const m=solo()
  m.owner=null;m.last=m.p[10];m.travel={kind:'shot',p:m.last,age:.5}
  Object.assign(m.b,{x:end*52.6,y,z,vx:end*25,vz:0,vy:0})
  return [rebound(m,end*52.3,z),m]
 }
 for(const [z,y] of [[3.66,1],[-3.66,1],[0,2.44]]){
  const [hit,m]=shot(z,y)
  assert(hit&&m.b.vx*end<0&&Math.abs(m.b.x)<52.5&&m.travel.kind==='rebound')
 }
 for(const [z,y] of [[0,1],[3.2,1],[5,1],[0,3.2]])assert(!shot(z,y)[0])
}
// A parry never turns into an own goal: follow it until it is claimed or out.
seeded(()=>{
 let count=0,corners=0
 for(let i=0;i<3000;i++){
  const m=solo(),keeper=m.p[11]
  for(const p of m.p)if(p!==keeper)p.block=9
  m.owner=null;m.last=m.p[10]
  m.travel={kind:'shot',p:m.last,age:.5}
  const z=(Math.random()-.5)*7
  Object.assign(keeper,{x:51.2,z:z+(Math.random()-.5)*2})
  Object.assign(m.b,{x:50+Math.random()*2.3,y:Math.random()*2,z,vx:33,vz:0,vy:0})
  if(!parry(m,keeper))continue
  count++
  keeper.block=9
  for(let j=0;j<200&&!m.delay;j++)m.ball(dt)
  assert.equal(m.stats[0].goals+m.stats[1].goals,0)
  if(m.restart?.side===0&&Math.abs(m.restart.x)>51)corners++
 }
 assert(count>300&&corners>count*.2)
})

// Corners: positions, delivery and a first-time finish, for each side and end.
seeded(()=>{
 const tried=[0,0]
 for(const half of [1,2])for(const side of [0,1])for(const flag of [-1,1]){
  let headed=0
  for(let n=0;n<12;n++){
   const m=solo();m.half=half
   const end=m.dir(side)
   m.last=m.teams[1-side][0];m.stop('Corner',side,end*51.85,flag*33.65);m.delay=0;m.resumePlay()
   assert.equal(m.owner.side,side);assert.equal(m.corner.p,m.owner);assert.equal(m.restartName,'Corner')
   assert(m.teams[side].filter(p=>end*p.x>38&&Math.abs(p.z)<8).length>=4)
   for(const p of m.p)assert(Math.abs(p.x)<=52.5&&Math.abs(p.z)<=34,[half,side,flag,p.side,p.slot,p.x,p.z].join())
   if(side===0){
    // Steering while aiming must not walk the taker off the pitch.
    for(let i=0;i<60;i++)m.update(dt,[end,0],false,false)
    assert(m.wait&&m.owner===m.corner.p)
    m.action('KeyV',[0,0],.5)
    assert(m.travel.land&&m.active===m.travel.target)
    m.action('KeyX',[0,1])
    assert(m.active.volley)
   }
   const shots=m.stats[side].shots
   for(let i=0;i<420&&!m.delay;i++)m.update(dt,[0,0],false,false)
   assert(!m.corner||m.delay,'corner released')
   if(m.stats[side].shots>shots)headed++
  }
  tried[side]+=headed
 }
 // Defended: a good number reach a head, and by no means all.
 for(const n of tried)assert(n>=8&&n<=38,'corners of 48 that gave a shot '+tried)
})
// Guests see an online corner without any new packet fields.
{
 const host=new SharedMatch(squad,{seconds:45,skill:1},()=>{},sides(false,2)),guest=new SharedMatch(squad,{seconds:45,skill:1},()=>{},sides(false,2))
 host.last=host.teams[1][0];host.stop('Corner',0,51.85,33.65);host.delay=0;host.resumePlay()
 host.humans[0].move=[1,0]
 for(let i=0;i<60;i++)host.onlineUpdate(dt)
 assert(host.wait&&host.corner)
 assert(receive(guest,JSON.parse(JSON.stringify(packet(host))),1))
 host.control(0,'KeyV',[0,0],.5);assert(host.travel.land&&!host.wait)
}

// A match finishes while the game plays for an absent friend, who can return.
seeded(()=>{
 for(const coop of [false,true])for(const n of [2,4]){
  const m=new SharedMatch(squad,{seconds:45,skill:1},()=>{},sides(coop,n))
  m.setAway(1,true)
  let touches=0
  for(let i=0;i<30000&&!m.over;i++){
   if(m.interval)m.second()
   if(i===5000){m.setAway(1,false);assert.equal(new Set(m.humans.map(h=>h.p)).size,n);assert(m.humans[1].p.slot)}
   if(i===5200)m.setAway(1,true)
   for(const [j,h] of m.humans.entries())if(!h.away&&m.wait&&m.owner===h.p)m.control(j,'Space',[0,0],.5)
   m.onlineUpdate(dt);if(m.owner?.side===m.humans[1].side)touches++
  }
  assert(m.over&&touches>200)
 }
})

// Assists, scorer and man of the match.
{
 const m=solo(),[a,b]=[m.p[8],m.p[10]]
 m.owner=null;m.claim(a);m.fire('pass',b);m.claim(b)
 m.owner=null;m.last=b;m.travel={kind:'shot',p:b,age:.2}
 Object.assign(m.b,{x:52.62,y:.3,z:0,vx:0,vy:0,vz:0});m.ball(.01)
 assert.deepEqual(m.log[0].slice(2),[b.name,a.name])
 assert.equal(best(m).id,b.id);assert(best(m).text.startsWith('1 but'))
}

// Cup: results, storage and difficulty.
{
 let cup=readCup(null)
 {
  const all=rounds.map((_,round)=>cupSettings({round},{skill:1,tactics:[{formation:'4-4-2'}]}))
  assert.equal(new Set(all.map(o=>o.tactics[1].formation)).size,3);assert.equal(new Set(all.map(o=>o.weather)).size,3)
  for(const o of all){
   const m=new Match(squad,{...o,seconds:90},()=>{})
   assert.equal(m.shapes[0],'4-4-2');assert.deepEqual(m.cast,o.rival.cast);assert.equal(m.p.filter(p=>isStar(m,p)).length,1)
  }
  const facts={scorers:[[4,2]],bans:[7]},r=advance(readCup(null),{goals:[2,0],pens:null},facts).cup
  assert.deepEqual(r.scorers,{4:2});assert.deepEqual(readCup(JSON.stringify(r)),r)
  assert.deepEqual(advance(r,{goals:[1,0],pens:null},{scorers:[[4,1],[2,1]],bans:[]}).cup.scorers,{2:1,4:3})
  assert.deepEqual(readCup(JSON.stringify({...r,bans:[99,'x',7],scorers:{4:2,77:1,a:3}})),r)
  const old={round:1,results:[{goals:[1,0],pens:null}],titles:2};assert.equal(readCup(JSON.stringify(old)).round,1)
  assert.equal(otherResults(readCup(null)).length,0);assert.equal(otherResults(r).length,3)
 }
 assert.deepEqual(rounds.map((_,round)=>cupSettings({round},{skill:1}).skill),[.9,1,1.1])
 // Harder from round to round at every difficulty, most clearly on the easy
 // ones, and shown as such.
 for(let skill=.66;skill<=1.26;skill+=.02){
  const at=rounds.map((_,round)=>levelIn(round,skill)),shown=at.map(at=>grade({at}))
  assert(at[1]-at[0]>.05&&at[2]-at[1]>.05,skill+': '+at);assert(shown[0]<shown[1]&&shown[1]<=shown[2],skill+': '+shown)
  assert(at[2]<=1.3&&(skill>.95||at[2]-at[0]>=.2),skill+': '+at)
 }
 assert.equal(advance({...cup,round:1,results:[{goals:[1,0],pens:null}]},{goals:[0,1],pens:null}).cup.round,0)
 for(const [i,score] of [{goals:[2,1],pens:null},{goals:[1,1],pens:[5,4]},{goals:[3,0],pens:null}].entries()){
  const next=advance(cup,score);cup=readCup(JSON.stringify(next.cup))
  assert.deepEqual(cup,next.cup);assert.equal(next.state,i===2?'champion':'through')
 }
 assert.equal(cup.titles,1);assert.equal(cup.round,0)
 for(const bad of ['','{}','{"round":9,"results":[]}','{"round":1,"results":[{}]}','[1]','{"round":1,"results":[null]}'])assert.equal(readCup(bad).round,0)
}
// A drawn match goes to penalties and keeps both scores.
seeded(()=>{
 for(let n=0;n<20;n++){
  const m=solo({rival:rivals.blancs});m.stats.forEach(s=>s.goals=2);m.over=true;m.half=2
  setupPK(m);assert(!m.over)
  for(let i=0;i<40000&&!m.over;i++){if(m.pk.stage==='aim')pick(m,Math.floor(Math.random()*3)-1,false,.6);advancePK(m,1/60)}
  const s=finalScore(m)
  assert(m.over);assert.deepEqual(s.goals,[2,2]);assert.notEqual(s.pens[0],s.pens[1]);assert.equal(won(s),s.pens[0]>s.pens[1])
 }
})
// The replay restores the live match exactly and ends by itself.
{
 const m=solo(),r=new Replay();m.wait=false
 for(let i=0;i<120;i++){m.update(1/60,[1,0],true,false);r.record(m)}
 m.owner=null;m.last=m.p[10];m.travel={kind:'shot',p:m.last,age:.2}
 Object.assign(m.b,{x:52.62,y:.3,z:0,vx:0,vy:0,vz:0});m.delay=0;m.ball(.01)
 m.delay=.05
 assert(r.ready(m));r.start(m)
 const state=()=>JSON.stringify([m.p.map(p=>[p.x,p.z,p.ang,p.phase,p.kick]),m.b,m.delay,m.elapsed])
 const before=state();let frames=0,moved=new Set(),views=new Set()
 while(r.playing&&frames++<2000){r.step(m,1/60,(scene,who)=>{views.add(scene.shot.view);moved.add(m.b.x.toFixed(1));assert.equal(who,m.p[10]);assert.equal(scene.wait,false)});assert.equal(state(),before)}
 assert(frames>60&&frames<900&&moved.size>4);assert(!r.ready(m))
 assert.deepEqual([...views],['behind','net'])
}
// The camera starts from the strike, not from the pass before it, and a goal
// against gets one pass. Online the replay fits inside the celebration.
{
 for(const online of [false,true]){
  const m=solo(),r=new Replay();m.wait=false;m.owner=null;m.last=m.p[21];m.travel={kind:'shot',p:m.last,age:1}
  for(let i=0;i<150;i++){
   const k=i-90
   Object.assign(m.b,i<90?{x:-30,z:-20+i*.3}:{x:-30-k*.375,z:7-k*.1});m.elapsed+=1/60;r.record(m,online?1000+i/60:undefined)
  }
  Object.assign(m.b,{x:-52.7,y:1,z:1});m.elapsed+=1/60
  m.stop('But',0,0,0,'goal');m.delay=online?3:.05
  assert(r.ready(m,online));r.start(m,online)
  assert(Math.abs(r.from.x+30)<1&&Math.abs(r.from.z-7)<1)
  let time=0
  while(r.playing&&time<20){r.step(m,1/60,scene=>assert.equal(scene.shot.end,-1));time+=1/60}
  assert(time>1.5&&time<(online?3.4:5),String(time))
 }
}
// The opposing eleven: same cast for every rival and on every device.
{
 assert.deepEqual(tales.map(t=>t.no),[1,2,3,4,5,6,8,11,10,7,9])
 const coop=[0,1].map(()=>new SharedMatch(squad,{seconds:45,skill:1},()=>{},sides(true,2)))
 const versus=new SharedMatch(squad,{seconds:45,skill:1},()=>{},sides(false,2))
 for(const m of [solo(),solo({rival:rivals.blancs}),...coop,versus]){
  assert(m.teams[0].every(p=>!p.tale))
  m.teams[1].forEach((p,i)=>{assert.equal(p.tale,tales[i]);assert.equal(p.name,tales[i].name);assert.equal(p.no,tales[i].no)})
 }
 // Their goals are announced by name and own goals are not.
 for(const [last,text] of [[21,'But des Rouges · Père Noël'],[3,'But des Rouges']]){
  let said
  const m=solo({},(kind,msg)=>{if(kind==='goal')said=msg})
  m.owner=null;m.last=m.p[last];m.travel={kind:'shot',p:m.last,age:1}
  Object.assign(m.b,{x:-52.7,z:0,y:1,vx:-20,vz:0,vy:0})
  assert(m.outOfPlay(-52.3,0));assert.equal(said,text)
 }
 for(const tale of tales)for(const wide of [false,true]){
  const g=taleGeometry(tale,wide),{position,color,normal}=g.attributes
  for(const a of [position,color,normal])assert(a.array.every(Number.isFinite),tale.key)
  g.computeBoundingBox()
  const {min,max}=g.boundingBox
  assert(max.x<.24&&min.x>-.24&&max.y<.42&&min.y>-.18&&max.z<.24&&min.z>-.24,tale.key)
  assert(g.index.count/3<(wide?6000:42000),tale.key)
 }
}
console.log('Woodwork, parries, corners, first-time finishes, cup, shoot-out scores and goal replay and the fairy-tale eleven passed.')
