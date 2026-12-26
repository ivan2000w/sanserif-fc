import {cancelStrike} from './first-touch.js'
// How the game reads what the player meant: a light push walks, a button
// pressed a moment early still counts, and Change picks a useful defender.
import {later} from './flight.js'
import {landing} from './aerial.js'
const {hypot,min,max}=Math
const clamp=(v,a,b)=>max(a,min(b,v))
const far=(a,b)=>hypot(a.x-b.x,a.z-b.z)
export const heading=([x,z])=>{const d=hypot(x,z);return d?[x/d,z/d]:[0,0]}

// Full running speed from 70 % of the stick. Below that, down to a walk.
export const jog=7.22,sprint=9.25
export function gait([x,z],run){
 const push=hypot(x,z)
 return (run?sprint:jog)*clamp(push/.7,0,1)
}
// A body has weight: legs push it forward, brake it and swing it round only so
// hard, in m/s². The first steps are the strongest, close to a sprint little is
// left. Real runners reach about two thirds of these numbers.
const gain=15,brake=17,swerve=15.5
// `keen` is for whoever is steered by hand: a grip and a first step that
// answer the thumb. No more than `limit`, or the feet would skate.
const limit=24
export function drive(p,dx,dz,speed,dt,keen=1){
 const d=hypot(dx,dz)||1,ax=dx/d*speed-p.vx,az=dz/d*speed-p.vz,need=hypot(ax,az),v=hypot(p.vx,p.vz)
 if(need<1e-6)return
 const along=v>.3?(ax*p.vx+az*p.vz)/(need*v):1,k=along*along
 const most=(along>0?gain*(1-.66*min(1,v/9.4)**1.6):brake)*k+swerve*(1-k)
 const change=min(need*(1-Math.exp(-dt*(keen>1.5?22:12))),(keen>1.5?min(limit,most*keen):most*keen)*dt)/need
 // On a hard cut, shed the old lateral component before pushing off.
 const cross=(p.vx*dz-p.vz*dx)/d
 const cut=keen>1.5&&speed>1&&v>4?min(.075,max(0,Math.abs(cross)-.79*v)*.045):0
 const tx=ax*change-dx/d*speed*change*cut,tz=az*change-dz/d*speed*change*cut
 const scale=cut?min(1,limit*dt/(hypot(tx,tz)||1)):1
 p.vx+=tx*scale;p.vz+=tz*scale
}
// Where the body turns to: the way it runs, and already towards where it wants
// to go next while it slows down for that.
export function facing(p,dx,dz,speed){
 const d=hypot(dx,dz)
 if(!d||speed<.6)return Math.atan2(p.vx,p.vz)
 // Turning back, the body brakes first and comes round late.
 const k=speed/d*(dx*p.vx+dz*p.vz<0?.3:.5)
 return Math.atan2(p.vx+dx*k,p.vz+dz*k)
}
// The body comes round like something with weight: it takes a moment to start
// turning, and stops turning without a jerk.
const sharp=30
export const turnLimit=11
// 2: only looking round at the play. 1: away from the ball. 0: at once.
export const unrushed=(m,p,looks,vel)=>!p.slot||p===m.owner||m.steered(p)||m.travel?.target===p?0:looks?2:vel<6&&far(p,m.b)>6?1:0
export function comeRound(p,to,dt,calm=0){
 const quick=calm>1?8:calm?14:sharp,fastest=calm>1?4:calm?6:turnLimit
 // Whoever was placed or turned by something else starts afresh.
 if(p.faced!==p.ang)p.veer=0
 // Near a full reversal the rounded network angle can put two clients on
 // opposite sides of pi. Break that tie consistently for the first step.
 const delta=Math.atan2(Math.sin(p.ang-to),Math.cos(p.ang-to))
 const x=Math.abs(delta)>Math.PI-.01?-Math.PI:delta,j=p.veer+x*quick,e=Math.exp(-quick*dt)
 const by=e*(x+j*dt)-x,most=fastest*dt
 p.veer=Math.abs(by)>most?Math.sign(by)*fastest:e*(p.veer-j*quick*dt)
 p.faced=p.ang+=clamp(by,-most,most)
}
// Without the ball nobody turns their back on it for a few metres. Up to a jog
// the body stays open to the play and steps sideways or back; a longer run
// goes face first, and only the head looks round.
export function watching(m,p,vel){
 const {x,z}=m.b
 // Having made up his mind he keeps to it for a moment.
 const open=vel<(p.open?5:2.8)&&!p.act&&!p.skill,t=m.elapsed
 if(open!==!!p.open&&(vel>5.6||p.act||p.skill||!(Math.abs(t-p.turned)<1.2))){p.open=open;p.turned=t}
 return p.open?Math.atan2(x-p.x,z-p.z):null
}
// Where the play is, for a team that holds its shape: a quick pass out and back
// doesn't send twenty players running there and back.
export function centre(m,dt){
 const {x,z}=m.b,c=m.pivot
 if(!c||hypot(c.x-x,c.z-z)>22){m.pivot={x,z};return}
 const k=1-Math.exp(-dt/.65);c.x+=(x-c.x)*k;c.z+=(z-c.z)*k
}
// A new idea of where to go doesn't turn a running player on the spot: he
// takes it in, and comes round to it from where he was heading.
const jumps=1.3,sinks=.3
export function commit(m,p,x,z){
 const t=m.elapsed,g=p.goal,dt=g?t-g.at:9
 if(dt<0||dt>.12){
  const v=hypot(p.vx,p.vz),k=v>2.5?.9:0
  p.goal={x,z,ox:k&&p.x+p.vx*k-x,oz:k&&p.z+p.vz*k-z,at:t}
 }else if(dt>0){
  const jump=hypot(x-g.x,z-g.z)>jumps+12*dt,k=Math.exp(-dt/sinks)
  if(jump){g.ox+=g.x-x;g.oz+=g.z-z}
  g.ox*=k;g.oz*=k;g.x=x;g.z=z;g.at=t
 }
 return {x:x+p.goal.ox,z:z+p.goal.oz}
}
// How much the play concerns somebody: 1 close to the ball, 0 far away.
export const near=(m,p)=>clamp((30-far(p,m.b))/16,0,1)
// Holding a position. Whoever is there stays there and watches, until the play
// has moved on so far that it is worth going. The further away the ball, the
// more he can take his time: a few steps at a walk, no sudden starts.
export function station(m,p,X,Z,speed,dt,hurry=1){
 const {x,z}=hurry>8?{x:X,z:Z}:commit(m,p,X,Z),gap=hypot(p.x-x,p.z-z),u=near(m,p)
 if(p.settled?gap<4.4-2*u:gap<1.3-.6*u){p.settled=true;p.easy=.5;m.move(p,0,0,0,dt);return}
 p.settled=false
 p.easy=(.4+.35*u)*(hurry>8?2:hurry>1.6?1.4:1)
 p.easy=min(1,p.easy)
 m.walk(p,x,z,min(speed,(.9+gap*(.5+.4*u))*hurry),dt)
}
// The fastest anyone can still go and stop within d metres.
export const arrive=d=>min(d*3.2,Math.sqrt(22*d))

