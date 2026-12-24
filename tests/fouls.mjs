import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Match} from '../src/match.js'
import {SharedMatch,packet,receive,sides} from '../src/multiplayer.js'
import {judge,whistle,clear,setPiece,foulDelay} from '../src/fouls.js'
import {clockText} from '../src/clock.js'
import {deadBall,runUp} from '../src/deadball.js'
import {WALL,HEADER} from '../src/acts.js'
const squad=JSON.parse(readFileSync('./src/roster.json')),dt=1/90
const random=Math.random
const fixed=(v,f)=>{Math.random=()=>v;try{return f()}finally{Math.random=random}}
const wait=(m,s)=>{for(let i=0;i<s*90;i++)m.humans?m.onlineUpdate(dt):m.update(dt,[0,0])}
const solo=log=>new Match(squad,{seconds:600,skill:1},(t,msg,cue)=>log?.push([t,msg,cue]))
// A trip from behind at (x,z), in metres along the attack of `side`.
function trip(m,side,x,z,kind='slide',roll=0){
 const d=m.dir(side),o=m.teams[side][9],p=m.teams[1-side][3]
 m.claim(o);m.wait=false;m.guard=0
 Object.assign(o,{x:x*d,z,vx:d*6,vz:0,ang:d*Math.PI/2})
 Object.assign(p,{x:(x-1.2)*d,z,slide:.4,ang:d*Math.PI/2})
 m.follow()
 fixed(roll,()=>{assert(judge(m,p,o,kind));whistle(m)})
 return {o,p}
}
{
 const log=[],m=solo(log),{o,p}=trip(m,0,10,4)
 assert(m.delay===foulDelay&&m.restart.type==='foul'&&m.restart.side===0)
 const [,msg,cue]=log.at(-1)
 assert(msg.includes(p.name)&&msg.includes('Carton jaune')&&cue===1&&p.card===1)
 wait(m,1);assert(o.dive>.9,'the fouled player goes down')
 wait(m,1);assert(m.free&&m.wait&&m.owner.side===0&&!m.free.direct&&!setPiece(m))
 assert(m.p.every(q=>!q.dive))
 for(const q of m.teams[1])assert(Math.hypot(q.x-m.free.x,q.z-m.free.z)>clear-.5)
 wait(m,3);assert(m.free,'waits for the player')
 m.action('Space',[0,0],.5);assert(!m.free&&!m.wait&&m.travel.kind==='pass')
}
for(const half of [1,2]){
 // Within range: a wall, a keeper on the other side and the view behind the ball.
 const m=solo();if(half===2)m.second()
 trip(m,0,30,6);wait(m,2)
 const {x,z,end}=m.free
 assert(m.free.direct&&setPiece(m)&&m.owner.slot===10)
 const wall=m.teams[1].filter(q=>q.slot&&Math.abs(Math.hypot(q.x-x,q.z-z)-clear)<.35&&(q.x-x)*end>5)
 assert(wall.length>=3,'a wall of three or more')
 assert(Math.abs(m.teams[1][0].x-end*50.9)<.1)
 m.action('KeyX',[0,1],.6,1)
 assert.equal(m.stats[0].shots,1);assert(m.b.vx*end>0)
}
for(const side of [0,1]){
 const log=[],m=solo(log),{p}=trip(m,side,45,3)
 assert(m.restart.penalty&&log.at(-1)[1].startsWith('Penalty')&&log.at(-1)[2]===4&&p.card===1)
 wait(m,2)
 const end=m.dir(side)
 assert(m.free?.penalty||side)
 if(!side){
  assert(Math.abs(m.b.x-end*41.5)<.2&&Math.abs(m.b.z)<.2)
  for(const q of m.p)if(q!==m.owner&&q!==m.teams[1][0])assert(q.x*end<36.1)
  assert.equal(m.restartName,'Penalty')
 }else{wait(m,2);assert.equal(m.stats[1].shots,1,'a visitor takes the penalty')}
}
{
 // Conversion: a fair contest, not a formality.
 let goals=0
 for(let i=0;i<150;i++){
  const m=solo();trip(m,0,45,3);wait(m,2)
  m.action('KeyX',[0,i%2?1:-1],.6)
  for(let n=0;n<200&&!m.stats[0].goals&&!m.delay;n++)m.update(dt,[0,0])
  goals+=m.stats[0].goals
 }
 console.log('Penalties scored: '+goals+' of 150')
 assert(goals>85&&goals<142)
}
{
 // Two yellows: the player leaves and nothing in play picks them again.
 const log=[],m=solo(log),{p}=trip(m,0,5,0);wait(m,2);m.action('Space',[0,0],.5)
 trip(m,0,5,0);assert(log.at(-1)[1].includes('Carton rouge')&&log.at(-1)[2]===2)
 wait(m,2);assert(p.off&&Math.abs(p.z)>100)
 m.action('Space',[0,0],.5)
 const at=p.x+','+p.z
 for(let i=0;i<9000&&!m.over;i++){if(m.interval)m.second();if(m.wait){m.wait=false;if(m.free||m.corner)m.action('Space',[0,0],.5)}m.update(dt,[0,0]);if(m.owner===p||m.travel?.target===p)assert.fail("sent off but in play "+JSON.stringify([m.owner===p,m.travel?.kind,m.travel?.age,m.restartName,!!m.throwIn,m.delay]));assert.equal(p.x+','+p.z,at)}
 m.start(0);assert(p.off&&Math.abs(p.z)>100)
}
{
 // Eleven sendings-off must not break kick-offs, even for the striker.
 const m=solo();m.p[21].off=true;m.start(1);assert(m.owner.side===1&&!m.owner.off)
}
{
 const setup={seconds:300,skill:1},host=new SharedMatch(squad,setup,()=>{},sides(false,2)),guest=new SharedMatch(squad,setup,()=>{},sides(false,2))
 host.teams[0][3].card=1
 trip(host,1,30,5);wait(host,2)
 assert(host.free&&host.wait&&host.own(host.owner)&&host.owner.side===1)
 const data=JSON.parse(JSON.stringify(packet(host)))
 assert(receive(guest,data,1))
 assert(guest.free?.direct&&guest.free.p===guest.owner&&guest.teams[0][3].off&&setPiece(guest))
 assert(host.humans[0].p!==host.teams[0][3])
 for(const bad of [{off:[99]},{off:3},{fk:[99,1,0]},{fk:[1]}])assert(!receive(guest,{...data,...bad},1))
 host.control(1,'KeyX',[0,1],.6);assert(!host.free&&host.stats[1].shots===1)
 assert(receive(guest,JSON.parse(JSON.stringify(packet(host))),1)&&!guest.free)
}
{
 const m=solo();m.opts.fouls=0
 assert(!fixed(0,()=>judge(m,m.teams[1][3],m.teams[0][9],'slide')))
}
{
 // Added time: announced once, and an attack is allowed to finish.
 const log=[],m=new Match(squad,{seconds:90,skill:1,fouls:0},(t,msg,cue)=>log.push([t,cue]))
 m.lost=1.2;m.elapsed=89.99;m.claim(m.teams[0][5]);m.wait=false;m.teams[0][5].x=0
 m.update(dt,[0,0]);assert.equal(log.filter(l=>l[0]==='added').length,1);assert.equal(m.extra,2)
 assert.equal(clockText(m),'45 + 00:00')
 m.elapsed=93.5;const o=m.owner||m.teams[0][5];m.claim(o);o.x=20;m.update(dt,[0,0]);assert(!m.interval,'not before the added time')
 m.elapsed=94.2;m.claim(m.teams[0][10]);m.owner.x=35;m.owner.z=0;m.guard=1
 m.update(dt,[0,0]);assert(!m.interval,'waits for the attack')
 m.claim(m.teams[0][5]);m.owner.x=-10;m.update(dt,[0,0]);assert(m.interval&&log.at(-1)[0]==='end')
 m.second();assert(!m.extra&&m.elapsed===0)
 m.elapsed=101.1;m.extra=2;m.claim(m.teams[0][10]);m.owner.x=-35;m.wait=false;m.update(dt,[0,0]);assert(m.over,'patience has a limit')
 assert(/^90\+\d$/.test(m.minute()))
}
{
 // The wall stands until the kick, jumps with a shot and breaks up otherwise.
 for(const kind of ['shot','pass']){
  const m=new Match(squad,{seconds:90,skill:1},()=>{})
  m.stop('Faute',0,m.dir(0)*30,-4,'foul');m.delay=0;m.resumePlay()
  const wall=m.p.filter(p=>p.act?.k===WALL)
  assert(m.free.direct&&wall.length>2&&wall.every(p=>p.side))
  for(let i=0;i<200;i++)m.update(1/60,[0,0])
  assert(m.free&&wall.every(p=>p.act?.k===WALL))
  m.fire(kind,kind==='pass'?m.teams[0][7]:null,[1,0])
  assert(wall.every(p=>kind==='shot'?p.act.k===HEADER:!p.act))
 }
}
{
 // Who takes a dead ball stands off it and runs up as the kick is loaded.
 for(const [type,x,z,kind,back] of [['foul',30,6,'free',1.35],['restart',51.7,-33.2,'corner',1.05],['clear',-47,3,'goal',1.25]]){
  const m=new Match(squad,{seconds:90,skill:1},()=>{})
  m.stop('Balle',0,m.dir(0)*x,z,type);m.delay=0;m.resumePlay()
  const d=deadBall(m),p=m.owner,v={}
  assert.equal(d.kind,kind);assert(d.p===p&&!d.bot)
  const gap=q=>Math.hypot(q.x-p.x,q.z-p.z)
  for(let i=0;i<60;i++)assert(gap(runUp(v,p,d,dt))>back)
  p.windup=.3;let last=9
  for(let i=0;i<60;i++){const g=gap(runUp(v,p,d,dt));assert(g<=last&&last-g<.06||last===9);last=g}
  assert(last<.1)
  m.fire('shot',null,[0,0]);assert(!deadBall(m))
  for(let i=0;i<60;i++)runUp(v,p,null,dt)
  assert.equal(runUp(v,p,null,dt),p)
 }
 const m=new Match(squad,{seconds:90,skill:1},()=>{});m.wait=false
 assert(!deadBall(m),'nobody runs up in open play')
}
console.log('Verified fouls, cards, walls, free kicks, penalties and what online guests see.')
