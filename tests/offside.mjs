// Offside: where the line is, who is judged, what follows, the proof replay.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {SharedMatch,packet,receive} from '../src/multiplayer.js'
import {Match} from '../src/match.js'
import {Replay} from '../src/replay.js'
import {limit,judgePass,touched,flag,verdictText,hold,beyond,margin,offsideDelay,onlineDelay} from '../src/offside.js'

const squad=JSON.parse(readFileSync(new URL('../src/roster.json',import.meta.url)))
// Everyone far back, the ball at the feet of our number ten.
const make=(opts={},C=Match)=>{
 const m=new C(squad,{seconds:180,skill:.8,fouls:0,loose:0,...opts},()=>{},C===SharedMatch?[0,1]:undefined),d=m.dir(0)
 m.wait=false;m.time=9;m.restartName=null
 for(const p of m.p){p.x=(p.side?20:-20)*d;p.z=p.slot*3-15}
 m.teams[1][0].x=50*d
 const [a,q]=[m.teams[0][10],m.teams[0][9]]
 a.x=5*d;a.z=0;m.claim(a);m.follow?.()
 return {m,d,a,q}
}

// The line: second last opponent, the ball, or the halfway line
{const {m,d,a}=make();assert.equal(limit(m,0).at,20);assert.equal(limit(m,0).mark,'player')
 // A goalkeeper up the pitch leaves two defenders to count.
 m.teams[1][0].x=0;m.teams[1][3].x=30*d;assert.equal(limit(m,0).at,20)
 m.teams[1][0].x=50*d;assert.equal(limit(m,0).by,m.teams[1][3]);assert.equal(limit(m,0).at,30)
 // Someone sent off doesn't keep anyone onside.
 m.teams[1][3].off=true;assert.equal(limit(m,0).at,20)
 assert.equal(limit(m,0,40*d).mark,'ball');assert.equal(limit(m,0,40*d).at,40)
 for(const p of m.teams[1])p.x=-10*d
 assert.deepEqual([limit(m,0,-5*d).at,limit(m,0,-5*d).mark],[0,'half'])}

// Who is judged as the ball is played
{const {m,d,a,q}=make(),seen=x=>{q.x=x*d;judgePass(m,a);return m.ahead?.map(s=>s.p)}
 assert.deepEqual(seen(21),[q]);assert.equal(seen(20+margin/2),undefined,'level is onside');assert.equal(seen(19),undefined)
 assert(beyond(m,Object.assign(q,{x:25*d})))
 judgePass(m,a,true);assert.equal(m.ahead,null,'throws, corners and goal kicks are free')
 m.opts.offside=0;judgePass(m,a);assert.equal(m.ahead,null);assert(!beyond(m,q))}

// Only the next touch of that player counts, from where they stood then
{const {m,d,a,q}=make();q.x=23*d;q.z=4;judgePass(m,a);touched(m,m.teams[1][4]);touched(m,q);assert(!m.flagged,'a touch by an opponent clears it')
 judgePass(m,a);q.x=19*d;touched(m,q);assert(m.flagged,'coming back does not help');flag(m)
 assert.equal(m.verdict.kind,'offside');assert.equal(m.verdict.side,1);assert.equal(m.owner,null)
 assert.equal(m.delay,offsideDelay);assert.equal(m.restart.type,'foul');assert.equal(m.restart.side,1)
 assert(Math.abs(m.restart.x-23*d)<.01&&Math.abs(m.restart.z-4)<.01)
 assert.equal(m.proof.p,q);assert.equal(m.proof.line,20*d)
 const text=verdictText(m.proof);assert.equal(text.who,q.name);assert.equal(text.gap,'3,00 m');assert.equal(text.than,m.proof.by.name)
 for(let i=0;i<90*6;i++)m.update(1/90,[0,0])
 assert(!m.delay);assert.equal(m.flagged,null)}

// A real pass, the whole way through: called when ahead, not when level
for(const [x,called] of [[27,true],[14,false]]){
 let n=0
 for(let k=0;k<12;k++){
  const {m,d,a,q}=make();q.x=x*d;q.z=1
  for(const p of m.teams[1])if(p.slot)p.z=p.slot*3+5
  m.fire('pass',q,[d,0],false,.5)
  for(let i=0;i<200&&!m.verdict&&m.owner!==q;i++)m.update(1/90,[0,0])
  if(m.verdict?.kind==='offside')n++
 }
 assert(called?n>8:n===0,`pass to ${x}: ${n} calls`)
}

// Teammates without the ball wait for the pass
{const {m,d,q}=make();m.support=null;assert(hold(m,q,40*d)*d<20);m.travel={target:q,p:m.owner};assert.equal(hold(m,q,40*d),40*d)}

// The replay stops at the pass with both lines, and leaves the match alone
{const {m,d,a,q}=make(),r=new Replay();q.x=24*d
 for(let i=0;i<60;i++){r.record(m);if(i===45)judgePass(m,a);m.elapsed+=1/30;q.x+=.05*d}
 touched(m,q);flag(m);m.delay=1;assert(r.challenged(m));r.prove(m);assert.equal(m.proof,null);assert(r.playing)
 const before=m.p.map(p=>[p.x,p.z]).join(),shots=[]
 for(let i=0;i<400&&r.playing;i++)r.step(m,1/30,v=>shots.push({...v.shot,at:q.x*d}))
 assert(!r.playing);assert.equal(m.p.map(p=>[p.x,p.z]).join(),before);assert.equal(m.verdict.kind,'offside')
 const end=shots.at(-1);assert.equal(end.view,'line');assert.equal(end.show,1);assert.equal(end.compare,1)
 assert.equal(end.x,20*d);assert(Math.abs(end.at-end.to*d)<.12,'the picture is the one that was judged')
 assert(shots[0].show===0)}

// A guest sees the call and the same proof
{const {m,d,a,q}=make({},SharedMatch),g=make({},SharedMatch).m;m.live=g.live=true
 q.x=22.5*d;judgePass(m,a);touched(m,q);flag(m);assert.equal(m.delay,onlineDelay)
 const send=()=>JSON.parse(JSON.stringify(packet(m)))
 assert(receive(g,send(),1));assert.equal(g.verdict.kind,'offside');assert.equal(g.proof.p.id,q.id);assert.equal(g.proof.line,20*d)
 assert.deepEqual(verdictText(g.proof),verdictText(m.proof))
 g.proof=null;assert(receive(g,send(),1));assert.equal(g.proof,null,'shown once')
 receive(g,{...send(),vr:[99,1,1,0,0,0,0]},1);assert.equal(g.proof,null)}
console.log('Offside passed')