// A ball from the own side is on its way to somebody: a shot asked for too far
// from goal is no tackle, or it would run on past the receiver.
export const coming=(m,p)=>{const t=m.travel;return !m.owner&&!!t&&t.p.side===p.side&&(t.kind==='pass'||t.kind==='throw'||t.kind==='shot')}
// A loose ball that is nearly his: closer to him than to anybody else.
const free=new Set(['loose','rebound','parry'])
export const looseBall=m=>!m.owner&&free.has(m.travel?.kind)
export function firstOnLooseBall(m,p){
 if(!looseBall(m))return false
 const gap=far(p,m.b)
 return gap<4.5&&p.block<=0&&!m.p.some(q=>q!==p&&!q.off&&!(q.block>.2)&&far(q,m.b)<gap)
}
// A pass asked for while the ball is on its way is played first time.
const early=.9
export function queue(m,p,key,move,mod=0,power=.5){
 const t=m.travel
 if(m.owner||!p.slot||!(t?.kind==='pass'&&t.target===p&&t.p.side===p.side||key!=='KeyV'&&firstOnLooseBall(m,p)))return false
 cancelStrike(p)
 p.next={key,move:[...move],mod,power,pressOrPass:key==='KeyC'&&looseBall(m),until:m.elapsed+early,flight:t.token??={}}
 return true
}
export function playQueued(m,p){
 const n=p.next
 if(!n)return
 delete p.next
 if(n.until<m.elapsed||m.owner!==p||m.wait||m.throwIn)return
 // On a loose ball, a tap requests a through pass. Still holding the
 // pressure button at contact means win it and keep it.
 if(n.pressOrPass&&((m.humans?m.own(p)?.press:m.presses)&1))return
 const now=m.stick(p)
 m.play(p,n.key,now?.some(Boolean)?now:n.move,n.power,n.mod)
}

