import {endFlight} from './first-touch.js'
// Balls in the air. Both teams see where a high ball comes down, go there and
// jump; the best placed one heads it. Without this the player the ball was
// meant for got it every time, with defenders watching.
import {trait} from './character.js'
import {begin,doing,HEADER,PUNCH} from './acts.js'
import {touched} from './offside.js'
import {ease} from './feel.js'
import {drop} from './flight.js'
const {hypot,abs,exp,sqrt,max,min,sign,sin,cos,atan2}=Math
const clamp=(v,a,b)=>max(a,min(b,v))
const far=(p,x,z)=>hypot(p.x-x,p.z-z)
// Contact with the forehead at the top of a jump, and with a keeper's gloves.
const brow=2.3,glove=2.65

const high=m=>!m.owner&&!!m.travel&&m.travel.kind!=='shot'&&m.travel.kind!=='throw'&&m.b.vy!==0
const mine=(m,p)=>m.humans?!!m.own(p):p===m.active&&!p.side
const fit=p=>p.slot&&!p.off&&p.block<=.1&&!p.slide&&!p.down

// Who goes up against the receiver: chosen once for each ball in the air.
function plan(m){
 const t=m.travel
 if(m.air?.travel===t)return m.air
 const at=drop(m.b,1.9),air=m.air={travel:t,at,men:[],keeper:Math.random(),miss:Math.random()*6.283}
 if(!at||at.t<.35||m.opts.air===0)return air
 const foes=m.teams[1-t.p.side].filter(p=>fit(p)&&!mine(m,p)&&max(0,far(p,at.x,at.z)-1)/7.6<at.t+.1)
 air.men=foes.sort((a,b)=>far(a,at.x,at.z)-far(b,at.x,at.z)).slice(0,2)
 return air
}
// A defender on the way to the ball: goal-side of the spot, the second one a
// step behind him for what gets through.
export function contest(m,p,dt){
 if(!high(m)||p.side===m.travel.p.side)return false
 const air=plan(m),n=air.men.indexOf(p)
 // The keeper has called for it: only one defender stays with the attacker.
 if(n<0||!air.at||n&&air.called)return false
 const now=drop(m.b,2.1)||drop(m.b,1.7)
 if(!now)return false
 // It takes a moment to read the flight, longer on the easy levels.
 const slow=p.side?ease(m):0
 if(m.travel.age<.16+.4*slow)return false
 const dir=m.dir(p.side),off=n?1.7:.2,err=n?0:.2+.5*slow
 // In time for the jump, not a step late out of politeness.
 const x=clamp(now.x-dir*off+cos(air.miss)*err,-52,52)-p.x,z=now.z+sin(air.miss)*err-p.z
 m.move(p,x,z,min(8.4-1.1*slow,max(hypot(x,z)*3.2,hypot(x,z)/max(.12,now.t))),dt)
 return true
}
// Where someone who holds the pressing button should run.
export const landing=m=>high(m)&&m.travel.land&&(m.b.y>1.75||m.b.vy>0)?drop(m.b,m.b.vy>0||m.b.y>2.1?2.05:1.7):null

// Does the keeper come for this one? Only close to goal, with time to get
// there before anybody's forehead.
export function claims(m,k){
 if(!high(m)||m.travel.p.side===k.side&&m.travel.kind==='pass')return null
 const at=drop(m.b,2.5)
 if(!at||m.opts.air===0)return null
 const air=plan(m),out=52.5+at.x*m.dir(k.side)
 if(out>8.5||out<.3||abs(at.z)>8.5)return null
 const late=max(0,far(k,at.x,at.z)-.8)/6-at.t
 if(late>.02||air.keeper>(out<5.6?.5:.3)-(k.side?.35*ease(m):0))return null
 air.called=true
 // Run through the spot, he has no time to stop politely in front of it.
 const d=far(k,at.x,at.z)||1,on=d>1?1.4:0
 return {x:at.x+(at.x-k.x)/d*on,z:at.z+(at.z-k.z)/d*on,speed:6.6}
}

// Tackle or shoot pressed under a ball in the air: jump for it. Best a moment
// before it arrives, and it goes where the stick points.
export function jumpFor(m,p,move){
 if(!high(m)||!fit(p)||m.b.y<1)return false
 const at=drop(m.b,1.5)
 if(!at||at.t>1.3||far(p,at.x,at.z)>1.2+7*at.t||at.t>.9&&far(p,at.x,at.z)>6)return false
 const t=drop(m.b,1.95)?.t??0
 delete p.next
 p.up={until:m.elapsed+at.t+.15,move:[...move],skill:clamp(1-abs(t-.32)/.5,0,1)}
 return true
}
const ready=(m,p)=>p.up?.until>m.elapsed?p.up:p.volley?.until>m.elapsed?p.volley:null
export const jumps=(m,p)=>!!ready(m,p)||m.air?.travel===m.travel&&m.air.men.includes(p)

