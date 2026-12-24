// Fouls, cards, free kicks and penalties. The match host judges a tackle,
// the whistle goes at the end of that tick, and the restart is set up here.
import {trait} from './character.js'
import {crossTarget} from './moves.js'
import {begin,doing,TRIP,REGRET,DIVE,WALL,HEADER} from './acts.js'
const {hypot,abs,sign,min,max,sin,cos,atan2,PI}=Math
const clamp=(v,a,b)=>max(a,min(b,v))
const far=(a,b)=>hypot(a.x-b.x,a.z-b.z)
export const enabled=m=>m.opts.fouls!==0
// How long the whistle holds play, and the distance opponents must keep.
export const foulDelay=1.9,clear=9.15
const spotOut=11

export const inBox=(end,x,z)=>x*end>36&&abs(z)<20.16
// The tackler comes through the player instead of reaching the ball.
export function behind(m,p,o){
 const d=far(p,o)||1,facing=((o.x-p.x)*sin(o.ang)+(o.z-p.z)*cos(o.ang))/d
 // A ball just received is still on its way to the foot in front.
 return facing>.45&&(!!m.settle||far(p,m.b)>d+.2)
}
// Odds of a whistle: from the front or side, then from behind.
const contact={slide:[.09,.85],lunge:[.05,.4],tackle:[.2,.55],poke:[.07,.3]}
// Returns true when the referee will blow for this contact.
export function judge(m,p,o,kind){
 if(!enabled(m)||m.called||!p.slot||!o?.slot||o.side===p.side)return false
 const back=behind(m,p,o),dirty=trait(m,p).hunt?1.35:1
 const chance=contact[kind][+back]
 if(Math.random()>chance*dirty)return false
 m.called={p,o,kind,back}
 return true
}
// A slide that arrives after the pass has gone.
export function late(m,p){
 const t=m.travel,o=t?.p
 if(!o||t.kind==='throw'||t.age>.55||p.lateTo===t||o.side===p.side||far(p,o)>.95)return
 p.lateTo=t
 if(enabled(m)&&!m.called&&o.slot&&Math.random()<.5)m.called={p,o,kind:'slide',back:false}
}
export function whistle(m){
 const c=m.called
 m.called=null
 if(!c||m.delay||m.interval||m.over)return
 const {p,o,kind,back}=c,end=m.dir(o.side),x=clamp(o.x,-51.5,51.5),z=clamp(o.z,-33.5,33.5)
 const penalty=inBox(end,x,z),side=o.side
 // Nobody but the keeper between the player and the goal.
 const alone=x*end>14&&!m.teams[p.side].some(q=>q!==p&&q.slot&&!q.off&&q.x*end>x*end&&abs(q.z-z)<12)
 m.fouls[p.side]++
 let card=0
 if(kind==='slide'&&(back||penalty)&&Math.random()<.6||alone&&!penalty||kind!=='slide'&&Math.random()<.12)card=1
 if(kind==='slide'&&back&&alone&&!penalty&&Math.random()<.4)card=2
 if(card){p.card=(p.card||0)+card;if(p.card>=2)card=2}
 p.slide=0;p.block=0
 if(card===2)p.leaving=true
 delete o.skill
 m.owner=null;m.travel=null;m.last=o;m.fallen=o
 begin(o,TRIP,undefined,1)
 m.b.vx=m.b.vz=m.b.vy=0
 m.stop((penalty?'Penalty !':'Faute de '+p.name)+(card?'<em class="card '+(card===2?'red':'')+'"><i></i>'+(card===2?'Carton rouge':'Carton jaune')+' · '+p.name+'</em>':''),side,x,z,'foul',card+(penalty?3:0))
 m.restart.penalty=penalty
 m.verdict={kind:penalty?'penalty':'foul',side,card}
 // Who, me? The culprit protests as soon as they are back up.
 m.culprit=p
}
// Players on their way down while play is stopped.
export function tumble(m,dt){
 const o=m.fallen
 if(!o)return
 const p=m.culprit
 if(p&&!p.act&&!p.off){begin(p,REGRET,1,2);m.culprit=null}
 o.vx*=Math.exp(-dt*4);o.vz*=Math.exp(-dt*4)
 o.x=clamp(o.x+o.vx*dt,-52,52);o.z=clamp(o.z+o.vz*dt,-33.8,33.8)
 o.dive=min(.95,abs(o.dive||0)+dt*4.5)
}
// A sent-off player waits far outside the ground, where no distance check
// of the game can ever pick them.
export function park(m){
 for(const p of m.p)if(p.off)Object.assign(p,{x:0,z:(p.side?1:-1)*190,vx:0,vz:0,block:9,slide:0,dive:0,kick:0})
}
export function dismiss(m){
 for(const p of m.p)if(p.leaving){p.leaving=false;p.off=true;if(!p.side)m.sentOff.push(p.id)}
 park(m)
 if(!m.humans&&m.active?.off)m.active=m.teams[0].filter(q=>q.slot&&!q.off).sort((a,b)=>far(a,m.b)-far(b,m.b))[0]
}

