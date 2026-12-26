import {trait,missed,wild} from './character.js'
import {judge,enabled} from './fouls.js'
import {protectedFrom} from './skills.js'
import {begin,SLIDE,TACKLE} from './acts.js'
import {smother} from './keeper.js'
import {ease} from './feel.js'
import {alongside} from './shoulder.js'
// Distances are in metres. Only the match host assigns defensive runs.
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x))
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
const controlled=(m,p)=>m.humans?!!m.own(p):p===m.active
const pace=(m,side)=>side?clamp(((m.opts.skill??1)-1)/.16,-1,1):0
// On Standard the visitors leave a little more room and run a little slower with
// the ball, their goalkeeper reaches less far, and your own standing
// tackle reaches further: 1 there, half of it on Détente, 0 on the easiest level,
// which has its own measures (see ease in feel.js), a fifth on the hardest, 0 among
// friends.
export const mild=m=>{if(m.humans)return 0;const by=(m.opts.skill??1)-1;return clamp(1-(by>0?by/.2:-by/.24),0,1)}
// How much the feet of the person playing are helped to the ball: nothing among
// friends, very little on the hardest level, most on Détente. It fades with the
// level, because the automatic difficulty moves along it during a match.
export const helped=(m,p)=>m.humans||p.side?0:clamp((1.2-(m.opts.skill??1))/.4,0,1)
const available=(m,p)=>p.slot&&!p.off&&p.block<=0&&!p.slide&&!controlled(m,p)

export function resetPress(m){
 m.pressPlan=null
 m.counterTime=0
}

const heldByHuman=(m,team,r)=>team.some(q=>q.slot&&!q.off&&q.block<=.3&&!q.slide&&controlled(m,q)&&distance(q,r)<1.8)

// A defender steered alongside a runner is still in the play, even when
// the ball is much nearer the fullback. Let go or press to chase as usual.
export function trackingRunner(m,p){
 const source=m.owner||(m.travel?.kind==='pass'&&m.travel.age<1.65&&m.travel.p)
 const dir=m.dir(1-p.side)
 if(!source||source.side===p.side||!p.slot||p.off||p.block>.3||p.x*dir<28||Math.abs(p.z)>14||
    source.x*dir<24||Math.abs(source.z)<11||(m.humans?m.own(p)?.press:m.presses))return false
 return m.teams[source.side].some(r=>r!==source&&r.slot&&!r.off&&distance(p,r)<1.8)
}

// On a wide attack the two nearest defenders deal with the ball. The rest
// pick up separate runners by position and velocity, without knowing the
// destination of the pass. Keep tracking through the flight of a cross.
function boxCover(m,side,dir,first,second,old){
 const source=m.owner||(m.travel?.kind==='pass'&&m.travel.age<1.65&&m.travel.p)
 if(!source?.slot||source.side===side||m.corner||m.free||m.dead)return
 const was=old?.side===side?old.marks:undefined
 if(source.x*dir<(was?24:27)||Math.abs(source.z)<(was?11:13))return
 const threats=[]
 for(const r of m.teams[1-side]){
  if(!r.slot||r.off||r===source||r.slide||r.block>.3)continue
  const depth=(r.x+r.vx*.5)*dir,width=Math.abs(r.z+r.vz*.5)
  if(depth<29||width>13||distance(r,source)<5)continue
  threats.push({r,risk:Math.min(46,depth)-.45*width})
 }
 if(!threats.length)return
 threats.sort((a,b)=>b.risk-a.risk)
 const marks=[]
 const team=m.teams[side]
 for(const {r} of threats){
  // Leave a human who is already shoulder to shoulder with the forward in charge.
  if(heldByHuman(m,team,r))continue
  const x=r.x+dir+r.vx*.38,z=r.z+r.vz*.38
  let best=15,marker
  for(const q of team){
   if(q===first||q===second||!available(m,q)||marks.some(pair=>pair.p===q))continue
   const stay=was?.some(pair=>pair.p===q&&pair.r===r)
   const cost=Math.hypot(q.x+q.vx*.22-x,q.z+q.vz*.22-z)+(q.post.line===3?4:0)-(stay?2.8:0)
   if(cost<best){best=cost;marker=q}
  }
  if(marker)marks.push({p:marker,r})
  if(marks.length===3)break
 }
 return marks.length?marks:undefined
}

