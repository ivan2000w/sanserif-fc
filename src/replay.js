// Slow-motion goal replays. Frames are drawn on the existing players, then the
// live state is put back, so the simulation never notices.
import {goalDelay} from './celebrations.js'
const length=2.3,kept=3.8
// Each pass: playback rate, seconds held after the goal, how much of the end
// of the move it shows, and the camera. Online the celebration cannot be
// extended, so its last seconds make room for one quick pass.
const passes={
 ours:[{rate:.6,after:.8,last:length,view:'behind'},{rate:.4,after:1.3,last:1,view:'net'}],
 theirs:[{rate:.7,after:.8,last:1.7,view:'behind'}],
 online:[{rate:.85,after:.5,last:length,view:'behind'}]
}
const onlineLead=3.2
const fields=['x','z','ang','phase','vx','vz','kick','slide','dive']
const ballFields=['x','y','z']
// The celebration that was picked, without the run before it.
export const shown=c=>c?{p:c.p,style:c.style,on:false,ran:0}:null
const turn=(a,b,k)=>a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*k
const capture=(m,t=m.elapsed)=>({t,half:m.half,owner:m.owner,
 p:m.p.map(p=>fields.map(k=>p[k])),b:ballFields.map(k=>m.b[k]),s:m.p.map(p=>p.skill&&{...p.skill}),
 a:m.p.map(p=>p.act&&{...p.act}),g:m.p.map(p=>!!p.grip)})
