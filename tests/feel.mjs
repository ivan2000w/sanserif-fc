import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Match} from '../src/match.js'
import {SharedMatch,sides,packet,receive} from '../src/multiplayer.js'
import {looseBall,station,gait,jog,sprint,meet,ease,shotPick,keeperSpot,blocked,tempo,stroll,pokeLoose,firstTouch,chaser,reaction,beaten} from '../src/feel.js'
import {Coach,lessons,keyName,coversPlayer} from '../src/coach.js'
const squad=JSON.parse(readFileSync('./src/roster.json')),dt=1/90
const solo=(skill=1)=>new Match(squad,{seconds:900,skill,fouls:0},()=>{})
// An empty half around our player at the centre spot.
function stage(m,side=0){
 const d=m.dir(side)
 for(const q of m.p)Object.assign(q,{x:q.side===side?-45*d:45*d,z:q.slot*5-25,vx:0,vz:0,block:0})
 m.wait=false
 return d
}
{
 // A light push walks, a full one runs, whatever the direction.
 assert.equal(gait([1,0],false),jog);assert.equal(gait([.6,.8],true),sprint)
 assert(gait([.2,0],false)<jog*.6);assert.equal(gait([0,.7],false),jog)
 const go=push=>{const m=solo();stage(m);const p=m.teams[0][10];Object.assign(p,{x:0,z:0});m.claim(p);for(let i=0;i<90;i++)m.update(dt,[push,0]);return p.x}
 assert(go(.25)<go(1)*.7)
 // Turning round at a sprint takes longer than while jogging.
 const turn=v=>{const m=solo(),p=m.p[5];for(let i=0;i<90;i++)m.move(p,1,0,v,dt);let n=0;while(p.vx>-.9*v)m.move(p,-1,0,v,dt),n++;return n}
 assert(turn(sprint)>turn(4))
}
for(const online of [false,true])for(const key of ['Space','KeyC','KeyV']){
 // Pressed while the ball is on its way: one touch, and no change of player.
 const m=online?new SharedMatch(squad,{seconds:900,skill:1,fouls:0},()=>{},sides(false,2)):solo()
 stage(m)
 const [a,b,c]=[m.teams[0][8],m.teams[0][9],m.teams[0][10]]
 Object.assign(a,{x:-10,z:0});Object.assign(b,{x:4,z:0});Object.assign(c,{x:16,z:3})
 m.claim(a);m.fire('pass',b,[1,0],false,.5)
 const step=()=>online?m.onlineUpdate(dt):m.update(dt,[1,0])
 for(let i=0;i<8;i++)step()
 assert.equal(m.active,b)
 online?m.control(0,key,[1,0],.5,0):m.action(key,[1,0],.5,0)
 assert.equal(m.active,b,'still the receiver')
 let first=0
 for(let i=0;i<200&&m.travel?.p!==b;i++){step();if(m.owner===b)first++}
 assert.equal(m.travel?.p,b);assert(first<=1,'played first time');assert.equal(m.travel.target,c)
}
{
 // Receivers go to meet the ball rather than run after it.
 const m=solo();stage(m);const p=m.p[5];Object.assign(p,{x:0,z:6});Object.assign(m.b,{x:-14,z:0,vx:16,vz:0})
 const at=meet(m,p);assert(at.x>-6&&at.x<12&&at.z===0)
}
{
 // A pass goes round an opponent when another mate is as well placed.
 const m=solo();stage(m)
 const p=m.teams[0][8],near=m.teams[0][9],open=m.teams[0][10],foe=m.teams[1][5]
 Object.assign(p,{x:0,z:0});Object.assign(near,{x:14,z:2});Object.assign(open,{x:14,z:-3});Object.assign(foe,{x:7,z:1})
 m.claim(p)
 assert(blocked(m,p,near)&&!blocked(m,p,open));assert.equal(m.receiver(p,'Space',[1,0]),open)
 foe.z=20;assert.equal(m.receiver(p,'Space',[14,2].map(v=>v/Math.hypot(14,2))),near)
}
{
 // Change skips defenders already beaten, and cycles.
 const m=solo();stage(m,1)
 const d=m.dir(1),o=m.teams[1][8],[a,behind,ahead]=[m.teams[0][5],m.teams[0][6],m.teams[0][7]]
 Object.assign(o,{x:0,z:0,vx:7*d});Object.assign(a,{x:-12*d,z:0});Object.assign(behind,{x:-5*d,z:0});Object.assign(ahead,{x:7*d,z:0})
 m.claim(o);o.vx=7*d;m.active=a
 assert.equal(m.relief(),ahead);m.action('Space',[0,0]);assert.equal(m.active,ahead)
 m.action('Space',[0,0]);assert.notEqual(m.active,a)
}
{
 assert.equal(ease(solo(1.16)),0);assert(ease(solo(.7))>ease(solo(.84)))
 assert.equal(ease(new SharedMatch(squad,{seconds:45,skill:.7},()=>{},sides(false,2))),0)
 assert(Math.abs(keeperSpot(10,6))>Math.abs(keeperSpot(10,25)))
}
{
 // Lessons come one at a time, are kept, and stop when all are learnt.
 let saved=[]
 const store={read:()=>saved,write:l=>{saved=l}},c=new Coach(store),m=solo();stage(m)
 const p=m.teams[0][10];Object.assign(p,{x:0,z:0});m.claim(p)
 const still={move:[0,0],run:false,press:false}
 let tip;for(let i=0;i<90;i++)tip=c.tick(m,dt,still)
 assert.equal(tip.key,'stick')
 let praised=false;for(let i=0;i<400;i++)praised=!!c.tick(m,dt,{...still,move:[1,0]})?.done||praised
 assert(praised&&saved.includes('move'))
 for(let i=0;i<200;i++)tip=c.tick(m,dt,still)
 assert.equal(tip.key,'pass')
 // Losing the ball takes the lesson away at once.
 m.claim(m.teams[1][3]);assert.equal(c.tick(m,dt,still),null)
 for(const l of lessons)c.learn(l)
 assert.equal(new Coach(store).finished,true);assert.equal(new Coach({read:()=>['x'],write(){}}).finished,false)
 for(const device of ['keys','touch','ps','xbox'])for(const l of lessons)assert(keyName(device,l.key))
 // On a touch screen the lesson names what the button says at that moment.
 assert.equal(keyName('touch',lessons.find(l=>l.id==='switch').key),'Changer')
 assert.equal(keyName('touch',lessons.find(l=>l.id==='tackle').key),'Tacle')
}
{
 // A cross arrives during a running instruction. A stationary restart
 // must take priority, and a fresh match cannot inherit an old tip.
 const c=new Coach({read:()=>[],write(){}}),m=solo();stage(m)
 const p=m.teams[0][10];m.claim(p)
 const tick=()=>c.tick(m,dt,{move:[0,0],run:false,press:false})
 for(let i=0;i<60;i++)tick()
 assert.equal(tick().id,'move')
 m.owner=null;m.b.y=2.7;m.travel={land:{x:p.x+3,z:p.z}}
 assert.equal(tick().id,'header')
 m.b.y=1.2;assert.equal(tick(),null)
 m.b.y=3;m.travel.land.x=p.x+18;assert.equal(tick(),null)
 m.travel.land.x=p.x+2;assert.equal(tick().id,'header')
 m.wait=true;assert.equal(tick(),null)
 m.wait=false;assert.equal(tick().id,'header')
 m.throwIn={};assert.equal(tick(),null)
 c.reset();assert.equal(c.current,null)
 const box={left:450,top:122,right:834,bottom:170}
 assert(coversPlayer(box,[605,175]))
 assert(coversPlayer(box,[418,130]))
 assert(!coversPlayer(box,[605,340]))
 assert(!coversPlayer(box,[80,125]))
 assert(!coversPlayer(box,null))
}
{
 // Some duels leave the ball loose, and it stays playable near the duel.
 let loose=0
 for(let i=0;i<300;i++){
  const m=solo();stage(m)
  const p=m.teams[1][4],o=m.teams[0][8]
  Object.assign(o,{x:0,z:0});Object.assign(p,{x:1,z:0});m.claim(o);m.follow()
  if(!pokeLoose(m,p,o,true))continue
  loose++
  assert.equal(m.owner,null);assert.equal(m.stats[1].steals,1);assert.equal(m.last,p);assert(o.block>=.5)
  const speed=Math.hypot(m.b.vx,m.b.vz);assert(speed>=8&&speed<=12)
 }
 assert(loose>100&&loose<200)
 const m=solo();m.opts.loose=0
 for(let i=0;i<50;i++)assert.equal(pokeLoose(m,m.teams[1][4],m.teams[0][8],true),false)
 // Goalkeepers never lose it out of their hands.
 delete m.opts.loose;m.teams[0][0].grip=true
 for(let i=0;i<50;i++)assert.equal(pokeLoose(m,m.teams[1][4],m.teams[0][0],true),false)
}
{
 // A soft pass is controlled at once, a hard one runs on and then settles.
 const m=solo();stage(m)
 const p=m.teams[0][8];Object.assign(p,{x:0,z:0});m.claim(p)
 firstTouch(m,p,14,.2);assert.equal(p.heavy,0)
 firstTouch(m,p,32,.2);assert(p.heavy>.25)
 for(let i=0;i<120;i++)m.walk(p,0,0,0,dt)
 assert.equal(p.heavy,0)
 assert(stroll(1,7)<3&&stroll(20,7)===7)
 // The same touch keeps its rhythm.
 assert.equal(tempo(m,p),tempo(m,p))
}
console.log('Verified walking, first-time passes, receiving, loose balls, first touch, pass and defender choice, easier levels and lessons.')
{
 // Both teams go for a loose ball, and it does not stay loose for long.
 const won=[0,0]
 for(let i=0;i<60;i++){
  const m=solo(),mine=i%2,p=m.teams[1-mine][4],o=m.teams[mine][8]
  // Each side is tackled in turn, always from the front.
  m.wait=false;Object.assign(o,{x:0,z:0});Object.assign(p,{x:m.dir(mine),z:0});m.claim(o);m.follow()
  while(!pokeLoose(m,p,o,true))m.claim(o)
  assert.equal(chaser(m,0).side,0)
  let n=0;for(;n<360&&!m.owner&&!m.delay;n++){
   // The person steers their own player towards it.
   const a=m.active,d=Math.hypot(m.b.x-a.x,m.b.z-a.z)||1
   m.update(dt,[(m.b.x-a.x)/d,(m.b.z-a.z)/d],true,false)
  }
  assert(n<360);if(m.owner)won[m.owner.side]++
 }
 assert(won[0]>5&&won[1]>5,'both teams win some: '+won)
}
console.log('Verified that both teams chase a loose ball.')
{
 // A goalkeeper with the ball gets room, and does not hand it to a rival.
 let given=0,out=0
 for(let i=0;i<40;i++){
  const side=i%2,m=solo();m.humans=[];m.own=()=>undefined;m.assign=()=>{}
  m.wait=false;const k=m.teams[side][0],r=m.teams[1-side][9],q=m.teams[1-side][10]
  Object.assign(m.b,{x:k.x,z:k.z});Object.assign(r,{x:k.x+m.dir(side)*1.2,z:k.z});Object.assign(q,{x:k.x+m.dir(side)*3,z:k.z+2})
  m.owner=null;m.last=r;m.travel={kind:'shot',p:r,age:1};m.claim(k);m.follow()
  let n=0;for(;n<500&&m.owner===k;n++)m.update(dt,[0,0],false,false)
  assert(n<500,'the goalkeeper lets go of the ball');assert(n>60)
  for(n=0;n<300&&!m.owner&&!m.delay;n++)m.update(dt,[0,0],false,false)
  if(m.owner){out++;if(m.owner.side!==side)given++}
 }
 assert(out>30&&given<out*.35,`${given} of ${out} went to a rival`)
}
console.log('Verified that goalkeepers get room and find a team-mate.')
{
 // Online, a kick that nobody takes is taken after a while.
 for(const kind of ['Coup d’envoi','Corner','Touche','goal kick','free']){
  const m=new SharedMatch(squad,{seconds:45,skill:1},()=>{},sides(false,2))
  if(kind==='Corner'){m.last=m.teams[1][0];m.stop('Corner',0,51.85,33.65);m.delay=0;m.resumePlay()}
  if(kind==='Touche'){m.last=m.teams[1][4];m.stop('Touche',0,5,34);m.delay=0;m.resumePlay()}
  if(kind==='goal kick'){m.last=m.teams[1][4];m.stop('Relance',0,-47,0,'clear');m.delay=0;m.resumePlay()}
  if(kind==='free'){m.called=null;m.owner=null;m.last=m.teams[0][8];m.stop('Faute',0,28,4,'foul',0);m.delay=0;m.resumePlay()}
  assert(m.wait||m.throwIn,kind)
  let n=0;for(;n<90*16&&(m.wait||m.throwIn||m.owner&&m.free);n++)m.onlineUpdate(dt)
  assert(n>90*8&&n<90*15,`${kind} taken after ${n/90} s`)
 }
}
console.log('Verified that a restart online never waits for ever.')
{
 // The player who presses does not stop a pass right at the boot.
 let cut=0
 for(let i=0;i<60;i++){
  const m=solo(.84);stage(m)
  const p=m.teams[0][8],mate=m.teams[0][10],foe=m.teams[1][5],d=m.dir(0)
  Object.assign(p,{x:0,z:0});Object.assign(mate,{x:3*d,z:12});Object.assign(foe,{x:1.25*d,z:-.35})
  m.claim(p);p.ang=Math.PI/2*d;m.follow();m.settle=null;m.guard=1
  m.action('Space',[.25*d,.97],0,.45);assert.equal(m.travel.target,mate)
  for(let n=0;n<20&&!m.owner;n++)m.ball(dt)
  if(m.owner?.side)cut++
 }
 assert(cut<6,cut+' of 60 stopped at the boot')
 const m=solo(1),t={kind:'pass',p:m.teams[0][8],age:.1}
 assert(reaction(m,t,m.teams[1][5])<1);assert.equal(reaction(m,{...t,age:.3},m.teams[1][5]),1);assert.equal(reaction(m,t,m.teams[0][5]),1)
}
console.log('Verified that a pass under pressure leaves the boot.')
{
 // A chip that is over the goalkeeper goes in, one in front is still saved.
 for(const [past,scored] of [[1.4,1],[-.5,0]]){
  const m=solo();stage(m);const a=m.teams[0][8],k=m.teams[1][0],d=m.dir(0)
  k.x=47*d;k.z=0;a.x=30*d;a.z=0;m.owner=null;m.last=a;m.travel={kind:'shot',p:a,age:.9}
  Object.assign(m.b,{x:k.x+past*d,z:0,y:1.6,vx:9*d,vz:0,vy:-1});assert.equal(beaten(m,m.travel,k),!!scored)
  for(let n=0;n<120&&!m.owner&&!m.delay&&m.last!==k;n++)m.ball(dt)
  assert.equal(m.stats[0].goals,scored);assert.equal(m.last===k,!scored,'caught or pushed away')
 }
}
{
 // A new idea of where to go turns a running player gradually; a spot that moves along is followed without delay.
 const {commit}=await import('../src/feel.js'),m={elapsed:1},p={x:0,z:0,vx:0,vz:0};let g
 commit(m,p,10,0);for(let i=0;i<30;i++){m.elapsed+=1/60;g=commit(m,p,10+i*.1,0)}
 assert(Math.abs(g.x-12.9)<1e-9)
 const step=x=>{m.elapsed+=1/60;return commit(m,p,x,0).x}
 assert(step(-10)>10,'no jump');for(let i=0;i<90;i++)g=step(-10);assert(Math.abs(g+10)<.3,'he gets there')
}
console.log('Verified that a ball past the goalkeeper is not caught.')
{
 // Computer players look for the open side, and score from range now and then.
 const m=solo(1);stage(m);const p=m.teams[1][9],k=m.teams[0][0],d=m.dir(1);let open=0,inside=0
 p.x=36*d;p.z=0;k.x=50*d;k.z=1.2
 for(let i=0;i<400;i++){const {aim,power}=shotPick(m,p);if(aim[1]<0)open++;if(Math.abs(aim[1])<=.7&&power>.3&&power<.9)inside++}
 assert(open>280&&open<400,open+' of 400 to the open side');assert.equal(inside,400)
 let goals=0
 for(let i=0;i<300;i++){
  const m=solo(1);stage(m);const p=m.teams[1][9],k=m.teams[0][0],d=m.dir(1)
  for(const q of m.p)if(q!==p&&q!==k){q.x=-40*d;q.z=q.slot%2?30:-30}
  p.x=33*d;p.z=(i%11)-5;k.x=48.5*d;k.z=p.z*.2;m.claim(p);m.follow();m.shoot(p)
  for(let n=0;n<160&&!m.owner&&!m.delay;n++){m.bot(k,dt);m.ball(dt)}
  goals+=m.stats[1].goals
 }
 assert(goals>24&&goals<135,goals+' of 300 from twenty metres')
 console.log('Verified that opponents threaten from range:',goals,'of 300.')
}
{
 // Off the ball: open to the play up to a jog, face first in a run, and no
 // running there and back for a pass that moves the play by a metre or two.
 const near=(a,b)=>Math.abs(Math.atan2(Math.sin(b-a),Math.cos(b-a)))
 const m=solo(1);stage(m);const p=m.teams[1][6],o=m.teams[0][8]
 Object.assign(o,{x:0,z:0});m.claim(o);m.follow();Object.assign(p,{x:0,z:12,ang:0,vx:0,vz:0})
 for(let i=0;i<90;i++)m.move(p,0,1,2.6,dt)
 assert(p.vz>2.4&&near(p.ang,Math.PI)<.15,'steps back facing the ball')
 for(let i=0;i<90;i++)m.move(p,0,1,7.5,dt)
 assert(near(p.ang,0)<.15,'runs face first')
 const you=m.active;Object.assign(you,{x:0,z:12,ang:0,vx:0,vz:0});m.owner=null
 for(let i=0;i<60;i++)m.move(you,0,1,2.6,dt)
 assert(near(you.ang,0)<.2,'whoever is steered goes where the stick points')
 Object.assign(p,{x:10,z:0,vx:0,vz:0,settled:false})
 for(let i=0;i<30;i++)station(m,p,10.3,0,6,dt)
 for(let i=0;i<120;i++)station(m,p,10+1.6*Math.sin(i/9),0,6,dt)
 assert(Math.abs(p.x-10)<.05,'holds the position')
 for(let i=0;i<150;i++)station(m,p,14,0,6,dt)
 assert(Math.abs(p.x-14)<.8,'and goes when the play has moved on')
 console.log('Verified players off the ball: facing the play and holding their place.')
}
// Off the ball the body comes round without whirling, and keeps to one side of
// the choice between watching the play and running face first for a moment.
{
 const m=new Match(structuredClone(squad),{seconds:900,skill:1,fouls:0},()=>{}),p=m.teams[1][5];m.wait=false;m.dead=null;m.owner=null;m.travel=null
 Object.assign(m.b,{x:0,z:0});Object.assign(p,{x:20,z:0,vx:3.2,vz:0,ang:Math.PI/2,open:false});let most=0,changes=0
 for(let i=0;i<360;i++){m.elapsed+=1/90;const a=p.ang,o=!!p.open;m.move(p,1,0,3.4+.8*Math.sin(i/9),1/90);most=Math.max(most,Math.abs(Math.atan2(Math.sin(p.ang-a),Math.cos(p.ang-a)))*90);changes+=o!==!!p.open;if(p.x>40)p.x=20}
 assert(most<6.1,`turns at ${most}`);assert(changes<=2,`changes ${changes}`)
}

