// The crowd follows the match: each set of supporters for its own side.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Match} from '../src/match.js'
import {feelings,shooting} from '../src/mood.js'
const squad=JSON.parse(readFileSync(new URL('../src/roster.json',import.meta.url))),dt=1/60
const make=()=>{const m=new Match(squad,{seconds:600,skill:1},()=>{});m.owner=null;m.delay=0;m.free=m.corner=null;m.last=m.p.find(p=>!p.side);return m}
const watch=(feel,m,seconds,goal=false)=>{let f;for(let t=0;t<seconds;t+=dt)f=feel(m,m.b,dt,goal);return f}
const ball=(m,x,z,vx,vz=0)=>Object.assign(m.b,{x,z,y:.2,vx,vz,vy:0})
const attack=m=>m.dir(0)

// A shot is on when the ball flies at a goal, whoever took it
{const m=make(),d=attack(m)
 ball(m,d*35,0,d*24);assert.equal(shooting(m,m.b),0)
 ball(m,-d*35,0,-d*24);assert.equal(shooting(m,m.b),1)
 ball(m,d*35,0,d*24,24);assert.equal(shooting(m,m.b),-1,'far wide')
 ball(m,d*35,0,-d*24);assert.equal(shooting(m,m.b),-1,'away from the goal')
 ball(m,0,0,d*24);assert.equal(shooting(m,m.b),-1,'from the halfway line')}

// Quiet play leaves everyone seated; a chance lifts the attackers' fans, who applaud a near miss and sit again
{const m=make(),feel=feelings(),d=attack(m)
 ball(m,0,0,0);let f=watch(feel,m,2);assert(f.up[0]<.02&&f.up[1]<.02)
 ball(m,d*36,0,d*24);f=watch(feel,m,.5);assert(f.up[0]>.7,'home fans rise');assert(f.up[1]<.1&&f.low[1]>.4,'visitors hold their breath')
 ball(m,d*54,6,0);f=watch(feel,m,.5);assert(f.up[0]>.6&&f.clap[0]>.8,'applause')
 m.b.x=0;f=watch(feel,m,8);assert(f.up[0]<.05&&f.clap[0]<.05,'seated again')}

// Only the scoring side jumps for joy
for(const side of [0,1]){const m=make(),feel=feelings()
 ball(m,m.dir(side)*53,0,0);const f=watch(feel,m,1.5,true)
 assert(f.joy[side]>.95&&f.joy[1-side]<.01);assert(f.low[1-side]>.9&&f.up[1-side]<.05)}

// Full time and penalty shoot-outs
{const m=make();m.over=true;m.stats[1].goals=1;let f=watch(feelings(),m,1);assert(f.joy[1]>.9&&f.joy[0]<.01)
 m.stats[0].goals=1;f=watch(feelings(),m,1);assert(f.joy[0]<.01&&f.clap[0]>.9&&f.clap[1]>.9)
 m.over=false;m.pk={turn:1,stage:'result',win:false};f=watch(feelings(),m,1);assert(f.joy[0]>.9&&f.joy[1]<.01,'our keeper saved it')}

// Over whole matches most of the crowd sits most of the time, but it does get up
{let up=0,n=0,rose=0
 for(let k=0;k<4;k++){const m=new Match(squad,{seconds:90,skill:1},()=>{}),feel=feelings();m.wait=false
  for(let t=0;t<90&&!m.over;t+=dt){if(m.interval)m.nextHalf?.();m.wait=false;m.update(dt,[0,0]);const goal=m.delay>0&&m.restart?.type==='goal',f=feel(m,m.b,dt,goal);n++;up+=f.up[0]>.5;rose=Math.max(rose,f.up[0],f.up[1])
   for(const key of ['joy','up','clap','low'])for(const v of f[key])assert(v>=0&&v<=1.0001)}}
 console.log('home fans up '+(100*up/n).toFixed(1)+'% of the time, highest '+rose.toFixed(2));assert(up/n<.35)}
console.log('mood ok')
