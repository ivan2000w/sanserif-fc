import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Match} from '../src/match.js'
import {SharedMatch,packet,receive} from '../src/multiplayer.js'
import {Commentator,level} from '../src/commentary.js'
import {readPack} from '../src/atmosphere.js'
import {setupPK,pick,advancePK} from '../src/penalties.js'
const squad=JSON.parse(readFileSync('./src/roster.json'))
const lines=JSON.parse(readFileSync('./tools/commentary/lines.json'))
const seconds={}
for(const file of ['foule','voix']){
 const raw=readFileSync('./assets/'+file+'.bin'),pack=readPack(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.length))
 seconds[file]=pack
 for(const name of pack.names){
  const b=new Uint8Array(pack.bytes(name))
  assert(b.length>400&&(b[0]===0x49||b[0]===0xff),'MP3 data: '+name)
 }
}
const voix=seconds.voix,foule=seconds.foule
// This chant sounded odd and was cut.
assert(!foule.has('chant2')&&foule.has('chant1'))
// Every line, every player and every fairy-tale opponent has a recording.
for(const [kind,list] of Object.entries(lines))list.forEach((_,i)=>assert(voix.has(kind+i),kind+i))
for(const p of squad)assert(voix.has('g'+p.id)&&voix.has('n'+p.id)&&foule.has('nom'+p.id),p.name)
for(let i=0;i<11;i++)assert(voix.has('tg'+i)&&voix.has('tn'+i))
for(const n of ['bed','roar0','ooh0','groan0','cheer0','swell0','clap0','chant0','song0','hey0','hey1','hey2','ooh3'])assert(foule.has(n),n)
// The page may only be asked for sounds that exist.
const source=readFileSync('./src/commentary.js','utf8')
for(const [,kind] of source.matchAll(/say\(\[?'(\w+?)\d?'/g))assert(lines[kind],kind)

let seed=9
Math.random=()=>(seed=seed*16807%2147483647)/2147483647
function booth(){
 const said=[],cues=[]
 let until=0,priority=0,clock=0
 const voice={get busy(){return clock<until},has:k=>voix.has(k),count(kind){let n=0;while(voix.has(kind+n))n++;return n},
  say(keys,p){
   if(voice.busy&&p<=priority)return false
   for(const k of keys)if(typeof k==='function')k();else assert(voix.has(k),'missing '+k)
   priority=p;until=clock+keys.length*2.5;said.push({keys,p,at:clock});return true
  }}
 const crowd={cue:n=>cues.push(n),echo(n){if(n){assert(foule.has(n),n);cues.push(n)}},mood(v){assert(v>=0&&v<=1)},pulse(){}}
 const c=new Commentator(voice,crowd),tick=c.tick.bind(c)
 c.tick=dt=>{clock+=dt;tick(dt)}
 return {c,said,cues,cut(){until=0}}
}
const dt=1/60,heard=new Set()
let goals=0
// Some lines are rare. Play on until each was heard, within reason.
const kinds=['foulFor','foulAgainst','intro','introRain','introFinal','kick','second','shot','danger','saveThem','steal','lost','corner','calm','goal','g','n','tn']
for(let n=0;n<14||n<45&&!kinds.every(k=>heard.has(k));n++){
 const b=booth(),m=new Match(squad,{seconds:90,skill:[.6,1,1.3][n%3],weather:n%3},(t,_,code)=>b.c.effect(t,code))
 b.c.begin(m,{round:n%4===3?2:null})
 // Sometimes the player lets the introduction finish before kicking off.
 if(n%2)for(let i=0;i<400;i++)b.c.tick(dt)
 let steps=0,last=[0,0]
 while(!m.over&&steps++<60*900){
  if(m.interval){m.second();b.cut()}
  if(m.throwIn&&m.active===m.owner&&!m.throwIn.target)m.action('Space',[0,0],.5)
  const own=m.owner===m.active&&m.owner?.slot
  if(own){
   const depth=m.b.x*m.dir(0)
   if(depth>33)m.action('KeyX',[0,0],.6)
   else if(steps%50===0||m.wait)m.action(steps%3?'Space':'KeyC',[0,0],.5)
  }else if(steps%40===0)m.action('KeyX',[0,0],.5)
  const before=b.said.length,cued=b.cues.length
  m.update(dt,own?[m.dir(0),0]:[Math.sign(m.b.x-m.active.x)*.7,Math.sign(m.b.z-m.active.z)*.7],true,false)
  b.c.tick(dt)
  const now=m.stats.map(s=>s.goals)
  for(const side of [0,1])if(now[side]>last[side]){
   goals++
   const {keys,p}=b.said.at(-1)
   assert(b.said.length>before&&p===level.goal,'a goal is always called')
   if(m.last.side!==side)assert(side?keys[0].startsWith('own'):!keys.some(k=>/^g\d/.test(k)))
   else assert(side?keys[0]==='tg'+m.last.cast:keys[0]==='g'+m.last.id,'the right scorer')
   // The stand shouts the scorer's name, and nobody's after an own goal or a goal against.
   const shouts=b.cues.slice(cued).filter(c=>/^nom/.test(c))
   assert.deepEqual(shouts,side||m.last.side!==side?[]:['nom'+m.last.id])
   assert(b.cues.includes(side?'groan':'roar'))
  }
  last=now
 }
 assert(m.over)
 const end=b.said.at(-1).keys[0],[x,y]=last
 assert(x>y?/^(win|champion)/.test(end):x<y?/^loss/.test(end):/^draw/.test(end),end)
 assert(b.said.filter(s=>/^half(Up|Down|Level)/.test(s.keys[0])).length===1)
 for(const s of b.said)for(const k of s.keys)if(typeof k==='string')heard.add(k.replace(/\d+$/,''))
 // Lively, without talking over the whole match.
 const rate=b.said.length/(b.said.at(-1).at/60)
 assert(rate>5&&rate<26,'lines a minute: '+rate)
}
assert(goals>8)
for(const kind of kinds)assert(heard.has(kind),'never heard: '+kind)

// A guest hears the goal from the frames alone, with the same scorer.
{
 const setup={seconds:90,skill:1,weather:0}
 const host=new SharedMatch(squad,setup,()=>{},[0,1]),guest=new SharedMatch(squad,setup,()=>{},[0,1]),b=booth()
 b.c.begin(guest)
 const send=()=>assert(receive(guest,JSON.parse(JSON.stringify(packet(host))),1))
 send();b.c.tick(dt)
 for(const [side,p] of [[0,host.p[8]],[1,host.p[16]]]){
  host.delay=0;host.restart=null;host.owner=null;host.last=p;host.travel={kind:'shot',p,age:.5}
  Object.assign(host.b,{x:host.dir(side)*53,z:0,y:1,vx:0,vz:0,vy:0})
  host.outOfPlay(host.dir(side)*52,0)
  assert.equal(host.stats[side].goals,1)
  for(let i=0;i<900;i++)b.c.tick(dt)
  send();b.c.tick(dt)
  assert(b.said.at(-1).keys.includes(side?'tg5':'g'+p.id))
 }
}
// Fouls: each whistle is called for the right side, cards and penalties too.
for(const side of [0,1])for(let code=0;code<6;code++){
 const b=booth(),m=new Match(squad,{seconds:90,skill:1,weather:0},()=>{})
 b.c.begin(m);b.cut();m.last=m.teams[side][8]
 let said=0
 for(let i=0;i<12;i++){b.cut();b.c.effect('foul',code)}
 for(const {keys} of b.said.slice(1)){
  said++
  const want=[code>=3&&(side?'penAgainst':'penFor'),code%3===2&&(side?'redUs':'redThem')].filter(Boolean)
  if(!want.length&&code%3===1)want.push(side?'yellowUs':'yellowThem')
  if(want.length)assert.deepEqual(keys.map(k=>k.replace(/\d+$/,'')),want)
  else assert(side?/^foulAgainst/.test(keys[0]):/^foul(?!Against)/.test(keys[0]))
 }
 assert(said>5)
}
// Before a free kick within range there is one line, and none before a penalty.
for(const side of [0,1])for(const penalty of [false,true]){
 const b=booth(),m=new Match(squad,{seconds:90,skill:1,weather:0},()=>{})
 b.c.begin(m);b.cut()
 for(let i=0;i<600;i++)b.c.tick(dt)
 b.cut();const p=m.teams[side][8],from=b.said.length
 m.wait=!side;m.free={p,penalty,direct:true,side,end:m.dir(side),x:0,z:0}
 for(let i=0;i<240;i++)b.c.tick(dt)
 const told=b.said.slice(from).map(s=>s.keys[0].replace(/\d+$/,''))
 assert.deepEqual(told,penalty?[]:[side?'freeAgainst':'freeFor'])
 // Our goal from it is told as such, with the scorer's name.
 if(side)continue
 m.free=null;b.cut();m.last=p;m.stats[side].goals++;b.c.tick(dt)
 const {keys}=b.said.at(-1)
 assert(keys.some(k=>typeof k==='string'&&k.startsWith(penalty?'penGoal':'freeGoal')),keys.join())
}
for(let extra=1;extra<5;extra++){
 const b=booth(),m=new Match(squad,{seconds:90,skill:1,weather:0},()=>{})
 b.c.begin(m);m.extra=extra;b.c.effect('added',extra);assert.equal(b.said.at(-1).keys[0],'added'+(extra-1))
}
// The ground stays loud after our goal, falls quiet after theirs, and sings when little happens.
for(const side of [0,1]){
 const b=booth(),m=new Match(squad,{seconds:90,skill:1,weather:0},()=>{});let mood=.5
 b.c.crowd.mood=v=>{assert(v>=0&&v<=1);mood=v}
 b.c.begin(m);m.wait=false;b.c.tick(dt);m.last=m.teams[side][8];m.stats[side].goals++;m.delay=2
 for(let i=0;i<240;i++)b.c.tick(dt)
 assert(side?mood<.1:mood>.8,'after a goal: '+mood)
 m.delay=0;m.wait=true
 for(let i=0;i<60*20;i++)b.c.tick(dt)
 assert(Math.abs(mood-.25)<.01)
 m.wait=false;m.b.x=0;m.shot=null;b.cues.length=0
 for(let i=0;i<60*60;i++)b.c.tick(dt)
 const songs=b.cues.filter(c=>c==='chant').length
 assert(songs>1&&songs<5,'songs a minute: '+songs)
}
// Penalties: every result is called for the right side.
for(let n=0;n<10;n++){
 const b=booth(),m=new Match(squad,{seconds:90,skill:1,weather:0},t=>b.c.effect(t))
 setupPK(m);b.c.begin(m)
 let guard=0
 while(!m.over&&guard++<90*400){
  if(m.pk.stage==='aim'&&guard%90===0)pick(m,n%3-1,n%2===1,.5)
  const stage=m.pk.stage,turn=m.pk.turn
  advancePK(m,dt);b.c.tick(dt)
  if(stage==='kick'&&m.pk.stage==='result'){
   const want=turn%2?m.pk.win?'pkConceded':'pkSave':m.pk.win?'pkGoal':'pkMiss'
   assert(b.said.some(s=>s.keys[0].startsWith(want)))
  }
 }
 assert(m.over&&/^(win|loss)/.test(b.said.at(-1).keys[0]))
}
console.log('Commentary checks passed')