// How well somebody is placed for the header.
function claimOf(m,p,b){
 const d=far(p,b.x,b.z),t=m.travel,foe=p.side!==t.p.side
 const force=p.slot?(trait(m,p).leap-1.25)*.7:.85
 const press=p.up?.until>m.elapsed?.1+.4*p.up.skill:mine(m,p)&&foe?-.45:0
 const level=p.side?clamp(((m.opts.skill??1)-1)*1.2,-.3,.3)-.35*ease(m):0
 return force+press+level-.5*d+(foe?0:.1)+Math.random()*1.1
}
function loose(m,p,vx,vz,vy){
 touched(m,p)
 m.corner=null;m.last=p;m.pressPlan=null;m.setup=null
 Object.assign(m.b,{vx,vz,vy})
 endFlight(m)
 m.travel={kind:'loose',p,age:0,target:null,through:false,lead:null,land:null}
}
// Away from goal and towards the side, or where the stick points.
function clear(m,p,foes){
 const dir=m.dir(p.side),b=m.b,aim=p.up?.until>m.elapsed?p.up.move:[0,0],way=hypot(...aim)
 const wide=sign(b.z)||1,near=52.5+b.x*dir<22
 let a=way>.2?atan2(aim[0],aim[1])+(Math.random()-.5)*.5:near?atan2(dir*(.55+Math.random()*.5),wide*(.4+Math.random()*.8)):atan2(dir,(Math.random()-.5)*1.4)
 const power=(near?9.5:7)+Math.random()*3.5-(foes?1.5:0)
 loose(m,p,sin(a)*power,cos(a)*power,near?3.4+Math.random()*2:1.5+Math.random()*1.5)
 m.stats[p.side].steals++;m.mark(p,'steals')
 m.fx('block')
}
// Somebody to jump into the keeper where he meets the ball.
export const crowded=(m,k,x,z,room=2.1)=>m.teams[1-k.side].some(p=>!p.off&&far(p,x,z)<room)
// The keeper has won it. The ball still has to get into the gloves.
function gather(m,t){
 const {b}=m,{p,fists}=t.hands,d=far(p,b.x,b.z)
 if(d>.5&&b.y>1.5&&far(p,b.x+b.vx/90,b.z+b.vz/90)<d-.02)return 'wait'
 delete t.hands
 if(!fists||d>1.5)return d>1.5?false:p
 // Fists, with bodies around him.
 const dir=m.dir(p.side),a=atan2(dir*(.8+Math.random()*.4),(sign(b.z)||1)*(.2+Math.random()*.8)),v=11+Math.random()*4
 if(!p.act){begin(p,PUNCH,1);p.act.t=.3}
 loose(m,p,sin(a)*v,cos(a)*v,4)
 m.mark(p,'saves');m.fx('save','Le gardien dégage du poing !')
 return true
}
// Settles a ball that arrives at head height with both sides near it. Returns
// true when the ball has been played, 'wait' while it is on its way to a
// head, and a keeper who has caught it.
export function duel(m){
 const {b,travel:t}=m
 if(t?.hands)return gather(m,t)
 if(!high(m)||b.vy>=0||b.y>glove||b.y<1.45||t.age<.35||t.settled||m.opts.air===0)return false
 const gone=[]
 for(const p of m.p){
  if(p===t.p&&(t.fresh||t.age<.6)||p.off||p.block>.1)continue
  const d=far(p,b.x,b.z)
  if(!p.slot?p.side!==t.p.side&&d<1.45&&52.5+p.x*m.dir(p.side)<16.5:b.y<brow&&d<1.75&&fit(p)&&(p===t.target||jumps(m,p)||trait(m,p).leap>1.6&&d<1))gone.push(p)
 }
 const foes=gone.filter(p=>p.side!==t.p.side)
 if(!foes.length)return false
 const keeper=foes.find(p=>!p.slot)
 // Nobody plays it before it is within reach of a forehead.
 const next=p=>far(p,b.x+b.vx/90,b.z+b.vz/90)
 if(!keeper&&b.y>1.6&&min(...gone.map(p=>far(p,b.x,b.z)))>.8&&gone.some(p=>next(p)<far(p,b.x,b.z)))return 'wait'
 const mates=gone.length-foes.length
 let win=null,best=-Infinity
 for(const p of gone){if(far(p,b.x,b.z)>1.5)continue;const s=claimOf(m,p,b);if(s>best){best=s;win=p}}
 if(!win)return false
 t.settled=true
 for(const p of gone)if(p.slot&&!doing(p,HEADER)&&!p.act){begin(p,HEADER,1);p.act.t=.32}
 for(const p of gone)if(p!==win&&p.slot)p.block=max(p.block,.28)
 if(win.side===t.p.side){
  // He gets there first: heads at goal if asked to, else brings it down with
  // somebody on his back.
  if(win.next?.until>=m.elapsed&&win.next.flight===t.token)return false
  if(!ready(m,win)){
   // In front of goal he heads for it by himself, only less well than when told.
   if(t.through!==2||win.x*m.dir(win.side)<39||abs(win.z)>9.5){win.heavy=.8;return false}
   win.volley={until:m.elapsed+.5,move:[0,0],untold:true}
  }
  if(win.up){win.volley={until:win.up.until,move:win.up.move};delete win.up}
  t.hurried=true
  return false
 }
 if(!win.slot){
  // Caught cleanly when he has room for it. In a crowd he has mostly made up
  // his mind on the way up, see prepare() in match.js.
  t.hands={p:win,fists:doing(win,PUNCH)||!doing(win,HEADER)&&crowded(m,win,b.x,b.z,1.6)&&Math.random()<.5}
  return gather(m,t)
 }
 clear(m,win,mates)
 return true
}
