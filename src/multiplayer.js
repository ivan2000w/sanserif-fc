import {cancelStrike} from './first-touch.js'
import {directReturn,leave} from './combinations.js'
import {beginThrow} from './throwin.js'
import {Match} from './match.js'
import {validMod} from './moves.js'
import {real} from './celebrations.js'
import {pickCheer,packCheer,validCheer,readCheer} from './cheer.js'
import {skills,SHIELD,shieldStep,contain} from './skills.js'
import {formations} from './formations.js'
import {firstTime} from './rebound.js'
import {jumpFor,landing} from './aerial.js'
import {begin,packActs,readActs,validActs,SLIDE} from './acts.js'
import {pace} from './character.js'
import {steerKeeper} from './roam.js'
import {pointed,sendRun} from './orders.js'
import {coming,gait,chaser,recoverBall,looseBall,heading,queue,reliefs,receive as collect} from './feel.js'

const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
export const sides=(coop,n)=>Array.from({length:n},(_,i)=>coop?0:i%2)
export const neutral=()=>({move:[0,0],run:false,press:false,out:false})
export const commands=['Space','KeyX','KeyC','KeyV','Skill','Feint','Cheer','Switch','Run','Leave']
export function input(data){
 if(!Array.isArray(data)||data.length!==6&&data.length!==9||!data.every(Number.isFinite))return
 const [x,z,r,c,t,power,mod=0,ax=0,az=0]=data,d=Math.max(1,Math.hypot(x,z))
 if(power<0||power>1||!Number.isInteger(t)||t< -1||t>=commands.length||!(commands[t]==='Cheer'?real.includes(mod):validMod(mod)))return
 const a=Math.max(1,Math.hypot(ax,az))
 return {power,mod,aim:[ax/a,az/a],move:[x/d,z/d],run:!!r,press:(c&3)===2?2:!!(c&3),out:!!(c&4),key:commands[t]}
}

