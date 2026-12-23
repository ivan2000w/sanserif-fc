// Slow-motion goal replay for solo matches. Frames are drawn on the existing
// players, then the live state is put back, so the simulation never notices.
import {goalDelay} from './celebrations.js'
const length=2.3,rate=.55,after=1.1
const fields=['x','z','ang','phase','vx','vz','kick','slide','dive']
const ballFields=['x','y','z']
const turn=(a,b,k)=>a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*k
const capture=m=>({t:m.elapsed,half:m.half,owner:m.owner,
 p:m.p.map(p=>fields.map(k=>p[k])),b:ballFields.map(k=>m.b[k]),s:m.p.map(p=>p.skill&&{...p.skill})})
function show(m,a,b,k){
 m.p.forEach((p,i)=>{
  fields.forEach((f,j)=>{
  p[f]=f==='ang'?turn(a.p[i][j],b.p[i][j],k):a.p[i][j]+(b.p[i][j]-a.p[i][j])*k
 })
  if(a.s[i])p.skill=a.s[i];else delete p.skill
 })
 ballFields.forEach((f,j)=>m.b[f]=a.b[j]+(b.b[j]-a.b[j])*k)
}
export class Replay{
 constructor(){this.clear()}
 clear(){this.frames=[];this.clock=null;this.done=false}
 get playing(){return this.clock!==null}
 record(m){
  if(m.delay||m.wait||m.interval||m.over||m.throwIn){
   if(!m.delay)this.clear()
   return
  }
  if(this.done)this.clear()
  const last=this.frames.at(-1)
  if(last&&(last.half!==m.half||m.elapsed<=last.t))this.frames=[]
  this.frames.push(capture(m))
  while(m.elapsed-this.frames[0].t>length)this.frames.shift()
 }
 // Sanserif's goals only, once the celebration is about to end.
 ready(m){
  return !this.done&&!this.playing&&m.restart?.type==='goal'&&m.restart.side===1&&m.delay>0&&m.delay<.12&&this.frames.length>8
 }
 start(m){
  this.frames.push({...capture(m),t:Math.max(m.elapsed,this.frames.at(-1).t+.001),owner:null})
  this.clock=0
 }
 stop(){this.clock=null;this.done=true;this.frames=[]}
 // Calls draw with a view of the match at the replayed instant.
 step(m,dt,draw){
  const frames=this.frames,first=frames[0].t,span=frames.at(-1).t-first
  const fresh=this.clock===0,t=this.clock
  this.clock+=dt*rate
  const live=capture(m),at=first+Math.min(t,span)
  let i=1
  while(i<frames.length-1&&frames[i].t<at)i++
  const a=frames[i-1],b=frames[i]
  const scorer=m.last.side===0?m.last:m.teams[0][10]
  const over=t>span
  const scene=Object.create(m,Object.fromEntries(Object.entries({
   active:scorer,owner:over?null:a.owner,throwIn:null,throwAim:null,travel:null,wait:false,
   elapsed:fresh?0:1,restart:over?m.restart:null,
   // Move the net without starting the celebration again.
   delay:over?(m.last.side===0?goalDelay:3.25)-Math.min(.6,t-span):0
  }).map(([k,value])=>[k,{value,writable:true}])))
  try{
   show(m,a,b,Math.max(0,Math.min(1,(at-a.t)/(b.t-a.t||1))))
   draw(scene,scorer,fresh)
  }finally{show(m,live,live,0)}
  if(this.clock>span+after*rate)this.stop()
 }
}
