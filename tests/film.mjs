import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Match} from '../src/match.js'
import {Film,walkOut} from '../src/film.js'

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
 })){time+=1/30;assert(time<20,'every scene ends');assert.equal(picture(m),before,'the match is untouched')}
 assert.equal(picture(m),before);assert(!film.playing);return {names,time}
}
{
 // Walking out: three shots, both teams in step, nobody inside anybody.
 const m=solo(),film=new Film();film.open(m)
 const seen=watch(film,m,1.7,()=>{
  const all=m.p.filter(p=>!p.off)
  for(const a of all)for(const b of all)if(a!==b)assert(Math.hypot(a.x-b.x,a.z-b.z)>.9,'room between players')
 })
 assert.deepEqual(seen.names,walkOut());assert(seen.time>9&&seen.time<14)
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
console.log('film ok')