export {cutsAcross as blocked} from './lane.js'
// The best defender to take over: close to where the ball is going, and not
// already passed by it. Pressing again moves on to the next one.
export function reliefs(m,side,taken){
 const {b,owner:o}=m,x=b.x+(o||b).vx*.35,z=b.z+(o||b).vz*.35,dir=m.dir(1-side)
 const cost=q=>hypot(q.x-x,q.z-z)+(q.block>0?6:0)+clamp((x-q.x)*dir,0,6)*.7
 return m.teams[side].filter(q=>q.slot&&!q.off&&!taken(q)).sort((a,c)=>cost(a)-cost(c))
}
// Where a receiver can first meet a rolling ball, instead of chasing it.
export function meet(m,p,speed=8){
 const {b}=m,v=hypot(b.vx,b.vz)
 if(v<1)return b
 let best=Infinity,at=b
 for(let t=.05;t<1.6;t+=.05){
  const {x,z}=later(b,t)
  if(Math.abs(x)>51.6||Math.abs(z)>33.2)break
  const late=hypot(p.x-x,p.z-z)-1-speed*max(0,t-.08)
  if(late<=0)return {x,z}
  if(late<best){best=late;at={x,z}}
 }
 return at
}
// Press to recover a deflection, a parry or a ball off the frame. Both
// sides can contest it, regardless of who made the last contact.
export function recoverBall(m,p,dt){
 if(!looseBall(m))return false
 const at=meet(m,p,8)
 m.walk(p,at.x,at.z,8.65,dt)
 return true
}
export function receive(m,p,speed,dt){
 const {x,z}=landing(m)||m.travel.land||meet(m,p,speed*.93)
 m.walk(p,x,z,speed,dt)
}
// How much the visitors hold back: 0 from Standard up, 1 on Détente, close
// to 2 on Découverte. They never do against friends who play that side.
export const ease=m=>m.humans?.some(h=>h.side)?0:clamp((1-(m.opts.skill??1))/.16,0,2)**1.4*.36
// A shot without a chosen side goes towards the open part of the goal.
export function shotAim(m,p,[x,z]){
 if(Math.abs(z)>.15||m.free)return [x,z]
 const k=m.teams[1-p.side][0]
 const open=Math.abs(k.z)>.35?-Math.sign(k.z):p.z>0?-1:1
 return [x,open*.42]
}
// A computer player looks up before shooting: which side the goalkeeper leaves
// open, seen from the ball, and how close to the post to go. Better opponents
// read it more often. From far out they strike harder, or bend it.
export function shotPick(m,p){
 const k=m.teams[1-p.side][0],dir=m.dir(p.side),rim=max(1,52.5-p.x*dir)
 const middle=p.z*clamp((52.5-k.x*dir)/rim,0,1),off=k.z-middle
 const open=Math.abs(off)>.12?-Math.sign(off):p.z>0?-1:1
 const reads=Math.random()<clamp(.2+.65*(m.opts.skill??1),.5,.95)
 const far=rim>15,bend=far&&Math.random()<.45
 // The goalkeeper has come out: over his head.
 const out=52.5-k.x*dir,gap=hypot(k.x-p.x,k.z-p.z)
 if(rim<22&&out>4.5&&gap>2.6&&gap<rim*.8&&Math.random()<.5*(m.opts.skill??1))return {aim:[0,open*.3],power:.5,style:'chip'}
 return {aim:[0,(reads?open:-open)*(.44+Math.random()*.24)],power:bend?.55+Math.random()*.15:far?.62+Math.random()*.2:.4+Math.random()*.25,style:bend?'finesse':''}
}
// Across the goal line: near his post when the ball is close, nearer the
// middle for a long shot, so that both corners stay in reach.
export const keeperSpot=(z,threat)=>clamp(z*(.39-.21*clamp((threat-7)/13,0,1)),-3.15,3.15)

// Rhythm. Nobody plays every ball in half a second: how long this touch
// lasts differs from one to the next.
export function tempo(m,p){
 if(p.rhythm?.touch!==m.touch)p.rhythm={touch:m.touch,k:1.15+Math.random()*.65}
 // After winning the ball the first idea is the quick one.
 return m.counterTime>0?1:p.rhythm.k
}
// Nobody passes like a machine. Computer opponents miss by a little, by more
// over a distance or with somebody on them, and less on the harder levels.
export function wayward(m,p,far){
 if(!p.side||m.humans||m.corner||m.free||m.dead||m.opts.loose===0)return [0,0]
 const close=m.teams[0].some(q=>q.slot&&!q.off&&hypot(q.x-p.x,q.z-p.z)<2.6)
 const by=clamp(1-((m.opts.skill??1)-1)*4.4,.3,2.2)*(.12+.035*far+(close?.55:0)),n=()=>Math.random()+Math.random()+Math.random()-1.5
 return [n()*by*1.6,n()*by*1.6]
}
// Holding a position: walk when it is close, run when it is far.
export const stroll=(gap,speed)=>min(speed,1.1+gap*1.15)