// A receiver can beat the nearest chaser. Compare where each defender
// can meet the run, and keep the current player until a better lane opens.
function choose(m,old){
 const b=m.b,o=m.owner,side=1-(o||m.last).side,team=m.teams[side]
 const dir=m.dir(1-side),level=pace(m,side)
 const vx=o?o.vx:b.vx,vz=o?o.vz:b.vz
 const counter=m.counterTime>0
 let first,second,best=Infinity
 for(const p of team){
  if(!p.slot||p.off||p.block>0||p.slide)continue
  const d=distance(p,b),lead=o?clamp(d*.061,.07,.93):clamp(d*.036,.04,.47)
  const delta=Math.hypot(p.x-b.x-vx*lead,p.z-b.z-vz*lead)
  const behind=clamp((b.x-p.x)*dir,0,6)
  const chasing=behind*clamp(dir*vx/7,0,1)
  const human=controlled(m,p)
  if(human){
   const closing=((b.x-p.x)*p.vx+(b.z-p.z)*p.vz)/Math.max(.1,d)
   // Someone who stands still leaves the duel to a team-mate.
   if(!o||d>(closing>4?9:3.7)||Math.hypot(p.vx,p.vz)<.6)continue
  }
  const score=.27*d+.73*delta+chasing*.58+(p===old?.first ? -.96 : 0)
  if(score<best){best=score;first=p}
 }
 // Cover inside and goal-side. If the primary is a human, the closest
 // available teammate still supports without taking their controls.
 best=Infinity
 const x=b.x+dir*4.8+vx*.29,z=b.z*.78+vz*.33
 for(const p of team){
  if(p===first||!available(m,p))continue
  const score=Math.hypot(x-p.x,z-p.z)+.15*distance(p,b)-(p===old?.second?1.3:0)
  if(score<best){best=score;second=p}
 }
 const marks=boxCover(m,side,dir,first,second,old)
 // Find the closest dangerous outlet for a third player to screen.
 let outlet,screen
 best=Infinity
 for(const p of m.teams[1-side]){
  // Read the runner's movement after a short reaction delay. The marker
  // sees the direction of travel, never the destination chosen on the pad.
  const returning=p.returnRun&&p.go>m.elapsed&&m.elapsed-p.returnRun.at>.19&&Math.hypot(p.vx,p.vz)>2
  if(p.off||p===o||p===m.last&&!returning||!p.slot||marks?.some(pair=>pair.r===p))continue
  const d=distance(p,b)
  if(d<4||d>26||p.x*dir>27&&heldByHuman(m,team,p))continue
  const score=d-.42*(p.x-b.x)*dir+.18*Math.abs(p.z)-(returning?7:0)
  if(score<best){best=score;outlet=p}
 }
 if(outlet){
  best=17
  for(const p of team){
   if(p===first||p===second||!available(m,p)||marks?.some(pair=>pair.p===p))continue
   const cost=distance(p,outlet)+(p.post.line===1&&dir*(p.x-outlet.x)>9?6:0)
   if(cost<best){best=cost;screen=p}
  }
 }
 return {first,second,marks,outlet,screen,side,dir,level,counter,owner:o,until:m.elapsed+.125}
}

export function organise(m,dt){
 m.counterTime=Math.max(0,m.counterTime-dt)
 const plan=m.pressPlan
 if(!plan||plan.owner!==m.owner||plan.until<=m.elapsed||plan.first?.block>0){
  m.pressPlan=choose(m,plan)
 }
}

