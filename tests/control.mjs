// The first touch follows the stick, and shoulder duels have a fair winner.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Match} from '../src/match.js'
import {packet,receive as receivePacket} from '../src/multiplayer.js'
import {alongside} from '../src/shoulder.js'
const squad=JSON.parse(readFileSync(new URL('../src/roster.json',import.meta.url))),dt=1/90,{hypot,abs}=Math
let seed=21;Math.random=()=>(seed=seed*16807%2147483647)/2147483647
const make=(opts={})=>{const m=new Match(squad,{seconds:600,skill:1,fouls:0,offside:0,...opts},()=>{});m.wait=false;m.elapsed=5
 for(const p of m.p){p.x=-m.dir(0)*(30+p.slot);p.z=p.side?33:-33;p.vx=p.vz=0}
 return m}

// A pass along the ground, taken with the stick held `stick`
function receive(stick,run=false,press=false,speed=15){
 const m=make(),d=m.dir(0),p=m.teams[0][9];Object.assign(p,{x:0,z:0,ang:-d*Math.PI/2});m.active=p;m.owner=null;m.last=m.teams[0][6]
 Object.assign(m.b,{x:-d*6,z:0,y:.2,vx:d*speed,vz:0,vy:0});m.travel={kind:'pass',p:m.last,age:.5,target:p}
 let i=0;while(!m.owner&&i++<90)m.update(dt,stick,run,press)
 assert.equal(m.owner,p);let out=0,jump=0,at=[m.b.x,m.b.z]
 for(i=0;i<70;i++){m.update(dt,stick,run,press);jump=Math.max(jump,hypot(m.b.x-at[0],m.b.z-at[1]));at=[m.b.x,m.b.z];if(i>=16)out=Math.max(out,hypot(m.b.x-p.x,m.b.z-p.z))}
 return {m,p,out,jump,z:p.z,ball:m.b.z}
}
{const left=receive([0,1]),right=receive([0,-1]),still=receive([0,0]);console.log('out',left.out,right.out,still.out,receive([0,1],true).out,receive([0,1],false,2).out,'jumps',left.jump,right.jump,still.jump)
 assert(left.z>1.2&&right.z<-1.2&&abs(still.z)<.6);assert(left.out>still.out+.25,'played ahead of him')
 assert(receive([0,1],true).out>left.out,'further with sprint');assert(receive([0,1],false,2).out<left.out,'dead when shielding')
 // The ball rolls there, it never jumps.
 for(const q of [left,right,still,receive([-1,0],true)])assert(q.jump<.36,'step '+q.jump)
 assert(!receive([0,1]).p.out,'over after a moment')}

// Running level with the player on the ball
function duel({push=[0,0],hold=[0,0],strong=false,ahead=0,n=500}={}){
 let won=0,ended=0,time=0
 for(let g=0;g<n;g++){
  const m=make({loose:0}),d=m.dir(1),o=m.teams[1][9],q=m.teams[0][4]
  Object.assign(o,{x:-d*20,z:0,vx:d*7.5,vz:0,ang:d*Math.PI/2});m.claim(o);m.guard=0;m.active=q
  Object.assign(q,{x:-d*20+d*ahead,z:.66,vx:d*7.5,vz:0,ang:d*Math.PI/2,block:0});m.follow()
  if(strong)m.gifts=Object.assign([...m.gifts||[]],{[q.id]:['roc','roc']})
  assert(alongside(m,q));m.aimed=[push[0]*d,push[1]];m.duel=null
  for(let i=0;i<270&&m.owner===o&&q.block<.3;i++){m.time+=dt
   // Only the duel itself: both keep running level.
   shoulders(m,dt);time+=dt;if(m.owner===o){o.vx=q.vx=d*7.5;o.vz=q.vz=0;m.follow(dt)}}
  if(m.owner===q)won++;else if(q.block>=.3)ended++
 }
 return {won:won/n,ended:ended/n,time:time/n}
}
import {shoulders} from '../src/shoulder.js'
{const calm=duel(),pushing=duel({push:[.5,-1]}),ahead=duel({ahead:.5}),behind=duel({ahead:-.4})
 console.log('ball won in a shoulder duel: '+Object.entries({calm,pushing,ahead,behind}).map(([k,v])=>k+' '+v.won.toFixed(2)+' in '+v.time.toFixed(2)+' s').join(', '))
 assert(pushing.won>calm.won+.1);assert(ahead.won>behind.won+.2);assert(pushing.won<.97&&calm.won>.05);assert(calm.time>.2&&calm.time<1.5)}
{const m=make(),o=m.teams[1][9],q=m.teams[0][4],d=m.dir(1);Object.assign(o,{x:0,z:0,vx:d*7,vz:0});m.claim(o)
 Object.assign(q,{x:-d*1,z:.1,vx:d*7,vz:0});assert.equal(alongside(m,q),null,'from behind it is a tackle')
 Object.assign(q,{x:0,z:.7,vx:-d*7});assert.equal(alongside(m,q),null,'from the front too')
 q.vx=d*7;assert(alongside(m,q));o.shield=true;assert.equal(alongside(m,q),null)}
// Guests see the same duel, and nothing but a duel
{const host=make(),guest=make();for(const m of [host,guest])m.humans=[{side:0,p:m.p[9],move:[0,0]}]
 host.teams[0][4].lean={side:-1,k:.62};const data=JSON.parse(JSON.stringify(packet(host)))
 assert(receivePacket(guest,data,0)!==false);assert.deepEqual(guest.teams[0][4].lean,{side:-1,k:.62})
 receivePacket(guest,{...data,le:[[4,3,.5]]},0);assert.equal(guest.teams[0][4].lean.side,-1,'a wrong one is refused')
 delete host.teams[0][4].lean;receivePacket(guest,JSON.parse(JSON.stringify(packet(host))),0);assert.equal(guest.teams[0][4].lean,undefined)}
console.log('control ok')
