// Goals kept for a video: right names and score, and the match stays untouched.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Match} from '../src/match.js'
import {Replay} from '../src/replay.js'
import {keep,slug} from '../src/reel.js'

const squad=JSON.parse(readFileSync(new URL('../src/roster.json',import.meta.url)))
const m=new Match(squad,{seconds:90,skill:1,fouls:0},()=>{}),r=new Replay(),d=m.dir(0),p=m.teams[0][10]
m.wait=false;m.claim(p);p.x=44*d;p.z=0;m.follow();for(const q of m.teams[1])Object.assign(q,{x:-30*d,z:20})
for(let i=0;i<20;i++){r.record(m);m.update(1/90,[d,0],false,false)}
Object.assign(m.b,{x:51*d,y:.5,z:0,vx:30*d,vy:0,vz:0});m.owner=null;m.last=p;m.travel={kind:'shot',p,age:0}
for(let i=0;i<900&&!r.ready(m);i++){m.update(1/90,[0,0],false,false);r.record(m)}
assert(r.ready(m));r.start(m)
const c=keep(m,r.frames.slice())
assert.equal(c.name,p.name);assert.equal(c.side,0);assert(!c.ownGoal);assert.deepEqual(c.score,[1,0]);assert(c.frames.length>8)
r.stop();assert(c.frames.length>8,'the clip has its own list')

// Later in the match, after a change of player and the other end.
m.teams[0][10].id=30;m.half=2;m.start(0)
const state=()=>JSON.stringify([m.b,m.p.map(q=>[q.x,q.z,q.ang,q.id,q.act])]),before=state()
const again=new Replay();again.load(c,true);let n=0,goal=false
while(again.playing&&n++<2000){again.step(m,1/30,s=>{assert.equal(s.delay>0,again.scored)});goal||=again.scored}
assert(goal&&n<400);assert.equal(state(),before)
let held;again.hold(m,()=>held=m.b.x);assert(Math.abs(held)>52);assert.equal(state(),before)
assert.equal(slug('Père Noël 9'),'pere-noel-9');assert.equal(slug('…'),'sanserif')
console.log('reel ok')