// A duel often leaves the ball loose, a sliding tackle most of all, and a
// standing one the more the leg has to stretch.
export function pokeLoose(m,p,o,slide,chance=slide?.5:.3){
 if(m.opts.loose===0||!p.slot||o.grip||Math.random()>chance)return false
 const a=Math.atan2(m.b.x-p.x,m.b.z-p.z)+(Math.random()-.5)*2.2,v=slide?8+Math.random()*4:4.5+Math.random()*3
 m.stats[p.side].steals++;m.mark(p,'steals')
 delete o.skill
 for(const q of m.p)delete q.challengeAt
 m.touched(p,o);m.settle=null
 o.block=max(o.block,o.down?1.2:.55);delete o.down
 // The tackler has a leg out and needs a moment too.
 p.block=max(p.block,.42)
 m.owner=null;m.last=p;m.pressPlan=null;m.setup=null
 Object.assign(m.b,{vx:Math.sin(a)*v,vz:Math.cos(a)*v,vy:slide?1.4:.6})
 m.travel={kind:'loose',p,age:0,target:null,through:false,lead:null,land:null}
 m.fx('tackle')
 return true
}
// A hard or high ball gets away a little before it is under control. The
// player keeps it, but a defender close by can reach it.
export function firstTouch(m,p,speed,height){
 const hard=clamp((speed-19)/14,0,1)+(height>.7?.35:0)
 p.heavy=p.slot&&m.travel?.kind!=='throw'?hard*(.35+Math.random()*.65):0
}
// After a duel the nearest player who is on his feet goes for the ball, in
// both teams.
export function chaser(m,side){
 if(m.owner||m.travel?.kind!=='loose')return null
 const {b}=m,x=b.x+b.vx*.3,z=b.z+b.vz*.3
 let best=null,gap=Infinity
 for(const q of m.teams[side]){
  const d=hypot(q.x-x,q.z-z)+max(0,q.block)*7
  if(q.slot&&!q.off&&d<gap&&!(m.travel.fresh&&q===m.travel.p)){gap=d;best=q}
 }
 return best
}

// A goalkeeper with the ball gets room. Rivals run back to their shape, and
// the ball is released once the way out is free.
const room=9
export const caught=m=>m.owner&&!m.owner.slot&&(m.owner.grip||m.dead)?m.owner:null
export function giveRoom(m,p,dt){
 const k=caught(m)
 if(!k||k.side===p.side||hypot(p.x-k.x,p.z-k.z)>room)return false
 const dir=m.dir(p.side),dx=p.x-k.x,dz=p.z-k.z,d=hypot(dx,dz)||1
 m.walk(p,clamp(p.x+dx/d*3-dir*6,-47,47),clamp(p.z+dz/d*4,-31,31),7.4,dt)
 return true
}
export function canRelease(m,k,wait){
 if(m.time<wait)return false
 return m.time>wait+1.8||!m.teams[1-k.side].some(q=>!q.off&&hypot(q.x-k.x,q.z-k.z)<5.5)
}
// Nobody blocks the throw or kick right in front of the goalkeeper.
export const tooClose=(t,p)=>t.kind==='pass'&&!t.p.slot&&t.p.side!==p.side&&t.age<.4&&hypot(p.x-t.p.x,p.z-t.p.z)<4

// The ball leaves the boot faster than the player who presses can react, so a
// pass is not stopped right at the foot. Returns the part of a normal reach.
// Computer opponents get a little more of it on the harder levels.
export function reaction(m,t,p){
 if(t.kind!=='pass'||!p.slot||p.side===t.p.side||t.age>.24)return 1
 return p.side&&!m.humans?.some(h=>h.side)?.78-.2*min(1,ease(m)*2):.6
}

// A shot that has gone past the goalkeeper is gone: no catch behind the back.
export const beaten=(m,t,k)=>!k.slot&&t.kind==='shot'&&t.p.side!==k.side&&(k.x-m.b.x)*m.dir(k.side)>.35&&m.b.vx*m.dir(k.side)<0
