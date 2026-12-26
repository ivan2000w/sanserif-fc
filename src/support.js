// Each side can form a passing triangle and send one runner into a channel.
// Only the host plans movement. Human teammates always keep their controls.
import {beyond,exemptRestart} from './offside.js'
import {cutsAcross,meetingPoint} from './lane.js'
import {sentBy} from './orders.js'
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n))
const human=(m,p)=>m.humans?!!m.own(p):p===m.active
const eligible=(m,p)=>p.slot&&!p.off&&p.block<=0&&!p.slide&&!human(m,p)
const options=[
 // forward and lateral offsets relative to the ball
 [[-8,4],[-6,8],[-2,9],[3,8],[-10,1]],
 [[1,11],[6,9],[9,6],[12,2],[-4,10],[7,13]],
 [[17,5],[19,10],[14,15],[21,2],[15,8]]
]

export function clearCalls(m){
 for(const p of m.p)p.call=0
 m.nextCall=0
}

// Check the line of the pass as well as the space at its destination.
// A defender behind the passer cannot block a ball played away from them.
function room(foes,from,to){
 const dx=to.x-from.x,dz=to.z-from.z,len=dx*dx+dz*dz||1
 let lane=6,space=9
 for(const q of foes){
  if(q.block>.3)continue
  space=Math.min(space,dist(q,to))
  const k=((q.x-from.x)*dx+(q.z-from.z)*dz)/len
  if(k>.025&&k<1){
   const t=Math.min(.33,k*Math.sqrt(len)/19)
   const x=from.x+k*dx-q.x,z=from.z+k*dz-q.z
   lane=Math.min(lane,Math.hypot(x,z),Math.hypot(x-t*q.vx,z-t*q.vz))
  }
 }
 return {lane,space}
}

// Somebody told to go runs at the last line, into the widest gap near his path.
function asked(m,o,p,from,limit,old){
 const dir=m.dir(o.side),foes=m.teams[1-o.side],last=old?.runs.find(r=>r.p===p&&r.told)
 const x=dir*Math.min(49,Math.max(limit+1.2,p.x*dir+1))
 let best=-Infinity,z=p.z
 for(const off of [-9,-6,-3,0,3,6,9]){
  const to=clamp(p.z+off,-30,30),{lane,space}=room(foes,from,{x,z:to})
  const value=Math.min(3,lane)*1.5+Math.min(space,7)-Math.abs(off)*.25-Math.abs(to)*.06-(last?Math.abs(to-last.z)*.5:0)
  if(value>best){best=value;z=to}
 }
 return {p,x,z,role:2,side:Math.sign(z-from.z)||1,speed:8.9,told:true}
}

// The ball is out wide near the goal line: the forwards attack the near post,
// the far post and the space in front of the penalty spot.
const boxSpots=[[4.5,3.2],[6,-5.5],[11.5,-.5]]
function boxRuns(m,o,from,limit,old){
 const dir=m.dir(o.side),rim=52.5-from.x*dir,wing=Math.sign(from.z)
 if(rim>25||Math.abs(from.z)<13)return []
 const list=[],free=m.teams[o.side].filter(p=>p!==o&&eligible(m,p)&&p.post.line>1&&p.x*dir>8)
 boxSpots.forEach(([out,wide],i)=>{
  const x=dir*Math.min(limit,52.5-out),z=wing*wide
  let best=30,p=null
  for(const q of free){
   const cost=dist(q,{x,z})-(old?.runs.some(r=>r.p===q&&r.box===i)?5:0)+(q.post.line<3?3:0)
   if(cost<best){best=cost;p=q}
  }
  if(!p)return
  free.splice(free.indexOf(p),1)
  list.push({p,x,z,role:2,side:Math.sign(z)||1,speed:8.6,box:i})
 })
 return list
}