// Only the host advances physics. Assign each human one distinct player.
// Passing to another human keeps them in control of their own player.
export class SharedMatch extends Match{
 constructor(squad,opts,fx,teams){
  super(squad,opts,fx)
  // Friends can play for either side, so both teams celebrate their goals.
  for(const p of this.teams[1])p.cheers=true
  let slots=this.shapes.map(key=>[...formations[key].lead])
  this.humans=teams.map(side=>({side,p:this.teams[side][slots[side].shift()],manual:0,...neutral()}))
  this.start(0)
 }
 start(side){
  super.start(side)
  if(!this.humans)return
  this.wait=this.humans.some(h=>h.side===side&&!h.away)
  for(let h of this.humans)h.manual=0
  this.assign()
 }
 resumePlay(){
  super.resumePlay()
  this.wait=!!this.throwIn||this.humans.some(h=>h.side===this.owner.side&&!h.away)
  this.assign()
 }
 // With two players on one device, the view follows whoever takes a kick.
 get local(){return this.humans[this.view||0].p}
 own(p){return this.humans.find(h=>h.p===p&&!h.away)}
 // The game plays for someone who drops out, until they are back.
 setAway(index,gone){
  const h=this.humans[index]
  if(!h||gone&&h.away)return
  // A reload can replace a live connection before the absence timer fires.
  // The new guest counts from one even if the previous guest never went away.
  if(!h.away){
   delete h.p.next
   cancelStrike(h.p)
   h.p.windup=0
  }
  Object.assign(h,neutral(),{manual:0,seq:0,lastAction:0,seen:0,passed:null})
  if(!gone&&(this.humans.some(other=>other!==h&&!other.away&&other.p===h.p)||!h.p.slot))h.p=this.candidates(h)[0]
  h.away=gone
  if(this.wait&&!this.throwIn&&!this.humans.some(q=>!q.away&&q.side===this.owner?.side))this.wait=false
  this.assign()
 }
 candidates(h){
  return this.teams[h.side].filter(q=>q.slot&&!q.off&&!this.own(q)).sort((a,b)=>dist(a,this.b)-dist(b,this.b))
 }
 assign(){
  let target=this.owner||this.travel?.target
  if(target&&!this.own(target)){
   const eligible=this.humans.filter(h=>h.side===target.side&&!h.away)
   let best=eligible.find(h=>h.p===this.last)||eligible.sort((a,b)=>dist(a.p,target)-dist(b.p,target))[0]
   if(best){best.p=target;best.manual=0}
  }
  for(let h of this.humans){
   if((!h.p.slot||h.p.off)&&h.p!==target)h.p=this.candidates(h)[0]
  }
  this.active=this.local
 }
 claim(p){
  super.claim(p)
  if(this.humans)this.assign()
 }
 fire(kind,target,move,through,power,style){
  let from=this.own(this.owner)
  super.fire(kind,target,move,through,power,style)
  if(target&&from&&!this.own(target))from.p=target
  this.assign()
 }
 relief(h=this.humans.find(h=>h.p===this.active)){
  return h&&reliefs(this,h.side,q=>!!this.own(q)||q===h.passed&&h.manual>1.1)[0]
 }
 // Fast movement updates may overtake a reliable button press. Accept that
 // press once, without rewinding the stick or overriding a later button.
 remoteInput(index,obj,now){
  const h=this.humans[index],data=input(obj.v)
  if(!h||h.away||!data||obj.g!==undefined&&obj.g!==h.g)return
  const seq=obj.seq
  if(seq!==undefined&&(!Number.isSafeInteger(seq)||seq<1))return
  if(seq===undefined||seq>(h.seq||0))Object.assign(h,data,{seen:now,seq:seq??0})
  if(!data.key||seq!==undefined&&seq<=(h.lastAction||0))return
  if(seq!==undefined)h.lastAction=seq
  // A charged kick cannot become a tackle or a player switch after a turnover.
  if(obj.charged!==undefined){
   const p=h.p
   if(this.p.indexOf(p)!==obj.charged||!!this.throwIn!==!!obj.throwing)return
   if(this.owner!==p&&!(this.travel?.kind==='pass'&&this.travel.target===p))return
  }
  this.control(index,data.key,data.move,data.power,data.mod,data.aim)
 }
 control(index,k,m,power,mod,aim){
  if(k==='Cheer'){if(this.cheer?.p.side===this.humans[index].side)pickCheer(this,mod);return}
  if(this.delay||this.interval||this.over)return
  m=heading(m)
  let h=this.humans[index],p=this.owner,a=h.p
  if(this.throwIn){if(a===p)beginThrow(this,k,m,power);return}
  if(k==='Leave'){leave(this,a,m);return}
  if(k==='Switch'&&directReturn(this,a,aim||m))return
  if(k==='Run'){if(a===p&&p.slot&&!this.free&&!this.corner&&!this.dead)sendRun(this,p,m,q=>!!this.own(q));return}
  if(k==='Switch'){
   if(p?.side===h.side||coming(this,a)||a===this.travel?.target)return
   const q=pointed(this,a,aim||m,q=>!!this.own(q))
   if(q){h.passed=a;h.p=q;h.manual=2.2}
   this.active=this.local;return
  }
  if(this.travel?.leave&&this.travel.target===a)delete this.travel.leave
  if(a===p){
   this.play(p,k,m,power,mod,aim)
  }else if(k==='Space'){
   if(queue(this,a,k,m,mod,power))return
   const q=this.relief(h)
   if(q&&a!==this.travel?.target){h.passed=a;h.p=q;h.manual=2}
  }else if((k==='KeyC'||k==='KeyV')&&queue(this,a,k,m,mod,power)){
   // Played first time as well.
  }else if(!this.wait&&k==='KeyX'&&(jumpFor(this,a,m)|firstTime(this,a,m,power,mod))){
   // The strike happens when the ball arrives.
  }else if(!this.wait&&p?.side!==h.side&&a.block<=0&&!coming(this,a)&&(k==='KeyX'||k==='KeyV')){
   let [x,z]=k==='KeyV'&&(m[0]||m[1])?m:[this.b.x-a.x,this.b.z-a.z],d=Math.hypot(x,z)||1
   a.vx=x*11/d;a.vz=z*11/d;a.ang=Math.atan2(x,z)
   if(k==='KeyV'){a.slide=.57;a.block=.84;begin(a,SLIDE)}
   else{a.kick=1;this.lunge(a)}
  }
  this.active=this.local
 }
 humanStep(p,h,dt){
  if(!p.slot){p===this.owner?steerKeeper(this,p,h.move,h.run,h.press,dt):this.bot(p,dt);return}
  if(this.receiveRun(p,dt))return
  let t=this.travel
  if(t?.target===p&&(t.land||t.age<1.5&&dist(p,this.b)<14))collect(this,p,8.6,dt)
  else if((h.press&1)&&recoverBall(this,p,dt))return
  else if(h.press===2&&this.owner===p)shieldStep(this,p,h.move,dt)
  else if(h.press===2&&this.owner&&this.owner.side!==p.side)contain(this,p,h.move,dt)
  else if((h.press&1)&&this.owner?.side!==p.side){const at=!this.owner&&this.last.side!==p.side&&landing(this)||this.b;this.walk(p,at.x,at.z,8.65,dt)}
  else this.move(p,...h.move,gait(h.move,h.run)*pace(this,p),dt)
 }
 // Nobody waits for ever for a friend who does not take a kick.
 hurry(dt){
  if(!this.wait||this.throwIn||!this.owner||this.delay||this.interval||this.over){this.waited=0;return}
  this.waited=(this.waited||0)+dt
  if(this.waited<patience)return
  this.waited=0;this.wait=false;this.time=9
  this.bot(this.owner,dt)
 }
 onlineUpdate(dt){
  this.hurry(dt)
  if(this.throwIn){super.update(dt,[0,0],false,false);this.active=this.local;return}
  if(this.wait&&!this.corner&&!this.free&&!this.dead&&this.owner?.slot&&this.own(this.owner)?.move.some(Boolean))this.wait=false
  this.out=[0,1].map(side=>this.humans.some(h=>h.side===side&&!h.away&&h.out))
  for(let side of [0,1]){
   let team=this.humans.filter(h=>h.side===side&&!h.away)
   for(let h of team)h.manual-=dt
   const loose=chaser(this,side)
   if(team.length===1&&team[0].manual<=0&&(loose||this.owner&&this.owner.side!==side)){
    let h=team[0],q=loose||this.candidates(h)[0]
    if(q&&this.relieve(h.p,q,dt,side))h.p=q
   }
  }
  this.active=this.local
  super.update(dt,[0,0],false,false)
  this.active=this.local
 }
}

