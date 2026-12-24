// Recorded steps: when they are used, that they hold the ground, and their cost.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {pathToFileURL} from 'node:url'
import {build} from 'esbuild'
const out='node_modules/.steps-'+process.pid+'.mjs'
await build({stdin:{contents:"export * from './src/acting.js';export {library} from './src/matching.js';export {drive,comeRound} from './src/feel.js';export {cadence} from './src/motion.js'",resolveDir:'.'},bundle:true,format:'esm',platform:'node',loader:{'.sfc':'binary'},external:['three'],outfile:out,logLevel:'error'})
const {perform,setRest,library,drive,comeRound,cadence}=await import(pathToFileURL(out));fs.rmSync(out)
const T=await import('three'),{hypot,sin,cos,atan2,PI,max,min}=Math
const at=[[0,.9,0],[0,1.02,0],[0,1.2,0],[0,1.47,0],[0,1.56,0],[-.18,1.42,0],[-.18,1.14,0],[-.18,.89,0],[-.09,.86,0],[-.09,.47,0],[-.09,.08,0],[.18,1.42,0],[.18,1.14,0],[.18,.89,0],[.09,.86,0],[.09,.47,0],[.09,.08,0]]
const parent=[-1,0,1,2,3,2,5,6,0,8,9,2,11,12,0,14,15]
setRest(at.map((p,i)=>({parent:parent[i],position:new T.Vector3(...p)})))
const t0=performance.now(),lib=library(),ready=performance.now()-t0
assert(lib.total>3000&&lib.q.every(Number.isFinite)&&lib.data.every(Number.isFinite),'complete recordings')
// No foot in the recordings spins between two frames.
let spin=0
for(const {start,count} of lib.clips)for(let f=start+1;f<start+count;f++)for(const b of [10,16]){
 let d=0;for(let j=0;j<4;j++)d+=lib.q[(f*17+b)*4+j]*lib.q[((f-1)*17+b)*4+j];spin=max(spin,2*Math.acos(min(1,Math.abs(d)))*180/PI)
}
assert(spin<50,'a recorded foot spins: '+spin)
// One player, told where to go. `watch` keeps the body facing up the pitch.
const R=at.map((p,i)=>new T.Vector3(...p).sub(parent[i]<0?new T.Vector3():new T.Vector3(...at[parent[i]])))
function play(plan,secs,{watch=false,told=true}={}){
 const p={id:5,x:0,z:0,vx:0,vz:0,ang:0,phase:0,slot:4,open:watch},v={},dt=1/60;let used=0,n=0,slip=0,down=0,low=9,last,peak=0,changes=0;const G=[],P=[]
 for(let i=0;i<secs*60;i++){
  const [x,z]=plan(i*dt),s=hypot(x,z);drive(p,x,z,s,dt);if(told){p.wx=x;p.wz=z}
  p.x+=p.vx*dt;p.z+=p.vz*dt;const speed=hypot(p.vx,p.vz)
  if(!watch&&speed>.6)comeRound(p,atan2(p.vx,p.vz),dt)
  p.phase+=dt*cadence(speed)
  const pose=perform(p,v,dt,i*dt,{x:p.x,y:.1,z:p.z+6},false,[1,1,1],{})
  assert(pose.q.every(Number.isFinite)&&pose.root.every(Number.isFinite))
  for(let b=0;b<17;b++){const q=new T.Quaternion(...pose.q.slice(b*4,b*4+4)),a=parent[b];G[b]=a<0?q:G[a].clone().multiply(q);P[b]=a<0?new T.Vector3(...pose.root):R[b].clone().applyQuaternion(G[a]).add(P[a])}
  const feet=[10,16].map(b=>[p.x+P[b].x*cos(p.ang)+P[b].z*sin(p.ang),p.z-P[b].x*sin(p.ang)+P[b].z*cos(p.ang)])
  if(last&&speed>.5)for(const e of [0,1])if(v.acting.steps[e].on&&last.on[e]){down++;slip+=hypot(feet[e][0]-last.feet[e][0],feet[e][1]-last.feet[e][1])*60}
  last={feet,on:[0,1].map(e=>v.acting.steps[e].on)}
  for(const b of [9,15])low=min(low,P[b].y)
  peak=max(peak,P[10].y,P[16].y);n++;used+=v.acting.step.at>=0;changes+=v.acting.step.age===0&&i>0
 }
 return {used:used/n,changes:changes/secs,slip:slip/max(1,down),low,peak,at:v.acting.step.at,p}
}
const even=play(()=>[0,6],8);assert(even.used<.35,'an even run stays with the loop: '+even.used)
const stop=play(t=>[0,t%2.4<1.4?7:0],7.2);assert(stop.used>.12,'starts and stops are recorded: '+stop.used)
const cut=play(t=>{const a=Math.floor(t/1.1)*PI/2;return [6.5*sin(a),6.5*cos(a)]},8);assert(cut.used>.3,'cuts are recorded: '+cut.used)
const side=play(t=>[t%3<1.5?3:-3,0],6,{watch:true});assert(side.used>.6,'side steps are recorded: '+side.used)
const guest=play(t=>{const a=Math.floor(t/1.1)*PI/2;return [6.5*sin(a),6.5*cos(a)]},8,{told:false});assert(guest.used>.25,'also when only the speed is known: '+guest.used)
for(const [k,r] of Object.entries({even,stop,cut,side,guest})){
 // Legs that keep changing their mind look restless from the stands.
 assert(r.changes<2.2,k+': '+r.changes.toFixed(1)+' changes of steps a second')
 assert(r.slip<.3,k+': a standing foot slides '+r.slip.toFixed(2)+' m/s')
 assert(r.low>.15&&r.peak<.95,k+': knees off the grass, feet below the hips '+r.low.toFixed(2)+' '+r.peak.toFixed(2))
}
const rest=play(t=>[0,t<1?6:0],4);assert(hypot(rest.p.vx,rest.p.vz)<.05&&rest.at<0,'someone standing stands')
console.log('changes',[even,stop,cut,side,guest].map(r=>r.changes.toFixed(1)).join(' '));console.log('Recorded steps ready in '+ready.toFixed(0)+' ms. Used: even '+even.used.toFixed(2)+', stops '+stop.used.toFixed(2)+', cuts '+cut.used.toFixed(2)+', sideways '+side.used.toFixed(2)+', by speed alone '+guest.used.toFixed(2)+'. Slip '+[even,stop,cut,side].map(r=>r.slip.toFixed(2)).join(' ')+' m/s, foot turns at most '+spin.toFixed(0)+' degrees.')