function plan(m,o,old){
 const dir=m.dir(o.side),team=m.teams[o.side],foes=m.teams[1-o.side]
 // With multiple human forwards, let a deeper midfielder come further
 // to offer the return pass. Never redirect another person’s player.
 const coop=m.humans?.filter(h=>h.side===o.side).length>1
 const passing=!m.owner
 const origin={x:o.x+o.vx*.38,z:o.z+o.vz*.38}
 const pressed=foes.some(q=>dist(q,origin)<6.5)
 const line=foes.map(q=>q.x*dir).sort((a,b)=>b-a)[1]
 const limit=Math.min(49,Math.max(0,line-1,dir*origin.x))
 const runs=[],sent=sentBy(m,o)
 if(sent&&eligible(m,sent)){const run=asked(m,o,sent,origin,limit,old);if(run)runs.push(run)}
 if(!sent)runs.push(...boxRuns(m,o,origin,limit,old))
 for(let role=0;role<options.length;role++){
  const deep=role===2
  if(deep&&runs.some(r=>r.role===2))continue
  let best=-Infinity,choice
  for(const [forward,wide] of options[role])for(const side of [-1,1]){
   const x=dir*Math.min(dir*origin.x+forward,limit),z=origin.z+wide*side
   if(Math.abs(z)>31.5||Math.abs(x)>50||deep&&(x-origin.x)*dir<8)continue
   const spot={x,z}
   if(dist(spot,origin)<5||runs.some(r=>dist(spot,r)<8))continue
   const {lane,space}=room(foes,origin,spot)
   const value=(role===1?forward*.48:0)+Math.min(3,lane)*2.5+Math.min(space,6)-Math.max(0,2-lane)*5
    -Math.max(0,3-space)*4+(role===1&&runs[0]&&runs[0].side!==side?4:0)
   for(const p of team){
    if(p===o||!eligible(m,p)||runs.some(r=>r.p===p))continue
    const {line,push}=p.post,centreBack=p.post.pos==='DC'
    if(centreBack&&(role!==0||dir*x>1)||deep&&line===1)continue
    const cost=dist(p,spot)
    const range=deep?23:coop&&line===2&&push===undefined?26:19
    if(cost>range)continue
    // Finish the run that has begun, towards the same place, unless another
    // one is clearly better. Nobody trades jobs with a team-mate on the way.
    const last=old?.runs.find(r=>r.p===p)
    const continuity=last?6.5-Math.min(6,dist(last,spot)*.6)+(last.role===role?2:-3):0
    // Turning round costs him his speed.
    const pace=Math.hypot(p.vx,p.vz),back=cost>1?pace-(p.vx*(x-p.x)+p.vz*(z-p.z))/cost:0
    const crowded=team.some(q=>q!==p&&q!==o&&dist(q,spot)<4)
    const score=value-cost*.92-back+continuity-(crowded?6:0)
     -(line===1?3:0)+(deep&&push!==undefined?3:0)
    if(score>best){
     best=score
     choice={p,x,z,role,side,speed:deep?8.73:pressed||passing?8.38:7.32}
    }
   }
  }
  if(choice){
   // The spot glides instead of jumping when the ball changes direction.
   const last=old?.runs.find(r=>r.p===choice.p)
   if(last&&dist(choice,last)<7){choice.x=last.x+(choice.x-last.x)*.45;choice.z=last.z+(choice.z-last.z)*.45}
   runs.push(choice)
  }
 }
 return {o,runs,until:m.elapsed+.24}
}

function signal(m,o){
 const dir=m.dir(o.side),foes=m.teams[1-o.side]
 let runner,far=-Infinity
 const close=[],exempt=exemptRestart(m,o)
 for(const p of m.teams[o.side]){
  if(p===o||!eligible(m,p)||p.kick>.5||!exempt&&beyond(m,p))continue
  const d=dist(o,p)
  const told=p.sent?.until>m.elapsed
  if(d<4.5||d>(told?38:26))continue
  const run=m.support.runs.find(r=>r.p===p)
  // Check where the player will meet the ball, including a moving receiver.
  const to=meetingPoint(o,p)
  const {lane,space}=room(foes,m.b,to)
  if(Math.abs(p.z)>33)continue
  const progress=(p.x-o.x)*dir
  const value=Math.min(lane,3)*1.3+Math.min(space,6)-Math.abs(d-10)*.48
   +(run?1.4:0)+clamp(progress*.36,-3.4,4.8)
  if(told&&progress>0){runner=p;far=Infinity}
  if(progress>3&&p.post.line>1&&(run?.role===2||p.vx*dir>2||progress>9)){
   const lead={x:to.x+dir*5,z:to.z}
   const open=room(foes,m.b,lead)
   const score=value+progress*.42+(p.call===2?3:0)
   if(Math.abs(lead.x)<50&&open.lane>1.6&&open.space>3&&score>far){
    far=score;runner=p
   }
  }
  if(d<17&&lane>=1.55&&space>=3&&!cutsAcross(m,o,p))close.push({p,score:value+(p.call===1?2:0)})
 }
 close.sort((a,b)=>b.score-a.score)
 // Keep a live through-ball offer when a second player can show short.
 const separate=runner&&close[0]?.p===runner&&close[1]&&
  (runner.call===2||close[1].score>=close[0].score-3)
 const short=close[separate?1:0]?.p
 clearCalls(m)
 if(short)short.call=1
 if(runner&&runner!==short)runner.call=2
 m.nextCall=m.elapsed+.1
}

export function organiseSupport(m){
 // Start moving while the previous pass is still travelling.
 const o=m.owner||m.travel?.target
 if(!o||!o.slot&&(o.grip||m.dead||!m.owner)){
  m.support=null
  return
 }
 if(o!==m.support?.o||m.support.until<=m.elapsed){
  m.support=plan(m,o,m.support)
 }
 if(m.owner&&human(m,o)&&m.elapsed>=m.nextCall)signal(m,o)
}

export function supportRun(m,p,dt){
 const run=m.support?.runs.find(r=>r.p===p)
 if(!run||!eligible(m,p))return false
 // Team-mates ease into the space instead of darting after every new idea.
 p.easy=run.told?1:run.role===2?.8:.6
 m.walk(p,run.x,run.z,run.speed,dt)
 return true
}
