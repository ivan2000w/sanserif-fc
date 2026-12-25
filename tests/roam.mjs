// The kick-off has to be kicked, and goalkeepers play outside their area too.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Match} from '../src/match.js'
import {SharedMatch,input,commands} from '../src/multiplayer.js'
import {Duo,devices} from '../src/duo.js'
import {hands} from '../src/roam.js'
const squad=JSON.parse(readFileSync(new URL('../src/roster.json',import.meta.url))),dt=1/90,{hypot,abs}=Math
let seed=7;Math.random=()=>(seed=seed*16807%2147483647)/2147483647
const make=(o={})=>new Match(squad,{seconds:900,skill:1,fouls:0,offside:0,...o},()=>{})
const far=(a,b)=>hypot(a.x-b.x,a.z-b.z)
{
 // Running does not start the match, a pass does.
 const m=make(),p=m.owner,d=m.dir(0)
 for(let i=0;i<200;i++)m.update(dt,[d,0],true,false)
 assert(m.wait&&m.elapsed===0&&abs(m.b.x)<.01&&abs(m.b.z)<.01,'the ball stays on the spot')
 assert(m.teams[1].every(q=>far(q,m.b)>=9.15));assert(m.p.every(q=>q===p||q.x*m.dir(q.side)<=0),'everyone in their own half')
 m.action('Skill',[0,0]);assert(!p.skill&&m.wait)
 m.action('Space',[0,0],.4);assert(!m.wait&&!m.owner&&m.travel.fresh)
 // Whoever kicked off cannot take the ball again before anybody else.
 m.travel.target=null;for(const q of m.p)if(q!==p){q.x=-d*30;q.block=9}
 Object.assign(m.b,{x:p.x+.4,z:p.z,vx:0,vz:0,vy:0});m.travel.age=1
 for(let i=0;i<60;i++){m.b.x=p.x+.4;m.b.z=p.z;m.ball(dt)}
 assert.equal(m.owner,null)
 m.travel.fresh=false;m.ball(dt);assert.equal(m.owner,p)
}
{
 // Shooting straight from the kick-off is allowed.
 const m=make();m.action('KeyX',[0,0],.9);assert.equal(m.travel.kind,'shot')
}
{
 // The visitors take a moment, then pass.
 const m=make();m.start(1);const p=m.owner;assert.equal(p.side,1)
 let t=0;while(m.owner===p&&t<3){m.update(dt,[1,0],false,false);t+=dt}
 assert(t>.7&&t<1.2);assert.equal(m.travel.kind,'pass');assert(m.travel.target!==p)
 while(!m.owner&&t<6){m.update(dt,[0,0],false,false);t+=dt}
 assert(m.owner&&m.owner!==p)
}
{
 // Online: the same, and nobody waits for ever.
 const m=new SharedMatch(squad,{seconds:900,skill:1,fouls:0},()=>{},[0,1]),p=m.owner
 m.humans[0].move=[1,0];for(let i=0;i<90;i++)m.onlineUpdate(dt);assert(m.wait&&m.owner===p)
 m.humans[0].move=[0,0];for(let i=0;i<1100;i++)m.onlineUpdate(dt);assert(!m.wait&&m.elapsed>0)
}
// The visitors far away, our goalkeeper with the ball.
function held(o){
 const m=make(o),d=m.dir(0),k=m.teams[0][0]
 m.action('Space',[0,0],.4);for(const q of m.teams[1]){q.x=d*(10+q.slot*3);q.z=-20;q.vx=q.vz=0}
 Object.assign(k,{x:-d*48,z:0});Object.assign(m.b,{x:k.x+d*.4,z:0,y:.3});m.last=m.teams[1][9];m.travel={kind:'shot',p:m.last,age:.5}
 m.claim(k);m.follow();return {m,d,k}
}
{
 const {m,d,k}=held();assert(k.grip&&m.active===k)
 // He walks with it, puts it down at the edge of the area and goes on.
 let dropped=null
 for(let i=0;i<900&&k.x*d<-20;i++){m.update(dt,[d,0],false,false);if(!dropped&&!k.grip)dropped={x:k.x*d}
  if(m.owner!==k)break
  if(k.grip)assert(hands(m,k),'hands only inside');if(dropped)assert(far(m.b,k)<1.7)}
 assert(m.owner===k&&k.x*d>=-20,'walked out of the area');assert(dropped.x<-35.4&&dropped.x>-37.5)
 // Out there an opponent can take the ball.
 const r=m.teams[1][9];Object.assign(r,{x:m.b.x+d*.5,z:m.b.z});m.guard=0
 for(let i=0;i<200&&m.owner===k;i++){r.x=m.b.x+d*.4;r.z=m.b.z;r.block=0;m.guard=0;m.update(dt,[0,0],false,false)}
 assert(m.owner!==k)
}
{
 // Left alone he gives it away by himself, held no longer than eight seconds.
 const run=move=>{const {m,k}=held();let t=0;while(m.owner===k&&k.grip&&t<12){m.update(dt,move,false,false);t+=dt}return t}
 assert(run([0,0])<4);const t=run([0,.05]);assert(t>6&&t<8,'held for '+t)
}
{
 // The dribble button puts it down. From then on nobody has to back off.
 const {m,k}=held();m.action('Skill',[0,0]);assert(!k.grip);let low=9
 for(let i=0;i<60;i++){m.update(dt,[0,0],false,false);low=Math.min(low,m.b.y)}
 assert(low<.25&&m.owner===k&&far(m.b,k)<1.2)
 // He may not pick up what a team-mate plays back to him.
 const q=m.teams[0][3];q.x=k.x+m.dir(0)*8;q.z=0;m.claim(q);m.follow();m.fire('pass',k);for(let i=0;i<200&&m.owner!==k;i++)m.update(dt,[0,0],false,false)
 assert(m.owner===k&&!k.grip,'back-pass at the feet')
}
{
 // A ball he has parried, or one that comes off a defender, is his to pick up.
 for(const by of [0,4]){
  const {m,d,k}=held();m.owner=null;m.last=m.teams[0][by];m.travel={kind:by?'loose':'parry',p:m.last,age:.5};Object.assign(m.b,{x:k.x+d*.4,z:0});m.claim(k);assert(k.grip)
 }
}
{
 // No hands outside the area.
 const m=make(),d=m.dir(0),k=m.teams[0][0];m.action('Space',[0,0],.4)
 Object.assign(k,{x:-d*30,z:0});Object.assign(m.b,{x:-d*29.7,z:0});m.last=m.teams[1][9];m.travel={kind:'pass',p:m.last,age:.6}
 m.claim(k);assert(!k.grip)
}
{
 // The button brings the goalkeeper out, and letting go sends him home.
 const go=press=>{const m=make(),d=m.dir(0),k=m.teams[0][0],o=m.teams[1][9];m.action('Space',[0,0],.4)
  for(const q of m.p)if(q!==k&&q!==o){q.x=d*(20+q.slot);q.z=q.side?25:-25}
  Object.assign(o,{x:-d*18,z:14});m.claim(o);m.follow();Object.assign(k,{x:-d*50.5,z:1})
  m.bot=(b=>function(p,...r){if(p!==o)b.call(this,p,...r)})(m.bot);m.manual=99
  for(let i=0;i<120&&m.owner===o;i++)m.update(dt,[0,0],false,press)
  const out=52.5+k.x*d;for(let i=0;i<360;i++){m.claim(o);m.update(dt,[0,0],false,0)}
  return [out,52.5+k.x*d]}
 const [idle]=go(0),[out,back]=go(4)
 assert(out>idle+5,'out '+out+', without '+idle);assert(back<out-4)
}
{
 // The same button for friends and on each half of a keyboard.
 assert.deepEqual([input([0,0,0,5,-1,.5]).press,input([0,0,0,5,-1,.5]).out],[true,true]);assert.equal(input([0,0,0,1,-1,.5]).out,false)
 const m=new SharedMatch(squad,{seconds:900,skill:1,fouls:0},()=>{},[0,1]),d=new Duo(devices([],false))
 d.key(m,'KeyU',true);d.step(m);assert(m.humans[1].out&&!m.humans[0].out)
 m.control(0,'Space',[0,0],.4);m.onlineUpdate(dt);assert.deepEqual(m.out,[false,true])
}
{
 // Whole matches keep going, with every goalkeeper inside the rules.
 let back=0
 for(let g=0;g<6;g++){const m=make({seconds:120,offside:1});let n=0,idle=0,x=0
  while(!m.over&&n++<60000){if(m.interval)m.second();if(m.wait)m.action('Space',[0,0],.4);m.update(dt,[0,0],false,false)
   const o=m.owner;if(o?.grip)assert(o.slot===0&&abs(o.x)>35,'hands inside only')
   if(o&&!o.slot&&!o.grip&&!m.dead)back++
   idle=abs(m.b.x-x)<1e-6?idle+1:0;x=m.b.x;assert(idle<1200,'nobody plays the ball')}
  assert(m.over)}
 console.log('keepers had the ball at their feet for '+(back*dt).toFixed(1)+' s in 6 matches')
}
console.log('Verified kick-off, roaming goalkeepers, no hands outside the area and the button that brings them out.')
