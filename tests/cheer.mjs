// Picking a celebration while the scorer runs free.
import assert from 'node:assert/strict'
import {Match} from '../src/match.js'
import {SharedMatch,packet,receive,input,commands} from '../src/multiplayer.js'
import {readFileSync} from 'node:fs'
import {goalDelay,styleFor,real} from '../src/celebrations.js'
import {pages,cheerFor,pickCheer,freeRun,deaf} from '../src/cheer.js'
import {Replay} from '../src/replay.js'

const roster=JSON.parse(readFileSync(new URL('../src/roster.json',import.meta.url)))
const opts={seconds:120,skill:.74,zoom:1,weather:0}
const solo=(picks=true)=>{const m=new Match(roster,{...opts},()=>{});m.picks=picks;return m}
function score(m,side=0){
 const p=m.teams[side][10],d=m.dir(side)
 Object.assign(p,{x:d*44,z:3,vx:d*6,vz:0});m.last=p;m.owner=null;m.b.x=d*53
 m.stop('But',1-side,0,0,'goal');return p
}
const run=(m,s,stick=[0,0])=>{for(let i=0;i<s*60;i++)m.update(1/60,stick,false,false)}

// Every page has four different ones, all of them real.
assert.equal(new Set(pages.flat()).size,16)
assert(pages.flat().every(k=>real.includes(k)))
assert.equal(cheerFor('Space',0),pages[0][0]);assert.equal(cheerFor('Skill',0),undefined)

{ // One press, and that one starts at once. The button of the shot does not count.
 const m=solo(),p=score(m),usual=styleFor(m,p)
 assert(m.cheer.on)
 run(m,.2);assert.equal(pickCheer(m,6),false)
 run(m,.6);assert.equal(m.delay,goalDelay)
 assert(pickCheer(m,6));assert.equal(pickCheer(m,7),false)
 assert.equal(styleFor(m,p),6)
 const at=[p.x,p.z];run(m,.5);assert(m.delay<goalDelay-.4);assert.deepEqual([p.x,p.z],at)
 run(m,goalDelay);assert.equal(m.cheer,null);assert.equal(m.delay,0);assert.equal(styleFor(m,p),usual)
}
{ // No press: the usual one follows by itself. The stick steers the scorer.
 const m=solo(),p=score(m),usual=styleFor(m,p),from=p.x,d=m.dir(0)
 run(m,1.6,[-d,0]);assert((p.x-from)*d<-3,'the stick steers the run')
 run(m,freeRun-1.4);assert(!m.cheer.on);assert.equal(styleFor(m,p),usual)
}
for(const stick of [[1,0],[-1,0],[0,1],[0,-1],[0,0]]){ // Never through the net or the hoardings.
 const m=solo(),p=score(m);run(m,freeRun-.1,stick)
 assert(Math.abs(p.x)<51.6&&Math.abs(p.z)<28,'stays on the pitch '+[p.x,p.z])
}
{ // Goals of the computer, and matches without anybody to choose, go as before.
 const m=solo();score(m,1);assert.equal(m.cheer,null)
 const bots=solo(false);score(bots);assert.equal(bots.cheer,null)
}
{ // The replay shows the goal where it was scored, not where the run ended.
 const m=solo(),r=new Replay()
 for(let i=0;i<20;i++){m.wait=false;m.elapsed+=.03;r.record(m)}
 const p=score(m),i=m.p.indexOf(p),x=p.x;r.record(m)
 run(m,1);r.record(m);assert(Math.abs(p.x-x)+Math.abs(p.z-3)>2)
 pickCheer(m,8);m.delay=.1;assert(r.ready(m));r.start(m)
 assert.equal(r.frames.at(-1).p[i][0],x)
 let seen=null,n=0
 while(r.playing&&n++<900)r.step(m,1/30,s=>{if(s.restart)seen=[styleFor(s,p),s.cheer.on,s.cheer.ran]})
 assert.deepEqual(seen,[8,false,0])
}
{ // Friends: only the side that scored picks, and guests see the same.
 const make=()=>{const m=new SharedMatch(roster,{...opts},()=>{},[0,1]);m.picks=true;return m}
 const host=make(),guest=make(),p=score(host,1)
 for(let i=0;i<50;i++)host.onlineUpdate(1/60)
 const early=JSON.parse(JSON.stringify(packet(host)))
 assert(receive(guest,early,1));assert(guest.cheer.on);assert.equal(guest.cheer.p.id,p.id)
 assert.equal(receive(guest,{...early,ch:[0,1,2,1]},1),undefined)
 const press=style=>input([0,0,0,0,commands.indexOf('Cheer'),.5,style,0,0])
 assert.equal(press(2),undefined);assert.equal(press(18).mod,18);assert.equal(input([0,0,0,0,0,.5,18,0,0]),undefined)
 host.control(0,'Cheer',[0,0],.5,18);assert(host.cheer.on,'the other side has no say')
 host.control(1,'Cheer',[0,0],.5,18);assert(!host.cheer.on)
 assert(receive(guest,JSON.parse(JSON.stringify(packet(host))),1))
 assert.equal(styleFor(guest,guest.cheer.p),18)
 host.humans[1].away=true;score(host,1);assert.equal(host.cheer,null)
}
console.log('Celebration picks: passed')
