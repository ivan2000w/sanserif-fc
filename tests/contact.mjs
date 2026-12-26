import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Match} from '../src/match.js'
import {Contacts,shaker} from '../src/contact.js'
import {begin,SLIDE} from '../src/acts.js'

const squad=JSON.parse(readFileSync(new URL('../src/roster.json',import.meta.url)))
const dt=1/90
{
 // One sound for each kick, first touch and duel over a whole match.
 const counts={},told={},m=new Match(squad,{seconds:60,skill:1},type=>{told[type]=(told[type]||0)+1})
 m.humans=[];m.own=()=>undefined;m.assign=()=>{}
 const c=new Contacts()
 for(let i=0;i<30000&&!m.over;i++){
  if(m.interval){m.second();continue}
  m.wait=false;m.update(dt,[0,0])
  // The page looks once per picture, not at every step of the match.
  if(i%2)continue
  for(const {kind,force} of c.look(m)){
   assert(force>=0&&force<=1);counts[kind]=(counts[kind]||0)+1
  }
 }
 assert(m.over)
 const struck=told.pass+told.shot
 assert(Math.abs(counts.kick-struck)<struck*.2,`kicks heard ${counts.kick}, struck ${struck}`)
 assert(counts.touch>struck*.5&&counts.touch<=struck*1.2)
 assert((counts.bounce||0)<struck*2)
}
{
 // Harder means louder, and only your own contacts are felt.
 const m=new Match(squad,{seconds:60,skill:1},()=>{}),c=new Contacts(),p=m.teams[0][8],o=m.teams[1][5]
 m.wait=false;m.claim(p);m.active=p;m.follow();c.look(m)
 const kick=v=>{m.claim(p);c.look(m);m.owner=null;m.travel={kind:'pass',p,age:0};m.b.vx=v;m.b.vz=0;return c.look(m).find(k=>k.kind==='kick')}
 const soft=kick(13),hard=kick(32)
 assert(soft.mine&&hard.force>soft.force)
 m.claim(o);assert.equal(c.look(m).find(k=>k.kind==='touch').mine,false)
 m.active=p;begin(p,SLIDE);p.x=m.b.x;p.z=m.b.z
 assert(c.look(m).some(k=>k.kind==='slide'&&k.mine));assert.equal(c.look(m).length,0)
 // A ball that drops on the grass bounces once.
 m.owner=null;m.travel={kind:'pass',p,age:0};Object.assign(m.b,{x:0,z:0,vx:9,vz:0,vy:-5});c.look(m);m.b.vy=1.7
 assert.equal(c.look(m).filter(k=>k.kind==='bounce').length,1);assert(!c.look(m).some(k=>k.kind==='bounce'))
 // Another match starts silently.
 assert.equal(c.look(new Match(squad,{seconds:60,skill:1},()=>{})).length,0)
}
{
 // A defender blocks a pass, followed by a save and a loose rebound.
 const m=new Match(squad,{seconds:60,skill:1},()=>{}),c=new Contacts()
 const a=m.teams[0][9],d=m.teams[1][4],k=m.teams[1][0]
 m.wait=false;m.claim(a);c.look(m)
 const kick=(kind,p)=>{
  m.owner=null;m.travel={kind,p};m.b.vx=22
  return c.look(m,d).filter(e=>e.kind==='kick')
 }
 assert.equal(kick('pass',a).length,1)
 assert.equal(kick('loose',d).length,0)
 assert.equal(kick('shot',a).length,1)
 assert.equal(kick('parry',k).length,0)
 assert.equal(kick('rebound',a).length,0)
 assert.equal(kick('throw',d).length,0)
 m.claim(a);c.look(m)
 assert(kick('shot',d)[0].mine)
}
assert.equal(shaker(()=>false)('goal'),false)
console.log('Verified the sound and feel of kicks, touches, tackles and bounces.')
