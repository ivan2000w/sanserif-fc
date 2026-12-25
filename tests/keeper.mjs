// Goalkeepers who leave their line, and what beats them.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Match} from '../src/match.js'
import {middle,rush,sweeps,stretch,between} from '../src/keeper.js'
import {strike,launch} from '../src/moves.js'
import {later,aim,still} from '../src/flight.js'
const squad=JSON.parse(readFileSync(new URL('../src/roster.json',import.meta.url))),dt=1/90,{abs,hypot}=Math
let seed=9;Math.random=()=>(seed=seed*16807%2147483647)/2147483647
// An attacker of side 0 alone against the visitors' goalkeeper.
function scene(x=30,z=0){
 const m=new Match(squad,{seconds:900,skill:1,fouls:0},()=>{}),d=m.dir(0),a=m.teams[0][10],k=m.teams[1][0]
 m.wait=false;for(const p of m.p){p.vx=p.vz=0;if(p.slot){p.x=-d*(5+p.slot*2);p.z=p.side?20:-20}}
 Object.assign(k,{x:d*51,z:0});Object.assign(a,{x:d*x,z,ang:d*Math.PI/2});m.claim(a);m.active=a;m.follow()
 return {m,d,a,k}
}
assert.equal(middle(20,0),0);assert(middle(8,8)>.5&&middle(8,8)<3.66);assert(abs(middle(8,8)+middle(8,-8))<1e-9)
// Alone he comes, with a defender goal side he stays, with a free man inside he hesitates
{const {m,d,k}=scene(34);assert.equal(rush(m,k),1)
 const q=m.teams[1][4];Object.assign(q,{x:d*42,z:0});assert.equal(rush(m,k),0);q.x=-d*20
 Object.assign(m.teams[0][9],{x:d*42,z:9});assert(rush(m,k)<.6)}
{const {m,k}=scene(5);assert.equal(rush(m,k),0,'too far away')}
// He really gets there, and back to his line afterwards
{const {m,d,a,k}=scene(28)
 for(let i=0;i<120&&m.owner===a;i++)m.update(dt,[d,0],true,false)
 assert(52.5-k.x*d>4.5,'off his line');assert(abs(k.z)<2)
 Object.assign(a,{x:-d*30,z:0});m.claim(a);m.follow();for(let i=0;i<400;i++){m.wait=false;m.update(dt,[-d*.0,0],false,false)}
 assert(52.5-k.x*d<6.5,'home again')}
// A through ball that rolls into his area is his, unless an attacker is closer
{const {m,d,k}=scene(0);m.owner=null;m.last=m.teams[0][8];m.travel={kind:'pass',p:m.last,age:.5,target:m.teams[0][10]}
 Object.assign(m.b,{x:d*34,z:2,vx:d*11,vz:0,vy:0,y:.2});assert(sweeps(m,k));Object.assign(m.teams[0][10],{x:d*41,z:2});assert.equal(sweeps(m,k),null)}
// From close by the arms come too late
assert(stretch({kind:'shot',age:.1})<.7);assert(stretch({kind:'shot',age:.9})>1.2);assert.equal(stretch({kind:'shot',age:.3}),1);assert.equal(stretch({kind:'pass',age:0}),1)
// A chip clears a goalkeeper in the way and drops under the bar more often than not
{let over=0,under=0,N=300
 for(let i=0;i<N;i++){const b={x:38,z:0,y:.2},m={},k={x:43.5,z:.2},r=between(m,k,b,52.6,0);assert(r>.3&&r<.45)
  const s=strike(b,52.6,1,.3,.5,'chip',r),t=s.flight*r,y=T=>later(b,T).y;launch(b,52.6,s);if(y(t)>2.08)over++;if(y(s.flight)<2.44)under++}
 assert(over>N*.75,'over him '+over);assert(under>N*.6,'under the bar '+under)}
// A shot just under the bar, straight at him, goes over it; one beside him does not
{let over=0,wide=0
 for(const off of [0,1.2])for(let i=0;i<60;i++){const {m,d,a,k}=scene(30);k.x=d*(51.4-Math.random()*1.4);m.owner=null;m.last=a
  const y=2.15+Math.random()*.2,v=24,t=(k.x*d-34)/v;still(m.b);Object.assign(m.b,{x:d*34,z:off,y:.3});aim(m.b,{x:k.x,z:off,y},t);m.travel={kind:'shot',p:a,age:.05,target:null,pace:v,flight:t}
  let tipped=false,fx=m.fx;m.fx=function(kind,text){if(/barre !$/.test(text||'')&&kind==='save')tipped=true;return fx?.apply(this,arguments)}
  for(let j=0;j<200&&!m.delay;j++){k.z=0;k.dive=0;m.ball(dt)}
  if(tipped){assert.equal(m.stats[0].goals,0);assert.equal(m.verdict.kind,'corner');off?wide++:over++}}
 assert(over>45,'tipped over '+over);assert.equal(wide,0)}
console.log('keeper ok')
