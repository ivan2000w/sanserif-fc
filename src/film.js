// Short scenes around the match: the teams walk out before kick-off, and the
// players after the final whistle. Like a replay, a scene is drawn on the
// existing players and the live state is put back, so the match never notices.
import {cadence} from './motion.js'
import {goalDelay,soloLead} from './celebrations.js'
import {begin,tick,REGRET} from './acts.js'
import {habit} from './pause.js'
import {lines,staged} from './lineup.js'
import {scenes,show,cast as ceremony,staged as honoured} from './ceremony.js'

const {sin,cos,atan2,hypot,min,max,PI,sign}=Math
const clamp=(v,a,b)=>max(a,min(b,v)),mix=(a,b,k)=>a+(b-a)*k
const smooth=t=>{const k=clamp(t,0,1);return k*k*(3-2*k)}
const fields=['x','z','ang','phase','vx','vz','kick','slide','dive']
const quiet={kick:0,slide:0,dive:0}

// Two lines come out between the benches.
const walk=1.5,gapX=1.05,gapZ=1.55,front=-27.5
const order=team=>team.filter(p=>!p.off)
function marching(p,i,side,t){
 const z=front-i*gapZ+walk*t
 return {...quiet,x:(side?1:-1)*gapX,z,ang:0,vx:0,vz:walk}
}
const wide=cam=>cam<1
// Each shot: seconds, where everyone is, and the camera: position, target, angle.
const shots={
 street:{time:5,place:marching,camera:(t,k,a)=>({
  street:t,at:[mix(-1.95,.3,k),mix(.86,2.25,k),13-t*2.7],to:[0,mix(3.5,4.8,k),-20],fov:wide(a)?68:mix(53,47,k)
 })},
 stadium:{time:3.2,
  place:(p,i,side)=>marching(p,i,side,-2),
  camera:(t,k,a)=>({at:[mix(-42,-24,k),mix(21,12,k),mix(33,31,k)],to:[mix(6,0,k),mix(5,2,k),mix(-16,-24,k)],fov:wide(a)?66:46})},
 tunnel:{time:4.4,place:marching,
  camera:(t,k,a)=>{const z=front+walk*t;return wide(a)?{at:[mix(.25,-.15,k),1.95,z+mix(7.4,6,k)],to:[0,1.05,z-2.5],fov:58}:{at:[mix(-3.4,-2.1,k),1.5,z+mix(6.6,5,k)],to:[.2,1.15,z-2.5],fov:36}}},
 // Then the line-up, see lineup.js.
 ...lines
}
export const walkOut=(full=true)=>full?['street','stadium','tunnel',...Object.keys(lines)]:['stadium']

