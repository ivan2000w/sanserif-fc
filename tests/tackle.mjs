// A tackle is decided when the foot gets to the ball, not when it starts.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Match} from '../src/match.js'
import {wayward} from '../src/feel.js'
const squad=JSON.parse(readFileSync(new URL('../src/roster.json',import.meta.url))),dt=1/90
let seed=11;Math.random=()=>(seed=seed*16807%2147483647)/2147483647
// A visitor with the ball and our player `gap` metres away, everybody else far.
function duel(gap,skill=1.16){
 const m=new Match(squad,{seconds:900,skill,fouls:0,loose:0},()=>{}),d=m.dir(0),a=m.teams[0][8],o=m.teams[1][9]
 m.wait=false;m.dead=null;for(const p of m.p)if(p.slot){p.x=d*(-40+p.slot);p.z=p.side?28:-28}
 Object.assign(o,{x:0,z:0,ang:-d*Math.PI/2});m.claim(o);m.follow();Object.assign(a,{x:-d*gap,z:0});m.active=a;m.manual=9;m.guard=0
 m.bot=function(p,dt){this.move(p,0,0,0,dt)}
 return {m,a,o}
}
const press=(m,a)=>{let t=0;m.action('KeyX',[0,0]);while(m.owner!==a&&t<.6){m.update(dt,[0,0],false,0);t+=dt}return t}
{const {m,a}=duel(1.9),t=press(m,a);assert(m.owner===a&&t>.03&&t<.3,'won when the foot arrives: '+t)}
{const {m,a,o}=duel(4.6);press(m,a);assert(m.owner===o,'too far away')
 const n=duel(4.6);n.m.action('KeyX',[0,0]);let held=0;for(let i=0;i<60;i++){n.m.update(dt,[0,0],false,0);held=Math.max(held,n.a.block)}
 assert(held>.2,'a missed tackle costs a moment');assert.equal(n.a.stab,undefined)}
{
 // Computer opponents miss a pass by a little, more on easy levels, friends never.
 const spread=skill=>{const {m,o}=duel(9,skill);m.opts.loose=1;let s=0;for(let i=0;i<4000;i++)s+=Math.hypot(...wayward(m,o,18));return s/4000}
 const [easy,hard]=[spread(.72),spread(1.16)];assert(easy>hard*3&&easy<2&&hard<.4,easy+' '+hard)
 const {m}=duel(9);assert.deepEqual(wayward(m,m.teams[0][3],18),[0,0])
}
{
 // Steering somebody near the ball keeps the controls there; a player who is
 // clearly beaten gives them up.
 const {m,a}=duel(6),q=m.teams[0][5];m.aimed=[1,0];Object.assign(q,{x:-m.dir(0)*.5,z:2});m.calm=[0,0]
 assert.equal(m.relieve(a,q,dt),false);Object.assign(a,{x:m.dir(0)*7});m.calm=[0,0];assert.equal(m.relieve(a,q,dt),true)
}
{
 // Shoot pressed while a team-mate's pass is still rolling: no tackle at thin
 // air, the ball is controlled.
 const {m,a}=duel(9),q=m.teams[0][6];Object.assign(q,{x:-m.dir(0)*24,z:8});for(const p of m.teams[1])p.z=-30
 m.claim(q);m.follow();m.fire('pass',a);for(let i=0;i<30;i++)m.update(dt,[0,0],false,0)
 m.action('KeyX',[0,0]);assert(!a.act&&!a.block);for(let i=0;i<200&&!m.owner;i++)m.update(dt,[0,0],false,0)
 assert.equal(m.owner,a)
}
{
 // Pass pressed just before reaching a loose ball plays it at the first touch.
 const {m,a}=duel(9),q=m.teams[0][6];for(const p of m.p)if(p!==a&&p!==q){p.x=30;p.z=-30}
 Object.assign(a,{x:0,z:0});Object.assign(q,{x:-9*m.dir(0),z:3});m.owner=null;m.last=m.teams[1][9];Object.assign(m.b,{x:1.8,z:0,y:.2,vx:0,vz:0,vy:0});m.travel={kind:'loose',p:m.last,age:1,target:null}
 m.action('Space',[0,0]);assert.equal(m.active,a,'the controls stay');assert(a.next)
 for(let i=0;i<90&&m.travel?.kind!=='pass';i++)m.update(dt,[1,0],false,0)
 assert(m.travel?.kind==='pass'&&m.travel.p===a)
}
{
 // Neither a standing nor a sliding tackle takes the ball out of the hands.
 for(const key of ['KeyX','KeyV']){
  const {m,a}=duel(9),k=m.teams[1][0],d=m.dir(0);Object.assign(k,{x:d*49,z:0});Object.assign(m.b,{x:d*48.6,z:0});m.owner=null;m.last=m.teams[0][8];m.travel={kind:'shot',p:m.last,age:.5};m.claim(k);assert(k.grip)
  Object.assign(a,{x:d*47.2,z:0});m.active=a
  for(let i=0;i<60;i++){m.guard=0;m.time=0;if(i%20===0){a.block=0;m.action(key,[d,0])}m.update(dt,[0,0],false,1);assert.equal(m.owner,k)}
 }
}
{
 // Nobody loses the controls in the middle of a tackle.
 const {m,a}=duel(3);a.slide=.4;a.block=.8;assert.equal(m.relieve(a,m.teams[0][5],dt),false)
}
console.log('Verified tackles, wayward passes and who keeps the controls.')
