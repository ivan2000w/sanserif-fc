// What computer players do with the ball, and a ball that glances off legs.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Match} from '../src/match.js'
import {chance,options,decide} from '../src/decide.js'
import {deflect,slips} from '../src/deflect.js'
import {bounce} from '../src/flight.js'
const squad=JSON.parse(readFileSync(new URL('../src/roster.json',import.meta.url))),dt=1/90,{hypot,abs}=Math
let seed=5;Math.random=()=>(seed=seed*16807%2147483647)/2147483647
const make=(opts={})=>{const m=new Match(squad,{seconds:600,skill:1,fouls:0,...opts},()=>{});m.wait=false;m.elapsed=5
 // Everybody far away from the scene until a test places them.
 for(const p of m.p){p.x=-m.dir(1)*-1*(30+p.slot);p.z=p.side?33:-33;p.vx=p.vz=0}
 return m}
const own=(m,p,x,z)=>{Object.assign(p,{x,z,ang:m.dir(p.side)*Math.PI/2});m.claim(p);m.follow();m.time=1;return p}

// A chance grows near the goal and shrinks with defenders in the way
{const m=make(),d=m.dir(0)
 assert(chance(m,0,46,0)>chance(m,0,36,0)&&chance(m,0,36,0)>chance(m,0,20,0))
 assert(chance(m,0,48,0)>chance(m,0,48,20))
 const before=chance(m,0,40,0);Object.assign(m.teams[1][3],{x:d*45,z:0});assert(chance(m,0,40,0)<before*.6)}

// Alone in front of goal he shoots, with open grass he runs, and with a
// team-mate free next to the goal he squares it
{const m=make(),d=m.dir(1),p=own(m,m.teams[1][9],d*44,1)
 let did='';const fire=m.fire;m.fire=function(k,t){did=k;return fire.apply(this,arguments)}
 for(let i=0;i<90&&!did;i++)decide(m,p,dt);assert.equal(did||'shot','shot')}
{const m=make(),d=m.dir(1),p=own(m,m.teams[1][9],-d*10,0);let did='';m.fire=k=>{did=k}
 const x0=p.x*d
 for(let i=0;i<120&&!did;i++){m.elapsed+=dt;m.time+=dt;decide(m,p,dt)}
 assert.equal(did,'','nobody near: keep the ball');assert(p.x*d-x0>5,'and run with it')}
{const m=make(),d=m.dir(1),p=own(m,m.teams[1][7],d*45,9),mate=m.teams[1][9]
 Object.assign(mate,{x:d*44,z:-1,vx:0,vz:0});Object.assign(m.teams[0][0],{x:d*51,z:4});Object.assign(m.teams[0][3],{x:d*47,z:7});Object.assign(m.teams[0][4],{x:d*50,z:-31})
 const o=options(m,p),best=o.passes.sort((a,b)=>b.value-a.value)[0]
 assert.equal(best.t,mate);assert(best.value>o.shot*1.12,'the square ball beats the blocked shot')}
// A defender in the lane makes a pass unsafe
{const m=make(),d=m.dir(1),p=own(m,m.teams[1][6],0,0),mate=m.teams[1][8];Object.assign(mate,{x:d*14,z:0})
 const ok=()=>options(m,p).passes.find(c=>c.t===mate).ok
 const free=ok();Object.assign(m.teams[0][5],{x:d*8,z:.3});assert(free>.85&&ok()<.4)}

// Shots glance off outfield players, never into their own goal; passes only when he stretches
{const m=make(),d=m.dir(1),q=m.teams[0][3]
 let loose=0
 for(let n=0;n<400;n++){
  Object.assign(q,{x:d*44,z:0,block:0,act:null});Object.assign(m.b,{x:d*43.6,z:.3-.6*Math.random(),y:.4,vx:d*27,vz:0,vy:0})
  m.owner=null;m.travel={kind:'shot',p:m.teams[1][9],age:.3}
  if(!deflect(m,q,.62))continue
  loose++;assert.equal(m.last,q);assert.equal(m.travel.kind,'loose');assert(hypot(m.b.vx,m.b.vz)<27)
  if(m.b.vx*d>1){const z=m.b.z+m.b.vz*(52.5-m.b.x*d)/(m.b.vx*d);assert(abs(z)>3.8,'own goal at '+z)}
 }
 assert(loose>300)
 const near=Object.assign(m.b,{x:q.x,z:q.z+.1,vx:14,vz:0});m.travel={kind:'pass',p:m.teams[1][9],age:.4}
 const calm=slips(m,q,.88);near.z=q.z+.85;assert(slips(m,q,.88)>calm*2)
 m.travel.p=m.teams[0][5];assert.equal(slips(m,q,.88),0,'a team-mate’s pass')
 m.opts.loose=0;m.travel.p=m.teams[1][9];assert.equal(slips(m,q,.88),0)}

// A lob loses pace when it lands, a rolling ball does not hop
{const b={y:.1,vx:10,vz:0,vy:-8};bounce(b);assert(b.vx<8.5&&b.vx>5.5&&b.vy>4&&b.vy<5.2)
 const r={y:.2,vx:10,vz:0,vy:-.1};bounce(r);assert(r.vx>9.9);assert.equal(r.vy,0)}

// Whole matches between computers: the ball is carried, blocked and won, and nothing gets stuck
{let carry=[],blocks=0,still=0
 for(let g=0;g<4;g++){const m=new Match(squad,{seconds:90,skill:1},t=>{if(t==='block')blocks++});m.humans=[];m.own=()=>undefined;m.assign=()=>{}
  const fire=m.fire;m.fire=function(){if(this.owner?.slot)carry.push(this.time);return fire.apply(this,arguments)}
  let n=0;while(!m.over&&n++<60000){if(m.interval){m.second();continue}m.wait=false;m.update(dt,[0,0]);still=m.owner?.slot&&m.time>12?still+1:still;assert(Number.isFinite(m.b.x+m.b.z))}
  assert(m.over)}
 carry.sort((a,b)=>a-b);const mid=carry[carry.length>>1]
 console.log('time on the ball '+mid.toFixed(2)+' s, blocks per match '+blocks/4)
 assert(mid>.6&&mid<2);assert(blocks>=4);assert.equal(still,0)}
console.log('ball ok')
{
 // A ball that comes to rest on the line is still in play: somebody takes it.
 for(const [x,z] of [[52.57,20],[-52.57,-20],[10,34.07],[-10,-34.07]]){
  const m=new Match(structuredClone(squad),{seconds:180,skill:1,fouls:0,loose:0},()=>{});m.dead=null;m.wait=false
  m.owner=null;m.last=m.teams[0][8];Object.assign(m.b,{x,z,y:.205,vx:0,vy:0,vz:0,sx:0,sy:0,sz:0})
  m.travel={kind:'loose',p:m.last,age:3,target:null,through:false,lead:null,land:null};Object.assign(m.teams[1][4],{x:x*.95,z:z*.95})
  let n=0;while(!m.owner&&n++<240)m.update(1/60,[0,0],false,0);assert(m.owner,'taken on the line at '+x+' '+z)
 }
}