// Someone who chases a runner and has almost caught him runs up beside him,
// shoulder against shoulder, more often than he puts in a foot from behind.
// Decided once for every chase, and never right after the ball has been won.
export function draws(m,p){
 const o=m.owner
 if(!o?.slot||o.skill||o.shield||m.opts.shoulder===0||m.guard>0||m.counterTime>0||p.challengeAt!==undefined)return null
 const v=Math.hypot(o.vx,o.vz),w=Math.hypot(p.vx,p.vz)
 if(v<4.4||w<3.8||(o.vx*p.vx+o.vz*p.vz)/(v*w)<.6)return null
 const fx=o.vx/v,fz=o.vz/v,dx=p.x-o.x,dz=p.z-o.z,ahead=dx*fx+dz*fz,wide=dx*fz-dz*fx
 if(ahead<-2.3||ahead>1||Math.abs(wide)>2.3)return null
 if(p.chase?.touch!==m.touch||m.elapsed-p.chase.at>.4)p.chase={touch:m.touch,at:m.elapsed,go:Math.random()<(p.side?.6-.5*ease(m):.6),since:m.elapsed}
 p.chase.at=m.elapsed
 // He doesn't run along forever.
 if(!p.chase.go||m.elapsed-p.chase.since>1.5)return null
 const side=wide<0?-1:1
 return {x:o.x+fz*side*.6+fx*.12,z:o.z-fx*side*.6+fz*.12}
}
// On the easy levels the visitors close down with less bite.
const unhurried=(m,p)=>p.side&&ease(m)>.1?.62:1
// Follow a shallow interception angle rather than running at the last touch.
// The second defender steps in when the carrier beats the first.
export function defend(m,p,dt){
 const plan=m.pressPlan
 if(!plan||p.side!==plan.side)return false
 const {first,second,dir,level,counter,screen,outlet}=plan
 const b=m.b,o=m.owner
 const d=distance(p,b),burst=counter ? .37 : 0
 if(p===first){
  // Left behind on a counter, a visitor may go to ground.
  if(o&&p.tale&&wild(m)&&enabled(m)&&!p.card&&d>1.5&&d<3&&!p.block&&m.guard<=0&&(o.x-p.x)*dir>.9&&o.vx*dir>5&&Math.random()<dt*(trait(m,p).hunt?1.3:.45)){
   const dx=b.x+o.vx*.2-p.x,dz=b.z+o.vz*.2-p.z,l=Math.hypot(dx,dz)||1
   Object.assign(p,{vx:dx*10.9/l,vz:dz*10.9/l,ang:Math.atan2(dx,dz),slide:.57,block:.84})
   begin(p,SLIDE)
   return true
  }
  if(!o){
   // Lead a moving pass, but never chase its intended recipient blindly.
   const lead=clamp(d*.042,.035,.44)
   m.walk(p,clamp(b.x+b.vx*lead,-52,52),clamp(b.z+b.vz*lead,-33.8,33.8),8.49+.46*level+burst,dt)
  }else{
   const at=draws(m,p)
   if(at){
    const x=o.vx+(at.x-p.x)*4.5,z=o.vz+(at.z-p.z)*4.5
    m.move(p,x,z,Math.min(Math.hypot(x,z),8.7+.5*level+burst),dt)
    return true
   }
   // Getting up to speed takes time, so run to where the carrier will be.
   const lead=clamp(d*(.052+.016*level)+Math.max(0,.06-(p.side?.45*ease(m):0)),.06,.78+.19*level)
   const speed=8.23-(p.side?0.55*mild(m):0)+.7*level+burst-(p.side?.35*ease(m):0)
   // Come round a stationary player shielding the ball.
   if(d<2.6&&d>distance(p,o)+.18&&Math.hypot(o.vx,o.vz)<2.5){
    const side=Math.sign((p.x-o.x)*(b.z-o.z)-(p.z-o.z)*(b.x-o.x))||1
    m.walk(p,b.x+side*Math.cos(o.ang),b.z-side*Math.sin(o.ang),5.4,dt)
   }else m.walk(p,b.x+o.vx*lead,b.z+o.vz*lead,speed,dt)
  }
  return true
 }
 if(p===second&&o){
  const beaten=first&&(b.x-first.x)*dir>1.1&&o.vx*dir>2
  const trap=beaten||counter||Math.abs(b.z)>26
  const want=trap?2.5:5.6-level*.72
  // Step in and drop off, without hopping between the two.
  const gap=p.cover=m.elapsed-(p.coverAt??-9)>.3?want:p.cover+(want-p.cover)*(1-Math.exp(-dt*5))
  p.coverAt=m.elapsed
  if(!beaten&&!counter)p.easy=unhurried(m,p)
  const x=b.x+dir*gap+o.vx*.5
  const z=b.z-clamp(b.z*.2,-gap*.78,gap*.78)+o.vz*.5
  m.walk(p,clamp(x,-50,50),clamp(z,-32,32),7.83+level*.69+burst,dt)
  return true
 }
 const mark=plan.marks?.find(pair=>pair.p===p)?.r
 if(mark&&!mark.off&&available(m,p)){
  // Stay goal-side, shading toward the cross. Read only the next stride.
  const room=p.side?ease(m):0
  const t=clamp(distance(p,mark)*.055,.22,.48)*(1-.45*room)
  const x=mark.x+dir*(1.3+.5*room)+mark.vx*t
  const z=mark.z+mark.vz*t+clamp((b.z-mark.z)*.07,-1.05,1.05)
  m.walk(p,clamp(x,-51,51),z,8.15+level*.42-1.45*room,dt)
  return true
 }
 if(p===screen&&outlet?.returnRun&&outlet.go>m.elapsed&&m.elapsed-outlet.returnRun.at>.19){
  const at=o||m.travel?.target||b,gap=distance(at,outlet)||1
  const step=clamp(gap/32,.14,.45)
  m.walk(p,clamp(outlet.x+outlet.vx*step+1.1*(at.x-outlet.x)/gap,-51,51),
   clamp(outlet.z+outlet.vz*step+1.1*(at.z-outlet.z)/gap,-33,33),8.2+.4*level,dt)
  return true
 }
 if(p===screen&&o){
  // Keep a body in the passing lane, close enough to contest a reception.
  const k=Math.min(.39,3.5/Math.max(1,distance(b,outlet)))
  p.easy=unhurried(m,p)
  m.walk(p,outlet.x+(b.x-outlet.x)*k+outlet.vx*.21,
   outlet.z+(b.z-outlet.z)*k+outlet.vz*.21,7.72+level*.4,dt)
  return true
 }
 return false
}

