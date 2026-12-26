import assert from 'node:assert/strict'
import {Match} from '../src/match.js'
import {SharedMatch,commands,input} from '../src/multiplayer.js'
import {directReturn,leave} from '../src/combinations.js'
import {organise} from '../src/defence.js'
import squad from '../src/roster.json' with {type:'json'}
const dt=1/90
function pitch(online=false,half=1,coop=false){
 const Type=online?SharedMatch:Match
 const m=new Type(squad,{seconds:90,skill:1,weather:0},()=>{},coop?[0,0]:[0,1])
 m.half=half;m.wait=false;m.dead=null;m.elapsed=12
 const d=m.dir(0)
 for(const p of m.p)Object.assign(p,{x:d*(p.side?36:-36),z:2*p.slot+7,vx:0,vz:0,block:0})
 const a=m.p[6],b=m.p[9],c=m.p[10]
 Object.assign(a,{x:-10*d,z:0,ang:d*Math.PI/2})
 Object.assign(b,{x:0,z:0,ang:-d*Math.PI/2})
 Object.assign(c,{x:d*6,z:0,ang:-d*Math.PI/2})
 m.owner=null;m.claim(a);m.follow();m.active=a
 if(online){m.humans[0].p=a;if(coop)m.humans[1].p=b}
 m.fire('pass',b,[d,0],false,.84)
 const send=(key,aim)=>online?m.control(0,key,[0,0],.5,0,aim):m.action(key,[0,0],.5,0,aim)
 const step=()=>online?m.onlineUpdate(dt):m.update(dt,[0,0],false,0)
 return {m,a,b,c,d,send,step}
}
for(const online of [false,true])for(const half of [1,2]){
 const {m,a,b,d,send,step}=pitch(online,half)
 send('Switch',[d,-1]);assert(a.returnRun&&a.returnRun.z<0)
 for(let i=0;i<66;i++)step()
 assert(a.x*d> -8&&a.z< -2)
 assert(m.active===b)
 const play=pitch(online,half)
 play.send('Leave',[0,1]);assert(play.m.travel.leave)
 for(let i=0;i<155&&!play.m.owner;i++){
  play.step()
  if(Math.abs(play.m.b.x-play.b.x)<.35)assert(Math.abs(play.m.b.z-play.b.z)>.46)
 }
 assert(play.m.owner===play.c,'pass should reach the third player')
 assert.equal(play.m.stats[0].passes,1)
 assert(play.m.setup.from===play.a&&play.m.setup.to===play.c)
}
{
 const {m,a,b}=pitch(true,1,true)
 m.control(1,'Switch',[0,0],.5,0,[1,1])
 assert(!a.returnRun&&m.humans[0].p===a&&m.humans[1].p===b)
}
{
 const {m,b,c}=pitch()
 assert(!leave(m,c,[0,1]))
 m.b.x=-.5;assert(!leave(m,b,[0,1]))
 m.b.x=-8;m.b.y=1.5;assert(!leave(m,b,[0,1]))
 assert(!directReturn(m,b,[0,0]))
 m.b.y=.205;assert(leave(m,b,[0,1]))
 m.action('Space',[1,0],.5);assert(!m.travel.leave&&b.next)
}
{
 const {m,a,b}=pitch()
 assert(directReturn(m,b,[1,-1]))
 Object.assign(a,{vx:6,vz:-3})
 Object.assign(m.teams[1][1],{x:-7,z:-4})
 m.b.x=-2;organise(m,dt)
 assert(m.pressPlan.outlet!==a,'no instant marking on input')
 m.elapsed+=.26;organise(m,dt)
 assert(m.pressPlan.outlet===a,'a moving runner becomes a threat')
 m.claim(m.teams[1][1]);assert(!a.returnRun&&!a.go)
}
assert.equal(input([0,0,0,0,commands.indexOf('Leave'),.5]).key,'Leave')
console.log('Directed runs, defensive recognition, dummy passes, both halves, online inputs and co-op ownership passed.')
