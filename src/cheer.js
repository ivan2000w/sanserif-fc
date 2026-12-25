// The moments right after a goal: the scorer runs free, steered by whoever
// plays for that side, and one button picks the celebration. Without an
// answer the scorer does the one chosen in the squad list.
import {real} from './celebrations.js'
import {begin,doing,REGRET,SLIDE,TRIP,DIVE} from './acts.js'
import {habit} from './pause.js'
const {min,max,hypot,exp,sign,abs}=Math
const clamp=(v,a,b)=>max(a,min(b,v))
// How long there is to choose, and how long the buttons that scored the goal
// are not taken for an answer.
export const freeRun=2.5,deaf=.35

// Four buttons, in the order pass, shot, lob, through ball. Holding the same
// two buttons as for a pass or a shot (1 the first, 2 the second, 3 both)
// gives four others.
export const cheerKeys=['Space','KeyX','KeyV','KeyC']
export const pages=[[5,0,6,15],[18,19,13,10],[3,7,16,17],[8,9,11,12]]
export const cheerFor=(key,mod=0)=>pages[mod]?.[cheerKeys.indexOf(key)]

// A match says with `picks` that somebody is there to choose.
export function cheer(m){
 const p=m.last
 if(!m.picks||p.off||m.humans&&!m.humans.some(h=>!h.away&&h.side===p.side)||!m.humans&&p.side)return null
 return {p,style:null,on:true,ran:0}
}
// Whoever steers the scorer: their own player, or the first friend on that side.
export const steering=m=>m.humans?.find(h=>!h.away&&h.p===m.cheer.p)||m.humans?.find(h=>!h.away&&h.side===m.cheer.p.side)
export function pickCheer(m,style){
 const c=m.cheer
 if(!c?.on||c.ran<deaf||!real.includes(style))return false
 c.style=style;c.on=false
 return true
}
// Arms up, for as long as the run lasts.
function raise(p,h){
 if(doing(p,SLIDE,TRIP,DIVE))return
 if(!doing(p,REGRET))begin(p,REGRET,1,h)
 p.act.t=min(p.act.t,1.2)
}
// Out of the net and away from the hoardings.
function fence(p,dt){
 const x=clamp(p.x,-50.4,50.4),z=clamp(p.z,-27,26),k=1-exp(-dt*7)
 p.x+=(x-p.x)*k;p.z+=(z-p.z)*k
}
// One step of the run. True while it lasts.
export function runFree(m,dt){
 const c=m.cheer
 if(!c?.on)return false
 c.ran+=dt
 if(c.ran>=freeRun){c.on=false;return false}
 const {p}=c,stick=m.humans?steering(m)?.move||[0,0]:m.aimed||[0,0],push=hypot(...stick)
 const end=sign(m.b.x)||1,flag=[end*45-p.x,(sign(p.z)||1)*21-p.z]
 const aim=push>.15?stick:hypot(...flag)>2?flag:[-end,0]
 m.move(p,...aim,push>.15?4.5+3.3*min(1,push):6.6,dt);fence(p,dt)
 if(c.ran>.22)raise(p,3)
 const v=hypot(p.vx,p.vz)||1,ux=p.vx/v,uz=p.vz/v
 const mates=m.p.filter(q=>q.side===p.side&&q!==p&&q.slot&&!q.off).sort((a,b)=>hypot(a.x-p.x,a.z-p.z)-hypot(b.x-p.x,b.z-p.z))
 mates.forEach((q,i)=>{
  const late=.2+.45*((q.id*.37+q.slot*.23)%1)
  if(c.ran<late)return m.move(q,q.vx,q.vz,hypot(q.vx,q.vz)*.98,dt)
  // The nearest ones follow, side by side, the others come closer.
  const side=(i%2?1:-1)*(.9+.35*(i>>1)),back=1.7+.75*(i>>1)
  const x=p.x-ux*back-uz*side-q.x,z=p.z-uz*back+ux*side-q.z,d=hypot(x,z)
  m.move(q,x,z,i<6?min(7.4,d*2.2):min(3.6,d*.5),dt);fence(q,dt)
  raise(q,q.slot%3?3:4)
 })
 for(const q of m.p){
  if(q.side===p.side||q.off)continue
  const k=exp(-dt*3)
  if(!q.slot||abs(q.vx)+abs(q.vz)<.4||q.slide>0)m.move(q,0,0,0,dt)
  else m.move(q,q.vx,q.vz,hypot(q.vx,q.vz)*k,dt)
  if(c.ran>.35+.1*(q.slot%4)&&q.slot%4!==3)raise(q,q.slot?habit(q):1)
 }
 return true
}
// For guests: who scored, how far the run is, and what was picked.
export const packCheer=m=>m.cheer?[m.p.indexOf(m.cheer.p),Math.round(m.cheer.ran*1000)/1000,m.cheer.style??-1,+m.cheer.on]:undefined
export const validCheer=(v,m)=>Array.isArray(v)&&v.length===4&&v.every(Number.isFinite)&&!!m.p[v[0]]&&v[1]>=0&&v[1]<9&&(v[2]===-1||real.includes(v[2]))
export const readCheer=(v,m)=>v?{p:m.p[v[0]],ran:v[1],style:v[2]<0?null:v[2],on:!!v[3]}:null