function show(m,a,b,k){
 m.p.forEach((p,i)=>{
  fields.forEach((f,j)=>{
  p[f]=f==='ang'?turn(a.p[i][j],b.p[i][j],k):a.p[i][j]+(b.p[i][j]-a.p[i][j])*k
 })
  if(a.s[i])p.skill=a.s[i];else delete p.skill
  const act=a.a[i],next=b.a[i]
  if(act)p.act={...act,t:next&&next.k===act.k&&next.t>act.t?act.t+(next.t-act.t)*k:act.t};else delete p.act
  p.grip=a.g[i]
 })
 ballFields.forEach((f,j)=>m.b[f]=a.b[j]+(b.b[j]-a.b[j])*k)
}
// Where the ball started its last straight line: the strike that scored.
export function strike(frames){
 const at=i=>frames[i].b,n=frames.length-1
 let i=n
 while(i>0&&Math.hypot(at(n)[0]-at(i)[0],at(n)[2]-at(i)[2])<1.5)i--
 const heading=j=>Math.atan2(at(j+1)[2]-at(j)[2],at(j+1)[0]-at(j)[0])
 const reference=Math.atan2(at(n)[2]-at(i)[2],at(n)[0]-at(i)[0])
 while(i>0){
  const step=Math.hypot(at(i)[0]-at(i-1)[0],at(i)[2]-at(i-1)[2])
  if(step>.001&&Math.abs(turn(0,heading(i-1)-reference,1))>.2||frames[i-1].owner)break
  i--
 }
 return {x:at(i)[0],z:at(i)[2]}
}
export class Replay{
 constructor(){this.clear()}
 clear(){this.proof=this.goal=null;this.frames=[];this.clock=null;this.done=false;this.pass=0}
 get playing(){return this.clock!==null}
 record(m,t=m.elapsed){
  if(m.delay||m.wait||m.interval||m.over||m.throwIn){
   if(!m.delay)this.clear()
   // The scorer runs on, so keep where everyone was when it went in.
   else if(m.cheer&&!this.goal)this.goal=capture(m)
   return
  }
  if(this.done)this.clear()
  const last=this.frames.at(-1)
  if(last&&(last.half!==m.half||t<=last.t))this.frames=[]
  this.frames.push(capture(m,t))
  while(t-this.frames[0].t>kept)this.frames.shift()
 }
 // Solo: every goal, once the celebration is about to end. Online: during it.
 ready(m,online=false){
  return !this.done&&!this.playing&&m.restart?.type==='goal'&&m.delay>0&&m.delay<(online?onlineLead:.12)&&this.frames.length>8
 }
 start(m,online=false){
  const end=this.frames.at(-1).t
  this.frames.push({...(this.goal||capture(m)),t:Math.max(online?0:m.elapsed,end+.001),owner:null})
  // The visitors score at the end Sanserif defends.
  this.passes=passes[online?'online':m.attackingSide(m.b.x)?'theirs':'ours']
  this.from=strike(this.frames)
  this.pass=0;this.clock=0
 }
 // One goal kept earlier, for a video: the move, then from behind the net unless the celebration follows.
 load({frames},single){
  this.frames=frames.slice();this.passes=single?passes.ours.slice(0,1):passes.ours;this.final=this.frames.at(-1);this.from=strike(this.frames);this.pass=0;this.clock=0;this.scored=false
 }
 // Puts everyone where they were when the ball crossed the line.
 hold(m,draw){
  const live=capture(m),last=this.final
  try{show(m,last,last,0);draw()}finally{show(m,live,live,0)}
 }
 get span(){return this.frames.at(-1).t-this.frames[0].t}
 // An offside call: the pass again, stopped as the ball leaves the foot, with
 // both lines across the pitch.
 challenged(m){return !!m.proof&&!this.playing&&m.verdict?.kind==='offside'&&m.delay>0&&m.delay<(m.live?5.6:1.3)}
 prove(m){
  const f=m.proof;m.proof=null
  if(this.frames.length<2)return
  const a=m.p.indexOf(f.p),b=f.by?m.p.indexOf(f.by):-1
  // The picture closest to the one that was judged.
  let best=1e9,at=0
  this.frames.forEach((q,i)=>{const d=Math.hypot(q.p[a][0]-f.x,q.p[a][1]-f.z)+(b<0?0:Math.abs(q.p[b][0]-f.line));if(d<=best){best=d;at=i}})
  if(best>4)return
  this.proof=f;this.at=this.frames[at].t;this.clock=0;this.pass=0
 }
 get frozen(){return !!this.proof&&this.clock>this.lead/.6+.15}
 get lead(){return Math.min(.9,this.at-this.frames[0].t)}
 stepProof(m,dt,draw){
  const fresh=this.clock===0,f=this.proof,frames=this.frames
  const t=Math.min(this.at,this.at-this.lead+this.clock*.6)
  this.clock+=dt
  let i=1
  while(i<frames.length-1&&frames[i].t<t)i++
  const a=frames[i-1],b=frames[i],live=capture(m),k=this.clock-this.lead/.6
  const scene=Object.create(m,Object.fromEntries(Object.entries({
   active:f.p,owner:a.owner||f.from,throwIn:null,throwAim:null,travel:null,wait:false,elapsed:fresh?0:1,restart:null,delay:0,verdict:null,
   shot:{view:'line',x:f.line,to:f.x,z:f.by?(f.z+b.p[m.p.indexOf(f.by)][1])/2:f.z,show:Math.max(0,Math.min(1,k/.35)),compare:Math.max(0,Math.min(1,(k-.5)/.35))}
  }).map(([k,value])=>[k,{value,writable:true}])))
  try{show(m,a,b,Math.max(0,Math.min(1,(t-a.t)/(b.t-a.t||1))));draw(scene,f.p,fresh)}finally{show(m,live,live,0)}
  if(k>3.1)this.stop()
 }
 stop(){this.proof=this.goal=null;this.clock=null;this.done=true;this.frames=[]}
 // Calls draw with a view of the match at the replayed instant.
 step(m,dt,draw){
  if(this.proof)return this.stepProof(m,dt,draw)
  const {rate,after,last,view}=this.passes[this.pass],end=this.frames.at(-1).t
  const frames=this.frames,first=Math.max(frames[0].t,end-last),span=end-first
  const fresh=this.clock===0,t=this.clock
  this.clock+=dt*rate
  const live=capture(m),at=first+Math.min(t,span)
  let i=1
  while(i<frames.length-1&&frames[i].t<at)i++
  const a=frames[i-1],b=frames[i]
  const scorer=m.last.slot||!m.last.side?m.last:m.teams[1][10]
  const over=t>span
  this.scored=over
  const scene=Object.create(m,Object.fromEntries(Object.entries({
   active:scorer,owner:over?null:a.owner,throwIn:null,throwAim:null,travel:null,wait:false,
   elapsed:fresh?0:1,shot:{view,from:this.from,end:Math.sign(m.b.x)},restart:over?m.restart:null,cheer:shown(m.cheer),
   // Move the net without starting the celebration again.
   delay:over?(m.last.side===0||m.last.cheers?goalDelay:3.25)-Math.min(.6,t-span):0
  }).map(([k,value])=>[k,{value,writable:true}])))
  try{
   show(m,a,b,Math.max(0,Math.min(1,(at-a.t)/(b.t-a.t||1))))
   draw(scene,scorer,fresh)
  }finally{show(m,live,live,0)}
  if(this.clock>span+after*rate){
   if(++this.pass<this.passes.length)this.clock=0
   else this.stop()
  }
 }
}
