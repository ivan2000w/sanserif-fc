import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Match} from '../src/match.js'
import {Film,walkOut} from '../src/film.js'
import {lines,presented,staged,cards} from '../src/lineup.js'
import {formations} from '../src/formations.js'
import {ARMS} from '../src/acts.js'
import {show,captainOf,LIFT,PRIZE} from '../src/ceremony.js'

const squad=JSON.parse(readFileSync(new URL('../src/roster.json',import.meta.url)))
const solo=()=>new Match(squad,{seconds:90,skill:1,fouls:0},()=>{})
const picture=m=>JSON.stringify([m.b,m.p.map(p=>[p.x,p.z,p.ang,p.phase,p.vx,p.vz,p.kick,p.slide,p.dive,p.act,p.skill,p.throwPhase])])
const watch=(film,m,aspect=1.7,each=()=>{})=>{
 const before=picture(m),names=[];let time=0
 while(film.step(m,1/30,aspect,(scene,ball,active,fresh)=>{
  if(fresh)names.push(film.name)
  assert(active&&!active.off,'someone to look at')
  assert([ball.x,ball.z,...m.p.flatMap(p=>[p.x,p.z,p.ang,p.phase])].every(Number.isFinite))
  for(const p of m.p)if(p.off)assert(Math.abs(p.x)>99,'sent off means gone')
  if(scene.film)assert([...scene.film.at,...scene.film.to,scene.film.fov].every(Number.isFinite))
  each(scene)
 })){time+=1/30;assert(time<35,'every scene ends');assert.equal(picture(m),before,'the match is untouched')}
 assert.equal(picture(m),before);assert(!film.playing);return {names,time}
}
{
 // Walking out: the approach, both teams in step, nobody inside anybody.
 const m=solo(),film=new Film();film.open(m)
 const seen=watch(film,m,1.7,()=>{
  const all=m.p.filter(p=>!p.off)
  for(const a of all)for(const b of all)if(a!==b)assert(Math.hypot(a.x-b.x,a.z-b.z)>(film.name in lines?.55:.9),'room between players')
 })
 assert.deepEqual(seen.names,walkOut());assert.equal(seen.names[0],'street');assert(seen.time>29&&seen.time<34)
 film.open(m,false);assert.deepEqual(watch(film,m,.5).names,['stadium'])
}
{
 // It can be cut short at any moment.
 const m=solo(),film=new Film(),before=picture(m);film.open(m)
 for(let i=0;i<20;i++)film.step(m,1/30,1.7,()=>{})
 film.stop();assert(!film.playing);assert(!film.step(m,1/30,1.7,()=>assert.fail()));assert.equal(picture(m),before)
}
{
 // Half-time and both endings, also with a player sent off.
 const m=solo();Object.assign(m.teams[0][3],{off:true,x:300,z:300})
 Object.assign(m.teams[0][7],{vx:7,vz:2,x:51,z:33})
 const film=new Film()
 film.rest(m);assert.deepEqual(watch(film,m).names,['half'])
 let party=false
 film.close(m,true,m.teams[0][7]);assert.deepEqual(watch(film,m,1.7,s=>{party||=s.restart?.type==='goal'}).names,['won']);assert(party)
 let sad=false
 film.close(m,false,m.teams[0][7]);watch(film,m,.5,()=>{sad||=!!m.teams[0][7].act});assert(sad)
}
for(const formation of Object.keys(formations))for(const aspect of [.46,1.33,1.78,2.17]){
 // The line-up: everyone is shown once, inside the picture, arms crossed.
 const m=new Match(squad,{seconds:90,skill:1,fouls:0,tactics:[{formation},null]},()=>{}),shown=[]
 for(const name of Object.keys(lines)){
  const cast=presented(m,name,aspect),at=cards(m,name,aspect),{places}=staged(m,name,lines[name].time-.05,aspect)
  shown.push(...cast.map(c=>c.p))
  assert(cast.length&&at.every(c=>c.left>7&&c.left<93),formation+' '+name+' fits '+aspect)
  for(const {p} of cast){const q=places.get(p);assert(q.act.k===ARMS&&q.act.t>1.2,'time to see the arms crossed');assert(q.vz<.3)}
 }
 assert.equal(shown.length,22);assert.equal(new Set(shown).size,22)
}
for(const [aspect,pk] of [[1.78,false],[.46,true]]){
 // The trophy ceremony, also with players sent off on both sides.
 const m=solo();for(const p of [m.teams[0][3],m.teams[1][6]])Object.assign(p,{off:true,x:300,z:300})
 const film=new Film(),captain=captainOf(m),holders=new Set(),bursts=[]
 film.crown(m,m.teams[0][9],captain,pk)
 const seen=watch(film,m,aspect,scene=>{
  if(!scene.gala.name)return
  assert.equal(scene.pk,null)
  const on=m.p.filter(p=>!p.off)
  for(const a of on)for(const b of on)if(a!==b)assert(Math.hypot(a.x-b.x,a.z-b.z)>.6,scene.gala.name+': room between players')
  for(const p of on)assert.equal(!!p.medal,!p.side,'medals for the winners')
  const holds=on.filter(p=>[LIFT,PRIZE].includes(p.act.h))
  assert.equal(holds.length,['honours','cup'].includes(scene.gala.name)?0:1,'one cup');holds.forEach(p=>holders.add(p))
  if(scene.gala.burst>=0)bursts.push(scene.gala.name)
 })
 assert.deepEqual(seen.names,[...pk?[]:['won'],...show]);assert(seen.time<32)
 assert.equal(holders.size,2,'two of them lift it');assert(holders.has(captain));assert(bursts.includes('lift'))
 assert(m.p.every(p=>!('raised'in p)&&!('medal'in p)),'nothing stays behind')
}
console.log('film ok')
