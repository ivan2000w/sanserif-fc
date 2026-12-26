import {gait,turnLimit} from './feel.js'
import {fly,low} from './flight.js'
import {pace} from './character.js'
import {receive} from './multiplayer.js'
import {stepRate} from './motion.js'
import {skills} from './skills.js'
import {tick} from './acts.js'

const clamp=(v,min,max)=>Math.max(min,Math.min(max,v))
// Players walk on while the ball is out of play, but not after a goal.
const moving=m=>!m.wait&&(!(m.delay&&m.restart)||!!m.cheer?.on)&&!m.interval&&!m.over
const gap=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
const angle=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a))
function copyPose(out,p){
 out.x=p.x;out.z=p.z;out.vx=p.vx;out.vz=p.vz;out.ang=p.ang;out.phase=p.phase
}

// Replay only movement, on a detached player. Shots, contact, possession,
// player assignment and the match clock always come from the host.
function step(m,p,move,run,ms){
 const n=Math.ceil(ms/10),fast=pace(m,m.active)
 for(let i=0;i<n;i++)m.move(p,move[0],move[1],gait(move,run)*fast,ms/n/1000)
}
// Only the host judges play. Between updates, fly a private copy for up
// to 95 ms with the same gravity, drag, spin and ground contacts.
const horizon=95
function forecast(path,now,confirmed=0){
 const age=clamp(now-path.at,0,horizon+confirmed),dt=(age-path.age)/1000
 const n=Math.ceil(dt*90-1e-9),b=path.b
 for(let i=0;i<n;i++)fly(b,dt/n)
 path.age=age
 // Finish the correction by the time extrapolation stops.
 const fade=Math.max(0,1-age/horizon)**2
 return {x:b.x+path.dx*fade,y:Math.max(low,b.y+path.dy*fade),z:b.z+path.dz*fade}
}
export class GuestMotion{
 constructor(){
  this.history=[]
  this.sequence=0
  this.positions=Array.from({length:22},()=>({}))
  this.display=Array.from({length:22},()=>({}))
  this.ball={}
  this.at=-Infinity
 }
 record(now,move,run,press){
  const sample={seq:++this.sequence,now,move,run,press:press&3}
  this.history.push(sample)
  if(this.history.length>40)this.history.shift()
  return sample.seq
 }
 snapshot(m,data,seat,now){
  const active=m.active,owner=m.owner,half=m.half,live=moving(m)
  const oldBall={...m.b},wasImpact=m.travel?.part
  m.p.forEach((p,i)=>copyPose(this.display[i],p))
  if(!receive(m,data,seat))return false
  const continuous=live&&moving(m)&&half===m.half&&now-this.at<300&&!data.final
  this.at=now
  if(!continuous)this.last=now
  this.predicted=null
  this.live=moving(m)&&!data.final
  Object.assign(this.ball,m.b)
  const previous=this.flight
  this.flight=this.live&&!m.owner&&!m.delay?{b:{...m.b},at:now,age:0,dx:0,dy:0,dz:0}:null
  m.p.forEach((p,i)=>{
   const target=this.positions[i]
   copyPose(target,p)
   if(continuous&&gap(this.display[i],p)<3.5&&!(active!==m.active&&(p===active||p===m.active)))
    copyPose(p,this.display[i])
  })
  if(!this.live)return true
  const along=oldBall.vx*m.b.vx+oldBall.vz*m.b.vz
  const impact=data.ric?(!wasImpact||along<=0):this.flight&&along<0
  if(continuous&&!impact&&owner===m.owner&&gap(oldBall,m.b)<3.5){
   if(previous&&this.flight){
    // Bring the previous arc to the packet arrival time, then fade out
    // only the position correction. A new impact bypasses this blend.
    // If prediction had stopped, the new frame now confirms play went
    // on. Allow one display step to resume without another frozen frame.
    const at=forecast(previous,now,clamp(now-this.last,0,50))
    this.flight.dx=at.x-m.b.x;this.flight.dz=at.z-m.b.z
    this.flight.dy=at.y-m.b.y
    Object.assign(m.b,at)
   }else if(!this.flight){
    m.b.x=oldBall.x;m.b.y=oldBall.y;m.b.z=oldBall.z
   }
  }
  const target=this.positions[data.a[seat]]
  if(!continuous||m.delay||active!==m.active||!m.active.slot||m.active.slide||m.active.dive||m.active.skill||data.auto?.[seat])return true
  const ack=data.ack?.[seat]
  if(!Array.isArray(ack)||!Number.isFinite(ack[1]))return true
  const history=this.history,index=history.findIndex(q=>q.seq===ack[0])
  if(index<0)return true
  // ACK age is measured by the host; all other times use the guest's clock.
  const from=Math.max(now-260,history[index].now+Math.max(0,ack[1]))
  const prediction={...target,wind:m.active.wind,slide:0,block:0,kick:m.active.kick,dive:0}
  for(let i=index;i<history.length;i++){
   const cmd=history[i]
   if(cmd.press===2||cmd.press&&m.owner?.side!==m.active.side)return true
   const span=(history[i+1]?.now??now)-Math.max(from,cmd.now)
   if(span>0)step(m,prediction,cmd.move,cmd.run,span)
  }
  this.predicted=prediction
  return true
 }
 advance(m,now,move,run,press){
  if(!this.live)return
  const age=now-this.at
  // Do not keep skating or carrying the ball through a network outage.
  if(age>140)return
  const dt=clamp(now-this.last,0,50)/1000
  this.last=now
  if(!dt)return
  const ahead=Math.min(horizon,age)/1000,blend=1-Math.exp(-dt*22)
  press&=3
  if(press===2||press&&m.owner?.side!==m.active.side)this.predicted=null
  if(this.predicted)step(m,this.predicted,move,run,Math.min(age,dt*1000))
  for(let i=0;i<m.p.length;i++){
   if(m.p[i].off)continue
   const p=m.p[i],local=p===m.active&&!p.skill&&this.predicted,q=local||this.positions[i]
   const t=local?0:ahead,k=local?1-Math.exp(-dt*14):blend
   const drift=age>horizon&&!local?0:dt
   const dx=p.x+q.vx*drift,dz=p.z+q.vz*drift
   p.x=clamp(dx+(q.x+q.vx*t-dx)*k,-52.38,52.38)
   p.z=clamp(dz+(q.z+q.vz*t-dz)*k,-33.94,33.94)
   p.vx=q.vx;p.vz=q.vz
   if(p.skill)p.skill.t=Math.min(1,p.skill.t+drift/skills[p.skill.kind].time)
   // A new prediction can pick the opposite turn on a 180-degree cut.
   // Correct along the short arc, within the host's turning speed.
   const turn=angle(p.ang,q.ang)*(local?1:blend)
   p.ang+=clamp(turn,-turnLimit*dt,turnLimit*dt)
   tick(p,drift)
   const rate=stepRate(p,Math.hypot(q.vx,q.vz),p===m.owner)
   p.phase+=rate*drift
   p.phase+=angle(p.phase,q.phase+rate*t)*k
  }
  if(m.owner&&!m.delay){m.follow(dt);return}
  if(this.flight){Object.assign(m.b,forecast(this.flight,now));return}
  // The scorer runs on while the ball lies in the net.
  if(m.cheer){Object.assign(m.b,this.ball);return}
  for(const key of ['x','y','z']){
   const velocity=this.ball['v'+key]
   const x=m.b[key]+velocity*(age>horizon?0:dt)
   m.b[key]=x+(this.ball[key]+velocity*ahead-x)*blend
  }
  m.b.y=Math.max(.18,m.b.y)
 }
}
