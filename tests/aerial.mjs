// Balls in the air: who goes for them, who wins, and what timing is worth.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Match} from '../src/match.js'
import {breathe,spent} from '../src/wind.js'
import {drop,jumpFor,claims} from '../src/aerial.js'
const squad=JSON.parse(readFileSync(new URL('../src/roster.json',import.meta.url))),dt=1/90,{abs,hypot}=Math
let seed=11;Math.random=()=>(seed=seed*16807%2147483647)/2147483647
// Where the ball comes down matches where it really goes
{const b={x:0,z:0,y:.2,vx:16,vz:3,vy:8},at=drop(b,2);let t=0
 for(;b.vy>0||b.y>2;t+=dt){b.x+=b.vx*dt;b.z+=b.vz*dt;b.y+=b.vy*dt;b.vy-=9.81*dt;const k=Math.exp(-dt*.08);b.vx*=k;b.vz*=k}
 assert(abs(at.t-t)<.03&&hypot(at.x-b.x,at.z-b.z)<.4);assert.equal(drop({x:0,z:0,y:.2,vx:9,vz:0,vy:3},2),null)}
// A cross from the wing by side 1 at a team-mate marked by the player under control.
// `press` is the time before the ball arrives, null for not at all.
function cross(press,stick=[0,0]){
 const m=new Match(squad,{seconds:900,skill:1,fouls:0,offside:0},()=>{}),d=m.dir(1),w=m.teams[1][7],t=m.teams[1][10],a=m.teams[0][2]
 m.wait=false;for(const p of m.p){p.vx=p.vz=0;if(p.slot){p.x=-d*(5+p.slot*2);p.z=p.side?22:-22}}
 Object.assign(w,{x:d*40,z:27});Object.assign(t,{x:d*41,z:1});Object.assign(a,{x:d*41.7,z:1});m.active=a;m.manual=9
 Object.assign(m.teams[0][0],{x:d*51.4,z:0})
 m.claim(w);m.follow();m.opts.loose=0;t.volley={until:m.elapsed+2.6,move:[0,0]};m.fire('pass',t,[0,0],2,.5)
 let up=false,shots=m.stats[1].shots
 for(let i=0;i<260&&!m.delay;i++){
  const at=m.owner?null:drop(m.b,1.95)
  if(press!==null&&!up&&at&&at.t<=press)up=jumpFor(m,a,stick)
  // The player under control runs to the spot.
  const go=at?[at.x-d*-.2-a.x,at.z-a.z]:[0,0],l=hypot(...go);m.active=a
  m.update(dt,l>.25?[go[0]/l*min(1,l),go[1]/l*min(1,l)]:[0,0],l>1,false)
  if(m.stats[1].shots>shots)return {won:false}
  if(m.last===a||m.owner===a)return {won:true,m,d}
  if(m.owner)return {won:false}
 }
 return {won:false}
}
const {min}=Math,rate=(press,n=150)=>{let w=0;for(let i=0;i<n;i++)if(cross(press).won)w++;return w/n}
const none=rate(null),well=rate(.32)
console.log('headers won: no press '+none.toFixed(2)+', well timed '+well.toFixed(2))
assert(well>none+.15);assert(well<.98);assert(none>.02)
// The keeper comes for a ball into his small area and leaves a far one
{const m=new Match(squad,{seconds:900,skill:1,fouls:0},()=>{}),d=m.dir(1),k=m.teams[0][0];m.wait=false;m.owner=null;m.last=m.teams[1][7]
 Object.assign(k,{x:d*51,z:0});m.travel={kind:'pass',p:m.last,age:.5,target:m.teams[1][10],land:{x:0,z:0}}
 let near=0,far=0;for(let i=0;i<200;i++){m.travel={...m.travel};Object.assign(m.b,{x:d*48,z:11,vx:0,vz:-11,vy:3,y:3});if(claims(m,k))near++;m.travel={...m.travel};m.b.x=d*39;if(claims(m,k))far++}
 assert(near>60,'near '+near);assert.equal(far,0)}
// Breath: about eight seconds of sprint, then slower; back after a rest
{const p={vx:9.25,vz:0};let t=0;for(;p.wind!==0&&t<30;t+=dt)breathe(p,dt);assert(t>6&&t<10,'sprint of '+t)
 assert(spent(p,9.25)<8.6&&spent(p,9.25)>7.6);assert.equal(spent(p,7.2),7.2);p.vx=2;for(let i=0;i<900;i++)breathe(p,dt);assert.equal(spent(p,9.25),9.25)}
console.log('aerial ok')