// Both teams can hold pressure to intercept a loose ball, even after their
// own last touch. A tap near the ball still requests a one-touch pass.
for(const seat of [-1,0,1])for(const half of [1,2])for(const kind of ['loose','parry','rebound']){
 const side=Math.max(seat,0),shared=seat>=0
 for(const last of [0,1])for(const mode of ['hold','tap','cross','manual']){
  const multi=()=>new SharedMatch(squad,{seconds:180,skill:1,fouls:0},()=>{},[0,1])
  const m=shared?multi():solo()
  Object.assign(m,{half,owner:null,dead:null,elapsed:3,manual:3})
  const d=stage(m,side),p=m.teams[side][8],close=mode==='hold'||mode==='tap'
  Object.assign(p,{x:0,z:close?0:5})
  Object.assign(m.teams[side][9],{x:12*d,z:2})
  m.active=p
  if(shared)Object.assign(m.humans[seat],{p,manual:3,press:false})
  m.last=m.teams[last][3];m.travel={kind,p:m.last,age:.35,target:null}
  const speed=close?4:9
  Object.assign(m.b,{x:(close?-2:-6)*d,z:0,y:.205,vx:d*speed,vz:0,vy:0,sz:-d*speed/.11})
  if(shared&&mode==='cross'){
   const guest=multi(),frame=packet(m)
   assert(receive(guest,frame,seat)&&looseBall(guest),'loose-ball hint on a guest')
   assert(!receive(guest,{...frame,lb:1,o:0},seat),'no loose flag with an owner')
  }
  if(mode!=='manual'){
   if(shared)m.control(seat,'KeyC',[d,0],.5)
   else m.action('KeyC',[d,0],.5)
  }
  for(let i=0;i<120&&!m.owner&&m.travel.kind===kind;i++){
   const press=mode!=='manual'&&(mode!=='tap'||i<3)
   if(shared){m.humans[seat].press=press;m.onlineUpdate(dt)}
   else m.update(dt,[0,0],false,+press)
  }
  if(mode==='manual')assert.equal(p.z,5,'manual movement stays manual')
  else if(mode==='tap')assert(m.travel?.p===p&&m.travel.through,'tap plays through')
  else assert(m.owner===p&&!p.next,'hold to intercept and keep possession')
 }
}
console.log('Verified loose-ball pressure, taps, manual movement and guest state.')
