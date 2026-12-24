// A goalkeeper's hands: on the ball when it is caught, fists through it when
// it is punched, one knee down behind a low one, and no arm that snaps.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {pathToFileURL} from 'node:url'
import {build} from 'esbuild'
import * as T from 'three'
import {Match} from '../src/match.js'
import {PUNCH,HEADER,doing} from '../src/acts.js'
import {arrival} from '../src/gloves.js'
const squad=JSON.parse(fs.readFileSync(new URL('../src/roster.json',import.meta.url))),dt=1/60,{hypot,exp,min,max,abs,acos,PI}=Math
const out='node_modules/.gloves-'+process.pid+'.mjs'
await build({entryPoints:['src/acting.js'],bundle:true,format:'esm',platform:'node',loader:{'.sfc':'binary'},external:['three'],outfile:out,logLevel:'error'})
const {perform,setRest,palms}=await import(pathToFileURL(out));fs.rmSync(out)
const at=[[0,.9,0],[0,1.02,0],[0,1.2,0],[0,1.47,0],[0,1.56,0],[-.18,1.42,0],[-.18,1.14,0],[-.18,.89,0],[-.09,.86,0],[-.09,.47,0],[-.09,.08,0],[.18,1.42,0],[.18,1.14,0],[.18,.89,0],[.09,.86,0],[.09,.47,0],[.09,.08,0]]
const parent=[-1,0,1,2,3,2,5,6,0,8,9,2,11,12,0,14,15]
setRest(at.map((p,i)=>({parent:parent[i],position:new T.Vector3(...p)})))
// A ball from one place to another in `time`, at the keeper of side 1.
function save({from,to,time,shot=true,mate=null,luck=.5}){
 const m=new Match(squad,{seconds:600,skill:1,fouls:0,offside:0},()=>{}),a=m.teams[0][9],k=m.teams[1][0],bot=m.bot,random=Math.random
 m.wait=false;m.relieve=()=>false
 for(const p of m.p){p.x=-45+p.slot*2;p.z=p.side?-30:-26;p.vx=p.vz=0}
 m.bot=(p,t)=>p===k?bot.call(m,p,t):m.move(p,0,0,0,t);m.active={x:0,z:0,vx:0,vz:0,slot:0}
 Object.assign(k,{x:50.5,z:0,ang:-PI/2});if(mate)Object.assign(m.teams[0][7],mate)
 const far=(1-exp(-.08*time))/.08
 Object.assign(m.b,{x:from[0],y:.25,z:from[1],vx:(to[0]-from[0])/far,vz:(to[1]-from[1])/far,vy:(to[2]-.25+4.905*time*time)/time})
 m.owner=null;m.last=a;m.guard=0;m.travel={kind:shot?'shot':'pass',p:a,age:0,target:shot?null:m.teams[0][10],flight:time,land:{x:to[0],z:to[1]}}
 let i=0
 // The first ones decide whether he comes for it, see plan() in aerial.js.
 Math.random=()=>i<20?min(luck,.3):luck
 const view={},hands=new T.Vector3(),r={caught:false,punched:false,gap:9,low:9,turn:0,held:null,k,m};let last=null,s
 const place=()=>{palms(s,hands);const c=Math.cos(k.ang),n=Math.sin(k.ang);return [k.x+hands.x*c+hands.z*n,hands.y,k.z-hands.x*n+hands.z*c]}
 try{for(;i<150;i++){
  const b={...m.b},had=m.owner
  m.update(dt,[0,0],false,0)
  const v=had?null:{x:b.vx,y:b.vy,z:b.vz}
  s=perform(k,view,dt,i*dt,m.b,m.owner===k,[1,1,1],{coming:!m.owner&&v?arrival(k,m.b,{x:m.b.vx,y:m.b.vy,z:m.b.vz}):null})
  if(last)for(let j=20;j<56;j+=4){if(j>28&&j<44)continue;const d=abs(s.q[j]*last[j]+s.q[j+1]*last[j+1]+s.q[j+2]*last[j+2]+s.q[j+3]*last[j+3]);r.turn=max(r.turn,2*acos(min(1,d)))}
  last=s.q.slice()
  // From the hands to the line on which the ball arrives, drawn as flown.
  const h=place(),q=[h[0]-b.x,h[1]-b.y,h[2]-b.z],pace=hypot(b.vx,b.vy,b.vz)||1,along=max(0,min(pace*.07,(q[0]*b.vx+q[1]*b.vy+q[2]*b.vz)/pace))/pace
  const d=hypot(q[0]-b.vx*along,q[1]-b.vy*along,q[2]-b.vz*along)
  if(!r.caught&&m.owner===k){r.caught=true;r.gap=d}
  if(!r.caught&&!r.punched&&m.last===k&&!m.owner){r.punched=true;r.gap=d;r.act=k.act?.k}
  if(m.owner===k){r.low=min(r.low,s.root[1]);r.held=h[1]}
 }}finally{Math.random=random}
 return r
}
{
 const chest=save({from:[34,2],to:[50.2,.1,1.15],time:.75}),low=save({from:[34,2],to:[50.2,.3,.25],time:.95}),high=save({from:[38,20],to:[49,1,2.45],time:1.3,shot:false})
 for(const [name,r,reach] of [['chest',chest,.3],['low',low,.3],['high',high,.4]]){
  assert(r.caught,name+' is caught');assert(r.gap<reach,name+': hands '+r.gap.toFixed(2)+' m from the ball')
  assert(r.turn<.75,name+': an arm turns '+r.turn.toFixed(2)+' in one picture')
  assert(r.held>.95&&r.held<1.35,name+' ends at the chest: '+r.held.toFixed(2))
 }
 assert(low.low<.6,'down behind a low ball: '+low.low.toFixed(2));assert(chest.low>.78,'stays up for a ball at the chest')
 console.log('hands from the ball: chest '+chest.gap.toFixed(2)+', low '+low.gap.toFixed(2)+', high '+high.gap.toFixed(2))
}
{
 // Bodies around him: hands or fists, decided on the way up.
 const cross={from:[38,20],to:[49,1,2.45],time:1.3,shot:false,mate:{x:47.6,z:1}}
 const fists=save({...cross,luck:.3}),clean=save({...cross,luck:.7})
 assert(fists.punched&&fists.act===PUNCH,'punched');assert(fists.gap<.6,'fists on the ball: '+fists.gap.toFixed(2));assert(fists.turn<.75,'no arm snaps: '+fists.turn.toFixed(2))
 assert(clean.caught)
 console.log('fists from the ball: '+fists.gap.toFixed(2))
}
// Balls that go away or pass far from him are nobody's business
{const p={x:50,z:0,vx:0,vz:0},b={x:40,y:1,z:0}
 assert.equal(arrival(p,b,{x:-20,y:0,z:0}),null);assert.equal(arrival(p,b,{x:20,y:0,z:8}),null);assert.equal(arrival(p,b,{x:2,y:0,z:0}),null)
 const a=arrival(p,b,{x:20,y:4,z:0});assert(abs(a.t-.5)<1e-9&&abs(a.y-(1+2-4.905*.25))<1e-9)}
console.log('gloves ok')