const patience=12
const keys=['x','z','ang','phase','vx','vz','kick','slide','dive']
const ballKeys=['x','y','z','vx','vy','vz']
const stats=['goals','shots','passes','tries','steals','time']
const round=n=>Math.round(n*1000)/1000
export function packet(m){
 const ix=p=>m.p.indexOf(p)
 const thrower=m.p.find(q=>q.throwPhase!==undefined)
 const impact=m.travel?.part||m.travel?.frame||m.travel?.kind==='parry'
 const rolling=m.owner&&m.roll?.p===m.owner?m.roll:null
 // Optional so older guests can still read the six usual ball values.
 const {sx,sy,sz}=m.b
 const spin=!m.owner&&!m.delay&&(sx||sy||sz)?[round(sx||0),round(sy||0),round(sz||0)]:undefined
 return {t:'frame',spin,ric:impact?1:undefined,lb:!impact&&looseBall(m)?1:undefined,rv:rolling?[round(rolling.vx),round(rolling.vz),round(rolling.vy),+!!rolling.coming]:undefined,
 to:!m.owner&&m.travel?.kind==='pass'&&m.travel.target?.side===m.last?.side&&m.travel.target?ix(m.travel.target):undefined,ti:thrower?[ix(thrower),thrower.throwPhase]:undefined,p:m.p.flatMap(p=>keys.map(k=>round(p[k]))),b:ballKeys.map(k=>round(m.b[k])),
 sk:m.p.flatMap((p,i)=>p.skill?[[i,p.skill.kind,round(p.skill.t),p.skill.side,round(p.skill.from),round(p.skill.to)]]:p.shield?[[i,SHIELD,0,0,0,0]]:[]),
 ac:packActs(m.p),le:m.p.some(p=>p.lean)?m.p.flatMap((p,i)=>p.lean?[[i,p.lean.side,round(p.lean.k)]]:[]):undefined,gk:m.p.findIndex(p=>p.grip),
 off:m.p.flatMap((p,i)=>p.off?[i]:[]),fk:m.free?[ix(m.free.p),+!!m.free.direct,+!!m.free.penalty]:undefined,
 calls:[1,2].map(k=>m.p.findIndex(q=>q.call===k)),
 a:m.humans.map(h=>ix(h.p)),o:ix(m.owner),last:ix(m.last),s:m.stats.flatMap(q=>stats.map(k=>round(q[k]))),
 rf:m.verdict&&m.delay?[kinds.indexOf(m.verdict.kind),m.verdict.side,m.verdict.card]:undefined,
 vr:m.verdict?.kind==='offside'&&m.delay?m.evidence:undefined,
 clock:[m.half,m.elapsed,+!!m.wait,m.delay,+!!m.interval,+!!m.over,+(m.restart?.type==='goal'),m.extra],
 ch:m.delay?packCheer(m):undefined,
 land:m.travel?.land?[m.travel.land.x,m.travel.land.z]:[]}
}
// What the referee shows, for guests.
const kinds=['goal','foul','penalty','offside','throw','corner','clear']
const vector=(v,n)=>Array.isArray(v)&&v.length===n&&v.every(x=>Number.isFinite(x)&&Math.abs(x)<1e6)
export function receive(m,data,seat){
 let {p,b,a,o,last,s,clock,land,calls=[-1,-1],sk=[],off=[],fk,ac=[],le=[],gk=-1}=data
 const ti=data.ti,to=data.to,rv=data.rv,spin=data.spin
 if(spin!==undefined&&(o!==-1||!vector(spin,3)||spin.some(v=>Math.abs(v)>1000)))return
 if(data.lb!==undefined&&(data.lb!==1||o!==-1||to!==undefined||data.ric!==undefined))return
 if(data.ric!==undefined&&(data.ric!==1||o!==-1))return
 if(rv!==undefined&&(o===-1||!vector(rv,4)||rv.some(v=>Math.abs(v)>100)||![0,1].includes(rv[3])))return
 if(to!==undefined&&(!Number.isInteger(to)||!m.p[to]||o!==-1||m.p[to].side!==m.p[last]?.side))return
 if(ti!==undefined&&(!vector(ti,2)||!Number.isInteger(ti[0])||!m.p[ti[0]]||ti[1]<0||ti[1]>2))return
 if(!Array.isArray(sk)||sk.length>22||!sk.every(q=>vector(q,6)&&m.p[q[0]]&&Number.isInteger(q[1])&&q[1]>=0&&q[1]<=SHIELD))return
 if(!Array.isArray(off)||!off.every(i=>Number.isInteger(i)&&m.p[i])||fk!==undefined&&(!vector(fk,3)||!m.p[fk[0]]))return
 if(!Array.isArray(le)||le.length>4||!le.every(q=>vector(q,3)&&m.p[q[0]]&&Math.abs(q[1])===1&&q[2]>=0&&q[2]<=1))return
 if(!validActs(ac,m.p.length)||!Number.isInteger(gk))return
 if(data.ch!==undefined&&!validCheer(data.ch,m))return
 if(typeof p==='string')p=unpackPlayers(p)
 if(!vector(calls,2)||!calls.every(i=>Number.isInteger(i)&&i>=-1&&i<22)||!vector(p,22*keys.length)||!vector(b,6)||b.some((v,i)=>i>=3&&Math.abs(v)>100)||!vector(s,12)||!vector(clock,8)||!vector(a,m.humans.length)||
    !a.every(i=>Number.isInteger(i)&&m.p[i])||!Number.isInteger(o)||!(o===-1||m.p[o])||!Number.isInteger(last)||!m.p[last])return
 m.p.forEach((q,i)=>keys.forEach((k,j)=>q[k]=p[i*keys.length+j]))
 ballKeys.forEach((k,j)=>m.b[k]=b[j])
 m.b.sx=spin?.[0]??0;m.b.sy=spin?.[1]??0;m.b.sz=spin?.[2]??0
 m.humans.forEach((h,i)=>h.p=m.p[a[i]])
 m.stats.forEach((q,i)=>stats.forEach((k,j)=>q[k]=s[i*6+j]))
 m.p.forEach((p,i)=>{p.call=calls.indexOf(i)+1;if(p.throwPhase!==undefined)delete p.throwPhase})
 for(const p of m.p){delete p.skill;delete p.lean;p.shield=false}
 for(const [i,side,k] of le)m.p[i].lean={side,k}
 readActs(m.p,ac);m.p.forEach((p,i)=>p.grip=i===gk)
 for(const [i,kind,t,side,from,to] of sk){
  if(kind===SHIELD)m.p[i].shield=true
  else if(skills[kind])m.p[i].skill={kind,t,side,from,to}
 }
 m.p.forEach((p,i)=>p.off=off.includes(i))
 m.free=fk?{p:m.p[fk[0]],direct:!!fk[1],penalty:!!fk[2],side:m.p[fk[0]].side,end:m.dir(m.p[fk[0]].side),x:b[0],z:b[2]}:null
 const rf=vector(data.rf,3)&&kinds[data.rf[0]]?data.rf.join():''
 if(rf&&rf!==m.verdictKey)m.verdict={kind:kinds[data.rf[0]],side:+!!data.rf[1],card:data.rf[2]}
 m.verdictKey=rf
 const vr=vector(data.vr,7)&&m.p[data.vr[0]]&&m.p[data.vr[1]]?data.vr:null,seen=vr?vr.join():''
 if(vr&&seen!==m.proofKey)m.proof={p:m.p[vr[0]],from:m.p[vr[1]],by:m.p[vr[2]]||null,x:vr[3],z:vr[4],line:vr[5],mark:['player','ball','half'][vr[6]]||'half'}
 m.proofKey=seen
 m.throwIn=null
 if(ti){
  const q=m.p[ti[0]]
  q.throwPhase=ti[1]
  if(ti[1]<1&&clock[2])m.throwIn={p:q}
 }
 m.owner=m.p[o]||null;m.last=m.p[last];m.active=m.humans[seat].p
 ;[m.half,m.elapsed,m.wait,m.delay,m.interval,m.over]=clock
 m.extra=clock[7];m.cheer=readCheer(data.ch,m)
 m.restart=clock[6]?{type:'goal'}:null
 m.travel=vector(land,2)?{land:{x:land[0],z:land[1]}}:null
 if(data.lb)m.travel={kind:'loose',p:m.last}
 if(data.ric)m.travel={kind:'loose',part:'block',p:m.last}
 if(rv){
  if(m.roll?.p!==m.owner)m.roll={p:m.owner,t:0,T:0}
  Object.assign(m.roll,{vx:rv[0],vz:rv[1],vy:rv[2],coming:!!rv[3]})
 }else m.roll=null
 if(to!==undefined)m.travel={...m.travel,kind:'pass',p:m.last,target:m.p[to]}
 return true
}

