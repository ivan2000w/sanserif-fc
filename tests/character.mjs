import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Match} from '../src/match.js'
import {SharedMatch,sides} from '../src/multiplayer.js'
import {traits,trait,plain,pace,missed} from '../src/character.js'
import {tales} from '../src/tales.js'
const squad=JSON.parse(readFileSync('./src/roster.json')),dt=1/90
let seed=17
Math.random=()=>(seed=seed*16807%2147483647)/2147483647
assert.deepEqual(Object.keys(traits).sort(),tales.map(t=>t.key).sort())
const of=(m,key)=>m.p.find(p=>p.tale?.key===key)

// Straight run over 20 metres: the hare arrives first, the tortoise last.
const sprint=key=>{
 const m=new Match(squad,{seconds:90,skill:1},()=>{}),p=of(m,key)
 Object.assign(p,{x:0,z:0,vx:0,vz:0})
 let t=0
 while(p.x<20&&t<20){m.walk(p,40,0,8,dt);t+=dt}
 return t
}
assert(sprint('hare')<sprint('pig')&&sprint('pig')<sprint('tortoise'))

// Humpty lies on the ground after a missed challenge, then plays on.
{
 const m=new Match(squad,{seconds:90,skill:1},()=>{}),p=of(m,'humpty')
 missed(m,p);assert(p.fall>1)
 missed(m,of(m,'wolf'));assert(!of(m,'wolf').fall)
 m.bot(p,dt);assert(p.dive>.9&&p.block>0)
 for(let i=0;i<150;i++)m.bot(p,dt)
 assert(!(p.fall>0)&&p.dive<.1&&p.block===0)
}
// A friend in charge of the visitors plays with eleven equal runners.
{
 const versus=new SharedMatch(squad,{seconds:45,skill:1},()=>{},sides(false,2)),coop=new SharedMatch(squad,{seconds:45,skill:1},()=>{},sides(true,2))
 for(const p of versus.p){assert.equal(trait(versus,p),plain);assert.equal(pace(versus,p),1)}
 assert(pace(coop,of(coop,'hare'))>1.1)
 coop.gifts=null;for(const p of coop.teams[0])assert.equal(trait(coop,p),plain)
}
// Whole matches: the visitors use every kind of pass and trick.
{
 const seen={pass:0,through:0,lob:0,shot:0,feint:0,fall:0}
 for(let i=0;i<12;i++){
  const m=new Match(squad,{seconds:90,skill:1},()=>{}),fire=m.fire
  m.humans=[];m.own=()=>undefined;m.assign=()=>{}
  m.fire=function(kind,target,move,through,power){
   if(this.owner?.side&&!this.corner)seen[kind==='shot'?'shot':through===2?'lob':through?'through':'pass']++
   fire.call(this,kind,target,move,through,power)
  }
  const feints=new Set();let fall=0
  while(!m.over){
   if(m.interval)m.second()
   m.wait=false;m.update(dt,[0,0])
   for(const p of m.p){
    if(p.side&&p.skill&&!feints.has(p.skill)){feints.add(p.skill);seen.feint++}
    assert([p.x,p.z,p.vx,p.vz].every(Number.isFinite))
   }
   const h=of(m,'humpty');if(h.fall>fall)seen.fall++;fall=h.fall||0
  }
 }
 for(const [k,n] of Object.entries(seen))assert(n>=6,k+' '+n)
 console.log('Per 12 matches:',JSON.stringify(seen))
}
console.log('Fairy-tale traits passed')
