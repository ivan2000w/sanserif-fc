import assert from 'node:assert/strict'
import fs from 'node:fs'
import {pathToFileURL} from 'node:url'
import {build} from 'esbuild'
import {readFileSync} from 'node:fs'
// Whole matches between computer players, drawn without a screen: at every
// kick the boot is at the ball, and the ball leaves in the direction it flies.
const out='node_modules/.boot-'+process.pid+'.mjs'
await build({stdin:{contents:`export {perform,setRest} from './src/acting.js';export {striker,reach} from './src/boot.js';export {runUp,deadBall} from './src/deadball.js';export {Match} from './src/match.js';export {readRig} from './src/rig.js'`,resolveDir:'.'},bundle:true,format:'esm',platform:'node',loader:{'.sfc':'binary'},external:['three'],outfile:out,logLevel:'error'})
const {perform,setRest,striker,runUp,deadBall,Match,readRig}=await import(pathToFileURL(out));fs.rmSync(out)
const T=await import('three')
const rig=readRig(readFileSync('src/body.sfc'));setRest(rig.joints)
const parent=rig.joints.map(j=>j.parent),rest=rig.joints.map(j=>j.parent<0?j.position.clone():j.position.clone().sub(rig.joints[j.parent].position))
const {hypot,atan2,sin,cos,abs,PI}=Math,near=(a,b)=>atan2(sin(b-a),cos(b-a))
const roster=JSON.parse(readFileSync('src/roster.json')),dt=1/60
// Ankle and toe of a foot on the pitch.
function boot(s,p,side){
 const chain=side<0?[0,8,9,10]:[0,14,15,16],q=new T.Quaternion(),at=new T.Vector3()
 for(const b of chain){
  if(b)at.add(rest[b].clone().applyQuaternion(q));else at.fromArray(s.root)
  q.multiply(new T.Quaternion(...s.q.slice(b*4,b*4+4)))
 }
 const toe=new T.Vector3(0,-.04,.15).applyQuaternion(q).add(at),c=cos(p.ang),n=sin(p.ang)
 return [at,toe].map(v=>new T.Vector3(p.x+v.x*c+v.z*n,v.y,p.z-v.x*n+v.z*c))
}
const gaps={0:[],1:[]},turns=[];let frames=0,jumps=0,worst=0,leaps=0
for(let g=0;g<(+process.env.GAMES||3);g++){
 let seed=g+3;Math.random=()=>{seed=seed*16807%2147483647;return seed/2147483647}
 const m=new Match(structuredClone(roster),{seconds:900,skill:1,zoom:1,weather:0,sound:0,voice:0,replay:1},()=>{})
 Object.defineProperty(m,'active',{get:()=>({x:0,z:0,vx:0,vz:0,slot:0}),set(){}})
 const team=m.p,views=team.map(()=>({})),b=striker(),last=team.map(()=>null)
 for(let i=0,clock=0;i<60*100;i++){
  m.wait=false;m.update(dt,[0,0]);clock+=dt
  const dead=m.delay?null:deadBall(m),shift=b.update(team,views,m.b,dt,m.owner)
  const ball=shift?{...m.b,x:m.b.x+shift.x,y:m.b.y+shift.y,z:m.b.z+shift.z}:m.b
  team.forEach((p,j)=>{
   const v=views[j],q=b.body(runUp(v,p,dead,dt,b.behind(p)),p),strike=b.swing(p)
   v.shown=q.ang
   const s=perform(q,v,dt,clock,ball,p===m.owner,[1,1,1],{strike,ready:v.ready})
   v.cocked=p.windup>.05&&!p.act?v.acting.leg:0
   const cut=!last[j]||hypot(q.x-last[j].x,q.z-last[j].z)>1
   if(!cut){
    let most=0
    for(let k=0;k<68;k+=4){let d=0;for(let e=0;e<4;e++)d+=s.q[k+e]*last[j].q[k+e];most=Math.max(most,2*Math.acos(Math.min(1,abs(d)))*180/PI)}
    frames++;if(most>50)jumps++;worst=Math.max(worst,most)
    if(strike&&abs(near(last[j].ang,q.ang))>.5)leaps++
   }
   if(strike&&strike.t>=0&&strike.t<dt*.999&&q.act){
    const [ankle,toe]=boot(s,q,strike.side),c=new T.Vector3(strike.x,strike.y-.09,strike.z)
    const near1=new T.Line3(ankle,toe).closestPointToPoint(c,true,new T.Vector3())
    gaps[q.act.k].push([near1.distanceTo(c),c.y,near(q.ang,strike.way),hypot(p.vx,p.vz)])
   }
   last[j]={q:Float32Array.from(s.q),x:q.x,z:q.z,ang:q.ang}
  })
 }
}
const stat=l=>{const a=l.map(q=>q[0]).sort((x,y)=>x-y);return {n:a.length,median:+a[a.length>>1].toFixed(3),most:+a[Math.floor(a.length*.9)].toFixed(3),max:+a.at(-1).toFixed(3)}}
{
 // As a guest sees it: the kick is known late, and its clock is set back a
 // little by news from the host. The ball only ever moves on.
 const b=striker(),p={x:0,z:0,ang:0,vx:0,vz:5,slot:9},v=[{}],ball={x:0,y:.2,z:.55}
 b.update([p],v,ball,dt,p);v[0].shown=0
 let far=.5
 ;[.05,.066,.06,.077,.094,.09,.107,.124,.14,.157,.15,.174,.19,.207,.224,.24,.257,.274,.29,.307,.324,.34,.357,.374,.39,...Array.from({length:20},(_,i)=>.407+i/60)].forEach((t,i)=>{
  p.act={k:0,t,s:1,h:0};ball.z=.55+25*(i+1)*dt;p.z+=5*dt
  const s=b.update([p],v,ball,dt,null),z=ball.z+(s?.z||0)
  assert(z>=far-1e-6&&z<=ball.z+1e-6,'the drawn ball neither returns nor overtakes: '+far+' '+z);far=z
 })
 assert(Math.abs(far-ball.z)<1e-6,'and has caught up')
}
{
 // A pass that reaches a team-mate while the drawn ball is still behind comes
 // in at its own speed: no spurt over the last metre.
 const b=striker(),p={x:0,z:0,ang:0,vx:0,vz:0,slot:6},q={x:0,z:7,ang:0,vx:0,vz:0,slot:8},v=[{},{}],ball={x:0,y:.2,z:.5}
 b.update([p,q],v,ball,dt,p);let was=.5,fastest=0
 for(let i=1;i<50;i++){
  const t=i*dt;p.act={k:1,t,s:1,h:0};ball.z=Math.min(6.4,.5+17*t)
  const s=b.update([p,q],v,ball,dt,ball.z<6.4?null:q),z=ball.z+(s?.z||0)
  if(ball.z>=6.4)fastest=Math.max(fastest,(z-was)/dt);was=z
 }
 assert(Math.abs(was-6.4)<1e-6,'it gets there');assert(fastest<23,'spurt of '+fastest.toFixed(0)+' m/s')
}
console.log('Boot to centre of the ball, metres. Shots',stat(gaps[0]),'passes',stat(gaps[1]))
console.log('Sudden joints',jumps,'of',frames,'worst',worst.toFixed(0),'body snaps',leaps)
assert(stat(gaps[0]).most<.3&&stat(gaps[1]).most<.3,'the boot is at the ball when it leaves')
// About 7.5 in 100,000 is usual, spread by chance between 5 and 11.
assert(jumps<frames*1.6e-4,'no sudden joints');assert(leaps<4,'the body turns, it does not snap')