// Stand everyone for the kick. Within range the defence builds a wall.
export function setFree(m,side,x,z,penalty){
 const end=m.dir(side),team=m.teams[side].filter(q=>!q.off),foes=m.teams[1-side].filter(q=>!q.off)
 if(penalty){x=end*(52.5-spotOut);z=0}
 const goal=hypot(end*52.5-x,z),direct=penalty||goal<31&&abs(z)<24
 const outfield=team.filter(q=>q.slot)
 const p=direct&&outfield.find(q=>q.slot===10)||outfield.reduce((a,b)=>far(b,{x,z})<far(a,{x,z})?b:a)
 for(const q of m.p)Object.assign(q,{vx:0,vz:0,kick:0,slide:0,block:0,dive:0,fall:0,windup:0})
 m.fallen=m.culprit=null
 m.claim(p)
 const ang=atan2(end*52.5-x,-z)
 Object.assign(p,{x:x-sin(ang)*.55,z:z-cos(ang)*.55,ang})
 const place=(q,X,Z)=>{q.x=clamp(X,-51.5,51.5);q.z=clamp(Z,-33,33)}
 if(penalty){
  // Everyone else waits behind the ball, outside the area and the arc.
  const row=[...foes.filter(q=>q.slot),...outfield.filter(q=>q!==p)].filter(q=>q.x*end>30)
  row.forEach((q,i)=>place(q,end*(32-(i%2)*2.2),(i-(row.length-1)/2)*min(3.4,40/row.length)))
  place(foes[0],end*51.9,0)
 }else{
  const near=foes.filter(q=>q.slot).sort((a,b)=>far(a,{x,z})-far(b,{x,z}))
  const wall=direct?near.slice(0,goal<24?4:3):[]
  // The wall covers the side of the near post, the keeper takes the other.
  const cover=sign(z||1)*1.5,aim=atan2(end*52.5-x,cover-z)
  wall.forEach((q,i)=>{const w=(i-(wall.length-1)/2)*.78;place(q,x+sin(aim)*clear+cos(aim)*w,z+cos(aim)*clear-sin(aim)*w);begin(q,WALL,1)})
  if(direct)place(foes[0],end*50.9,-cover*.6)
  if(goal<44){
   // Runners for a delivery, each with a marker.
   const box=outfield.filter(q=>q!==p).sort((a,b)=>b.slot-a.slot).slice(0,4),free=near.filter(q=>!wall.includes(q))
   box.forEach((q,i)=>{
    const X=end*(52.5-10-(i%2)*4)
    let Z=[-3,4,-8,9][i]
    // Never stand in the wall.
    while(wall.some(w=>hypot(w.x-X,w.z-Z)<2.6))Z+=Z<0?-1:1
    place(q,X,Z);if(free[i])place(free[i],X+end*1.5,Z+.7*sign(Z))
   })
  }
  for(const q of m.p){
   if(q===p||q.off||wall.includes(q))continue
   const limit=q.side===side?3:clear,d=far(q,{x,z})
   if(d<limit){const a=d>.1?atan2(q.x-x,q.z-z):ang;place(q,x+sin(a)*limit,z+cos(a)*limit)}
  }
 }
 for(const q of m.p)if(q!==p&&!q.off)q.ang=q.slot?atan2(x-q.x,z-q.z):m.dir(q.side)*PI/2
 m.free={p,penalty,direct,x,z,end,side}
 m.follow()
 m.guard=1;m.wait=!side
 m.restartName=penalty?'Penalty':'Coup franc'
}
// The view from behind the ball belongs to the side taking the kick.
export const setPiece=m=>{
 const f=m.free
 return f?.direct&&m.active?.side===f.side?f:null
}
// Computer players keep still until the kick, then play goes on.
export function holdFree(m,p,dt){
 if(!m.free)return false
 m.move(p,0,0,0,dt)
 return true
}
export function keepAway(m){
 const f=m.free
 if(!f)return
 m.guard=.5
 for(const q of m.p)if(q.side!==f.side&&!q.off&&q.slot){
  const d=far(q,f),limit=clear-.4
  if(d<limit){const a=atan2(q.x-f.x,q.z-f.z);q.x=clamp(f.x+sin(a)*limit,-52,52);q.z=clamp(f.z+cos(a)*limit,-33.8,33.8)}
 }
}
// The wall jumps with a shot and breaks up after anything else.
export function release(m,shot){
 for(const q of m.p)if(doing(q,WALL)){delete q.act;if(shot){begin(q,HEADER,1,1);q.act.t=Math.random()*.07}}
}
export function takeFree(m,p){
 const f=m.free
 if(m.time<1.35)return
 const side=Math.random()<.5?-1:1
 if(f.penalty){m.fire('shot',null,[0,side],false,.45+Math.random()*.35);return}
 if(f.direct&&abs(p.z)<17){m.fire('shot',null,[0,side],false,.5+Math.random()*.25,'finesse');return}
 const target=crossTarget(m,p,[0,0])||(52.5-p.x*f.end<44?m.teams[p.side].filter(q=>q.slot&&!q.off&&q!==p&&q.x*f.end>32).sort((a,b)=>abs(a.z)-abs(b.z))[0]:null)
 if(target){target.volley={until:m.elapsed+2.6,move:[0,0]};m.fire('pass',target,[0,0],2,.42+Math.random()*.2);return}
 m.fire('pass',m.outlet(p)||m.teams[p.side].filter(q=>q!==p&&q.slot&&!q.off).sort((a,b)=>far(a,p)-far(b,p))[0])
}
// The keeper picks a side as the penalty is struck.
export function guess(m,k,dt){
 const t=m.travel
 if(!t?.penalty||t.kind!=='shot'||t.p.side===k.side||t.age>.9)return false
 t.guess??=[-1,0,1][Math.floor(Math.random()*3)]
 const dir=m.dir(k.side)
 m.move(k,0,t.guess*2.35-k.z,t.guess?5.4:0,dt)
 k.x=dir*-51.9;k.ang=dir*PI/2
 k.dive=t.guess?dir*t.guess*min(1,t.age*3.4):0
 if(t.guess&&!doing(k,DIVE))begin(k,DIVE,-dir*t.guess,clamp((m.b.y+m.b.vy*.25-.6)/1.2,0,1))
 return true
}