// A standing challenge must reach the ball. Shielding with the body works,
// and a mistimed challenge costs the defender a recovery step.
export function challenge(m,p){
 const o=m.owner,b=m.b,{shield}=trait(m,o)
 if(protectedFrom(m,p))return false
 if(!p.slot)return smother(m,p,o)
 // Level with him it is shoulder against shoulder, see shoulder.js.
 if(m.opts.shoulder!==0&&p.challengeAt===undefined&&(alongside(m,p,o)||p===m.pressPlan?.first&&draws(m,p)))return false
 // Steered by hand: body against body wins the ball while it is within reach
 // of a foot. Up to Standard also from behind, or beginners never get it.
 if(controlled(m,p))return distance(o,p)<(p.contain?1.72:1.46)+.16*mild(m)+trait(m,p).tackle-shield&&distance(b,p)<(p.contain?1.35:1.15)+2.6*helped(m,p)
 const d=distance(o,p),ball=distance(b,p)
 const level=pace(m,p.side),reach=trait(m,p).tackle-shield-(p.side?0.22*mild(m):0)
 if(p.challengeAt!==undefined){
  if(m.elapsed<p.challengeAt)return false
  delete p.challengeAt
  if(d<1.8+reach&&ball<1.13+.13*level+reach&&ball<d+.18)return !judge(m,p,o,'poke')
  p.block=.26+(p.side?.22*ease(m):0)
  if(d<1.95)judge(m,p,o,'tackle')
  missed(m,p)
  return false
 }
 if(d>2.12+reach||ball>1.58+reach||p.kick>.25)return false
 const facing=((b.x-p.x)*Math.sin(p.ang)+(b.z-p.z)*Math.cos(p.ang))/Math.max(.01,ball)
 if(facing<.14||ball>d+.18)return false
 p.kick=.88
 begin(p,TACKLE,m.sideOf(p))
 if(ball<.82&&d<1.45)return !judge(m,p,o,'poke')
 p.challengeAt=m.elapsed+.112-.029*level+(p.side?.1*ease(m):0)
 return false
}
