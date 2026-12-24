// The bigger goal celebrations: who comes, where they stand, what they do.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {pathToFileURL} from 'node:url'
import {build} from 'esbuild'
import * as T from 'three'
import {Match} from '../src/match.js'
import {goalGroup} from '../src/group.js'
import {styles,choices,styleFor,soloLead,goalDelay,SURPRISE} from '../src/celebrations.js'
import {isParty,rolling,release,pins,BOWLING,FLIP,ROBOT,LENS,CLAP,BENCH,COACH,embrace,feet} from '../src/parties.js'
const squad=JSON.parse(fs.readFileSync(new URL('../src/roster.json',import.meta.url)))
const {hypot,abs,min,acos,PI}=Math,dt=1/60
const parties=[...styles.keys()].filter(isParty)
assert.equal(parties.length,13)
assert(new Set(choices).size>10,'the squad shows most of them without choosing')
{
 // A surprise is the same for everyone who knows the score, and it varies.
 const m={celebrations:Array(32).fill(SURPRISE),stats:[{goals:1},{goals:0}],half:1},seen=new Set()
 for(let id=0;id<32;id++)for(let g=0;g<4;g++){m.stats[0].goals=g;const s=styleFor(m,{id});assert(styles.has(s)&&s!==SURPRISE);assert.equal(s,styleFor(structuredClone(m),{id}));seen.add(s)}
 assert.equal(seen.size,styles.size-1)
 m.celebrations[3]=6;assert.equal(styleFor(m,{id:3}),6)
}
const out='node_modules/.parties-'+process.pid+'.mjs'
await build({entryPoints:['src/acting.js'],bundle:true,format:'esm',platform:'node',loader:{'.sfc':'binary'},external:['three'],outfile:out,logLevel:'error'})
const {perform,setRest}=await import(pathToFileURL(out))
fs.rmSync(out)
const at=[[0,.9,0],[0,1.02,0],[0,1.2,0],[0,1.47,0],[0,1.56,0],[-.18,1.42,0],[-.18,1.14,0],[-.18,.89,0],[-.09,.86,0],[-.09,.47,0],[-.09,.08,0],[.18,1.42,0],[.18,1.14,0],[.18,.89,0],[.09,.86,0],[.09,.47,0],[.09,.08,0]]
const parent=[-1,0,1,2,3,2,5,6,0,8,9,2,11,12,0,14,15]
setRest(at.map((p,i)=>({parent:parent[i],position:new T.Vector3(...p)})))
let frames=0,worst=0
for(const style of parties)for(const [x,z] of [[50,3],[-51,-20],[24,31],[-30,0]]){
 const m=new Match(squad,{seconds:600,skill:1},()=>{}),hero=m.teams[0][9]
 Object.assign(hero,{x,z,ang:1,vx:5,vz:-1})
 m.teams[0].forEach((p,i)=>{if(p!==hero&&p.slot)Object.assign(p,{x:x*.6+i,z:z*.5-8+i*2,vx:3,vz:1})})
 m.teams[0][2].off=true
 const views=new Map(),last=new Map();let before=null
 for(let t=0;t<goalDelay;t+=dt){
  const group=goalGroup(m.p,hero,t,style),lead=group.get(hero),act=lead.party.t
  assert.equal(group.size,[FLIP,ROBOT].includes(style)?1:style===CLAP?7:5);assert(!group.has(m.teams[0][2]))
  assert(Object.values(lead.view).every(Number.isFinite)&&lead.view.r>(style===LENS?1:2.5))
  for(const [p,q] of group){
   assert(abs(q.x)<52.4&&abs(q.z)<34,'on the pitch')
   const was=before?.get(p)
   // Nobody jumps, except for the cut to the scorer.
   if(was&&abs(t-soloLead)>dt)assert(hypot(q.x-was.x,q.z-was.z)<.2,'runs, not flies: '+style)
   if(t<soloLead)continue
   if(!views.has(p))views.set(p,{})
   const s=perform({...p,...q},views.get(p),dt,t,m.b,false,[1,1,1],{joy:q.party,still:true})
   assert(s.q.every(Number.isFinite)&&s.root.every(Number.isFinite))
   assert(s.root[1]>.05&&s.root[1]<1.7,style+' '+s.root[1])
   const l=last.get(p)
   if(l&&t>soloLead+.2)for(let b=0;b<68;b+=4){let d=0;for(let k=0;k<4;k++)d+=s.q[b+k]*l[b+k];const a=2*acos(min(1,abs(d)))*180/PI;frames++;worst=Math.max(worst,a);assert(a<50,'a limb jumps in '+style+' at '+act.toFixed(2)+': '+a.toFixed(0))}
   last.set(p,Float32Array.from(s.q))
  }
  if(act>0){
   const all=[...group.values()]
   all.forEach((a,i)=>all.slice(0,i).forEach(b=>assert(hypot(a.x-b.x,a.z-b.z)>.5,'room for everyone in '+style)))
  }
  before=group
 }
}
assert.equal(rolling(release-.01),null)
{let z=0;for(let t=release;t<release+3;t+=dt){assert(rolling(t)>=z);z=rolling(t)}assert(z>pins.at(-1)[1],'the ball reaches the last pin')}
{
 // Into the arms of the coach: they stay chest to chest until the feet are down.
 // Whoever has the coach in the team has nobody to jump at.
 const m=new Match(squad,{seconds:600,skill:1},()=>{}),hero=m.teams[0][9]
 for(let t=soloLead;t<goalDelay;t+=dt){
  const q=goalGroup(m.p,hero,t,BENCH).get(hero),act=q.party.t
  assert(q.party.caught)
  if(act<0||act>feet)continue
  const c=embrace(act),d=hypot(q.x-c.x,q.z-c.z)
  assert(d>.28&&d<.5&&Math.cos(q.ang-c.ang)<-.99,'face to face at '+act.toFixed(2))
 }
 m.teams[0][3].id=COACH
 assert(!goalGroup(m.p,hero,2,BENCH).get(hero).party.caught)
}
console.log('Verified '+parties.length+' celebrations with '+frames+' joint positions, at most '+worst.toFixed(0)+' degrees between two frames.')
{
 // The two hands of the heart meet at the fingertips and at the thumbs, and leave a gap between.
 const out='node_modules/.heart-'+process.pid+'.mjs'
 await build({stdin:{contents:"export {readRig} from './src/rig.js';export {clenched,heart} from './src/fist.js'",resolveDir:process.cwd()},bundle:true,format:'esm',platform:'node',external:['three'],outfile:out,logLevel:'error'})
 const {readRig,clenched,heart}=await import(pathToFileURL(out));fs.rmSync(out)
 const rig=readRig(fs.readFileSync('src/body.sfc')),p=clenched(rig,'heart').position.array,g=rig.geometry.attributes,shoulder=rig.joints[11].position,wrist=rig.joints[13].position
 const c=Math.cos(rig.spread),s=Math.sin(rig.spread),lean=heart.lean,points=[]
 for(let i=0;i<g.position.count;i++){
  if(![0,1,2,3].some(j=>g.skinIndex.array[i*4+j]===13&&g.skinWeight.array[i*4+j]>.5))continue
  const X=shoulder.x-p[3*i],Y=p[3*i+1]-shoulder.y,l=wrist.y-shoulder.y-X*s-Y*c,t=X*c-Y*s+wrist.x-shoulder.x
  points.push([l*Math.sin(lean)+t*Math.cos(lean)-heart.middle,l*Math.cos(lean)-t*Math.sin(lean)])
 }
 const reach=(a,b)=>Math.max(...points.filter(q=>q[1]>a&&q[1]<b).map(q=>q[0]))
 assert(abs(reach(.03,.08))<.012,'fingertips meet: '+reach(.03,.08));assert(abs(reach(-.09,-.045))<.012,'thumbs meet: '+reach(-.09,-.045))
 assert(reach(-.02,.02)<-.02,'a gap between: '+reach(-.02,.02))
}
