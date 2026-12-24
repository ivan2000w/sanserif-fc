// Body movements: what the match starts, what guests receive, and poses that
// stay human from frame to frame.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {pathToFileURL} from 'node:url'
import {build} from 'esbuild'
import {Match} from '../src/match.js'
import {arrival} from '../src/gloves.js'
import {begin,tick,doing,packActs,validActs,readActs,lasts,SHOT,PASS,TACKLE,SLIDE,HEADER,STUMBLE,TRIP,DIVE,ROLL,TRAP,WALL} from '../src/acts.js'
const squad=JSON.parse(fs.readFileSync(new URL('../src/roster.json',import.meta.url)))
const dt=1/60,{hypot,acos,abs,min,PI}=Math
// loose:0 because half the slides now knock the ball away instead.
const solo=(more={loose:0})=>new Match(squad,{seconds:600,skill:1,fouls:0,...more},()=>{})
const run=(m,s,move=[0,0])=>{for(let t=0;t<s;t+=dt)m.update(dt,move)}
const clear=m=>{for(const p of m.p){p.x=-45+p.slot*2;p.z=p.side?-30:-26;p.vx=p.vz=0};m.wait=false;m.bot=()=>{};m.relieve=()=>false}
{
 // A slide that wins the ball: down, then up, with the ball kept in reach.
 const m=solo(),a=m.teams[0][9],o=m.teams[1][5]
 clear(m);m.claim(o);m.guard=0;m.active=a
 Object.assign(o,{x:0,z:0,ang:PI/2});Object.assign(a,{x:-3,z:0});m.follow()
 m.action('KeyV',[1,0],.5);assert(doing(a,SLIDE))
 let won=false,gap=0
 for(let i=0;i<75;i++){
  const b={...m.b},had=m.owner
  m.update(dt,[0,0])
  if(m.owner===a)won=true
  if(had===o&&m.owner===a)gap=hypot(m.b.x-b.x,m.b.z-b.z)
 }
 assert(won&&gap<.6,'the ball does not jump to the winner: '+gap)
 assert(!a.act,'back up')
 assert([STUMBLE,TRIP].some(k=>doing(o,k))||!o.act)
}
{
 const m=solo(),a=m.teams[0][9];clear(m);m.claim(a);Object.assign(a,{x:20,z:0});m.active=a;m.follow()
 m.action('KeyX',[1,0],.5);assert(doing(a,SHOT));run(m,1);assert(!a.act)
 // Every movement ends by itself. Only a fouled player stays down, and a
 // wall stands until the kick (see fouls.mjs).
 for(const k of lasts.keys()){begin(a,k);for(let t=0;t<lasts[k]+.05;t+=dt)tick(a,dt);assert(k===WALL?doing(a,WALL):!a.act)}
 begin(a,TRIP,1,1);for(let t=0;t<4;t+=dt)tick(a,dt);assert(doing(a,TRIP))
 // The same movement on a guest's screen.
 begin(m.p[3],DIVE,-1,.7);m.p[3].act.t=.4
 const list=JSON.parse(JSON.stringify(packActs(m.p))),there=m.p.map(()=>({}))
 assert(validActs(list,22));readActs(there,list)
 assert.deepEqual(there[3].act,{k:DIVE,t:.4,s:-1,h:.7})
 for(const bad of [null,[[0,99,0,1,0]],[[40,1,0,1,0]],[[1,1,NaN,1,0]],[[1,1,0]]])assert(!validActs(bad,22))
}
// The poses, over simulated play.
const out='node_modules/.acting-'+process.pid+'.mjs'
await build({entryPoints:['src/acting.js'],bundle:true,format:'esm',platform:'node',loader:{'.sfc':'binary'},external:['three'],outfile:out,logLevel:'error'})
const {perform,setRest}=await import(pathToFileURL(out))
fs.rmSync(out)
const T=await import('three')
const at=[[0,.9,0],[0,1.02,0],[0,1.2,0],[0,1.47,0],[0,1.56,0],[-.18,1.42,0],[-.18,1.14,0],[-.18,.89,0],[-.09,.86,0],[-.09,.47,0],[-.09,.08,0],[.18,1.42,0],[.18,1.14,0],[.18,.89,0],[.09,.86,0],[.09,.47,0],[.09,.08,0]]
const parent=[-1,0,1,2,3,2,5,6,0,8,9,2,11,12,0,14,15]
setRest(at.map((p,i)=>({parent:parent[i],position:new T.Vector3(...p)})))
{
 // Someone standing still faces the way they stand, and looks at the ball.
 const facing=(ball,opts,preview)=>{
  const p={id:3,x:0,z:0,vx:0,vz:0,ang:0,phase:0,slot:4,number:5,preview},v={},q=new T.Quaternion();let s
  for(let i=0;i<180;i++)s=perform(p,v,1/60,i/60,{...ball,y:.1,vx:0,vy:0,vz:0},false,[1,1,1],opts)
  for(let b=0;b<5;b++)q.multiply(new T.Quaternion(...s.q.slice(b*4,b*4+4)))
  const nose=new T.Vector3(0,0,1).applyQuaternion(q);return Math.atan2(nose.x,nose.z)*180/PI
 }
 for(const [opts,preview] of [[{}],[{calm:true}],[{},true]])assert(Math.abs(facing({x:0,z:20},opts,preview))<15,'the head points forward')
 const left=facing({x:15,z:15},{}),right=facing({x:-15,z:15},{})
 assert(left>20&&left<60&&right<-20&&right>-60,'the eyes follow the ball to both sides: '+left+' '+right)
}
{
 const m=solo({}),views=m.p.map(()=>({})),last=m.p.map(()=>null),size=[1,1,1]
 let frames=0,sudden=0,worst=0
 // Nobody holds the controls: the computer plays for both teams.
 Object.defineProperty(m,'active',{get:()=>({x:0,z:0,vx:0,vz:0,slot:0}),set(){}})
 for(let i=0,clock=0;i<60*70;i++){
  const was=m.p.map(p=>[p.x,p.z])
  m.wait=false;m.update(dt,[0,0]);clock+=dt
  m.p.forEach((p,j)=>{
   const s=perform(p,views[j],dt,clock,m.b,p===m.owner,size,{coming:!p.slot&&!m.owner?arrival(p,m.b,{x:m.b.vx,y:m.b.vy,z:m.b.vz}):null})
   assert(s.q.every(Number.isFinite)&&s.root.every(Number.isFinite),'a finite pose')
   assert(s.root[1]>.05&&s.root[1]<1.75,'hips between the grass and a high jump: '+s.root[1])
   const jumped=hypot(p.x-was[j][0],p.z-was[j][1])>1
   if(last[j]&&!jumped&&i>60)for(let b=0;b<68;b+=4){
    let d=0;for(let k=0;k<4;k++)d+=s.q[b+k]*last[j][b+k]
    const turn=2*acos(min(1,abs(d)))*180/PI
    frames++;if(turn>50)sudden++;worst=Math.max(worst,turn)
   }
   last[j]=Float32Array.from(s.q)
  })
 }
 console.log('Joints that jump between two frames: '+sudden+' of '+frames+', at most '+worst.toFixed(0)+' degrees')
 assert(frames>1e6&&sudden/frames<2e-5)
}
{
 // Shoulder to shoulder: the one who pushes leans in, the one who is losing it
 // is bent the other way, and nobody's trunk goes through the other one.
 const chest=(side,k,ball)=>{
  const p={id:3,slot:4,x:0,z:0,vx:0,vz:6.5,ang:0,phase:0,lean:{side,k}},v={};let s,x=0
  for(let i=0;i<90;i++){p.phase+=dt*9.6;p.z+=p.vz*dt;s=perform(p,v,dt,i*dt,{x:0,y:.1,z:p.z+.8,vx:0,vy:0,vz:6.5},ball,[1,1,1],{});if(i>=45){
   const q=new T.Quaternion(),at=new T.Vector3(...s.root)
   for(const [b,l] of [[0,.12],[1,.18],[2,.27]]){q.multiply(new T.Quaternion(...s.q.slice(b*4,b*4+4)));at.add(new T.Vector3(0,l,0).applyQuaternion(q))}
   x+=at.x/45}}
  return x
 }
 for(const side of [1,-1])for(const ball of [true,false]){
  const strong=chest(side,1,ball)*side,weak=chest(side,.2,ball)*side
  assert(strong>.12&&strong<.36,'leans in: '+strong.toFixed(2));assert(weak<.02&&weak>-.25,'gives way: '+weak.toFixed(2))
 }
}
console.log('Verified slides, kicks, falls, what guests see and smooth poses.')
{
 // The knee slide travels, stops short of the hoardings and ends in the huddle.
 const {goalGroup}=await import('../src/group.js'),{KNEE_SLIDE,validStyle,goalDelay}=await import('../src/celebrations.js')
 assert(validStyle(KNEE_SLIDE))
 const m=solo(),hero=m.teams[0][9];Object.assign(hero,{x:38,z:4,ang:PI/2,vx:5,vz:0})
 let x=hero.x
 for(let t=0;t<goalDelay;t+=.05){const p=goalGroup(m.p,hero,t,KNEE_SLIDE).get(hero);assert(p.x>=x-.001&&p.x-x<.5&&p.x<52.4);x=p.x}
 assert(x>40)
}
{
 // A slide that only knocks the ball away brings the carrier down as well.
 const m=solo({}),a=m.teams[0][9],o=m.teams[1][5],random=Math.random
 clear(m);m.claim(o);m.guard=0;m.active=a
 Object.assign(o,{x:0,z:0,ang:PI/2});Object.assign(a,{x:-1.7,z:0});m.follow()
 m.action('KeyV',[1,0],.5)
 Math.random=()=>.1
 try{for(let i=0;i<20&&m.owner;i++)m.update(dt,[0,0])}finally{Math.random=random}
 assert(!m.owner&&m.travel.kind==='loose'&&doing(o,TRIP)&&doing(a,SLIDE))
}
{
 // Seen from the front, a knee is never inside the line from hip to foot, and the kneecap never faces the other leg.
 const turn=[],off=[]
 for(const v of [0,1.7,3.6,7.2,9.2])for(const id of [3,8]){
  const p={id,slot:5,side:0,x:0,z:0,ang:0,vx:0,vz:v,phase:id,kick:0,slide:0,dive:0},view={}
  for(let i=0;i<150;i++){
   p.z+=v*dt;p.phase+=dt*Math.min(v*4.9,5.6+v*.93)
   const s=perform({...p},view,dt,i*dt,{x:p.x,y:.2,z:p.z+12},false,[1,1,1],{})
   if(i<30)continue
   const hips=new T.Quaternion(...s.q.slice(0,4))
   for(const [b,q] of [[8,-1],[14,1]]){
    const thigh=new T.Quaternion(...s.q.slice(b*4,b*4+4)),shin=thigh.clone().multiply(new T.Quaternion(...s.q.slice(b*4+4,b*4+8)))
    const cap=new T.Vector3(1,0,0).applyQuaternion(thigh),knee=new T.Vector3(0,-1,0).applyQuaternion(thigh),foot=new T.Vector3(0,-1,0).applyQuaternion(shin).add(knee)
    const line=foot.clone().normalize(),side=knee.sub(line.multiplyScalar(knee.dot(line)))
    turn.push(Math.atan2(-cap.z,cap.x)*q*180/PI);off.push(side.x*q*.43)
   }
  }
 }
 assert(Math.min(...turn)>-12,'a thigh turned inwards: '+Math.min(...turn).toFixed(0));assert(Math.min(...off)>-.02,'a knee inside: '+Math.min(...off).toFixed(3))
 assert(turn.reduce((a,b)=>a+b)/turn.length>0)
 console.log('Knees bend over the feet, thighs turned inwards by at most '+Math.max(0,-Math.min(...turn)).toFixed(0)+' degrees.')
}