// At match distance, centimetre positions and decimetres/second velocities
// suffice. Keep the scoreboard, clock, ball and discrete events lossless.
const stride=13
export function packPlayers(values){
 const bytes=new Uint8Array(22*stride),view=new DataView(bytes.buffer)
 for(let i=0;i<22;i++){
  const base=i*stride,k=i*keys.length
  view.setInt16(base,Math.round(values[k]*100))
  view.setInt16(base+2,Math.round(values[k+1]*100))
  for(let j=2;j<4;j++)view.setInt16(base+2*j,Math.round((values[k+j]%(2*Math.PI))*1000))
  for(let j=4;j<9;j++){
   const n=Math.round(values[k+j]*(j<6?10:100))
   if(n< -128||n>127)return values
   view.setInt8(base+4+j,n)
  }
 }
 return btoa(String.fromCharCode(...bytes))
}
function unpackPlayers(text){
 if(text.length!==Math.ceil(22*stride/3)*4)return
 let raw
 try{raw=atob(text)}catch{return}
 if(raw.length!==22*stride)return
 const view=new DataView(Uint8Array.from(raw,c=>c.charCodeAt(0)).buffer),values=[]
 for(let i=0;i<22;i++){
  const base=i*stride
  for(let j=0;j<4;j++)values.push(view.getInt16(base+2*j)/(j<2?100:1000))
  for(let j=4;j<9;j++)values.push(view.getInt8(base+4+j)/(j<6?10:100))
 }
 return values
}
