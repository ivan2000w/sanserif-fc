// Bodies on the ground: nobody lies inside somebody else.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Match} from '../src/match.js'
import {begin,SLIDE,TRIP,STUMBLE} from '../src/acts.js'
import {gap,jostle,lying,makeRoom,trunk} from '../src/bodies.js'
import {whistle} from '../src/fouls.js'
const squad=JSON.parse(readFileSync(new URL('../src/roster.json',import.meta.url))),dt=1/90,{hypot,PI}=Math
const make=()=>{const m=new Match(squad,{seconds:600,skill:1,loose:0,fouls:0},()=>{});for(const p of m.p){p.x=-45+p.slot*2;p.z=p.side?-30:-26};m.wait=false;m.bot=()=>{};m.relieve=()=>false;return m}

// A fallen body has a length, a standing one has not
{const p={x:0,z:0,ang:0};assert(!lying(p));assert.deepEqual(trunk(p),[0,0,0,0])
 begin(p,TRIP,1,1);assert(!lying(p),'still on the way down');p.act.t=.5;assert(lying(p));p.act.t=9;assert(lying(p),'fouled players stay down')
 begin(p,SLIDE,1);p.act.t=.5;assert(lying(p));p.act.t=1.1;assert(!lying(p),'back up')}

// A foul from every side: apart soon after, without a jump
let worst=0
for(let i=0;i<24;i++)for(const speed of [0,5]){
 const m=make(),a=m.teams[0][9],o=m.teams[1][5],r=i/24*2*PI
 m.claim(o);m.active=a;Object.assign(o,{x:0,z:0,ang:0,vx:0,vz:speed});Object.assign(a,{x:-1.1*Math.sin(r),z:-1.1*Math.cos(r),ang:r,slide:.5});begin(a,SLIDE,i%2?1:-1);a.act.t=.12
 m.called={p:a,o,kind:'slide',back:false};whistle(m);assert(m.delay>0)
 for(let n=0;n<.8/dt;n++){
  const was=[a,o].map(p=>[p.x,p.z]);m.update(dt,[0,0])
  ;[a,o].forEach((p,k)=>worst=Math.max(worst,hypot(p.x-was[k][0],p.z-was[k][1])))
 }
 {const [x,z,X,Z]=trunk(o),k=Math.max(0,Math.min(1,((m.b.x-x)*(X-x)+(m.b.z-z)*(Z-z))/((X-x)**2+(Z-z)**2)));assert(hypot(m.b.x-x-(X-x)*k,m.b.z-z-(Z-z)*k)>.55,'the ball lies free')}
 assert(gap(a,o)>.6,`from ${i*15} degrees at ${speed} m/s: ${gap(a,o)}`)
}
assert(worst<.15,'nobody jumps: '+worst)

// Players standing apart are left alone, and nobody leaves the pitch
{const m=make(),[a,b]=[m.p[3],m.p[14]];Object.assign(a,{x:52,z:33.9,ang:0});Object.assign(b,{x:52.2,z:33.8,ang:0});begin(b,TRIP,1,1);b.act.t=1
 const far=m.p[7],at=[far.x,far.z];for(let i=0;i<60;i++)makeRoom(m,dt)
 assert.deepEqual([far.x,far.z],at);for(const p of [a,b])assert(p.x<=52.38&&p.z<=33.94)}

// Running into somebody: no speed is made up, nobody ends up inside the other,
// a walk past costs nothing and only a hard knock makes a player stumble.
for(const fast of [2,8.5]){
 const m=make(),[a,b]=[m.teams[0][7],m.teams[1][6]];m.owner=null
 Object.assign(a,{x:0,z:0,ang:PI/2,vx:fast,vz:0});Object.assign(b,{x:.8,z:.1,ang:-PI/2,vx:0,vz:0})
 let least=9,step=0
 for(let i=0;i<90;i++){
  a.x+=a.vx*dt;b.x+=b.vx*dt;a.z+=a.vz*dt;b.z+=b.vz*dt
  const at=[a.x,b.x];jostle(m,dt);least=Math.min(least,hypot(a.x-b.x,a.z-b.z));step=Math.max(step,Math.abs(a.x-at[0]),Math.abs(b.x-at[1]))
 }
 assert(b.vx>fast*.35&&b.vx<fast*.7&&a.vx>0&&a.vx<fast*.6,'speed is shared: '+a.vx+' '+b.vx)
 assert(Math.abs(a.vx+b.vx-fast)<1e-6,'and none is made up');assert(least>.45,'bodies stay apart: '+least);assert(step<.05)
 assert.equal([a,b].some(p=>p.act?.k===STUMBLE),fast>5)
}
// The player on the ball stands firmer, and more so while shielding it.
{const push=setup=>{const m=make(),[a,b]=[m.teams[0][7],m.teams[1][6]];m.owner=null;Object.assign(a,{x:0,z:0,ang:0,vx:4,vz:0});Object.assign(b,{x:.5,z:0,ang:0,vx:0,vz:0});setup(m,b);jostle(m,dt);return b.vx}
 const free=push(()=>{}),own=push((m,b)=>{m.owner=b}),held=push((m,b)=>{m.owner=b;b.shield=true})
 assert(free>own&&own>held&&held>0)}
// A defender who catches a runner up from behind gets level and leans on him,
// most of the time; the rest of the time he puts in a foot.
{let level=0,feet=0;const n=40
 for(let i=0;i<n;i++){
  const m=make(),bot=Match.prototype.bot,o=m.teams[0][9],q=m.teams[1][4],d=m.dir(0)
  Object.assign(o,{x:-20*d,z:0,vx:6*d,vz:0,ang:d*PI/2});Object.assign(q,{x:-21.6*d,z:i%2?1.1:-1.1,vx:7*d,vz:0,ang:d*PI/2});m.claim(o);m.follow();m.guard=0
  m.bot=(p,t)=>p===q?bot.call(m,p,t):0
  let near=9,held=0
  for(let t=0;t<1.6&&m.owner===o;t+=dt){m.update(dt,[d*.8,0]);if(q.lean){held+=dt;near=Math.min(near,hypot(q.x-o.x,q.z-o.z))}if(q.act)break}
  if(held>.15&&near<.85)level++;else if(q.act)feet++
 }
 console.log('caught up from behind: '+level+' of '+n+' shoulder to shoulder, '+feet+' with the foot')
 assert(level>n*.4,'gets level')}
console.log('Bodies passed')