export class Film{
 constructor(){this.clear()}
 clear(){this.list=this.who=null;this.at=0;this.clock=0;this.kind='';this.name=''}
 get playing(){return !!this.list}
 // Before the match.
 open(m,full=true){
  this.clear();this.kind='open';this.list=walkOut(full);this.stage(m)
 }
 // After it: the winners celebrate around `hero`, or the players take it in.
 close(m,won,hero){
  this.clear();this.kind=won?'won':'lost';this.hero=hero;this.list=[this.kind];this.stage(m)
 }
 // After a won cup final: the same, then the ceremony. `second` is the next
 // one to lift the cup, `again` leaves out the first scene.
 crown(m,hero,second,again=false){
  this.clear();this.kind='crown';this.hero=hero;this.who=ceremony(m,second);this.list=again?[...show]:['won',...show];this.stage(m)
 }
 // Half-time: everyone heads for the dressing rooms.
 rest(m){this.clear();this.kind='half';this.list=['half'];this.stage(m)}
 stop(){this.clear()}
 stage(m){
  const name=this.name=this.list[this.at]
  this.clock=0;this.fresh=true
  this.cast=m.p.map(p=>({phase:p.phase,...Object.fromEntries(fields.map(k=>[k,p[k]]))}))
  if(shots[name]||scenes[name])return
  if(name==='half'){
   // Two loose groups on their way to the tunnel, talking it over.
   const sides=[0,0]
   this.cast.forEach((q,i)=>{
    const p=m.p[i]
    if(p.off)return
    const k=sides[p.side]++,row=k>>1
    Object.assign(q,quiet,{x:(p.side?4.6:-1.2)+(k%2?1.15:-.5)+sin(i*7)*.5,z:-8+row*2.3+cos(i*5)*.6,vx:0,vz:-walk*(1+sin(i*3)*.06),ang:PI})
   })
   return
  }
  this.cast.forEach((q,i)=>{
   const p=m.p[i]
   Object.assign(q,quiet)
   const v=hypot(q.vx,q.vz),limit=min(1,1.3/(v||1));q.vx*=limit;q.vz*=limit
   if(name==='lost'&&p.slot&&!p.off&&!p.side){const act={};begin(act,REGRET,1,habit(p));q.act=act.act}
  })
  if(name==='won'){
   // Room around the scene, away from the goals and the touchlines.
   const q=this.cast[m.p.indexOf(this.hero)]
   q.x=clamp(q.x,-34,34);q.z=clamp(q.z,-20,20);q.vx=q.vz=0;q.ang=0
  }
 }
 // Draws one picture. Returns false once the scene is over.
 step(m,dt,aspect,draw){
  if(!this.list)return false
  const shot=shots[this.name]||scenes[this.name],length=shot?shot.time:this.name==='won'?4.75:this.kind==='half'?3.4:4.2
  if(this.clock>=length){
   if(++this.at>=this.list.length){this.clear();return false}
   this.stage(m);return this.step(m,0,aspect,draw)
  }
  const t=this.clock,fresh=this.fresh
  this.clock+=dt;this.fresh=false
  let film=null,view,eyes=null,gala=this.who?{}:null
  const teams=m.teams.map(order),cast=this.cast.filter((q,i)=>!m.p[i].off)
  if(lines[this.name]){
   const set=staged(m,this.name,t,aspect)
   for(const [p,place] of set.places){
    const q=this.cast[m.p.indexOf(p)]
    Object.assign(q,quiet,{act:null},place);q.phase+=cadence(q.vz)*dt
   }
   film=set.film;eyes=set.eyes
   view={active:m.teams[film.set][0],last:m.last,restart:null,delay:0}
  }else if(scenes[this.name]){
   const set=honoured(m,this.name,t,aspect,this.who)
   for(const [p,place] of set.places){
    const q=this.cast[m.p.indexOf(p)],on=hypot(place.vx,place.vz)
    Object.assign(q,quiet,{act:null,raised:0,medal:false},place);q.phase+=cadence(on)*dt
   }
   film=set.film;gala=set.gala
   view={active:this.who.captain,last:m.last,restart:null,delay:0}
  }else if(shot){
   teams.forEach((team,side)=>team.forEach((p,i)=>{
    const q=this.cast[m.p.indexOf(p)],phase=q.phase
    Object.assign(q,shot.place(p,i,side,t));q.act=null
    q.phase=phase+cadence(hypot(q.vx,q.vz))*dt
   }))
   film=shot.camera(t,smooth(t/shot.time),aspect)
   view={active:m.teams[0][0],last:m.last,restart:null,delay:0}
  }else if(this.kind==='half'){
   for(const q of cast){q.z+=q.vz*dt;q.phase+=cadence(walk)*dt}
   const k=smooth(t/length)
   film={at:[mix(-6.5,-4.6,k),mix(1.7,2.5,k),mix(-15,-15.8,k)],to:[mix(-.4,.6,k),1.25,mix(-8.5,-12,k)],fov:wide(aspect)?58:42}
   view={active:m.teams[0][0],last:m.last,restart:null,delay:0}
  }else{
   for(const q of cast){
    const slow=Math.exp(-dt*1.1);q.vx*=slow;q.vz*=slow
    q.x=clamp(q.x+q.vx*dt,-52,52);q.z=clamp(q.z+q.vz*dt,-33.5,33.5);q.phase+=cadence(hypot(q.vx,q.vz))*dt
    tick(q,dt)
   }
   if(this.name==='won')view={active:this.hero,last:this.hero,restart:{type:'goal'},delay:goalDelay-soloLead-1-t}
   else{
    // One of ours in the foreground, the pitch emptying behind.
    const p=this.hero,q=this.cast[m.p.indexOf(p)],a=mix(-.7,.35,smooth(t/length)),r=wide(aspect)?6.4:5
    film={at:[q.x+sin(a)*r,1.45,q.z+cos(a)*r],to:[q.x,1.3,q.z],fov:wide(aspect)?50:34}
    q.ang+=atan2(sin(-.2-q.ang),cos(-.2-q.ang))*min(1,dt*2)
    view={active:p,last:m.last,restart:null,delay:0}
   }
  }
  const end=this.name==='won'?m.dir(0):1
  const scene=Object.create(m,Object.fromEntries(Object.entries({
   owner:null,throwIn:null,throwAim:null,travel:null,free:null,corner:null,wait:false,shot:null,pk:null,film,gala,closing:this.name==='won',
   elapsed:fresh?0:1,...view
  }).map(([k,value])=>[k,{value,writable:true}])))
  // Out of the way: on the centre spot, in a net, or where everyone is looking.
  // In the line-up they look into the camera.
  const ball=eyes?{x:eyes[0],y:eyes[1],z:eyes[2],vx:0,vy:0,vz:0}:this.name==='won'?{x:end*49,y:.205,z:0,vx:0,vy:0,vz:0}:{x:this.kind==='lost'?-49:0,y:.205,z:this.kind==='half'||scenes[this.name]?-41:0,vx:0,vy:0,vz:0}
  const live=m.p.map(p=>[fields.map(k=>p[k]),p.act,p.skill,p.throwPhase])
  try{
   m.p.forEach((p,i)=>{
    const q=this.cast[i]
    for(const k of fields)p[k]=q[k]
    if(q.act)p.act=q.act;else delete p.act
    p.raised=q.raised;p.medal=q.medal
     delete p.skill;delete p.throwPhase
   })
   draw(scene,ball,view.active,fresh)
  }finally{
   m.p.forEach((p,i)=>{
    const [values,act,skill,phase]=live[i]
    fields.forEach((k,j)=>p[k]=values[j])
    delete p.raised;delete p.medal
    if(act)p.act=act;else delete p.act
    if(skill)p.skill=skill
    if(phase!==undefined)p.throwPhase=phase
   })
  }
  return true
 }
}
